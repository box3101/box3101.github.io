// Recalculate counts and paired-path summaries from the public derived series.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {digestCanonicalValue} from './rea/canonicalDigest.mjs';
import {sameJsonValue} from './rea/comparisonSemantics.mjs';
import {comparisonStatusForRows} from './rea/comparisonStatus.mjs';
const data=JSON.parse(readFileSync(new URL('../chip3-data.js',import.meta.url),'utf8').split('=')[1].trim().slice(0,-1));
const digest=digestCanonicalValue(data);
assert.equal(digest,'3f2a13180b79e3cf9b75f4df620ff3bdf42c304f0ba3c53a64bdcb35b3676bbd');
const med=r=>{const a=[...r].sort((a,b)=>a-b);return (a[(a.length-1)>>1]+a[a.length>>1])/2};
const count=(x,f)=>x.filter(f).length;
const near=(a,b)=>assert(Math.abs(a-b)<0.00002);
const status=[];
const check=(a,b)=>status.push({status:sameJsonValue(a,b)?'unchanged':'changed'});
for(const [i,m] of data.entries()){
 const h=m.h;
 assert.equal(m.dates[0],'2026-12-11');
 assert.equal(m.dates[h],i?'2027-02-15':'2027-02-16');
 assert.equal(m.samples.length,12);
 let last='';
 for(const a of [...m.samples].sort((a,b)=>a.date.localeCompare(b.date))){
   assert(last<a.date&&a.date<a.to&&a.to<=m.dates[0]);
   last=a.to;
   assert.equal(a.path[0],0);
   assert.equal(a.path.length,m.dates.length);
 }
 for(const n of [6,8,10,12]){
   const x=m.samples.slice(0,n),y=x.map(a=>a.path[h]),low=x.map(a=>Math.min(...a.path.slice(0,h+1))),s=m.checks[n];
   check([s[0],s[2],s[3],s[4],s[6]],[count(y,v=>v>0),n,count(low,v=>v<0),count(low,v=>v<=-5),count(low,v=>v<100*(m.nov/m.spot-1))]);
   near(s[1],med(y));near(s[5],med(low));
 }
 const t=m.records;
 last='';
 for(const [a,b] of [...t].reverse()){assert(last<a&&a<b&&b<=m.dates[0]);last=b}
 check(m.test,[t.length,count(t,r=>(r[2]>0)===(r[3]>0)),count(t,r=>r[3]>0),count(t,r=>r[2]>0),count(t,r=>r[2]>0&&r[3]>0)]);
 assert(m.test[1]<m.test[2]);
 assert.equal(m.phases.length,74);
 assert(m.samples.slice(0,8).every(r=>r.prior>m.prior));
 check([m.stress.length,count(m.stress,x=>x[2]>0),count(m.stress,x=>x[3]<=-5)],[[8,7,5],[7,6,3],[18,9,14]][i]);
 check(m.legs.map(a=>a[0]*a[1]>0),[false,true,i===0,false]);
 near(m.checks.winter[1],med(m.winter.map(r=>r[2])));
 console.log(m.name,m.test.slice(0,3),m.checks[8]);
}
assert.equal(comparisonStatusForRows(status),'unchanged');
console.log('Validated',status.length,'derived comparisons',digest);
