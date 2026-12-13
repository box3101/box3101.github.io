"""Independent analog study against public timing statements. Python 3 + pandas/numpy/openpyxl."""
from pathlib import Path
import json,sys,glob
import pandas as pd
import numpy as np
from timing import extrema
from curve import project
from datetime import date
HERE=Path(__file__).resolve().parent
R=json.loads((HERE/'interview-rules.json').read_text())
H=R['horizon']
K=R['neighbours']
ds=lambda x:x.strftime('%Y-%m-%d')
def tidy(a):return np.round(a,6).tolist()

def load(folder):
    d=pd.concat([pd.read_csv(folder/f'ohlc{y}.csv',parse_dates=['Date'],index_col='Date') for y in range(1995,2027)])
    assert d.index.is_unique and d.index.is_monotonic_increasing
    d=d.loc[:R['report']].copy()
    assert (d.Low<=d.Close).all() and (d.High>=d.Close).all()
    k=pd.read_excel(folder/'Oil_Korea_20Y.xlsx',sheet_name='주간 가격',skiprows=2,index_col=0)
    w=k.WTI.loc['2006-12-01':'2026-12-04']
    assert w.index.equals(pd.date_range('2006-12-01','2026-12-04',freq='W-FRI'))
    d['oilDate']=pd.Series(w.index,index=w.index).reindex(d.index-pd.Timedelta(days=7),method='ffill').to_numpy()
    d['oil']=100*w.pct_change(4,fill_method=None).reindex(d.oilDate).to_numpy()
    c=d.Close
    d['fear']=100*(1-d.Low/c.rolling(22).max())
    lo=np.minimum(c.shift(),d.Low);hi=np.maximum(c.shift(),d.High)
    deltas=pd.Series(np.where(c>c.shift(),c-lo,np.where(c<c.shift(),c-hi,0.)),index=d.index)
    d['flow']=100*deltas.rolling(20).sum()/(hi-lo).rolling(20).sum()
    d['day']=[date(2001,t.month,28 if t.month==2 and t.day==29 else t.day).timetuple().tm_yday for t in d.index]
    assert d.loc[R['historyStart']:,[ 'oil','fear','flow','day']].notna().all().all()
    assert (d.loc[R['historyStart']:].index-d.loc[R['historyStart']:].oilDate).min().days>=7
    return d,w

def seasonal(d,dt,years):
    a=[]
    for n in years:
        idx=d.index.searchsorted(dt-pd.DateOffset(years=n),side='right')-1
        assert idx.min()>=0 and d.index[idx.max()]<dt[0]
        p=d.Close.to_numpy()[idx]
        a.append(100*(p/p[0]-1))
    return np.array(a)

def point(d,t):
    z=d.iloc[t]
    prior=d.fear.iloc[t-1260:t]
    return dict(date=ds(d.index[t]),close=float(z.Close),oilDate=ds(z.oilDate),oil=round(float(z.oil),4),
        fear=round(float(z.fear),4),fearRank=round(float(100*(prior<=z.fear).mean()),3),
        maxFearDate=ds(d.fear.iloc[t-21:t+1].idxmax()),maxFear=round(float(d.fear.iloc[t-21:t+1].max()),4),
        flow=round(float(z.flow),4),past20=round(float(100*(z.Close/d.Close.iloc[t-20]-1)),4))

def solve(d,t,i,j,maskset=range(1,32),sizes=(K,)):
    # Never expose later prices to the search or the feature calculation.
    b=d.iloc[:t+1];p=b.Close.to_numpy()
    eligible=np.arange(b.index.searchsorted(R['historyStart']),t-H+1)
    gaps=np.arange(H+1)
    def shape(z):
        k=z[:,None]+gaps-132
        assert k.max()<=t
        return sum(p[k]/p[k-a] for a in [21,42,63])/3-1
    gap=np.abs(shape(eligible)-shape(np.array([t]))).mean(axis=1)
    raw=[gap]+[abs(b[k].to_numpy()[eligible]-b[k].iloc[-1]) for k in ['oil','fear','flow','day']]
    raw[-1]=np.minimum(raw[-1],365-raw[-1])
    dist=np.asarray(raw);dist=dist/np.maximum(1e-12,dist.mean(axis=1)[:,None])
    assert np.isfinite(dist).all()
    data={}
    for m in maskset:
        order=np.argsort(dist[[u for u in range(5) if m & (1<<u)]].sum(axis=0),kind='stable')
        selected=[]
        for z in eligible[order]:
            if all(abs(z-a)>=R['nonOverlap'] for a in selected):selected.append(int(z))
            if len(selected)==max(sizes):break
        assert len(selected)==max(sizes)
        ids=np.array(selected)
        paths=100*(p[ids[:,None]+gaps]/p[ids,None]-1)
        data[m]={}
        for n in sizes:
            med=np.median(paths[:n],axis=0)
            data[m][n]=(med,ids[:n],int(np.sum(paths[:n,j]>paths[:n,i])))
    return data

def score(y,i=26,j=71):
    low=extrema(y)[1]
    return [low,bool(y[j]>y[i])]

def evaluate(d,t):
    first=d.index.searchsorted(R['testStart'])
    origins=list(reversed(range(t-H,first-1,-H)))
    tests=[]
    for u in origins:
        sol=solve(d,u,26,71)
        truth=score(d.Close.to_numpy()[u:u+H+1])
        calls=[score(m[K][0]) for m in sol.values()]
        tests.append([ds(d.index[u]),ds(d.index[u+H]),truth,calls])
    return tests

