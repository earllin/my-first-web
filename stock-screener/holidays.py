#!/usr/bin/env python3
"""更新證交所官方休市日曆 holidays.json:python holidays.py。每年 12 月公布隔年日期後執行一次。

用來分辨「休市」與「資料遺失」。颱風等臨時休市不在年度日曆內,執行時會用證交所的每月成交資訊
(列出該月所有交易日)確認:那天不在清單上、前後日期都在,才記為臨時休市。
"""
import json
import re
import sys
import time
from datetime import date

import screener as s

URL = "https://www.twse.com.tw/rwd/zh/holidaySchedule/holidaySchedule?response=json&date={}0101"


def parse(d, year):
    """回傳該年休市的平日。「開始交易日」「最後交易日」是有開市的日子,要排除。"""
    fields = d.get("fields") or []
    if d.get("stat") != "ok" or d.get("queryYear") != year or not {"日期", "名稱"} <= set(fields):
        raise s.DataError(f"{year} 年休市日曆格式與預期不同")
    day, name, out = fields.index("日期"), fields.index("名稱"), set()
    for r in d["data"]:
        if not re.fullmatch(rf"{year}-\d\d-\d\d", r[day]):
            raise s.DataError(f"休市日曆日期異常:{r[day]}")
        if not re.search(r"(開始|最後)交易日", r[name]) and date.fromisoformat(r[day]).weekday() < 5:
            out.add(r[day])
    if not 8 <= len(out) <= 30:
        raise s.DataError(f"{year} 年休市 {len(out)} 天,不合理")
    return sorted(out)


def listed_days(client, month):
    """證交所每月成交資訊裡的交易日。month 為 2026-07。"""
    d = client.json(f"https://www.twse.com.tw/exchangeReport/FMTQIK?response=json&date={month.replace('-', '')}01")
    if d.get("stat") != "OK" or not d.get("data"):
        raise s.DataError(f"證交所 {month} 成交資訊回應異常:{d.get('stat')}")
    return {f"{int(y) + 1911}-{m}-{x}" for y, m, x in (r[0].split("/") for r in d["data"])}


def temporary(days, off, listed):
    """days(行情日期)之間的平日,不在年度日曆、也不在官方交易日清單。清單要涵蓋那天前後才算數。"""
    out = []
    for d in s.weekday_holes(days, off):
        month = listed(d[:7])
        if d not in month and min(month) < d < max(month):
            out.append(d)
    return out


def main():
    client, now, years = s.Client(3), date.today(), {}
    for year in range(now.year - 1, now.year + 2):
        try:
            years[str(year)] = parse(client.json(URL.format(year)), year)
        except s.DataError as e:
            if year <= now.year:
                raise
            print(f"隔年日曆尚未公布,略過:{e}")
        time.sleep(1)
    old = json.loads(s.HOLIDAYS.read_text(encoding="utf-8"))["years"] if s.HOLIDAYS.exists() else {}
    kept = json.loads(s.HOLIDAYS.read_text(encoding="utf-8")).get("temporary", []) if s.HOLIDAYS.exists() else []
    db, cache = s.open_db(s.HERE / "cache.sqlite"), {}
    days = [d for d, _ in s.index_history(db)]
    db.close()
    off = {d for v in years.values() for d in v} | set(kept)
    extra = temporary(days, off, lambda m: cache.get(m) or cache.setdefault(m, listed_days(client, m)))
    print("新確認的臨時休市:", "、".join(extra) or "無")
    s.HOLIDAYS.write_text(json.dumps({"source": "https://www.twse.com.tw/zh/trading/holiday.html", "checked": now.isoformat(),
                                      "years": dict(sorted({**old, **years}.items())), "temporary": sorted({*kept, *extra})}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("已更新", ", ".join(f"{y}:{len(v)} 天" for y, v in years.items()))


if __name__ == "__main__":
    try:
        main()
    except s.DataError as e:
        sys.exit(f"更新失敗,保留原檔:{e}")
