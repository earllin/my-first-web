/* 開局、對話框、存檔與回合流程 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { launch, C } = require('./helper.js');
let app; before(async () => { app = await launch(); }); after(() => app.close());
const won = () => { const s = C.newGame('chi', 3); C.sortie(s, s.cities[0], [1], 'spear', 3000); s.cities.forEach((c, i) => { if (i < 9 && c.f !== 'chi') { s.officers.forEach(o => { if (o.city === c.id && o.unit === null) o.f = null; }); c.f = 'chi'; } }); s.over = 'win'; s.won = true; return s; };

test('首次開啟：必須選勢力，四方皆可開局並存檔', async () => {
  const g = await app.open();
  await g.page.keyboard.press('Escape'); assert.equal(await g.hidden('#modal'), false);
  assert.equal(await g.page.locator('.pick button').count(), 4); assert.equal(await g.state(), null);
  for (const f of ['chi', 'qing', 'xuan', 'jin']) {
    if (await g.hidden('#modal')) await g.page.click('#btn-new');
    await g.page.click(`[data-f="${f}"]`); assert.equal((await g.state()).player, f); assert.match(await g.text('#status'), /201 年 1 月/);
  }
  await g.close();
});
test('說明、武將、形勢、音效、返回戰局與鍵盤', async () => {
  const g = await app.open(C.newGame('xuan', 3)), p = g.page;
  await p.click('#btn-help'); assert.match(await g.text('#dialog'), /怎麼玩/); await p.click('#dialog button'); assert.equal(await g.hidden('#modal'), true);
  await p.click('#btn-officers'); assert.equal(await p.locator('#dialog .person').count(), 7); await p.keyboard.press('Escape'); assert.equal(await g.hidden('#modal'), true);
  await p.click('#btn-home'); assert.match(await g.text('#panel'), /天下形勢/); await p.keyboard.press('Escape'); assert.equal(await g.hidden('#panel'), true);
  const snd = await g.text('#btn-sound'); await p.click('#btn-sound'); assert.notEqual(await g.text('#btn-sound'), snd);
  await p.click('#btn-new'); await p.click('text=返回目前戰局'); assert.equal((await g.state()).player, 'xuan');
  const v = () => p.evaluate(() => window.Scene3D.view()), a = await v(); await p.keyboard.press('ArrowRight'); await p.mouse.move(500, 350); await p.mouse.wheel(0, 100);
  await p.waitForFunction(d => window.Scene3D.view().dist > d, a.dist); assert.ok((await v()).x > a.x);
  await p.click('#mini', { position: { x: 50, y: 20 } }); assert.ok((await v()).z < 15);
  await g.close();
});
test('全部委任、下一個待命、結束本月、加速與略過；重載後進度保留', async () => {
  const g = await app.open(C.newGame('chi', 3)), p = g.page;
  await p.click('#btn-next'); assert.match(await g.text('#panel h2'), /台北/);
  await p.click('#btn-auto'); let s = await g.state(); assert.ok(s.officers.filter(o => o.f === 'chi').every(o => o.done)); assert.equal(await p.isDisabled('#btn-auto'), true);
  for (let m = 1; m <= 3; m++) {
    await p.click('#btn-end'); await p.waitForFunction(() => !document.getElementById('play').hidden || !document.getElementById('turn').hidden);
    if (!(await g.hidden('#play'))) { if (m === 1) { await p.click('#btn-speed'); assert.match(await g.text('#btn-speed'), /2×/); } await p.click('#btn-skip'); }
    await g.idle(); assert.equal((await g.state()).turn, m);
  }
  await p.reload(); await g.ready(); assert.match(await g.text('#status'), /4 月/); assert.equal(await g.hidden('#modal'), true);
  await g.close();
});
for (const [name, go] of [['繼續征戰', p => p.click('text=繼續征戰')], ['Esc', p => p.keyboard.press('Escape')]]) test(`勝利後重載仍顯示結局；以「${name}」關閉後部隊可下令`, async () => {
  const g = await app.open(won()); assert.match(await g.text('#dialog'), /霸業已成/);
  await go(g.page); assert.equal(await g.hidden('#modal'), true); assert.equal((await g.state()).over, null);
  await g.page.click('#btn-next'); assert.equal(await g.hidden('#actions'), false); await g.close();
});
test('敗北後重載顯示結局，不能結束本月，可再戰一局', async () => {
  const s = C.newGame('chi', 3); s.cities.forEach(c => { if (c.f === 'chi') c.f = 'jin'; }); s.officers.forEach(o => { if (o.f === 'chi') o.f = null; }); s.over = 'lose';
  const g = await app.open(s); assert.match(await g.text('#dialog'), /旗幟傾頹/); assert.equal(await g.page.isDisabled('#btn-end'), true);
  await g.page.click('text=再戰一局'); await g.page.click('[data-f="jin"]'); assert.equal((await g.state()).player, 'jin'); await g.close();
});
for (const bad of ['{"v":1}', '{broken', '{"v":9}']) test(`存檔無法讀取時可開新局：${bad}`, async () => {
  const g = await app.open(bad); assert.equal(await g.hidden('#modal'), false);
  await g.page.click('[data-f="qing"]'); assert.equal((await g.state()).player, 'qing'); await g.close();
});
test('3D 戰場確實畫出內容', async () => {
  const g = await app.open(C.newGame('chi', 3), { width: 800, height: 500 }, true); await g.page.waitForTimeout(1500);
  const shot = (await g.page.locator('#map').screenshot()).toString('base64');
  const colors = await g.page.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(200, 100, 400, 300).data, s = new Set(); for (let k = 0; k < d.length; k += 4) s.add((d[k] >> 4) + ',' + (d[k + 1] >> 4) + ',' + (d[k + 2] >> 4)); return s.size; }, shot);
  assert.ok(colors > 60, `畫面顏色數 ${colors}`); await g.close();
});
