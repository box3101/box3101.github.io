"""Retrospective three-factor nearest-path model. Derived records only, no trading signals."""
from pathlib import Path
import sys,json
import pandas as pd
import numpy as np
OUT=Path(__file__).resolve().parents[1]
root=Path(sys.argv[1])
R=json.loads((OUT/'method/interview-rules.json').read_text())
D=json.loads((OUT/'curve-data.js').read_text().split('=',1)[1].strip().rstrip(';'))['markets']
H=R['horizon']
def read(name):
    s=pd.read_csv(root/(name+'.csv'),parse_dates=[0],index_col=0).Close.sort_index()
    assert s.index.is_unique
    return s[s>0].loc[:R['report']]
def stamp(t):return str(t.date())
def pct(a):return round(float(a),5)
def distdays(x):return (x.replace(year=2001,day=28 if x.month==2 and x.day==29 else x.day)).dayofyear
def kr(code,final):
    ix=read('kospi').index
    q=read('q'+code).loc[:'2016-05-24']/(50 if code=='005930' else 1)
    c=read('c'+code).loc['2016-05-25':'2019-12-31']
    n=read('new'+code).loc['2020':'2026-12-04']
    y=pd.concat([q,c,n,pd.Series(final,index=ix[-5:])])
    assert y.index.equals(ix) and y.pct_change().abs().max()<=.301
    return y
