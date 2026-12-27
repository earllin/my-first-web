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
    picks: f(result.picks), watch: f(result.watch), unknown: result.unknown.length, strong: f(result.strong)};
});
const go = (page, id) => page.evaluate(x => { location.hash = x; route(); }, id);
const PAGES = ["today", "pick", "hold", "bear", "gooaye", "method", "data"];
async function narrow(page, why) {
  await page.setViewportSize({width: 390, height: 800});
  for (const id of PAGES) {
    await go(page, id);
    assert.strictEqual(await page.locator("[data-page]:visible").count(), 1, "一次只顯示一頁");
    assert(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, `${why} ${id} 在手機寬度下超出`);
  }
}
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
  for (const [name, e] of Object.entries(E.states).filter(x => !x[0].includes("-"))) {
    assert.deepStrictEqual([e.attack, e.bull], want[name], "假資料的大盤狀態不對");
    assert(e.picks.length > 5 && e.watch.length > 5, "假資料的候選太少,比對沒有意義");
    assert.strictEqual(e.picks.some(r => r[6] > 0), e.attack, "防守時股數必須是 0,進攻時不可全為 0");
    const page = await open(browser, path.join(tmp, name + ".html"), errors);
    assert.deepStrictEqual(await read(page), e, name);
    assert.match(await page.textContent("#out"), e.attack ? /進攻/ : /防守中,只觀察不買/);
    assert.strictEqual(e.strong.some(r => r[6] > 0), !e.attack, "強勢股只在防守時給試單股數");
    await go(page, "bear");
    assert.match(await page.textContent("#bearout"), e.attack ? /不使用這份名單/ : new RegExp(`今天符合\\(${e.strong.length}\\)`));
    await go(page, "pick");
    assert.strictEqual(await page.locator("#methods button").count(), 6);
    const seen = new Set([JSON.stringify(e.picks)]);
    for (const id of ["croc2", "breakout", "volume", "trend", "strong"]) {
      const w = E.states[`${name}-${id}`];
      assert(w.picks.length > 2, `假資料的 ${id} 候選太少`);
      seen.add(JSON.stringify(w.picks));
      await page.click(`[data-m='${id}']`);
      assert.deepStrictEqual(await read(page), w, `${name} ${id}`);
      const label = await page.textContent(`[data-m='${id}']`);
      assert.strictEqual(await page.locator("[aria-pressed=true]").textContent(), label);
      assert.match(await page.textContent("#minfo"), new RegExp(`${label}.*條件:.*缺點:.*回測:.*95% 區間`, "s"));
      assert.doesNotMatch(await page.textContent("[data-page=pick]"), /undefined|NaN|null/);
    }
    assert.strictEqual(seen.size, 6, "假資料要讓六種方法結果都不同");
    await page.reload();
    assert.deepStrictEqual(await read(page), E.states[name + "-strong"], "選的方法要保留");
    await page.click("[data-m='croc3']");
    assert.deepStrictEqual(await read(page), e, name + " 切回標準版");
    await go(page, "today");
    assert.match(await page.textContent("#todayout h1"), e.attack ? /^進攻/ : /^防守/);
    assert.strictEqual(await page.locator("#chart path").count(), 2, "大盤圖要有兩條線");
    await narrow(page, name);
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
  await go(page, "pick");
  await page.fill("#cap", "2000000");
  const shares = r => r.picks.reduce((n, x) => n + x[6], 0);
  assert(shares(twseOnly(await read(page))) > shares(e) * 1.9, "資金加倍,股數應約加倍");
  await page.context().close();
  console.log("通過 斷線與資金調整");
}

