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


def weekdays(n, last=None, off=()):
    out, d = [], last or LAST
    while len(out) < n:
        if d.weekday() < 5 and d.isoformat() not in off:
            out.append(d.isoformat())
        d -= timedelta(days=1)
    return out[::-1]


def make_db(index, last=None, off=(), weeks=WEEKS):
    rnd, db, days = random.Random(7), s.open_db(":memory:"), weekdays(80, last, off)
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
        for i, w in enumerate(weeks):
            late = 1 if k % 5 == 0 and i == 0 and step < 0 else 0     # 只有最近 2 週下降:快速版符合,標準版不符
            db.execute("insert into chips values(?,?,?,?)",
                       (w, code, round(retail + i * step - late, 2), round(big - i * step, 2)))
    return db


def boundary_dbs():
    """資料有缺口的情境。每一個都要讓 HTML 與 Python 得到相同結果。"""
    up, down = INDEX["attack"], INDEX["defend"]

    def chips(db, old, new):
        db.execute("update chips set day=? where day=?", (new, old))
        return db

    def lost(db):           # 05-25 至 05-29 有開市,但行情與籌碼都遺失
        for t in ("days", "hist", "quotes"):
            db.execute(f"delete from {t} where day between '2026-05-25' and '2026-05-29'")
        return chips(chips(db, "20260522", "20260515"), "20260529", "20260522")

    def short(db, n):       # 大盤只有 n 天
        cut = db.execute("select day from hist order by day desc limit 1 offset ?", (n - 1,)).fetchone()[0]
        for t in ("days", "hist", "quotes"):
            db.execute(f"delete from {t} where day<?", (cut,))
        return db

    def future(db):         # 多一週晚於股價日期、而且會改變結果的籌碼
        db.execute("insert into chips select '20260619', code, retail + 5, big - 5 from chips where day='20260612'")
        return db
    yield "gap", chips(make_db(up), "20260522", "20260515")
    yield "gap2", chips(chips(make_db(up), "20260522", "20260515"), "20260529", "20260522")
    yield "lost", lost(make_db(up))
    # 2026 年農曆年:02-12 至 02-20 休市,集保由 02-13 跳到 02-26。日期取自官方日曆
    yield "holiday", make_db(up, date(2026, 3, 12), s.official_closed(), ["20260206", "20260213", "20260226", "20260306"])
    for name, index in (("hole", up), ("hole-bear", down)):     # 內建資料中間缺 06-03 一天,原因不明
        hole = make_db(index)
        for t in ("days", "hist", "quotes"):
            hole.execute(f"delete from {t} where day='2026-06-03'")
        yield name, hole
        if name == "hole":      # 同一天,但證交所回覆過查無資料
            gone = make_db(index)
            for t in ("days", "hist", "quotes"):
                gone.execute(f"delete from {t} where day='2026-06-03'")
            gone.execute("insert into days values('2026-06-03', null)")
            yield "gone", gone
    late = make_db(up)      # 上櫃少最後一天
    late.execute("delete from quotes where day=? and cast(code as int) % 4 = 0", (LAST.isoformat(),))
    yield "late", late
    stale = make_db(up)
    for old, new in zip(WEEKS, ["20260515", *WEEKS]):
        chips(stale, old, new)
    yield "stale", stale
    yield "future", future(make_db(up))
    yield "short59", short(make_db(down), 59)
    yield "short60", short(make_db(up), 60)
    yield "short61", short(make_db(down), 61)


def random_db(seed):
    """隨機資料:缺成交、缺金額、流動性與均線在臨界值、平盤、隨機缺籌碼與缺週。"""
    rnd, db = random.Random(seed), s.open_db(":memory:")
    days = weekdays(rnd.randint(45, 80))
    slope, level = rnd.choice([-60, -5, 0, 5, 60]), 20000.1
    index = [round(level + slope * i + (rnd.gauss(0, 100) if slope else 0), 2) for i in range(len(days))]
    db.executemany("insert into hist values(?,?)", zip(days, index))
    db.executemany("insert into days values(?,?)", list(zip(days, index))[-65:])
    for k in range(150):
        code, price = str(1101 + k), rnd.choice([9.95, 49.95, 99.9, 499.5, 999])
        move, hole = rnd.choice([0, 0.001, 0.02]), rnd.choice([0, 0, 0.01])
        for d in days[-65:]:
            price = max(1, round(price * (1 + (rnd.gauss(0.002, move) if move else 0)), 2)) if move else price
            value = rnd.choice([49995000, 49994999, 50000000, 50005000, 100000000, 1e5 * rnd.randint(1, 3000)])
            if k % 25 == 0:
                value = None
            if rnd.random() >= hole:
                db.execute("insert into quotes values(?,?,?,?,?)", (d, code, f"測試{k}", price, value))
        retail, big = rnd.uniform(20, 40), rnd.uniform(40, 55)
        for w in ["20260515", *WEEKS]:
            retail, big = retail + rnd.choice([-.5, -.5, -.5, 0, .3]), big + rnd.choice([.4, .4, 0, -.2])
            if rnd.random() > .03:
                db.execute("insert into chips values(?,?,?,?)", (w, code, round(retail, 2), round(big, 2)))
    if rnd.random() < .3:
        d = rnd.choice(days[1:-1])
        for t in ("days", "hist", "quotes"):
            db.execute(f"delete from {t} where day=?", (d,))
    if rnd.random() < .4:
        db.execute("delete from chips where day=?", (rnd.choice(WEEKS),))
    return db


def expected(db, otc, k=3, method=None):
    m = s.market_state(db)
    stats = s.price_stats(db, m["day"], 5e7)
    weeks = s.latest_weeks([r[0] for r in db.execute("select distinct day from chips")], m["day"], k)
    picks, watch, unknown = s.screen(db, stats, weeks, m, CAPITAL, RISK) if len(weeks) > k else ([], [], [c for c, x in stats.items() if x["breakout"]])
    if method:
        (picks, watch), unknown = s.screen_by(db, stats, method, m, CAPITAL, RISK), []
    strong = s.strong(db, stats, m, CAPITAL, RISK)
    f = lambda rows: sorted([r["code"], r["close"], r["buy_low"], r["buy_high"], r["trim"], r["stop"],
                             r["shares"], r["first"], r["action"], r["code"] in otc] for r in rows)
    return {"day": m["day"], "attack": bool(m["attack"]), "bull": bool(m["bull"]),
            "picks": f(picks), "watch": f(watch), "unknown": len(unknown),
            "holes": m["holes"], "problem": s.chips_problem(db, weeks, m["day"]) if len(weeks) > k else "short",
            "strong": None if strong is None else f(strong)}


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
    edges = {}
    for name, db in [*boundary_dbs(), *((f"random{i}", random_db(i)) for i in range(20))]:
        build_html.build(db, twse, out / f"{name}.html")
        edges[name] = {m: expected(db, codes - twse, 2 if m == "croc2" else 3, m if m[:4] != "croc" else None)
                       for m in ("croc3", "croc2", "breakout", "volume", "trend", "strong")}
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
        {"states": result, "edges": edges, "replies": replies, "days": days, "today": (LAST + timedelta(days=1)).isoformat()},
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
