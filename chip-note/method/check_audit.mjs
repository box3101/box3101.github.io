// Validate the reconstructed values against prior published rules and recompute direction counts.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {digestCanonicalValue} from './rea/canonicalDigest.mjs';
import {sameJsonValue} from './rea/comparisonSemantics.mjs';
import {comparisonStatusForRows} from './rea/comparisonStatus.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const data=JSON.parse(read('../audit-data.js').split('=')[1].trim().slice(0,-1));
assert.equal(digestCanonicalValue(data),'dc4ce39bcbaa5b3a882636f02fe6c6e99c6e83c7a8315d9426606e65f4b41dd2');
const math=runInNewContext(read('../curve-engine.js')+'\ncurveMath');
const near=(x,y)=>assert(Math.abs(x-y)<1e-6);
const eq=(x,y)=>assert(sameJsonValue(x,y));
const check=(a,b)=>a.forEach((x,i)=>near(x,b[i]));
const {overlap:q,apple:d,markets}=data;
assert.equal(q.dates.length,38);near(math.corr(q.first,q.second),q.repeat);near(math.corr(q.first,q.price),q.actual);
const dirs=a=>math.change(a).map(Math.sign);
for(const [x,n] of [[q.second,34],[q.price,17]])assert.equal(dirs(q.first).filter((v,i)=>v===dirs(x)[i]).length,n);
const status=[];
for(const i of [0,1]){
 const a=math.series(d.prior,195,67,i);
 check(a,d.sample[i].value);
 status.push({status:sameJsonValue(+a.at(-1).toFixed(2),d.label)?'unchanged':'changed'});
 for(const m of markets){
   const v=m.variants[i],j=m.event,prior=[...m.prior];
   check(math.series(prior,195,67,i),v.now);
   assert.equal(m.feed[j],'2026-07-31');
   if(m.name!=='미국 SOX')assert.equal(m.dates[j],'2027-02-16');
   const k=195+j-132;
   near((prior[k]/prior[k-1]-1)*100,m.source[j]);
   prior[k]=prior[k-1];
   check(math.series(prior,195,67,i),v.flat);
   const stat=a=>[a.length,a.filter(x=>x[3]===x[4]).length,a.filter(x=>x[4]).length];
   eq(stat(v.rows),v.all);eq(stat(v.rows.filter(x=>x[2]>=.5)),v.gated);
   eq(v.phases[0],v.gated);assert.equal(v.phases.length,66);
   let last='';
   for(const [start,end] of v.rows){assert(start>=last&&start<end&&end<='2026-12-11');last=end}
   assert.equal(v.febUp,false);
 }
}
assert.equal(status[0].status,'unchanged');
assert.equal(comparisonStatusForRows(status),'changed');
eq(markets.map(m=>m.variants[1].all),[[57,27,41],[55,27,30],[55,27,34],[55,30,30]]);
console.log('Two independent computations agree. 2019 terminal label checks',status);
