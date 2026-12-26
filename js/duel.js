/* 武將單挑：畫面與操作。勝負規則在 core.js */
(function () {
  const D = window.GameData, C = window.Core;
  const el = document.getElementById('duel');
  const $ = s => el.querySelector(s);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const TELL = {
    strike: ['目露凶光，兵刃前傾', '策馬逼近，殺氣騰騰'],
    guard: ['橫兵護身，守得嚴密', '勒馬不前，靜待來招'],
    focus: ['深吸一氣，暗自蓄力', '緩緩退馬，似在聚勢'],
    finish: ['氣勢暴漲，恐有絕招！', '戰意沸騰，將使全力！'],
  };
  const finisher = o => D.FINISHER[o.name] || (o.int > o.war ? '奇招突襲' : '奮力一擊');
  const gleam = n => [0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('');

  function open(S, a, b) {
    const side = (k, x) => { const o = S.officers[x.o]; return `<div class="side ${k}" style="--c:${D.FACTIONS[x.f].color}"><div class="card">${portrait({ ...o, f: x.f })}<div class="flash"></div><div class="dmg"></div></div><div class="info"><b>${o.name}</b><span>${D.FACTIONS[x.f].name}　武 ${o.war}　智 ${o.int}</span><div class="hp"><i></i></div><div class="pips">鬥志 <span class="g">${gleam(0)}</span></div></div></div>`; };
    el.innerHTML = side('a', a) + `<div class="mid"><div class="round"></div><div class="word">單挑</div><div class="vs"></div><div class="tell" aria-live="polite"></div></div>` + side('b', b) + '<div class="cmd"></div>';
    el.hidden = false; Sound.tactic();
    slide('.a .card', -260); slide('.b .card', 260);
  }
  const slide = (q, x) => $(q).animate([{ transform: `translateX(${x}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.1,.8,.2,1)' });
  const close = () => { el.hidden = true; el.innerHTML = ''; };

  function strikeAt(k, dmg, big, ms) {
    const s = k === 'a' ? -1 : 1, card = $(`.${k} .card`), f = $(`.${k} .flash`), t = $(`.${k} .dmg`);
    if (!dmg) return;
    const n = big ? 22 : 11;
    card.animate([{ transform: 'none' }, { transform: `translateX(${s * n}px) rotate(${s * 2.5}deg)` }, { transform: `translateX(${-s * n * 0.4}px)` }, { transform: 'none' }], { duration: ms * 0.6 });
    f.animate([{ opacity: big ? 0.9 : 0.55 }, { opacity: 0 }], { duration: ms * 0.5 });
    t.textContent = '-' + dmg; t.animate([{ opacity: 0, transform: 'translateY(20px) scale(.6)' }, { opacity: 1, transform: 'none', offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0, transform: 'translateY(-34px)' }], { duration: ms });
  }
  const lunge = (k, ms) => $(`.${k} .card`).animate([{ transform: 'none' }, { transform: `translateX(${k === 'a' ? 46 : -46}px) scale(1.04)` }, { transform: 'none' }], { duration: ms * 0.45, easing: 'ease-in' });

  function verdict(R) {
    const fin = R.ma === 'finish' || R.mb === 'finish';
    if (R.ma === 'finish' && R.mb === 'finish') return '絕招對決！';
    if (fin) return '絕招！';
    if (R.ma === 'strike' && R.mb === 'strike') return '激烈交鋒！';
    if ((R.ma === 'guard' && R.mb === 'strike') || (R.mb === 'guard' && R.ma === 'strike')) return '架開反擊！';
    if ((R.ma === 'strike' && R.mb === 'focus') || (R.mb === 'strike' && R.ma === 'focus')) return '破綻！';
    if (R.ma === 'focus' || R.mb === 'focus') return '蓄勢待發';
    return '對峙';
  }
  // 播放一回合；ms 為基準時間
  async function show(S, d, R, n, ms) {
    const name = (k, m) => (m === 'finish' ? finisher(S.officers[d[k].o]) : C.MOVES[m].name);
    $('.round').textContent = `第 ${n} 合`; $('.tell').textContent = '';
    $('.vs').textContent = `${name('a', R.ma)}　×　${name('b', R.mb)}`; $('.word').textContent = verdict(R);
    $('.word').animate([{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 170 });
    const big = R.ma === 'finish' || R.mb === 'finish', hits = m => m === 'strike' || m === 'finish';
    if (hits(R.ma)) lunge('a', ms); if (hits(R.mb)) lunge('b', ms);
    if (big) Sound.finisher(); else if (R.ma === 'guard' || R.mb === 'guard') { if (R.da || R.db) Sound.block(); } else if (R.da || R.db) Sound.clash(); else Sound.charge();
    await sleep(ms * 0.2);
    strikeAt('a', R.da, R.mb === 'finish', ms); strikeAt('b', R.db, R.ma === 'finish', ms);
    if (big) el.animate([{ transform: 'none' }, { transform: 'translate(9px,-7px)' }, { transform: 'translate(-8px,6px)' }, { transform: 'none' }], { duration: 260 });
    $('.a .hp i').style.width = R.ha + '%'; $('.b .hp i').style.width = R.hb + '%';
    $('.a .g').innerHTML = gleam(R.ga); $('.b .g').innerHTML = gleam(R.gb);
    await sleep(ms * 0.8);
  }
  function result(S, d) {
    const w = d.win && S.officers[d[d.win].o];
    $('.word').textContent = w ? `${w.name}勝！` : '不分勝負'; $('.vs').textContent = d.fled ? '撥馬而走' : ''; $('.round').textContent = '';
    if (d.win) { const k = d.win === 'a' ? 'b' : 'a'; $(`.${k} .card`).animate([{ filter: 'none', transform: 'none' }, { filter: 'grayscale(1) brightness(.55)', transform: `scale(.93) rotate(${k === 'a' ? -4 : 4}deg)` }], { duration: 420, fill: 'forwards' }); Sound.capture(); }
  }
  const ask = btns => new Promise(done => {
    const c = $('.cmd'); c.innerHTML = btns.map(([k, n, t, off, cls]) => `<button data-k="${k}" class="${cls || ''}" ${off ? 'disabled' : ''}>${n}<small>${t}</small></button>`).join('');
    c.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; c.onclick = null; c.querySelectorAll('button').forEach(x => { x.disabled = true; }); done(b.dataset.k); };
  });

  window.Duel = {
    // 玩家出招
    async play(S, d) {
      open(S, d.a, d.b);
      const foe = S.officers[d.b.o].name;
      $('.round').textContent = '兩軍屏息'; await sleep(600);
      while (!d.over) {
        C.duelPlan(S, d);
        const t = TELL[d.tell]; $('.round').textContent = `第 ${d.rounds.length + 1} 合`; $('.word').textContent = '出招'; $('.vs').textContent = '';
        $('.tell').innerHTML = `${foe}${t[d.rounds.length % 2]}<small>看破率 ${Math.round(d.sight * 100)}%，架勢可能有詐</small>`;
        const M = C.MOVES, m = await ask([...['strike', 'guard', 'focus'].map(k => [k, M[k].name, M[k].desc]), ['finish', finisher(S.officers[d.a.o]), d.a.g >= 2 ? '耗 2 鬥志，重創' : '鬥志需滿 2', d.a.g < 2, 'fin'], ['flee', '撤退', '認輸，損失較小']]);
        if (m === 'flee') C.duelFlee(d);
        else await show(S, d, C.duelRound(S, d, m, d.next), d.rounds.length, 900);
      }
      result(S, d); $('.tell').textContent = '';
      await ask([['ok', '收兵', '返回戰場', false, 'fin']]); close();
    },
    // 觀戰（諸侯回合發生的單挑）
    async watch(S, e, speed, skipped) {
      const d = { ...e, fled: false }; let quit = false;
      open(S, e.a, e.b); ask([['skip', '略過', '直接看結果']]).then(() => { quit = true; });
      const nap = async ms => { const t = performance.now(); while (performance.now() - t < ms && !quit && !skipped()) await sleep(30); };
      await nap(600 / speed());
      for (let i = 0; i < e.rounds.length && !quit && !skipped(); i++) await show(S, d, e.rounds[i], i + 1, 800 / speed());
      if (!skipped()) { result(S, d); await nap(quit ? 0 : 1000 / speed()); if (quit) await sleep(500); }
      close();
    },
  };
})();