async function files(browser, tmp, errors) {
  const E = JSON.parse(fs.readFileSync(path.join(tmp, "expected.json"), "utf8")), e = E.states.attack, [d1, d2] = E.days;
  const f = n => path.join(tmp, n), page = await open(browser, f("cut.html"), errors);
  await page.clock.setFixedTime(new Date(E.today + "T12:00:00+08:00"));
  await page.evaluate(() => render());
  const load = async (...names) => {
    await page.evaluate(() => { document.getElementById("msg").textContent = ""; });
    await page.setInputFiles("#file", names.map(f));
    await page.waitForFunction(() => document.getElementById("msg").textContent);
    return page.textContent("#msg");
  };
  assert.strictEqual(await page.locator("#links a").count(), 7, "3 個平日乘 2 個市場,加集保");
  assert.match(await load("empty.csv"), /檔案是空的/);
  fs.writeFileSync(f("blocked.csv"), "<html><body>FOR SECURITY REASONS</body></html>");
  assert.match(await load("blocked.csv"), /阻擋頁面/);
  assert.match(await load(`a-otc-${d2}.csv`), /請先更新或匯入/);
  // 先匯入較新的一天:要提醒中間缺一天,補上後結果要正確
  await load(`a-otc-${d2}.csv`, `b-twse-${d2}.csv`, "tdcc.csv");
  assert.match(await page.textContent("#warn"), new RegExp(`中間缺 ${d1}`));
  assert.match(await load(`a-otc-${d1}.csv`, `b-twse-${d1}.csv`), /^已匯入 .*上市股價、.*上櫃股價$/);
  assert.doesNotMatch(await page.textContent("#warn") + await page.textContent("#out"), /中間缺|上櫃候選/);
  await load(`b-twse-${d1}.csv`);      // 重複匯入不可多出一天
  await page.reload();
  assert.deepStrictEqual(await read(page), e, "匯入上市與上櫃檔後應與 Python 完全相同");
  await page.context().close();

  // 預覽視窗禁止連網:要說出真正原因,而且匯入仍可用
  const p = await browser.newPage();
  const html = fs.readFileSync(f("cut.html"));
  await p.route("http://preview.test/**", r => r.request().url().endsWith("/f")
    ? r.fulfill({contentType: "text/html", headers: {"content-security-policy": "default-src 'unsafe-inline'"}, body: html})
    : r.fulfill({contentType: "text/html", body: '<iframe sandbox="allow-scripts" src="/f" style="width:1200px;height:800px"></iframe>'}));
  await p.goto("http://preview.test/");
  const inner = p.frames()[1];
  await inner.click("#go");
  await inner.waitForFunction(DONE);
  assert.match(await inner.textContent("#msg"), /^更新失敗:這個預覽視窗禁止網頁連網/);
  assert.match(await inner.textContent("#warn"), /網頁開在預覽視窗裡/);
  await inner.setInputFiles("#file", f("tdcc.csv"));
  await inner.waitForFunction(() => /^已匯入/.test(document.getElementById("msg").textContent));
  await p.close();
  console.log("通過 匯入股價檔與預覽視窗");
}

