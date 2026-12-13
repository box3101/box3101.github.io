"""ChipNote. Rebuild with python cycles.py DATA_FOLDER; dependencies numpy pandas openpyxl.
DATA_FOLDER holds dfsox.csv, dfvix.csv, msft.csv (Date,Close), Oil_Korea_20Y.xlsx.
See README.md for provenance. No subscription credentials, private APIs or live orders.
Fourier ranking and phase extrapolation adapted from fourier_qpc_walkforward.py
(cycles-org/cycle-forecast-tests, MIT; see LICENSE.txt). This is an independent
price-based hypothesis, not code or parameter values from Williams' product.
"""
from pathlib import Path
import json, sys
import numpy as np
import pandas as pd

def fft_paths(prices, n, h):
    # Rank bins by power in detrended log prices and extrapolate three components.
    a = np.log(np.asarray(prices[-n:],float))
    assert len(a)==n and np.isfinite(a).all()
    idx = np.arange(n)
    residual = a - np.polyval(np.polyfit(idx, a, 1),idx)
    F = np.fft.rfft(residual)
    # Keep waves with at least two full oscillations, up to a one-month frequency.
    bins = np.arange(2, int(n / (4 if h==13 else 20))+1)
    top = bins[np.argsort(np.abs(F[bins])**2,kind="stable")[::-1][:3]]
    t = np.arange(n-1,n+h)
    waves = np.array([(2 * abs(F[k]) / n)*np.cos(2*np.pi*k*t/n + np.angle(F[k])) for k in top])
    return n/top, waves - waves[:,:1]

def pct(logrel):
    return 100*np.expm1(logrel)
def arr(x):
    return np.asarray(x).round(3).tolist()
def when(t):
    return t.strftime('%Y-%m-%d')
def load_close(folder,s):
    z=pd.read_csv(folder/(s+'.csv'),parse_dates=['Date'],index_col=0)['Close'].sort_index().dropna()
    assert z.index.is_unique and (z>0).all()
    return z.loc[:'2026-12-11']

def benchmark_msft(series):
    # Observation windows read approximately from the captions and axis, not from numeric exports.
    # Fix the chosen window at one year, report half/double-window checks without model selection.
    results=[]
    for when0 in ['2021-06-01','2021-08-02']:
        t=series.index.get_loc(when0)
        future=series.index[t:t+67]
        for n in [126,252,504]:
            p,w=fft_paths(series.iloc[:t+1].to_numpy(), n, 66)
            v=w.sum(axis=0)
            peaks=np.flatnonzero((v[1:-1]>v[:-2]) & (v[1:-1]>v[2:]))+1
            lows=np.flatnonzero((v[1:-1]<v[:-2]) & (v[1:-1]<v[2:]))+1
            limits=("2021-08-21","2021-08-31") if when0=="2021-06-01" else ("2021-10-01","2021-10-10")
            candidates=peaks if when0=='2021-06-01' else lows
            turns=[when(future[j]) for j in candidates]
            results.append(dict(start=when0,n=n,kind='고점' if when0=='2021-06-01' else '저점',
                reference=list(limits),turns=turns,overlap=any(limits[0]<=d<=limits[1] for d in turns),
                periods=arr(p)))
    return results

def macro(t,z):
    # Delay to the prior full week for both markets, including Friday observations.
    d = t - pd.Timedelta(days=(t.weekday()-4)%7+7)
    return z.loc[:d].iloc[-1].to_numpy()

def project(prices,z,h,n):
    t=len(prices)-1
    dates=prices.index
    px=prices.to_numpy()
    anchor=dates[t]
    periods,waves=fft_paths(px,n,h)
    cyc=waves.sum(axis=0)
    state=macro(anchor,z)
    def rel(i):
        d=dates[i:i+h+1]
        if len(d)!=h+1 or (d[-1]-d[0]).days>106: return None
        x=px[i:i+h+1]
        if not np.isfinite(x).all():return None
        return np.log(x/x[0])
    seasonal=[]
    for yrs in range(1,21):
        target=anchor-pd.DateOffset(years=yrs)
        i=dates.get_indexer([target],method='nearest',tolerance=pd.Timedelta(days=5))[0]
        if i<0 or i+h>t:continue
        r=rel(i)
        if r is not None:seasonal.append(r)
    # Historically observed quarters only. Windows are disjoint except for the shared close.
    pool=[]
    for i in range(t-h,4,-h):
        r=rel(i)
        if r is None or dates[i] < z.index[0]+pd.Timedelta(days=12):continue
        a=macro(dates[i],z)
        dist=np.sum(((a-state)/[10.,10.])**2)
        pool.append((dist,i,r))
    if len(seasonal)<4 or len(pool)<8: raise ValueError('Insufficient history')
    sea=np.median(seasonal,axis=0)
    chosen=sorted(pool,key=lambda u:u[0])[:8]
    analog=np.median([x[2] for x in chosen],axis=0)
    blend=.50*cyc+.25*sea+.25*analog
    return dict(periods=arr(periods), waves=arr(pct(waves)), cycle=arr(pct(cyc)),season=arr(pct(sea)),similar=arr(pct(analog)),
        mix=arr(pct(blend)),nyears=len(seasonal),context=arr(state),matches=[when(dates[i]) for _,i,_ in chosen])

