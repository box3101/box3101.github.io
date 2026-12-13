// Read the red pixel centre line of a known public chart, using a local RGBA buffer.
// The caller supplies {width,height,data}, such as a Canvas ImageData object.
// Crop and grid calibration depend on the exact size at which the picture was rendered.
export function redline({data,width,height},x0,x1,y0,y1,threshold=45){
  if(x0<0||y0<0||x1>=width||y1>=height||data.length!==4*width*height)throw RangeError('Crop outside RGBA frame');
  const out=[];
  for(let x=x0;x<=x1;x++){
    let sum=0,weights=0;
    for(let y=y0;y<=y1;y++){
      const i=4*(width*y+x);
      const weight=Math.max(0,data[i]-(data[i+1]+data[i+2])/2-threshold);
      sum+=weight*y;weights+=weight;
    }
    out.push(weights>0?sum/weights:null);
  }
  return out;
}
export function sampleDays(y,x0,anchor,step,first,n){
  const coords=y.flatMap((v,i)=>v==null?[]:[[i+x0,v]]);
  if(!coords.length)throw Error('Missing red trace');
  let j=0;
  return Array.from({length:n},(_,i)=>{
    const x=anchor+(first+i)*step;
    while(j+1<coords.length&&coords[j+1][0]<x)j++;
    const [a,b]=coords[j], [c,d]=coords[j+1]||coords[j];
    return -(c===a||x<=a?b:b+(d-b)*(x-a)/(c-a));
  });
}
