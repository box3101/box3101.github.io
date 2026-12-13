"""Independent timing audit. python -B timing.py DATA_FOLDER after cycles.py.
Only historical prices before or at the anchor enter the forecast.
"""
from pathlib import Path
import json,sys
import numpy as np
import pandas as pd
from cycles import inputs,load_close,fft_paths,when,arr

ROOT=Path(__file__).resolve().parent.parent
MODES=('half','base','double','flex')
def flex(prices,n,h):
    # Competing hypothesis: regress on three nonredundant pairs of sine and cosine
    # terms, refitting after each selection. No knowledge of the subsequent prices.
    t=np.arange(n)
    a=np.log(prices[-n:])
    a=a-np.polyval(np.polyfit(t,a,1),t)
    periods=np.arange(4,26.01,.25) if h==13 else np.arange(20,126.01,1.)
    f=1/periods
    def basis(t):
        arg=2*np.pi*t[None,:]*f[:,None]
        return np.stack((np.cos(arg),np.sin(arg)),axis=2)
    X=basis(t)
    used=[]
    Q=np.empty((n,0))
    for _ in range(3):
        R=X-Q@(Q.T@X)
        B=np.einsum('mni,n->mi',R,a)
        G=np.einsum('mni,mnj->mij',R,R)
        gain=np.einsum('mi,mij,mj->m',B,np.linalg.pinv(G, rcond=1e-9),B)
        for k in used:gain[np.abs(f-f[k])<.999/n]=-np.inf
        used.append(int(np.argmax(gain)))
        Z=np.hstack(X[used])
        Q=np.linalg.qr(Z,mode='reduced')[0]
    beta=np.linalg.lstsq(Z,a,rcond=None)[0]
    fc=basis(np.arange(n-1,n+h))[used]
    w=np.einsum('mni,mi->mn',fc,beta.reshape(3,2))
    return periods[used],w-w[:,:1]

