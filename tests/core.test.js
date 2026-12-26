/* 規則引擎測試 */
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/data.js'), C = require('../js/core.js');

const game = (f = 'chi', seed = 7) => C.newGame(f, seed);
const byName = (s, n) => s.officers.find(o => o.name === n);
const city = (s, n) => s.cities.find(c => c.name === n);
// 直接在指定格放一支部隊，略過出陣流程
function put(s, name, type, q, r, opt = {}) {
  const o = byName(s, name), id = s.nextId++;
  const u = { id, f: opt.f || o.f, type, officers: [o.id], troops: 5000, food: 6000, train: 60, spirit: 70, smith: 0, q, r, moved: false, acted: false, stun: 0, home: o.city, target: null, ...opt };
  o.unit = id; o.f = u.f; s.units.push(u); return u;
}
// 固定亂數：v 為 0 時機率事件必成，接近 1 時必敗
function fixed(v, fn) { const r = C.rand; C.rand = () => v; try { return fn(); } finally { C.rand = r; } }
afterEach(() => { C.onEvent = null; });

/* ---------- 資料 ---------- */
test('資料：地圖尺寸、地形代碼、城池位置與武將欄位皆有效', () => {
  assert.equal(D.MAP.length, D.H);
  D.MAP.forEach(row => { assert.equal(row.length, D.W); for (const t of row) assert.ok(D.TERRAIN[t], t); });
  D.CITIES.forEach(([n, q, r, f]) => { assert.ok(q >= 0 && q < D.W && r >= 0 && r < D.H, n); assert.ok(D.FACTIONS[f], n); });
  const cities = D.CITIES.map(c => c[0]);
  assert.equal(new Set(D.OFFICERS.map(o => o[0])).size, D.OFFICERS.length);
  D.OFFICERS.forEach(([n, , , , , skill, at]) => { assert.ok(D.SKILLS[skill], n); assert.ok(at === '' || D.FACTIONS[at] || cities.includes(at), n); });
  Object.entries(D.FACTIONS).filter(([f]) => f !== 'n').forEach(([, F]) => assert.ok(D.OFFICERS.some(o => o[0] === F.ruler)));
});
test('地圖：所有城池以陸路互通，把城池視為障礙時仍不切斷', () => {
  const s = game(), key = (q, r) => q + ',' + r, seen = new Set(), all = [];
  for (let r = 0; r < D.H; r++) for (let q = 0; q < D.W; q++) if (D.TERRAIN[s.map[r][q]].cost < 9 && !C.cityAt(s, q, r)) all.push([q, r]);
  const open = [all[0]]; seen.add(key(...all[0]));
  while (open.length) for (const [q, r] of C.neighbors(...open.pop())) if (D.TERRAIN[s.map[r][q]].cost < 9 && !C.cityAt(s, q, r) && !seen.has(key(q, r))) { seen.add(key(q, r)); open.push([q, r]); }
  assert.equal(seen.size, all.length);
  s.cities.forEach(c => assert.ok(C.deployHexes(s, c).length >= 3, c.name));
});
test('六角格：鄰格距離為 1、互為鄰格，距離對稱', () => {
  for (const [q, r] of [[0, 0], [5, 6], [5, 7], [17, 36], [0, 35]]) for (const [x, y] of C.neighbors(q, r)) {
    assert.equal(C.dist({ q, r }, { q: x, r: y }), 1);
    assert.ok(C.neighbors(x, y).some(([a, b]) => a === q && b === r));
  }
  assert.equal(C.neighbors(5, 6).length, 6);
  assert.equal(C.dist({ q: 2, r: 3 }, { q: 9, r: 20 }), C.dist({ q: 9, r: 20 }, { q: 2, r: 3 }));
});

/* ---------- 開局 ---------- */
test('開局：同種子結果相同，四方各有主公，在野武將不屬任何勢力', () => {
  assert.deepEqual(game('xuan', 42), game('xuan', 42));
  const s = game();
  for (const f of ['chi', 'qing', 'xuan', 'jin']) assert.equal(byName(s, D.FACTIONS[f].ruler).f, f);
  assert.equal(byName(s, '龐統').f, null);
  assert.equal(C.date(s), '蒼嵐 201 年 1 月');
  s.turn = 12; assert.equal(C.date(s), '蒼嵐 202 年 1 月');
});
test('紀錄最多保留 120 筆', () => { const s = game(); for (let i = 0; i < 200; i++) C.log(s, 'x' + i); assert.equal(s.log.length, 120); assert.equal(s.log.at(-1).msg, 'x199'); });