async function holdings(browser, tmp, errors) {
  const page = await open(browser, path.join(tmp, "attack.html"), errors);
  const today = JSON.parse(fs.readFileSync(path.join(tmp, "expected.json"), "utf8")).today;
  await page.clock.setFixedTime(new Date(today + "T12:00:00+08:00"));
  await go(page, "hold");
  let accept = true;
  page.on("dialog", d => accept ? d.accept() : d.dismiss());
  const msg = () => page.textContent("#hmsg"), lots = () => page.evaluate(() => holdings);
  // 固定走勢:平盤 100,最後幾天照 tail
  const prices = (code, tail) => page.evaluate(([c, t]) => {
    const n = S.days.length; S.q[c][2] = Array(n - t.length).fill(100).concat(t); render();
  }, [code, tail]);
  const day = back => page.evaluate(b => S.days.at(-b), back);
  const buy = async (code, date, price, shares = 1000, reason = "測試") => {
    for (const [k, v] of Object.entries({code, date, price: String(price), shares: String(shares), reason})) await page.fill(`#buy [name=${k}]`, v);
    await page.click("#buy button");
  };

  // 1. 各種狀態:[走勢, 買進日為倒數第幾天, 買進價, 預期狀態]
  const cases = [
    [[110, 112, 114, 116, 118], 5, 109, "續抱"],
    [[110, 112, 114, 116, 90], 5, 109, "全部下車:跌破月線"],
    [[110, 109, 108, 108.5], 3, 109, "全部下車:3 天沒脫離成本"],
    [[110, 109, 108], 2, 109, "續抱"],                         // 才第 2 天
    [[110, 112, 111, 108.5], 4, 109, "續抱"],                   // 第 3 天已脫離成本,之後跌回不算
    [[110, 120, 121, 122, 123, 112], 6, 109, "先減碼一半:跌破 5 日線"],
    [[110, 120, 121, 122, 123, 112], 6, 113, "續抱"],            // 沒獲利不減碼
    [[110], 0, 110, "等買進日的收盤資料"],
  ];
  for (const [i, [tail, back, price, want]] of cases.entries()) {
    const code = String(1101 + i * 4);      // 上市代號
    await prices(code, tail);
    await buy(code, back ? await day(back) : today, price);
    const r = (await lots()).at(-1);
    assert.strictEqual(r.state, want, `持股案例 ${i + 1}`);
    assert.strictEqual(r.act, !/續抱|等/.test(want));
  }
  // 損益:買 109 賣 118,1000 股,另以手算公式核對
  const first = (await lots())[0];
  assert(Math.abs(first.gain - (118000 - 118000 * .004425 - 109000 - 109000 * .001425)) < .01);
  assert.strictEqual(first.held, 5);
  assert.match(await page.textContent("#hsum"), /需要動作 3 筆,共 8 筆/);
  // 停止更新的上櫃股票不可給判斷
  await page.evaluate(() => { S.otcDay = S.days.at(-3); render(); });
  await buy("1104", await day(6), 100);
  assert.match((await lots()).at(-1).state, /^股價停在 .*,不判斷$/);

  // 2. 賣出:減碼預設一半,之後不再提示減碼;不可超賣
  const id = (await lots())[5].id;
  await page.click(`[data-sell="${id}"]`);
  assert.strictEqual(await page.inputValue("#sell [name=shares]"), "500");
  await page.click("#sell button");
  let r = (await lots())[5];
  assert.deepStrictEqual([r.n, r.state], [500, "續抱"]);
  await page.click(`[data-sell="${id}"]`);
  await page.fill("#sell [name=shares]", "501");
  await page.click("#sell button");
  assert.strictEqual((await lots())[5].n, 500, "不可超賣");
  await page.fill("#sell [name=shares]", "500");
  await page.fill("#sell [name=date]", "2020-01-01");
  await page.click("#sell button");
  assert.match(await msg(), /賣出日必須/);
  await page.fill("#sell [name=date]", today);
  await page.click("#sell button");
  assert.match(await page.textContent("#hlist"), /已出清/);

  // 3. 怪輸入
  const count = (await lots()).length;
  await buy("9999", today, 10); assert.match(await msg(), /找不到/);
  await buy("1101", "2099-01-01", 10); assert.match(await msg(), /不能晚於今天/);
  await buy("1101", today, 10, 10, "   "); assert.match(await msg(), /進場理由/);
  await buy("1101", today, -5); await buy("1101", today, 10, 1.5); await buy("0050", today, 10);
  assert.strictEqual((await lots()).length, count, "錯誤資料不可加入");
  await buy("1101", await day(1), 1180, 10, "<img src=x onerror=window.hacked=1>");
  assert.match(await msg(), /請確認沒有打錯/);
  assert.strictEqual(await page.locator("#hlist img").count(), 0, "理由必須當文字顯示");

  // 4. 備份、刪除、還原、保存
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#hexp")]);
  const backup = path.join(tmp, "backup.json"), before = await page.evaluate(() => H);
  await file.saveAs(backup);
  accept = false; await page.click("[data-del] >> nth=0");
  assert.strictEqual((await lots()).length, count + 1, "取消刪除不可刪");
  accept = true; await page.click("[data-del] >> nth=0");
  assert.strictEqual((await lots()).length, count);
  await page.setInputFiles("#himp", path.join(tmp, "wrong.csv"));
  await page.waitForFunction(() => /^匯入失敗/.test(document.getElementById("hmsg").textContent));
  assert.strictEqual((await lots()).length, count, "匯入失敗不可動到持股");
  await page.setInputFiles("#himp", backup);
  await page.waitForFunction(() => /^已匯入/.test(document.getElementById("hmsg").textContent));
  await page.reload();
  assert.deepStrictEqual(await page.evaluate(() => H), before, "重新整理後持股應保留");
  await go(page, "today");
  assert.match(await page.textContent("#todayout"), /先處理/, "今日頁要列出要動作的持股");
  await narrow(page, "持股");
  // 儲存內容損毀:保留原文,網頁仍能開
  await page.evaluate(() => localStorage.setItem(HKEY, "{壞"));
  await page.reload();
  assert.deepStrictEqual(await page.evaluate(() => [H.length, localStorage.getItem(HKEY + "-damaged")]), [0, "{壞"]);
  await page.context().close();
  console.log("通過 持股:狀態、損益、賣出、怪輸入、備份");
}