w=pd.read_excel(root/'Oil_Korea_20Y.xlsx',sheet_name='주간 가격',skiprows=2,index_col=0).WTI.loc['2006-12-01':'2026-12-04']
assert w.index.equals(pd.date_range('2006-12-01','2026-12-04',freq='W-FRI'))
oil=w.pct_change(4,fill_method=None)*100
def model(name,s,us):
    if us:
        s=s.loc['2008-11-03':]
        assert s.index.to_series().diff().max().days<=5
    dates=D[int(us)]['now']['dates']
    target='2027-02-16' if us else R['through']
    h=dates.index(target)
    dates=dates[:dates.index(R['checkUntil'])+1]
    xx=s.index;p=s.to_numpy();end=len(xx)-1
    assert stamp(xx[-1])==dates[0]==R['report']
    start=max(195,xx.searchsorted(R['historyStart']))
    oi=oil.reindex(xx-pd.Timedelta(days=7),method='ffill').to_numpy()
    assert np.isfinite(oi[start:]).all()
    season=np.array(list(map(distdays,xx)))
    k=np.arange(len(p))[:,None]+np.arange(H+1)[None,:]-132
    k[:195]=63
    cyc=sum(p[k]/p[k-x] for x in (21,42,63))/3-1
    def match(t,N=8,cols=(0,1,2),lo=start):
        # Only complete 75-session paths, known by the anchor.
        a=np.arange(lo,t-H+1)
        time=np.abs(season[a]-season[t])
        f=np.array([np.abs(cyc[lo:t-H+1]-cyc[t]).mean(axis=1),np.abs(oi[a]-oi[t]),np.minimum(time,365-time)])
        g=f/np.maximum(1.e-12,f.mean(axis=1)[:,None])
        order=a[np.argsort(g[list(cols)].sum(axis=0),kind='stable')]
        select=[]
        for j in order:
            if all(abs(j-b)>=H for b in select):select.append(int(j))
            if len(select)==N:break
        return np.array(select,dtype=int)
    def path(idx,m):return (p[idx[:,None]+np.arange(m+1)]/p[idx,None]-1)*100
    def summarize(r):
        return [int((r>0).sum()),pct(np.median(r)),len(r)]
    def test(t):
        z=match(t)
        if len(z)<8:return None
        pred=np.median(p[z+h]/p[z]-1)*100
        real=100*(p[t+h]/p[t]-1)
        return [stamp(xx[t]),stamp(xx[t+h]),pct(pred),pct(real)]
    def back(offset):
        rec=[test(t) for t in range(end-H-offset,xx.searchsorted(R['testStart'])-1,-H)]
        rec=[x for x in rec if x]
        exp,real=np.array([r[-2:] for r in rec]).T>0
        return [len(rec),int((exp==real).sum()),int(real.sum()),int(exp.sum()),int((exp&real).sum())],rec
    primary,records=back(0)
    phases=[back(i)[0] for i in range(1,75)]
    # Compare to same calendar season, with the last available close by each anniversary.
    winters=[]
    for year in range(2006,2026):
        i=xx.searchsorted(str(year)+'-12-11',side='right')-1
        j=xx.searchsorted(str(year+1)+'-02-15',side='right')-1
        if i>=0:winters.append([stamp(xx[i]),stamp(xx[j]),pct(100*(p[j]/p[i]-1))])
    ids=match(end,12);assert len(ids)==12
    runs=path(ids,len(dates)-1)
    recent=s.loc['2026-11']
    low=recent.min()
    samples=[dict(date=stamp(xx[j]),to=stamp(xx[j+h]),oil=pct(oi[j]),prior=pct(100*(p[j]/p[j-60]-1)),path=np.round(r,5).tolist()) for j,r in zip(ids,runs)]
    checks={}
    for label,cols in [('noOil',(0,2)),('cycle',(0,)),('oil',(1,)),('common',(0,1,2))]:
        base=max(start,xx.searchsorted('2009-08-13')) if label=='common' else start
        checks[label]=summarize(path(match(end,cols=cols,lo=base),h)[:,h])
    checks['winter']=summarize(np.array([a[-1] for a in winters]))
    for dt in ['2026-12-04','2026-12-07','2026-12-10']:
        j=xx.get_loc(dt);checks[dt]=summarize(path(match(j),h+end-j)[:,-1])
    for n in (6,8,10,12):
        nr=runs[:n,:h+1]
        down=nr.min(axis=1)
        checks[str(n)]=summarize(nr[:,h])+[int((down<0).sum()),int((down<=-5).sum()),pct(np.median(down)),int((down<100*(low/p[-1]-1)).sum())]
    checks['feb12']=summarize(runs[:8,dates.index('2027-02-12')])
    checks['feb19']=summarize(runs[:8,-1])
    # Stress tests separate from the fixed three-factor rule.
    prior=np.full(len(p),np.nan)
    prior[60:]=100*(p[60:]/p[:-60]-1)
    stress=[]
    for i in range(60,end-H+1):
        if prior[i]<=-20 and (not stress or i-stress[-1]>=H):stress.append(i)
    dips=path(np.array(stress),h)
    stressRows=[[stamp(xx[i]),pct(prior[i]),pct(r[-1]),pct(r.min())] for i,r in zip(stress,dips)]
    print('stress',summarize(dips[:,-1]),'down5',int((dips.min(axis=1)<=-5).sum()),'median low',pct(np.median(dips.min(axis=1))),flush=True)
    original=oi
    for weeks in (6,8,10):
        oi=oil.reindex(xx-pd.Timedelta(weeks=weeks),method='ffill').to_numpy()
        checks['lag'+str(weeks)]=summarize(path(match(end,lo=max(start,np.flatnonzero(np.isfinite(oi))[0])),h)[:,h])
    oi=original
    print(name,'current, 20d, Nov min, oil',p[-1],p[-20:].mean(),low,oi[-1],flush=True)
    print('tests',primary,'offsets winning',sum(t[1]>t[2] for t in phases+[primary]),'from',records[-1][0])
    print('stats',checks)
    print('dates, horizon%, min%',[(a['date'],round(a['path'][h],1),round(min(a['path'][:h+1]),1)) for a in samples[:8]],flush=True)
    # Separate the two partially observable legs of the Oct 30 reconstruction.
    a=xx.get_loc(R['asOf']);ids0=match(a)
    proj=np.median(path(ids0,end-a),axis=0)
    legs=[]
    for dt,through in [('2026-10-30','2026-11-25'),('2026-11-25','2026-12-07'),('2026-12-07','2026-12-11'),('2026-10-30','2026-12-11')]:
        l,r=xx.get_loc(dt),xx.get_loc(through)
        legs.append([pct(100*((100+proj[r-a])/(100+proj[l-a])-1)),pct(100*(p[r]/p[l]-1))])
    print('interim',legs,flush=True)
    return dict(name=name,prior=pct(prior[-1]),stress=stressRows,dates=dates,h=h,sourceStart=stamp(xx[start]),spot=float(p[-1]),ma=pct(p[-20:].mean()),nov=float(low),novDate=stamp(recent.idxmin()),oil=pct(oi[-1]),chg=pct(100*(p[-1]/p[-2]-1)),samples=samples,checks=checks,winter=winters,test=primary,phases=phases,records=records,legs=legs)
if __name__=="__main__":
    market=[model('미국 반도체',read('dfsox'),True),model('삼성전자',kr('005930',[185500,187000,182400,186900,175900]),False),model('SK하이닉스',kr('000660',[1234000,1270000,1229000,1268000,1165000]),False)]
    (OUT/'chip3-data.js').write_text('const chipThree='+json.dumps(market,ensure_ascii=False,allow_nan=False,separators=(',',':'))+';\n')

