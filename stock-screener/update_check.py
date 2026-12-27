#!/usr/bin/env python3
"""每日自動更新的測試模式:下載當天收盤、檢查完整性、記錄結果。只讀不改,不碰快取與網頁,也不發布。

  python update_check.py          每次向證交所、櫃買中心各要一次資料,結果加進 update-log.json
  python update_check.py report   顯示成功率

同一個交易日已經成功就不再連線。官方網站沒有公開連線上限,所以固定一天一次、間隔 3 秒、失敗不重試。
"""
import json
import re
import sys
import time
from datetime import datetime, timedelta, timezone

import build_html
import screener as s

LOG = s.HERE / "update-log.json"
READY = 18      # 台灣時間幾點後才檢查當天。兩個市場的盤後檔都應已公布(自訂的保守值)


def expected_day(now, off):
    """應已公布的最近交易日。"""
    d = now.date() if now.hour >= READY else now.date() - timedelta(days=1)
    while d.weekday() > 4 or d.isoformat() in off:
        d -= timedelta(days=1)
    return d


def before(day, off):
    """前一個交易日。"""
    d = day - timedelta(days=1)
    while d.weekday() > 4 or d.isoformat() in off:
        d -= timedelta(days=1)
    return d


def check(day, twse, tpex, old, off=()):
    """回傳問題清單。old 是網頁目前內建的資料,用來比對檔數與漲跌。"""
    out, key = [], day.isoformat()
    if twse is None:
        return ["證交所回覆當天沒有資料"]
    new = {"T": {q[0]: q[2] for q in twse[1]}, "O": {q[0]: q[2] for q in tpex}}
    for m, name in (("T", "上市"), ("O", "上櫃")):
        had = {c for c, q in old["q"].items() if q[1] == m and any(v is not None for v in q[2][-5:])}
        lost = had - set(new[m])
        if not new[m] or len(lost) > .05 * len(had):
            out.append(f"{name}少了 {len(lost)}/{len(had)} 檔")
    if key in old["days"]:
        i = old["days"].index(key)
        diff = [c for c, p in {**new["T"], **new["O"]}.items() if c in old["q"] and old["q"][c][2][i] not in (None, p)]
        if diff:
            out.append(f"與已發布的同日收盤不同:{len(diff)} 檔")
    elif old["days"][-1] == before(day, off).isoformat():        # 網頁停在更早的日子時,多日漲跌會誤判,所以不比
        jump = [c for c, p in {**new["T"], **new["O"]}.items() if c in old["q"] and old["q"][c][2][-1] and abs(p / old["q"][c][2][-1] - 1) > .105]
        if len(jump) > 30:
            out.append(f"漲跌超過 10.5% 的有 {len(jump)} 檔,可能不是連續的交易日")
    return out


def run(now, client, log=LOG):
    data = json.loads(log.read_text(encoding="utf-8")) if log.exists() else []
    off = s.official_closed()
    day = expected_day(now, off)
    if any(x["day"] == day.isoformat() and x["ok"] for x in data):
        return print(f"{day} 已經檢查成功,不再連線")
    old = json.loads(re.search(r'<script id="data" type="application/json">(.*?)</script>',
                               (build_html.DOCS / "index.html").read_text(encoding="utf-8"), re.S)[1])
    row, begin = {"day": day.isoformat(), "at": now.isoformat(timespec="minutes"), "ok": False}, time.time()
    try:
        twse, tpex = s.fetch_twse(client, day), s.fetch_tpex(client, day)
        row.update(twse=len(twse[1]) if twse else 0, tpex=len(tpex), problems=check(day, twse, tpex, old, off))
    except s.DataError as e:
        row["problems"] = [f"下載失敗:{e}"[:200]]
    row.update(ok=not row["problems"], seconds=round(time.time() - begin))
    log.write_text(json.dumps(data + [row], ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(row, ensure_ascii=False))


def report(log=LOG):
    data = json.loads(log.read_text(encoding="utf-8")) if log.exists() else []
    days = {x["day"] for x in data}
    good = {x["day"] for x in data if x["ok"]}
    print(f"檢查 {len(data)} 次,{len(days)} 個交易日,成功 {len(good)} 日" + (f"({len(good) / len(days):.0%})" if days else ""))
    for x in data:
        if not x["ok"]:
            print(" ", x["day"], "、".join(x["problems"]))


if __name__ == "__main__":
    report() if sys.argv[1:] == ["report"] else run(datetime.now(timezone(timedelta(hours=8))), s.Client(3))