/* ---------- 內政 ---------- */
test('建設：扣款、升級、上限、築城減價與拒絕條件', () => {
  const s = game('xuan'), c = s.cities[2], yue = byName(s, '黃月英'), zhang = byName(s, '張飛');
  c.gold = 10000;
  assert.equal(C.buildCost(s, c, 2, 'smith', yue), 450);
  assert.equal(C.buildCost(s, c, 2, 'smith', zhang), 600);
  assert.ok(C.build(s, c, yue.id, 2, 'smith').ok);
  assert.equal(c.gold, 9550); assert.equal(c.plots[2], 'smith:1');
  assert.equal(C.build(s, c, yue.id, 3, 'farm').ok, false, '已行動');
  assert.equal(C.build(s, c, zhang.id, 2, 'farm').ok, false, '已有其他設施');
  assert.ok(C.build(s, c, zhang.id, 2, 'smith').ok); assert.equal(c.plots[2], 'smith:2'); assert.equal(c.gold, 8350);
  c.plots[2] = 'smith:3'; assert.equal(C.build(s, c, byName(s, '關羽').id, 2, 'smith').ok, false, '已滿級');
  c.gold = 0; assert.equal(C.build(s, c, byName(s, '關羽').id, 3, 'farm').ok, false, '金不足');
  assert.ok(C.demolish(s, c, 2).ok); assert.equal(c.plots[2], null); assert.equal(C.demolish(s, c, 2).ok, false);
});
test('設施相鄰產出 +20%，換行不算相鄰', () => {
  const plots = a => ({ plots: Array.from({ length: 9 }, (_, i) => a[i] || null) });
  assert.ok(Math.abs(C.plotYield(plots({ 0: 'farm:1', 1: 'farm:2' }), 'farm') - 3.6) < 1e-9);
  assert.equal(C.plotYield(plots({ 2: 'farm:1', 3: 'farm:1' }), 'farm'), 2);
  assert.equal(C.bLevel(plots({ 2: 'farm:1', 3: 'farm:3' }), 'farm'), 4);
});
test('收入：吳金、袁糧、商才、農政加成', () => {
  const s = game(), c = s.cities[0]; s.officers.forEach(o => { if (o.city === 0) o.city = 4; });
  const base = C.income(s, c);
  c.f = 'qing'; assert.ok(Math.abs(C.income(s, c).gold / base.gold - 1.15) < 0.01);
  c.f = 'jin'; assert.ok(Math.abs(C.income(s, c).food / base.food - 1.15) < 0.01);
  c.f = 'chi'; const o = byName(s, '夏侯惇'); o.city = 0;
  o.skill = '猛將'; const plain = C.income(s, c);
  o.skill = '商才'; assert.ok(Math.abs(C.income(s, c).gold / plain.gold - 1.15) < 0.01);
  o.skill = '農政'; assert.ok(Math.abs(C.income(s, c).food / plain.food - 1.15) < 0.01);
});
test('徵兵：兵力、金、治安與平均訓練；治安過低時拒絕', () => {
  const s = game(), c = s.cities[0], o = byName(s, '曹操'), before = { ...c };
  const n = Math.round((800 + o.lead * 10) * 1.25 * 0.8);
  assert.ok(C.recruit(s, c, o.id).ok);
  assert.equal(c.troops, before.troops + n); assert.equal(c.gold, before.gold - 300); assert.equal(c.order, 72);
  assert.equal(c.train, Math.round((60 * before.troops + 30 * n) / c.troops));
  c.order = 29; assert.equal(C.recruit(s, c, byName(s, '典韋').id).ok, false);
  c.order = 80; c.gold = 299; assert.equal(C.recruit(s, c, byName(s, '典韋').id).ok, false);
});
test('訓練：練兵加倍且不超過 100', () => {
  const s = game('jin'), c = s.cities[3], shao = byName(s, '袁紹');
  C.drill(s, c, shao.id); assert.equal(c.train, 60 + Math.round((5 + shao.lead / 8) * 2));
  c.train = 99; C.drill(s, c, byName(s, '顏良').id); assert.equal(c.train, 100);
  assert.equal(C.drill(s, c, byName(s, '文醜').id).ok, false); assert.equal(byName(s, '文醜').done, false);
});
test('巡察：治安與城防皆不超過上限，築城修繕加倍', () => {
  const s = game('xuan'), c = s.cities[2], o = byName(s, '黃月英'); c.wall = 1000; c.order = 99;
  C.patrol(s, c, o.id); assert.equal(c.order, 100); assert.equal(c.wall, 1000 + (150 + o.pol * 2) * 2);
  c.wall = c.wallMax - 1; C.patrol(s, c, byName(s, '關羽').id); assert.equal(c.wall, c.wallMax);
});
test('搜索與登用在野武將；書院提升搜索成功率', () => {
  const s = game(), c = s.cities[0], t = byName(s, '龐統'); t.city = 0;
  s.officers.filter(o => o.f === null && o !== t).forEach(o => { o.city = 5; });
  assert.equal(C.hire(s, c, byName(s, '曹操').id, t.id).ok, false, '尚未尋得');
  const o = byName(s, '夏侯惇'), p = 0.35 + o.int / 250 + 0.05; // 略高於無書院時的機率
  fixed(p, () => C.search(s, c, o.id)); assert.equal(t.found, false);
  o.done = false; c.plots[2] = 'academy:1';
  fixed(p, () => C.search(s, c, o.id)); assert.equal(t.found, true);
  fixed(0.99, () => C.hire(s, c, byName(s, '曹操').id, t.id)); assert.equal(t.f, null);
  fixed(0, () => C.hire(s, c, byName(s, '荀彧').id, t.id));
  assert.equal(t.f, 'chi'); assert.equal(t.done, true); assert.equal(C.freeFound(s, c).length, 0);
});
test('登用俘虜：失敗會降低忠誠並提高下次機率，仁德加成', () => {
  const s = game(), c = s.cities[0], t = byName(s, '關羽'), o = byName(s, '曹操');
  Object.assign(t, { f: null, captive: 0, city: 0 });
  const p = C.hireChance(s, c, o, t); fixed(0.99, () => C.hire(s, c, o.id, t.id));
  assert.equal(t.loyal, 78); assert.ok(C.hireChance(s, c, o, t) > p);
  assert.ok(C.hireChance(s, c, { ...o, skill: '仁德' }, t) > C.hireChance(s, c, o, t));
  fixed(0, () => C.hire(s, c, byName(s, '郭嘉').id, t.id)); assert.equal(t.f, 'chi'); assert.equal(t.captive, null);
});
test('調動：總量守恆、只能到己方其他城、不能用已行動武將', () => {
  const s = game(), a = s.cities[0], b = s.cities[4], o = byName(s, '曹操');
  const sum = k => a[k] + b[k], was = ['troops', 'gold', 'food'].map(sum);
  assert.ok(C.transfer(s, a, b, [o.id], a.troops * 0.5, a.gold * 0.5, a.food * 0.5).ok);
  assert.deepEqual(['troops', 'gold', 'food'].map(sum), was);
  assert.equal(o.city, 4); assert.equal(o.done, true);
  assert.equal(C.transfer(s, b, a, [o.id], 1, 0, 0).ok, false);
  const p = byName(s, '典韋');
  assert.equal(C.transfer(s, a, a, [p.id], 1, 0, 0).ok, false); assert.equal(C.transfer(s, a, s.cities[1], [p.id], 1, 0, 0).ok, false); assert.equal(C.transfer(s, a, b, [], 1, 0, 0).ok, false);
});

