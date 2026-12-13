"use strict";
const $=id=>document.getElementById(id), nf=(n,d=0)=>n.toLocaleString('ko-KR',{maximumFractionDigits:d}),
 fixed=(v,d=1)=>Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}),
 sign=x=>x>0?'+':x<0?'−':'', pct=(x,d=1)=>sign(x)+fixed(x,d)+'%', delta=(a,b)=>100*(b/a-1),
 yr=t=>2016+Math.floor(t/12),mo=t=>t%12+1,
 date=t=>yr(t)+'년 '+mo(t)+'월',short=t=>String(yr(t)).slice(2)+'.'+String(mo(t)).padStart(2,'0'),
 tint=v=>v>0?'rise':v<0?'fall':'',names=['SK하이닉스','마이크론','미국 반도체 ETF(SOXX)'],
 blue='#3c69db',hot='#e85242',grey='#e2e8ee',green='#008c80',down='#3c69db';
const line=(x,y,x2,y2,c=grey,w=1,dash='')=>'<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>',
 rect=(x,y,w,h,c,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>',
 txt=(x,y,t,align='middle',cls='')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" class="'+cls+'">'+t+'</text>',
 point=(x,y,r,fill,stroke='#fff',sw=2)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>',
 path=(d,c,w=2.7,fill='none')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+fill+'"/>',
 svg=(w,h,body)=>'<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+body+'</svg>';
function bind(id,fn){$(id).querySelectorAll('button').forEach(b=>b.onclick=()=>fn(+b.dataset.i))}
function mark(id,i){
 $(id).querySelectorAll('button').forEach(b=>{
   const selected=+b.dataset.i===i;
   b.setAttribute('aria-pressed',String(selected));
   b.classList.toggle('is-active',selected);
 });
}
function range(id,i,label){let r=$(id);r.value=i;r.style.setProperty('--p',100*(i-r.min)/(r.max-r.min)+'%');r.setAttribute('aria-valuetext',label)}
function touchPlot(id,fn){
 let el=$(id);function fire(e){let b=el.getBoundingClientRect();fn(e.clientX-b.left,b.width)}
 el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);fire(e)});
 el.addEventListener('pointermove',e=>{if(el.hasPointerCapture(e.pointerId))fire(e)});
}
const money=(v,k)=>{let n=Math.abs(v),s=v<0?'−':'';if(k===0)return s+(n>=10000?nf(Math.floor(n/10000))+'조 ':'')+(n%10000?nf(n%10000)+'억':'')+' 원';return s+nf(n/100,2)+'억 달러'};
function price(v,k){return k?'$'+fixed(v,2):nf(v)+'원'}
function pair(v1,v2){return v1+'<span aria-label="에서"> → </span>'+v2}
function shiftProfit(a,b){if(a>0&&b>0)return pct(delta(a,b));if(a<0&&b>0)return '흑자 전환';if(a>0&&b<0)return '적자 전환';return b>a?'적자 축소':'적자 확대'}
let company=0,era=0,step=5,timer=null;
const pad=w=>w<450?34:45;
function graph(id,values,bar,start){
 const el=$(id),w=el.clientWidth,h=el.clientHeight;if(w<20)return;
 const left=pad(w),right=w<430?1:10,dx=(w-left-right)/8,at=i=>left+(i+.5)*dx,top=12,bot=h-(bar?9:dx<41?35:29);
 const nums=bar?values.map(a=>company?a/100:a/10000):values.map(a=>company?a:a/10000);
 const max=Math.max(...nums),min=Math.min(...nums);
 let hi,lo,mid;
 if(bar){hi=Math.ceil(max);lo=Math.min(0,Math.floor(min));mid=lo<0?0:hi/2}
 else {let base=max<15?1:max<70?2:max<200?10:100;lo=Math.max(0,Math.floor((min-.09*(max-min))/base)*base);hi=Math.ceil((max+.09*(max-min))/base)*base;mid=(lo+hi)/2}
 const y=n=>bot-(n-lo)*(bot-top)/(hi-lo),x=at(step),x0=at(step-1),bw=Math.min(dx*.58,44);
 let b=rect(x0-dx*.47,2,1.94*dx,bot+2,'#f0f5ff',7);
 for(let z of [hi,mid,lo]) b+=line(left,y(z),w-right,y(z),z===0?'#c5d0e5':grey,z===0?1.25:1,z===0?'':'3 3')+txt(left-7,y(z)+4,nf(z,1),'end');
 if(bar){
  nums.forEach((a,i)=>{let t=y(a),y0=y(0),color=i===step?'#3c69db':i===step-1?'#779cea':'#9cc3f4';
   b+=rect(at(i)-bw/2,Math.min(t,y0),bw,Math.max(2,Math.abs(t-y0)),color,Math.min(5,Math.abs(t-y0)*.2));
  });
 }else{
  const d=nums.map((v,i)=>(i?'L':'M')+at(i)+' '+y(v)).join(' ');
  b+='<defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="'+hot+'" stop-opacity=".16"/><stop offset="1" stop-color="'+hot+'" stop-opacity="0"/></linearGradient></defs>';
  b+=path(d+' L'+at(7)+' '+bot+' L'+at(0)+' '+bot+' Z','none',0,'url(#area)')+path(d,hot,2.6);
  b+=line(x0,y(nums[step-1]),x,y(nums[step]),hot,4);
  nums.forEach((v,i)=>{let sel=i===step||i===step-1;
   if(sel)b+=point(at(i),y(v),9,'#ff66452b','none',0);
   b+=point(at(i),y(v),sel?5:3.5,sel?hot:'#fff',sel?'#fff':hot,2);
   let t=start+3*i;
   if(dx<41){b+=txt(at(i),h-16,mo(t)+'월','middle',sel?'on':'');if(i===0||mo(t)===2)b+=txt(at(i),h-1,String(yr(t)),'middle',sel?'on':'')}
   else b+=txt(at(i),h-6,short(t),'middle',sel?'on':'');
  })
 }
 el.innerHTML=svg(w,h,b);
}
function story(){
 let sc=stories[era],s=sc.start,t=s+3*step,
 op=sc.profit[company],p=op.map((_,i)=>monthly[s+3*i][company]),a=op[step-1],b=op[step],v=delta(p[step-1],p[step]);
 let period=date(t-3)+' 말 ~ '+(yr(t-3)===yr(t)?mo(t)+'월':date(t))+' 말';
 mark('companies',company);mark('period',era);range('when',step,period);$('seldate').textContent=yr(t)+'. '+String(mo(t)).padStart(2,'0')+'.';
 $('punit').textContent=company?'억 달러':'조 원';$('sunit').textContent=company?'달러':'만 원';
 $('pchange').textContent=shiftProfit(a,b);$('pchange').className=tint(b-a);
 $('schange').textContent=pct(v);$('schange').className=tint(v);
 graph('profitplot',op,true,s);graph('stockplot',p,false,s);
 $('timespan').textContent=period;$('earnpair').innerHTML=pair(money(a,company),money(b,company));$('pxpair').innerHTML=pair(price(p[step-1],company),price(p[step],company));
 let head,why;
 if(b<a&&v>0){
  head=(b<0?(a<0?'적자가 커져도':'적자로 바뀌어도'):'이익이 줄어도')+' 주가는 올랐어요';
  why='이익은 지난 성적표예요. 상황이 더 나빠질 줄 알았는데 예상보다 덜 나쁘거나, 회복이 기대되면 주가는 먼저 오를 수 있어요.';
 }else if(b>a&&v<0){
  head=(b<0?'적자가 줄어도':'이익이 늘어도')+' 주가는 내렸어요';
  why='좋은 소식이 주가에 미리 반영됐을 수 있어요. 앞으로도 지금만큼 잘 벌지 걱정되면 주가는 내려갈 수 있죠.';
 }else if(b>a){
  head=b<0?'적자가 줄고 주가도 올랐어요':a<0?'흑자로 돌아서며 주가도 올랐어요':'이익과 주가가 함께 올랐어요';
  why='이익이 좋아지고 다음 분기에 대한 기대도 커지면 주가는 같이 오를 수 있어요. 반대로만 움직이는 규칙은 없어요.';
 }else{
  head='실적과 주가가 함께 나빠졌어요';why='부진이 오래갈 것 같으면 주가도 더 떨어질 수 있어요. 실적이 나빠졌다는 이유 하나로 반등을 예상하기 어려워요.';
 }
 if(era===0&&step===5&&company===0)why='이익은 예상보다도 적었어요. 그런데 회사가 생산을 줄이겠다고 했어요. 남는 물량이 줄면 메모리 가격이 회복될 수 있죠. 발표 당일인 7월 25일엔 주가가 2.06% 올랐어요.';
 if(era===1&&step===4)why='손실이 더 커졌는데도 주가는 반등했어요. 투자자가 다음 분기부터 나아질 거라고 기대하면 이런 일이 생길 수 있어요.';
 if(era===2&&step===7)why='이미 높은 기대가 주가에 반영됐다면 좋은 실적을 내도 내릴 수 있어요. 이 그래프만으로 하락 이유를 확정할 수는 없어요.';
 $('insight').textContent=head;$('reason').textContent=why;
}
function stop(){clearInterval(timer);timer=null;$('playtime').innerHTML='<svg><use href="#play"/></svg><span>재생</span>';$('playtime').setAttribute('aria-label','시간 순서로 재생')}
function selectPoint(n){stop();step=Math.max(1,Math.min(7,n));story()}
bind('companies',i=>{company=i;selectPoint(step)});bind('period',i=>{era=i;selectPoint(stories[era].focus)});
$('when').oninput=e=>selectPoint(+e.target.value);
['profitplot','stockplot'].forEach(id=>touchPlot(id,(x,w)=>selectPoint(Math.floor((x-pad(w))*8/(w-pad(w)-(w<430?1:10))))));
$('playtime').onclick=()=>{if(timer){stop();return}step=1;story();$('playtime').innerHTML='<svg><use href="#pause"/></svg><span>정지</span>';$('playtime').setAttribute('aria-label','재생 정지');timer=setInterval(()=>{step++;story();if(step===7)stop()},2050)};
function lab(n){
 range('expect',n,n+'억 원');mark('presets',n);$('guessed').textContent=n+'억 원';
 $('barset').innerHTML=[['지난번',100,'#b6c3da'],['예상',n,'#4371f8'],['실제',70,'#0c9c90']].map(([l,v,c])=>'<div class="expbar"><span>'+l+'</span><div class="track"><div style="width:'+v/1.2+'%;background:'+c+'"></div></div><b>'+v+'억</b></div>').join('');
 $('gaptitle').textContent=n===70?'예상과 똑같아요':n<70?'예상보다 '+(70-n)+'억 더 벌었어요':'예상보다 '+(n-70)+'억 덜 벌었어요';
 $('reaction').textContent=n===70?'지난번보다 30억 줄 거라고 이미 예상했어요. 이제 다음 분기에 얼마를 벌지가 더 궁금하겠죠.':n<70?'지난번보다 30억 줄었어도 “걱정했던 것보다 낫네”라는 반응이 나올 수 있어요. 주가가 오를 수 있는 이유예요.':'똑같이 70억을 벌었는데 이번엔 예상에 못 미쳤어요. 실망한 사람이 많으면 주가가 내릴 수도 있어요.';
 $('reaction').parentElement.classList.toggle('pos',n<70);
}
bind('presets',lab);$('expect').oninput=e=>lab(+e.target.value);


