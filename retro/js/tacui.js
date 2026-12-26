// 戰棋畫面與操作：游標、移動、交戰特寫、軍議、單挑
'use strict';
let TB = null, TU = null;
const ELN = { fire: '火', water: '水', rock: '石' }, CELL = { move: 'rgba(63,180,190,.45)', atk: 'rgba(230,80,50,.5)', area: 'rgba(255,200,80,.55)' };

function drawTac() {
  const b = TB, U = TU; cx.save(); if (shake > 0) { cx.translate(shake % 2 ? 2 : -2, 0); shake -= .5; }
  const side = Math.ceil(OX / 16);
  for (let y = 0; y < TK.H; y++) for (let x = -side; x < TK.W + side; x++) { const c = b.g[y][Math.max(0, Math.min(TK.W - 1, x))], n = (((x * 7 + y * 13) % 7) + 7) % 7; cx.drawImage(Art.tile(c === 'v' ? 't' : c, n, c === '~' ? tick >> 5 & 1 : 0, c === '#' ? 1 : 0), x * 16, y * 16); }
  if (b.t.exit) { const [x, y] = b.t.exit; cx.drawImage(Art.banner(tick >> 4), x * 16 + 2, y * 16 - 2); } if (b.t.find && !b.found) shadow('！', b.t.find[0] * 16 + 8, b.t.find[1] * 16 - 12 + (tick >> 4 & 1), '#ffd98a', 'center');
  for (const [k, c] of U.hi) { cx.fillStyle = CELL[c]; cx.fillRect((k % 16) * 16 + 1, (k / 16 | 0) * 16 + 1, 14, 14); }
  for (const k in b.fire) cx.drawImage(Art.flame((tick >> 3) + +k), (k % 16) * 16 + 2, (k / 16 | 0) * 16);
  for (const u of [...b.u].filter(u => u.tp > 0 || u.fall > 0).sort((m, n) => m.y - n.y)) {
    const X = Math.round((u.px ?? u.x) * 16), Y = Math.round((u.py ?? u.y) * 16); if (u.fall > 0) { u.fall -= .04; cx.globalAlpha = Math.max(0, u.fall); } else if (u.done) cx.globalAlpha = .55;
    rect(X + 2, Y + 12, 12, 4, u.side ? '#a82f24' : '#1f7f86'); if (!(u.flash > 0 && (u.flash-- >> 1) % 2)) cx.drawImage(u.look.beast ? Art.fighter(u.look) : Art.walker(u.look, u.face || (u.side ? 'left' : 'right'), (tick >> 4) & 1), X, Y - 3); cx.globalAlpha = 1;
    if (u.tp > 0) { rect(X + 1, Y + 14, 14, 2, INK); rect(X + 1, Y + 14, Math.max(1, Math.round(14 * u.tp / u.max)), 2, u.tp > u.max * .5 ? '#9fd08a' : u.tp > u.max * .25 ? '#e3a13a' : '#ff6a4a'); if (u.boss) rect(X + 11, Y - 3, 4, 4, '#ffd24a'); if (u.st.daze) shadow('？', X + 8, Y - 13, '#fff', 'center'); if (u.st.def) rect(X, Y - 2, 3, 3, '#8fd0c8'); if (u.st.atk) rect(X, Y + 2, 3, 3, '#ff9a4a'); }
  }
  if (U.cur) { const [x, y] = U.cur, p = tick >> 4 & 1; cx.strokeStyle = '#fff'; cx.lineWidth = 1; cx.strokeRect(x * 16 - .5 + p, y * 16 - .5 + p, 17 - p * 2, 17 - p * 2); cx.strokeStyle = INK; cx.strokeRect(x * 16 + .5 + p, y * 16 + .5 + p, 15 - p * 2, 15 - p * 2); }
  bfx = bfx.filter(f => f.draw(f.t++) !== false);
  if (U.cut) drawCut(U.cut); cx.restore();
  rect(-OX, 176, FW, 48, INK); panel(0, 176, 164, 48); panel(165, 176, 91, 48);
  const [x, y] = U.cur || [0, 0], u = TK.at(b, x, y), t = TK.ter(b, x, y);
  if (u) { text(u.n, 7, 180, u.side ? '#ff9a82' : '#8fd8d0'); text(u.cn, 158, 180, C.edge, 'right'); text(`兵 ${u.tp}/${u.max}`, 7, 194); text(u.side ? '弱' + (G.known[u.id] ? ELN[u.weak] : '？') : u.done ? '已行動' : '待命', 158, 194, C.dim, 'right'); bar(8, 213, 148, u.tp / u.max); } else { text(b.t.goal.length > 12 ? '目標請見軍令選單' : '目標　' + b.t.goal, 7, 183, C.hot); text(`策力 ${b.sp}　點空地開軍令`, 7, 200, C.dim); }
  text(`回合 ${b.turn}/${b.t.turns}`, 172, 180, U.phase ? '#ff9a82' : C.txt); text(t.n, 172, 194); text(t.d ? '守' + Math.round(t.d * 100) : '', 249, 194, C.good, 'right'); text(b.fire[TK.key(x, y)] ? '燃燒中' : t.burn ? '可燃' : t.heal ? '每回合補給' : t.c > 1 && t.c < 9 ? '難行' : '', 172, 208, C.hot);
  if (U.msg) { panel(28, 4, 200, 22); text(U.msg, 128, 9, C.txt, 'center'); }
}
// 交戰特寫
function drawCut(c) {
  const z = 2; rect(-OX, 44, FW, 92, INK); rect(-OX, 46, FW, 88, c.fire ? '#8c3a24' : '#8b8a5c'); for (let i = 0; i < 24; i++) rect(((i * 47 + tick * (2 + i % 3)) % (FW + 40)) - OX - 40, 50 + (i * 31) % 80, 30, 1, c.fire ? '#c4623a' : '#a5a26e'); rect(-OX, 118, FW, 16, c.fire ? '#5c2822' : '#6f6e42');
  for (const [u, s] of [[c.l, 0], [c.r, 1]]) { const f = Art.fighter(u.look, c.act === u ? 1 : 0), dx = (c.act === u ? 14 : 0) * (s ? -1 : 1); if (u.tp > 0 || u.fall > 0 || c.duel) { if (!(u.flash > 0 && (u.flash-- >> 1) % 2)) { cx.save(); if (s) { cx.translate(218 + dx, 50); cx.scale(-z, z); } else { cx.translate(38 + dx, 50); cx.scale(z, z); } cx.drawImage(f, 0, 0); cx.restore(); } }
    const X = s ? 250 : 6; shadow(u.n, X, 48, u.side ? '#ffb09a' : '#b8f0e8', s ? 'right' : 'left'); shadow(Math.round(u.tp) + '', X, 62, '#fff', s ? 'right' : 'left'); if (c.score) for (let i = 0; i < 2; i++) rect(s ? 243 - i * 9 : 6 + i * 9, 78, 7, 7, c.score[s] > i ? '#ffc86a' : '#4a3a3c'); }
  if (c.pop) { const e = c.pop, s = e.u === c.r; shadow(e.s, s ? 172 : 84, 76 - Math.min(16, e.t++), e.c, 'center'); }
}
const tacMsg = async (m, ms = 800) => { TU.msg = m; await sleep(ms); TU.msg = ''; };
async function clash(u, t, evs) {
  const c = TU.cut = { l: u.side ? t : u, r: u.side ? u : t }; await sleep(220);
  for (const e of evs) { c.act = e.from; Snd.fx('swing'); await sleep(200); Snd.fx('hit'); shake = 5; e.to.flash = 14; c.pop = { u: e.to, s: (e.crit ? '會心 ' : '') + e.d, c: e.crit ? '#ffc86a' : '#fff', t: 0 }; await sleep(480); c.act = null; if (e.dead) { e.to.fall = 1; Snd.fx('down'); await sleep(350); } }
  await sleep(160); TU.cut = null; for (const e of evs) if (e.dead) await tacMsg(e.to.n + '潰敗！', 550);
}
const popAt = (u, s, c) => bfx.push({ t: 0, draw: t => { shadow(s, u.x * 16 + 8, u.y * 16 - 4 - Math.min(10, t * .7), c, 'center'); return t < 42; } });
function blaze(cells, el) { const P = cells.flatMap(([x, y]) => Array.from({ length: 9 }, () => [x * 16 + Math.random() * 14, y * 16 + Math.random() * 14, Math.random() * 12])), c = { fire: ['#ffe89a', '#f09a32', '#d8472b'], water: ['#e6f6ee', '#8fd0c8', '#2d7d86'], rock: ['#a8937c', '#7d6a5c', '#5a4a4c'], heal: ['#fff', '#e6f0b0', '#9fd08a'] }[el] || ['#fff', '#ffe89a', '#f6ecd2']; bfx.push({ t: 0, draw: t => { for (const [x, y, d] of P) { const q = t - d; if (q > 0 && q < 18) rect(x + (el === 'water' ? q : 0), y + (el === 'rock' ? q * 1.6 - 22 : -q * .7), 5 - q / 5 | 0 || 1, 5 - q / 5 | 0 || 1, c[Math.min(2, q / 6 | 0)]); } return t < 32; } }); }
async function showCast(u, o) {
  await tacMsg(u.n + '施展「' + o.s.n + '」', 520); const el = o.s.el || { heal: 'heal', buff: 'heal', sp: 'heal' }[o.s.k]; Snd.fx({ fire: 'fire', water: 'water', rock: 'rock', heal: 'heal' }[el] || 'swing'); if (o.s.el && o.s.all) shake = 8; blaze(o.cells, el); await sleep(260);
  for (const e of o.ev) { if (e.t === 'hit') { e.to.flash = 14; popAt(e.to, e.d + (e.weak ? '！' : ''), e.weak ? '#ffc86a' : '#fff'); if (e.weak && e.to.side) G.known[e.to.id] = 1; if (e.dead) e.to.fall = 1; } if (e.t === 'heal') popAt(e.to, '+' + e.d, '#b8e89a'); if (e.t === 'daze') popAt(e.to, e.ok ? '混亂' : '識破', '#fff'); if (e.t === 'buff') popAt(e.to, '▲', '#ffc86a'); }
  await sleep(650); for (const e of o.ev) if (e.dead) await tacMsg(e.to.n + '潰敗！', 550);
}
async function walk(u, cell) { const p = TK.path(cell); for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i]; u.face = c > a ? 'right' : c < a ? 'left' : d > b ? 'down' : 'up'; for (let k = 1; k <= 4; k++) { u.px = a + (c - a) * k / 4; u.py = b + (d - b) * k / 4; await sleep(16); } Snd.fx('step'); } u.x = cell.x; u.y = cell.y; u.px = u.py = undefined; }

