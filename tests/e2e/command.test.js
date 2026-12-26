/* 內政、人事、調動與戰場指令 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, C } = require('./helper.js');
let app; before(async () => { app = await launch(); }); after(() => app.close());

// 台北城外對峙：我方曹操（11,6）與敵軍孫權（指定格）
function battle(type = 'spear', eq = 10, er = 6) {
  const s = C.newGame('chi', 3), u = C.sortie(s, s.cities[0], [0], type, 4000).unit, e = C.sortie(s, s.cities[1], [5], 'spear', 4000).unit;
  Object.assign(u, { q: 10, r: 5, spirit: 100 }); Object.assign(e, { q: eq, r: er }); s.map = s.map.map((row, r) => r >= 4 && r <= 7 ? row.slice(0, 8) + '....' + row.slice(12) : row); return { s, u, e };
}
const unit = async (g, id) => (await g.state()).units.find(u => u.id === id);

test('內政：徵兵、訓練、巡察、搜索', async () => {
  const s = C.newGame('chi', 3), g = await app.open(s), c = async () => (await g.state()).cities[0]; await g.city(0);
  await g.act('recruit'); assert.ok((await c()).troops > s.cities[0].troops);
  await g.act('drill'); assert.ok((await c()).train > 55);
  const o = (await c()).order; await g.act('patrol'); assert.ok((await c()).order > o);
  await g.act('search'); assert.equal((await g.state()).officers.filter(o => o.done).length, 4); await g.close();
});
test('建設、擴建與需二次確認的拆除；本城委任', async () => {
  const g = await app.open(C.newGame('chi', 3)), plot = async () => (await g.state()).cities[0].plots[2]; await g.city(0);
  await g.act('plot', 2); await g.act('build', 'academy'); assert.equal(await plot(), 'academy:1');
  await g.act('build', 'academy'); assert.equal(await plot(), 'academy:2');
  await g.act('demolish'); assert.equal(await plot(), 'academy:2'); await g.act('demolish'); assert.equal(await plot(), null);
  await g.act('auto'); assert.ok((await g.state()).officers.filter(o => o.f === 'chi' && o.city === 0).every(o => o.done)); await g.close();
});
test('人事：登用俘虜', async () => {
  const s = C.newGame('chi', 3), t = s.officers.find(o => o.name === '關羽'); Object.assign(t, { f: null, captive: 0, city: 0, loyal: 20 });
  // 找一個登用會成功的亂數種子
  const joins = seed => { const k = JSON.parse(JSON.stringify(s)); k.seed = seed; C.hire(k, k.cities[0], 0, t.id); return k.officers[t.id].f === 'chi'; };
  s.seed = 1; while (!joins(s.seed)) s.seed++;
  const g = await app.open(s); await g.city(0); await g.act('tab', 'people'); assert.match(await g.text('#panel'), /俘虜/); await g.act('who', 0); await g.act('hire', t.id);
  const o = (await g.state()).officers; assert.equal(o[0].done, true); assert.equal(o[t.id].f, 'chi'); assert.equal(o[t.id].captive, null); await g.close();
});
test('調動：選好的攜帶比例不會因點選武將而重設', async () => {
  const s = C.newGame('chi', 3), g = await app.open(s); await g.city(0); await g.act('tab', 'move');
  await g.page.selectOption('#ratio', '0'); await g.act('pick', 0); await g.act('pick', 1); assert.equal(await g.page.inputValue('#ratio'), '0');
  await g.act('transfer'); const n = await g.state(); assert.equal(n.cities[0].troops, s.cities[0].troops); assert.equal(n.cities[4].gold, s.cities[4].gold); assert.equal(n.officers[0].city, 4); assert.equal(n.officers[1].city, 4); await g.close();
});
test('出陣、行軍、回城', async () => {
  const s = C.newGame('chi', 3), g = await app.open(s), p = g.page; await g.city(0); await g.act('tab', 'war'); await g.act('type', 'horse'); await g.act('pick', 0); await g.act('pick', 1);
  await p.$eval('#troops', e => { e.value = 3000; e.dispatchEvent(new Event('input', { bubbles: true })); }); await g.act('deploy'); await g.hex(11, 3); await g.idle();
  let [u] = (await g.state()).units; assert.deepEqual([u.type, u.troops, u.q, u.r, u.officers], ['horse', 3000, 11, 3, [0, 1]]);
  await g.hex(10, 4); await g.idle(); u = (await g.state()).units[0]; assert.deepEqual([u.q, u.r, u.moved], [10, 4, true]);
  const n = await g.state(); n.units[0].moved = false; const h = await app.open(n); await h.unit(u.id); await h.hex(12, 3); await h.idle(); assert.equal((await h.state()).units.length, 0); assert.equal((await h.state()).cities[0].troops, s.cities[0].troops);
  await g.close(); await h.close();
});
for (const [mode, cost, check] of [['attack', -5, (a, b) => b.troops < a.troops], ['tactic', 20, (a, b) => b.troops < a.troops], ['fire', 30, null], ['confuse', 30, null]]) test(`戰場指令：${mode}`, async () => {
  const { s, u, e } = battle(); u.spirit = 80; const g = await app.open(s); await g.unit(u.id); assert.equal(await g.hidden('#actions'), false);
  await g.page.click(`#actions [data-m="${mode}"]`); assert.match(await g.text('#hint'), mode === 'attack' || mode === 'tactic' ? /預估殺傷/ : /成功率/);
  await g.hex(e.q, e.r); await g.idle(); const n = await unit(g, u.id), f = await unit(g, e.id); assert.equal(n.acted, true);
  const duel = (await g.state()).log.some(l => /一騎討|單挑/.test(l.msg)); if (!duel) assert.equal(80 - n.spirit, cost);
  if (check) assert.ok(check(e, f)); await g.close();
});
test('鼓舞；弓兵遠射；混亂部隊不可下令', async () => {
  const a = battle('bow', 9, 7), g = await app.open(Object.assign(a.s, { units: a.s.units.map(u => Object.assign(u, { spirit: 50 })) })); assert.equal(C.dist(a.u, a.e), 2);
  await g.unit(a.u.id); await g.page.click('#actions [data-m="rally"]'); await g.idle(); assert.equal((await unit(g, a.u.id)).spirit, 60); await g.close();
  const b = battle('bow', 9, 7), h = await app.open(b.s); await h.unit(b.u.id); await h.hex(9, 7); await h.idle(); assert.equal((await unit(h, b.u.id)).troops, 4000); assert.ok((await unit(h, b.e.id)).troops < 4000); await h.close();
  const c = battle(); c.u.stun = 1; const k = await app.open(c.s); await k.unit(c.u.id); assert.equal(await k.page.locator('#actions button:not(:disabled)').count(), 0); assert.match(await k.text('#panel'), /混亂/); await k.close();
});
test('攻陷城池並進駐', async () => {
  const s = C.newGame('chi', 3), c = s.cities[10], u = C.sortie(s, s.cities[0], [0], 'spear', 4000).unit, [q, r] = C.deployHexes(s, c)[0]; Object.assign(u, { q, r }); c.troops = 1; c.wall = 0;
  const g = await app.open(s); await g.unit(u.id); assert.match(await g.text('#hint'), /可攻陷/); await g.hex(c.q, c.r); await g.idle(); const n = await g.state(); assert.equal(n.cities[10].f, 'chi'); assert.equal(n.units.length, 0); assert.match(await g.text('#status'), /3\/9/); await g.close();
});
test('手機版面：面板、指令列與月份推進', async () => {
  const { s, u } = battle(), g = await app.open(s, { width: 390, height: 780 }), p = g.page; await g.city(0);
  const b = await p.locator('#panel').boundingBox(); assert.ok(b.width >= 389 && b.y >= 380); await g.act('drill');
  await g.act('close'); await g.unit(u.id); assert.equal(await g.hidden('#panel'), true); assert.equal(await p.locator('#actions button').count() >= 5, true);
  const a = await p.locator('#actions').boundingBox(); assert.ok(a.x >= 0 && a.x + a.width <= 390, `指令列超出畫面 ${a.x},${a.width}`);
  await p.click('#btn-end'); await p.waitForFunction(() => !document.getElementById('play').hidden || !document.getElementById('turn').hidden); if (!(await g.hidden('#play'))) await p.click('#btn-skip'); await g.idle(); assert.equal((await g.state()).turn, 1); await g.close();
});
