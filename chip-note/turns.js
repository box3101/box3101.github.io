'use strict';
(()=>{
const models=['half','base','double','flex'];
const spec=['6개월','1년','2년','1년 재탐색'];
const topColor='#cf6236',lowColor='#008578',axis='#8494ac';
const idName={daily:'미국 SOX 일봉',us:'미국 SOX 주봉',kr:'한국 반도체 2사',kospi:'코스피',samsung:'삼성전자',sk:'SK하이닉스'};
const sm=d=>d?d.slice(5).replace('-','/'):'없음';
const dLabel=d=>d?Number(d.slice(5,7))+'월 '+Number(d.slice(-2))+'일':'없음';
const percent=n=>n.toFixed(1)+'%';
const share=s=>s.calls?100*s.hits/s.calls:0;
const table=(labels,rows)=>'<div class="turn-table"><table class="ui-table"><thead><tr>'+labels.map((v,i)=>'<th scope="col" class="'+(i===labels.length-1?'is-last':'')+'">'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((value,i)=>i?'<td>'+value+'</td>':'<th scope="row">'+value+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
let key,dat,raw,h,daily,now,selected=1,cursor,dates,slack;
function makeDates(t,trial){
  if(daily)return dat.dates.slice(trial*h,trial*h+h+1);
  const a=Date.parse(t.d+'T00:00:00Z');
  return Array.from({length:h+1},(_,i)=>new Date(a+i*604800000).toISOString().slice(0,10));
}
function norm(seq){
  const min=Math.min(...seq),range=Math.max(...seq)-min;
  return seq.map(x=>range?(x-min)/range:.5);
}
function plot(el,ds,curves,markers,active=null){
  const w=el.clientWidth,height=el.clientHeight;
  if(w<90)return;
  const replay=active===null;
  const L=21,R=w-22,T=replay?18:34,B=height-(replay?32:44);
  const x=i=>L+i*(R-L)/h,y=v=>B-v*(B-T);
  let g='';
  for(let i=0;i<=4;i++)g+=line(L,y(i/4),R,y(i/4),'#e1e7f0',1,i===0?'':'4 4');
  const tick=w<380?4:6;
  for(let k=0;k<=tick;k++){
    const i=Math.round(h*k/tick);
    g+=txt(x(i),height-8,sm(ds[i]));
  }
  const lead=norm(curves[0].v);
  if(!replay)g+='<defs><linearGradient id="cycleTint" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#416fd6" stop-opacity=".17"/><stop offset="1" stop-color="#416fd6" stop-opacity=".01"/></linearGradient></defs>';
  for(const [index,s] of [...curves.entries()].reverse()){
    const v=norm(s.v),d=v.map((f,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(f).toFixed(1)).join(' ');
    if(!index&&!replay)g+=path(d+' L'+R+' '+B+' L'+L+' '+B+' Z','none',0,'url(#cycleTint)');
    g+='<path d="'+d+'" stroke="'+s.c+'" stroke-width="'+(index&&!replay?1.6:index?2.2:2.7)+'" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-dasharray="'+(s.dash?'5 4':'')+'"/>';
  }
  if(!replay){
    g+=line(x(active),T-6,x(active),B,axis,1.2,'3 3')+point(x(active),y(lead[active]),4.5,blue);
  }
  markers.forEach((pair,j)=>pair.forEach((i,side)=>{
    if(i===null)return;
    const v=norm(curves[j].v)[i],p=x(i),q=y(v);
    const color=replay?curves[j].c:side?lowColor:topColor;
    g+=point(p,q,5.6,color);
    if(!replay){
      const loc=Math.max(42,Math.min(w-42,p));
      const label=(side?'저점 ':'고점 ')+sm(ds[i]);
      const ly=side?Math.min(height-23,q+18):q-14;
      g+='<text x="'+loc+'" y="'+ly+'" text-anchor="middle" style="fill:'+color+';font-weight:700;font-size:13px;stroke:#fff;stroke-width:4px;paint-order:stroke">'+label+'</text>';
    }
  }));
  el.innerHTML=svg(w,height,g);
}
function graph(){
  const overlays=$('turnStack').checked;
  const sets=[{v:now.line,c:blue}];
  if(overlays)models.forEach((m,i)=>{if(i!==selected)sets.push({v:dat[m].line,c:'#9facc4',dash:true})});
  plot($('turnGraph'),dates,sets,[now.turns],cursor);
  const change=cursor>0?now.line[cursor]-now.line[cursor-1]:0;
  const where=cursor===0?'기준일':cursor===now.turns[0]?'고점 후보':cursor===now.turns[1]?'저점 후보':change>0?'주기선 상승':change<0?'주기선 하락':'보합';
  $('turnCursor').textContent=sm(dates[cursor])+' · '+where;
  range('turnIndex',cursor,dates[cursor]+' '+where);
  $('turnExplain').textContent=(overlays?'회색 점선은 나머지 세 가지 설정이에요. 각 선의 높이는 따로 맞췄어요. ':'')+'윌리엄스의 공개 설명을 바탕으로 칩노트가 계산했어요. 선의 높이는 예상 주가나 수익률을 뜻하지 않아요.';
}
function summary(){
  const sc=now.score,diff=share(sc)-sc.control;
  const display=i=>now.turns[i]===null?'없음':dLabel(dates[now.turns[i]])+(daily?'':' 주간');
  const row=(name,value,amount,color)=>'<div class="turn-bar"><span>'+name+'</span><div><i style="width:'+amount+'%;background:'+color+'"></i></div><b>'+value+'</b></div>';
  $('turnOpinion').innerHTML='<div><span>고점 후보</span><strong>'+display(0)+'</strong></div><div><span>저점 후보</span><strong>'+display(1)+'</strong></div>';
  $('turnGraph').setAttribute('aria-label',idName[key]+' '+spec[selected]+' 입력에서 고점 '+display(0)+', 저점 '+display(1));
  $('turnRate').innerHTML='<h3>전환점 적중률 <small>±'+slack+' 허용</small></h3>'+row('선택한 모형',percent(share(sc)),share(sc),blue)+row('다른 기간과 짝짓기',percent(sc.control),sc.control,'#9aaac1')+'<p>'+raw.tests.length+'개 구간에서 후보 '+sc.calls+'개 중 <b>'+sc.hits+'개</b>를 맞혔어요.</p>';
  const msg=Math.abs(diff)<.1?'다른 구간과 짝지었을 때와 차이가 0.1%p도 안 돼요.':('비교 기준보다 '+fixed(diff)+'%p '+(diff>0?'높았어요.':'낮았어요.'));
  $('turnInterpret').textContent=msg+' '+(Math.abs(diff)>=5&&diff>0?'여러 조건을 비교해 우연히 차이가 났을 수 있어요.':'이 결과로 매매 날짜를 정하기는 어려워요.');
  $('turnSpec').textContent=now.periods.map(p=>Number(p.toFixed(1))).join(' · ')+(daily?'거래일':'주')+' 합성';
}
function stability(){
  $('turnCompareNote').textContent=idName[key]+' · 같은 기준일에 세 가지 분석 기간을 적용하고, 주기 길이를 더 촘촘하게 찾는 방법도 비교했어요. 결과를 보고 가장 잘 맞은 설정으로 바꾸지 않았어요.';
  $('turnComparison').innerHTML=table(['입력','고점','저점','적중률'],models.map((m,i)=>{
    const a=dat[m],v=a.turns.map(k=>k===null?'없음':sm(dates[k]));
    return [i===selected?'<strong>'+spec[i]+'</strong>':spec[i],...v,percent(share(a.score))];
  }));
  const gap=m=>dat[m].offsets.map(([wins,all,baseline])=>100*wins/all-baseline).sort((a,b)=>a-b);
  $('turnOffsets').innerHTML=table(['입력','기준 초과','차이 중앙값'],models.map((m,i)=>{
    const a=gap(m),mid=Math.floor(a.length/2),v=(a[mid]+a[a.length-mid-1])/2;
    return [i===selected?'<strong>'+spec[i]+'</strong>':spec[i],a.filter(u=>u>0).length+' / '+a.length,pct(v)+'p'];
  }))+'<p class="turn-meta">첫 검증일을 '+(daily?'하루씩 옮겨 66가지':'한 주씩 옮겨 13가지')+'로 다시 나눴어요. ‘기준 초과’는 다른 기간에 무작위로 짝지었을 때보다 잘 맞은 경우예요. 차이는 적중률에서 해당 비교 기준을 뺀 값이에요. 같은 과거 자료를 다시 쓰므로 독립적인 실험 횟수로 볼 수 없어요.</p>';
  $('turnHistory').innerHTML=table(['기준일','전망 끝','고점','저점'],now.vintages.map(row=>row.map(sm)));
}
function audit(){
  if(!$('turnAudit').open)return;
  const n=+$('turnTrialPick').value,t=raw.tests[n],cut=makeDates(t,n),pair=now.signals[n],truth=dat.truth[n];
  const approx=selected===1?t.cycle:now.replay[n];
  plot($('turnReplayPlot'),cut,[{v:approx,c:blue,dash:true},{v:t.actual,c:lowColor}],[pair,truth]);
  const rows=pair.map((p,i)=>{
    const r=truth[i],distance=Math.abs(r-p);
    let label=p===null?(r===null?'둘 다 없음':'예측 없음'):r===null?'실제 없음':distance<=(daily?5:1)?'<strong>적중</strong>':'불일치';
    return [i?'저점':'고점',p===null?'없음':sm(cut[p]),r===null?'없음':sm(cut[r]),label];
  });
  $('turnTrial').textContent=idName[key]+' · '+spec[selected];
  $('turnVerdict').innerHTML=table(['유형','예측','실제','결과'],rows);
  $('turnReplayPlot').setAttribute('aria-label',t.d+'부터 '+t.end+'까지 예측과 실제 전환점 비교');
  const s=now.score,format=(name,k)=>[name,k.hits+'/'+k.calls,percent(share(k)),percent(k.control)];
  $('turnTests').innerHTML='<p class="turn-meta">두 선의 높이를 따로 맞춰 전환 시기를 비교해요. 파란 점은 모형 후보, 초록 점은 실제 전환점이에요.</p><h3>판정 기준을 바꿔도 비슷할까?</h3>'+
   table(['조건','맞힘/후보','적중률','비교 기준'],[format('기본',s),format('고점만',s.side[0]),format('저점만',s.side[1]),format(daily?'±3일':'같은 주',now.tight),format('5% 이상',now.five),format('2022년부터',now.recent)])+
   '<p class="turn-note">기본 조건에서 실제 전환점 '+s.realized+'개 중 '+s.hits+'개를 맞혔고 '+(s.realized-s.hits)+'개를 놓쳤어요. 날짜를 좁히거나 실제 변동 폭을 5%로 높이는 시험은 각각 한 조건만 바꿨고, 최근 구간은 '+dat.recentN+'개예요.</p>';
}
function apply(i){
  selected=i;now=dat[models[i]];cursor=now.turns[0]??now.turns[1]??h;
  mark('turnMode',i);
  const htext=daily?'66거래일':'13주';
  const look=(daily?[126,252,504,252]:[26,52,104,52])[i];
  $('turnHorizon').textContent=(key==='kr'?'삼성전자·SK하이닉스 각 50% · ':'')+'최근 '+look+(daily?'거래일':'주')+'로 '+htext+' 예측 · '+sm(dates[0])+' ~ '+sm(dates[h])+(i===3?' · 주기 간격 재탐색':'');
  graph();summary();stability();audit();
}
function refresh(){
  key=$('cyAsset').value;dat=timingData[key];raw=cycleData[key];daily=key==='daily';h=daily?66:13;slack=daily?'5거래일':'1주';
  dates=raw.dates.slice(h);
  $('turnTrialPick').innerHTML=raw.tests.map((t,i)=>'<option value="'+i+'">'+t.d.replaceAll('-','.')+' ~ '+t.end.replaceAll('-','.')+'</option>').reverse().join('');
  $('turnIndex').max=h;
  apply(selected);
}
function drawOil(i){
  const kind=i?'Brent':'WTI',d=timingData.oil,r=d['코스피'][kind];
  mark('turnOil',i);
  $('turnOilResult').innerHTML=table(['시장','방향 일치','고점 일치','평소 고점'],Object.keys(d).map(k=>{
    const p=d[k][kind];return [k,percent(100*p.agree/p.n),percent(100*p.peakHit/p.peakN),percent(p.anyWeek)];
  }))+'<p class="turn-note">코스피는 '+kind+' 고점 '+r.peakN+'번 중 '+r.peakHit+'번이 6~10주 뒤 고점과 겹쳤어요. '+r.n.toLocaleString()+'개 주간 관측의 상관계수는 '+r.corr.toFixed(3)+'이었어요. 유가만으로 시점을 고르기는 어려워요.</p>';
}
const closes=timingData.kospiWeek;
$('turnKorea').innerHTML='<h3>12월 7일 코스피 종가 5,223.94 기준</h3><div class="turn-kospi">'+closes.slice(1).map((v,i)=>'<div><span>12/'+(i+7)+'</span><b>'+nf(v,2)+'</b><strong class="'+tint(v-closes[1])+'">'+(i?pct(delta(closes[1],v)):'기준')+'</strong></div>').join('')+'</div><p class="turn-meta">12월 10일 종가는 7일보다 높았지만, 11일 종가는 7일보다 '+fixed(-delta(closes[1],closes[5]),2)+'% 낮았어요. 2027년 2월과 3월에 관한 전망은 아직 평가할 수 없어요.</p>';
$('turnApple').innerHTML=table(['분석 방식','주요 고점','주요 저점'],models.map((m,i)=>[spec[i],...timingData.references.apple[m].primary.map(sm)]));
$('cyAsset').addEventListener('change',refresh);
bind('turnMode',apply);bind('turnOil',drawOil);
$('turnStack').onchange=graph;
$('turnIndex').oninput=e=>{cursor=+e.target.value;graph()};
touchPlot('turnGraph',(x,w)=>{cursor=Math.max(0,Math.min(h,Math.round((x-21)*h/(w-43))));graph()});
$('turnAudit').ontoggle=audit;$('turnTrialPick').onchange=audit;
$('turnAuditBtn').onclick=()=>{$('turnAudit').open=true;audit();$('turnAudit').scrollIntoView({block:'start'})};
$('showKospi').onclick=()=>{$('cyAsset').value='kospi';$('cyAsset').dispatchEvent(new Event('change'));$('cycles').scrollIntoView({block:'start'})};
window.addEventListener('resize',()=>{graph();audit()});
const earlier=[...$('refs').children];
ref('전환점 실험 · 공개된 내용','윌리엄스의 일봉 기본 설정은 66거래일이에요. 주기를 계산하는 방법과 관찰 기간, 주봉 13주 환산, 검증 조건은 칩노트가 정했어요. 유료판의 결과와 다를 수 있어요.',[
['StockCharts 설명서','https://help.stockcharts.com/charts-and-tools/stockchartsacp/stockchartsacp-plug-ins/larry-williams-stock-trading-starter-pack-plug-in'],['설명서 20~21쪽','https://www.sierrachart.com/Download.php?Folder=SupportBoard&download=51261#page=21'],['애플 조정 종가','https://github.com/FarhanAli97/Apple-AAPL-Stock-Data-1980-to-December-2024'],['2019년 11월 19일 종가','https://www.holtonrecorder.net/sites/default/files/Nov.%2020%2C%202019.pdf#page=2'],['전환점 검증 코드','https://github.com/box3101/box3101.github.io/blob/master/chip-note/method/timing.py']]);
ref('한국 증시와 유가','2026년 11월 인터뷰에서 언급한 한국 증시와 반도체 개별 종목을 구분했어요. 코스피와 유가 고점 비교는 2006년 12월 1일~2026년 12월 4일 주간 자료를 사용했어요.',[['뉴시스','https://www.newsis.com/sokbo/new_view.htm?flag=alist_f&id=NISX20261106_0003857962'],['헤럴드경제','https://mbiz.heraldcorp.com/article/10933653'],['코스피','https://finance.yahoo.com/quote/%5EKS11/history/'],['브렌트유','https://fred.stlouisfed.org/series/DCOILBRENTEU']]);
$('refs').append(...earlier);drawOil(0);refresh();
})();