def run(folder):
    d,w=load(folder)
    feb=json.loads((HERE.parent/'feb-data.js').read_text().split('=',1)[1].strip()[:-1])
    dt=pd.to_datetime(feb['dates'])
    assert len(dt)==76 and ds(dt[0])==R['asOf'] and ds(dt[-1])==R['checkUntil']
    t=d.index.get_loc(dt[0])
    assert d.index[t:].equals(dt[:len(d)-t])
    i=dt.get_loc(R['low']);j=dt.get_loc(R['through'])
    assert (i,j)==(26,71)
    def report(x):
        return dict(path=tidy(x),pivot=score(x))
    def signs(x):return [score(x)[0],score(x)[1],round(float(x[j]-x[i]),3)]
    print('Time indicators')
    cases=[]
    for day in [R['asOf'],*R['alternates'],'2026-11-25','2026-12-07',R['report']]:
        cases.append(point(d,d.index.get_loc(day)));print(cases[-1])
    # Calendar-aligned seasons and 2 fixed proxies, no use of the partial outcome.
    past=d.iloc[:t+1];x=seasonal(past,dt,range(1,31))
    season={}
    for n in R['seasonalYears']+[0]:
        values=x[:n] if n else x[[9,19,29]]
        co=100*((values[:,j]+100)/(values[:,i]+100)-1)
        avg=values.mean(axis=0);med=np.median(values,axis=0)
        season[n]=dict(mean=report(avg),median=report(med),returns=tidy(co))
        print('season',n,int((co>0).sum()),co.mean().round(2),np.median(co).round(2),signs(avg),signs(med))
    # Additional diagnostics chosen after comparing the calendar to the interview.
    # Independent leads at 70 calendar days, plus the same calendar with new anchors.
    baseDays=pd.bdate_range("2006-12-07","2025-12-07")
    def leads(days):
        pos=past.index.searchsorted(days,side='right')-1
        later=past.index.searchsorted(days+pd.Timedelta(days=70),side='right')-1
        vals=100*(past.Close.values[later]/past.Close.values[pos]-1)
        return [len(vals),int((vals>0).sum()),round(float(np.median(vals)),5)]
    cross=dict(ordinary=leads(baseDays),windows=[])
    for start in [R['asOf'],*R['alternates']]:
        grid=pd.to_datetime([a for a in feb['dailyCalendar'] if start<=a<='2027-03-31'])
        years=seasonal(past,grid,range(1,31))
        for n in R['seasonalYears']:
            for method in ('mean','median'):
                f=pd.Series(getattr(np,method)(years[:n],axis=0),index=grid)
                cross['windows'].append([start,n,method,ds(f.loc[:'2026-12-31'].idxmin()),
                    ds(f.loc['2027-01-01':'2027-03-15'].idxmax()),
                    bool(f[R['through']]>f[R['low']]),bool(f['2027-03-15']<f[R['through']])])
    proxy=[report(project(past.Close.values,t,v,H)) for v in [0,1]]
    for v,r in enumerate(proxy):
        a=np.asarray(r['path']);print('cycle',v,signs(a),a[[0,26,66,71]],a[23:30])
    sizes=[K]+R['checkK']
    out=solve(d,t,i,j,sizes=sizes)
    def serial(q,off=0):
        rows=[]
        for m in q:
            y,ids,n=q[m][K]
            rows.append(dict(mask=m,path=tidy(y),pivot=score(y,i-off,j-off),ups=n,
                neighbours=[[ds(d.index[a]),ds(d.index[a+H])] for a in ids],
                checks=[score(q[m][k][0],i-off,j-off) for k in sizes[1:]]))
        return rows
    rows=serial(out)
    variants=[]
    for day in R['alternates']:
        u=d.index.get_loc(day);off=u-t
        q=solve(d,u,i-off,j-off)
        variants.append([day,off,[score(a[K][0],i-off,j-off) for a in q.values()]])
    tests=evaluate(d,t)
    # A median of paths need not represent the majority of paired returns.
    for row in rows:
        c=past.Close
        legs=[]
        for aa,bb in row['neighbours']:
            u=c.index.get_loc(aa)
            assert ds(c.index[u+H])==bb
            legs.append(100*(c.iloc[u+j]/c.iloc[u+i]-1))
        row['paired']=tidy(np.array(legs))
        assert row['ups']==sum(p>0 for p in legs)
        m=row['mask'];y=row['path'];low,up=row['pivot']
        r=[(q[2],q[3][m-1]) for q in tests]
        hits=sum(a[1]==b[1] for a,b in r)
        if m in [1,2,4,8,16,31] or (low and abs(low-26)<=3):
            print(m,low,up,round(y[71]-y[26],2),row['ups'],row['checks'],[z[2][m-1] for z in variants],hits)
    print('baseline',len(tests),sum(q[2][1] for q in tests))
    print('rise,low,both',sum(z['pivot'][1] for z in rows),*[sum(abs((z['pivot'][0] or -80)-26)<=3 and (z['pivot'][1] or not check) for z in rows) for check in [False,True]])
    realised=d.iloc[t:]
    actual=dict(closes=realised.Close.tolist(),lows=realised.Low.tolist(),summary=cases)
    output=dict(sensitivity=cross,calendar=feb['dates'],analogs=rows,season=season,cycles=proxy,tests=tests,variants=variants,actual=actual,
        wti=[[ds(a),float(b)] for a,b in w.loc['2026-09-18':].items()])
    (HERE.parent/'interview-data.js').write_text('const interviewData='+json.dumps(output,separators=(',',':'),allow_nan=False)+';\n')
if __name__=='__main__':run(Path(sys.argv[1]))

