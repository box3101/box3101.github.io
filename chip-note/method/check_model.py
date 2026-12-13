"""Verify published arithmetic, all non-overlapping test windows and tabulated results."""
import json, math
from pathlib import Path
from datetime import date
src=(Path(__file__).resolve().parent.parent/'cycle-data.js').read_text(encoding='utf-8').strip()
data=json.loads(src.removeprefix('const cycleData=').removesuffix(';'))
targets={'kospi':(23,27,32),'us':(32,37,44),'kr':(26,31,37),'sk':(30,33,37),'samsung':(27,29,37),'daily':(31,37,41)}
for asset,expected in targets.items():
    m=data[asset]
    steps=66 if asset=='daily' else 13
    assert len(m['dates'])==steps*2+1 and m['dates'][steps]=='2026-12-11'
    assert m['dates']==sorted(set(m['dates']))
    assert len(m['periods'])==3 and len(m['waves'])==3 and len(m['matches'])==8
    for i in range(steps+1):
        cyc=sum(math.log1p(w[i]/100) for w in m['waves'])
        assert abs(100*math.expm1(cyc)-m['cycle'][i])<.005
        blend=.5*cyc+sum(.25*math.log1p(m[k][i]/100) for k in ('season','similar'))
        assert abs(100*math.expm1(blend)-m['mix'][i])<.005
    scores=[0,0,0]
    assert len(m['tests'])==(57 if asset=='daily' else 60)
    last=''
    for t in m['tests']:
        assert last<=t['d']<t['end']<='2026-12-11'
        assert 85<=(date.fromisoformat(t['end'])-date.fromisoformat(t['d'])).days<=106
        last=t['end']
        for key in ('mix','cycle','actual'):
            assert len(t[key])==steps+1 and t[key][0]==0 and all(math.isfinite(x) for x in t[key])
        positive=t['actual'][-1]>0
        scores[0]+=(t['cycle'][-1]>0)==positive
        scores[1]+=(t['mix'][-1]>0)==positive
        scores[2]+=positive
    assert tuple(scores)==expected
    print(asset,'OK',scores)
assert [r['overlap'] for r in data['replication']]==[False,True,False]*2
print('Public example sensitivity: OK')
