/* 電腦勢力測試 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/data.js'), C = require('../js/core.js'), AI = require('../js/ai.js');

// 每月檢查戰局是否自洽
function check(s, where) {
  const ok = (v, m) => assert.ok(v, `${where}：${m}`), int = (v, m) => ok(Number.isInteger(v) && v >= 0, `${m}=${v}`);
  const cells = new Set();
  s.units.forEach(u => {
    int(u.troops, '兵力'); ok(u.troops > 0, '空部隊'); int(u.food, '軍糧'); ok(u.spirit >= 0 && u.spirit <= 100, '氣力');
    ok(D.TERRAIN[s.map[u.r][u.q]].cost < 9, '部隊位於不可通行處'); ok(!C.cityAt(s, u.q, u.r), '部隊停在城池格');
    ok(!cells.has(u.q + ',' + u.r), '兩支部隊同格'); cells.add(u.q + ',' + u.r);
    ok(u.officers.length >= 1 && u.officers.length <= 3, '將領數'); u.officers.forEach(i => ok(s.officers[i].unit === u.id && s.officers[i].f === u.f, '將領歸屬'));
    ok(s.cities.some(c => c.f === u.f), '無城勢力仍有部隊');
  });
  s.cities.forEach(c => { int(c.troops, '守軍'); int(c.gold, '金'); int(c.food, '糧'); int(c.wall, '城防'); ok(c.wall <= c.wallMax, '城防上限'); ok(c.train >= 0 && c.train <= 100 && c.order >= 0 && c.order <= 100, '訓練或治安'); });
  s.officers.forEach(o => {
    ok(s.cities[o.city], '所在城'); if (o.unit !== null) ok(s.units.some(u => u.id === o.unit && u.officers.includes(o.id)), '幽靈部隊');
    if (o.captive !== null) ok(o.f === null && o.unit === null && o.city === o.captive, '俘虜狀態');
    if (o.f !== null && o.unit === null) ok(s.cities[o.city].f === o.f, `${o.name}滯留他國城池`);
  });
}
test('長局模擬：每月戰局自洽，且各局都有進展', () => {
  let captures = 0; C.onEvent = e => { if (e.t === 'capture') captures++; };
  try {
    for (let g = 0; g < 12; g++) {
      const s = C.newGame(['chi', 'qing', 'xuan', 'jin'][g % 4], g * 131 + 5);
      for (let m = 0; m < 120 && s.over !== 'lose'; m++) { s.cities.filter(c => c.f === s.player).forEach(c => AI.develop(s, c)); AI.endTurn(s); check(s, `局 ${g} 月 ${m}`); }
    }
  } finally { C.onEvent = null; }
  assert.ok(captures > 24, `攻陷 ${captures} 次`);
});
test('同種子的電腦行動可重現', () => {
  const run = () => { const s = C.newGame('jin', 99); for (let i = 0; i < 30; i++) AI.endTurn(s); return s; };
  assert.deepEqual(run(), run());
});
test('行軍途中不會誤入己方城池而解散', () => {
  const real = C.move, bad = []; let moves = 0;
  C.move = (s, u, q, r) => { const c = C.cityAt(s, q, r), g = s.cities[u.target]; moves++; if (c && g && g.f !== u.f) bad.push(`${c.name}→${g.name}`); return real(s, u, q, r); };
  try { for (let g = 0; g < 6; g++) { const s = C.newGame('chi', g * 7919 + 3); s.player = 'none'; s.over = null; for (let m = 0; m < 80; m++) { AI.endTurn(s); s.over = null; } } } finally { C.move = real; }
  assert.ok(moves > 500); assert.deepEqual(bad, []);
});
test('電腦不替玩家行動；中立城只操練', () => {
  const s = C.newGame('chi', 5), mine = JSON.stringify(s.cities.filter(c => c.f === 'chi').map(c => c.plots));
  AI.endTurn(s); assert.equal(s.units.filter(u => u.f === 'chi' || u.f === 'n').length, 0);
  assert.equal(JSON.stringify(s.cities.filter(c => c.f === 'chi').map(c => c.plots)), mine);
  assert.ok(s.cities.filter(c => c.f === 'n').every(c => c.train > 45)); assert.equal(s.turn, 1);
});
test('混亂的部隊停止一回合後恢復', () => {
  const s = C.newGame('chi', 5), c = s.cities[1], u = C.sortie(s, c, [5], 'spear', 3000).unit; u.target = 0; u.stun = 1; const at = [u.q, u.r];
  AI.unitTurn(s, u); assert.deepEqual([u.q, u.r], at); assert.equal(u.stun, 0); AI.unitTurn(s, u); assert.notDeepEqual([u.q, u.r], at);
  const p = C.sortie(s, s.cities[0], [0], 'spear', 2000).unit; p.stun = 1; AI.endTurn(s); assert.equal(p.stun, 0);
});
test('兵力不足的部隊撤回最近的己方城池', () => {
  const s = C.newGame('chi', 5), c = s.cities[1], u = C.sortie(s, c, [5], 'spear', 3000).unit; u.troops = 1000; u.target = 0;
  AI.unitTurn(s, u); assert.ok(!s.units.includes(u)); assert.equal(s.officers[5].city, 1);
});
test('委任內政：優先安定治安，並讓武將行動', () => {
  const s = C.newGame('chi', 5), c = s.cities[0]; c.order = 20; AI.develop(s, c);
  assert.ok(c.order > 20); assert.equal(C.idle(s, c).length, 0);
});
test('後方城池把兵力送往前線', () => {
  const s = C.newGame('chi', 5); s.cities.forEach(c => { if (c.name !== '恆春') { s.officers.filter(o => o.f === c.f && o.city === c.id).forEach(o => { o.f = 'qing'; }); c.f = 'qing'; } }); s.player = 'none';
  const a = s.cities[0]; a.troops = 9000; AI.factionTurn(s, 'qing'); assert.equal(a.troops <= 2000 + 4000, true);
  assert.ok(s.officers.some(o => o.name === '曹操' && o.city !== 0));
});