/* ---------- 出征與移動 ---------- */
test('出陣：扣除兵糧與金、武將離城；不合條件時拒絕', () => {
  const s = game(), c = s.cities[0], cao = byName(s, '曹操'), dian = byName(s, '典韋'), was = { ...c };
  assert.equal(C.sortie(s, c, [], 'spear', 2000).ok, false);
  assert.equal(C.sortie(s, c, [cao.id], 'spear', 999).ok, false);
  assert.equal(C.sortie(s, c, [cao.id], 'spear', c.troops + 1).ok, false);
  c.troops = 50000; assert.equal(C.sortie(s, c, [cao.id], 'spear', C.capacity(s, [cao.id]) + 1).ok, false); c.troops = was.troops;
  c.gold = 499; assert.equal(C.sortie(s, c, [cao.id], 'siege', 2000).ok, false); c.gold = was.gold;
  c.food = 100; assert.equal(C.sortie(s, c, [cao.id], 'spear', 2000).ok, false); c.food = was.food;
  const res = C.sortie(s, c, [cao.id, dian.id], 'siege', 3000); assert.ok(res.ok);
  assert.equal(c.troops, was.troops - 3000); assert.equal(c.gold, was.gold - 500); assert.equal(c.food, was.food - 3600);
  assert.equal(cao.unit, res.unit.id); assert.equal(C.officersIn(s, 0, 'chi').includes(cao), false);
  assert.equal(C.sortie(s, c, [cao.id], 'spear', 1000).ok, false, '已在外');
});
test('移動：遵守移動力、敵軍鄰格停止、不可穿越敵城', () => {
  const s = game('jin'); s.map = Array.from({ length: D.H }, () => '.'.repeat(D.W)); s.cities.forEach((c, i) => { c.q = i; c.r = 36; });
  const u = put(s, '顏良', 'spear', 5, 10);
  assert.equal(Math.max(...[...C.reach(s, u).values()].map(n => n.cost)), 5); assert.ok(C.reach(s, u).has('10,10'));
  put(s, '張飛', 'spear', 7, 11);
  assert.ok(C.reach(s, u).has('7,10')); assert.ok(!C.reach(s, u).has('7,11'), '不能進敵軍格');
  assert.ok(C.reach(s, u).get('8,10') === undefined || C.reach(s, u).get('8,10').cost > 3, '敵軍鄰格不能直接穿過');
  s.cities[0].q = 4; s.cities[0].r = 10; assert.ok(!C.reach(s, u).has('4,10'));
  assert.ok(C.move(s, u, 6, 9).ok); assert.equal(C.move(s, u, 6, 8).ok, false, '每月一次');
  u.moved = false; u.stun = 1; assert.equal(C.move(s, u, 6, 8).ok, false, '混亂');
});
test('回城：兵糧與兵力併入，部隊解散', () => {
  const s = game(), c = s.cities[0], was = { ...c }, u = C.sortie(s, c, [0], 'spear', 3000).unit;
  const res = C.move(s, u, c.q, c.r); assert.ok(res.entered);
  assert.equal(c.troops, was.troops); assert.equal(c.food, was.food); assert.equal(s.units.length, 0); assert.equal(s.officers[0].unit, null);
});

