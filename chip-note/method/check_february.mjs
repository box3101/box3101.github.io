// Run after python -B february.py DATA_FOLDER. No remote access.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { digestCanonicalValue } from './rea/canonicalDigest.mjs';
import { sameJsonValue } from './rea/comparisonSemantics.mjs';
import { comparisonStatusForRows } from './rea/comparisonStatus.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const target=JSON.parse(read('targets.json'));
const expected='79814a9aec0163b7f0ca9a46da9b0744f34e42d73f097c2e87cee247ce128ef2';
assert.equal(digestCanonicalValue(target),expected);
const d=JSON.parse(read('../feb-data.js').trim().slice('const febData='.length,-1));
const status=(expected,observed)=>observed==null?'unknown':sameJsonValue(expected,observed)?'unchanged':'changed';
const checks=[...target.fit,...target.checks];
function match(row){
  const items=row.dates.map(([s,gap],i)=>{
    const [,,, ,lo,hi]=checks[i];
    const delta=s==null?90:Math.max(0,(Date.parse(lo)-Date.parse(s))/86400000,(Date.parse(s)-Date.parse(hi))/86400000);
    assert.equal(delta,gap);
    return {status:status(true,s==null?null:s>=lo&&s<=hi),delta};
  });
  const fit=items.slice(0,target.fit.length);
  assert.equal(row.hits,fit.filter(v=>v.status==='unchanged').length);
  assert.equal(row.gap,fit.reduce((t,v)=>t+v.delta,0));
  return comparisonStatusForRows(items);
}
function verify(order,modes,fits){
  const ranks=[...modes].sort((a,b)=>fits[b].hits-fits[a].hits||fits[a].gap-fits[b].gap||modes.indexOf(a)-modes.indexOf(b));
  assert(sameJsonValue(order,ranks));
  for(const m of modes) assert.notEqual(match(fits[m]),'unchanged');
}
verify(d.order,target.modeOrder,d.fits);verify(d.grid.order,d.grid.grid,d.grid.fits);
assert.equal(new Set(d.grid.grid).size,76);
for(const [asset,winner,indices,rows] of d.grid.holdout){
  const ranks=d.grid.grid.map(m=>{
    const gaps=d.grid.fits[m].dates.slice(0,3).filter((_,i)=>target.fit[i][1]!==asset).map(([s,g])=>g);
    return {m,hits:gaps.filter(g=>g===0).length,gap:gaps.reduce((a,b)=>a+b,0)};
  }).sort((x,y)=>y.hits-x.hits||x.gap-y.gap);
  assert.equal(ranks[0].m,winner);assert(sameJsonValue(indices.map(j=>d.grid.fits[winner].dates[j]),rows));
  for (const i of indices) assert.equal(target.fit[i][1],asset);
}
for(const [origin,paths] of Object.entries(d.paths)){
 const j=d.dates.indexOf(origin);
 assert(j>=0);
 for(const m of Object.values(paths)){
   assert(m.wave.every(Number.isFinite)&&m.wave[0]===0);
   assert.equal(m.periods.length,3);
   assert.equal(m.rise,j<=26?m.wave[71-j]>m.wave[26-j]:null);
   assert.equal(m.last,m.wave[71-j]>m.wave[66-j]);
   assert.equal(m.fromNow,m.wave[71-j]>m.wave[30-j]);
   if(j===0)assert.equal(m.defaultEnd,'2027-02-04');
 }
}
assert.equal(d.dates[26],'2026-12-07');assert.equal(d.dates[71],'2027-02-15');
assert.equal(d.dates[d.actual.length-1],'2026-12-11');
assert.equal(d.actual[26],5223.94);assert.equal(d.actual[30],5064.32);
const wk=d.weekly.paths['2026-10-30'];
assert.equal(wk.dates[13],'2027-01-29');
assert.equal(wk.dates[wk.wave.indexOf(Math.max(...wk.wave))],'2027-02-12');
assert.equal(wk.peak,'2027-02-12');assert.equal(wk.low,'2027-01-08');
for(const [k,r] of Object.entries({...d.tests,weekly:d.weekly.tests})){
 let last='';const v=[0,0,0,0,0,0];
 for (const [a,b,c,end,x,y,u,w] of r.log){
   assert(last<=a&&a<b&&b<c&&c<end&&end<=target.rules.backtestEnd);
   last=end;
   [x===u,u,x,y===w,w,y].forEach((flag,i)=>v[i]+=Number(flag));
 }
 assert(sameJsonValue([r.log.length,...v],r.partitions[0]));
 const tol=k==='weekly'?1:5;
 let hits=0,control=0,calls=0;
 r.signals.forEach((pair,i)=>pair.forEach((t,side)=>{
   if(t==null)return;
   ++calls;
   r.truth.forEach((row,j)=>{
     if(row[side]===null||Math.abs(t-row[side])>tol)return;
     if(i===j)hits++;else control++;
   });
 }));
 assert.equal(hits,r.turns.hits);assert.equal(calls,r.turns.calls);
 assert(Math.abs(r.turns.control-100*control/calls/(r.log.length-1))<.00051);
 console.log(k,r.log.length,'direction cases, turns and controls OK');
}
console.log('REA comparison, complete pattern',match(d.grid.fits[d.grid.order[0]]));
console.log('Target digest',expected,'result digest',digestCanonicalValue(d));

