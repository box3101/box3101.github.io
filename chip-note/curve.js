'use strict';
(()=>{
const {examples,markets,october}=curveData;
const md=d=>d?d.slice(5).replace('-','/'):'없음';
const val=n=>sign(n)+fixed(n,2), rtxt=n=>n.toFixed(3).replace('-','−');
const row=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';
const key=(c,n)=>'<span><i style="color:'+c+'"></i>'+n+'</span>';
const red='#c9533d', teal='#008573';
let mode=0,version=1,cursor,ds,a,b,c1,c2,actual;
function chart(){
  const el=$('curvePlot'),w=el.clientWidth,h=el.clientHeight;
  if(!w||!ds)return;
  const last=ds.length-1,low=Math.min(...a,...b),high=Math.max(...a,...b);
  const x=i=>24+(w-48)*i/last,y=v=>h-40-(v-low)/(high-low||1)*(h-67);
  let g='';
  if(mode===2){
    const ids=ds.map((d,i)=>d>='2027-02-10'&&d<='2027-02-19'?i:-1).filter(i=>i>=0);
    if(ids.length)g+=rect(x(ids[0])-3,6,x(ids.at(-1))-x(ids[0])+6,h-34,'#d8f4ee',4);
  }
  for(let j=0;j<4;j++)g+=line(x(0),27+j*(h-67)/3,x(last),27+j*(h-67)/3,grey,1,'4 4');
  const draw=(v,c,dashed)=>'<path d="'+v.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p).toFixed(1)).join(' ')+'" stroke="'+c+'" stroke-width="'+(dashed?2.6:3.3)+'" '+(dashed?'stroke-dasharray="5 5"':'')+' stroke-linejoin="round" stroke-linecap="round" fill="none"/>';
  g+=draw(a,c1,false)+draw(b,c2,true);
  const ticks=w<440?4:6;
  for(let i=0;i<=ticks;i++){const k=Math.round(last*i/ticks);g+=txt(x(k),h-8,md(ds[k]))}
  g+=line(x(cursor),6,x(cursor),h-29,'#74859a',1,'4 3')+point(x(cursor),y(a[cursor]),5.6,c1)+point(x(cursor),y(b[cursor]),4.1,c2,'white',1.2);
  el.innerHTML=svg(w,h,g);
  const info=md(ds[cursor])+' · '+(mode===1?'주가 '+pct(actual[cursor]-100,2):'추정 지표 '+val(mode===0?actual[cursor]:a[cursor]));
  $('curvePosition').textContent=info;
  range('curveSlider',cursor,info);
}
function render(){
  let title,caption,note,stats,legend;
  const forecast=mode===2;
  $('curveExample').hidden=forecast;$('curveMarket').hidden=!forecast;
  $('curveChoice').hidden=mode===1;
  mark('curveChoice',version);mark('curveMode',mode);
  if(!forecast){
    const i=+$('curveExample').value;
    const r=examples[i],e=curveMath.sample(r,version);
    ds=r.dates;a=r.level;c1=red;c2=mode===0?blue:teal;
    actual=mode===0?e.wave:r.observed;
    b=curveMath.z(actual);
    legend=key(c1,'공개 차트에서 읽은 선')+key(c2,mode===0?'추정 공식':'실제 종가');
    const scope=r.forward?'기준일 다음 '+ds.length+'거래일':'과거 149거래일';
    caption=r.symbol+' · '+r.day+(i===0?' 추정':'')+' 기준 · '+scope+'. 두 선의 평균과 변동 폭을 각각 맞춰 모양을 비교해요.';
    if(mode===0){
       title='공개선과의 상관계수 '+rtxt(e.shape);
       stats=row('원본 표시값',val(r.legend))+row('추정 표시값',val(e.value))+row('하루 변화량 상관계수',rtxt(e.diff));
       note=i===3?'MS는 과거 구간만 보여요. 차트를 본 뒤 계산선을 하루 늦추면 상관계수가 '+rtxt(e.shift)+'로 높아져요. 위 수치는 날짜를 그대로 둔 결과예요.':
         i===4?'MS에서 추정한 세 기간 평균을 아마존에 적용했어요. 실제 주가와 공개선의 상관계수는 '+rtxt(r.actualShape)+'였어요.':
         (i===0?'그림이 잘려 40일만 비교했어요. 표시값은 66일째로 가정했어요. ':'')+'2013년 세미나 그림을 보고 계산식을 골랐어요. 같은 자료에서 얻은 수치예요.';
    }else{
       const ret=r.forward?r.observed.at(-1)-100:delta(r.observed[0],r.observed.at(-1));
       title=(r.forward?ds.length+'거래일 후 ':'표시 기간 ')+pct(ret,2);
       stats=row('공개선과 실제 주가의 상관계수',rtxt(r.actualShape))+row('비교 기간',md(ds[0])+' – '+md(ds.at(-1)));
       note=r.forward?'공개 차트의 빨간 선은 전환 시점을 보는 지표예요. 주가 등락률은 기준일 종가와 비교했어요.':'MS는 과거에 그려진 구간이에요. 슬라이더는 12월 2일 종가를 기준으로 하고 위 등락률은 첫날과 마지막 날을 비교해요.';
    }
  }else{
    const i=$('curveMarket').selectedIndex,m=markets[i===1?1:0];
    const f=i===2?october:m.now;ds=f.dates;
    const v=f.variants[version],test=m.tests[version],t=test.turns,[n,h,u]=test.offsets[0];
    a=curveMath.series(f.prior,195,67,version);
    b=curveMath.series(f.prior,195,67,1-version);
    c1=blue;c2='#a66627';
    const names=['21·63일 가중','21·42·63일 평균'];
    legend=key(c1,names[version])+key(c2,names[1-version]);
    const mid=ds.findIndex(d=>d>='2027-02-15');
    title=i===2?'2월 중순은 범위 밖이에요':md(ds[mid])+' 주기선이 12/11보다 '+(a[mid]>a[0]?'높아요':'낮아요');
    stats=row('주요 고점 후보',md(v.turns[0]))+row('주요 저점 후보',md(v.turns[1]))+row('방향 적중 · 늘 상승',h+'/'+n+' · '+u+'/'+n)+row('전환점 적중 · 비교 기준',fixed(100*t.hits/t.calls,1)+'% · '+fixed(t.control,1)+'%');
    note=i===2?'인터뷰 직전 자료로 그리면 2월 4일에 끝나요. 임의로 기간을 늘리지 않았어요.':(i===1?'SOX는 미국 반도체지수예요. 미국 2월 15일은 휴장 예정이라 다음 거래일을 봐요.':'코스피는 한국 시장 전체를 나타내요. 반도체 두 종목의 전망은 아래에서 따로 볼 수 있어요.');
    caption=m.market+' · '+ds[0]+'부터 '+ds.at(-1)+'까지 66거래일. '+(i===2?'':'연두색은 2월 10~19일이에요. ')+'파란 실선 기준으로 집계해요. 지표값을 주가 등락률로 해석할 수 없어요.';
  }
  cursor=forecast&&ds.includes('2027-02-15')?ds.indexOf('2027-02-15'):forecast&&ds.includes('2027-02-16')?ds.indexOf('2027-02-16'):ds.length-1;
  $('curveSlider').max=ds.length-1;
  $('curveFinding').textContent=title;$('curveStats').innerHTML='<dl>'+stats+'</dl>';
  $('curveNote').textContent=note;$('curveFoot').textContent=caption;$('curveLegend').innerHTML=legend;
  $('curvePlot').setAttribute('aria-label',title+'. '+caption);chart();
}
bind('curveMode',i=>{mode=i;render()});
bind('curveChoice',i=>{version=i;render()});
$('curveMarket').onchange=render;
$('curveExample').onchange=()=>{version=+$('curveExample').value>=3?1:0;render()};
$('curveSlider').oninput=e=>{cursor=+e.target.value;chart()};
touchPlot('curvePlot',(x,w)=>{cursor=Math.max(0,Math.min(ds.length-1,Math.round((x-24)/(w-48)*(ds.length-1))));chart()});
window.addEventListener('resize',chart);
$('curveTable').innerHTML='<div class="turn-table"><table class="ui-table"><thead><tr><th>차트</th><th>원본</th><th>세 기간</th><th>두 기간</th></tr></thead><tbody>'+
examples.map((r,i)=>'<tr><th scope="row">'+['애플 2월','애플 3월','IBM','MS','아마존'][i]+'</th><td>'+val(r.legend)+'</td>'+[1,0].map(j=>{const x=curveMath.sample(r,j).value;return '<td>'+(val(x)===val(r.legend)?'<strong>'+val(x)+'</strong>':val(x))+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div>';
render();
})();