/* ---------- 戰鬥 ---------- */
// 平地對峙：避開城池
function duelField(a, b, ta = 'spear', tb = 'spear', bq = 6) {
  const s = game('chi'); s.map = Array.from({ length: D.H }, () => '.'.repeat(D.W)); s.cities.forEach((c, i) => { c.q = i; c.r = 36; });
  return { s, u: put(s, a, ta, 5, 10), e: put(s, b, tb, bq, 10) };
}
const strike = (o, kind = 'attack') => fixed(0.5, () => C.attack(o.s, o.u, o.e.q, o.e.r, kind));
test('攻擊：雙方折損、只能行動一次、射程與氣力限制', () => {
  const f = duelField('曹操', '孫權'); assert.ok(strike(f).ok);
  assert.ok(f.e.troops < 5000 && f.u.troops < 5000); assert.equal(f.u.spirit, 75); assert.equal(strike(f).ok, false);
  const far = duelField('曹操', '孫權', 'spear', 'spear', 7); assert.equal(strike(far).ok, false);
  const weak = duelField('曹操', '孫權'); weak.u.spirit = 24; assert.equal(strike(weak, 'tactic').ok, false); assert.equal(weak.u.acted, false);
});
test('相剋、地形、特技與勢力加成皆符合說明', () => {
  const loss = (fn, ta = 'spear', tb = 'bow', kind) => { const f = duelField('夏侯惇', '孫權', ta, tb); f.s.officers.forEach(o => { o.skill = '仁德'; }); if (fn) fn(f); strike(f, kind); return 5000 - f.e.troops; };
  const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}：${a}`);
  const base = loss();
  near(loss(null, 'spear', 'horse') / base, 1.3, '槍剋騎');
  near(loss(f => { f.s.map = f.s.map.map(r => r.replace(/./g, 'f')); }) / base, 0.85, '森林');
  near(loss(f => { f.s.map = f.s.map.map(r => r.replace(/./g, 'r')); }) / base, 1.25, '渡河');
  near(loss(f => { f.s.officers[f.e.officers[0]].skill = '鐵壁'; }) / base, 0.85, '鐵壁');
  near(loss(f => { f.e.f = 'xuan'; }) / base, 0.85, '蜀減傷');
  near(loss(f => { f.s.officers[f.u.officers[0]].skill = '猛將'; }, 'spear', 'bow', 'tactic') / loss(null, 'spear', 'bow', 'tactic'), 1.25, '猛將');
  near(loss(f => { f.s.officers[f.u.officers[0]].skill = '神射'; }, 'bow', 'bow') / loss(null, 'bow', 'bow'), 1.2, '神射');
  near(loss(f => { f.s.officers[f.u.officers[0]].skill = '騎神'; }, 'horse', 'horse') / loss(null, 'horse', 'horse'), 1.2, '騎神');
  near(loss(null, 'horse', 'horse') / loss(f => { f.u.f = 'jin'; }, 'horse', 'horse'), 1.1, '魏騎兵');
  near(loss(f => { f.u.smith = 2; }) / base, 1.1, '冶坊');
});
test('遠程攻擊不受近戰部隊反擊', () => { const f = duelField('曹操', '孫權', 'bow', 'spear', 7); strike(f); assert.equal(f.u.troops, 5000); assert.ok(f.e.troops < 5000); });
test('突擊削減氣力；突刺逼退敵軍且不進入城池或他軍', () => {
  const h = duelField('曹操', '孫權', 'horse'); strike(h, 'tactic'); assert.equal(h.e.spirit, 40);
  const p = duelField('曹操', '孫權'); strike(p, 'tactic'); assert.equal(C.dist(p.u, p.e), 2);
});
test('亂射波及相鄰敵軍，且演出事件附上每支部隊的剩餘兵力', () => {
  const f = duelField('曹操', '孫權', 'bow', 'spear', 7), w = put(f.s, '陸遜', 'spear', 8, 10), ally = put(f.s, '典韋', 'spear', 7, 11), evs = [];
  C.onEvent = e => evs.push(e); strike(f, 'tactic');
  assert.ok(w.troops < 5000); assert.equal(ally.troops, 5000);
  const a = evs.find(e => e.t === 'attack'); assert.equal(a.left[f.e.id], f.e.troops); assert.equal(a.left[w.id], w.troops);
});
test('部隊潰滅：移除部隊，武將被俘或退回己方城池', () => {
  for (const [roll, caught] of [[0, true], [0.99, false]]) {
    const f = duelField('曹操', '孫權'); f.e.troops = 1;
    fixed(roll, () => C.attack(f.s, f.u, 6, 10, 'attack'));
    const o = byName(f.s, '孫權'); assert.ok(!f.s.units.includes(f.e)); assert.equal(o.unit, null);
    assert.equal(o.captive !== null, caught); assert.equal(o.f, caught ? null : 'qing');
    assert.equal(f.s.cities[o.city].f, caught ? 'chi' : 'qing');
  }
});
test('攻城：城防與守軍下降，守軍歸零即陷落並由攻方進駐', () => {
  const s = game(), c = city(s, '宜蘭'), [q, r] = C.deployHexes(s, c)[0], u = put(s, '曹操', 'spear', q, r), cap = s.officers.find(o => o.name === '黃忠');
  Object.assign(cap, { f: null, captive: c.id, city: c.id });
  fixed(0.5, () => C.attack(s, u, c.q, c.r, 'attack')); assert.ok(c.troops < 6000 && c.wall < 1800); assert.equal(c.f, 'n');
  u.acted = false; c.troops = 1; const left = u.troops, res = fixed(0.99, () => C.attack(s, u, c.q, c.r, 'attack'));
  assert.ok(res.captured); assert.equal(c.f, 'chi'); assert.equal(c.troops, left); assert.equal(s.units.length, 0); assert.equal(s.officers[0].city, c.id);
  assert.equal(cap.captive, null); assert.ok(cap.found, '城中俘虜獲釋，可登用');
  assert.ok(s.officers.filter(o => o.f === 'n').every(o => s.cities[o.city].f === 'n'));
});
test('城防歸零且守軍不足 1000 即陷落', () => {
  const s = game(), c = city(s, '宜蘭'), [q, r] = C.deployHexes(s, c)[0], u = put(s, '曹操', 'spear', q, r, { troops: 100 });
  c.troops = 999; c.wall = 0; assert.ok(fixed(0.5, () => C.attack(s, u, c.q, c.r, 'attack')).captured);
});
test('失去最後一城：勢力覆滅、部隊解散；玩家覆滅即敗北', () => {
  const s = game('qing'); s.cities.forEach(c => { if (c.f === 'qing' && c.id !== 1) c.f = 'chi'; });
  const c = s.cities[1], [q, r] = C.deployHexes(s, c)[0], u = put(s, '曹操', 'spear', q, r), e = put(s, '太史慈', 'spear', 8, 26); c.troops = 1;
  fixed(0.99, () => C.attack(s, u, c.q, c.r, 'attack'));
  assert.ok(!s.units.includes(e)); assert.equal(s.officers.filter(o => o.f === 'qing').length, 0); assert.equal(C.alive(s, 'qing'), false); assert.equal(s.over, 'lose');
});
test('取得 9 城獲勝，且只觸發一次', () => {
  const s = game(); s.cities.forEach((c, i) => { if (i < 8) c.f = 'chi'; else c.f = 'jin'; });
  C.checkEnd(s); assert.equal(s.over, null); s.cities[8].f = 'chi'; C.checkEnd(s); assert.equal(s.over, 'win');
  s.over = null; C.checkEnd(s); assert.equal(s.over, null);
});
test('預估傷害不改動戰局，也不發出演出事件', () => {
  const f = duelField('曹操', '孫權'), was = JSON.stringify(f.s); let n = 0; const hook = () => { n++; }; C.onEvent = hook;
  const p = C.forecast(f.s, f.u, 6, 10, 'attack'); assert.ok(p.deal > 0 && p.take > 0 && !p.captured);
  assert.equal(JSON.stringify(f.s), was); assert.equal(n, 0); assert.equal(C.onEvent, hook);
});

/* ---------- 計略 ---------- */
test('計略機率：鬼謀、火神、森林加成，淺灘不能用火', () => {
  const { s, u, e } = duelField('夏侯惇', '孫權'), o = s.officers[u.officers[0]]; o.int = 81; o.skill = '仁德';
  const p = k => +C.schemeChance(s, u, e, k).toFixed(4), all = t => { s.map = s.map.map(r => r.replace(/./g, t)); };
  assert.equal(p('fire'), 0.45); o.skill = '鬼謀'; assert.equal(p('confuse'), 0.65); o.skill = '火神'; assert.equal(p('fire'), 0.7); assert.equal(p('confuse'), 0.45);
  all('f'); assert.equal(p('fire'), 0.85); all('r'); assert.equal(p('fire'), 0);
});
test('火計：燃燒兩個月後熄滅，只傷敵軍', () => {
  const { s, u, e } = duelField('周瑜', '曹操', 'spear', 'spear', 7); e.food = u.food = 99999;
  assert.ok(fixed(0, () => C.scheme(s, u, 'fire', 7, 10)).ok);
  const seen = [e.troops]; assert.ok(seen[0] < 5000); assert.equal(u.spirit, 40);
  for (let i = 0; i < 3; i++) { fixed(0.99, () => C.endMonth(s)); seen.push(e.troops); }
  assert.ok(seen[1] < seen[0] && seen[2] < seen[1]); assert.equal(seen[3], seen[2]); assert.equal(s.fires.length, 0); assert.equal(u.troops, 5000);
});
test('擾亂使敵軍無法行動；失敗仍耗氣力；鼓舞提升友軍氣力', () => {
  const a = duelField('曹操', '孫權'); fixed(0, () => C.scheme(a.s, a.u, 'confuse', 6, 10)); assert.equal(a.e.stun, 1); assert.equal(C.attack(a.s, a.e, 5, 10, 'attack').ok, false);
  const b = duelField('曹操', '孫權'); fixed(0.99, () => C.scheme(b.s, b.u, 'confuse', 6, 10)); assert.equal(b.e.stun, 0); assert.equal(b.u.spirit, 40); assert.equal(b.u.acted, true);
  const c = duelField('曹操', '典韋'); assert.ok(C.scheme(c.s, c.u, 'rally').ok); assert.equal(c.u.spirit, 80); assert.equal(c.e.spirit, 95);
  assert.equal(C.scheme(c.s, c.e, 'fire', 5, 10).ok, false, '不可對友軍');
});

/* ---------- 月末 ---------- */
test('斷糧：顯示可撐 N 個月就能撐滿 N 個月', () => {
  const s = game(), u = C.sortie(s, s.cities[0], [0], 'spear', 5000).unit, months = Math.floor(u.food / (u.troops * 0.2));
  assert.equal(months, 6);
  for (let i = 0; i < months; i++) { C.endMonth(s); assert.equal(u.troops, 5000, `第 ${i + 1} 個月`); }
  C.endMonth(s); assert.equal(u.troops, 5000 - 750 - 200);
});
test('月末：重設行動、回復氣力、城池斷糧減員', () => {
  const s = game(), c = s.cities[0], u = put(s, '曹操', 'spear', 11, 5, { moved: true, acted: true, spirit: 95 }); s.officers[1].done = true; c.food = 0; c.troops = 100000;
  C.endMonth(s); assert.equal(u.moved || u.acted, false); assert.equal(u.spirit, 100); assert.equal(s.officers[1].done, false); assert.equal(s.turn, 1);
  assert.equal(c.troops, 85000); assert.equal(c.food, 0); assert.equal(c.order, 72);
});
test('季度事件：豐收、蝗災、疫病', () => {
  const run = e => { const s = game(); s.turn = 2; const c = s.cities[0], r = C.rand, seq = [0, 0, e]; C.rand = () => seq.shift() ?? 0; try { const t = JSON.parse(JSON.stringify(s)); C.endMonth(s); return [c, C.income(t, t.cities[0]), t.cities[0], s.log.at(-1).msg]; } finally { C.rand = r; } };
  let [c, inc, was, msg] = run(0); assert.match(msg, /豐收/); assert.equal(c.food, was.food + inc.food - inc.upkeep + 6000);
  [c, inc, was, msg] = run(0.4); assert.match(msg, /蝗災/); assert.equal(c.food, Math.round((was.food + inc.food - inc.upkeep) * 0.7));
  [c, inc, was, msg] = run(0.9); assert.match(msg, /疫病/); assert.equal(c.troops, Math.round(was.troops * 0.9));
});

/* ---------- 舊存檔 ---------- */
test('舊存檔升級：版本 3 只換武將，更舊者換地圖並召回部隊', () => {
  const now = game(); assert.equal(C.upgrade(now), now);
  const v3 = game(); v3.mv = 3; v3.officers[0].name = '舊名'; put(v3, '夏侯惇', 'spear', 11, 5); C.upgrade(v3);
  assert.equal(v3.officers[0].name, '曹操'); assert.equal(v3.units.length, 1); assert.equal(v3.mv, 4);
  for (const mv of [undefined, 2]) {
    const old = game(); old.mv = mv; old.map = ['.']; old.fires = [{ q: 1, r: 1, turns: 1 }]; old.cities.forEach(c => { c.name = '舊'; c.q = c.r = 1; }); put(old, '曹操', 'spear', 20, 3);
    C.upgrade(old); assert.equal(old.units.length, 0); assert.equal(old.officers[0].unit, null); assert.equal(old.cities[0].name, '台北'); assert.equal(old.map.length, D.H); assert.equal(old.fires.length, 0);
  }
});
