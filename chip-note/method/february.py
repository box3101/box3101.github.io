"""ChipNote: compare publicly observable turns separately from out-of-sample market results.
Run with python -B february.py DATA_FOLDER, then node check_february.mjs.
"""
from pathlib import Path
import sys,json
import pandas as pd
import numpy as np
from timing import predict,extrema,count
from cycles import load_close,when,fft_paths
HERE=Path(__file__).resolve().parent
PROTOCOL=json.loads((HERE/'targets.json').read_text(encoding='utf-8'))
RULES=PROTOCOL['rules']
MODES=PROTOCOL['modeOrder']

def consistent(prices,h,n=252,equal=False,persistence=True):
    # New hypothesis: select components whose phase persists across adjacent windows.
    # Three overlapping price windows. All phases referenced to this same origin.
    step=round(n/4)
    idx=np.arange(n)
    k=np.arange(2,n//20+1)
    f=2*np.pi*k/n
    samples=[]
    for delay in ((0,step,2*step) if persistence else (0,)):
        end=len(prices)-delay
        a=np.log(prices[end-n:end])
        assert len(a)==n and np.isfinite(a).all()
        y=a-np.polyval(np.polyfit(idx,a,1),idx)
        coeff=np.fft.rfft(y)[k]*2/n
        samples.append(coeff*np.exp(1j*f*(n-1+delay)))
    z=np.stack(samples)
    coherence=np.abs((z/np.maximum(np.abs(z),1e-12)).mean(0))
    power=np.abs(z[0])*coherence**2
    best=np.argsort(-power,kind='stable')[:3]
    c=z[0,best]
    if equal:
        c=c*np.mean(abs(c))/np.maximum(abs(c),1e-12)
    waves=np.real(c[:,None]*np.exp(1j*f[best,None]*np.arange(h+1)))
    return n/k[best],waves-waves[:,0:1]

def forecast(prices,h,mode):
    if mode.startswith('grid-'):
        _,months,phase,equal=mode.split('-')
        periods,w=consistent(prices,h,21*int(months),bool(int(equal)),bool(int(phase)))
    elif mode in ('stable','equal','quick','shortEqual'):
        periods,w=consistent(prices,h,126 if mode in ('quick','shortEqual') else 252,mode in ('equal','shortEqual'))
    else:
        periods,w=predict(prices,h,mode)
    return periods,w.sum(0)

def gap(s,lo,hi):
    if s is None:return 90
    d=pd.Timestamp(s)
    return max(0,(pd.Timestamp(lo)-d).days,(d-pd.Timestamp(hi)).days)

def replication(public,modes=MODES):
    # Only the two U.S. series are available here. KOSPI is loaded after ranking.
    fits={}
    for m in modes:
        rows=[]
        for name,asset,date,side,lo,hi in PROTOCOL['fit']+PROTOCOL['checks']:
            p=public[asset]; i=p.index.get_loc(date)
            _,y=forecast(p.iloc[:i+1].to_numpy(),RULES['publicHorizon'],m)
            t=extrema(y)[side]
            s=when(p.index[i+t]) if t else None
            rows.append([s,gap(s,lo,hi)])
        diffs=[x[1] for x in rows[:len(PROTOCOL['fit'])]]
        fits[m]=dict(dates=rows,hits=diffs.count(0),gap=sum(diffs))
    ranking=sorted(modes,key=lambda m:(-fits[m]['hits'],fits[m]['gap'],modes.index(m)))
    return fits,ranking

def calibrate(public):
    # Exploratory round AFTER seeing the initial comparison. No Korean input or objective.
    # Fixed order for equal scores: closest to one year, then shorter, simpler variant.
    months=sorted(range(6,25),key=lambda n:(abs(12-n),n))
    grid=[f'grid-{n}-{c}-{e}' for n in months for c in (0,1) for e in (0,1)]
    fits,ranking=replication(public,grid)
    by_asset=[]
    for asset in ('aapl','msft'):
        keep=[i for i,t in enumerate(PROTOCOL['fit']) if t[1]!=asset]
        omit=[i for i,t in enumerate(PROTOCOL['fit']) if t[1]==asset]
        def score(m):
            v=[fits[m]['dates'][j][1] for j in keep]
            return (-v.count(0),sum(v),grid.index(m))
        winner=min(grid,key=score)
        by_asset.append([asset,winner,omit,[fits[winner]['dates'][j] for j in omit]])
    return dict(grid=grid,fits=fits,order=ranking,holdout=by_asset)

def sessions(p):
    dates=pd.bdate_range('2026-12-14','2027-04-23',freq='C',holidays=RULES['holidayAssumptions'])
    return p.index.append(dates)

def roundlist(a):
    return np.round(a,7).tolist()

def describe(p,cal,origin,mode):
    i=p.index.get_loc(origin)
    h=max(66,cal.get_loc('2027-02-19')-i)
    periods,y=forecast(p.iloc[:i+1].to_numpy(),h,mode)
    peak,low=extrema(y)
    def day(j):return when(cal[i+j]) if j else None
    def rises(d,e):
        r,s=cal.get_loc(d)-i,cal.get_loc(e)-i
        return bool(y[s]>y[r]) if r>=0 and s<=h else None
    # Keep the early-December turning point distinct from the slope after December.
    return dict(periods=roundlist(periods),wave=roundlist(y),peak=day(peak),low=day(low),
        lowNear=bool(low and '2026-12-02'<=day(low)<='2026-12-10') if origin<'2026-12-02' else None,
        peakNear=bool(peak and '2027-02-10'<=day(peak)<='2027-02-19'),
        rise=rises('2026-12-07','2027-02-15'),last=rises('2027-02-04','2027-02-15'),
        defaultEnd=day(66),end=day(h),fromNow=rises('2026-12-11','2027-02-15'))

def simulation(p,mode):
    # Complete windows through the pre-interview close. t+26 -> t+71, and t+66 -> t+71.
    # Each offset reuses the same market history. Do not sum them as independent trials.
    x=p.to_numpy(); stop=p.index.get_loc(RULES['backtestEnd'])
    first=p.index.searchsorted(RULES['backtestStart'])
    a,b=RULES['rise']; c,_=RULES['lastWeek']
    results=[];log=[];turn=[];actualturn=[]
    for shift in range(b):
        cuts=range(stop-b-shift,first-1,-b)
        row=[0]*6
        for i in reversed(cuts):
            _,y=forecast(x[:i+1],b,mode)
            obs=np.log(x[i:i+b+1]/x[i])
            flags=[bool(y[b]>y[j]) for j in (a,c)]
            realized=[bool(obs[b]>obs[j]) for j in (a,c)]
            for j in (0,1):
                row[3*j]+=int(flags[j]==realized[j])
                row[3*j+1]+=int(realized[j]);row[3*j+2]+=int(flags[j])
            if shift==0:
                log.append([when(p.index[i]),when(p.index[i+a]),when(p.index[i+c]),when(p.index[i+b]),*flags,*realized])
                turn.append(extrema(y[:67]));actualturn.append(extrema(obs[:67],np.log1p(.03)))
        results.append([len(cuts),*row])
    s=count(turn,actualturn,5)
    return dict(partitions=results,log=log,turns=s,signals=turn,truth=actualturn)

def weekly_curve(prices):
    y=np.log(np.asarray(prices[-52:],float))
    t=np.arange(52)
    r=y-np.polyval(np.polyfit(t,y,1),t)
    F=np.fft.rfft(r)
    periods,original=fft_paths(prices,52,13)
    bins=(52/periods).round().astype(int)
    u=np.arange(51,68)
    x=sum(2*abs(F[k])/52*np.cos(2*np.pi*k*u/52+np.angle(F[k])) for k in bins)
    x-=x[0]
    assert np.allclose(x[:14],original.sum(0),atol=1e-10)
    return periods,x

def weekly(p):
    # Extend the unchanged weekly estimator beyond 13 weeks. Label as retrospective.
    wk=p.resample('W-FRI').last().ffill()
    origins={}
    for d in ['2026-10-30','2026-11-06','2026-12-04','2026-12-11']:
        per,v=weekly_curve(wk.loc[:d].values)
        ds=[when(day) for day in pd.date_range(d,periods=17,freq='W-FRI')]
        pk,lo=extrema(v)
        origins[d]=dict(periods=roundlist(per),wave=roundlist(v),dates=ds,
                        peak=ds[pk] if pk else None,low=ds[lo] if lo else None)
    x=wk.to_numpy()
    first=wk.index.searchsorted(RULES['backtestStart'])
    stop=wk.index.get_loc(RULES['backtestEnd'])
    rows=[];log=[];pred=[];real=[]
    for shift in range(16):
        row=[0]*6
        cuts=range(stop-16-shift,first-1,-16)
        for i in reversed(cuts):
            _,v=weekly_curve(x[:i+1])
            y=np.log(x[i:i+17]/x[i])
            flags=[bool(v[15]>v[j]) for j in (6,14)]
            actual=[bool(y[15]>y[j]) for j in (6,14)]
            for j in (0,1):
                row[3*j]+=int(flags[j]==actual[j])
                row[3*j+1]+=int(actual[j]);row[3*j+2]+=int(flags[j])
            if shift==0:
                log.append([when(wk.index[i+j]) for j in (0,6,14,15)]+flags+actual)
                pred.append(extrema(v));real.append(extrema(y,np.log1p(.03)))
        rows.append([len(cuts),*row])
    return dict(paths=origins,tests=dict(partitions=rows,log=log,signals=pred,truth=real,turns=count(pred,real,1)))


def main(folder):
    public={a:load_close(folder,a) for a in ['aapl','msft']}
    fits,order=replication(public)
    grid=calibrate(public)
    matched=grid['order'][0]
    print('grid',matched,grid['fits'][matched],grid['holdout'],flush=True)
    modes=MODES+[matched]
    for mode in order:print(mode,fits[mode],flush=True)
    # All eight hypotheses are disclosed. The best *new* one is a challenger even if an
    # incumbent has a lower error. The original default remains the baseline.
    candidate=next(m for m in order if m in ('stable','quick','equal','shortEqual'))
    p=load_close(folder,'kospi')
    assert len(p)==5414 and p.index[-1]==pd.Timestamp('2026-12-11')
    cal=sessions(p)
    start=cal.get_loc(RULES['mainOrigin'])
    assert [when(cal[start+i]) for i in [26,66,71,75]]==['2026-12-07','2027-02-04','2027-02-15','2027-02-19']
    orig=['2026-10-30','2026-11-02','2026-11-05','2026-12-04','2026-12-11']
    forecasts={d:{m:describe(p,cal,d,m) for m in modes} for d in orig}
    for m in modes:
        for d in (orig[0],orig[-1]):
            r=forecasts[d][m];print(d,m,*[r[t] for t in ['peak','low','rise','last','fromNow']],flush=True)
    tests={}
    for m in dict.fromkeys(['base',candidate,matched,order[0],'stable']):
        r=simulation(p,m);tests[m]=r
        print('tests',m,r['partitions'][0],sum(row[1]>row[2] for row in r['partitions']),flush=True)
    end=cal.get_loc('2027-02-19')
    data=dict(weekly=weekly(p),order=order,grid=grid,challenger=candidate,fits=fits,paths=forecasts,tests=tests,
        dailyCalendar=[when(d) for d in cal[start:]],dates=[when(d) for d in cal[start:end+1]],actual=p.iloc[start:].tolist())
    (HERE.parent/'feb-data.js').write_text('const febData='+json.dumps(data,separators=(',',':'),allow_nan=False)+';\n',encoding='utf-8')
if __name__=='__main__':main(Path(sys.argv[1]))