// 選格子：valid 為允許的 key 集合（null 表示不限），取消回傳 null
async function cell(valid, move) {
  for (;;) {
    const k = await waitKey(), c = TU.cur; if (k === 'b') { Snd.fx('no'); return null; }
    if (k === 'tap') { const x = Math.floor(tap[0] / 16), y = Math.floor(tap[1] / 16); if (x < 0 || x >= TK.W || y < 0 || y >= TK.H) continue; TU.cur = [x, y]; move?.(); if (valid && !valid.has(TK.key(x, y))) { Snd.fx('no'); return null; } Snd.fx('ok'); return [x, y]; }
    if (k === 'a') { if (valid && !valid.has(TK.key(...c))) { Snd.fx('no'); continue; } Snd.fx('ok'); return c; }
    const [i, j] = DIR[k]; TU.cur = [Math.max(0, Math.min(TK.W - 1, c[0] + i)), Math.max(0, Math.min(TK.H - 1, c[1] + j))]; Snd.fx('move'); move?.();
  }
}
const inRange = (u, n) => { const s = new Set(); for (let y = 0; y < TK.H; y++) for (let x = 0; x < TK.W; x++) if (Math.abs(x - u.x) + Math.abs(y - u.y) <= n) s.add(TK.key(x, y)); return s; };
async function unitTurn(u) {
  const b = TB, from = [u.x, u.y];
  for (;;) {
    const o = TK.reach(b, u), ok = new Set(Object.keys(o).filter(k => !o[k].pass).map(Number)); TU.hi = [...ok].map(k => [k, 'move']); TU.msg = u.n + '　要移到哪裡？'; const c = await cell(ok); TU.hi = []; TU.msg = ''; if (!c) return;
    await walk(u, o[TK.key(...c)]); if (await unitAct(u)) { u.done = 1; return; } u.x = from[0]; u.y = from[1]; TU.cur = [...from];
  }
}
async function unitAct(u) {
  const b = TB; let i = 0;
  for (;;) {
    const near = TK.side(b, 1).filter(t => TK.dist(u, t) <= u.rg), duel = TK.side(b, 1).find(t => (t.boss || t.noble) && TK.dist(u, t) === 1), items = ['herb', 'banner', 'scroll', 'oil'].filter(k => G.items[k] > 0);
    const wx = u.x < 8 ? Math.min(160, u.x * 16 + 24) : u.x * 16 - 92; i = await choose([{ t: '攻擊', off: !near.length }, { t: '計策', off: !u.sk.length }, { t: '道具', off: !items.length }, { t: '單挑', off: !duel || u.dueled }, { t: '待命' }], { x: wx, y: Math.min(84, Math.max(4, u.y * 16 - 30)), w: 84, idx: near.length ? 0 : 4 }); if (i < 0) return false;
    if (i === 4) return true;
    if (i === 0) { const s = new Set(near.map(t => TK.key(t.x, t.y))); TU.hi = [...s].map(k => [k, 'atk']); TU.cur = [near[0].x, near[0].y]; const hint = () => { const t = TK.at(b, ...TU.cur); TU.msg = t?.side ? { cav: '騎兵', arc: '弓兵', inf: '步兵', str: '策士', nav: '水軍' }[t.cls] + (CLASSES[u.cls].beats === t.cls ? '　我方剋制！' : CLASSES[t.cls].beats === u.cls ? '　受敵剋制' : '　不分上下') : '選擇目標'; }; hint(); const c = await cell(s, hint); TU.hi = []; TU.msg = ''; if (!c) { TU.cur = [u.x, u.y]; continue; } const t = TK.at(b, ...c); u.face = t.x > u.x ? 'right' : t.x < u.x ? 'left' : u.face; await clash(u, t, TK.attack(b, u, t)); return true; }
    if (i === 3) { u.dueled = 1; await duelFight(u, duel); return true; }
    const L = i === 1 ? u.sk.map(k => ({ t: SKILLS[k].n, r: SKILLS[k].c, off: SKILLS[k].c > b.sp, k, s: SKILLS[k] })) : items.map(k => ({ t: ITEMS[k].n, r: G.items[k], k, s: { all: k === 'oil', k: k === 'oil' ? 'dmg' : k === 'herb' ? 'heal' : 'self' } }));
    const j = await choose(L, { x: 62, y: 34, w: 132, title: i === 1 ? '策力 ' + b.sp : '道具', side: it => { panel(28, 4, 200, 22); text(i === 1 ? it.s.d : ITEMS[it.k].d, 128, 9, C.txt, 'center'); } }); if (j < 0) continue; const it = L[j]; let c = [u.x, u.y];
    if (!/buff|self/.test(it.s.k)) { const s = inRange(u, TK.RANGE), good = TK.side(b, it.s.k === 'heal' ? 0 : 1).find(t => s.has(TK.key(t.x, t.y))); if (good) TU.cur = [good.x, good.y]; const paint = () => { const a = new Set(TK.area(it.s, ...TU.cur).map(q => TK.key(...q))); TU.hi = [...new Set([...s, ...a])].map(k => [k, a.has(k) ? 'area' : 'atk']); }; paint(); TU.msg = it.t + '　選擇落點'; c = await cell(s, paint); TU.hi = []; TU.msg = ''; if (!c) { TU.cur = [u.x, u.y]; continue; } }
    if (i === 2) G.items[it.k]--; await showCast(u, TK.cast(b, u, it.k, c[0], c[1], i === 2)); return true;
  }
}
// 單挑：猛攻破虛招、虛招破招架、招架破猛攻；先得兩分者勝
async function duelFight(u, t) {
  const M3 = ['猛攻', '招架', '虛招'], beat = [2, 0, 1], TELL = ['高舉兵器，氣勢逼人', '沉肩縮臂，嚴守門戶', '目光飄忽，似有盤算'], sc = [0, 0], c = TU.cut = { l: u, r: t, duel: 1, score: sc }; Snd.play('boss'); Snd.fx('enc'); await say(u.n, `${t.n}！可敢與我一戰！`); let last = 0;
  while (sc[0] < 2 && sc[1] < 2) { const f = Math.random() * 3 | 0, sh = Math.random() < .72 ? f : Math.random() * 3 | 0; TU.msg = t.n + TELL[sh]; const m = await choose(M3.map((n, k) => ({ t: n, r: '剋' + M3[beat[k]] })), { x: 74, y: 140, w: 108, must: 1, idx: last }); last = m; TU.msg = `${M3[m]}　對　${M3[f]}`; const w = beat[m] === f ? 0 : beat[f] === m ? 1 : -1; c.act = w === 1 ? t : u; Snd.fx('swing'); await sleep(280); if (w >= 0) { const v = w ? u : t; sc[w]++; v.flash = 16; shake = 6; Snd.fx('hit'); c.pop = { u: v, s: '命中！', c: '#ffc86a', t: 0 }; } else { Snd.fx('no'); c.pop = { u: t, s: '平手', c: '#fff', t: 0 }; } await sleep(750); c.act = null; c.pop = null; }
  const win = sc[0] > 1, v = win ? t : u, d = Math.min(v.tp - 1, Math.round(v.max * (win ? .2 : .25))); v.tp -= d; if (win) t.st.daze = 1; t.awake = 1; TU.msg = ''; Snd.fx(win ? 'level' : 'down'); await tacMsg(win ? `${u.n}得勝！敵軍折損 ${d} 人` : `${u.n}敗退！我軍折損 ${d} 人`, 1300); TU.cut = null; Snd.play('battle');
}
async function banner(m, c) { const w = open(() => { rect(-OX, 74, FW, 30, INK); rect(-OX, 76, FW, 26, c); text(m, 128, 83, '#fff', 'center'); }); await sleep(750); close(w); }
async function tacEvents() { // 地點與回合觸發的劇情
  const b = TB, t = b.t;
  if (t.find && !b.found) { const u = TK.side(b, 0).find(u => u.x === t.find[0] && u.y === t.find[1]); if (u) { b.found = 1; Snd.fx('chest'); await say(u.n, '枯井旁有孩子的哭聲……找到了，是阿斗！'); await say('', '救出阿斗！讓阮青禾抵達最右端的旗幟處，即可獲勝。'); } }
  if (t.ally && b.turn >= t.ally[0] && !b.came) { b.came = 1; const [, id, x, y] = t.ally, lv = G.lv, g = Math.min(4, TOWNS[G.last].tier), h = R.hero({ id, tp: R.maxTp(id, lv), w: g, a: g }, lv); let q = [x, y]; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, -1], [1, -1]]) if (!TK.at(b, x + i, y + j)) { q = [x + i, y + j]; break; } b.u.push(TK.outfit(h, ...q)); TU.cur = q; Snd.fx('level'); await say('關羽', '關雲長在此！江上的船隊已到，諸位隨我奪下渡口！'); }
  if (t.wind && b.turn === t.wind && !b.blew) { b.blew = 1; Snd.fx('water'); shake = 8; await say('', '東南風起！火勢將朝左上方猛烈延燒。'); }
}
async function tacRound() {
  const b = TB; TU.phase = 0; await tacEvents(); await banner(`第 ${b.turn} 回合　我軍行動`, '#1f6f78');
  for (const u of TK.side(b, 0)) if (u.st.daze) u.done = 1;
  const q = TK.side(b, 0).find(u => !u.done); if (q) TU.cur = [q.x, q.y];
  while (!TK.result(b)) {
    const rest_ = TK.side(b, 0).filter(u => !u.done); if (!rest_.length) break; const c = await cell(null); if (!c) { const n = rest_[(rest_.findIndex(u => u.x === TU.cur[0] && u.y === TU.cur[1]) + 1) % rest_.length]; TU.cur = [n.x, n.y]; continue; }
    const u = TK.at(b, ...c);
    if (u && !u.side && !u.done) { await unitTurn(u); await tacEvents(); }
    else if (u && u.side) { const o = TK.reach(b, u); TU.hi = Object.values(o).map(c => [TK.key(c.x, c.y), 'atk']); TU.msg = u.n + '的行動範圍'; await waitKey(); TU.hi = []; TU.msg = ''; }
    else { const i = await choose([{ t: '結束回合' }, { t: '全軍委任' }, { t: '軍令' }, { t: '兵種相剋' }], { x: 74, y: 50, w: 108, title: '軍令選單' }); if (i === 0) break; if (i === 1) { for (const u of rest_) { if (TK.result(b)) break; if (u.tp > 0 && u.id !== 'qinghe') await aiTurn(u); await tacEvents(); } break; } if (i === 2) await notice('勝：' + b.t.goal + `\n敗：阮青禾潰散，或超過 ${b.t.turns} 回合\n` + b.t.tip); if (i === 3) await notice('步兵、水軍剋騎兵\n騎兵剋弓兵\n弓兵剋步兵，射程兩格\n策士攻擊弱，計策強\n騎兵難入樹林，不能上山'); }
  }
  TK.tickSide(b, 0); if (TK.result(b)) return;
  TU.phase = 1; await banner('敵軍行動', '#8c2f34'); for (const u of TK.side(b, 1)) { if (TK.result(b)) return; if (u.tp <= 0) continue; if (u.st.daze) { TU.cur = [u.x, u.y]; await tacMsg(u.n + '陷入混亂', 380); continue; } await aiTurn(u); }
  TK.tickSide(b, 1); if (TK.result(b)) return; const ev = TK.endTurn(b); if (ev.length) { Snd.fx(ev.some(e => e.t === 'burn') ? 'fire' : 'heal'); for (const e of ev) { e.to.flash = e.t === 'burn' ? 12 : 0; popAt(e.to, (e.t === 'burn' ? '-' : '+') + e.d, e.t === 'burn' ? '#ff9a4a' : '#b8e89a'); if (e.dead) e.to.fall = 1; } await sleep(800); }
}
async function aiTurn(u) { const b = TB, a = TK.think(b, u); if (!a.act && a.to.x === u.x && a.to.y === u.y) { u.done = 1; return; } TU.cur = [u.x, u.y]; await sleep(140); await walk(u, a.to); TU.cur = [u.x, u.y]; if (a.act?.k === 'atk') await clash(u, a.act.t, TK.attack(b, u, a.act.t)); else if (a.act) await showCast(u, TK.cast(b, u, a.act.s, a.act.x, a.act.y)); u.done = 1; }

