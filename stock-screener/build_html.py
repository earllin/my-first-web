#!/usr/bin/env python3
"""把快取資料內建進單一 HTML 檔:python build_html.py。加 --publish 會同時更新公開網頁 docs/index.html。"""
import json
import shutil
import sys
from datetime import date

import screener as s


def build(db, twse_codes, out, drop_days=0):
    """drop_days 供測試用:去掉最後幾天的上市資料。"""
    days = db.execute("select day, idx from days where idx is not null order by day desc limit 45").fetchall()[::-1]
    pos = {d: i for i, (d, _) in enumerate(days)}
    q = {}
    for day, code, name, close, value in db.execute("select * from quotes order by day"):
        if day in pos:
            r = q.setdefault(code, [name, "T" if code in twse_codes else "O",
                                    [None] * len(days), [None] * len(days)])
            r[2][pos[day]], r[3][pos[day]] = close, None if value is None else round(value / 1e4)
    weeks = [r[0] for r in db.execute("select distinct day from chips order by day desc limit 4")][::-1]
    chips = {w: {c: [round(r, 2), round(b, 2)] for c, r, b in db.execute(
        "select code, retail, big from chips where day=?", (w,)) if c in q} for w in weeks}
    if drop_days:
        days = days[:-drop_days]
        for r in q.values():
            r[2], r[3] = r[2][:-drop_days], r[3][:-drop_days]
    data = {"days": [d for d, _ in days], "idx": [i for _, i in days], "otcDay": days[-1][0],
            "hist": [x for x in s.index_history(db) if x[0] <= days[-1][0]][-70:],
            "q": q, "chips": chips}
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    page = (s.HERE / "standalone_template.html").read_text(encoding="utf-8")
    out.write_text(page.replace("__DATA__", text), encoding="utf-8")


if __name__ == "__main__":
    db = s.open_db(s.HERE / "cache.sqlite")
    last = s.market_state(db)["day"]
    codes = {x[0] for x in s.fetch_twse(s.Client(1), date.fromisoformat(last))[1]}
    build(db, codes, s.HERE / "stock-screener.html")
    print("已產生 stock-screener.html")
    if "--publish" in sys.argv:
        docs = s.HERE.parent / "docs"
        docs.mkdir(exist_ok=True)
        shutil.copyfile(s.HERE / "stock-screener.html", docs / "index.html")
        print("已更新 docs/index.html,提交並推送後才會公開")
