// 瀏覽器端到端測試:node test_browser.js(需要 Node.js 與 playwright)
// 預設用假資料、不連網。加 --live 會打開真的 stock-screener.html 並向證交所更新一次。
"use strict";
const {chromium} = require("playwright");
const {execFileSync, spawn} = require("child_process");
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), net = require("net");
const {pathToFileURL} = require("url");
const PY = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
const FIX = path.join(__dirname, "browser_fixture.py");
const DONE = () => /^(完成|更新失敗|已是最新)/.test(document.getElementById("msg").textContent);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const read = page => page.evaluate(() => {
  const f = rows => rows.map(r => [r.code, r.close, r.low, r.high, r.trim, r.stop, r.shares, r.first, r.action, r.otc])
    .sort((a, b) => a[0] < b[0] ? -1 : 1);
  return {day: result.day, attack: result.attack, bull: result.bull,
    picks: f(result.picks), watch: f(result.watch), unknown: result.unknown.length};
});
const twseOnly = r => ({...r, picks: r.picks.filter(x => !x[9]), watch: r.watch.filter(x => !x[9])});

async function open(browser, file, errors) {
  const page = await (await browser.newContext({viewport: {width: 1500, height: 900}})).newPage();
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(pathToFileURL(file).href);
  return page;
}

async function offline(browser, tmp, errors) {
  execFileSync(PY, [FIX, tmp], {stdio: "inherit"});
  const E = JSON.parse(fs.readFileSync(path.join(tmp, "expected.json"), "utf8"));

  // 1. 三種大盤狀態,HTML 與 Python 必須逐筆相同
  const want = {attack: [true, true], half: [true, false], defend: [false, false]};
  for (const [name, e] of Object.entries(E.states)) {
    assert.deepStrictEqual([e.attack, e.bull], want[name], "假資料的大盤狀態不對");
    assert(e.picks.length > 5 && e.watch.length > 5, "假資料的候選太少,比對沒有意義");
    assert.strictEqual(e.picks.some(r => r[6] > 0), e.attack, "防守時股數必須是 0,進攻時不可全為 0");
    const page = await open(browser, path.join(tmp, name + ".html"), errors);
    assert.deepStrictEqual(await read(page), e, name);
    assert.match(await page.textContent("#out"), e.attack ? /進攻/ : /防守中,只觀察不買/);
    await page.setViewportSize({width: 390, height: 800});
    assert(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, "手機寬度下畫面超出");
    await page.context().close();
    console.log(`通過 ${name}:候選 ${e.picks.length}、觀察 ${e.watch.length} 與 Python 相同`);
  }

  // 2. 更新按鈕:第一次連線失敗要重試,休市日要略過
  const page = await open(browser, path.join(tmp, "cut.html"), errors);
  let calls = 0, down = false;
  await page.route("https://www.twse.com.tw/**", route => {
    const day = new URL(route.request().url()).searchParams.get("date"), headers = {"access-control-allow-origin": "*"};
    if (down || calls++ === 0) return route.fulfill({status: 500, headers, body: ""});
    return route.fulfill({headers, json: E.replies[day] || {stat: "很抱歉,沒有符合條件的資料!"}});
  });
  await page.clock.setFixedTime(new Date(E.today + "T12:00:00+08:00"));
  await page.evaluate(() => { const t = setTimeout; window.setTimeout = (f, ms) => t(f, ms / 50); });
  await page.click("#go");
  await page.waitForFunction(DONE);
  assert.match(await page.textContent("#msg"), /^完成:新增 2 個交易日/);
  assert.strictEqual(calls, 4, "應為 1 次失敗、2 個交易日、1 個休市日");
  await page.reload();
  assert.strictEqual((await read(page)).day, E.states.attack.day, "更新後要立即存檔");
  assert.strictEqual((await read(page)).picks.length, 0, "籌碼不足 4 週時不可有候選");
  await page.setInputFiles("#file", path.join(tmp, "wrong.csv"));
  await page.waitForFunction(() => /^匯入失敗/.test(document.getElementById("msg").textContent));
  await page.setInputFiles("#file", path.join(tmp, "tdcc.csv"));
  await page.waitForFunction(() => /^已匯入/.test(document.getElementById("msg").textContent));
  const e = twseOnly(E.states.attack), same = async why => {
    const r = twseOnly(await read(page));
    assert.deepStrictEqual([r.day, r.picks, r.watch], [e.day, e.picks, e.watch], why);
  };
  await same("更新並匯入後,上市結果應與 Python 相同");
  await page.reload();
  await same("重新整理後資料應保留");
  console.log("通過 更新、重試、休市、匯入、保存");

  // 3. 證交所連不上:顯示錯誤、按鈕恢復、原資料不變
  down = true;
  await page.evaluate(() => { const t = setTimeout; window.setTimeout = (f, ms) => t(f, ms / 50); });
  await page.click("#go");
  await page.waitForFunction(DONE);
  assert.match(await page.textContent("#msg"), /^更新失敗/);
  assert(await page.isEnabled("#go"));
  await same("更新失敗不可改動資料");
  await page.fill("#cap", "2000000");
  const shares = r => r.picks.reduce((n, x) => n + x[6], 0);
  assert(shares(twseOnly(await read(page))) > shares(e) * 1.9, "資金加倍,股數應約加倍");
  await page.context().close();
  console.log("通過 斷線與資金調整");
}

async function local(browser, tmp, errors) {
  const port = await new Promise(ok => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
  const server = spawn(PY, [FIX, tmp, String(port)], {stdio: "inherit"});
  try {
    const page = await browser.newPage(), url = `http://127.0.0.1:${port}/`;
    page.on("pageerror", e => errors.push(e.message));
    for (let i = 0; ; i++) {
      try { await page.goto(url); break; } catch (e) { if (i > 50) throw e; await sleep(100); }
    }
    assert.match(await page.textContent("h1"), /還沒有報告/);
    await page.dblclick("#go", {force: true});
    await page.waitForFunction(() => document.querySelector("h1").textContent === "報告 1");
    await page.waitForFunction(() => /更新於/.test(document.getElementById("msg").textContent));
    await page.click("#go");
    await page.waitForFunction(() => /更新失敗:模擬失敗/.test(document.getElementById("msg").textContent));
    assert(await page.isEnabled("#go"));
    console.log("通過 本機網頁的更新按鈕");
  } finally { server.kill(); }
}

async function live(browser, tmp, errors) {
  const page = await open(browser, path.join(__dirname, "stock-screener.html"), errors);
  await page.click("#go");
  await page.waitForFunction(DONE, null, {timeout: 300000});
  const msg = await page.textContent("#msg"), r = await read(page);
  console.log(msg, `\n資料日 ${r.day},候選 ${r.picks.length},觀察 ${r.watch.length}`);
  assert.doesNotMatch(msg, /更新失敗/);
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "screener-")), errors = [];
  const browser = await chromium.launch();
  try {
    for (const step of process.argv.includes("--live") ? [live] : [offline, local]) await step(browser, tmp, errors);
    assert.deepStrictEqual(errors, [], "網頁有 JavaScript 錯誤");
    console.log("全部通過");
  } finally {
    await browser.close();
    fs.rmSync(tmp, {recursive: true, force: true});
  }
})().catch(e => { console.error("失敗:", e.message.slice(0, 1500)); process.exit(1); });
