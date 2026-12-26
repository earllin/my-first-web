// node retro/test/check.js：檢查地圖連通性，並以自動戰鬥模擬整個流程的難度
Object.assign(globalThis, require('../js/data.js'), require('../js/maps.js')); const R = require('../js/rules.js'); globalThis.R = R;
const assert = require('assert');
function reach(m, s, open = new Set()) {
  const q = [s], seen = new Set([s + '']); for (const [x, y] of q) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = x + i, b = y + j, k = a + ',' + b, c = m.g[b]?.[a]; if (!c || seen.has(k) || (SOLID.has(c) && !open.has(k))) continue; seen.add(k); q.push([a, b]); } return seen;
}
const w = getMap('world'), G = w.gates, P = w.poi, k = p => p + '';
const stages = [[[], ['xinye', 'l1']], [['g1'], ['dangyang', 'l2']], [['g1', 'g2'], ['jiangling', 'l3']], [['g1', 'g2', 'g3'], ['xiakou', 'l4']], [['g1', 'g2', 'g3', 'g4'], ['wulin']]];
const all = stages.flatMap(s => s[1]); let ok = [];
for (const [g, add] of stages) { ok.push(...add); const r = reach(w, P.xinye, new Set(g.map(x => k(G[x])))); for (const p of all) assert.equal(r.has(k(P[p])), ok.includes(p), `${g} -> ${p}`); }
if (process.argv[2]) console.log(w.g.map(r => r.join('')).join('\n'));
const near = (r, x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => r.has((x + i) + ',' + (y + j)));
for (const id in TOWNS) { const m = getMap(id), r = reach(m, m.spawn); if (process.argv[2]) console.log(m.g.map(r => r.join('')).join('\n'));
  assert.equal(Object.keys(m.doors).length, 4); for (const d in m.doors) { const [x, y] = d.split(',').map(Number); assert(r.has(x + ',' + (y + 1)), id + d); }
  for (const n of m.npcs) assert(near(r, n.x, n.y) && !SOLID.has(m.g[n.y][n.x]), id + n.who); assert(r.has('11,19')); }
for (const l in LAMPS) for (let f = 0; f <= LAMPS[l].floors; f++) { const m = getMap(l + ':' + f), r = reach(m, m.start); if (process.argv[2]) console.log(m.g.map(r => r.join('')).join('\n'));
  if (m.up) assert(r.has(k(m.up))); else assert(r.has(k(m.boss))); for (const c in m.chests) assert(near(r, ...c.split(',').map(Number)), m.id + c); }
console.log('地圖連通：通過');

// 自動玩家：有策略但不完美
function fight(p, foes, tough) {
  const b = R.battle(p.party.map(x => R.hero(x, p.lv)), foes.map(([i, l]) => R.foe(i, l)), 'wedge', p.sp); let n = 0;
  while (R.live(b.a).length && R.live(b.f).length && n++ < 60) {
    b.form[0] = FORM_KEYS.find(f => FORMS[f].beats === b.form[1]); const c = new Map(), t = R.live(b.f).sort((a, b) => a.tp - b.tp)[0]; let healed = 0;
    for (const u of R.live(b.a)) { let cmd = { k: 'atk', to: t }; const hurt = R.live(b.a).filter(a => a.tp < a.max * .45);
      const h = u.sk.find(s => SKILLS[s].k === 'heal'); const d = u.sk.filter(s => SKILLS[s].k === 'dmg' && SKILLS[s].c <= b.sp).pop();
      if (hurt.length && h && !healed && b.sp > 3) { cmd = { k: 'sk', s: h, to: hurt[0] }; healed = 1; } else if (tough && d && u.int > u.str * .8) cmd = { k: 'sk', s: d, to: t };
      else if (tough && hurt.length && p.herb > 0 && !healed) { cmd = { k: 'item', s: 'herb', to: hurt[0] }; p.herb--; healed = 1; } c.set(u, cmd); }
    for (const [u, cmd] of R.order(b, c)) R.act(b, u, cmd || R.foeCmd(b, u)); R.endRound(b);
  }
  for (const u of b.a) u.ref.tp = Math.max(1, u.tp); p.sp = b.sp; const win = !!R.live(b.a).length;
  if (win) { const r = R.reward(b); p.xp += r.xp; p.gold += r.gold; while (p.xp >= R.need(p.lv)) { p.xp -= R.need(p.lv); p.lv++; } } return [win, n];
}
const rest = p => { for (const x of p.party) x.tp = R.maxTp(x.id, p.lv); p.sp = R.maxSp(p.lv); };
const stat = {}; const N = 200;
for (let i = 0; i < N; i++) {
  const p = { lv: 1, xp: 0, gold: 100, herb: 3, sp: 17, party: [{ id: 'qinghe', w: 0, a: 0 }, { id: 'liaohua', w: 0, a: 0 }] }; rest(p);
  const joins = { b: ['xiahoulan', 'zhaoyun'], c: ['huangzhong'], d: [], e: [] };
  [['a', 'd1', 'l1', 6, 8], ['b', 'd2', 'l2', 8, 12], ['c', 'd3', 'l3', 8, 12], ['d', 'd4', 'l4', 8, 12], ['e', 'e', 'wulin', 3, 18]].forEach(([z, d, l, n1, n2], ti) => {
    if (ti === 0) p.party.push({ id: 'yueying', w: 0, a: 0 }); (joins[z] || []).forEach(id => p.party.push({ id, w: ti, a: ti })); p.party = p.party.slice(0, 5);
    if (z === 'c') p.party[1] = { id: 'huangzhong', w: 2, a: 2 }; const s = stat[l] ??= { lv: 0, die: 0, fights: 0, boss: 0, turns: 0, gold: 0 };
    const run = (zn, cnt) => { for (let j = 0; j < cnt; j++) { const Z = ZONES[zn], g = Z.g[Math.random() * Z.g.length | 0]; if (!fight(p, g.map(f => [f, Z.lv + (Math.random() * 2 | 0)]), 0)[0]) { s.die++; rest(p); } s.fights++; if (Math.min(...p.party.map(x => x.tp / R.maxTp(x.id, p.lv))) < .4) { rest(p); } } };
    run(z, n1); for (const x of p.party) { if (x.w <= ti) x.w = Math.min(5, ti + 1); if (x.a <= ti) x.a = Math.min(5, ti + 1); } rest(p); p.herb = 4;
    run(d, n2); rest(p); s.lv += p.lv; s.gold += p.gold; const B = LAMPS[l]; let win, t; [win, t] = fight(p, l === 'wulin' ? [['guard', 19], [B.boss, B.lv], ['guard', 19]] : [[B.boss, B.lv]], 1); s.boss += win; s.turns += t; rest(p);
  });
}
for (const l in stat) { const s = stat[l]; console.log(LAMPS[l].n, '首領前等級', (s.lv / N).toFixed(1), '小戰敗率', (100 * s.die / s.fights).toFixed(1) + '%', '首領勝率', (100 * s.boss / N).toFixed(0) + '%', '回合', (s.turns / N).toFixed(1), '累計金', s.gold / N | 0); }
