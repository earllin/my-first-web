// 霧海燈誓：畫面、操作與流程。
{
  const $ = id => document.getElementById(id), D = DATA, K = CORE, A = ART, T = 64;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';');
  let C = null, G = null, mode = 'title', view = null, busy = false, auto = false, threat = null, epoch = 0;
  let cam = { x: 0, y: 0, z: 1 }, cur = { x: 0, y: 0 }, V = {}, ghosts = [], pops = [], parts = [], base = null, fogc = null;
  let opt = { duel: true, fast: false };
  try { Object.assign(opt, JSON.parse(localStorage.getItem('mistlamp-opt') || '{}')); } catch (e) { }
  const saveOpt = () => { try { localStorage.setItem('mistlamp-opt', JSON.stringify(opt)); } catch (e) { } };
  const sleep = ms => new Promise(r => setTimeout(r, opt.fast ? ms * .45 : ms));
  // 換場時讓仍在等待的舊流程停下
  const live = e => { if (e !== epoch) throw 'stale'; };

  // ---- 存檔 ----
  const KEY = 'mistlamp-save'; let memory = null;
  const save = () => { memory = JSON.stringify({ C, G: G && !G.over ? G : null }); try { localStorage.setItem(KEY, memory); } catch (e) { } };
  const load = () => { try { memory = localStorage.getItem(KEY) || memory; } catch (e) { } try { const s = JSON.parse(memory); return s && s.C ? s : null; } catch (e) { return null; } };

  // ---- 對話框 ----
  function modal(html, acts) {
    return new Promise(res => {
      $('dialog').innerHTML = html + '<div class="acts"></div>'; const w = $('dialog').lastChild;
      acts.forEach(([t, v, hot], i) => { const b = document.createElement('button'); b.textContent = t; if (hot) b.className = 'hot'; b.onclick = () => { SOUND.fx('tap'); $('modal').hidden = true; res(v); }; w.append(b); if (i === 0) setTimeout(() => b.focus({ preventScroll: true }), 0); });
      $('modal').hidden = false; $('dialog').scrollTop = 0;
      $('dialog').querySelectorAll('canvas[data-look]').forEach(face);
    });
  }
  const face = c => { c.width = 264; c.height = 308; A.portrait(c, c.dataset.look, { promo: +c.dataset.promo }); };
  const faceTag = u => `<canvas data-look="${u.look}" data-promo="${u.promo || 0}" aria-hidden="true"></canvas>`;
  const NAMES = {}; Object.keys(D.HERO).forEach(k => NAMES[k] = D.HERO[k].name); D.CH.forEach(c => c.foes.forEach(f => { if (f[5] && f[5].look) NAMES[f[5].look] = f[5].name; }));
  function talk(lines) {
    return new Promise(res => {
      let i = -1, tm, full = ''; const box = $('talk'); box.hidden = false;
      const end = () => { clearInterval(tm); box.hidden = true; box.onclick = $('skip').onclick = null; keyTalk = null; res(); };
      const next = () => {
        if ($('line').textContent.length < full.length && i >= 0) { clearInterval(tm); $('line').textContent = full; return; }
        if (++i >= lines.length) return end();
        SOUND.fx('tap'); const [w, s] = lines[i]; full = s; $('who').textContent = w ? NAMES[w] : ''; $('face').hidden = !w; if (w) A.portrait($('face'), w, { bare: 1 });
        clearInterval(tm); if (calm) { $('line').textContent = s; return; } let n = 0; $('line').textContent = ''; tm = setInterval(() => { $('line').textContent = s.slice(0, ++n); if (n >= s.length) clearInterval(tm); }, 26);
      };
      box.onclick = next; $('skip').onclick = e => { e.stopPropagation(); end(); }; keyTalk = next; $('line').textContent = ''; next();
    });
  }
  let keyTalk = null;
  function screen(m) { mode = m; epoch++; busy = false; auto = false; $('title').hidden = m !== 'title'; $('camp').hidden = m !== 'camp'; $('battle').hidden = m !== 'battle'; $('duel').hidden = true; $('banner').hidden = true; $('talk').hidden = true; $('modal').hidden = true; keyTalk = null; duel = null; }

  // ---- 標題 ----
  function title() {
    screen('title'); SOUND.music('title'); const s = load(), n = $('titlenav'); n.innerHTML = '';
    const add = (t, f, hot) => { const b = document.createElement('button'); b.textContent = t; if (hot) b.className = 'hot'; b.onclick = () => { SOUND.init(); SOUND.fx('ok'); f(); }; n.append(b); };
    if (s) add(s.C.done ? '回顧結局' : `繼續：第 ${s.C.ch + 1} 章`, () => resume(s), 1);
    add('新的旅程', newGame, !s); add('遊戲說明', help); const b = document.createElement('button'); b.textContent = '聲音：' + (SOUND.on ? '開' : '關'); b.onclick = () => { b.textContent = '聲音：' + (SOUND.toggle() ? '開' : '關'); }; n.append(b);
  }
  async function newGame() {
    const old = load(), d = await modal(`<h2>選擇難度</h2><p>同伴倒下只會退場，下一章就會回來；洛汐倒下則戰敗，可重新挑戰本章。</p>${old && !old.C.done ? '<p><b>開始新的旅程會覆蓋目前的進度。</b></p>' : ''}`, [['標準', 2, 1], ['輕鬆', 1], ['艱難', 3], ['返回', 0]]);
    if (!d) return; C = K.newGame(d); G = null; save(); camp();
  }
  function resume(s) { C = s.C; G = s.G; if (C.done) return ending(); if (G) enter(true); else camp(); }
  const help = () => modal(`<h2>遊戲說明</h2><ul>
    <li><b>行動：</b>點選同伴，再點藍色格子移動，接著選擇攻擊、技能或其他指令。移動後可以取消重來。</li>
    <li><b>相剋：</b>劍勝斧，斧勝槍，槍勝劍。佔優勢時命中加 12、傷害加 2。弓對飛行單位傷害提高五成。</li>
    <li><b>追擊：</b>速度比對手高 4 以上，會多攻擊一次。</li>
    <li><b>燈台：</b>站在熄滅的燈台旁可以點燈。燈光三格內，同伴命中與迴避各加 12，每回合回復少量體力。靜潮僧會把燈熄掉。</li>
    <li><b>地形：</b>森林、丘陵、廢墟與堡壘能提高防禦和迴避；堡壘每回合回復體力。民家與寶箱裡有補給。</li>
    <li><b>轉職：</b>五級以上的同伴，可在營地用潮晶轉職，能力提升並學會第二個技能。</li>
    <li><b>鍵盤：</b>方向鍵移動游標，Enter 確認，Esc 取消，Tab 下一位，E 結束回合。</li>
    <li>點選敵人可查看能力與攻擊範圍；地圖較大時可以拖曳。進度會自動儲存在這個瀏覽器。</li></ul>`, [['知道了', 1, 1]]);

  // ---- 營地 ----
  let pick = 'luoxi';
  function camp() {
    screen('camp'); SOUND.music('camp'); G = null; save();
    const c = D.CH[C.ch], u = C.roster.find(r => r.hero === pick) || C.roster[0], fc = K.forgeCost(u), sk = D.HERO[u.hero].sk;
    const joins = (c.join || []).filter(k => !C.roster.some(r => r.hero === k)).map(k => D.HERO[k].name);
    $('camp').innerHTML = `<header><h1>第 ${C.ch + 1} 章　${c.name}<small>目標：${c.goal}${joins.length ? '。' + joins.join('、') + '將在本章加入' : ''}</small></h1><span id="purse">${C.gold} 金　潮晶 ${C.bag.crystal}</span><button id="c-title">回標題</button><button id="c-go" class="hot">出發</button></header>
    <section><div><h2>同伴</h2><div id="roster">${C.roster.map(r => `<button data-u="${r.hero}" aria-pressed="${r === u}">${faceTag(r)}${r.name}<small>${K.className(r)}　Lv ${r.lv}</small></button>`).join('')}</div></div>
    <div id="detail"><div class="top">${faceTag(u)}<div><h2>${u.name}</h2>${K.className(u)}　Lv ${u.lv}　經驗 ${u.exp}<p>${D.HERO[u.hero].bio}</p></div></div>
      <div class="grow">${D.STATS.map(k => `<span>${D.STAT_NAME[k]}<b>${K.st(u, k)}</b></span>`).join('')}</div>
      <div class="row"><div><b>${D.HERO[u.hero].w}${u.wlv ? ' +' + u.wlv : ''}</b><br><small>${D.WT[D.CLS[u.cls].wt]}，威力 ${K.might(u)}，射程 ${range(D.CLS[u.cls].rng)}，移動 ${K.mov(u)}</small></div><button id="c-forge" ${u.wlv >= 5 || C.gold < fc ? 'disabled' : ''}>${u.wlv >= 5 ? '已鍛至極限' : `鍛造 ${fc} 金`}</button></div>
      ${sk.map((k, i) => `<div class="row"><div><b>${D.SKILL[k].name}</b><br><small>${D.SKILL[k].desc}${D.SKILL[k].cd ? `冷卻 ${D.SKILL[k].cd} 回合。` : ''}</small></div>${i && !u.promo ? '<small>轉職後習得</small>' : ''}</div>`).join('')}
      <div class="row"><div><b>${u.promo ? '已轉職' : '轉職為' + D.CLS[u.cls].up}</b><br><small>${u.promo ? '全能力已提升' : '需要 5 級與 1 枚潮晶；全能力提升、移動加 1'}</small></div>${u.promo ? '' : `<button id="c-promo" class="hot" ${K.canPromote(C, u) ? '' : 'disabled'}>轉職</button>`}</div></div>
    <div id="store"><h2>補給</h2><div id="storelist">${Object.keys(D.ITEM).map(k => `<div class="shop"><div><b>${D.ITEM[k].name}</b>　持有 ${C.bag[k]}<br><small>${D.ITEM[k].desc}</small></div><button data-buy="${k}" ${C.gold < D.ITEM[k].cost ? 'disabled' : ''}>${D.ITEM[k].cost} 金</button></div>`).join('')}</div></div></section>`;
    const el = $('camp'), y = camp.y || 0; el.querySelectorAll('canvas').forEach(face); el.scrollTop = y; camp.y = 0;
    const re = f => () => { camp.y = el.scrollTop; f(); camp(); };
    el.querySelectorAll('[data-u]').forEach(b => b.onclick = re(() => { pick = b.dataset.u; SOUND.fx('tap'); }));
    el.querySelectorAll('[data-buy]').forEach(b => b.onclick = re(() => { C.gold -= D.ITEM[b.dataset.buy].cost; C.bag[b.dataset.buy]++; SOUND.fx('coin'); }));
    $('c-forge').onclick = re(() => { C.gold -= fc; u.wlv++; SOUND.fx('hit'); });
    if ($('c-promo')) $('c-promo').onclick = async () => { const old = D.STATS.map(k => K.st(u, k)), was = K.className(u); K.promote(C, u); SOUND.fx('level'); save(); await levelBox(u, `${was} → ${K.className(u)}`, old, D.STATS.map(k => K.st(u, k)), `習得技能「${D.SKILL[sk[1]].name}」，移動力加 1。`); re(() => { })(); };
    $('c-title').onclick = title; $('c-go').onclick = () => { SOUND.fx('ok'); G = K.startBattle(C); enter(false); };
  }
  const range = r => r[0] === r[1] ? r[0] : r[0] + '–' + r[1];
  const levelBox = (u, t, a, b, note = '') => modal(`<div class="lv">${faceTag(u)}<div><h2>${u.name}</h2><b>${t}</b><table>${D.STATS.map((k, i) => `<tr><td>${D.STAT_NAME[k]}<td>${a[i]}<td class="up">${b[i] > a[i] ? '→ ' + b[i] : ''}`).join('')}</table></div></div>${note ? `<p>${note}</p>` : ''}`, [['繼續', 1, 1]]);

  // ---- 進入戰場 ----
  async function enter(resumed) {
    screen('battle'); const e = epoch, c = D.CH[G.ch]; V = {}; ghosts = []; pops = []; parts = []; threat = null; view = null; paint(); $('chapter').textContent = `第 ${G.ch + 1} 章　${c.name}`; $('goal').textContent = '目標：' + c.goal;
    fit(); const lead = G.units.find(u => u.lead); cur = { x: lead.x, y: lead.y }; center(lead.x, lead.y, true); hud(); SOUND.music('player');
    try {
      if (!resumed) { busy = true; hud(); await talk(c.intro); live(e); save(); await banner('我方回合'); live(e); busy = false; hud(); if (G.ch === 0) hint('點選一位同伴開始行動'); }
      else if (G.side === 'e') await enemyPhase(e); else { hud(); checkDone(); }
    } catch (x) { if (x !== 'stale') throw x; }
  }
  function paint() {
    base = document.createElement('canvas'); base.width = G.W * T; base.height = G.H * T; A.terrain(base.getContext('2d'), G, D.CH[G.ch].theme);
    fogc = document.createElement('canvas'); fogc.width = base.width; fogc.height = base.height; A.fog(fogc.getContext('2d'), G, D.CH[G.ch].theme, K.lamps(G, 'l'), K.LIGHT);
  }
  const map = $('map'), ctx = map.getContext('2d'); let mw = 0, mh = 0, dpr = 1;
  function fit() {
    if (!G) return; const r = $('stage').getBoundingClientRect(); mw = r.width; mh = r.height; dpr = Math.min(2, devicePixelRatio || 1); if (!mw) return; map.width = mw * dpr; map.height = mh * dpr;
    cam.z = Math.min(1.5, Math.max(Math.min(mw / (G.W * T), mh / (G.H * T)), 46 / T)); clampCam(cam);
  }
  function clampCam(o) { const w = G.W * T * cam.z, h = G.H * T * cam.z; o.x = w <= mw ? (w - mw) / 2 : Math.max(0, Math.min(w - mw, o.x)); o.y = h <= mh ? (h - mh) / 2 : Math.max(0, Math.min(h - mh, o.y)); }
  let camTo = null;
  function center(x, y, now) { const o = { x: (x + .5) * T * cam.z - mw / 2, y: (y + .5) * T * cam.z - mh / 2 }; clampCam(o); if (now) { Object.assign(cam, o); camTo = null; } else camTo = o; }
  const inView = (x, y) => { const X = (x + .5) * T * cam.z - cam.x, Y = (y + .5) * T * cam.z - cam.y; const m = T * cam.z * .4; return X > m && Y > m && X < mw - m && Y < mh - m; };
  const look = (x, y) => { if (!inView(x, y)) center(x, y); };

  // ---- 主迴圈 ----
  const pos = u => V[u.id] || (V[u.id] = { x: u.x, y: u.y, f: u.side === 'p' ? 1 : -1, ph: Math.random() * 6, a: 1 });
  let sw = 0, sh = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const t = calm ? 1 : ms / 1000;
    if (mode === 'title') { const c = $('sky'), r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d); if (!w) return; if (w !== sw || h !== sh) { c.width = sw = w; c.height = sh = h; } const x = c.getContext('2d'); x.save(); x.scale(d, d); A.title(x, r.width, r.height, t); x.restore(); return; }
    if (mode !== 'battle' || !G || !base) return; if (duel) { drawDuel(t); return; }
    if (camTo) { cam.x += (camTo.x - cam.x) * .18; cam.y += (camTo.y - cam.y) * .18; if (Math.abs(camTo.x - cam.x) + Math.abs(camTo.y - cam.y) < 1) camTo = null; }
    const c = ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, mw, mh); c.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, -cam.x * dpr, -cam.y * dpr);
    c.drawImage(base, 0, 0);
    const cell = (x, y, f, s) => { c.fillStyle = f; c.beginPath(); c.roundRect(x * T + 2, y * T + 2, T - 4, T - 4, 7); c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = 2; c.stroke(); } };
    if (threat) threat.forEach(k => cell(k % G.W, Math.floor(k / G.W), '#d2483a3d', '#d2483a66'));
    if (view) {
      if (view.atk) view.atk.forEach(k => cell(k % G.W, Math.floor(k / G.W), '#d2483a66', '#fff3'));
      if (view.R) view.R.forEach(n => { if (n.stop) cell(n.x, n.y, view.foe ? '#a466c888' : '#4aa8d899', '#ffffff66'); });
      if (view.cells) view.cells.forEach(p => cell(p.x, p.y, view.heal ? '#5cc48a99' : '#e0543f99', '#fff9'));
      if (view.aim && view.s) for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (Math.abs(x - view.aim.x) + Math.abs(y - view.aim.y) <= view.s.area) cell(x, y, view.heal ? '#7dedab88' : '#ffcf5a99', '#fff');
      if (view.path && view.path.length > 1) { c.strokeStyle = '#fff6e0'; c.lineWidth = 7; c.lineJoin = c.lineCap = 'round'; c.setLineDash([2, 14]); c.beginPath(); view.path.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0] * T + 32, p[1] * T + 32)); c.stroke(); c.setLineDash([]); }
    }
    c.drawImage(fogc, 0, 0);
    K.lamps(G, 'l').forEach(l => { const s = 26 + Math.sin(t * 7 + l.x) * 3, g = c.createRadialGradient(l.x * T + 32, l.y * T + 13, 1, l.x * T + 32, l.y * T + 13, s); g.addColorStop(0, '#fff6cfcc'); g.addColorStop(1, '#ffc46a00'); c.fillStyle = g; c.fillRect(l.x * T, l.y * T - 20, 64, 64); });
    G.units.concat(ghosts).sort((a, b) => pos(a).y - pos(b).y).forEach(u => drawUnit(c, u, t));
    // 游標
    const s = 3 + Math.sin(t * 4) * 1.5, X = cur.x * T, Y = cur.y * T; c.strokeStyle = '#17323a'; for (const [w, col] of [[6, '#17323a'], [3, '#ffe08a']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const px = X + (a ? 64 - s : s), py = Y + (b ? 64 - s : s), q = a ? -14 : 14, r = b ? -14 : 14; c.moveTo(px + q, py); c.lineTo(px, py); c.lineTo(px, py + r); } c.stroke(); }
    parts = parts.filter(p => { p.l -= .02; p.x += p.vx; p.y += p.vy; p.vy += .05; c.globalAlpha = Math.max(0, p.l); A.E(c, p.x, p.y, p.r, p.r, p.c); c.globalAlpha = 1; return p.l > 0; });
    pops = pops.filter(p => { p.l -= opt.fast ? .035 : .018; const y = p.y * T + 6 - (1 - p.l) * 34; c.globalAlpha = Math.min(1, p.l * 2.5); text(c, p.s, p.x * T + 32, y, p.z || 25, p.c); c.globalAlpha = 1; return p.l > 0; });
  }
  function text(c, s, x, y, z, col, al = 'center') { c.font = `700 ${z}px "LXGW WenKai TC","Noto Serif TC",serif`; c.textAlign = al; c.lineJoin = 'round'; c.lineWidth = z / 4.5; c.strokeStyle = '#17282e'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  function drawUnit(c, u, t) {
    const v = pos(u), x = v.x * T + 32, y = v.y * T + 57; c.globalAlpha = v.a; const gone = u.acted && u.side === 'p' && G.side === 'p';
    c.beginPath(); c.ellipse(x, y - 1, 24, 9, 0, 0, 7); c.fillStyle = u.recruit ? '#c89be0aa' : u.side === 'p' ? '#58b8e6aa' : '#e2503faa'; c.fill();
    A.sprite(c, u.look, { x, y, s: u.boss ? 1.06 : .98, f: v.f, t: gone ? 0 : t, ph: v.ph, atk: v.k || 0, promo: u.promo });
    if (gone) { c.globalAlpha = .42; c.beginPath(); c.ellipse(x, y - 26, 21, 33, 0, 0, 7); c.fillStyle = '#17323a'; c.fill(); }
    c.globalAlpha = v.a; const r = Math.max(0, (v.hp != null ? v.hp : u.hp) / K.st(u, 'hp')); c.fillStyle = '#17282e'; c.fillRect(x - 23, y + 1, 46, 7); c.fillStyle = r < .35 ? '#ff6a55' : u.side === 'p' ? '#6fdc93' : '#f2b14f'; c.fillRect(x - 21.5, y + 2.5, 43 * r, 4);
    if (u.boss) A.F(c, `M${x - 11} ${y - 63}l3 -11 5 6 4 -9 4 9 5 -6 3 11z`, '#f2c65a', '#17282e', 2); if (u.recruit) text(c, '…', x, y - 60, 24, '#fff'); if (u.buff) A.F(c, `M${x + 14} ${y - 16}q7 -1 9 -4q2 3 9 4q0 13 -9 17q-9 -4 -9 -17z`, '#7fd0e0', '#17282e', 1.8);
    c.globalAlpha = 1;
  }

  // ---- 狀態列 ----
  const hint = s => { $('hint').textContent = s || ''; };
  function hud() {
    if (!G) return; const ok = !busy && G.side === 'p' && !G.over; $('turnbox').innerHTML = `第 ${G.turn} 回合　${G.gold} 金`;
    $('b-end').disabled = $('b-next').disabled = $('b-threat').disabled = !ok; $('b-auto').disabled = !auto && !ok; $('b-auto').textContent = auto ? '停止' : '委任'; $('b-auto').setAttribute('aria-pressed', auto); $('b-threat').setAttribute('aria-pressed', !!threat); $('b-menu').disabled = busy && !auto; info();
  }
  let lastInfo = '';
  function info(u) {
    if (!u) u = view && view.u && G.units.includes(view.u) ? view.u : K.at(G, cur.x, cur.y); const t = K.ter(G, cur.x, cur.y), el = $('info'); let h;
    const tt = `${t.name}${t.wall || t.sea && 1 ? '，無法通行' + (t.sea ? '（飛行除外）' : '') : `　防禦 +${t.def}　迴避 +${t.avo}${t.heal ? '　每回合回復' : ''}`}${K.lit(G, cur.x, cur.y) ? '　燈光範圍' : ''}`;
    if (!u) h = `<div><div class="t">${tt.split(/　|，/)[0]}</div><small>${tt.replace(/^[^　，]*[　，]?/, '') || '沒有效果'}</small></div>`;
    else { const m = K.st(u, 'hp'), b = u.buff || {}; h = `${faceTag(u)}<div style="flex:1"><div class="t">${esc(u.name)} <small>${K.className(u)}　Lv ${u.lv}</small></div><div class="bar"><i class="${u.hp / m < .35 ? 'low' : ''}" style="width:${100 * u.hp / m}%"></i></div><div class="st"><span>體力 <b>${u.hp}/${m}</b></span>${D.STATS.slice(1).map(k => `<span>${D.STAT_NAME[k]} <b>${K.st(u, k) + (b[k] || 0)}</b></span>`).join('')}<span>${D.WT[D.CLS[u.cls].wt]} <b>射程 ${range(D.CLS[u.cls].rng)}</b></span></div>${u.side === 'p' ? `<div class="bar xp" title="經驗"><i style="width:${u.exp}%"></i></div>` : ''}<small>${tt}</small></div>`; }
    if (h === lastInfo) return; lastInfo = h; el.innerHTML = h; el.querySelectorAll('canvas').forEach(face);
  }
  async function banner(s, en) { const b = $('banner'); b.className = en ? 'e' : ''; b.innerHTML = `<div>${s}</div>`; b.hidden = false; SOUND.fx('turn'); await sleep(900); b.hidden = true; }
  const by = id => G.units.find(u => u.id === id) || ghosts.find(u => u.id === id);
  const pop = (u, s, c, z) => pops.push({ x: pos(u).x, y: pos(u).y, s, c, z, l: 1 });
  function burst(x, y, col, n = 14) { if (calm) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, s = 1 + Math.random() * 2.6; parts.push({ x: x * T + 32, y: y * T + 28, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, r: 2 + Math.random() * 3, c: col, l: .9 }); } }

  // ---- 動畫 ----
  async function walk(u, path, e) {
    const v = pos(u); for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1], [bx, by] = path[i]; if (bx !== ax) v.f = bx > ax ? 1 : -1; const n = opt.fast || calm ? 3 : 7; if (i % 2) SOUND.fx('step');
      for (let k = 1; k <= n; k++) { v.x = ax + (bx - ax) * k / n; v.y = ay + (by - ay) * k / n; await new Promise(r => setTimeout(r, 16)); live(e); }
    } if (path.length) { v.x = path[path.length - 1][0]; v.y = path[path.length - 1][1]; }
  }
  // 引擎先算完結果，再依事件重播；snap 記住行動前的樣子
  async function act(u, run, e) {
    const snap = {}; G.units.forEach(o => { snap[o.id] = o; pos(o).hp = o.hp; }); const before = JSON.parse(JSON.stringify(G.units));
    const ev = run(); G.units.forEach(o => snap[o.id] = o); ghosts = Object.values(snap).filter(o => !G.units.includes(o));
    await play(ev, snap, before, e); ghosts = []; G.units.forEach(o => { pos(o).hp = null; }); save(); hud(); return ev;
  }
  async function play(ev, snap, before, e) {
    const wasLook = {}; before.forEach(o => wasLook[o.id] = o); let inDuel = false, over = null;
    const faceTo = (a, x) => { if (x !== a.x) pos(a).f = x > a.x ? 1 : -1; };
    for (const q of ev) {
      const u = snap[q.u], v = u && pos(u);
      if (q.t === 'duel') { const a = snap[q.a], d = snap[q.d]; faceTo(a, d.x); faceTo(d, a.x); look(d.x, d.y); await sleep(260); live(e); if (opt.duel && !auto) { inDuel = true; await openDuel(wasLook[q.a], wasLook[q.d]); live(e); } }
      else if (q.t === 'duelEnd') { if (inDuel) { await sleep(420); live(e); duel = null; $('duel').hidden = true; inDuel = false; } }
      else if (q.t === 'strike') {
        const a = snap[q.a], d = snap[q.d]; if (inDuel) { await duelStrike(q, e); pos(d).hp = q.hp; continue; }
        const single = !ev.some(x => x.t === 'skill'); if (single) { SOUND.fx('swing'); for (const k of [.4, .8, 1]) { pos(a).k = k; await sleep(45); live(e); } }
        SOUND.fx(q.crit ? 'crit' : q.hit ? 'hit' : 'miss'); pos(d).hp = q.hp; pop(d, q.hit ? (q.crit ? '暴擊 ' : '') + q.dmg : '閃避', q.crit ? '#ffd24a' : q.hit ? '#fff' : '#bfe6e2', q.crit ? 30 : 25); if (q.hit) burst(d.x, d.y, '#ffd98a', q.crit ? 22 : 10); await sleep(single ? 330 : 200); live(e); pos(a).k = 0;
      }
      else if (q.t === 'skill') { const s = D.SKILL[q.k]; look(q.x, q.y); faceTo(u, q.x); pop(u, s.name, '#ffe08a', 24); SOUND.fx(s.heal ? 'heal' : 'magic'); view = { s, aim: { x: q.x, y: q.y }, heal: s.heal || s.self }; for (const k of [.3, .5, .3, 1]) { v.k = k; await sleep(120); live(e); } view = null; v.k = 0; if (!s.heal && !s.self) burst(q.x, q.y, '#ff9a45', 26); }
      else if (q.t === 'heal') { v.hp = q.hp; pop(u, '+' + q.n, '#8df0b0'); SOUND.fx('heal'); await sleep(260); }
      else if (q.t === 'use') { pop(u, D.ITEM[q.k].name, '#ffe08a', 22); SOUND.fx('ok'); await sleep(450); }
      else if (q.t === 'exp') { pop(u, `經驗 +${q.n}`, '#bfe0ff', 20); await sleep(auto ? 120 : 420); }
      else if (q.t === 'level') { SOUND.fx('level'); if (auto) { pop(u, '升級！', '#ffe08a'); await sleep(350); } else await levelBox(u, `升到 ${q.lv} 級`, q.old, q.now); }
      else if (q.t === 'die') { SOUND.fx('die'); burst(q.x, q.y, q.side === 'p' ? '#8fd3e8' : '#a9b9c9', 24); for (let k = 1; k >= 0; k -= .12) { v.a = k; await sleep(28); live(e); } if (q.side === 'p' && !u.lead) { hint(`${q.name}負傷撤退，下一章會歸隊`); await sleep(900); hint(''); } }
      else if (q.t === 'gold') pops.push({ x: ev.find(x => x.t === 'die')?.x || 0, y: ev.find(x => x.t === 'die')?.y || 0, s: `+${q.n} 金`, c: '#ffd24a', z: 20, l: 1 });
      else if (q.t === 'item') { hint(`取得 ${D.ITEM[q.k].name}`); SOUND.fx('coin'); await sleep(900); hint(''); }
      else if (q.t === 'phase') { await talk(D.CH[G.ch].phase); live(e); v.hp = null; SOUND.music('boss'); burst(u.x, u.y, '#4a7d89', 60); SOUND.fx('crit'); await sleep(500); }
      else if (q.t === 'lamp') { look(q.x, q.y); paint(); SOUND.fx(q.on ? 'lamp' : 'snuff'); burst(q.x, q.y, q.on ? '#ffd98a' : '#5c6a76', 34); const n = K.lamps(G, 'L').length; if (D.CH[G.ch].obj === 'lamps') hint(n ? `還有 ${n} 座燈台熄著` : '所有燈台都亮了'); await sleep(700); hint(''); }
      else if (q.t === 'loot') { paint(); SOUND.fx('coin'); if (!auto) await modal(`<h2>取得 ${D.ITEM[q.k].name}</h2><p>${q.text}</p><small>${D.ITEM[q.k].desc}</small>`, [['收下', 1, 1]]); else { pop(u, D.ITEM[q.k].name, '#ffe08a', 22); await sleep(400); } }
      else if (q.t === 'recruit') { await talk(D.RECRUIT); live(e); SOUND.fx('level'); hint('墨笙加入了隊伍'); await sleep(1100); hint(''); }
      else if (q.t === 'spawn') { look(u.x, u.y); burst(u.x, u.y, '#a9b9c9', 22); pop(u, '增援', '#ff9a8a'); await sleep(420); }
      else if (q.t === 'over') over = q.r;
      live(e); if (q.t === 'heal' || q.t === 'exp') hud();
    }
    if (over) { save.last = over; await sleep(350); live(e); finish(over); throw 'stale'; }
  }

  // ---- 戰鬥演出 ----
  let duel = null;
  async function openDuel(a, d) {
    const L = a.side === 'p' ? a : d, R = L === a ? d : a; duel = { L, R, l: { k: 0, x: 0, h: 0, hp: L.hp }, r: { k: 0, x: 0, h: 0, hp: R.hp }, pops: [], shake: 0, fl: 0 }; const c = $('arena');
    $('duel').hidden = false; const w = c.getBoundingClientRect().width || 800; c.width = Math.round(w * dpr); c.height = Math.round(w * dpr / 2); duel.bg = document.createElement('canvas'); duel.bg.width = c.width; duel.bg.height = c.height;
    const k = u => D.CLS[u.cls].fly && G.map[u.y][u.x] === 'w' ? 'w' : G.map[u.y][u.x]; A.arena(duel.bg.getContext('2d'), c.width, c.height, D.CH[G.ch].theme, k(L), k(R)); duelBars(); $('duel').onclick = () => { if (duel) duel.quick = 1; }; await dz(480);
  }
  const dz = ms => sleep(duel && duel.quick ? 30 : ms);
  function duelBars() { const f = (u, s) => { const m = K.st(u, 'hp'); return `<div><b>${esc(u.name)}</b> <small style="color:#cfe3dc">Lv ${u.lv}　${s.hp}/${m}</small><div class="bar"><i class="${s.hp / m < .35 ? 'low' : ''}" style="width:${100 * s.hp / m}%"></i></div></div>`; }; $('duelbar').innerHTML = f(duel.L, duel.l) + f(duel.R, duel.r); }
  async function duelStrike(q, e) {
    const left = q.a === duel.L.id, s = left ? duel.l : duel.r, o = left ? duel.r : duel.l, U = left ? duel.L : duel.R, far = D.CLS[U.cls].wt === 'bow' || D.CLS[U.cls].wt === 'magic' || K.dist(duel.L, duel.R) > 1, n = duel.quick ? 1 : 8;
    for (let i = 1; i <= n; i++) { s.k = .5 * i / n; s.x = far ? 0 : .5 * i / n; await dz(16); live(e); } SOUND.fx(D.CLS[U.cls].mag ? 'magic' : 'swing');
    if (far) duel.shot = { from: left ? 0 : 1, p: 0, mag: D.CLS[U.cls].mag }; for (let i = 1; i <= n; i++) { s.k = .5 + .5 * i / n; if (far) duel.shot.p = i / n; else s.x = .5 + .5 * i / n; await dz(18); live(e); } duel.shot = null;
    SOUND.fx(q.crit ? 'crit' : q.hit ? 'hit' : 'miss'); duel.pops.push({ side: left ? 1 : 0, s: q.hit ? String(q.dmg) : '閃避', c: q.crit ? '#ffd24a' : '#fff', z: q.crit ? 1.5 : 1, l: 1, t: q.crit ? '暴擊' : '' }); if (q.hit) { o.hp = q.hp; o.h = 1; duel.shake = q.crit ? 1 : .5; duel.fl = q.crit ? 1 : .4; duelBars(); } else o.dodge = 1;
    await dz(300); live(e); for (let i = n; i >= 0; i--) { s.k = i / n; if (!far) s.x = i / n; await dz(14); live(e); } if (q.hp <= 0) { for (let i = 0; i <= 8; i++) { o.gone = i / 8; await dz(26); live(e); } } await dz(200);
  }
  function drawDuel(t) {
    const d = duel, c = $('arena').getContext('2d'), W = c.canvas.width, H = c.canvas.height, sh = calm ? 0 : d.shake * H * .02; d.shake *= .88; d.fl *= .85; d.l.h *= .9; d.r.h *= .9; d.l.dodge = (d.l.dodge || 0) * .9; d.r.dodge = (d.r.dodge || 0) * .9; if (!d.bg) return;
    c.save(); c.translate(Math.sin(t * 90) * sh, Math.cos(t * 70) * sh); c.drawImage(d.bg, 0, 0);
    for (const [u, s, q] of [[d.L, d.l, 1], [d.R, d.r, -1]]) { const x = W / 2 - q * W * .27 + q * s.x * W * .33 - q * (s.h * .02 + (s.dodge || 0) * .06) * W; c.globalAlpha = 1 - (s.gone || 0); const big = u.look === 'btide' ? 3.6 : 4.4; A.sprite(c, u.look, { x, y: H * .88, s: H / 420 * big * 1.05, f: q, t, atk: s.k, hurt: s.h > .3, promo: u.promo }); if (s.h > .35 && !calm) { c.globalAlpha = s.h * .3; A.E(c, x, H * .6, H * .16, H * .2, '#ffffff'); } c.globalAlpha = 1; }
    if (d.shot) { const p = d.shot.from ? 1 - d.shot.p : d.shot.p, x = W * (.27 + .46 * p), y = H * .6 - Math.sin(p * 3.14) * H * .08, r = H * .03; if (d.shot.mag) { A.E(c, x, y, r * 2.4, r * 2.4, '#ffb34766'); A.E(c, x, y, r * 1.3, r * 1.3, '#fff3c9', '#e7793f', r * .4); } else { c.save(); c.translate(x, y); c.scale(d.shot.from ? -H / 300 : H / 300, H / 300); A.F(c, 'M-26 -1.2H8V1.2H-26Z', '#8a5f3c', '#17282e', 1.4); A.F(c, 'M8 -5L20 0L8 5Z', '#eef4f2', '#17282e', 1.6); A.F(c, 'M-28 -5L-18 0L-28 5Z', '#d9503f', '#17282e', 1.4); c.restore(); } }
    if (d.fl > .05 && !calm) { c.fillStyle = `rgba(255,246,214,${d.fl * .45})`; c.fillRect(-20, -20, W + 40, H + 40); } c.restore();
    d.pops = d.pops.filter(p => { p.l -= .016; const x = W * (p.side ? .73 : .27), y = H * .3 - (1 - p.l) * H * .1; c.globalAlpha = Math.min(1, Math.max(0, p.l * 3)); text(c, p.s, x, y, H * .15 * p.z, p.c); if (p.t) text(c, p.t, x, y - H * .2, H * .08, '#ff8a6a'); c.globalAlpha = 1; return p.l > 0; });
  }

  // ---- 玩家操作 ----
  const inside = (x, y) => x >= 0 && y >= 0 && x < G.W && y < G.H, key = (x, y) => y * G.W + x;
  function ring(u, R) { const s = new Set(), r = D.CLS[u.cls].rng; R.forEach(n => { if (!n.stop) return; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (K.inRange(r, Math.abs(x) + Math.abs(y)) && inside(n.x + x, n.y + y)) { const k = key(n.x + x, n.y + y); if (!R.has(k) || !R.get(k).stop) s.add(k); } }); return s; }
  function cancel() {
    $('menu').hidden = $('forecast').hidden = true; if (!view) { return; } const v = view; SOUND.fx('no');
    if (v.back) return v.back(); if (v.from) { v.u.x = v.from.x; v.u.y = v.from.y; const p = pos(v.u); p.x = v.from.x; p.y = v.from.y; cur = { x: v.from.x, y: v.from.y }; select(v.u); return; } view = null; hint(''); hud();
  }
  function select(u) { cur = { x: u.x, y: u.y }; const R = K.reach(G, u); view = { u, R, atk: u.ai === 'hold' ? ring(u, new Map([[0, { x: u.x, y: u.y, stop: 1 }]])) : ring(u, R), foe: u.side !== 'p' }; if (u.ai === 'hold') view.R = null; look(u.x, u.y); hint(u.side === 'p' ? '選擇移動位置；點自己可原地行動' : u.recruit ? '神情猶豫的刺客，或許能勸說' : ''); SOUND.fx('tap'); hud(); }
  async function tap(x, y) {
    if (!inside(x, y) || busy || G.side !== 'p' || G.over) return; cur = { x, y }; const u = K.at(G, x, y), v = view;
    if (v && v.cells) { if (v.cells.some(p => p.x === x && p.y === y)) { if (v.aim && v.aim.x === x && v.aim.y === y && !$('forecast').hidden) return v.go(); return v.set({ x, y }); } return cancel(); }
    if (v && v.menu) return cancel();
    if (v && v.R && !v.foe) {
      const n = v.R.get(key(x, y)); if (n && n.stop) return moveTo(v.u, x, y); if (u && u.side !== 'p' && v.atk.has(key(x, y))) { const best = [...v.R.values()].filter(n => n.stop && K.inRange(D.CLS[v.u.cls].rng, Math.abs(n.x - x) + Math.abs(n.y - y))).sort((a, b) => (K.ter(G, b.x, b.y).def * 2 + (K.lit(G, b.x, b.y) ? 2 : 0) - b.d * .2) - (K.ter(G, a.x, a.y).def * 2 + (K.lit(G, a.x, a.y) ? 2 : 0) - a.d * .2))[0]; if (best) { await moveTo(v.u, best.x, best.y); if (view && view.menu && !u.recruit) { $('menu').hidden = true; target('attack', K.options(G, v.u)); view.set({ x, y }); } return; } }
      if (u && u !== v.u && !(u.side === 'p' && u.acted)) return select(u); view = null; hint(''); return hud();
    }
    if (u && !(u.side === 'p' && u.acted)) return select(u); view = null; hint(''); SOUND.fx('tap'); hud();
  }
  async function moveTo(u, x, y) {
    const e = epoch, from = { x: u.x, y: u.y }, p = K.pathTo(G, view.R, x, y); view = null; busy = true; hint(''); try { await walk(u, p, e); } catch (q) { return; } u.x = x; u.y = y; cur = { x, y }; busy = false; command(u, from); hud();
  }
  function command(u, from) {
    const o = K.options(G, u), M = $('menu'); view = { u, menu: 1, from }; M.innerHTML = ''; const add = (t, f, sub, dis) => { const b = document.createElement('button'); b.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); } b.disabled = !!dis; b.onclick = () => { SOUND.fx('tap'); M.hidden = true; f(); }; M.append(b); };
    if (o.recruit) add('勸說', () => doAct(u, () => K.recruit(G, u, o.recruit))); const real = o.attack.filter(f => !f.recruit).length || o.attack.length; if (real) add('攻擊', () => target('attack', o));
    o.skills.forEach(s => add(s.s.name, () => s.s.self ? doAct(u, () => K.useSkill(G, u, s.i, u.x, u.y)) : target(s, o), s.cd ? `冷卻 ${s.cd}` : '', s.cd || !s.cells.length));
    if (o.lamp) add('點燈', () => doAct(u, () => K.toggleLamp(G, u, o.lamp))); if (o.loot) add(o.loot, () => doAct(u, () => K.openLoot(G, u)));
    ['salve', 'tonic', 'shell'].forEach(k => { if (G.bag[k] && (k === 'shell' || u.hp < K.st(u, 'hp'))) add(D.ITEM[k].name, () => doAct(u, () => K.useItem(G, u, k)), '×' + G.bag[k]); });
    add('待機', () => doAct(u, () => K.wait(G, u))); add('取消', cancel); place(M, u); M.querySelector('button:not(:disabled)').focus({ preventScroll: true });
  }
  function place(M, u) { M.hidden = false; look(u.x, u.y); const X = (u.x + .5) * T * cam.z - (camTo || cam).x, Y = (u.y + .5) * T * cam.z - (camTo || cam).y, w = M.offsetWidth, h = M.offsetHeight, g = T * cam.z * .6; M.style.left = Math.max(6, Math.min(mw - w - 6, X + g + w < mw ? X + g : X - g - w)) + 'px'; M.style.top = Math.max(6, Math.min(mh - h - 6, Y - h / 2)) + 'px'; }
  function target(s, o) {
    const u = view.u, from = view.from, atk = s === 'attack', cells = atk ? o.attack.map(f => ({ x: f.x, y: f.y })) : s.cells, sk = atk ? null : s.s, heal = !atk && !!sk.heal;
    view = { u, from, cells, s: sk || { area: 0 }, heal, back: () => { $('forecast').hidden = true; hint(''); command(u, from); },
      set(p) { view.aim = p; cur = { x: p.x, y: p.y }; SOUND.fx('tap'); look(p.x, p.y); showForecast(u, p, sk, s); info(u); },
      go() { const p = view.aim; $('forecast').hidden = true; hint(''); doAct(u, () => atk ? K.attack(G, u, K.at(G, p.x, p.y)) : K.useSkill(G, u, s.i, p.x, p.y)); } };
    map.focus({ preventScroll: true }); if (cells.length === 1) view.set(cells[0]); else { hint(heal ? '選擇治療對象' : '選擇目標'); const best = cells.slice().sort((a, b) => score(b) - score(a))[0]; if (matchMedia('(pointer:fine)').matches) view.set(best); }
    function score(p) { return atk ? (K.at(G, p.x, p.y).recruit ? -99 : 0) + K.calc(G, u, K.at(G, p.x, p.y)).dmg : K.skillTargets(G, u, sk, p.x, p.y).reduce((n, o) => n + (heal ? K.st(o, 'hp') - o.hp : o.recruit ? -20 : K.calc(G, u, o, sk).dmg), 0); }
  }
  function showForecast(u, p, sk, s) {
    const F = $('forecast'); let h;
    if (sk && sk.heal) h = `<b>${sk.name}</b><br>${K.skillTargets(G, u, sk, p.x, p.y).map(o => `${esc(o.name)}　${o.hp} → ${Math.min(K.st(o, 'hp'), o.hp + K.healAmt(u, sk))}`).join('<br>')}`;
    else if (sk && sk.area) h = `<b>${sk.name}</b><br>${K.skillTargets(G, u, sk, p.x, p.y).map(o => { const f = K.calc(G, u, o, sk); return `${esc(o.name)}　傷害 ${f.dmg}　命中 ${f.hit}%${f.dmg >= o.hp ? '　可擊倒' : ''}`; }).join('<br>')}`;
    else { const d = K.at(G, p.x, p.y), f = K.forecast(G, u, d, sk), g = f.d, adv = f.a.tri > 0 ? '（有利）' : f.a.tri < 0 ? '（不利）' : ''; h = `<table><tr><td>${esc(u.name)}${sk ? '<br>' + sk.name : adv}<th><td>${esc(d.name)}</tr><tr><td>${u.hp}<th>體力<td>${d.hp}</tr><tr><td>${f.a.dmg}${f.a.n > 1 ? ' × 2' : ''}<th>傷害<td>${g ? g.dmg + (g.n > 1 ? ' × 2' : '') : '—'}</tr><tr><td>${f.a.hit}%<th>命中<td>${g ? g.hit + '%' : '—'}</tr><tr><td>${f.a.crit}%<th>暴擊<td>${g ? g.crit + '%' : '—'}</tr></table>`; }
    F.innerHTML = h + '<div><button>返回</button><button class="hot">確定</button></div>'; const b = F.querySelectorAll('button'); b[0].onclick = cancel; b[1].onclick = () => view.go(); F.hidden = false; const low = (p.y + .5) * T * cam.z - (camTo || cam).y < mh * .5 && F.offsetHeight < mh * .6; F.style.top = low ? 'auto' : '10px'; F.style.bottom = low ? '10px' : 'auto'; hint('');
  }
  async function doAct(u, run) {
    const e = epoch; view = null; threat = null; $('menu').hidden = $('forecast').hidden = true; busy = true; hint(''); hud();
    try { await act(u, run, e); live(e); busy = false; hud(); checkDone(); } catch (q) { if (q !== 'stale') throw q; }
  }
  const idle = () => G.units.filter(u => u.side === 'p' && !u.acted);
  function checkDone() { if (!idle().length && G.side === 'p' && !G.over) endTurn(); }
  function nextUnit() { const a = idle(); if (!a.length) return; const i = view && view.u ? a.indexOf(view.u) : -1; if (view && (view.menu || view.cells)) return; select(a[(i + 1) % a.length]); }
  async function endTurn() { const e = epoch; view = null; threat = null; hint(''); $('menu').hidden = $('forecast').hidden = true; try { await enemyPhase(e); } catch (q) { if (q !== 'stale') throw q; } }
  async function enemyPhase(e) {
    busy = true; hud(); if (G.side !== 'e') { const ev = K.beginSide(G, 'e'); save(); SOUND.music(G.units.some(u => u.cls === 'btide') ? 'boss' : 'enemy'); await banner('敵方回合', 1); live(e); await replay(ev, e); }
    for (const u of G.units.filter(u => u.side === 'e')) { if (!G.units.includes(u) || u.side !== 'e' || u.acted) continue; await robot(u, e); }
    const ev = K.beginSide(G, 'p'); save(); hud(); SOUND.music(G.units.some(u => u.cls === 'btide') || G.ch === 4 && G.turn > 3 ? 'boss' : 'player'); await banner('我方回合'); live(e); await replay(ev, e); busy = false; hud(); const l = G.units.find(u => u.lead); if (!inView(l.x, l.y)) center(l.x, l.y);
    if (auto) runAuto(e);
  }
  async function replay(ev, e) { if (!ev.length) return; const s = {}; G.units.forEach(u => s[u.id] = u); await play(ev, s, G.units, e); G.units.forEach(u => pos(u).hp = null); }
  async function robot(u, e) {
    const p = K.plan(G, u), R = K.reach(G, u), path = K.pathTo(G, R, p.x, p.y); if (path.length > 1 || p.act !== 'wait') { look(p.x, p.y); cur = { x: u.x, y: u.y }; await sleep(140); live(e); }
    await walk(u, path, e); cur = { x: p.x, y: p.y }; await act(u, () => K.exec(G, u, p), e); live(e);
  }
  async function runAuto(e) { try { auto = true; busy = true; view = null; hud(); while (auto && idle().length) await robot(idle()[0], e); live(e); if (!auto) { busy = false; hud(); if (!idle().length) await enemyPhase(e); } else await enemyPhase(e); } catch (q) { if (q !== 'stale') throw q; } }

  // ---- 勝敗 ----
  async function finish(r) {
    const e = epoch; busy = true; auto = false; $('duel').hidden = true; duel = null; hud(); const c = D.CH[G.ch];
    if (r === 'lose') { SOUND.fx('lose'); await banner('火種熄滅了', 1); const a = await modal('<h2>洛汐倒下了</h2><p>霧再次漫上岸。燈守的誓言還沒有結束，再試一次吧。</p>', [['重新挑戰', 1, 1], ['回營地整備', 2]]); if (e !== epoch) return; if (a === 1) { G = K.startBattle(C); enter(true); } else camp(); return; }
    SOUND.fx('win'); const last = G; K.finish(C, G); G = null; save(); G = last; await banner('戰鬥勝利'); if (e !== epoch) return; await talk(c.outro); if (e !== epoch) return;
    if (C.done) return ending(); await modal(`<h2>第 ${last.ch + 1} 章完成</h2><p>用了 ${last.turn} 回合。獲得 ${c.gold} 金${c.crystal ? `與 ${c.crystal} 枚潮晶` : ''}。</p>${last.fallen.length ? `<p>${last.fallen.map(u => u.name).join('、')}傷勢已痊癒，重新歸隊。</p>` : ''}`, [['前往營地', 1, 1]]); camp();
  }
  async function ending() { title(); SOUND.music('camp'); const e = epoch; const v = await modal(`<h2>無光塔亮了</h2><p>感謝你陪洛汐走完這段旅程。</p><p>同行的人：${C.roster.map(u => `${u.name}（${K.className(u)} Lv ${u.lv}）`).join('、')}</p>`, [['回標題', 1, 1]]); if (e === epoch) title(); }

  // ---- 輸入 ----
  let drag = null; const cellAt = ev => { const r = map.getBoundingClientRect(); return [Math.floor((ev.clientX - r.left + cam.x) / (T * cam.z)), Math.floor((ev.clientY - r.top + cam.y) / (T * cam.z))]; };
  map.onpointerdown = ev => { SOUND.init(); drag = { x: ev.clientX, y: ev.clientY, cx: cam.x, cy: cam.y, m: 0, cell: G ? cellAt(ev) : [-1, -1] }; try { map.setPointerCapture(ev.pointerId); } catch (q) { } };
  map.onpointermove = ev => {
    if (drag) { const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y; if (Math.hypot(dx, dy) > (ev.pointerType === 'mouse' ? 9 : 16) && (G.W * T * cam.z > mw + 1 || G.H * T * cam.z > mh + 1)) drag.m = 1; if (drag.m) { camTo = null; cam.x = drag.cx - dx; cam.y = drag.cy - dy; clampCam(cam); } return; }
    if (ev.pointerType !== 'mouse' || busy || !G) return; const [x, y] = cellAt(ev); if (!inside(x, y) || (x === cur.x && y === cur.y) || (view && (view.cells || view.menu))) return; cur = { x, y }; hover();
  };
  function hover() { if (view && view.R && !view.foe) { const n = view.R.get(key(cur.x, cur.y)); view.path = n && n.stop ? K.pathTo(G, view.R, cur.x, cur.y) : null; } const o = K.at(G, cur.x, cur.y); info(o || undefined); }
  map.onpointerup = ev => { const d = drag; drag = null; if (d && !d.m) tap(...d.cell); }; map.onpointercancel = () => drag = null; map.oncontextmenu = ev => { ev.preventDefault(); if (!busy) cancel(); };
  addEventListener('keydown', ev => {
    if (!$('modal').hidden) return; if (keyTalk) { if (['Enter', ' '].includes(ev.key) && document.activeElement !== $('skip')) { ev.preventDefault(); keyTalk(); } if (ev.key === 'Escape') $('skip').click(); return; }
    if (mode !== 'battle' || !G) return; const M = $('menu'), k = ev.key, a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (busy) { if (k === 'Escape' && auto) { auto = false; hud(); } return; }
    if (k === 'Escape' || k === 'x') { ev.preventDefault(); return cancel(); }
    if (!M.hidden) { if (a) { ev.preventDefault(); const b = [...M.querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement); b[(i + (a[1] || a[0]) + b.length) % b.length].focus(); } return; }
    if (a) { ev.preventDefault(); map.focus({ preventScroll: true }); if (view && view.cells) { const c = view.cells, i = c.findIndex(p => view.aim && p.x === view.aim.x && p.y === view.aim.y); return view.set(c[(i + (a[0] || a[1]) + c.length) % c.length]); } const x = cur.x + a[0], y = cur.y + a[1]; if (inside(x, y)) { cur = { x, y }; look(x, y); hover(); } return; }
    if (k === 'Enter' || k === ' ' || k === 'z') { if (document.activeElement.tagName === 'BUTTON') return; ev.preventDefault(); return tap(cur.x, cur.y); }
    if (k === 'Tab' && !ev.shiftKey && (document.activeElement === map || document.activeElement === document.body)) { ev.preventDefault(); nextUnit(); } if (k === 'e' || k === 'E') $('b-end').click();
  });
  $('b-next').onclick = () => { nextUnit(); map.focus({ preventScroll: true }); };
  $('b-threat').onclick = () => { if (threat) threat = null; else { threat = new Set(); G.units.filter(u => u.side === 'e').forEach(u => { const R = u.ai === 'hold' ? new Map([[0, { x: u.x, y: u.y, stop: 1 }]]) : K.reach(G, u); ring(u, R).forEach(k => threat.add(k)); if (D.CLS[u.cls].rng[0] === 1 && u.ai !== 'hold') R.forEach((n, k) => threat.add(k)); }); } SOUND.fx('tap'); hud(); };
  $('b-auto').onclick = () => { if (auto) { auto = false; hint('這個動作結束後交還指揮'); setTimeout(() => hint(''), 1200); hud(); return; } if (view && view.from) cancel(); view = null; $('menu').hidden = $('forecast').hidden = true; SOUND.fx('ok'); runAuto(epoch); };
  $('b-end').onclick = async () => { if (busy) return; if (view && (view.from || view.back)) { while (view && (view.menu || view.cells)) cancel(); } view = null; hud(); const n = idle().length, e = epoch; if (n && !await modal(`<h2>結束回合</h2><p>還有 ${n} 位同伴尚未行動。</p>`, [['結束', 1, 1], ['再想想', 0]])) return; if (e === epoch) endTurn(); };
  $('b-menu').onclick = async () => {
    const e = epoch, a = await modal(`<h2>選單</h2><p>目標：${D.CH[G.ch].goal}。洛汐倒下則戰敗。</p><p><small>進度會在每次行動後自動儲存。</small></p>`, [['繼續戰鬥', 0, 1], [`戰鬥演出：${opt.duel ? '開' : '關'}`, 'd'], [`速度：${opt.fast ? '快' : '一般'}`, 'f'], [`聲音：${SOUND.on ? '開' : '關'}`, 's'], ['遊戲說明', 'h'], ['重新挑戰本章', 'r'], ['回標題', 't']]); if (e !== epoch) return;
    if (a === 'd') { opt.duel = !opt.duel; saveOpt(); $('b-menu').onclick(); } if (a === 'f') { opt.fast = !opt.fast; saveOpt(); $('b-menu').onclick(); } if (a === 's') { SOUND.toggle(); $('b-menu').onclick(); } if (a === 'h') help();
    if (a === 'r' && await modal('<h2>重新挑戰本章</h2><p>本章目前的進度會消失。</p>', [['重新開始', 1, 1], ['取消', 0]]) && e === epoch) { G = K.startBattle(C); save(); enter(true); } if (a === 't') { while (view && (view.menu || view.cells)) cancel(); if (!busy) save(); title(); }
  };
  // 舞台尺寸一變就重算，否則畫面會被拉伸，點擊座標跟著偏移
  const stageSize = new ResizeObserver(() => {
    if (mode !== 'battle' || !G) return; const r = $('stage').getBoundingClientRect(); if (!r.width || (r.width === mw && r.height === mh)) return;
    const cx = (cam.x + mw / 2) / cam.z, cy = (cam.y + mh / 2) / cam.z; fit(); cam.x = cx * cam.z - mw / 2; cam.y = cy * cam.z - mh / 2; clampCam(cam); camTo = null;
    if (view && view.menu && !$('menu').hidden) place($('menu'), view.u);
  });
  stageSize.observe($('stage'));
  addEventListener('pointerdown', () => SOUND.init());

  // ---- 啟動 ----
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save: memory, play: mode !== 'title' }));
  const start = d => { if (d && d.save) memory = d.save; title(); const s = d && d.play && load(); if (s) resume(s); requestAnimationFrame(frame); };
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
