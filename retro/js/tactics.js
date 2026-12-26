// 戰棋規則（不依賴 DOM，可用 Node 模擬）：移動範圍、攻擊、計策、火勢與電腦行動
'use strict';
if (typeof require !== 'undefined' && typeof TAC === 'undefined') { Object.assign(globalThis, require('./data.js')); globalThis.R = require('./rules.js'); }

const TK = {
  W: 16, H: 11, key: (x, y) => y * 16 + x, dist: (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y), D: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  outfit(u, x, y) { // 為單位加上兵種與座標
    const cls = CLASS_OF[u.id] || 'inf', C = CLASSES[cls], tier = u.lv >= 18 ? 2 : u.lv >= 10 ? 1 : 0;
    return Object.assign(u, { x, y, cls, cn: C.n[tier], tier, mv: C.mv + (u.id === 'qinghe' ? 1 : 0), rg: C.rg, done: 0 });
  },
  create(id, heroes, lv, sp) {
    const t = TAC[id], b = { id, t, g: t.map.map(r => [...r]), turn: 1, sp, u: [], fire: {}, form: ['wing', 'wing'], found: 0 };
    heroes.slice(0, t.us.length).forEach((h, i) => b.u.push(TK.outfit(h, ...t.us[i])));
    for (const [f, x, y] of t.foes) { const u = R.foe(f, lv - (FOES[f].boss ? 0 : 1)); u.max = u.tp = Math.round(u.max * (u.boss ? .55 : .7)); u.atk *= .8; u.str *= .85; u.awake = 0; b.u.push(TK.outfit(u, x, y)); }
    return b;
  },
  side: (b, s) => b.u.filter(u => u.side === s && u.tp > 0), at: (b, x, y) => b.u.find(u => u.x === x && u.y === y && u.tp > 0),
  ter: (b, x, y) => TERRAIN[b.g[y]?.[x]],
  cost(b, u, x, y) { const c = b.g[y]?.[x], t = TERRAIN[c]; if (!t) return 99; if (c === '~') return u.cls === 'nav' ? 1 : 99; return u.cls === 'cav' && t.h ? t.h : t.c; },
  reach(b, u) { // 可抵達的格子：key → {x,y,d,p}
    const o = { [TK.key(u.x, u.y)]: { x: u.x, y: u.y, d: 0, p: null } }, q = [o[TK.key(u.x, u.y)]], mv = u.mv + (b.haste && !u.side && b.turn <= 2 ? 2 : 0);
    while (q.length) { q.sort((m, n) => m.d - n.d); const c = q.shift(); for (const [i, j] of TK.D) { const x = c.x + i, y = c.y + j, d = c.d + TK.cost(b, u, x, y), k = TK.key(x, y), w = TK.at(b, x, y); if (x < 0 || x >= TK.W || d > mv || (w && w.side !== u.side) || (o[k] && o[k].d <= d)) continue; o[k] = { x, y, d, p: c }; q.push(o[k]); } }
    for (const k in o) { const w = TK.at(b, o[k].x, o[k].y); if (w && w !== u) o[k].pass = 1; }
    return o;
  },
  path(c) { const l = []; for (; c; c = c.p) l.unshift([c.x, c.y]); return l; },
  // 命中倍率：兵種相剋、地形、升階
  mod(b, u, t) { const e = CLASSES[u.cls].beats === t.cls ? 1.3 : CLASSES[t.cls].beats === u.cls ? .8 : 1; return e * (1 - (TK.ter(b, t.x, t.y)?.d || 0)) * (1 + .06 * (u.tier - t.tier)); },
  strike(b, u, t, k = 1) { const crit = R.rand() < .08, e = R.hurt(b, u, t, (u.str + u.atk) * (.45 + .55 * u.tp / u.max) * (u.st.atk ? 1.45 : 1) * (crit ? 1.6 : 1) * TK.mod(b, u, t) * k, 1); return Object.assign(e, { from: u, crit }); },
  attack(b, u, t) { const ev = [TK.strike(b, u, t)]; u.done = 1; t.awake = 1; if (t.tp > 0 && TK.dist(u, t) <= t.rg && !t.st.daze) ev.push(TK.strike(b, t, u, .6)); return ev; },
  area: (s, x, y) => (s.all ? [[0, 0], ...TK.D] : [[0, 0]]).map(([i, j]) => [x + i, y + j]).filter(([a, c]) => a >= 0 && a < TK.W && c >= 0 && c < TK.H),
  RANGE: 3,
  ignite(b, x, y, force) { const c = b.g[y]?.[x], t = TERRAIN[c]; if (!t?.burn || b.fire[TK.key(x, y)] || (!force && R.rand() > t.burn)) return false; b.fire[TK.key(x, y)] = 3; return true; },
  cast(b, u, k, x, y, item) {
    const s = item ? { oil: { n: '猛火油', k: 'dmg', el: 'fire', all: 1 }, herb: { n: '金創藥', k: 'heal', p: .4 }, banner: { n: '聚義旗', k: 'heal', p: .4, every: 1 }, scroll: { n: '策囊', k: 'sp' } }[k] : SKILLS[k], ev = []; u.done = 1;
    if (!item && !u.side) b.sp -= s.c;
    const cells = TK.area(s, x, y), hit = cells.map(([a, c]) => TK.at(b, a, c)).filter(Boolean);
    if (s.k === 'dmg') { const pw = item ? 14 + u.lv * 2.2 : (u.int * 1.35 + 5) * s.p * (.7 + .3 * u.tp / u.max); for (const t of hit) if (t.side !== u.side) { t.awake = 1; ev.push(R.hurt(b, u, t, pw * (b.fire[TK.key(t.x, t.y)] && s.el === 'fire' ? 1.2 : 1), .45, s.el)); } if (s.el === 'fire') for (const [a, c] of cells) TK.ignite(b, a, c, 1); if (s.el === 'water') for (const [a, c] of cells) delete b.fire[TK.key(a, c)]; }
    if (s.k === 'heal') for (const t of s.every ? TK.side(b, u.side) : hit) if (t.side === u.side) { const n = Math.min(t.max - t.tp, Math.round(t.max * s.p + (item ? 0 : u.int * 2))); t.tp += n; ev.push({ t: 'heal', to: t, d: n }); }
    if (s.k === 'daze') for (const t of hit) if (t.side !== u.side) { const ok = R.rand() < Math.max(.15, Math.min(.88, (t.boss ? .35 : .68) + (u.int - t.int) / 90)); if (ok) t.st.daze = 1; ev.push({ t: 'daze', to: t, ok }); }
    if (s.k === 'buff') for (const t of TK.side(b, u.side)) if (TK.dist(u, t) <= 4) { t.st[s.b] = 3; ev.push({ t: 'buff', to: t }); }
    if (s.k === 'sp') { b.sp += 15; ev.push({ t: 'sp', to: u }); }
    return { s, ev, cells };
  },
  // 一方行動結束：狀態倒數
  tickSide(b, s) { for (const u of TK.side(b, s)) { u.done = 0; for (const k in u.st) if (u.st[k] > 0) u.st[k]--; } },
  // 回合結束：燃燒傷害、延燒、村舍補給
  endTurn(b) {
    const ev = [], wind = b.t.wind && b.turn >= b.t.wind;
    for (const u of b.u) if (u.tp > 0) { if (b.fire[TK.key(u.x, u.y)]) { const d = Math.min(u.tp, Math.round(u.max * (u.boss ? .05 : .1))); u.tp -= d; ev.push({ t: 'burn', to: u, d, dead: u.tp <= 0 }); } else { const h = TK.ter(b, u.x, u.y)?.heal; if (h && u.tp < u.max) { const d = Math.min(u.max - u.tp, Math.round(u.max * h)); u.tp += d; ev.push({ t: 'heal', to: u, d }); } } }
    for (const k of Object.keys(b.fire)) { const x = k % 16, y = k / 16 | 0; for (const [i, j] of TK.D) if (R.rand() < (wind ? (i < 0 || j < 0 ? .8 : .12) : .38)) TK.ignite(b, x + i, y + j); if (--b.fire[k] <= 0) { delete b.fire[k]; b.g[y][x] = 'x'; } }
    b.turn++; return ev;
  },
  result(b) {
    const q = b.u.find(u => u.id === 'qinghe'); if (q.tp <= 0) return 'lose'; if (b.u.some(u => u.boss && u.tp <= 0)) return 'win';
    if (b.t.exit && b.found && q.x === b.t.exit[0] && q.y === b.t.exit[1]) return 'win'; if (b.turn > b.t.turns) return 'late'; return null;
  },
  plan(b, k) { // 軍議效果
    if (k === 'def') for (const u of TK.side(b, 0)) u.st.def = 3; if (k === 'move') b.haste = 1; if (k === 'sp') b.sp += 20; if (k === 'daze') for (const u of TK.side(b, 1)) if (!u.boss) u.st.daze = 1;
    if (k === 'fire') for (const u of TK.side(b, 1)) if (!u.boss) { for (const [x, y] of TK.area({ all: 1 }, u.x, u.y)) TK.ignite(b, x, y, 1); u.tp = Math.round(u.tp * .85); }
  },
  // 電腦決策：回傳 {to:cell, act:{k:'atk'|'sk',...}|null}
  think(b, u) {
    const foes = TK.side(b, 1 - u.side), R_ = Object.values(TK.reach(b, u)).filter(c => !c.pass), near = Math.min(...foes.map(f => TK.dist(u, f)));
    if (u.side && !u.awake && near > (u.boss ? 5 : 7) && b.turn < (u.boss ? 7 : 3)) return { to: R_[0], act: null }; u.awake = 1;
    const list = u.side ? (u.cast || []).filter(k => SKILLS[k].k === 'dmg' || SKILLS[k].k === 'daze') : u.sk.filter(k => SKILLS[k].c <= b.sp && /dmg|heal/.test(SKILLS[k].k)); let best = null;
    const safe = c => (b.fire[TK.key(c.x, c.y)] ? -40 : 0) + (TK.ter(b, c.x, c.y).d || 0) * 30 - (b.g[c.y][c.x] === ',' && u.side ? 3 : 0);
    const put = (v, to, act) => { v += R.rand() * 6; if (!best || v > best.v) best = { v, to, act }; };
    for (const c of R_) {
      for (const f of foes) { const d = Math.abs(c.x - f.x) + Math.abs(c.y - f.y); if (d && d <= u.rg) put(60 * TK.mod(b, u, f) + (1 - f.tp / f.max) * 40 + (f.boss ? 25 : 0) + (d > f.rg ? 14 : 0) + safe(c), c, { k: 'atk', t: f }); }
      if (list.length && (u.side ? R.rand() < .45 : 1)) for (const k of list) { const s = SKILLS[k]; for (const t of s.k === 'heal' ? TK.side(b, u.side) : foes) if (Math.abs(c.x - t.x) + Math.abs(c.y - t.y) <= TK.RANGE) { if (s.k === 'heal') { if (t.tp < t.max * .55) put(95 * (1 - t.tp / t.max) + 40 + safe(c), c, { k: 'sk', s: k, x: t.x, y: t.y }); } else if (s.k === 'dmg' || !t.st.daze) put((u.int > u.str ? 85 : 55) + (s.all ? 15 : 0) + (t.weak === s.el ? 25 : 0) + safe(c), c, { k: 'sk', s: k, x: t.x, y: t.y }); } }
    }
    if (best) return best;
    // 沒有目標：朝最近的敵人推進（用不受移動力限制的距離圖）
    const tgt = foes.sort((m, n) => TK.dist(u, m) - TK.dist(u, n))[0], far = {}, q = [[tgt.x, tgt.y, 0]]; far[TK.key(tgt.x, tgt.y)] = 0;
    while (q.length) { q.sort((m, n) => m[2] - n[2]); const [x, y, d] = q.shift(); for (const [i, j] of TK.D) { const a = x + i, c = y + j; if (a < 0 || a >= TK.W || c < 0 || c >= TK.H) continue; const e = d + TK.cost(b, u, a, c), k = TK.key(a, c); if (e >= 99 || far[k] <= e) continue; far[k] = e; q.push([a, c, e]); } }
    return { to: R_.sort((m, n) => (far[TK.key(m.x, m.y)] ?? 99) - safe(m) / 20 - ((far[TK.key(n.x, n.y)] ?? 99) - safe(n) / 20))[0], act: null };
  },
};
if (typeof module !== 'undefined') module.exports = TK;
