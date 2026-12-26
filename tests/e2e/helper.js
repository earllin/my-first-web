/* 瀏覽器測試共用工具：靜態伺服器、存檔注入、格位點擊 */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { throw new Error('瀏覽器測試需要 Playwright：npm install --no-save playwright && npx playwright install chromium'); }
const ROOT = path.join(__dirname, '../..'), KEY = 'canglan-save-v1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

exports.C = require('../../js/core.js');
exports.launch = async function () {
  const server = http.createServer((req, res) => {
    const f = path.join(ROOT, req.url === '/' ? 'index.html' : path.normalize(req.url));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  return {
    close: async () => { await browser.close(); server.close(); },
    // save：戰局物件或原始字串；省略則為首次開啟。draw：是否真的繪圖（軟體繪圖很慢，邏輯測試不需要）
    async open(save, viewport = { width: 1000, height: 700 }, draw = false) {
      const ctx = await browser.newContext({ viewport }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
      if (save !== undefined) await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem(k, v); } }, [KEY, typeof save === 'string' ? save : JSON.stringify(save)]);
      if (!draw) await page.addInitScript(() => { for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      const ready = () => page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 60000 });
      await ready();
      const g = {
        page, errors, ready,
        state: () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY),
        hidden: sel => page.$eval(sel, e => e.hidden), text: sel => page.$eval(sel, e => e.textContent),
        act: (a, v) => page.click(`#panel [data-a="${a}"]${v === undefined ? '' : `[data-v="${v}"]`}:not(:disabled)`),
        idle: () => page.waitForFunction(() => !document.getElementById('turn').hidden, null, { timeout: 30000 }),
        async city(id) { if (await g.hidden('#panel') || !(await page.$('#panel [data-a="goto"]'))) await page.click('#btn-home'); await g.act('goto', id); },
        async unit(id) { if (await g.hidden('#panel') || !(await page.$('#panel [data-a="gounit"]'))) await page.click('#btn-home'); await g.act('gounit', id); },
        // 以遊戲自己的 V.pick 反查格位的螢幕座標，再用真正的滑鼠點擊
        async hex(q, r) {
          const at = await page.evaluate(async ([q, r]) => {
            window.Scene3D.jump(q, r, 12); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
            const cx = innerWidth / 2, cy = innerHeight / 2, pts = [];
            for (let y = 90; y < innerHeight - 90; y += 12) for (let x = 130; x < innerWidth - 10; x += 12) pts.push([x, y]);
            pts.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
            const hit = p => { const h = window.Scene3D.pick(...p); return h && h[0] === q && h[1] === r && document.elementFromPoint(...p)?.id === 'map'; };
            return pts.find(p => hit(p) && hit([p[0] + 5, p[1]]) && hit([p[0] - 5, p[1]])) || pts.find(hit);
          }, [q, r]);
          assert.ok(at, `畫面上找不到格位 ${q},${r}`); await page.mouse.click(...at);
        },
        close: async () => { assert.deepEqual(errors, [], '頁面不應有錯誤'); await ctx.close(); },
      };
      return g;
    },
  };
};
