#!/usr/bin/env python3
"""產生瀏覽器測試用的固定假資料,由 test_browser.js 呼叫。不連網。"""
import json
import random
import sys
from datetime import date, timedelta
from pathlib import Path
from types import SimpleNamespace

import build_html
import screener as s

LAST = date(2026, 6, 18)    # 週四;隔天當作「今天」且休市
CAPITAL, RISK, COUNT = 1_000_000, 0.01, 600
WEEKS = ["20260522", "20260529", "20260605", "20260612"]
INDEX = {   # 第 i 天(0~79)的加權指數
    "attack": lambda i: 20000 + 50 * i,
    "half": lambda i: 20000 + 50 * i - (900 if i > 76 else 0),
    "defend": lambda i: 24000 - 50 * i,
}


def weekdays(n):
    out, d = [], LAST
    while len(out) < n:
        if d.weekday() < 5:
            out.append(d.isoformat())
        d -= timedelta(days=1)
    return out[::-1]


def make_db(index):
    rnd, db, days = random.Random(7), s.open_db(":memory:"), weekdays(80)
    db.executemany("insert into hist values(?,?)", [(d, index(i)) for i, d in enumerate(days)])
    db.executemany("insert into days values(?,?)", [(d, index(i)) for i, d in enumerate(days)][-65:])
    for k in range(COUNT):
        code, price = str(1101 + k), rnd.choice([8, 30, 80, 300, 700, 1500])
        volume = rnd.choice([1000, 6000, 30000]) * 10000     # 部分股票流動性不足
        for d in days[-65:]:
            if d == days[-1] and k % 3 == 0:
                volume *= 2.5      # 帶量
            if d == days[-1] and k % 3 == 1:
                volume *= 1.6      # 有放大但不到 2 倍
            price *= 1 + rnd.gauss(0.002, 0.015)     # 60 日漲幅會拉開差距
            db.execute("insert into quotes values(?,?,?,?,?)", (d, code, f"測試{k}", round(price, 2), volume))
        step = rnd.choice([-0.5, -0.5, 0.3])
        retail, big = rnd.uniform(20, 40), rnd.uniform(40, 55)
        for i, w in enumerate(WEEKS):
            late = 1 if k % 5 == 0 and i == 0 and step < 0 else 0     # 只有最近 2 週下降:快速版符合,標準版不符
            db.execute("insert into chips values(?,?,?,?)",
                       (w, code, round(retail + i * step - late, 2), round(big - i * step, 2)))
    return db


def expected(db, otc, k=3, method=None):
    m = s.market_state(db)
    stats = s.price_stats(db, m["day"], 5e7)
    picks, watch, unknown = s.screen(db, stats, WEEKS[-k - 1:], m, CAPITAL, RISK)
    if method:
        (picks, watch), unknown = s.screen_by(db, stats, method, m, CAPITAL, RISK), []
    f = lambda rows: sorted([r["code"], r["close"], r["buy_low"], r["buy_high"], r["trim"], r["stop"],
                             r["shares"], r["first"], r["action"], r["code"] in otc] for r in rows)
    return {"day": m["day"], "attack": bool(m["attack"]), "bull": bool(m["bull"]),
            "picks": f(picks), "watch": f(watch), "unknown": len(unknown),
            "strong": f(s.strong(db, stats, m, CAPITAL, RISK))}


def twse_reply(db, day):
    """仿證交所 MI_INDEX 的回應格式。"""
    rows = db.execute("select code, name, close, value from quotes where day=?", (day,)).fetchall()
    index = db.execute("select idx from days where day=?", (day,)).fetchone()[0]
    return {"stat": "OK", "tables": [
        {"fields": ["指數", "收盤指數"], "data": [["發行量加權股價指數", f"{index:,.2f}"]]},
        {"fields": ["證券代號", "證券名稱", "成交金額", "收盤價"],
         "data": [[c, n, f"{v:,.0f}", f"{p:,.2f}"] for c, n, p, v in rows if int(c) % 4]}]}


