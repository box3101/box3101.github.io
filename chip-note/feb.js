'use strict';
(()=>{
const root=febData, fit=root.grid.order[0];
const models=['weekly','base',root.challenger,fit], names=['기존 주봉','기본 일봉','반복성 일봉','사례 맞춤 일봉'];
const origins=['2026-10-30','2026-12-04','2026-12-11'];
const short=d=>d?d.slice(5).replace('-','/'):'없음';
const datestr=d=>d?Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일':'없음';
const show=(v)=>v?'상승':'하락';
const get=(m,o)=>m==='weekly'?root.weekly.paths[o]:root.paths[o][m];
const tests=m=>m==='weekly'?root.weekly.tests:root.tests[m];

const table=(h,r)=>'<div class="turn-table"><table class="ui-table"><thead><tr>'+h.map(s=>'<th scope="col">'+s+'</th>').join('')+'</tr></thead><tbody>'+r.map(v=>'<tr><th scope="row">'+v[0]+'</th>'+v.slice(1).map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
let selected=0,mode=0,ds,values,cut,cursor,mid,low,peak,week;
function graph(){
 const el=$('febPlot'),w=el.clientWidth,h=el.clientHeight;
 if(!w||!ds)return;
 const min=Math.min(...values),max=Math.max(...values);
 const x=i=>24+(w-48)*i/(values.length-1);
 const y=i=>h-47-(values[i]-min)/(max-min||1)*(h-83);
 let g='';
 const band=ds.map((d,i)=>[d,i]).filter(([d])=>d>='2027-02-10'&&d<='2027-02-19');
 const pad=(x(1)-x(0))/2;
 const a=Math.max(x(0),x(band[0][1])-pad),b=Math.min(x(ds.length-1),x(band.at(-1)[1])+pad);
 g+=rect(a,15,b-a,h-50,'#e3f3f0',4);
 for(let i=0;i<=3;i++)g+=line(x(0),36+i*(h-83)/3,x(ds.length-1),36+i*(h-83)/3,'#e2e9f1',1,'4 4');
 const seg=(start,end,after)=>'<path d="'+values.slice(start,end+1).map((v,j)=>(j?'L':'M')+x(start+j).toFixed(2)+' '+y(start+j).toFixed(2)).join(' ')+'" stroke="'+(after?'#c66b32':blue)+'" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none" '+(after?'stroke-dasharray="5 5"':'')+'/>';
 g+=seg(0,cut,false);
 if(values.length-1>cut)g+=seg(cut,values.length-1,true)+line(x(cut),24,x(cut),h-38,'#bdc6d6',1,'4 4');
 const ticks=w<425?4:6;
 for(let j=0;j<=ticks;j++){
    const i=Math.round((values.length-1)*j/ticks);
    g+=txt(x(i),h-8,short(ds[i]));
 }
 g+=line(x(cursor),16,x(cursor),h-33,'#8493aa',1.2,'3 3')+point(x(cursor),y(cursor),5.5,blue);
 for(const [d,isTop] of [[peak,true],[low,false]]){
    const i=ds.indexOf(d);if(i<0)continue;
    const col=isTop?'#ac501e':'#087c6f';
    g+=point(x(i),y(i),4.6,col);
    const xx=Math.min(w-42,Math.max(42,x(i)));
    g+='<text x="'+xx+'" y="'+(y(i)+(isTop?-13:20))+'" text-anchor="middle" style="fill:'+col+';font-weight:700;paint-order:stroke;stroke:#fff;stroke-width:4px">'+(isTop?'고점 ':'저점 ')+short(d)+'</text>';
 }
 el.innerHTML=svg(w,h,g);
 const info=short(ds[cursor])+' · '+(cursor>cut?'연장 구간':cursor===cut?'기본 끝':cursor===0?'기준일':'기본 구간');
 $('febPosition').textContent=info;
 range('febRange',cursor,info);
}
function render(){
 const key=models[mode],origin=origins[selected],r=get(key,origin),base=tests(key).partitions[0];
 week=mode===0;
 const idx=cycleCalendar.indexOf(origin);
 ds=week?r.dates:cycleCalendar.slice(idx,idx+r.wave.length);
 values=r.wave;cut=week?13:66;low=r.low;peak=r.peak;
 mid=ds.indexOf(week?'2027-02-12':'2027-02-15');
 const start=week?'2026-12-11':selected===2?'2026-12-11':'2026-12-07';
 const up=values[mid]>values[ds.indexOf(start)];
 cursor=mid;$('febRange').max=values.length-1;
 $('febExtend').hidden=values.length===cut+1;
 $('febResult').textContent=selected===0?['연장하면 2월 중순과 겹쳐요','2월 중순이 12월 초보다 낮아요','상승 방향은 비슷해요','코스피에서는 엇갈렸어요'][mode]:selected===2?['1월 말부터 선이 꺾여요','2월 중순 직전엔 주춤해요','기본 일봉과 같은 선이에요','1월 말 저점 뒤 반등해요'][mode]:['1월 말에 고점이 나와요','2월 중순까지 올라요','2월 중순에 저점이 나와요','1월 고점 뒤 내려와요'][mode];
 const readings=[
 ['기존 13주는 1월 29일에 끝나요. 주기 3개를 그대로 3주 연장하면 2월 12일 주간이 가장 높아요. 12월 초 저점은 나타나지 않아요.','12월 2일 고점 뒤 1월 중순까지 내려와요. 2월엔 반등해도 12월 7일 선의 높이에 못 미쳐요.','여러 기간에 비슷한 시점에서 오르내린 주기를 골랐어요. 2월 중순이 12월 7일보다 높지만 그사이 1월에 저점을 만들어요.','미국 공개 차트에 가장 가까운 조건을 썼어요. 12월 말부터 내려가며 2월 중순까지 오른다는 흐름을 재현하지 못했어요.'],
 ['12월 11일 주간 저점과 1월 29일 주간 고점이 나와요. 2월 중순에는 12월보다 높은 상태에서 내려와요.','12월 4일까지 보고 계산하면 2월 19일 고점 후보가 나와요. 인터뷰 뒤 한 달의 가격이 더 들어간 결과예요.','2월 15일은 12월 7일보다 높지만, 2월 중순만 보면 내려와요.','2월 중순이 12월 초보다 높지만, 1월 18일 고점 뒤로 선이 내려와요.'],
 ['2월 중순이 12월보다 높아도 1월 말 이후에는 선이 살짝 내려와요. 촬영 직전 계산과 고점이 달라졌어요.','1월 초 저점 이후 2월 중순까지 전반적으로 높아지지만, 마지막 5거래일에는 소폭 내려와요.','12월 11일에는 두 방법이 같은 주기 세 개를 골랐어요. 두 번 확인한 신호로 셀 수 없어요.','1월 초에 올랐다가 1월 29일 저점 이후 다시 올라요. 공개 예시에 맞춰 고른 결과라 주의해서 봐야 해요.']
 ];
 $('febRead').textContent=readings[selected][mode];
 const item=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>';
 $('febVerdict').innerHTML='<dl>'+item(short(start)+' → '+short(ds[mid]),show(up))+item('주요 고점 후보',peak?datestr(peak)+(week?' 주간':''):'없음')+item('주요 저점 후보',low?datestr(low)+(week?' 주간':''):'없음')+'</dl>';
 $('febTest').textContent='과거 '+base[0]+'구간에서 '+(week?'6주 뒤와 15주 뒤':'26거래일 뒤와 71거래일 뒤')+'를 비교했어요. 방향은 모형이 '+base[1]+'번, 매번 상승으로 보면 '+base[2]+'번 맞았어요.';
 $('febCaption').textContent='2026.'+short(origin).replace('/','.')+' 기준 · '+r.periods.map(t=>Number(t.toFixed(1))).join(' · ')+(week?'주':'거래일')+' 합성. '+(selected===0?'점선은 기본 '+(week?'13주':'66거래일')+' 이후를 연장한 부분이에요. ':'')+'세로축은 주기 모양만 보여줘요. 주가나 수익률을 뜻하지 않아요.';
 $('febPlot').setAttribute('aria-label',names[mode]+' '+origin+' 기준. '+$('febResult').textContent+' '+$('febRead').textContent);
 mark('febWhen',selected);graph();
}
const cycleCalendar=root.dailyCalendar;
bind('febWhen',i=>{selected=i;render()});
$('febMethod').onchange=e=>{mode=e.target.selectedIndex;render()};
$('febRange').oninput=e=>{cursor=+e.target.value;graph()};
touchPlot('febPlot',(x,w)=>{cursor=Math.max(0,Math.min(values.length-1,Math.round((x-24)/(w-48)*(values.length-1))));graph()});
$('febPublic').innerHTML=table(['공개 시기','기본 일봉','사례 맞춤'],['애플 12월 저점','MS 8월 말 고점','MS 10월 초 저점'].map((s,i)=>[s,...[root.fits.base,root.grid.fits[fit]].map(f=>{let [d,g]=f.dates[i];return g?short(d):'<strong>'+short(d)+'</strong>'})]));
$('febCompare').innerHTML=table(['방법','방향','적중','늘 상승'],models.map((m,i)=>{
 const v=get(m,origins[0]),b=tests(m).partitions[0];
 return [names[i],show(i?v.rise:v.wave[15]>v.wave[6]),b[1]+'/'+b[0],b[2]+'/'+b[0]];
}));
ref('코스피 2월 전망 재검토','11월 2일 촬영 직전 종가는 10월 30일이에요. 휴장일은 예정 기준이며, 기본 기간을 넘긴 표시는 칩노트의 사후 계산이에요.',[
 ['촬영일·인터뷰','https://www.youtube.com/watch?v=K0hJd_zg-mc&t=310s'],['연도별 코스피 종가','https://github.com/FinanceData/fdr_krx_data_cache/tree/feadd8a549fe59014d3d5bd317201392d10f198c/data/index/year_ks11'],['휴장일','https://jangjeon.kr/events/holidays/'],['검증 방법','https://github.com/box3101/box3101.github.io/tree/master/chip-note/method']]);
window.addEventListener('resize',graph);render();
})();

