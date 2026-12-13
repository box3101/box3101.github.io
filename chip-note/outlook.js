'use strict';
(()=>{
// Each local session, in order: close and trailing 20-session average for each asset.
// null marks a US holiday. Data shown at the last close are held constant during that day.
const quotes=[["11/11",155.4,158.418,28130,29013.5,206000,214700,1277000,1308100],["11/12",154.99,157.589,27835,28959.25,208000,214600,1254000,1307700],["11/13",149.3,156.831,27315,28840.75,206000,214125,1216000,1304900],["11/16",141.22,155.5265,25200,28602.5,196800,213065,1120000,1297050],["11/17",141.46,154.266,24705,28414.5,190300,212005,1098000,1290800],["11/18",141.85,152.8525,25530,28202.75,194700,210565,1144000,1283300],["11/19",137.95,151.822,26310,28099,196900,209685,1183000,1281300],["11/20",123.4,150.022,24125,27864.5,183100,208065,1113000,1273100],["11/23",140.22,148.836,23710,27637.25,177500,206290,1085000,1263600],["11/24",128.62,146.7495,25200,27412.25,189400,204660,1158000,1254450],["11/25",127.98,144.4495,22590,26907.25,170700,201095,1030000,1231600],["11/26",null,null,22995,26444.5,171300,198060,1053000,1207950],["11/27",134.07,142.5885,24410,26143,179100,195765,1110000,1192550],["11/30",137.91,141.6255,26505,25883.25,191700,193900,1237000,1180800],["12/1",144.86,141.3075,27160,25751,193200,192585,1260000,1173900],["12/2",141.16,140.6155,27755,25636.75,195500,191460,1291000,1168650],["12/3",147.3,140.4735,28700,25717.75,201000,191435,1337000,1172300],["12/4",137.6,140.7585,26640,25811,188800,191440,1253000,1178350],["12/7",131.86,140.525,26115,25869.25,185500,191220,1234000,1183250],["12/8",130.95,139.7345,26600,25876.5,187000,190625,1270000,1186150],["12/9",135.55,139.1825,25895,25764.75,182400,189445,1229000,1183750],["12/10",128.74,137.8495,26510,25698.5,186900,188390,1268000,1184450],["12/11",133.75,136.7875,24410,25553.25,175900,186885,1165000,1181900]];
const markets=['미국·한국','SOXX','TIGER 반도체TOP10','삼성전자','SK하이닉스'];
const lows=[null,118.18,22485,169000,1022000];
const end=quotes.length-1;
const pick=(i,n,avg=false)=>quotes[i][n*2-1+Number(avg)]??quotes[i-1][n*2-1+Number(avg)];
const amt=(i,v)=>i===1?'$'+fixed(v,2):nf(Math.round(v))+'원';
const cards=[
 ['아직 바닥을 확인하긴 일러요','미국은 AI 맞춤형 칩 주문이 강해요. 한국은 메모리 가격이 제품별로 엇갈려서 반등이 늦어질 수 있어요.'],
 ['미국 · 반등에 조금 더 무게','브로드컴이 내년 AI 반도체 매출 전망을 높였어요. 일부 데이터센터의 자금 조달이 늦어지는 게 위험 요인이에요.'],
 ['한국 · 횡보 후 반등 가능성','서버용 메모리는 아직 가격이 버티고 있어요. PC 주문 감소가 서버까지 번지는지 살펴봐야 해요.'],
 ['삼성전자 · 추가 하락 주의','HBM 공급 협상은 마쳤지만 범용 메모리 약세가 부담이에요. 11월 저점과의 간격도 작아요.'],
 ['SK하이닉스 · 상대적으로 긍정적','장기계약으로 내년과 내후년 생산능력의 절반 이상을 확보했어요. 계약 금액은 시황에 따라 바뀔 수 있어요.']
];
const scenarios=[
 ['기본 전망','AI 투자는 이어지고 소비자용 메모리는 약할 때예요. 11월 저점을 지키며 20일 평균을 다시 넘는지 봐요.'],
 ['더 강하게 오르려면','서버 메모리 가격이 버티고 기업들이 이익 전망을 올린다면, 더 많은 종목이 반등에 동참할 수 있어요.'],
 ['반등 전망을 다시 볼 때','서버 주문 연기와 이익 전망 하향이 겹치고 11월 저점도 깨지면, 하락이 더 이어질 수 있어요.']
];
const orange='#ff7518';
const shortNames=['한·미 비교','SOXX','반도체TOP10','삼성전자','SK하이닉스'];
function spark(k){
 const series=quotes.map((row,i)=>pick(i,k)), lo=Math.min(...series),hi=Math.max(...series);
 const px=i=>2+92*i/end,py=v=>32-28*(v-lo)/(hi-lo||1);
 const d=series.map((v,i)=>(i?'L':'M')+px(i).toFixed(1)+' '+py(v).toFixed(1)).join(' ');
 const id='spark'+k;
 return svg(98,39,'<defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".18"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'+path(d+' L94 39 L2 39 Z','none',0,'url(#'+id+')')+path(d,'currentColor',2)+point(94,py(series[end]),3,'currentColor','#fff',1));
}
$('markets').innerHTML=markets.slice(1).map((market,i)=>{
 const k=i+1,value=pick(end,k),change=delta(pick(0,k),value),badge=k===1?'미국':k===2?'한국':k===3?'005930':'000660';
 return '<button type="button" class="quote" data-i="'+k+'" aria-label="'+market+' 종가 '+amt(k,value)+' 한 달 '+pct(change)+'" aria-controls="marketplot outtext">'+
 '<span class="quotename">'+shortNames[k]+'<small>'+badge+'</small><svg class="go"><use href="#arrow"/></svg></span>'+
 '<strong>'+amt(k,value)+'</strong><span class="quotemove"><b class="'+tint(change)+'">'+pct(change)+'</b> 한 달</span>'+
 '<span class="spark">'+spark(k)+'</span></button>';
}).join('');
let m=0,day=end;
const tip=document.querySelector('.charttip');
function hideTip(){tip.hidden=true}
function showTip(){
 const pos=$('marketplot').querySelector('circle:last-child');
 if(!pos)return;
 const x=+pos.getAttribute('cx'),y=+pos.getAttribute('cy');
 tip.innerHTML='<strong>'+quotes[day][0]+((m<2&&quotes[day][1]===null)?' · 미국 휴장':'')+'</strong>'+['A','B'].map(k=>'<div><i></i>'+$('lab'+k).textContent+'<b>'+$('val'+k).textContent+'</b></div>').join('');
 tip.hidden=false;
 const w=tip.parentElement.clientWidth, h=tip.parentElement.clientHeight;
 const left=x+tip.offsetWidth+14<w?x+14:x-tip.offsetWidth-14;
 tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,left))+'px';
 tip.style.top=Math.min(h-tip.offsetHeight,Math.max(0,y-tip.offsetHeight-12))+'px';
}

