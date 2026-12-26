/* 肖像測試：以最小的 window 執行瀏覽器腳本 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const D = require('../js/data.js');
const window = { GameData: D };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/portrait.js'), 'utf8'), { window });
const draw = (name, f) => window.portrait({ name, f });

test('每名武將皆有專屬肖像，且輸出沒有缺值', () => {
  const plain = draw('無名氏', 'n').replace(/p\d+/g, ''), seen = new Set();
  for (const [name] of D.OFFICERS) for (const f of [...Object.keys(D.FACTIONS), null]) {
    const svg = draw(name, f); assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), name);
    assert.doesNotMatch(svg, /undefined|NaN|@@/, name);
    if (f === 'n') { const k = svg.replace(/p\d+/g, ''); assert.notEqual(k, plain, name); assert.ok(!seen.has(k), name); seen.add(k); }
  }
});
test('同頁重複顯示時識別碼不衝突', () => {
  const ids = s => [...s.matchAll(/ id="([^"]+)"/g)].map(m => m[1]), a = ids(draw('曹操', 'chi')), b = ids(draw('曹操', 'chi'));
  assert.ok(a.length > 0); assert.equal(new Set([...a, ...b]).size, a.length + b.length);
});
test('主公才有金框，且只在自己的勢力', () => {
  const framed = (n, f) => /stroke="#ffd23e" stroke-width="4"\/>/.test(draw(n, f)); assert.ok(framed('劉備', 'xuan')); assert.ok(!framed('劉備', 'chi')); assert.ok(!framed('關羽', 'xuan'));
});