def build(p, z, daily=False):
    h,n=(66,252) if daily else (13,52)
    anchor=p.index[-1]
    dts=(pd.bdate_range(anchor,periods=h+1,freq='C',holidays=['2026-12-25','2027-01-01','2027-01-18','2027-02-15'])
         if daily else pd.date_range(anchor,periods=h+1,freq='W-FRI'))
    proj=project(p,z,h,n)
    # Origins counted backwards at h steps, never reuse realized returns across test windows.
    tests=[]
    for i in reversed(range(len(p)-1-h,n,-h)):
        if p.index[i] < pd.Timestamp('2011-12-11'):continue
        hist=p.iloc[:i+1]
        if hist.iloc[-n:].isna().any():continue
        try:r=project(hist,z,h,n)
        except ValueError:continue
        observed=p.iloc[i:i+h+1]
        if observed.isna().any():continue
        assert len(observed)==h+1
        tests.append(dict(d=when(p.index[i]),end=when(p.index[i+h]),**{k:r[k] for k in ('cycle','mix')},actual=arr(100*(observed.to_numpy()/p.iloc[i]-1))))
    assert all(tests[j]['end']<=tests[j+1]['d'] for j in range(len(tests)-1))
    for method in ['mix','cycle']:
        err=np.array([np.subtract(t['actual'],t[method]) for t in tests])
        # Descriptive residuals, not a calibrated prediction interval.
        proj[method+'Range']=arr(np.percentile(err,[10,90],axis=0)+np.array(proj[method]))
    proj.update(tests=tests,past=arr((p.iloc[-h-1:].to_numpy()/p.iloc[-1]-1)*100),dates=[when(d) for d in p.index[-h-1:-1]]+[when(d) for d in dts])
    return proj

def inputs(folder):
    sox=load_close(folder,'dfsox').loc['2006-12-08':]
    vix=load_close(folder,'dfvix')
    msft=load_close(folder,'msft')
    kr=pd.read_excel(folder/'Oil_Korea_20Y.xlsx',sheet_name='주간 가격',skiprows=2,index_col=0)
    kr.index=pd.to_datetime(kr.index)
    kr=kr.loc['2006-12-01':'2026-12-04']
    assert len(kr)==1045 and kr.index.equals(pd.date_range('2006-12-01','2026-12-04',freq='W-FRI'))
    z=pd.DataFrame(dict(wti=(kr['WTI']/kr['WTI'].shift(4)-1)*100,vix=vix.resample('W-FRI').last()),index=kr.index).dropna()
    duo=kr[['삼성전자','SK하이닉스']].copy()
    duo.loc[pd.Timestamp('2026-12-11')]=[175900,1165000]
    duo=duo.loc['2006-12-08':]
    korea=(1+duo.pct_change().mean(axis=1).fillna(0)).cumprod()
    assert len(korea)==1045 and sox.index[-1]==korea.index[-1]
    markets={'us':sox.resample('W-FRI').last(),'kr':korea,'samsung':duo.iloc[:,0],'sk':duo.iloc[:,1],'daily':sox}
    kospi=kr['코스피'].loc['2006-12-08':].copy()
    kospi.loc[pd.Timestamp('2026-12-11')]=5064.32
    markets['kospi']=kospi
    return markets,z,msft,kr

def main(folder):
    markets,z,msft,_=inputs(folder)
    result={m:build(p,z,m=='daily') for m,p in markets.items()}
    result['replication']=benchmark_msft(msft)
    return result

if __name__=='__main__':
    out=main(Path(sys.argv[1]))
    outpath=Path(__file__).resolve().parent.parent/'cycle-data.js'
    outpath.write_text('const cycleData='+json.dumps(out,ensure_ascii=False,separators=(',',':'),allow_nan=False)+';\n',encoding='utf8')
    for k,m in out.items():
        if k=='replication':print(*m,sep='\n');continue
        ans=np.array([x['actual'][-1] for x in m['tests']])
        print(k,m['dates'][-1], m['periods'],m['context'],m['nyears'],len(ans),sum(ans>0),[m[w][-1] for w in ['cycle','season','similar','mix']],end=' ')
        print([sum((np.array([x[model][-1] for x in m['tests']])>0)==(ans>0)) for model in ['cycle','mix']])