function selectScenario(i){
 mark('scenario',i);
 $('pathview').innerHTML='<b>'+scenarios[i][0]+'</b><p>'+scenarios[i][1]+'</p>';
}
function render(){
 const plot=$('marketplot'),w=plot.clientWidth,h=plot.clientHeight;
 if(w<50)return;
 const both=m===0,m1=m||1,m2=m||2,series=[m1,m2].map((k,j)=>quotes.map((r,i)=>both?delta(pick(0,k),pick(i,k)):pick(i,k,!!j)));
 const vals=series.flat(), low=both?-25:Math.min(...vals,lows[m]),high=both?5:Math.max(...vals);
 const step=both?5:[1,2,5,10,20,50,500,1000,2000,5000,10000,20000,25000,50000,100000].find(a=>(high-low)/a<=5);
 const ymin=Math.floor(low/step)*step, ymax=Math.ceil(high/step)*step;
 const L=both?41:m===1?38:47,R=w-19,T=15,B=h-28;
 const x=i=>L+(R-L)*i/end,y=v=>B-(B-T)*(v-ymin)/(ymax-ymin);
 let body='';
 for(let v=ymin;v<=ymax;v+=step){
   const label=both?v+'%':m===1?'$'+v:nf(v/1e4,2)+'만';
   body+=line(L,y(v),R,y(v),v===0?'#94a7c5':grey,1,'4 3')+txt(L-7,y(v)+4,label,'end');
 }
 for(let i of (w<440?[0,7,13,18,22]:[0,3,6,9,13,16,19,22]))body+=txt(x(i),h-4,quotes[i][0]);
 if(!both){
   body+=line(L,y(lows[m]),R,y(lows[m]),'#888f9c',1.8,'4 4');
 }
 body+='<defs><linearGradient id="market-fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+blue+'" stop-opacity=".12"/><stop offset="1" stop-color="'+blue+'" stop-opacity="0"/></linearGradient></defs>';
 body+=path(series[0].map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')+' L'+R+' '+B+' L'+L+' '+B+' Z','none',0,'url(#market-fill)');
 body+=line(x(day),T-6,x(day),B,'#9aacc8',1.2,'3 4');
 [blue,orange].forEach((c,j)=>{
   const s=series[j];body+=path(s.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' '),c,w<400?2.15:2.55);
   body+=point(x(day),y(s[day]),5,c);
 });
 plot.innerHTML=svg(w,h,body);
 const a=series[0][day],b=series[1][day],label=quotes[day][0];
 $('labA').textContent=both?'미국 SOXX':markets[m];
 $('labB').textContent=both?'한국 TOP10':'20일 평균';
 $('valA').textContent=both?pct(a):amt(m,a);
 $('valB').textContent=both?pct(b):amt(m,b);
 $('daylabel').textContent=label;
 range('daypick',day,label+' '+$('labA').textContent+' '+$('valA').textContent+' '+$('labB').textContent+' '+$('valB').textContent);
 $('marketinfo').innerHTML=both?'시작일 대비 등락률이에요. 미국은 SOXX, 한국은 TIGER 반도체TOP10으로 비교했어요.':'<span class="lowline"></span>11월 장중 저점 <b>'+amt(m,lows[m])+'</b> · 이날 종가는 20일 평균보다 <b>'+fixed(Math.abs(delta(b,a)))+'% '+(a>b?'높아요.':a<b?'낮아요.':'차이 나요.')+'</b>';
 if((both||m===1)&&quotes[day][1]===null)$('marketinfo').innerHTML+=' 미국 휴장일이라 전날 가격을 썼어요.';
}
function choose(i){
 m=i;day=end;mark('markets',i);hideTip();$('marketChooser').value=String(i);
 $('outtext').innerHTML='<h3>'+cards[i][0]+'</h3><p>'+cards[i][1]+'</p>';
 render();
}
bind('scenario',selectScenario);
bind('markets',i=>choose(i===m?0:i));
$('marketChooser').onchange=e=>choose(+e.target.value);
$('daypick').oninput=e=>{hideTip();day=+e.target.value;render()};
function inspectDay(px,w){
 const left=m===0?41:m===1?38:47;
 const next=Math.min(end,Math.max(0,Math.round(end*(px-left)/(w-19-left))));
 if(next!==day){day=next;render()}
 showTip();
}
touchPlot('marketplot',inspectDay);
$('marketplot').addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||e.buttons)return;
 const b=e.currentTarget.getBoundingClientRect();
 inspectDay(e.clientX-b.left,b.width);
});
$('marketplot').addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hideTip()});
document.addEventListener('pointerdown',e=>{if(!$('marketplot').contains(e.target))hideTip()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
window.addEventListener('scroll',hideTip,{passive:true});
window.addEventListener('resize',hideTip);
$('leveltable').innerHTML='<table class="ui-table"><thead><tr><th>종목</th><th>12/11 종가</th><th>11월 저점</th><th class="is-last">20일 평균</th></tr></thead><tbody>'+[1,2,3,4].map(k=>'<tr><th>'+(k===2?'한국 TOP10':markets[k])+'</th><td>'+amt(k,pick(end,k))+'</td><td>'+amt(k,lows[k])+'</td><td>'+amt(k,pick(end,k,true))+'</td></tr>').join('')+'</tbody></table>';
const estimates=[
 ['엔비디아',166.19,127.53,delta(15.92,16.65),'2028년 1월 결산 연도','예상 이익은 15.92달러에서 16.65달러로 높아졌어요. 주가는 그 사이 내렸어요.'],
 ['AMD',585.30,420.28,delta(17.69,17.64),'2027년 12월 결산 연도','예상 이익은 17.69달러에서 17.64달러로 조금 낮아졌어요. 주가 하락 폭이 훨씬 컸어요.'],
 ['마이크론',798.44,756.75,delta(175.41,175.04),'2027 회계연도','예상 이익은 175.41달러에서 175.04달러로 거의 그대로예요. 다음 분기 매출 전망이 중요해요.'],
 ['삼성전자',208000,175900,.31,'향후 12개월','예상 이익은 71,848원으로 소폭 올랐어요. 주가가 내린 만큼 예상 이익이 줄어들지는 않았어요.'],
 ['SK하이닉스',1254000,1165000,-.19,'향후 12개월','예상 이익은 527,048원으로 소폭 내렸어요. 앞으로 추정치가 더 떨어지는지 살펴봐야 해요.']
];
$('epsrows').innerHTML=estimates.map(([title,v1,v2,eps],i)=>'<button class="rcols" data-i="'+i+'"><span>'+title+'</span><b class="'+tint(v2-v1)+'">'+pct(delta(v1,v2))+'</b><b class="'+tint(eps)+'">'+pct(eps)+'</b></button>').join('');
function eps(i){mark('epsrows',i);const r=estimates[i];$('epsinfo').innerHTML='<b>'+r[0]+' · '+r[4]+'</b><p>'+r[5]+'</p>'}
bind('epsrows',eps);
function future(i){
 mark('future',i);
 const vals=i?[10.9,-2.1,-9.3]:[285,421,376];
 const labs=i?['26년 4분기','2027년','2028년']:['2026년','2027년','2028년'];
 $('futbars').innerHTML=vals.map((v,j)=>'<div class="futurebar"><span>'+labs[j]+'</span><div class="barrel'+(i?' split':'')+'"><i style="background:'+(i?v>0?hot:blue:j===1?blue:'#9cc3f4')+';width:'+(i?Math.abs(v)/12*50:v/450*100)+'%;left:'+(i?v>0?50:50-Math.abs(v)/12*50:0)+'%"></i></div><b>'+(i?pct(v):nf(v)+'조 원')+'</b></div>').join('');
 $('futhelp').textContent=i?'이 증권사는 올해 4분기 이익 전망을 올렸지만, 2028년 이익 전망은 기존보다 9.3% 낮췄어요.':'이 증권사는 2027년에 이익이 늘었다가 2028년에 약 11% 줄어들 것으로 봤어요.';
}
bind('future',future);
window.addEventListener('resize',render);
choose(0);selectScenario(0);eps(0);future(0);
})();
// Put the data notes for the opening section first.
const earlierRefs = Array.from($('refs').children);
ref("3개월 전망 · 기준일","검토일은 2026년 12월 13일, 주가 기준일은 12월 11일이에요. 전망 기간은 2027년 3월 중순까지예요. 과거 자료에 근거한 해석이며 실시간 시세나 수익을 보장하는 예측이 아니에요. 두 ETF의 첫날 대비 종가 변화율을 각 시장의 통화로 비교했어요. 11월 26일은 미국 휴장으로 전날 값을 썼어요. 배당과 환율은 제외했어요.",[["미국 SOXX","https://stockanalysis.com/etf/soxx/history/"],["한국 반도체TOP10","https://stockanalysis.com/quote/krx/396500/history/"],["삼성전자","https://stockanalysis.com/quote/krx/005930/history/"],["SK하이닉스","https://stockanalysis.com/quote/krx/000660/history/"]]);
ref("투자와 주문","기업이 발표한 계획과 실제 집행액은 다를 수 있어요. 개별 고객의 모든 계약 내용은 공개되지 않아요.",[["알파벳 3분기 설명회","https://abc.xyz/investor/events/event-details/2026/2026-Q3-Earnings-Call-2026-Ujou16CTw9/"],["AI 서버 출하 전망","https://www.trendforce.com/presscenter/news/20261204-13338.html"],["자금 조달과 건설 지연","https://www.yna.co.kr/view/AKR20261212023700008"],["SK하이닉스 장기계약","https://news.skhynix.com/en/q3-2026-business-results/"],["삼성전자 HBM 공급","https://nwww.newsis.com/view/NISX20261029_0003846259"],["마이크론 공급 계약","https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/12/micron-a-look-at-memory-ahead-of-q1-2027-earning"]]);
ref("가격·재고·판매","재고는 2026년 9월 말 재무제표 기준이에요. 범용 낸드 가격은 메모리카드와 USB에 쓰는 128Gb MLC 기준이에요. 브로드컴과 엔비디아는 각 회사가 공시한 회계연도를 사용해요.",[["서버 D램·현물 가격","https://www.trendforce.com/research/download/RP261209NK"],["낸드 가격","https://www.hankyung.com/article/2026120126441"],["재고 내역","https://www.newstomato.com/readnews.aspx?no=1320758"],["관세청 수출 잠정치","https://www.customs.go.kr/kcs/na/ntt/selectNttInfo.do?bbsId=1362&mi=2891&nttSn=10186263&nttSnUrl=5a9a536e238b87bf015e68cd2a0317ef"],["엔비디아 실적","https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Third-Quarter-Fiscal-2027/?status=none"],["브로드컴 전망","https://uk.marketscreener.com/news/broadcom-forecasts-first-quarter-revenue-above-estimates-on-ai-demand-ce7850dbdd89ff21"]]);
ref("주가와 이익 전망 변화","주가는 11월 12일부터 12월 11일까지의 종가 변화율이에요. 미국 기업은 야후 파이낸스의 회계연도별 EPS 추정치를 30일 전과 비교했어요. 한국은 12월 12일 기준 향후 12개월 EPS의 30일 변화율이에요. 예상 이익은 실적에 따라 바뀔 수 있어요.",[["엔비디아 주가","https://stockanalysis.com/stocks/nvda/history/"],["AMD 주가","https://stockanalysis.com/stocks/amd/history/"],["마이크론 주가","https://stockanalysis.com/stocks/mu/history/"],["NVDA 추정치","https://finance.yahoo.com/quote/NVDA/analysis/"],["AMD 추정치","https://finance.yahoo.com/quote/AMD/analysis/"],["MU 추정치","https://finance.yahoo.com/quote/MU/analysis/"],["삼성전자 추정치","https://kospicy.com/s/005930"],["SK하이닉스 추정치","https://kospicy.com/s/000660"]]);
ref("장기 전망과 다음 일정","하이닉스의 연간 영업이익과 추정치 수정률은 미래에셋증권 2027년 반도체 전망 자료 52~53쪽 기준이에요. 마이크론은 미국 동부시간 12월 17일 오후 4시 30분에 실적 설명회를 열어요. 다음 분기는 2027년 2월 종료 분기예요.",[["미래에셋증권","https://securities.miraeasset.com/bbs/download/2148933.pdf?attachmentId=2148933#page=52"],["D램 중장기 전망","https://www.trendforce.com/presscenter/news/20261127-13327.html"],["마이크론 일정","https://investors.micron.com/events-and-presentations/event-details/2026/Microns-First-Quarter-2027-Financial-Call/default.aspx"],["시장 예상 매출","https://finance.yahoo.com/quote/MU/analysis/"]]);
$('refs').append(...earlierRefs);
