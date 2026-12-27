#!/usr/bin/env python3
"""把快取資料內建進單一 HTML 檔:python build_html.py。加 --publish 會同時更新公開網頁 docs/index.html。

只改了模板時用 --repack:沿用 docs/index.html 內建的資料,不連網。"""
import json
import re
import shutil
import sqlite3
import sys
from datetime import date

import screener as s

DOCS = s.HERE.parent / "docs"


def build(db, twse_codes, out, drop_days=0):
    """drop_days 供測試用:去掉最後幾天的上市資料。"""
    days = db.execute("select day, idx from days where idx is not null order by day desc limit 65").fetchall()[::-1]
    pos = {d: i for i, (d, _) in enumerate(days)}
    q = {}
    for day, code, name, close, value in db.execute("select * from quotes order by day"):
        if day in pos:
            r = q.setdefault(code, [name, "T" if code in twse_codes else "O",
                                    [None] * len(days), [None] * len(days)])
            r[2][pos[day]], r[3][pos[day]] = close, None if value is None else s.wan(value)
    weeks = [r[0] for r in db.execute(
        "select distinct day from chips where day<=? order by day desc limit 4", (days[-1][0].replace("-", ""),))][::-1]
    chips = {w: {c: [round(r, 2), round(b, 2)] for c, r, b in db.execute(
        "select code, retail, big from chips where day=?", (w,)) if c in q} for w in weeks}
    if drop_days:
        days = days[:-drop_days]
        for r in q.values():
            r[2], r[3] = r[2][:-drop_days], r[3][:-drop_days]
    hist = [x for x in s.index_history(db) if x[0] <= days[-1][0]][-140:]
    data = {"days": [d for d, _ in days], "idx": [i for _, i in days], "otcDay": otc_day([d for d, _ in days], q),
            "hist": hist, "off": sorted(s.official_closed()),
            "gone": [r[0] for r in db.execute("select day from days where idx is null order by day")], "q": q, "chips": chips}
    render(data, out)


def otc_day(days, q):
    """上櫃股價連續到哪一天。與網頁 putDay 的算法相同。"""
    otc = [r[2] for r in q.values() if r[1] == "O"]
    gap = next((i for i in range(len(days)) if otc and all(c[i] is None for c in otc)), None)
    return days[-1] if gap is None else days[max(gap - 1, 0)]


def render(data, out):
    """把資料放進模板。"""
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    page = (s.HERE / "standalone_template.html").read_text(encoding="utf-8")
    for mark, name, empty in (("__GOOAYE__", "gooaye.json", '{"posts":[],"episodes":[]}'), ("__LAB__", "experiments.json", '{"items":[]}'),
                              ("__ETF__", "etf.json", '{"years":3,"fx":{"rate":30},"tsmc":{"weight":{}},"items":{}}')):
        f = DOCS / name
        page = page.replace(mark, (f.read_text(encoding="utf-8") if f.exists() else empty).replace("<", "\\u003c"))
    out.write_text(page.replace("__DATA__", text), encoding="utf-8")


def repack():
    """只改了模板時用:沿用 docs/index.html 內建的資料重新產生,不需要快取也不連網。"""
    page = DOCS / "index.html"
    data = json.loads(re.search(r'<script id="data" type="application/json">(.*?)</script>',
                                page.read_text(encoding="utf-8"), re.S)[1])
    data["off"] = sorted(s.official_closed())
    render(data, page)


def with_history(path):
    """快取只有約 21 天;有回測資料時,在記憶體副本補上更早的收盤價,供 60 日強度與季線圖使用。"""
    db = s.open_db(":memory:")
    sqlite3.connect(path).backup(db)
    old = s.HERE / "backtest.sqlite"
    if old.exists():
        first = db.execute("select min(day) from days where idx is not null").fetchone()[0]
        b = sqlite3.connect(old)
        index = b.execute("select day, round(c, 2) from twii where day<? order by day", (first,)).fetchall()
        db.executemany("insert or ignore into hist values(?,?)", index)
        db.executemany("insert or replace into days values(?,?)", index[-60:])
        names = dict(db.execute("select code, name from quotes"))
        db.executemany("insert or ignore into quotes values(?,?,?,?,null)",
                       [(d, c, names[c], round(p, 2)) for d, c, p in b.execute(
                           "select day, code, c from px where day<? and day>=?", (first, index[-60][0])) if c in names])
    return db


if __name__ == "__main__":
    if "--repack" in sys.argv:
        repack()
        print("已用原有資料更新 docs/index.html")
        sys.exit()
    db = with_history(s.HERE / "cache.sqlite")
    last = s.market_state(db)["day"]
    codes = {x[0] for x in s.fetch_twse(s.Client(1), date.fromisoformat(last))[1]}
    build(db, codes, s.HERE / "stock-screener.html")
    print("已產生 stock-screener.html")
    if "--publish" in sys.argv:
        DOCS.mkdir(exist_ok=True)
        shutil.copyfile(s.HERE / "stock-screener.html", DOCS / "index.html")
        print("已更新 docs/index.html,提交並推送後才會公開")
