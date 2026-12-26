/* 單挑畫面測試 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, C } = require('./helper.js');
const AI = require('../../js/ai.js');
let app; before(async () => { app = await launch(); }); after(() => app.close());

// 典韋（我方）與太史慈相鄰；依 ok(戰局副本) 找出符合情境的亂數種子
function duel(ok, still = false) {
  const s = C.newGame('chi', 3), u = C.sortie(s, s.cities[0], [3], 'spear', 4000).unit, e = C.sortie(s, s.cities[1], [7], 'spear', 4000).unit;
  Object.assign(u, { q: 10, r: 5 }); Object.assign(e, { q: 10, r: 6, moved: still }); s.map = s.map.map((row, r) => r >= 4 && r <= 7 ? row.slice(0, 8) + '....' + row.slice(12) : row);
  const good = seed => { const k = JSON.parse(JSON.stringify(s)); k.seed = seed; return ok(k, k.units[0], k.units[1]); };
  s.seed = 1; while (!good(s.seed)) assert.ok(++s.seed < 2000, '找不到符合的種子'); return { s, u, e };
}
const accept = want => (k, u, e) => C.dare(k, u, e.q, e.r).accepted === want;
const openDare = async f => { const g = await app.open(f.s); await g.unit(f.u.id); await g.page.click('#actions [data-m="dare"]'); assert.match(await g.text('#hint'), /應戰率 \d+%，評估勝算 \d+%/); await g.hex(f.e.q, f.e.r); return g; };
const ready = (g, k) => g.page.waitForSelector(`#duel [data-k="${k}"]:not(:disabled)`, { timeout: 15000 });
const over = async g => { await ready(g, 'ok'); await g.page.click('#duel [data-k="ok"]'); await g.page.waitForFunction(() => document.getElementById('duel').hidden); await g.idle(); return g.state(); };

test('叫陣應戰：逐回合出招到分出結果並存檔', async () => {
  const f = duel(accept(true)), g = await openDare(f), p = g.page; await ready(g, 'strike');
  assert.equal(await p.isDisabled('#duel [data-k="finish"]'), true); await p.keyboard.press('Escape'); assert.equal(await g.hidden('#duel'), false);
  let n = 0; for (;;) { await p.waitForSelector('#duel [data-k="strike"]:not(:disabled), #duel [data-k="ok"]', { timeout: 15000 }); if (await p.$('#duel [data-k="ok"]')) break; assert.match(await g.text('#duel .tell'), /看破率 \d+%/); const fin = await p.$('#duel [data-k="finish"]:not(:disabled)'); await p.click(`#duel [data-k="${fin ? 'finish' : n % 3 === 0 ? 'focus' : 'strike'}"]`); n++; }
  assert.ok(n >= 1 && n <= 8); const s = await over(g); assert.match(s.log.at(-1).msg, /^單挑！/); assert.ok(!('duel' in s)); assert.equal(s.units[0].acted, true); await g.close();
});
test('單挑中撤退', async () => {
  const f = duel(accept(true)), g = await openDare(f); await ready(g, 'flee'); await g.page.click('#duel [data-k="flee"]'); const s = await over(g);
  assert.match(s.log.at(-1).msg, /撥馬而走/); assert.deepEqual([s.units[0].spirit, s.units[0].troops], [10, 3800]); await g.close();
});
for (const how of ['叫陣', '攻擊觸發']) test(`單挑中重新整理視為撤退：${how}`, async () => {
  const f = duel(how === '叫陣' ? accept(true) : (k, u, e) => C.duelTrigger(k, u, e)); let g;
  if (how === '叫陣') g = await openDare(f); else { g = await app.open(f.s); await g.unit(f.u.id); await g.hex(f.e.q, f.e.r); }
  await ready(g, 'flee'); await g.page.reload(); await g.ready();
  await g.page.waitForFunction(() => /撥馬而走/.test(document.getElementById('hint').textContent)); const s = await g.state();
  assert.match(s.log.at(-1).msg, /撥馬而走/); assert.equal(s.units[0].troops, 3800); assert.equal(s.units[0].spirit, how === '叫陣' ? 10 : 30); assert.ok(!('duel' in s));
  await g.page.reload(); await g.ready(); assert.equal((await g.state()).units[0].troops, 3800, '不重複扣損'); await g.close();
});
test('對手拒戰：本月不能再叫陣，但仍可攻擊', async () => {
  const f = duel(accept(false)), g = await openDare(f); await g.idle(); assert.equal(await g.hidden('#duel'), true); const s = await g.state();
  assert.match(s.log.at(-1).msg, /拒不應戰/); assert.equal(s.units[0].acted, false); assert.equal(await g.page.isDisabled('#actions [data-m="dare"]'), true); assert.equal(await g.page.isDisabled('#actions [data-m="attack"]'), false); await g.close();
});
test('一般攻擊觸發單挑，結束後繼續攻擊', async () => {
  const f = duel((k, u, e) => C.duelTrigger(k, u, e)), g = await app.open(f.s); await g.unit(f.u.id); await g.hex(f.e.q, f.e.r); await ready(g, 'flee'); await g.page.click('#duel [data-k="flee"]'); await over(g);
  const s = await g.state(); assert.ok(s.log.some(l => /單挑/.test(l.msg)) && s.log.some(l => /隊攻擊/.test(l.msg))); assert.equal(s.units[0].acted, true); await g.close();
});
test('負傷武將顯示標記且不能叫陣', async () => {
  const f = duel(() => true); f.s.officers[3].hurt = 2; const g = await app.open(f.s); await g.unit(f.u.id); assert.match(await g.text('#panel'), /負傷/); assert.match(await g.page.innerHTML('#panel'), /野戰時統率與武力八折/); assert.equal(await g.page.isDisabled('#actions [data-m="dare"]'), true); await g.close();
});
for (const how of ['看完', '略過單挑']) test(`諸侯回合觀戰：${how}`, async () => {
  const f = duel(k => { let hit = false; C.onEvent = e => { if (e.t === 'duel' && e.foe === 'chi') hit = true; }; try { AI.endTurn(k); } finally { C.onEvent = null; } return hit; }, true);
  const want = JSON.parse(JSON.stringify(f.s)); AI.endTurn(want);
  const g = await app.open(f.s), p = g.page; await p.click('#btn-end'); await p.waitForFunction(() => !document.getElementById('duel').hidden, null, { timeout: 30000 });
  if (how === '略過單挑') await p.click('#duel [data-k="skip"]');
  await p.waitForFunction(() => document.getElementById('duel').hidden, null, { timeout: 20000 }); if (!(await g.hidden('#play'))) await p.click('#btn-skip', { timeout: 2000 }).catch(() => {}); // 可能剛好播完
  await g.idle(); assert.deepEqual(await g.state(), want, '畫面結果與規則引擎一致'); await g.close();
});
test('手機版面：單挑指令不超出畫面', async () => {
  const f = duel(accept(true)), g = await app.open(f.s, { width: 390, height: 780 }); await g.unit(f.u.id); await g.page.click('#actions [data-m="dare"]'); await g.hex(f.e.q, f.e.r); await ready(g, 'flee');
  for (const b of await g.page.locator('#duel button, #duel .card').all()) { const r = await b.boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= 391 && r.y >= 0 && r.y + r.height <= 781, JSON.stringify(r)); }
  await g.page.click('#duel [data-k="flee"]'); await over(g); await g.close();
});