let asset=2,months=12,lag=2,sel=12,moveMode=0;
function market(i){return asset===2?monthly[i][2]/(i<98?9:i<130?3:1):monthly[i][asset]}
function oil(){
 const el=$('oilplot'),w=el.clientWidth,h=el.clientHeight;if(w<15)return;
 const start=130-months,series=Array.from({length:months+1},(_,i)=>[monthly[start+i-lag][3],market(start+i)]),index=series.map((r,i)=>r.map((v,j)=>moveMode?delta(i?series[i-1][j]:(j?market(start-1):monthly[start-lag-1][3]),v):100*v/series[0][j]));
 mark('mode',moveMode);
 $('oilguide').textContent=moveMode?'각 달에 전달보다 몇 % 올랐는지 보여줘요. 두 선이 모두 0 위에 있으면 함께 올랐고, 모두 0 아래에 있으면 함께 내렸어요. ':'두 선의 출발값을 각각 100으로 맞췄어요. 110이면 시작보다 10% 오른 거예요. ';
 $('pick').max=months;range('pick',sel,date(start+sel));
 mark('assets',asset);mark('years',months);mark('delay',lag);
 const low=Math.min(...index.flat()),high=Math.max(...index.flat()),stepY=[2,5,10,20,25,50,100,200,500,1000,2000,5000].find(n=>(high-low)/n<=4)||10000;
 const small=w<510,L=small?42:53,R=small?19:22,hi=Math.ceil(high/stepY)*stepY,lo=Math.floor(low/stepY)*stepY,bot=h-28,x=i=>L+(w-L-R)*i/months,y=v=>bot-(bot-18)*(v-lo)/(hi-lo);
 let body='';
 for(let z=lo;z<=hi;z+=stepY)body+=line(L,y(z),w-R,y(z),z===(moveMode?0:100)?'#a1b1c7':grey,1,'3 3')+txt(L-6,y(z)+4,nf(z)+(moveMode?'%':''),'end');
 const intervals=small?4:6;
 for(let i=0;i<=intervals;i++){let q=Math.round(months*i/intervals);body+=txt(x(q),h-5,short(start+q))}
 body+=line(x(sel),11,x(sel),bot,'#8194b1',1.3,'3 4');
 [blue,green].forEach((c,i)=>{let k=1-i;body+=path(index.map((r,j)=>(j?'L':'M')+x(j)+' '+y(r[k])).join(' '),c,months===120?2:2.6);body+=point(x(sel),y(index[sel][k]),5,c)});
 el.innerHTML=svg(w,h,body);
 $('odate').textContent=short(start+sel-lag)+' 유가';$('oval').textContent=moveMode?pct(index[sel][0]):'$'+fixed(series[sel][0],2);
 $('sdate').textContent=short(start+sel)+' '+(asset===2?'SOXX':names[asset]);$('sval').textContent=moveMode?pct(index[sel][1]):price(series[sel][1],asset);
 let flags=series.slice(1).map((p,i)=>Math.sign((p[0]-series[i][0])*(p[1]-series[i][1]))),hits=flags.filter(t=>t>0).length,flat=flags.filter(t=>!t).length;
 $('hits').innerHTML=months+'개월 중 <strong>'+hits+'개월</strong> 동안 같은 방향으로 움직였어요.';
 $('dots').style.setProperty('--n',months===12?12:months===36?18:30);
 $('dots').innerHTML=flags.map((f,i)=>'<i class="'+(f===1?'same':'')+'" title="'+date(start+i+1)+(f>0?' 일치':f===0?' 보합 포함':' 반대')+'"></i>').join('');
 $('hitnote').textContent='같은 방향 '+(hits/months*100).toFixed(1)+'% · 반대 방향 '+(months-hits-flat)+'개월'+(flat?' · 보합 포함 '+flat+'개월':'');
 $('lagtext').textContent=lag?'예를 들어 11월 주가가 전달보다 올랐는지를 '+(11-lag)+'월 유가가 전달보다 올랐는지와 비교해요.':'매달 유가와 주가가 둘 다 오르거나 둘 다 내렸는지 봐요.';
}
bind('mode',i=>{moveMode=i;oil()});bind('assets',i=>{asset=i;oil()});bind('years',i=>{months=i;sel=i;oil()});bind('delay',i=>{lag=i;oil()});
$('pick').oninput=e=>{sel=+e.target.value;oil()};touchPlot('oilplot',(px,w)=>{const [l,r]=w<510?[42,19]:[53,22];sel=Math.min(months,Math.max(0,Math.round(months*(px-l)/(w-l-r))));oil()});
function after(horizon){
 mark('horizon',horizon);
 const rates=reactions.map(r=>r[horizon]===null?null:delta(r[3],r[horizon])),n=rates.filter(t=>t!=null).length,max=Math.ceil(Math.max(...rates.map(Math.abs))/5)*5;
 $('daynote').textContent=n+'곳 중 '+rates.filter(t=>t>0).length+'곳 상승';
 $('eventchart').innerHTML=reactions.map(([title,t,d],i)=>{
 let r=rates[i],bar=r===null?'':'<div style="background:'+(r>0?hot:down)+';width:'+Math.abs(r)/max*50+'%;'+(r>0?'left':'right')+':50%"></div>';
 return '<div class="eventrow"><span>'+title+'<small>'+d+'</small></span><div class="zero">'+bar+'</div><b class="'+tint(r)+'">'+(r===null?'미경과':pct(r,2))+'</b></div>';
 }).join('');
 $('eventmemo').textContent=(horizon===5?'브로드컴은 아직 5거래일이 지나지 않아 집계에서 뺐어요. ':horizon===6?'회사마다 발표 후 지난 시간이 달라요. ' : '미국은 장 마감 후 발표한 다음 날, 한국은 발표 당일을 첫날로 잡았어요. ')+'날짜는 2026년 현지 발표일이에요. 삼성전자는 10월 29일 확정 발표 기준이에요. 주가에는 실적 외의 뉴스도 반영돼요.';
}
bind('horizon',after);
const ks='https://news.skhynix.co.kr/',sa='https://stockanalysis.com/',sec='https://www.sec.gov/Archives/edgar/data/723125/',dig='https://www.digrin.com/stocks/detail/';
function ref(title,note,items){
 $('refs').insertAdjacentHTML('beforeend','<h3>'+title+'</h3><p>'+note+'</p>'+items.map(([n,href])=>'<a href="'+href+'" target="_blank" rel="noopener noreferrer">'+n+'</a>').join(' '));
}
ref('실적과 주가','각각 2018년 5월~2020년 2월, 2022년 5월~2024년 2월, 2025년 2월~2026년 11월을 봤어요. 매년 2·5·8·11월 말에 이미 공개된 최근 분기 영업이익과 그달 종가를 표시했어요. 이익은 3개월 전 공개 값과 비교해요. 두 그래프는 단위와 세로축이 달라요. 날짜는 실적 발표일과 다르며 두 값이 같이 움직인 이유를 입증하지 않아요.',[['기대와 주가의 관계 · Schwab','https://www.schwab.com/learn/story/why-stocks-sometimes-ignore-good-or-bad-news']]);
ref('SK하이닉스','연결 영업이익을 억 원 단위로 표시했어요. 2022년 4분기는 당시 발표한 손실 1조 7,012억 원 기준이에요.',[['2018~19년 실적','https://www.yna.co.kr/view/AKR20191023150200003'],['2019년 2분기',ks+'2019-q2-business-performance/'],['7월 25일 예상 이익과 주가 · 연합뉴스','https://www.yna.co.kr/amp/view/AKR20190725041251008'],['2019년 결산',ks+'2019-business-performance/'],['2022년 결산','https://www.yna.co.kr/view/AKR20230201019500527'],['2023년 1분기',ks+'1q-2023-business-results/'],['분기 실적표',sa+'quote/krx/000660/financials/?p=quarterly'],['2026년 3분기','https://news.skhynix.com/en/q3-2026-business-results/']]);
ref('마이크론','미국 회계기준 영업이익을 사용했어요. 마이크론의 회계분기와 한국 기업의 분기 종료일은 달라요.',[['분기별 발표','https://investors.micron.com/financials/quarterly-results/default.aspx'],['2018~19년',sec+'000072312519000094/R116.htm'],['2019~20년',sec+'000072312520000082/R108.htm'],['2022년',sec+'000072312522000044/a2022q4ex991-pressrelease.htm'],['2023년',sec+'000072312523000051/a2023q4ex991-pressrelease.htm'],['2024년',sec+'000072312524000004/a2024q2ex991-pressrelease.htm'],['2025~26년','https://earningsprints.com/mu/']]);
ref('월말 주가와 국제유가','WTI는 배럴당 달러 기준 월평균 현물가격, 주가는 현지 통화 기준 월말 가격이에요. SOXX는 여러 반도체 기업의 주식을 담은 상장지수펀드예요. 2024년 3월과 2026년 11월의 3대 1 분할을 반영했어요. 배당, 환율, 거래비용은 제외했어요.',[['미 에너지정보청 · FRED','https://fred.stlouisfed.org/series/MCOILWTICO'],['하이닉스',dig+'000660.KS/price'],['마이크론',dig+'MU/price'],['SOXX',dig+'SOXX/price'],['분할 공지 2024','https://infomemo.theocc.com/infomemos?number=53942'],['분할 공지 2026','https://www.ishares.com/us/literature/tax-information/form-8937-ishares-semiconductor-etf-11-4-2026.pdf']]);
ref('유가 비교 방법','2026년 11월까지 월별 등락 방향을 비교했어요. 선을 누르면 해당 월의 가격 또는 월별 등락률을 볼 수 있어요. 2개월 전을 고르면 유가 선만 두 달 먼저 관측한 가격을 써요. 두 값 중 하나라도 보합이면 같은 방향에 포함하지 않아요. 이 비율은 미래의 주가를 맞힐 확률이 아니에요.',[]);
ref('발표 후 반응','발표 전 마지막 정규장 종가와 발표 후 첫 번째, 다섯 번째 거래일 또는 12월 11일 종가를 비교했어요. 시간외 가격은 제외했어요. 실시간 시세가 아니에요.',reactions.map(([n,k])=>[n,k==='mu'?'https://www.quiverquant.com/stock/MU/historical-prices/':sa+(k.startsWith('0')?'quote/krx/':'stocks/')+k+'/history/']).concat([['마이크론 최근 종가',sa+'stocks/mu/history/']]));
$('sources').addEventListener('click',e=>{if(e.target===$('sources')){const a=e.target.getBoundingClientRect();if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)$('sources').close()}});
function nav(){
 const links=Array.from(document.querySelectorAll('nav a'));
 let id=links[0];
 const limit=Math.max(125,Math.min(200,window.innerHeight*.26));
 for(let a of links)if($(a.hash.slice(1)).getBoundingClientRect().top<limit)id=a;
 if(innerHeight+scrollY>document.documentElement.scrollHeight-5)id=links.at(-1);
 if(id.matches('.is-active'))return;
 for(let a of links){
   a.classList.toggle('is-active',a===id);
   if(a===id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
 }
 const bar=id.parentElement;
 if(bar.scrollWidth>bar.clientWidth)bar.scrollLeft=id.offsetLeft-bar.offsetLeft-(bar.clientWidth-id.offsetWidth)/2;
}
window.addEventListener('scroll',nav,{passive:true});let raf;
window.addEventListener('resize',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{story();oil();nav()})});
story();oil();lab(50);after(4);nav();

