"""Public chart evidence and independent market checks. python -B audit.py DATA_FOLDER"""
from chips import OUT,root,read,kr,stamp
from curve import corr,project,wave,rounded,web
from timing import extrema
import numpy as np
import json

def overlap():
    # The dates of both panels are aligned by the price panel, not the forecast.
    a,b=web('curve')['examples'][:2]
    n=a['dates'].index(b['day'])+1
    assert n==38
    x=np.array(a['level'][:n])
    if (root/'levels7.json').exists():
        q=json.loads((root/'levels7.json').read_text())[1]
        y=np.array(q['curve'][q['before']-n+1:q['before']+1])
        y=np.array(rounded((y-y.mean())/y.std()))
    else:y=np.array(web('audit')['overlap']['second'])
    p=np.array(a['observed'][:n])
    return dict(dates=a['dates'][:n],first=x.tolist(),second=y.tolist(),price=p.tolist(),
        repeat=corr(x,y),actual=corr(x,p),diff=corr(np.diff(x),np.diff(y)),
        same=int((np.sign(np.diff(x))==np.sign(np.diff(y))).sum()),
        right=int((np.sign(np.diff(x))==np.sign(np.diff(p))).sum()))

def apple():
    s=read('apple10')
    t=s.index.get_loc('2019-11-19')
    assert s.index[t+66].strftime('%Y-%m-%d')=='2020-02-26'
    p=s.values
    a,b=[project(p,t,v) for v in (0,1)]
    f=(p[t:t+67]/p[t]-1)*100
    ds=list(map(stamp,s.index[t:t+67]))
    k=t-66
    def summary(w):
        return dict(turns=extrema(w),low=int(np.argmin(w)),high=int(np.argmax(w)),value=rounded(w),
                    match=corr(f,w),daily=corr(np.diff(f),np.diff(w)))
    return dict(dates=ds,inputs=[[stamp(s.index[k-n]),float(p[k-n])] for n in (0,21,42,63)],
        label=6.31,prior=rounded(100*p[t-195:t+1]/p[t-195]),sample=[summary(v) for v in (a,b,f)])
def test(name,s,us=False):
    p=s.values;ix=s.index;t=len(p)-1
    dates=web('curve')['markets'][int(us)]['now']['dates']
    h=dates.index('2027-02-16' if us else '2027-02-15')
    start=max(ix.searchsorted('2011-12-11'),261)
    ans=[]
    for v in (0,1):
        # At day j the latest input to the complete line j..j+66 is j-66.
        line=np.full(len(p)+66,np.nan)
        line[195:]=wave(p,np.arange(195,len(p)+66),v)
        assert np.allclose(line[t:t+67],project(p,t,v))
        def score(j):
            hist=line[j-65:j+1];past=p[j-65:j+1]
            return corr(hist,past)
        def case(j):
            pred=line[j:j+67];real=p[j:j+67]
            a=extrema(pred);b=extrema(np.log(real/real[0]),np.log(1.03))
            return [stamp(ix[j]),stamp(ix[j+66]),score(j),bool(pred[-1]>pred[0]),bool(real[-1]>real[0]),a,b]
        rows=[case(j) for j in reversed(range(t-66,start-1,-66))]
        def counts(records):return [len(records),sum(q[3]==q[4] for q in records),sum(q[4] for q in records)]
        gated=[r for r in rows if r[2]>=.5]
        def turns(a,b):
            hits=np.array([[int(i is not None and j is not None and abs(i-j)<=5) for j in b] for i in a])
            return np.array([hits.trace(),max(hits.trace(),hits[1,0]+hits[0,1])])
        mat=np.array([[turns(a[5],b[6]) for b in rows] for a in rows])
        N=len(rows);calls=sum(u!=None for a in rows for u in a[5])
        tests=np.array([mat[np.arange(N),np.roll(np.arange(N),i)].sum(axis=0) for i in range(N)])
        timing=[]
        for z in tests.T:
            timing.append([int(z[0]),calls,round(float(100*z[1:].mean()/calls),2),round(float((z>=z[0]).mean()),4)])
        phases=[]
        for shift in range(66):
            O=np.arange(t-shift-66,start-1,-66)
            r=np.array([score(i) for i in O])
            O=O[r>=.5]
            phases.append([len(O),int(((line[O+66]>line[O])==(p[O+66]>p[O])).sum()),int((p[O+66]>p[O]).sum())])
        assert phases[0]==counts(gated)
        f=line[t:t+67]
        ans.append(dict(rows=rows,all=counts(rows),gated=counts(gated),phases=phases,timing=timing,fit=score(t),
                        now=rounded(f),turns=extrema(f),feb=int(h),febUp=bool(f[h]>f[0])))
        print(name,v,counts(rows),counts(gated),sum(u>b for n,u,b in phases),timing,score(t),[dates[i] if i else '-' for i in extrema(f)],f[0],f[h])
    prior=p[t-195:t+1]
    feed=list(map(stamp,ix[t-132:t-65]))
    source=(100*(p[t-132:t-65]/p[t-133:t-66]-1))
    event=feed.index('2026-07-31')
    hypothetical=p.copy()
    original=ix.get_loc('2026-07-31')
    hypothetical[original]=p[original-1]
    for v,q in enumerate(ans):
        alternative=project(hypothetical,t,v)
        assert np.allclose(alternative[:event],q['now'][:event])
        q['flat']=rounded(alternative)
        print('July',name,v,dates[event],q['now'][event-1],q['now'][event],q['flat'][event])
    # Does a large source-day rally repeat on the date on which the proxy uses it?
    ii=np.arange(start,t+1)
    change=100*(p[ii-132]/p[ii-133]-1)
    out=100*(p[ii]/p[ii-1]-1)
    def event_summary(x):
        return [len(x),int(np.sum(x>0)),round(float(np.median(x)),5) if len(x) else None]
    event_check=[event_summary(out[change>=cut-1e-9]) for cut in [-100,5,10,20]]
    print('event',name,event_check)
    return dict(name=name,dates=dates,variants=ans,replay=event_check,prior=rounded(100*prior/prior[0]),feed=feed,source=rounded(source),event=event)

if __name__=='__main__':
    o=overlap();print({k:v for k,v in o.items() if not isinstance(v,list)})
    a=apple();print([(s['turns'],s['low'],s['high'],s['value'][-1]) for s in a['sample']])
    markets=[test('미국 SOX',read('dfsox').loc['2008-11-03':],True),
        test('삼성전자',kr('005930',[185500,187000,182400,186900,175900])),
        test('SK하이닉스',kr('000660',[1234000,1270000,1229000,1268000,1165000])),
        test('코스피',read('kospi'))]
    d=dict(overlap=o,apple=a,markets=markets)
    (OUT/'audit-data.js').write_text('const auditData='+json.dumps(d,ensure_ascii=False,separators=(',',':'),allow_nan=False)+';\n')
