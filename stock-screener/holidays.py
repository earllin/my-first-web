#!/usr/bin/env python3
"""更新證交所官方休市日曆 holidays.json:python holidays.py。每年 12 月公布隔年日期後執行一次。

用來分辨「整週休市」與「資料遺失」。颱風等臨時休市不在官方日曆內,只會讓程式更保守。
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
    s.HOLIDAYS.write_text(json.dumps({"source": "https://www.twse.com.tw/zh/trading/holiday.html", "checked": now.isoformat(),
                                      "years": dict(sorted({**old, **years}.items()))}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("已更新", ", ".join(f"{y}:{len(v)} 天" for y, v in years.items()))


if __name__ == "__main__":
    try:
        main()
    except s.DataError as e:
        sys.exit(f"更新失敗,保留原檔:{e}")
