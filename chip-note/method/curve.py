"""Compute the two empirical WCF proxies. No access to any vendor service.
python -B curve.py DATA_FOLDER. Supply derived screenshot coordinates as described in README.
"""
from pathlib import Path
import sys, json
import numpy as np
import pandas as pd
from timing import extrema, count

out=Path(__file__).resolve().parents[1]
def read(path):return json.loads(path.read_text(encoding='utf8'))
def web(name):return json.loads((out/(name+'-data.js')).read_text().split('=',1)[1].strip()[:-1])
def when(ts):return ts.strftime('%Y-%m-%d')
def corr(a,b):return round(float(np.corrcoef(a,b)[0,1]),6)
def rounded(a):return np.round(a,9).tolist()
def price(folder,name):
    d=pd.read_csv(folder/(name+'.csv'))
    d.index=pd.to_datetime(d.Date.str[:10])
    assert d.index.is_unique and d.index.is_monotonic_increasing and d.Close.min()>0
    return d.Close

def wave(p,indices,version,lag=132):
    k=indices-lag
    assert k.min()>=63 and k.max()<len(p)
    r=[100*(p[k]/p[k-n]-1) for n in [21,42,63]]
    return (r[0]+2*r[2])/3 if version==0 else (r[0]+r[1]+r[2])/3

def project(p,t,v,h=66):
    # Slicing before the arithmetic makes the absence of lookahead explicit.
    return wave(p[:t+1],t+np.arange(h+1),v)

def peaks(ds,w):return [None if i is None else ds[i] for i in extrema(w)]

def public(folder):
    results=[]
    def example(symbol,source,day,trace,label,dateshift=1):
        s=price(folder,source);t=s.index.get_loc(day)
        p=s.to_numpy();j=t+np.arange(len(trace))+dateshift
        assert j[-1]<=t+66
        # Close normalized by a fixed past price. The forecast cannot access later prices.
        start=int(j[0])-196
        end=t
        base=p[start];past=rounded(100*p[start:end+1]/base)
        actual=p[j];a=rounded(100*actual/p[t])
        levels=rounded((trace-np.mean(trace))/np.std(trace))
        ds=list(map(when,s.index[j]))
        stats=[]
        for v in [0,1]:
            w=wave(p[:t+1],j,v)
            endval=wave(p[:t+1],np.array([t+(66 if dateshift==1 else 0)]),v)[0]
            stats.append(dict(value=round(float(endval),7),shape=corr(levels,w),
                diff=corr(np.diff(levels),np.diff(w)),shift=corr(levels,wave(p[:t+1],j,v,133)),
                turns=peaks(ds,w)))
        results.append(dict(symbol=symbol,day=day,dates=ds,level=levels,legend=label,prior=past,
            observed=a,forward=dateshift==1,stats=stats,actualShape=corr(levels,a),observedTurns=peaks(ds,trace)))
        print(symbol,day,len(j),[(r['shape'],r['value'],r['diff']) for r in stats],corr(levels,a),round(a[-1]-100,3))
    if not (folder/'levels7.json').exists():
        # Allow recalculation from normalized y measurements without the images.
        for r,src,start in zip(web('curve')['examples'],
            ['aaplraw','aaplraw','ibmraw','msft','amzn7'],[1,1,1,-148,1]):
            example(r['symbol'],src,r['day'],np.array(r['level']),r['legend'],start)
        return results
    slides=read(folder/'levels7.json')
    for d,n,label in zip(slides,[40,66,66],[2.06,-19.46,-2.78]):
        red=np.array(d['curve'][d['before']+1:d['before']+1+n])
        example(d['stock'],d['stock'].lower()+'raw',d['date'],red,label)
    def scan(v,x0,x):
        y=np.array(v,float);ok=np.isfinite(y)
        return -np.interp(x,np.where(ok)[0]+x0,y[ok])
    ms=scan(read(folder/'ms-2021.json'),76,np.linspace(78.3,1313.8,150)[1:])
    example('MSFT','msft','2021-12-02',ms,4.30,-148)
    am=read(folder/'amz7.json')
    amzn=scan(am['y'],am['x0'],np.linspace(824,1038,67)[1:])
    example('AMZN','amzn7','2020-09-02',amzn,17.69)
    return results

def tests(s,v):
    p=s.to_numpy();limit=s.index.searchsorted('2011-12-11')
    origins=list(reversed(range(len(s)-67,limit-1,-66)))
    assert s.index[limit-195:].to_series().diff().max().days<13
    signs=[]
    for shift in range(66):
        ix=np.array([t+shift for t in origins if t+shift+66<len(s)])
        calls=wave(p,ix+66,v)>wave(p,ix,v)
        obs=p[ix+66]>p[ix]
        signs.append([len(ix),int((calls==obs).sum()),int(obs.sum())])
    raw=[]
    for t in origins:
        f=project(p,t,v)
        outcome=np.log(p[t:t+67]/p[t])
        raw.append([when(s.index[t]),when(s.index[t+66]),bool(f[-1]>f[0]),bool(outcome[-1]>0),
            extrema(f),extrema(outcome,np.log1p(.03))])
    stats=count([a[4] for a in raw],[a[5] for a in raw],5)
    return dict(log=raw,offsets=signs,turns=stats)

def forecast(s,ds):
    t=s.index.get_loc(ds[0]);p=s.to_numpy()
    assert len(ds)==67
    prior=rounded(100*p[t-195:t+1]/p[t-195])
    rows=[]
    for v in [0,1]:
        w=project(p,t,v);shape=rounded(w)
        rows.append(dict(values=shape,turns=peaks(ds,w)))
        feb=next((i for i,d in enumerate(ds) if d>='2027-02-15'),None)
        print(ds[0],ds[-1],v,peaks(ds,w),[(ds[i],round(float(w[i]),2)) for i in [0,feb,66] if i is not None])
    return dict(dates=ds,prior=prior,variants=rows)

def make(folder):
    result=dict(examples=public(folder),markets=[])
    kd=web('feb')['dailyCalendar']
    for market,name,dates in [('KOSPI','kospi',kd[30:97]),('SOX','dfsox',web('cycle')['daily']['dates'][-67:])]:
        s=price(folder,name);assert when(s.index[-1])==dates[0]=='2026-12-11'
        stats=[tests(s,v) for v in [0,1]]
        for row in stats:
            print(market,row['offsets'][0],sum(h>b for n,h,b in row['offsets']),row['turns']['hits'],row['turns']['calls'],row['turns']['control'])
        result['markets'].append(dict(market=market,now=forecast(s,dates),tests=stats))
        if name=='kospi':result['october']=forecast(s,kd[:67])
    result['controls']={}
    for name,day in [('aapl','2019-11-19'),('msft','2021-06-01'),('msft','2021-08-02')]:
        s=price(folder,name);i=s.index.get_loc(day);ds=list(map(when,s.index[i:i+67]))
        result['controls'][day]=[peaks(ds,project(s.values,i,v)) for v in [0,1]]
    print(result['controls'])
    (out/'curve-data.js').write_text('const curveData='+json.dumps(result,separators=(',',':'),allow_nan=False)+';\n')
if __name__=='__main__':make(Path(sys.argv[1]))