def predict(a,h,mode):
    n=(52 if h==13 else 252)
    if mode=='flex':return flex(a,n,h)
    return fft_paths(a,{'half':n//2,'base':n,'double':n*2}[mode],h)

def extrema(logpath,minimum=0.):
    # Interior point of greatest two-sided reversal, at most one of each type.
    # None if neither side reverses. A plateau goes to its first eligible day.
    def pick(v):
        prev=np.minimum.accumulate(v)
        post=np.minimum.accumulate(v[::-1])[::-1]
        strength=np.minimum(v-prev,v-post)
        valid=(v[1:-1]>v[:-2]) & (v[1:-1]>=v[2:])
        strength[1:-1][~valid]=0
        best=int(np.argmax(strength))
        return best if strength[best]>1e-10 and strength[best]>=minimum else None
    return [pick(logpath),pick(-logpath)]

def count(pred,truth,tol):
    # Score actual pairs, then every nonidentical quarter pairing. A signal
    # without a corresponding realized swing counts as a miss.
    p=np.array([[i if i is not None else -500 for i in row] for row in pred])
    a=np.array([[i if i is not None else 500 for i in row] for row in truth])
    mat=(abs(p[:,None,:]-a[None,:,:])<=tol)
    per=mat[np.arange(len(p)),np.arange(len(p))].astype(int)
    calls=(p>=0).astype(int)
    base=(mat.sum(axis=1)-per)/(len(p)-1)
    # Simultaneously shift both types by whole quarters, preserving serial dependence.
    null=np.array([mat[np.arange(len(p)),np.roll(np.arange(len(p)),k)].sum() for k in range(len(p))])
    def summarize(hits,n,expected,possible):
        return dict(hits=int(hits),calls=int(n),realized=int(possible),control=round(100*expected/n,3) if n else None)
    overall=summarize(per.sum(),calls.sum(),base.sum(),(a<500).sum())
    overall['shiftP']=round(float(np.mean(null>=per.sum())),4)
    overall['side']=[summarize(per[:,i].sum(),calls[:,i].sum(),base[:,i].sum(),(a[:,i]<500).sum()) for i in [0,1]]
    return overall

def offsets(p,cuts,h,method,tol):
    # Perturb validation partition, not model parameters. Overlap ACROSS offsets.
    # First subset is identical to primary. Drop incomplete final windows.
    vals=p.to_numpy()
    runs=[]
    for offset in range(h):
        calls=[]; truth=[]
        for start in cuts:
            t=start+offset
            if t+h>=len(vals):continue
            _,w=predict(vals[:t+1],h,method)
            calls.append(extrema(w.sum(0)))
            truth.append(extrema(np.log(vals[t:t+h+1]/vals[t]),np.log1p(.03)))
        s=count(calls,truth,tol)
        runs.append([s['hits'],s['calls'],s['control']])
    return runs

def audit(p,entry,h):
    tol=5 if h==66 else 1
    cuts=[p.index.get_loc(t['d']) for t in entry['tests']]
    dates=[p.index[i:i+h+1] for i in cuts]
    obs=[np.log(p.iloc[i:i+h+1].to_numpy()/p.iloc[i]) for i in cuts]
    actual=[extrema(v,np.log1p(.03)) for v in obs]
    result={}
    for method in MODES:
        paths=[]
        for i in cuts+[len(p)-1]:
            per,waves=predict(p.iloc[:i+1].to_numpy(),h,method)
            paths.append(waves.sum(0))
        signals=[extrema(v) for v in paths[:-1]]
        last=paths[-1]
        score=count(signals,actual,tol)
        check=count(signals,[extrema(v,np.log1p(.05)) for v in obs],tol)
        tight=count(signals,actual,0 if h==13 else 3)
        tail=[k for k,d in enumerate(dates) if d[0]>=pd.Timestamp('2022-01-01')]
        recent=count([signals[i] for i in tail],[actual[i] for i in tail],tol)
        if method=='base':
            for t,v in zip(entry['tests'],paths):
                assert np.allclose(t['cycle'],np.expm1(v)*100,atol=.00051)
            assert np.allclose(entry['cycle'],np.expm1(last)*100,atol=.00051)
        vintages=[]
        # Freeze successively earlier estimates, using observed trading calendars
        # for labels only. The model itself never sees post-origin prices.
        calendar=[when(d) for d in p.index]+entry["dates"][-h:]
        for stamp in ['2026-11-06','2026-11-13','2026-11-20','2026-11-27','2026-12-04','2026-12-11']:
            i=p.index.get_loc(pd.Timestamp(stamp))
            _,w=predict(p.iloc[:i+1].to_numpy(),h,method)
            ve=extrema(w.sum(0))
            vintages.append([stamp,calendar[i+h]]+[calendar[i+v] if v else None for v in ve])
        off=offsets(p,cuts,h,method,tol)
        assert off[0]==[score['hits'],score['calls'],score['control']]
        result[method]=dict(offsets=off,replay=None if method=='base' else [arr(np.expm1(path)*100) for path in paths[:-1]],vintages=vintages,periods=arr(per),line=arr(last*100),turns=extrema(last),score=score,
                      five=check,tight=tight,recent=recent,signals=signals)
    result['truth']=actual
    result['recentN']=len(tail)
    result['dates']=[when(d) for d in p.index[cuts[0]:]]
    # Historical dates are needed to label the audit rows. Weeklies can be reconstructed.
    if h==13:result['dates']=[]
    return result

def example(folder,msft):
    # Version 11 TradeStation manual p.21, AAPL daily. Start inferred from
    # dated last completed close, labels read as broad windows only.
    apple=load_close(folder,'aapl')
    def test(series,d):
        i=series.index.get_loc(d)
        dates=series.index[i:i+67]
        results={}
        for mode in MODES:
            periods,w=predict(series.iloc[:i+1].to_numpy(),66,mode)
            v=w.sum(0)
            allpeaks=[when(dates[j]) for j in range(1,66) if v[j-1]<v[j]>v[j+1]]
            alllows=[when(dates[j]) for j in range(1,66) if v[j-1]>v[j]<v[j+1]]
            turn=extrema(v)
            results[mode]=dict(peaks=allpeaks,lows=alllows,primary=[when(dates[j]) if j else None for j in turn])
        return results
    return dict(apple=test(apple,'2019-11-19'),june=test(msft,'2022-06-01'),august=test(msft,'2022-08-01'))

def oil_check(kr):
    def r(s,lag):return np.log(s/s.shift(lag))
    values={}
    for key in ['코스피','삼성전자','SK하이닉스']:
        after=r(kr[key],5).shift(-10)
        values[key]={}
        for oil in ['WTI','Brent']:
            a=pd.concat([r(kr[oil],1),after],axis=1).dropna()
            u,v=a.to_numpy().T
            def extreme(s):
                return (s.rolling(17,center=True).max()==s).to_numpy()
            peak=extreme(kr[oil]); target=extreme(kr[key])
            idx=np.arange(8,len(kr)-8-10)
            fwd=np.array([any(target[k+6:k+11]) for k in idx])
            found=peak[idx]
            values[key][oil]=dict(n=len(a),corr=round(float(np.corrcoef(u,v)[0,1]),5),
              agree=int(np.sum(u*v>0)),up=int(np.sum(v>0)),peakN=int(found.sum()),
              peakHit=int(fwd[found].sum()),anyWeek=round(float(fwd.mean()*100),2))
    return values

def main(folder):
    markets,_,msft,kr=inputs(folder)
    data=json.loads((ROOT/'cycle-data.js').read_text().strip()[16:-1])
    result={k:audit(p,data[k],66 if k=='daily' else 13) for k,p in markets.items()}
    for k,v in result.items():
        print(k,[(key,v[key]['turns'],v[key]['score']['hits'],v[key]['score']['calls'],v[key]['score']['control']) for key in MODES])
    result['references']=example(folder,msft)
    result['oil']=oil_check(kr)
    result['kospiWeek']=[5241.55,5223.94,5328.41,5260.88,5351.09,5064.32]
    print(result['references']['apple'])
    print(result['oil']['코스피'])
    (ROOT/'timing-data.js').write_text('const timingData='+json.dumps(result,ensure_ascii=False,allow_nan=False,separators=(',',':'))+';\n',encoding='utf8')
if __name__=='__main__':main(Path(sys.argv[1]))

