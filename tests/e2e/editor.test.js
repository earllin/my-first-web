/* 能力編輯器：改數值、拉滿、還原、取消、存檔 */
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { C, launch } = require('./helper.js');
let app; before(async () => { app = await launch(); }); after(() => app.close());
const at = (s, n) => s.officers.find(o => o.name === n);
test('能力編輯器：修改立即存檔，重新整理後仍在，可還原', async () => {
  const g = await app.open(C.newGame('xuan', 3)), p = g.page, was = at(await g.state(), '關羽');
  const open = async () => { await p.click('#btn-officers'); await p.click('#dialog [data-edit]'); await p.click('#edt .e-who button:text-is("關羽")'); };
  const val = async () => { const o = at(await g.state(), '關羽'); return [o.lead, o.war, o.int, o.pol, o.skill]; };
  const orig = [was.lead, was.war, was.int, was.pol, was.skill];
  await open(); await p.fill('#edt input[type=number][aria-label="武力"]', '999'); await p.keyboard.press('Tab'); assert.equal((await val())[1], 150, '超過上限要收斂');
  await p.selectOption('#edt select', '鬼謀'); assert.equal((await val())[4], '鬼謀');
  await p.click('#edt :text-is("取消修改")'); assert.deepEqual(await val(), orig);
  await p.click('#edt :text-is("全部拉滿")'); assert.deepEqual(await val(), [150, 150, 150, 150, was.skill]);
  await p.keyboard.press('Escape'); assert.equal(await p.$('#edt'), null); assert.match(await g.text('#dialog'), /武150/);
  await p.reload(); await g.ready(); assert.deepEqual((await val()).slice(0, 4), [150, 150, 150, 150]);
  await open(); await p.click('#edt :text-is("還原預設")'); assert.deepEqual(await val(), orig); await p.click('#edt :text-is("完成")'); await g.close();
});
