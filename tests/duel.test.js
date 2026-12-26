/* 單挑規則測試 */
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/data.js'), C = require('../js/core.js'), AI = require('../js/ai.js');

function fixed(v, fn) { const r = C.rand; C.rand = () => v; try { return fn(); } finally { C.rand = r; } }
afterEach(() => { C.onEvent = null; });
// 平地相鄰對峙；names 可給多名將領
function field(mine = ['典韋'], foes = ['太史慈'], type = 'spear', dq = 1) {
  const s = C.newGame('chi', 7); s.map = Array.from({ length: D.H }, () => '.'.repeat(D.W)); s.cities.forEach((c, i) => { c.q = i; c.r = 36; });
  const put = (names, f, q) => { const os = names.map(n => s.officers.find(o => o.name === n)), u = { id: s.nextId++, f, type, officers: os.map(o => o.id), troops: 5000, food: 6000, train: 60, spirit: 70, smith: 0, q, r: 10, moved: false, acted: false, stun: 0, home: 0, target: null }; os.forEach(o => { o.unit = u.id; o.f = f; }); s.units.push(u); return u; };
  const u = put(mine, 'chi', 5), e = put(foes, 'qing', 5 + dq); return { s, u, e, a: s.officers[u.officers[0]], b: s.officers[e.officers[0]] };
}
const even = () => { const f = field(); f.a.war = f.b.war = 90; f.d = C.duelNew(f.s, f.u, f.e); return f; };
const round = (f, ma, mb) => fixed(0.5, () => C.duelRound(f.s, f.d, ma, mb));

test('絕招名只對應存在的武將', () => { for (const n in D.FINISHER) assert.ok(D.OFFICERS.some(o => o[0] === n), n); });
test('出戰者為武力最高且未負傷的將領', () => {
  const { s, u, a } = field(['曹操', '典韋']), dian = s.officers.find(o => o.name === '典韋');
  assert.equal(C.duelist(s, u), dian); dian.hurt = 2; assert.equal(C.duelist(s, u), a); a.hurt = 1; assert.equal(C.duelist(s, u), null);
});
test('三招相剋：猛攻勝蓄勢、架擋勝猛攻、蓄勢勝架擋', () => {
  let R = round(even(), 'strike', 'focus'); assert.deepEqual([R.da, R.db], [0, 27]);
  R = round(even(), 'guard', 'strike'); assert.deepEqual([R.da, R.db], [5, 17]);
  R = round(even(), 'focus', 'guard'); assert.deepEqual([R.da, R.db, R.ga], [0, 0, 2]);
  R = round(even(), 'strike', 'strike'); assert.deepEqual([R.da, R.db], [20, 20]);
  R = round(even(), 'focus', 'focus'); assert.deepEqual([R.ga, R.gb], [1, 1]);
});
test('攻守雙方規則對稱', () => {
  for (const x in C.MOVES) for (const y in C.MOVES) { const f = even(), g = even(); [f, g].forEach(k => { k.d.a.g = k.d.b.g = 2; }); const p = round(f, x, y), q = round(g, y, x); assert.deepEqual([p.da, p.db, p.ga, p.gb], [q.db, q.da, q.gb, q.ga], `${x}×${y}`); }
});
test('絕招消耗 2 鬥志並造成最大傷害；鬥志上限 3', () => {
  const f = even(); f.d.a.g = 3; const R = round(f, 'finish', 'strike'); assert.equal(R.db, 42); assert.equal(R.ga, 1);
  const g = even(); for (let i = 0; i < 4; i++) round(g, 'focus', 'guard'); assert.equal(g.d.a.g, 3);
});
test('武力差距影響傷害，但有上下限', () => {
  const dmg = (x, y) => { const f = even(); f.d.a.war = x; f.d.b.war = y; return round(f, 'strike', 'strike').db; };
  assert.equal(dmg(100, 80), 27); assert.equal(dmg(100, 10), 36); assert.equal(dmg(10, 100), 8);
});
test('對手只在鬥志足夠時放絕招，鬥志已滿不再蓄勢', () => {
  const f = even(); for (const g of [0, 1, 2, 3]) { f.d.a.g = g; const seen = new Set(); for (let i = 0; i < 300; i++) seen.add(C.duelThink(f.s, f.d.a, f.d.b)); assert.equal(seen.has('finish'), g >= 2); assert.equal(seen.has('focus'), g < 3); assert.ok(seen.has('strike') && seen.has('guard')); }
});
test('看破率依智力差而定，架勢真假符合該機率', () => {
  const { s, d } = even(), sight = (a, b) => { d.a.int = a; d.b.int = b; return C.duelPlan(s, d).sight; };
  assert.equal(sight(80, 80), 0.55); assert.equal(sight(100, 10), 0.85); assert.equal(sight(10, 100), 0.35);
  let hit = 0; for (let i = 0; i < 2000; i++) { C.duelPlan(s, d); if (d.tell === d.next) hit++; } assert.ok(Math.abs(hit / 2000 - 0.35) < 0.04, String(hit));
});
test('勝負判定：打倒、同時倒下、滿 8 合比體力', () => {
  let f = even(); f.d.b.hp = 5; round(f, 'strike', 'focus'); assert.deepEqual([f.d.over, f.d.win], [true, 'a']);
  f = even(); f.d.a.hp = f.d.b.hp = 5; round(f, 'strike', 'strike'); assert.deepEqual([f.d.over, f.d.win], [true, null]);
  for (const [hp, win] of [[80, 'b'], [89, null]]) { f = even(); f.d.a.hp = hp; for (let i = 0; i < 8; i++) { assert.equal(f.d.over, false); round(f, 'guard', 'guard'); } assert.deepEqual([f.d.over, f.d.win], [true, win]); }
});
test('自動單挑必在 8 合內結束，武力高者勝率較高，評估不改動戰局', () => {
  const { s, u, e, a, b } = field(); a.war = 95; b.war = 70; let w = 0;
  for (let i = 0; i < 300; i++) { const d = C.duelAuto(s, C.duelNew(s, u, e)); assert.ok(d.over && d.rounds.length <= 8); if (d.win === 'a') w++; } assert.ok(w > 180, String(w));
  const was = JSON.stringify(s), p = C.duelOdds(s, u, e); assert.ok(p > 0.6 && p <= 1); assert.equal(JSON.stringify(s), was);
});