async function feeds(browser, tmp, errors) {
  const html = fs.readFileSync(path.join(tmp, "attack.html")), page = await browser.newPage();
  page.on("pageerror", e => errors.push(e.message));
  const evil = "<img src=x onerror=window.hacked=1>";
  let g = {checked: new Date().toISOString(), posts: [{id: 2, date: "2026-12-26T18:00:00+00:00", text: "一般貼文" + evil, links: [], ad: false, url: "javascript:alert(1)"},
    {id: 1, date: "2026-12-26T18:00:00+00:00", text: "業配貼文", links: [], ad: true, url: "https://t.me/Gooaye/1"}],
    episodes: [{ep: 2, title: "EP2", url: "https://e.test/2", date: "2026-12-26T18:00:00+00:00", summary: "重點" + evil, points: [{topic: "進場", text: "等突破", minute: 5}], ideas: ["想法"]},
      {ep: 1, title: "EP1", url: "https://e.test/1", date: "2026-12-23T18:00:00+00:00"}]};
  await page.route("http://site.test/**", r => {
    const u = r.request().url();
    if (u.endsWith("gooaye.json")) return g ? r.fulfill({json: g}) : r.fulfill({status: 404, body: ""});
    if (u.endsWith("experiments.json")) return r.fulfill({json: {items: [{name: "新實驗", from: "測試", status: "試驗", result: "無", note: ""}]}});
    return r.fulfill({contentType: "text/html", body: html});
  });
  await page.goto("http://site.test/#gooaye");
  await page.waitForFunction(() => /EP2/.test(document.getElementById("gooout").textContent));
  const text = await page.textContent("#gooout");
  assert.match(text, /等突破 約 5 分/); assert.match(text, /其他 1 集/); assert.match(text, /2026-12-27/, "日期要用台灣時間");
  assert.doesNotMatch(text, /業配貼文/); assert.doesNotMatch(text, /可能停了/);
  assert.strictEqual(await page.locator("#gooout img, #gooout a[href^=javascript]").count(), 0, "外部內容必須當文字顯示");
  assert.match(await page.textContent("#lab"), /新實驗/);
  // 太久沒更新要提醒;檔案格式壞掉要退回內建版本;抓不到不可影響網頁
  g.checked = "2026-01-01T00:00:00Z"; await page.reload();
  await page.waitForFunction(() => /可能停了/.test(document.getElementById("gooout").textContent));
  const n = errors.length;
  g = {posts: [{}], episodes: [{summary: "壞"}]}; await page.reload(); await sleep(300);
  assert.match(await page.textContent("#gooout"), /節目重點/);
  g = null; await page.reload(); await sleep(300);
  assert.match(await page.textContent("#gooout"), /節目重點/);
  assert.strictEqual(errors.length, n);
  // 選單點擊與上一頁
  await page.click("nav a[href='#method']"); await page.waitForFunction(() => document.title.startsWith("方法"));
  await page.goBack(); await page.waitForFunction(() => document.title.startsWith("股癌"));
  // 舊版存檔只有 45 天:要接上更早的歷史,強勢股才算得出來
  await page.evaluate(() => {
    const o = structuredClone(BASE), cut = o.days.length - 45;
    o.days.splice(0, cut); o.idx.splice(0, cut); o.hist = o.hist.slice(-70);
    for (const q of Object.values(o.q)) { q[2].splice(0, cut); q[3].splice(0, cut); }
    localStorage.setItem(KEY, JSON.stringify(o));
  });
  await page.reload();
  const E = JSON.parse(fs.readFileSync(path.join(tmp, "expected.json"), "utf8"));
  assert.deepStrictEqual(await read(page), E.states.attack, "舊存檔升級後結果應相同");
  await page.close();
  console.log("通過 股癌資料、選單、舊存檔升級");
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
    for (const step of process.argv.includes("--live") ? [live] : [offline, files, holdings, feeds, local]) await step(browser, tmp, errors);
    assert.deepStrictEqual(errors, [], "網頁有 JavaScript 錯誤");
    console.log("全部通過");
  } finally {
    await browser.close();
    fs.rmSync(tmp, {recursive: true, force: true});
  }
})().catch(e => { console.error("失敗:", e.message.slice(0, 1500)); process.exit(1); });
