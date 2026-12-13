// Offline differential verification of the fixed interview criteria and alternative reconstructions.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {digestCanonicalValue} from './rea/canonicalDigest.mjs';
import {sameJsonValue} from './rea/comparisonSemantics.mjs';
import {comparisonStatusForRows} from './rea/comparisonStatus.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const rules=JSON.parse(read('interview-rules.json'));
assert.equal(digestCanonicalValue(rules),'491dbd64c8c43b94dce356f507128e29407255af6bfbddf0e05a314bce4b575c');
const data=p=>JSON.parse(read('../'+p+'-data.js').split('=')[1].trim().slice(0,-1));
const ref=data('curve'),feb=data('feb'),z=data('interview'),ds=z.calendar;
const a=ds.indexOf(rules.low),b=ds.indexOf(rules.through);
assert.equal(a,26);assert.equal(b,71);assert.equal(ds[66],'2027-02-04');
assert(sameJsonValue(ds,feb.dates));assert(sameJsonValue(z.actual.closes,feb.actual));
assert.equal(ds[z.actual.closes.length-1],rules.report);
assert.equal(z.analogs.length,31);
const low=y=>{
  let value=0,pivot=null;
  for(let i=1;i<y.length-1;i++)if(y[i-1]>y[i]&&y[i]<=y[i+1]){
    const p=Math.min(Math.max(...y.slice(0,i)),Math.max(...y.slice(i+1)))-y[i];
    if(p>value){value=p;pivot=i}
  }
  return pivot;
};
const tag=v=>({status:v==null?'unknown':sameJsonValue(v,true)?'unchanged':'changed'});
const judge=([p,up],shift=0)=>comparisonStatusForRows([tag(p===null?null:Math.abs(p+shift-a)<=rules.lowTolerance),tag(up)]);
const check=r=>{
  assert.equal(r.path.length,76);assert.equal(low(r.path),r.pivot[0]);assert.equal(r.pivot[1],r.path[b]>r.path[a]);
};
for(const [i,v] of z.cycles.entries()){
  check(v);
  ref.october.variants[i].values.forEach((q,j)=>assert(Math.abs(v.path[j]-q)<1e-6));
}
const same=[],robust=[],majority=[];
for(const [i,r] of z.analogs.entries()){
   check(r);assert.equal(i+1,r.mask);
   assert.equal(r.neighbours.length,rules.neighbours);
   assert.equal(r.paired.filter(t=>t>0).length,r.ups);
   let end='';
   for(const [start,finish] of [...r.neighbours].sort()){
      assert(start>=end&&start<finish&&finish<=rules.asOf);end=finish;
   }
   if(judge(r.pivot)==='unchanged'){
      same.push(r.mask);
      if(r.ups>rules.neighbours/2)majority.push(r.mask);
      if(r.checks.every(q=>judge(q)==='unchanged')&&z.variants.every(([d,k,rows])=>judge(rows[i],k)==='unchanged'))robust.push(r.mask);
   }
}
for(const s of Object.values(z.season)){check(s.mean);check(s.median)}
const winter=z.season[20].returns;
assert.equal(winter.filter(x=>x>0).length,13);
assert.equal(new Set(z.sensitivity.windows.map(q=>q.slice(0,3).join('-'))).size,30);
let end='';
for(const [start,finish,truth,calls] of z.tests){
   assert(start>=end&&start<finish&&finish<=rules.asOf);end=finish;
   assert.equal(calls.length,31);assert.equal(typeof truth[1],'boolean');
}
assert.equal(z.tests.length,48);
for(const [m,v] of [[19,29],[31,26]])assert.equal(z.tests.filter(q=>q[2][1]===q[3][m-1][1]).length,v);
assert.equal(z.tests.filter(q=>q[2][1]).length,26);
assert(sameJsonValue(same,[19]));assert.equal(robust.length,0);assert.equal(majority.length,0);
console.log({same,robust,majority,digest:digestCanonicalValue(z)});
