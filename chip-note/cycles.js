'use strict';
(()=>{
 const names={us:'미국 SOX',kr:'한국 2사',samsung:'삼성전자',sk:'SK하이닉스',daily:'미국 SOX 일봉',kospi:'코스피'};
 const orange='#e87213', teal='#008779', dim='#69788c';
 let id='us', mode='mix', m=cycleData.us, horizon=13, idx=13;
 const last=s=>s[s.length-1], stamp=s=>s.slice(5).replace('-','/'), fmt=v=>pct(v,1);
 const lookback=()=>horizon===13?4:20;
 const unit=()=>id==='daily'?'일':'주';
 const label=(n,v,c,dash=false)=>'<span><i style="border-top:3px '+(dash?'dashed':'solid')+' '+c+'"></i>'+n+' <b style="color:'+c+'">'+fmt(v)+'</b></span>';
 const compare=()=>id==='us'?'kr':id==='kr'?'us':null;
 const opt=(v,t)=>'<option value="'+v+'">'+t+'</option>';
 const element=(tag,c,body)=>'<'+tag+' class="'+c+'">'+body+'</'+tag+'>';
 const fmtDate=s=>Number(s.slice(5,7))+'월 '+Number(s.slice(-2))+'일';
 function chart(host,sets,labels,band=null,day=null,split=0){
   const el=$(host),w=el.clientWidth,h=el.clientHeight;
   if(w<120)return;
   let vals=sets.flatMap(r=>r.v);
   if(band)vals=vals.concat(...band);
   const l=39,r=w-22,top=20,bot=h-27,n=labels.length-1;
   const max=Math.max(0,...vals),min=Math.min(0,...vals);
   const tick=[1,2,3,4,5,8,10,15,20,25,30,40,50,75,100,200].find(d=>(max-min)/d<=4.8)||250;
   const lo=Math.floor(min/tick)*tick,hi=Math.ceil(max/tick)*tick||tick;
   const x=i=>l+i*(r-l)/n, y=v=>bot-(v-lo)/(hi-lo)*(bot-top);
   const coords=(a,i=0)=>a.map((v,j)=>x(j+i).toFixed(2)+' '+y(v).toFixed(2));
   let g=split?rect(x(split),top,r-x(split),bot-top,'#f3f7ff'):'';
   for(let v=lo;v<=hi;v+=tick)g+=line(l,y(v),r,y(v),v?'#dfe5ed':'#a1adc1',1,v?'3 4':'')+txt(l-6,y(v)+4,v+'%','end');
   if(band)g+=path('M'+coords(band[0],split).concat(coords(band[1],split).reverse()).join(' L')+' Z','none',0,'rgba(60,105,219,.13)');
   if(split){
     g+=line(x(split),top,x(split),bot,dim,1,'3 3')+txt(x(split)-8,12,'실제','end')+txt(x(split)+8,12,'예측','start');
   }
   const ticks=w<410?4:6;
   for(let k=0;k<=ticks;k++){
     const i=split&&k===1?split:Math.round(n*k/ticks);
     if(split&&k===2&&i-split<n/(ticks*1.6))continue;
     g+=txt(x(i),h-5,labels[i]);
   }
   for(const s of sets){
     const pts=coords(s.v,s.i||0);
     g+='<path d="M'+pts.join(' L')+'" fill="none" stroke="'+s.color+'" stroke-linejoin="round" stroke-width="'+(s.weight||2.4)+'" '+(s.dash?'stroke-dasharray="6 4"':'')+'/>';
   }
   if(day!==null){
     g+=line(x(day),top,x(day),bot,'#7287a2',1.1,'3 3');
     for(const s of sets){
       const v=s.v[day-(s.i||0)];
       if(v!==undefined)g+=point(x(day),y(v),4.5,s.color);
     }
   }
   el.innerHTML=svg(w,h,g);
 }
 function live(){
   const other=compare(),d=idx+horizon, first=m[mode],band=$('cyRange').checked;
   const shown=lookback(),back=arr=>arr.slice(-shown-1);
   const rows=[{v:back(m.past),color:blue,weight:1.8},{v:first,i:shown,color:blue}];
   let legend=idx<0?label(names[id]+' 실제',m.past[d],dim):label(names[id],first[idx],blue);
   if(other){
     const comp=cycleData[other];
     rows.unshift({v:back(comp.past),color:orange,weight:1.6,dash:true});
     rows.push({v:comp[mode],i:shown,color:orange,dash:true});
     legend+=label(names[other]+(idx<0?' 실제':''),idx<0?comp.past[d]:comp[mode][idx],orange,true);
   }
   $('cyLegend').innerHTML=legend;
   chart('cyPlot',rows,m.dates.slice(horizon-shown).map(stamp),band?m[mode+'Range']:null,idx+shown,shown);
   const wording=m.dates[d]+' '+(idx<0?'실제':idx===0?'기준일':'예측')+' '+$('cyLegend').textContent;
   $('cyPlot').setAttribute('aria-label',wording);
   $('cyWhen').textContent=stamp(m.dates[d])+(idx<0?' 실제':idx===0?' 기준':' 예측');
   range('cyDay',idx,wording);
   const [a,b]=m[mode+'Range'];
   $('cyNote').textContent=band?'파란 영역은 '+names[id]+' 예측에 과거 오차의 10~90백분위를 더한 범위예요. 마지막 날은 '+fmt(last(a))+' ~ '+fmt(last(b))+'예요. 미래 확률로 볼 수 없어요.':'12월 11일을 0%로 놓았어요. 선을 누르거나 아래 막대를 움직이면 날짜별 등락률이 보여요.';
 }
 function forecast(){
   const seq=m[mode],peak=Math.max(...seq),end=last(seq),topDay=m.dates[horizon+seq.indexOf(peak)];
   const headline=peak>end+.05&&seq.indexOf(peak)>0?fmtDate(topDay)+' 무렵 '+fmt(peak)+'까지 올랐다가 상승폭을 줄이는 경로예요.':peak>0?'기준일보다 높은 수준에서 끝나는 경로예요.':'기준일을 밑도는 흐름이에요.';
   $('cyTake').innerHTML='<div class="model-kpi"><span>'+names[id]+' · '+fmtDate(last(m.dates))+'</span><strong class="'+tint(end)+'">'+fmt(end)+'</strong></div><p>'+headline+'</p>';
   const [low,high]=m[mode+'Range'].map(last);
   $('cySpan').innerHTML='<span>지난 오차를 반영한 최종 범위</span><b>'+fmt(low)+' ~ '+fmt(high)+'</b>';
   const rows=m.tests,n=rows.length,actual=rows.map(t=>last(t.actual));
   const baseline=actual.filter(v=>v>0).length;
   const hits=rows.filter(t=>(last(t[mode])>0)===(last(t.actual)>0)).length;
   const bar=(title,v,c)=>'<div class="cy-count"><span>'+title+'</span><div><i style="background:'+c+';width:'+v/n*100+'%"></i></div><b>'+v+'/'+n+' · '+fixed(v/n*100)+'%</b></div>';
   $('cyScores').innerHTML=bar(mode==='mix'?'확장 모형':'주기 모형',hits,blue)+bar('매번 상승',baseline,'#a4b4ce');
   $('cyDiff').textContent='매번 상승을 예상할 때보다 '+Math.abs(hits-baseline)+'번 '+(hits<baseline?'덜':'더')+' 맞혔어요. 검증 기간이 겹치지 않게 '+horizon+(id==='daily'?'거래일':'주')+'씩 나눠 검증했어요.';
 }
 function factors(){
   const c=['#3c69db','#8155cd','#1690b0','#e87213','#008779'];
   const series=[...m.waves,m.season,m.similar];
   const titles=[...m.periods.map((p,i)=>'주기 '+(i+1)+' · '+Number(p.toFixed(1))+unit()),'같은 계절','유가·공포 유사기'];
   $('cyEquation').textContent=names[id]+' · 기준일부터 '+horizon+(id==='daily'?'거래일':'주')+' 뒤까지 각 요소가 그리는 경로예요.';
   $('cyFactors').innerHTML=series.map((s,j)=>{
     const hi=Math.max(...s),lo=Math.min(...s),y=v=>40-(v-lo)/(hi-lo||1)*36;
     const d=s.map((v,i)=>(i?'L':'M')+(i/horizon*162+2).toFixed(2)+' '+y(v).toFixed(2)).join(' ');
     return '<div><span>'+titles[j]+'</span>'+svg(166,44,line(1,y(0),165,y(0),'#c1cbd9',1,'3 3')+path(d,c[j],2)+point(164,y(last(s)),2.3,c[j],c[j],0))+'<b class="'+tint(last(s))+'">'+fmt(last(s))+'</b></div>';
   }).join('');
   $('cyDetails').innerHTML='<b>주기 합성 '+fmt(last(m.cycle))+' <span>→</span> 확장 모형 '+fmt(last(m.mix))+'</b><p>계절성은 과거 '+m.nyears+'개 연도의 같은 시기 중앙값이에요. 12월 4일 기준 WTI의 4주 변화율 '+fmt(m.context[0])+', 미국 공포지수(VIX) '+fixed(m.context[1],2)+'와 가장 가까운 과거 8개 구간의 중앙값도 반영했어요.</p>';
 }
 function past(){
   if(!$('cyReplay').open)return;
   const t=m.tests[+$('cyPeriod').value],est=last(t[mode]),act=last(t.actual);
   const dates=t[mode].map((_,i)=>i===0?'시작':i+unit());
   chart('cyRetrospective',[{v:t[mode],color:blue,dash:true},{v:t.actual,color:teal}],dates);
   $('cyCompare').innerHTML=label('당시 자료로 예측',est,blue,true)+label('실제',act,teal);
   $('cyRetrospective').setAttribute('aria-label',t.d+'부터 '+t.end+'까지 '+$('cyCompare').textContent);
   $('cyError').textContent=((est>0)===(act>0)?'방향 일치':'방향 불일치')+' · 최종 등락률 차이 '+fixed(act-est)+'%p · 실제 최저 '+fmt(Math.min(...t.actual));
 }
 function change(){
   id=$('cyAsset').value; $('priceAsset').textContent=names[id]; m=cycleData[id];horizon=m.mix.length-1;idx=horizon;
   $('cyDay').min=-lookback();$('cyDay').max=horizon;
   $('cyDesc').textContent=id==='daily'?'필라델피아 반도체지수 · 일봉 66거래일 · 3월 19일까지':compare()?'필라델피아 반도체지수와 삼성전자·SK하이닉스 각 50% · 매주 비중 조정 · 13주' :id==='kospi'?'코스피 지수 · 13주 · 3월 12일까지':'원화 종가 기준 · 13주 · 3월 12일까지';
   $('cyPeriod').innerHTML=m.tests.map((t,i)=>opt(i,t.d.replaceAll('-','.')+' ~ '+t.end.replaceAll('-','.'))).reverse().join('');
   $('cyReplayTitle').textContent=names[id]+' · '+m.tests.length+'개 구간';
   live();forecast();factors();past();
 }
 $('cyAsset').addEventListener('change',change);
 $('priceExperiment').ontoggle=()=>{if($('priceExperiment').open){live();past()}};
 $('cyRange').onchange=live;
 $('cyDay').oninput=e=>{idx=+e.target.value;live()};
 bind('cyMode',i=>{mode=i?'cycle':'mix';mark('cyMode',i);idx=horizon;live();forecast();past()});
 touchPlot('cyPlot',(x,w)=>{idx=Math.min(horizon,Math.max(-lookback(),Math.round((lookback()+horizon)*(x-39)/(w-61))-lookback()));live()});
 $('cyPeriod').onchange=past;
 $('cyReplay').ontoggle=past;
 $('cyHistoryBtn').onclick=()=>{$('cyReplay').open=true;past();$('cyReplay').scrollIntoView({block:'start'})};
 $('cyReplica').innerHTML=[126,252,504].map(n=>{
   const s=cycleData.replication.filter(r=>r.n===n);
   return '<div class="'+(n===252?'chosen':'')+'"><b>'+n+'거래일'+(n===252?' · 기본':'')+'</b>'+s.map(r=>'<span>'+r.kind+' '+r.turns.map(t=>t>=r.reference[0]&&t<=r.reference[1]?'<strong>'+stamp(t)+'</strong>':stamp(t)).join(' · ')+'</span>').join('')+'</div>';
 }).join('');
 mark('cyMode',0);change();
 window.addEventListener('resize',()=>{live();past()});
 const before=[...$('refs').children];
 ref('예측선 · 독립 모형','미국은 SOX 지수, 한국은 매주 삼성전자와 SK하이닉스에 절반씩 배분한 계산값이에요. 2006년 12월부터 2026년 12월 11일까지 살폈어요. SOX 자료가 비어 있는 2008년 23주는 비워 뒀어요. 일봉도 공백을 가로지르는 수익률 표본은 제외했어요. 미국 일봉의 미래 날짜는 예정 휴장일을 반영했어요.',[
 ['SOX','https://fred.stlouisfed.org/series/NASDAQSOX'],['삼성전자','https://finance.naver.com/item/main.naver?code=005930'],['SK하이닉스','https://finance.naver.com/item/main.naver?code=000660'],['WTI','https://fred.stlouisfed.org/series/DCOILWTICO'],['VIX','https://fred.stlouisfed.org/series/VIXCLS'],['계산 코드','https://github.com/box3101/box3101.github.io/tree/master/chip-note/method']]);
 ref('원본 대조 · 검증','윌리엄스 유료판의 공개 설명과 예시를 참고했어요. 가격 주기를 찾는 방법과 종합선은 칩노트가 독립적으로 구현했어요. 유료판의 실제 출력이나 윌리엄스 본인의 전망은 아니에요.',[
 ['StockCharts 예시','https://articles.stockcharts.com/article/articles-chartwatchers-2023-08-predicting-tomorrows-price-mov-202/'],['유료판 소개','https://www.ireallytrade.com/nj-indicators/'],['주기 검증 코드','https://github.com/cycles-org/cycle-forecast-tests'],['MSFT 가격','https://github.com/FarhanAli97/Microsoft-MSFT-Stock-Data-1986-to-December-2024']]);
 ref('실제 자금과 매출','12월 10일 종료 주간 미국 ETF 순유입액, 12월 11일 국내 외국인 순매매 수량과 12월 9일 브로드컴 실적 자료예요. 시장별 통화와 기준일이 달라 금액을 직접 비교하지 않았어요.',[
 ['SOXX 자금 유입','https://etfiq.com/flows/rankings/desk/themes/inflows/'],['국내 외국인 수급','https://dashboard.subwayyy.kr/foreign-flow'],['브로드컴 공시','https://www.sec.gov/Archives/edgar/data/1730168/000173016826000089/avgo-11012026x8kxex99.htm']]);
 $('refs').append(...before);
})();
