"""Audit the public scorecard independently. Pass DATA_FOLDER for unrounded checks."""
from pathlib import Path
from math import log1p, isfinite
import sys,json
ROOT=Path(__file__).resolve().parent.parent
def load(name):
    return json.loads((ROOT/name).read_text(encoding='utf8').split('=',1)[-1].strip()[:-1])
data=load('cycle-data.js')
published=load('timing-data.js')
modes=['half','base','double','flex']
def turns(path,threshold=0.0):
    pair=[]
    for sign in [1,-1]:
        series=[sign*x for x in path]
        def strength(i):
            return series[i]-max(min(series[:i]),min(series[i+1:]))
        candidates=[j for j in range(1,len(series)-1)
                    if series[j-1]<series[j]>=series[j+1] and strength(j)>1e-10
                    and strength(j)>=log1p(threshold)]
        pair.append(max(candidates,key=strength,default=None))
    return pair

def verify(pred,real,tol,info,sides=(0,1)):
    n=len(pred)
    assert n==len(real)
    def match(i,j,k):
        a,b=pred[i][k],real[j][k]
        return a is not None and b is not None and abs(a-b)<=tol
    def rotation(lag):
        return sum(match(i,(i+lag)%n,k) for i in range(n) for k in sides)
    matches=[rotation(lag) for lag in range(n)]
    calls=sum(s[k] is not None for s in pred for k in sides)
    observations=sum(s[k] is not None for s in real for k in sides)
    assert [info['hits'],info['calls'],info['realized']]==[matches[0],calls,observations]
    assert abs(100*sum(matches[1:])/(n-1)/calls-info['control'])<0.00051
    if len(sides)>1:
        assert abs(sum(x>=matches[0] for x in matches)/n-info['shiftP'])<0.000051
        for side in sides:verify(pred,real,tol,info['side'][side],(side,))

if len(sys.argv)>1:
    from timing import inputs,predict,example,oil_check
    import numpy as np
    source=Path(sys.argv[1])
    prices,_,msft,kr=inputs(source)
    assert example(source,msft)==published['references']
    assert oil_check(kr)==published['oil']
for key in ('us','daily','kr','samsung','sk','kospi'):
    raw=data[key]; panel=published[key]; cases=raw['tests']
    daily=key=='daily'; h=66 if daily else 13; tol=5 if daily else 1
    count=sum(t['d']>='2022-01-01' for t in cases)
    assert count==panel['recentN']
    if daily:
        for j,t in enumerate(cases):
            assert t['d']==panel['dates'][j*h] and t['end']==panel['dates'][j*h+h]
    truth=panel['truth']
    if len(sys.argv)>1:
        p=prices[key]
        indices=[p.index.get_loc(t['d']) for t in cases]
        y=p.to_numpy()
        obs=[np.log(y[i:i+h+1]/y[i]) for i in indices]
        assert truth==[turns(path,.03) for path in obs]
    for mode in modes:
        model=panel[mode]
        assert len(model['periods'])==3 and len(model['line'])==h+1
        assert all(isfinite(x) for x in model['line']) and model['line'][0]==0
        assert len(model['vintages'])==6
        assert model['vintages'][-1]==['2026-12-11',raw['dates'][-1]]+[
            raw['dates'][h+i] if i is not None else None for i in model['turns']]
        assert all(1<=x<h for pair in model['signals']+truth+[model['turns']] for x in pair if x is not None)
        pred=model['signals']
        verify(pred,truth,tol,model['score'])
        verify(pred,truth,3 if daily else 0,model['tight'])
        verify(pred[-count:],truth[-count:],tol,model['recent'])
        assert len(model['offsets'])==h
        assert model['offsets'][0]==[model['score'][x] for x in ('hits','calls','control')]
        assert all(0<=a<=b<=2*len(cases) and 0<=c<=100 for a,b,c in model['offsets'])
        if len(sys.argv)>1:
            verify(pred,[turns(path,.05) for path in obs],tol,model['five'])
            for j,i in enumerate(indices+[len(p)-1]):
                wave=predict(y[:i+1],h,mode)[1].sum(axis=0)
                if j==len(indices):
                    assert turns(wave)==model['turns']
                    assert np.max(abs(100*wave-model['line']))<.00051
                else:
                    assert turns(wave)==pred[j]
                    history=cases[j]['cycle'] if mode=='base' else model['replay'][j]
                    assert np.max(abs(100*np.expm1(wave)-history))<.00051
    print(key,len(cases),'periods x 4 variants verified')
refs=published['references']
assert refs['apple']['base']['primary'][1]=='2020-01-14'
assert refs['june']['base']['primary'][0]=='2021-07-20'
assert refs['august']['base']['primary'][1]=='2021-09-17'
assert published['oil']['코스피']['WTI']['peakHit']==6
assert published['kospiWeek'][-1]==5064.32
print('Reproduction with raw data OK' if len(sys.argv)>1 else 'Published counts and controls OK')

