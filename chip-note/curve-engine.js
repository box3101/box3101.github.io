// Empirical estimates built from public chart measurements, independent of vendor software.
const curveMath=(()=>{
  function series(p,start,n,method=1,lag=132){
    if(start-lag-63<0||start+n-1-lag>=p.length)throw RangeError('Missing input');
    return Array.from({length:n},(_,i)=>{
      const k=start+i-lag;
      const roc=m=>100*(p[k]/p[k-m]-1);
      return (roc(21)+(method===1?roc(42):roc(63))+roc(63))/3;
    });
  }
  const change=a=>a.slice(1).map((x,i)=>x-a[i]);
  const z=a=>{
    const m=a.reduce((s,x)=>s+x,0)/a.length;
    const sd=Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/a.length);
    return a.map(x=>(x-m)/(sd||1));
  };
  function corr(a,b){const y=z(b);return z(a).reduce((s,x,i)=>s+x*y[i],0)/a.length}
  function sample(r,v){
    const wave=series(r.prior,196,r.level.length,v);
    return {wave,shape:corr(wave,r.level),diff:corr(change(wave),change(r.level)),
      shift:corr(series(r.prior,196,r.level.length,v,133),r.level),
      value:series(r.prior,r.prior.length-1+(r.forward?66:0),1,v)[0]};
  }
  return {series,sample,z,change,corr};
})();
