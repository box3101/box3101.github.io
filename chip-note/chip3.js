'use strict';
(()=>{
const items=chipThree, md=s=>s.slice(5).replace('-','/'),med=arr=>{const s=[...arr].sort((a,b)=>a-b);return (s[(s.length-1)>>1]+s[s.length>>1])/2};
const table=(cols,rows)=>'<table><thead><tr>'+cols.map(c=>'<th scope="col">'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
let idx=2,n=8,cursor,paths,mid;
function draw(){
 const el=$('chip3Graph'),w=el.clientWidth,h=el.clientHeight;if(!w||!mid)return;
 const m=items[idx],last=mid.length-1,a=paths.flat(),lo=Math.min(...a),hi=Math.max(...a);
 const bottom=Math.floor(lo/10)*10,top=Math.ceil(hi/10)*10;
 const x=j=>39+(w-63)*j/last,y=v=>h-31-(v-bottom)*(h-48)/(top-bottom);
 let g=rect(x(m.h)-6,9,12,h-34,'#e7f6f2',3);
 for(let v=bottom;v<=top;v+=10)g+=line(x(0),y(v),x(last),y(v),v?'#e8edf4':'#8798b3',1,v?'4 4':'')+txt(33,y(v)+4,v+'%','end');
 const curve=(seq,c,width)=>path(seq.map((v,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join(' '),c,width);
 paths.forEach(r=>g+=curve(r,'#c2cddd',1.25));
 g+=curve(mid,'#2e62ce',2.9);
 const count=w<425?3:5;
 for(let i=0;i<=count;i++){const j=Math.round(last*i/count);g+=txt(x(j),h-7,md(m.dates[j]))}
 g+=line(x(cursor),7,x(cursor),h-27,'#0d796f',1.4,'3 3')+point(x(cursor),y(mid[cursor]),5.3,'#2459c8');
 el.innerHTML=svg(w,h,g);
 const label=md(m.dates[cursor])+' · '+pct(mid[cursor],2);
 $('chip3Date').textContent=label;range('chip3Range',cursor,label);
 el.setAttribute('aria-label',m.name+' 과거 '+n+'건의 누적 등락률과 날짜별 중앙값. 선택일 '+label);
}
function render(){
 const m=items[idx],z=m.checks,stats=z[n],h=m.h,dt=md(m.dates[h]),[up,rate,total,lower,five,minMed]=stats;
 const price=q=>nf(q,idx?0:2)+(idx?'원':'점');
 const data=m.samples.slice(0,n);
 cursor=h;paths=data.map(r=>r.path);mid=m.dates.map((_,i)=>med(paths.map(p=>p[i])));
 $('chip3Range').max=m.dates.length-1;
 $('chip3Cards').querySelectorAll('button').forEach((b,i)=>{
   const obj=items[i],r=obj.checks[n];
   b.innerHTML='<b>'+obj.name+'</b><strong>'+r[0]+' / '+n+' 상승</strong><span>중앙값 '+pct(r[1],2)+'</span>';
 });
 mark('chip3Cards',idx);
 const dip=paths.map(p=>Math.min(...p.slice(0,h+1)));
 const recovered=paths.filter((p,i)=>dip[i]<0&&p[h]>0).length;
 const nm=idx===0?'미국 SOX':m.name;
 $('chip3Caption').textContent='12/11을 0%로 맞춘 과거 '+n+'건이에요. 날짜를 옮기면 그날의 중앙값이 보여요. 표의 비교일은 '+dt+'로 고정돼요.';
 const info=[['비교일에 상승',up+' / '+n+'건'],['도중에 기준가 하회',lower+' / '+n+'건'],['5% 이상 밀린 경우',five+' / '+n+'건'],['기간 중 최저 수익률 중앙값',pct(minMed,2)]];
 $('chip3Info').innerHTML='<h3>'+nm+' · '+dt+' 기준</h3><p>마지막에 오른 '+up+'건 중 <b>'+recovered+'건</b>도 한때 시작 가격 아래로 내려갔어요.</p><dl>'+info.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('')+'</dl><p class="feb-meta">12/11 종가 '+price(m.spot)+'<br>11월 최저 종가 '+price(m.nov)+' · 20일선 '+price(m.ma)+'</p>';
 const [tests,right,base]=m.test,beat=[m.test,...m.phases].filter(r=>r[1]>r[2]).length;
 $('chip3Proof').innerHTML='<b>과거 '+tests+'구간 방향 검증 · 기본 8건</b><span>세 요소 조합 <strong>'+right+'번</strong> 적중</span><span>매번 상승 예상 <b>'+base+'번</b> 적중</span><span>사례 수를 상승 확률로 해석하기 어려워요.</span>';
 const win=m.stress.filter(v=>v[2]>0).length,lose=m.stress.filter(v=>v[3]<=-5).length;
 const legs=m.legs.map(([v,r],i)=>[['10/30 → 11/25','11/25 → 12/07','12/07 → 12/11','전체 기간'][i],pct(v,2),pct(r,2),v*r>0?'일치':'불일치']);
 $('chip3Audit').innerHTML='<h3>10월 30일에 계산했다면?</h3><p>그날까지의 자료로 만든 중앙값 경로와 실제 '+nm+' 등락률을 비교했어요. 모형과 날짜는 사후에 골랐어요.</p>'+table(['구간','모형','실제','방향'],legs)+'<h3>이번 급락은 얼마나 비슷했을까?</h3><p>지금은 60거래일 동안 <b>'+pct(m.prior,2)+'</b> 움직였어요. 기본 8건 중 이만큼 떨어진 사례는 '+m.samples.slice(0,8).filter(a=>a.prior<=m.prior).length+'건이에요. 주기 계산에는 더 오래된 주가가 들어가기 때문이에요.</p><p>별도로 60거래일간 20% 이상 급락한 때만 골랐어요. '+m.stress.length+'건 중 '+win+'건이 '+h+'거래일 후 올랐고, 중간에 5% 이상 더 떨어진 경우는 '+lose+'건이에요. 이 비교에는 계절과 유가를 적용하지 않았어요.</p><h3>방향을 꾸준히 맞혔을까?</h3><p>기본 8건을 사용해 '+tests+'개 구간을 검사했어요. 검사 시작점을 한 거래일씩 바꾼 75가지 일정 중 매번 상승 예상보다 더 많이 맞힌 일정은 '+beat+'개였어요. 일정끼리 겹쳐 독립된 시험으로 볼 수는 없어요.</p>';
 const opts=[['세 요소',z[8]],['유가 제외',z.noOil],['6주 전 유가',z.lag6],['8주 전 유가',z.lag8],['10주 전 유가',z.lag10],['같은 겨울 기간',z.winter]];
 $('chip3Cases').innerHTML='<h3>가까운 사례 '+n+'건</h3>'+table(['시작일','직전 60일','도중 최저','비교일'],data.map((v,i)=>[v.date.slice(2).replaceAll('-','.'),pct(v.prior),pct(dip[i]),pct(v.path[h])]))+'<h3>유가 기준을 바꾸면?</h3><p>기본은 12/04까지 4주간 WTI 변동률 '+pct(m.oil,2)+'예요. 아래는 유가를 읽는 시점을 옮긴 결과예요. 유가가 주가를 몇 주 앞서는지 증명해 주진 않아요.</p>'+table(['선정 기준','상승 건수','중앙값'],opts.map(([k,r])=>[k,r[0]+' / '+r[2],pct(r[1],2)]))+'<p class="feb-meta">같은 겨울 기간은 매년 12/11에서 이듬해 2/15까지예요. 쉬는 날은 직전 거래일을 썼어요.</p>';
 draw();
}
bind('chip3Cards',i=>{idx=i;render()});
$('chip3Count').onchange=e=>{n=Number(e.target.value);render()};
$('chip3Range').oninput=e=>{cursor=Number(e.target.value);draw()};
touchPlot('chip3Graph',(x,w)=>{cursor=Math.max(0,Math.min(mid.length-1,Math.round((x-39)/(w-63)*(mid.length-1))));draw()});
render();new ResizeObserver(draw).observe($('chip3Graph'));
})();