const end = (f, set) => { const d = C.duelNew(f.s, f.u, f.e); Object.assign(d, { over: true }, set); if (set.hpB !== undefined) d.b.hp = set.hpB; return C.duelEnd(f.s, d); };
test('結果：敗方氣力歸零、折損一成；被打倒才負傷 3 個月', () => {
  let f = field(), ev; C.onEvent = e => { ev = e; }; end(f, { win: 'a', hpB: 0 });
  assert.deepEqual([f.e.spirit, f.e.troops, f.u.spirit, f.u.troops, f.b.hurt], [0, 4500, 95, 5000, 3]); assert.match(f.s.log.at(-1).msg, /典韋擊敗太史慈，太史慈負傷/);
  assert.equal(ev.t, 'duel'); assert.deepEqual(ev.left, { [f.u.id]: 5000, [f.e.id]: 4500 });
  f = field(); end(f, { win: 'a', hpB: 40 }); assert.ok(!f.b.hurt); assert.equal(f.e.troops, 4500);
  f = field(); end(f, { win: null }); assert.deepEqual([f.u.spirit, f.e.spirit, f.u.troops, f.e.troops], [70, 70, 5000, 5000]); assert.match(f.s.log.at(-1).msg, /不分勝負/);
});
test('撤退損失較小且不負傷', () => {
  const f = field(), d = C.duelFlee(C.duelNew(f.s, f.u, f.e)); C.duelEnd(f.s, d);
  assert.deepEqual([f.u.spirit, f.u.troops, f.e.spirit], [30, 4750, 95]); assert.ok(!f.a.hurt);
});
test('單挑中途離開視為撤退，且只結算一次', () => {
  const f = field(); f.s.duel = [f.u.id, f.e.id]; assert.match(C.duelAbandon(f.s), /撥馬而走/);
  assert.deepEqual([f.u.spirit, f.u.troops, f.e.spirit, 'duel' in f.s], [30, 4750, 95, false]); assert.equal(C.duelAbandon(f.s), null); assert.equal(f.u.troops, 4750);
  const g = field(); g.s.duel = [g.u.id, 999]; assert.equal(C.duelAbandon(g.s), null); assert.ok(!('duel' in g.s)); assert.equal(g.u.troops, 5000);
});
test('負傷：戰力下降、不能單挑，逐月痊癒', () => {
  const loss = hurt => { const f = field(['典韋'], ['孫權']); f.a.hurt = hurt; fixed(0.5, () => C.attack(f.s, f.u, 6, 10, 'attack', true)); return 5000 - f.e.troops; };
  assert.ok(Math.abs(loss(3) / loss(0) - 0.8) < 0.01);
  const f = field(); f.a.hurt = 3; assert.equal(C.dare(f.s, f.u, 6, 10).ok, false); assert.equal(f.u.spirit, 70); f.a.hurt = 0; f.b.hurt = 3; assert.equal(C.dare(f.s, f.u, 6, 10).ok, false);
  for (const left of [2, 1, 0, 0]) { C.endMonth(f.s); assert.equal(f.b.hurt, left); }
});
test('叫陣：應戰、拒戰與拒絕條件', () => {
  let f = field(); let r = fixed(0, () => C.dare(f.s, f.u, 6, 10)); assert.ok(r.accepted); assert.deepEqual([f.u.spirit, f.u.acted, f.u.moved], [50, true, true]);
  f = field(); r = fixed(0.99, () => C.dare(f.s, f.u, 6, 10)); assert.equal(r.accepted, false); assert.deepEqual([f.u.spirit, f.e.spirit, f.u.acted], [50, 55, false]);
  assert.equal(C.dare(f.s, f.u, 6, 10).ok, false, '每月一次'); assert.ok(C.attack(f.s, f.u, 6, 10, 'attack', true).ok, '拒戰後仍可攻擊');
  C.endMonth(f.s); assert.equal(f.u.dared, false);
  f = field(); f.u.spirit = 19; assert.equal(C.dare(f.s, f.u, 6, 10).ok, false);
  f = field(['典韋'], ['太史慈'], 'bow', 2); assert.equal(C.dare(f.s, f.u, 7, 10).ok, false, '不相鄰');
  f = field(); f.u.stun = 1; assert.equal(C.dare(f.s, f.u, 6, 10).ok, false);
});
test('應戰率：對手越弱越不敢應戰，猛將較易應戰', () => {
  const { s, u, e, a, b } = field(); a.war = 90; b.skill = '仁德'; const p = w => { b.war = w; return C.dareChance(s, u, e); };
  assert.equal(p(90), 0.6); assert.ok(p(75) < p(90)); assert.equal(p(20), 0.1); b.war = 75; const q = C.dareChance(s, u, e); b.skill = '猛將'; assert.ok(Math.abs(C.dareChance(s, u, e) - q - 0.2) < 1e-9);
});
test('交戰觸發：雙方武力達 70 且相鄰；預估與 noDuel 不觸發', () => {
  const go = (f, r = 0) => fixed(r, () => C.duelTrigger(f.s, f.u, f.e));
  assert.equal(go(field()), true); assert.equal(go(field(), 0.12), false); assert.equal(go(field(['典韋'], ['孫權'])), false); assert.equal(go(field(['典韋'], ['太史慈'], 'bow', 2)), false);
  const f = field(), logs = () => f.s.log.filter(l => /單挑/.test(l.msg)).length;
  fixed(0, () => C.forecast(f.s, f.u, 6, 10, 'attack')); assert.equal(logs(), 0);
  const g = field(); fixed(0, () => C.attack(g.s, g.u, 6, 10, 'attack', true)); assert.ok(!g.s.log.some(l => /單挑/.test(l.msg)));
  fixed(0, () => C.attack(f.s, f.u, 6, 10, 'attack')); assert.equal(logs(), 1);
});
test('單挑落敗而氣力不足時，戰法改為普通攻擊', () => {
  const { s, u, e } = field(), auto = C.duelAuto; C.duelAuto = (_, d) => Object.assign(d, { over: true, win: 'b' });
  let r; try { r = fixed(0, () => C.attack(s, u, 6, 10, 'tactic')); } finally { C.duelAuto = auto; }
  assert.ok(r.ok); assert.doesNotMatch(r.msg, /【/); assert.ok(u.spirit >= 0 && u.acted && e.troops < 5000);
});
test('電腦會叫陣並完成單挑，每次單挑後戰局自洽', () => {
  let duels = 0, refused = 0; const s = C.newGame('chi', 11); s.player = 'none';
  C.onEvent = e => { if (e.t === 'refuse') refused++; if (e.t !== 'duel') return; duels++; assert.ok(e.rounds.length >= 1 && e.rounds.length <= 8); for (const id in e.left) assert.ok(e.left[id] > 0); assert.notEqual(e.a.f, e.b.f); };
  for (let m = 0; m < 200; m++) { s.over = null; AI.endTurn(s); s.officers.forEach(o => assert.ok(!o.hurt || (o.hurt >= 1 && o.hurt <= 3))); s.units.forEach(u => assert.ok(u.spirit >= 0 && u.spirit <= 100 && u.troops > 0 && !u.dared)); }
  assert.ok(duels > 0 && refused > 0, `${duels}/${refused}`);
});
