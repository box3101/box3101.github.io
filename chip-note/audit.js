'use strict';
(()=>{
const {markets,apple,overlap}=auditData;
const table=(title,r)=>'<table><thead><tr>'+title.map(t=>'<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+r.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const md=d=>d.slice(5).replace('-','/'),z=curveMath.z,fmt=x=>sign(x)+fixed(x,2);
const sel=$('auPick'),vopt=[['SK하이닉스','삼성전자','코스피','미국 SOX'],['나중에 그린 선','실제 주가'],['21·63일 가중','21·42·63일 평균']];
let mode=0,v=0,pos=0,dates,seq,labels,focus,idx0=0,idx1=66;
function draw(){
 const box=$('auPlot'),w=box.clientWidth,h=box.clientHeight;
 if(!w||!seq)return;
 const visible=seq.flatMap(a=>a.slice(idx0,idx1+1)),l=Math.min(...visible),u=Math.max(...visible);
 const x=i=>24+(w-49)*(i-idx0)/(idx1-idx0),y=q=>h-41-(q-l)*(h-76)/(u-l||1);
 let g=rect(x(focus)-5,19,10,h-51,'#def5ee',3);
 for(let i=0;i<4;i++)g+=line(24,35+(h-76)*i/3,w-25,35+(h-76)*i/3,grey,1,'4 4');
 for(const j of [0,1]){
  const col=j?'#b36824':'#2f61ce';
  const pp=seq[j].slice(idx0,idx1+1).map((n,k)=>(k?'L':'M')+x(idx0+k).toFixed(2)+' '+y(n).toFixed(2)).join(' ');
  g+='<path d="'+pp+'" fill="none" stroke="'+col+'" stroke-width="'+(j?2.3:2.8)+'" stroke-linejoin="round" stroke-dasharray="'+(j?'5 4':'')+'"/>';
 }
 g+=line(x(pos),17,x(pos),h-26,'#61738c',1,'3 3')+point(x(pos),y(seq[0][pos]),5,'#2f61ce')+point(x(pos),y(seq[1][pos]),3.4,'#af611c','#fff',1);
 const count=w<420?3:5;
 for(let i=0;i<=count;i++){const j=idx0+Math.round(i*(idx1-idx0)/count);g+=txt(x(j),h-7,md(dates[j]))}
 g+=txt(Math.max(44,Math.min(w-44,x(focus))),13,md(dates[focus]));
 box.innerHTML=svg(w,h,g);
 const m=markets[[2,1,3,0][v]];
 const label=mode?dates[pos].replaceAll('-','.'):md(m.feed[pos])+' → '+md(dates[pos]);
 $('auDate').textContent=label;range('auRange',pos,label);
 $('auCaption').textContent=(mode?'모양 비교를 위해 각 선을 같은 척도로 바꿨어요. ':'실제 주가와 구분되는 지표값이에요. ')+labels[0]+' '+fmt(seq[0][pos])+' · '+labels[1]+' '+fmt(seq[1][pos]);
 box.setAttribute('aria-label',label+' '+$('auCaption').textContent);
}
function render(){
 mark('auModes',mode);
 let title,desc,p1,stats,p2;
 idx0=0;idx1=66;
 if(mode===0){
   const m=markets[[2,1,3,0][v]],b=m.variants[1],k=m.event;
   focus=k;dates=m.dates;idx0=k-11;idx1=k+8;
   seq=[b.now,b.flat];labels=['실제 종가로 그린 선','7/31 보합 가정'];
   title=m.name+' · '+md(dates[k])+' 비교';
   desc='삼성전자와 SK하이닉스의 2월 16일 반등 모양은 <b>2026년 7월 31일 급등</b>에서 왔어요. 세 기간 평균식으로 그린 뒤 그날 종가 하나만 전날과 같게 바꿔 봤어요.';
   const ch=seq.map(a=>a[k]-a[k-1]);
   p1='7월 31일 '+m.name+' 등락률은 <b>'+pct(m.source[k],2)+'</b>였어요. 132거래일 뒤인 '+md(dates[k])+'에 이 값이 반영돼요.';
   stats=[['원래 선의 하루 변화',fmt(ch[0])+'점'],['보합 가정 시 변화',fmt(ch[1])+'점'],['직전 66일 주가와 상관',b.fit.toFixed(2)]];
   p2=v===3?'미국과 한국의 휴장일 차이로 7월 31일이 들어가는 날짜가 달라요.':'급등 하루만 바꾸면 선이 거의 평평해져요. 두 종목의 급반등 모양은 같은 날의 영향을 받아요.';
 }else if(mode===1){
   const a=overlap;dates=a.dates;idx1=37;focus=idx1;
   seq=[z(a.first),z(v?a.price:a.second)];labels=['먼저 표시된 선',v?'실제 종가':'나중에 표시된 선'];
   title='애플 · 2013년 2/4~3/28';
   desc='세미나의 애플 차트 두 장에서 <b>같은 날짜 38개</b>를 맞췄어요. 먼저 표시된 예측선이 주가가 나온 뒤에도 그대로 남아 있는지 비교해 보세요.';
   p1=v?'실제 종가를 겹치자 오히려 반대로 움직인 부분이 보여요.':'두 차트의 선은 거의 같아요. 선택 메뉴에서 <b>실제 주가</b>로 바꿔 보세요.';
   stats=[['선의 상관계수',(v?a.actual:a.repeat).toFixed(3)],['하루 방향 일치',(v?a.right:a.same)+' / 37일']];
   p2='첫 차트 기준일은 시가와 전날 종가로 추정했어요. 두 그림만으로 프로그램의 수정 여부 전체를 알 수 없어요.';
 }else{
   const a=apple,est=a.sample[v],p=a.sample[2];
   dates=a.dates;focus=p.high;seq=[z(est.value),z(p.value)];labels=['추정한 주기선','실제 종가'];
   desc='2019년 애플 설명서에 적힌 값은 <b>6.31</b>이에요. 11월 19일까지의 가격으로 다시 그린 선과 그 후 66거래일 동안의 실제 주가를 겹쳤어요.';
   title='애플 · 2019년 11월 19일 기준';
   p1=v?'세 기간 평균식은 표시값과 차이가 있었지만 실제 주가의 모양에는 더 가까웠어요.':'당시 거래 종가를 쓰면 <b>6.309</b>예요. 주가와 주기선이 가장 높았던 날은 달랐어요.';
   stats=[['설명서 / 계산값','6.31 / '+est.value.at(-1).toFixed(2)],['주기선이 가장 높은 날',md(dates[est.high])],['종가가 가장 높은 날',md(dates[p.high])],['실제 주가와 상관',est.match.toFixed(3)]];
   p2='애플은 66거래일 동안 '+pct(p.value.at(-1),2)+' 움직였어요. 6.31은 예상 수익률이 아니에요.';
 }
 $('auTitle').textContent=['2월의 급반등은 어디에서 왔을까?','처음 그린 선은 나중에 달라졌을까?','원본 숫자를 맞히면 주가도 맞힐까?'][mode];
 $('auDesc').innerHTML=desc;
 $('auLabels').innerHTML='<b>'+labels[0]+'</b><span>'+labels[1]+'</span>';
 $('auInfo').innerHTML='<h3>'+title+'</h3><p>'+p1+'</p><dl>'+stats.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('')+'</dl><p class="feb-meta">'+p2+'</p>';
 pos=focus;$('auRange').min=idx0;$('auRange').max=idx1;draw();
}
function choose(i){mode=i;v=0;sel.innerHTML=vopt[mode].map((s,k)=>'<option value="'+k+'">'+s+'</option>').join('');sel.setAttribute('aria-label',['주기선 검증 대상','같은 날짜에 겹쳐 볼 선','애플 검산 공식'][i]);render()}
$('auTest').innerHTML=table(['대상','주기선 적중','늘 상승'],markets.map(m=>{const [n,a,b]=m.variants[1].gated;return [m.name,a+' / '+n,b+' / '+n]}));
$('auReplay').innerHTML=table(['대상','132일 뒤 상승','평소 상승 비율'],markets.map(m=>{const [[n,c],[k,d]]=m.replay;return [m.name,d+' / '+k,fixed(100*c/n,1)+'%']}));
bind('auModes',choose);sel.onchange=()=>{v=Number(sel.value);render()};
$('auRange').oninput=e=>{pos=Number(e.target.value);draw()};
touchPlot('auPlot',(x,w)=>{pos=Math.max(idx0,Math.min(idx1,idx0+Math.round((x-24)*(idx1-idx0)/(w-49))));draw()});
choose(0);new ResizeObserver(draw).observe($('auPlot'));
})();
