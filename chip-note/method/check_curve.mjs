// Run node check_curve.mjs to verify the deployed measurements and scorecard offline.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {digestCanonicalValue} from './rea/canonicalDigest.mjs';
import {sameJsonValue} from './rea/comparisonSemantics.mjs';
import {comparisonStatusForRows} from './rea/comparisonStatus.mjs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const rule=JSON.parse(read('curve-rule.json'));
assert.equal(digestCanonicalValue(rule),'bc2489decce5e0af0853a05449f7dfdb541340448389628c7b5bba64b24e5a6b');
const data=JSON.parse(read('../curve-data.js').trim().slice('const curveData='.length,-1));
const calc=runInNewContext(read('../curve-engine.js')+'\ncurveMath');
const near=(a,b,e=.0000006)=>assert(Math.abs(a-b)<e,JSON.stringify([a,b]));
const rounds=n=>+n.toFixed(2);
const compare=(actual,expected)=>({status:sameJsonValue(rounds(actual),expected)?'unchanged':'changed'});
assert(sameJsonValue(data.examples.map(r=>r.legend),[2.06,-19.46,-2.78,4.3,17.69]));
for(const v of [0,1]){
  const rows=data.examples.map((r,i)=>{
    const c=calc.sample(r,v);
    assert.equal(r.level.length,[40,66,66,149,66][i]);
    for(const k of ['value','shape','diff','shift'])near(r.stats[v][k],c[k]);
    near(calc.corr(r.level,r.observed),r.actualShape);
    if(i===4&&v===1)assert(c.shape>.99&&r.observed.at(-1)<90);
    const row=compare(c.value,r.legend);
    console.log(r.symbol,r.day,'formula',v,'legend',row.status,'r',c.shape.toFixed(4));
    return row;
  });
  assert.equal(comparisonStatusForRows(rows),'changed'); // A single rule cannot reproduce every legend.
  assert.equal(comparisonStatusForRows(v?rows.slice(3):rows.slice(0,3)),'unchanged');
  assert((v?rows.slice(0,3):rows.slice(3)).every(q=>q.status==='changed'));
  for(const f of [data.october,...data.markets.map(m=>m.now)]){
    const wave=calc.series(f.prior,195,67,v);
    assert.equal(f.dates.length,67);assert.equal(f.prior.length,196);
    wave.forEach((x,i)=>near(f.variants[v].values[i],x));
  }
  assert.equal(data.october.dates.at(-1),'2027-02-04');
  const kospi=data.markets[0].now;
  data.october.dates.slice(30).forEach((d,i)=>{
     assert.equal(kospi.dates[i],d);
     near(data.october.variants[v].values[i+30],kospi.variants[v].values[i]);
  });
  for(const m of data.markets){
    const {log,turns,offsets}=m.tests[v];
    let end='',correct=0,bull=0,hits=0,calls=0,control=0;
    log.forEach(([a,b,x,y,signal],i)=>{
      assert(a>=end&&a<b&&b<='2026-12-11');end=b;
      correct+=+(x===y);bull+=+y;
      signal.forEach((s,k)=>{
        if(s==null)return;
        calls++;
        log.forEach((row,j)=>{
          const t=row[5][k];
          if(t==null||Math.abs(s-t)>5)return;
          if(i===j)hits++;else control++;
        });
      });
    });
    assert.equal(offsets.length,66);
    assert(sameJsonValue(offsets[0],[log.length,correct,bull]));
    assert.equal(hits,turns.hits);assert.equal(calls,turns.calls);
    near(100*control/(log.length-1)/calls,turns.control,.00051);
    console.log(m.market,v,log.length,correct,bull,hits,calls);
  }
}
console.log('Comparison checks passed',digestCanonicalValue(data));