async function tacBattle(id) {
  const t = TAC[id], L = LAMPS[id], all = [...G.party, ...G.bench].slice(0, t.us.length), keep = JSON.stringify([all.map(p => p.tp), G.items, G.sp]);
  for (;;) {
    Snd.fx('enc'); await fadeTo(1); TB = TK.create(id, all.map(p => R.hero(p, G.lv)), L.lv, G.sp); TU = { cur: [...t.us[0]], hi: [], msg: '', phase: 0 }; bfx = []; held.length = 0; scene = 'tac'; Snd.play('battle'); await fadeTo(0);
    await banner(L.n + '之戰', '#b5402a'); const face = t.who === '諸葛亮' ? 'zhuge' : t.who === '魯肅' ? 'lusu' : null; await say(t.who, '【軍議】' + t.ask, face); const i = await choose(t.plans.map(p => ({ t: p[0] })), { x: 18, y: 60, w: 220, must: 1, title: '軍議' }); TK.plan(TB, t.plans[i][1]); if (t.plans[i][1] === 'fire') { Snd.fx('fire'); shake = 8; } else Snd.fx('buff'); await say('', t.plans[i][2]); await notice('勝：' + t.goal + `\n敗：阮青禾潰散，或超過 ${t.turns} 回合\n` + t.tip);
    while (!TK.result(TB)) await tacRound();
    const r = TK.result(TB), win = r === 'win'; await sleep(300);
    if (win) { for (const u of TB.u) if (u.ref && all.includes(u.ref)) u.ref.tp = Math.max(1, u.tp); G.sp = Math.min(R.maxSp(G.lv), TB.sp); Snd.play(null); Snd.fx('win'); const f = TB.u.filter(u => u.side), xp = f.reduce((s, u) => s + u.xp, 0), gold = f.reduce((s, u) => s + u.gold, 0), quick = TB.turn <= t.turns / 2 ? Math.round(gold * .3) : 0; G.xp += xp; G.gold += gold + quick; await banner('大　捷', '#b5402a'); await notice(`經驗 ${xp}　金 ${gold}` + (quick ? `\n速戰速決，加賞 ${quick} 金！` : '')); await levelUp(); }
    else { Snd.play(null); Snd.fx('down'); await banner(r === 'late' ? '時限已到，錯失戰機' : '阮青禾潰散……', '#4a3a4c'); if (await ask('要重新布陣，再戰一次嗎？', '再戰', '撤退')) { const [tp, it, sp] = JSON.parse(keep); all.forEach((p, k) => { p.tp = tp[k]; }); G.items = it; G.sp = sp; continue; } }
    await fadeTo(1); scene = 'field'; TB = TU = null; bfx = []; if (!win) return defeat(); Snd.play(M.song); await fadeTo(0); return true;
  }
}