def csv_files(db, day, out):
    """仿證交所與櫃買中心的 Big5 下載檔。"""
    y, m, d = day.split("-")
    q = lambda row: ",".join(f'"{x}"' for x in row) + ","
    rows = db.execute("select code, name, close, value from quotes where day=?", (day,)).fetchall()
    index = db.execute("select idx from days where day=?", (day,)).fetchone()[0]
    tw = [f'"{int(y) - 1911}年{m}月{d}日 價格指數(臺灣證券交易所)"', q(["指數", "收盤指數"]),
          q(["發行量加權股價指數", f"{index:,.2f}"]), "", q(["證券代號", "證券名稱", "成交金額", "收盤價"]), '="0050","元大台灣50","1","1",']
    tw += [q([c, n, f"{v:,.0f}", f"{p:,.2f}"]) for c, n, p, v in rows if int(c) % 4]
    otc = ["上櫃股票行情(含等價、零股、盤後、鉅額交易)", f"資料日期:{int(y) - 1911}/{m}/{d}", q(["代號", "名稱", "收盤", "成交金額(元)"])]
    otc += [q([c, n, f"{p:,.2f}", f"{v:,.0f}"]) for c, n, p, v in rows if not int(c) % 4]
    otc += ["", "管理股票", q(["代號", "名稱", "收盤", "成交金額(元)"]), q(["1104", "不可採用", "1.00", "1"])]
    # 上櫃檔案的筆數要像真的一樣多,補上流動性不足的股票
    otc[3:3] = [q([str(5000 + i), "冷門", "10.00", "1"]) for i in range(300)]
    for name, lines in (("a-otc", otc), ("b-twse", tw)):      # 上櫃排在前面,測試是否自動調整順序
        (out / f"{name}-{day}.csv").write_bytes("\r\n".join(lines).encode("big5"))


def main(out):
    codes = {str(1101 + k) for k in range(COUNT)}
    twse = {c for c in codes if int(c) % 4}
    result = {}
    for name, index in INDEX.items():
        db = make_db(index)
        build_html.build(db, twse, out / f"{name}.html")
        result[name] = expected(db, codes - twse)
        result[name + "-croc2"] = expected(db, codes - twse, s.FAST_WEEKS)
        for method in ("breakout", "volume", "trend", "strong"):
            result[f"{name}-{method}"] = expected(db, codes - twse, method=method)
    # 更新測試:少最後兩天股價與最後一週籌碼,由網頁自己補上
    db = make_db(INDEX["attack"])
    days = weekdays(2)
    for d in days:
        csv_files(db, d, out)
    (out / "empty.csv").write_text("\r\n")
    replies = {d.replace("-", ""): twse_reply(db, d) for d in days}
    lines = ["資料日期,證券代號,持股分級,人數,股數,占集保庫存數比例%"]
    for code, retail, big in db.execute("select code, retail, big from chips where day=?", (WEEKS[-1],)):
        for level, pct in ((1, retail - 5), (8, 5), (9, 1), (12, big - 9), (15, 9), (17, 100)):
            lines.append(f"{WEEKS[-1]},{code},{level},1,1,{pct:.2f}")
    (out / "tdcc.csv").write_text("\n".join(lines), encoding="utf-8")
    (out / "wrong.csv").write_text("a,b\n1,2\n", encoding="utf-8")
    db.execute("delete from chips where day=?", (WEEKS[-1],))
    build_html.build(db, twse, out / "cut.html", 2)
    (out / "expected.json").write_text(json.dumps(
        {"states": result, "replies": replies, "days": days, "today": (LAST + timedelta(days=1)).isoformat()},
        ensure_ascii=False), encoding="utf-8")


def serve(out, port):
    """本機網頁版:用假的更新程式,第二次按會失敗。"""
    runs = []

    def runner(args, log):
        runs.append(1)
        log("測試中")
        import time
        time.sleep(1)
        if len(runs) > 1:
            raise s.DataError("模擬失敗")
        (args.out / "picks-2026-06-18.html").write_text(
            f'<meta charset="utf-8"><h1>報告 {len(runs)}</h1>', encoding="utf-8")
        log("完成")

    s.make_server(s.App(SimpleNamespace(out=out), runner), port).serve_forever()


if __name__ == "__main__":
    target = Path(sys.argv[1])
    serve(target, int(sys.argv[2])) if len(sys.argv) > 2 else main(target)
