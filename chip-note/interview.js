'use strict';
(()=>{
const d=interviewData,ds=d.calendar,md=i=>i==null?'없음':ds[i].slice(5).replace('-','/');
const median=a=>{const s=[...a].sort((u,v)=>u-v);return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2};
const legend=(one,two,band)=>'<span><i></i>'+one+'</span>'+(two?'<span><i class="iv-second"></i>'+two+'</span>':'')+(band?'<span><i class="iv-band"></i>2월 중순</span>':'');
const bits=[...$('ivBits').querySelectorAll('button')];
let mode=0,mask=19,cursor=71,u,v,pivot,term;
function graph(){
 const el=$('ivGraph'),w=el.clientWidth,h=el.clientHeight;if(!w||!u)return;
 const last=u.length-1,all=u.concat(v||[]),lo=Math.min(...all),hi=Math.max(...all);
 const x=j=>24+(w-48)*j/last,y=q=>h-52-(q-lo)/(hi-lo||1)*(h-91);
 let g='';
 if(mode!==3)g+=rect(x(68)-3,18,w-24-x(68)+3,h-51,'#ddf4ee',4);
 for(let j=0;j<4;j++)g+=line(x(0),39+(h-91)*j/3,x(last),39+(h-91)*j/3,grey,1,'4 4');
 const curve=(a,start,end,c,stroke)=>'<path d="'+a.slice(start,end+1).map((q,i)=>(i?'L':'M')+x(i+start).toFixed(1)+' '+y(q).toFixed(1)).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+stroke+'"/>';
 if(v)g+=curve(v,0,last,'#bc6b30','4 5');
 g+=curve(u,0,mode===1?66:last,blue,'');
 if(mode===1)g+=curve(u,66,last,'#bc6b30','4 5');
 g+=line(x(26),22,x(26),h-33,'#a9b6c9',1,'4 3');
 for(let j=0;j<=(w<450?4:6);j++){const k=Math.round(last*j/(w<450?4:6));g+=txt(x(k),h-9,md(k))}
 g+=line(x(cursor),12,x(cursor),h-32,'#687b96',1,'3 3')+point(x(cursor),y(u[cursor]),5,blue);
 if(v)g+=point(x(cursor),y(v[cursor]),4,'#bc6b30');
 for(const [i,s,c] of [[pivot,'저점','#007c71'],[term,mode===3?'기준일':'비교일','#254a9d']]){
   if(i==null)continue;
   const xx=Math.max(43,Math.min(w-43,x(i)));
   g+=point(x(i),y(u[i]),4.3,c);
   const yy=y(u[i])+(s==='저점'?19:-13);
   g+='<text x="'+xx+'" y="'+yy+'" text-anchor="middle" style="font-weight:700;fill:'+c+';paint-order:stroke;stroke:white;stroke-width:4px">'+s+' '+md(i)+'</text>';
 }
 el.innerHTML=svg(w,h,g);
 const desc=md(cursor)+' · '+(mode===3?nf(u[cursor],2)+'점':mode===1?'지표 '+u[cursor].toFixed(2):pct(u[cursor],2));
 $('ivPosition').textContent=desc;range('ivPicker',cursor,desc);
}
function render(){
 mark('ivTabs',mode);
 $('ivChoice').hidden=mode>=2;$('ivPeriod').hidden=mode!==0;$('ivEquation').hidden=mode!==1;
 $('ivFilters').hidden=mode!==2;bits.forEach(btn=>{btn.setAttribute('aria-pressed',String(!!(mask&Number(btn.dataset.v))));btn.disabled=mask===Number(btn.dataset.v)});
 let title,explanation,stats,note,foot,keys;
 term=mode===3?26:71;cursor=mode===3?30:71;v=null;
 if(mode===0){
  const n=+$('ivPeriod').value,s=d.season[n],r=s.returns,bull=r.filter(q=>q>0).length;
  u=s.median.path;v=s.mean.path;pivot=u.indexOf(Math.min(...u.slice(0,42)));if(pivot===0)pivot=null;
  title=n+'번의 겨울 중 '+bull+'번 올랐어요';
  explanation='과거 12월 7일과 이듬해 2월 15일의 종가를 비교했어요. 휴장이면 직전 거래일을 썼어요.';
  stats=[['겨울 수익률 중앙값',pct(median(r),2)],['가장 좋았던 겨울',pct(Math.max(...r),2)],['가장 나빴던 겨울',pct(Math.min(...r),2)]];
  note=n===20?'평소 10주간 상승 비율은 약 57%, 이 겨울 구간은 65%였어요. 20번만 비교해 정확한 반등 날짜를 정하긴 어려워요.':'평균선과 중앙값 선이 달라요. 기간을 바꿔도 상승 방향과 저점 날짜가 유지되는지 확인해 보세요.';
  foot='과거 각 해 10월 30일을 0%로 맞췄어요. 실선은 날마다 가운데 값, 점선은 평균이에요. 표의 수익률은 각 겨울 안에서 따로 계산했어요.';
  keys=legend(n+'년 중앙값','평균',true);
 }else if(mode===1){
  const r=d.cycles[1-$('ivEquation').selectedIndex];u=r.path;pivot=r.pivot[0];
  title='2월 중순까지의 상승은 안 보여요';
  explanation='촬영 직전인 10월 30일까지의 가격을 썼어요. 66거래일은 2월 4일에 끝나서 같은 계산으로 9거래일 더 그렸어요.';
  stats=[['주요 저점 후보',md(pivot)],['12/07 → 02/04',u[66]>u[26]?'상승':'하락'],['12/07 → 02/15',u[71]>u[26]?'상승':'하락']];
  note='주기선은 전환 시점을 짐작하는 지표예요. 이 값이 음수여도 그만큼 주가가 내린다는 뜻은 없어요.';
  foot='공개 차트에서 추정한 독립 계산이에요. 점선은 칩노트가 연장한 구간이에요. 윌리엄스가 한국 전망에 이 식을 썼는지는 알 수 없어요.';
  keys=legend('추정한 주기선','기간 연장',true);
 }else if(mode===2){
  const r=d.analogs[mask-1];u=r.path;pivot=r.pivot[0];
  const low=pivot!==null&&Math.abs(pivot-26)<=3,rise=r.pivot[1];
  title=low&&rise?'말한 시점과 방향은 비슷해요':rise?'상승은 맞지만 저점이 달라요':low?'저점은 비슷하지만 방향이 달라요':'시점과 방향이 모두 달라요';
  explanation='선택한 조건과 비슷한 과거 8개 구간의 중앙값 선이에요. 주요 저점은 '+md(pivot)+'이고 2월 15일이 12월 7일보다 '+(rise?'높아요.':'낮아요.');
  stats=[['실제로 오른 유사 사례',r.ups+' / 8'],['사례별 수익률 중앙값',pct(median(r.paired),2)],['과거 방향 적중',d.tests.filter(q=>q[2][1]===q[3][mask-1][1]).length+' / 48']];
  note=mask===19?'선은 올랐지만 8번 중 6번이 하락했어요. 날짜마다 중앙값을 만드는 사례가 달라져요. 이 조합을 채택할 근거가 부족해요.':'48번 중 무조건 상승은 26번 맞았어요. 이 표본은 12월~2월에 한정하지 않고 같은 거래일 수를 써서 나눴어요.';
  foot='10월 30일 이후를 추정한 모형이에요. 수급은 주가로 매수·매도 압력을 추정했어요. 저점은 12월 7일 전후 3거래일까지만 일치로 봤어요.';
  keys=legend('유사 사례 8개 중앙값',null,true);
 }else{
  u=d.actual.closes;pivot=u.indexOf(Math.min(...u));title='가장 낮았던 종가는 11월 25일';
  explanation='촬영 직전부터 12월 11일까지 살펴봤어요. 12월 7일 종가를 11일에 밑돌았어요. 2월 중순의 결과는 아직 알 수 없어요.';
  stats=[['11/25 종가',nf(u[pivot],2)],['12/07 종가',nf(u[26],2)],['12/11 종가',nf(u[30],2)]];
  note='11월 말 반등은 있었어요. 12월 7일 종가 대비 11일은 '+pct(delta(u[26],u[30]),2)+'였어요.';
  foot='한국 코스피 종가 기준이에요. 11월 25일은 이 구간에서 관측한 최저 종가예요. 이후 더 낮아질 수 있어요.';
  keys=legend('코스피 종가',null,false);
 }
 $('ivLegend').innerHTML=keys;$('ivFoot').textContent=foot;$('ivVerdict').textContent=title;
 $('ivExplain').textContent=explanation;$('ivCaution').textContent=note;
 $('ivNums').innerHTML='<dl>'+stats.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
 $('ivGraph').setAttribute('aria-label',title+'. '+explanation);$('ivPicker').max=u.length-1;graph();
}
bind('ivTabs',i=>{mode=i;render()});$('ivPeriod').onchange=$('ivEquation').onchange=render;
bits.forEach(btn=>btn.onclick=()=>{const k=mask^Number(btn.dataset.v);if(k){mask=k;render()}});
$('ivPicker').oninput=e=>{cursor=+e.target.value;graph()};
touchPlot('ivGraph',(x,w)=>{cursor=Math.max(0,Math.min(u.length-1,Math.round((x-24)/(w-48)*(u.length-1))));graph()});
window.addEventListener('resize',graph);render();
})();
