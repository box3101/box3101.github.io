'use strict';
(() => {
  const {assets, macro} = window.PANIC_DATA;
  const $ = id => document.getElementById(id);
  const names = new Map([['KOSPI','코스피'],['005930','삼성전자'],['000660','SK하이닉스'],
    ['DJI','다우'],['SPX','S&P 500'],['NDX','나스닥 100']]);
  const fmt = (x, n = 1) => x == null ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') +
    Math.abs(x).toLocaleString('ko-KR', {minimumFractionDigits:n, maximumFractionDigits:n});
  const pct = (x, n = 1) => x == null ? '—' : fmt(x,n) + '%';
  const ink = (x, label = pct(x)) => '<span class="' + (x > 0 ? 'up' : x < 0 ? 'down' : '') + '">' + label + '</span>';
  const md = s => s.slice(5).replace('-','.');
  const stamp = s => s.replaceAll('-','.');
  const tag = (s,c='') => '<span class="tag ' + c + '">' + s + '</span>';
  const median = values => {
    const v = [...values].sort((a,b) => a-b), m = Math.floor(v.length/2);
    return v.length ? (v[m] + v[Math.floor((v.length-1)/2)]) / 2 : null;
  };
  const table = (heads, rows) => '<table><thead><tr>' +
    heads.map(h => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(([cl,...cells]) => '<tr class="' + cl + '">' + cells.map(x => '<td>' + x + '</td>').join('') + '</tr>').join('') +
    '</tbody></table>';
  function options(id, pairs, value) {
    $(id).replaceChildren(...pairs.map(([v,label]) => new Option(label,v)));
    if (pairs.some(([v]) => v === value)) $(id).value = value;
  }
  let key, asset, kr, stock, rows, pos;
  const condition = r => {
    if (!r.flow) return null;
    const field = $('who').value;
    if (field === 'ok') return r.ok;
    if (field === 'net') return r.flow.net > 0;
    if (field === 'ratio') return r.flow.ratio > 0;
    return Object.values(r.flow.stocks).every(s => s[field] > 0);
  };
  const label = r => condition(r) == null ? '자료 없음' : condition(r) ? '충족' : '미충족';
  function flow(f) {
    if (!f) return '<p>수급 기준일을 확인할 수 없어 두 집단 비교에서 제외했어요.</p>';
    if (!f.stocks) return '<div class="flow">' +
      table(['자산운용사 선물','매수 변화','순포지션 변화'], [['',names.get(key),ink(f.long,fmt(f.long,0)),ink(f.net,fmt(f.net,0))]]) +
      '<p>' + stamp(f.start) + ' ~ ' + stamp(f.date) + ' · 계약 수</p><p>미결제약정 대비 순포지션 변화 ' + fmt(f.ratio,2) + '%p</p></div>';
    const records = [];
    for (const [ticker,v] of Object.entries(f.stocks)) {
      for (const n of [20,5]) {
        const qty = x => ink(x,fmt(x / 10000,1));
        records.push(['',names.get(ticker),n+'일',qty(v['foreign'+n]),qty(v['institution'+n])]);
      }
    }
    return '<div class="flow">' + table(['종목','누적','외국인','기관'],records) +
      '<p>' + stamp(f.date) + '까지 · 순매수, 만 주 · 음수는 순매도</p></div>';
  }
  function selectAsset() {
    const id = location.hash.slice(1);
    if (!names.has(id) && key) return;
    key = names.has(id) ? id : '000660';
    asset = assets[key];
    stock = ['005930','000660'].includes(key);
    kr = stock || key === 'KOSPI';
    for (const btn of $('assets').children) btn.setAttribute('aria-pressed',String(btn.dataset.key === key));
    const n = asset.now;
    const recent = asset.events.at(-1);
    $('conditions').innerHTML = '<div class="latest"><h2>' + names.get(key) + ' · 최근 13주</h2><div class="tags"><b>' +
      ink(n.ret,pct(n.ret,2)) + '</b>' + tag(n.first ? '첫 급락' : n.hit ? '급락 범위' : '급락 범위 밖',n.hit?'alert':'') +
      tag(n.turn?'직전 2주 종가 돌파':'가격 전환 미확인',n.turn?'good':'') + '</div><p>최근 급락의 첫 신호는 ' +
      stamp(recent.date) + '에 나왔어요. ' + (n.hit && !n.first ? '이번 주는 새 신호에서 제외했어요.' : '') + '</p></div>' + flow(n.flow);
    const dates = [['events','첫 급락'],['later','4주 뒤']];
    if (key === 'DJI') dates.push(['tv','방송 4회']);
    options('when',dates,stock?'later':key==='DJI'?'tv':'events');
    options('who',kr ? [['ok','동반 순매수 20일'],['institution20','기관 20일'],['foreign20','외국인 20일'],
      ['institution5','기관 5일'],['foreign5','외국인 5일']] :
      [['ok','매수·순포지션 증가'],['net','순포지션 증가'],['ratio','순포지션 비율 상승']],stock?'institution20':'ok');
    options('period',[['all','2004~2026 합계'],['main','2011~2026'],['early','2004~2010']],'all');
    $('all').open = false;
    $('robust').open = false;
    render();
  }
  function stats(list) {
    const done = list.filter(r => r.r63 != null);
    return {n:done.length, wins:done.filter(r => r.r63 > 0).length, med:median(done.map(r => r.r63)),
      worst:done.length ? Math.min(...done.map(r => r.low)) : null,
      near:done.filter(r => r.gap <= 7).length, better:done.filter(r => r.r63 > r.market).length};
  }
  function render() {
    const mode = $('when').value, who = $('who').value;
    const period = stock && mode === 'later' ? $('period').value : 'main';
    const tv = mode === 'tv', later = mode === 'later', inst = who === 'institution20';
    $('period-label').hidden = !stock || !later;
    rows = period === 'all' ? [...asset.older,...asset.later] : period === 'early' ? asset.older : asset[mode];
    $('scope').textContent = tv ? '다우 · 방송에 나온 날짜' : (period==='all'?'2004~2026':period==='early'?'2004~2010':'2011~2026') + ' · ' + rows.length + '건';
    const def = {ok:kr?'외국인과 기관이 각각 최근 20거래일 누적으로 순매수한 상태':'자산운용사의 매수 계약 수와 순포지션이 4주간 함께 증가한 상태',
      net:'자산운용사의 매수 계약 수에서 매도 계약 수를 뺀 값이 4주간 증가한 상태',
      ratio:'전체 미결제약정 대비 자산운용사 순포지션 비율이 4주간 상승한 상태',
      institution20:'기관의 20거래일 누적 순매수가 양수',foreign20:'외국인의 20거래일 누적 순매수가 양수',
      institution5:'기관의 5거래일 누적 순매수가 양수',foreign5:'외국인의 5거래일 누적 순매수가 양수'};
    $('rule').textContent = (tv?'방송 날짜':later?'첫 급락 4주 뒤':'첫 급락일') + (mode==='events'?'을':'를') + ' 판단일로 잡았어요. ' +
      (key==='KOSPI'?'삼성전자·SK하이닉스 두 종목 모두 ':'') + def[who] + '일 때 충족으로 분류해요.';
    const yes = rows.filter(r => condition(r) === true), no = rows.filter(r => condition(r) === false);
    const a = stats(yes), b = stats(no), both = stats(rows);
    const line = (label,s,cl) => [cl,label,s.n?s.wins+' / '+s.n+'<span class="bar"><i style="width:'+100*s.wins/s.n+'%"></i></span>':'0건',
      ink(s.med),ink(s.worst),s.n?s.near+' / '+s.n:'—'];
    $('results').innerHTML = table(['수급','상승 / 건수','중앙값','최악 하락','7일 내 저점'],
      [line('충족',a,'yes'),line('미충족',b,'no'),line('전체',both,'')]) +
      '<p>판단일 종가 대비 63거래일 뒤 등락률과 그동안의 최저 종가를 비교했어요. ' +
      (rows.length-yes.length-no.length ? '수급 누락 '+(rows.length-yes.length-no.length)+'건은 전체에만 포함해요. ':'') +
      (rows.length-both.n?'관찰 중 '+(rows.length-both.n)+'건은 통계에서 제외해요.':'') + '</p>' +
      (stock && a.n && b.n ? '<p>같은 기간 코스피를 웃돈 경우는 충족 '+a.better+'/'+a.n+'건, 미충족 '+b.better+'/'+b.n+'건이에요.</p>' : '') +
      (period === 'main' && !tv ? '<p>참고로 2011년 이후 일반 주간 표본은 '+asset.base.n+'건 중 '+asset.base.win+'건 상승, 중앙값 '+pct(asset.base.median)+'예요. 기간이 겹쳐요.</p>':'');
    let title, note;
    if (tv) {
      title = '네 번 모두 7일 안에 저점이 왔지만 날짜 선택이 중요해요.';
      note = '2020년 방송 날짜는 3월 20일이에요. 같은 규칙의 첫 급락은 3월 13일로, 그날부터는 19.8% 더 하락했어요.';
    } else if (!a.n || !b.n) {
      title = '두 집단을 비교할 표본이 부족해요.';
      note = '사례가 없는 칸은 효과를 판단할 수 없어요. 특히 동반 순매수는 각 주체를 따로 볼 때보다 드물어요.';
    } else if (stock && inst && later) {
      title = key === '000660' ? 'SK하이닉스는 기관 순매수 때 더 자주 올랐어요.' : '삼성전자에서는 같은 차이가 뚜렷하지 않았어요.';
      note = key === '000660' ? '2011년 이후 6건 중 6건, 이전 자료에선 4건 중 3건 올랐어요. 2006년에는 기관이 샀어도 23.5% 더 하락했어요.' :
        '2011년 이후 기관 순매수 때 5건 중 3건, 나머지는 11건 중 7건 올랐어요.';
      note += ' 여러 기준을 비교한 뒤 찾은 결과라 추가 검증이 필요해요.';
    } else {
      title = '수급 충족 ' + a.n + '건과 미충족 ' + b.n + '건을 비교했어요.';
      note = '표본이 적어 한두 사례가 결과를 크게 바꿔요. 수익률과 함께 중간에 얼마나 더 빠졌는지 살펴보세요.';
    }
    $('finding').innerHTML = '<strong>'+title+'</strong><p>'+note+'</p>';
    $('robust').hidden = !(stock && inst && later) && !(mode === 'events' && who === 'ok');
    if (!$('robust').hidden) {
      $('robust').querySelector('summary').textContent = later?'급락 폭과 대기 기간을 바꾸면?':'급락 폭을 바꾸면?';
      const checks = later ? asset.sensitivity : Object.entries(asset.checks).map(([cut,s]) =>
        [cut,0,s[1].win,s[1].n,s[1].median,s[2].win,s[2].n,s[2].median]);
      $('grid').innerHTML = '<p>2011~2026년만 비교했어요. 각 칸은 상승 건수와 63거래일 중앙값이에요.</p>' +
        table(['하락 · 대기','충족','미충족'],checks.map(([cut,delay,w,n,m,v,l,z]) =>
          [Number(cut)===10 && (!delay || delay===4)?'em':'',cut+'% · '+delay+'주',
            n?w+'/'+n+'　'+pct(m):'—',l?v+'/'+l+'　'+pct(z):'—']));
    }
    options('pick',rows.map((r,i) => [String(i),stamp(r.date)+'　'+label(r)]));
    $('records').innerHTML = table(['판단일','수급','21일','63일','추가 하락','저점까지','전환'],
      rows.map((r,i) => ['', '<button type="button" data-i="'+i+'">'+stamp(r.date)+'</button>',label(r),ink(r.r21),
        ink(r.r63),ink(r.low),r.gap == null?'—':r.gap+'일',r.turn?'돌파':'미확인']));
    const selected = tv ? 1 : rows.findIndex(r => condition(r) && r.r63 < 0);
    show(selected < 0 ? rows.length-1 : selected);
  }
  function plot(r) {
    const path = r.path, vals = path.map(p=>p[1]);
    const hi = Math.max(3,...vals), lo = Math.min(-3,...vals);
    const x = i => 49+326*i/63, y = v => 20+(hi-v)*120/(hi-lo);
    let g = '';
    for (const val of [hi,0,lo]) {
      g += '<path d="M49 '+y(val)+'H375" stroke="'+(val?'#e0e7ef':'#acbace')+'" stroke-dasharray="'+(val?'3 3':'none')+'"/>' +
        '<text x="43" y="'+(y(val)+4)+'" text-anchor="end">'+pct(val,1)+'</text>';
    }
    for (const i of [0,21,42,63]) g += '<text x="'+x(i)+'" y="165" text-anchor="middle">'+(i?i+'일':'판단일')+'</text>';
    const line = path.map(([i,v])=>x(i)+','+y(v)).join(' ');
    const [last,end] = path.at(-1);
    const bottom = path.find(([i,v]) => v === Math.min(...vals));
    g += '<polygon points="49,'+y(0)+' '+line+' '+x(last)+','+y(0)+'" fill="#315ecc" opacity=".07"/>' +
      '<polyline points="'+line+'" fill="none" stroke="#315ecc" stroke-width="2.7" stroke-linejoin="round"/>' +
      '<circle cx="'+x(last)+'" cy="'+y(end)+'" r="4" fill="#315ecc"/>' +
      '<circle cx="'+x(bottom[0])+'" cy="'+y(bottom[1])+'" r="4.4" fill="#d87b2e" stroke="#fff" stroke-width="1.3"/>';
    return '<svg viewBox="0 0 402 176" role="img" aria-label="판단일부터 '+last+'거래일까지 누적 등락률. 최저 '+pct(bottom[1])+
      ', 마지막 '+pct(end)+'" font-size="12" fill="#556682">'+g+'</svg>';
  }
  function show(index) {
    pos = (index + rows.length) % rows.length;
    const r = rows[pos];
    $('pick').value = String(pos);
    $('case-no').textContent = (pos+1)+' / '+rows.length;
    const stat = (name,x) => '<span>'+name+'<b>'+ink(x,pct(x,2))+'</b></span>';
    $('case-detail').innerHTML = '<div class="track"><strong>' +
      (r.origin ? '첫 급락 '+stamp(r.origin) : '13주 등락률 '+pct(r.ret))+'</strong>' +
      tag(r.turn?'직전 2주 종가 돌파':'가격 전환 미확인',r.turn?'good':'') + '</div>' +
      plot(r) + '<div class="metrics">' + stat('21거래일',r.r21) + stat('63거래일',r.r63) + stat('추가 하락',r.low) + '</div>' +
      '<p>' + (r.bottom ? '최저 종가는 '+stamp(r.bottom)+'로 판단일에서 '+r.gap+'일 뒤예요.' : '63거래일이 지나지 않아 관찰 중이에요.') +
      (r.market != null ? ' 같은 기간 코스피는 '+pct(r.market)+'였어요.' : '') + '</p>' +
      '<p>5거래일 간격으로 연결했어요. 주황색 점은 관측한 최저 종가예요.</p>' + flow(r.flow);
    [...$('records').querySelectorAll('tbody tr')].forEach((el,i) => el.classList.toggle('chosen',i===pos));
  }
  for (const [id,name] of names) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.key = id;
    btn.textContent = name;
    btn.onclick = () => { if (location.hash === '#'+id) selectAsset(); else location.hash = id; };
    $('assets').appendChild(btn);
  }
  $('macro').innerHTML = [['DGS10','미국 10년물 금리','%'],['GOLD','KODEX 골드선물(H)','원'],['WTI','WTI 현물 · 배럴당','달러']]
    .map(([code,name,unit]) => {
      const m = macro[code];
      const change = code === 'DGS10' ? fmt(m.change,0)+'bp' : pct(m.change,2);
      return '<article><h3>'+name+'</h3><div class="row"><b>'+m.value.toLocaleString('ko-KR')+unit+'</b><strong>'+
        ink(m.change,change)+'</strong></div><p>'+md(m.start)+' → '+md(m.date)+' · 4주 변화</p></article>';
    }).join('');
  $('pick').onchange = () => show(Number($('pick').value));
  $('prev').onclick = () => show(pos-1);
  $('next').onclick = () => show(pos+1);
  $('records').onclick = e => {
    if (!e.target.matches('button[data-i]')) return;
    show(Number(e.target.dataset.i));
    $('pick').focus({preventScroll:true});
    $('example').scrollIntoView({block:'start'});
  };
  for (const id of ['when','who','period']) $(id).onchange = render;
  window.addEventListener('hashchange',selectAsset);
  selectAsset();
})();
