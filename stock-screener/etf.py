#!/usr/bin/env python3
"""產生 docs/etf.json:常見 ETF 的收盤價、美元匯率與近 3 年含息表現(Yahoo)。只有公開資料,不含持股。

  python etf.py
"""
import json
import os
import time
from datetime import datetime, timedelta, timezone

import experiments as e
import screener as s

OUT = s.HERE.parent / "docs" / "etf.json"
# 代號: (名稱, 類別, 投資地區, 重複群組)。群組相同代表追蹤的東西幾乎一樣
LIST = {
    "0050": ("元大台灣50", "台股大盤", "台灣", "台灣大盤"), "006208": ("富邦台50", "台股大盤", "台灣", "台灣大盤"),
    "00692": ("富邦公司治理", "台股大盤", "台灣", ""), "0052": ("富邦科技", "台股科技", "台灣", ""),
    "00881": ("國泰台灣科技龍頭", "台股科技", "台灣", ""),
    "0056": ("元大高股息", "高股息", "台灣", "台股高股息"), "00878": ("國泰永續高股息", "高股息", "台灣", "台股高股息"),
    "00713": ("元大台灣高息低波", "高股息", "台灣", "台股高股息"), "00919": ("群益台灣精選高息", "高股息", "台灣", "台股高股息"),
    "00929": ("復華台灣科技優息", "高股息", "台灣", "台股高股息"),
    "00646": ("元大S&P500", "美股大盤", "美國", "美國大盤"), "00662": ("富邦NASDAQ", "美股科技", "美國", "那斯達克100"),
    "00757": ("統一FANG+", "美股科技", "美國", ""),
    "VTI": ("Vanguard 美國全市場", "美股大盤", "美國", "美國大盤"), "VOO": ("Vanguard S&P 500", "美股大盤", "美國", "美國大盤"),
    "SPY": ("SPDR S&P 500", "美股大盤", "美國", "美國大盤"), "IVV": ("iShares S&P 500", "美股大盤", "美國", "美國大盤"),
    "QQQ": ("Invesco 那斯達克100", "美股科技", "美國", "那斯達克100"), "SCHD": ("Schwab 美國股息", "高股息", "美國", ""),
    "VT": ("Vanguard 全球股票", "全球股票", "全球", ""), "VXUS": ("Vanguard 美國以外", "全球股票", "美國以外", ""),
}
# 台積電占基金的比例,需人工更新。只填查得到來源的;006208 與 0050 追蹤同一個指數
TSMC = {"day": "2026-12-11", "source": "https://pttstock.tw/0050-etf/", "weight": {"0050": .5938, "006208": .5938}}
YEARS = 3


def fetch(client, symbol, hours):
    """回傳 {日期: (收盤, 含息還原)}。hours 為交易所時區。"""
    p2 = int(time.time())
    r = client.json(f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}"
                    f"?period1={p2 - 86400 * 366 * (YEARS + 1)}&period2={p2}&interval=1d")["chart"]["result"][0]
    q = r["indicators"]
    close = q["quote"][0]["close"]
    adj = q.get("adjclose", [{}])[0].get("adjclose") or close
    return {datetime.fromtimestamp(t + hours * 3600, timezone.utc).date().isoformat(): (c, a)
            for t, c, a in zip(r["timestamp"], close, adj) if c and a}


def unsplit(rows):
    """Yahoo 會漏掉部分台股 ETF 的分割。單日剩不到六成就當成 1 拆 n,依整數倍數還原。"""
    out, f, last = {}, 1.0, None
    for d in sorted(rows):
        if last and rows[d] / last < .6:
            n = round(last / rows[d])
            print(f"  {d} 還原 1 拆 {n},當日漲跌 {rows[d] * n / last - 1:+.1%}")
            f *= n
        out[d], last = rows[d] * f, rows[d]
    return out


def perf(rows):
    """近 3 年含息年化報酬與最大回撤;歷史不足回傳 None。"""
    last = max(rows)
    want = (datetime.fromisoformat(last) - timedelta(days=round(365.25 * YEARS))).date().isoformat()
    days = [d for d in sorted(rows) if d >= want]
    if min(rows) > want or len(days) < 200 * YEARS:
        return None
    y, dd = e.stats([rows[d] for d in days], YEARS)
    return [round(y, 4), round(dd, 4)]


def main():
    client = s.Client(1.5)
    fx = fetch(client, "TWD%3DX", 0)
    items = {}
    for code, (name, kind, region, group) in LIST.items():
        us = code.isalpha()
        rows = fetch(client, code if us else code + ".TW", -5 if us else 8)
        total = {d: a for d, (_, a) in rows.items()}
        if not us:
            total = unsplit(total)
        day = max(rows)
        items[code] = {"name": name, "kind": kind, "region": region, "group": group, "cur": "USD" if us else "TWD",
                       "price": round(rows[day][0], 4), "day": day, "perf": perf(total)}
        print(code, name, day, items[code]["price"], items[code]["perf"])
    day = max(fx)
    data = {"checked": datetime.now(timezone.utc).isoformat(timespec="seconds"), "years": YEARS,
            "fx": {"rate": round(fx[day][0], 4), "day": day}, "tsmc": TSMC, "items": items}
    if not 20 < data["fx"]["rate"] < 50:
        raise SystemExit(f"匯率不合理:{data['fx']}")
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    os.replace(tmp, OUT)        # 全部成功才換掉舊檔
    print("已更新", OUT)


if __name__ == "__main__":
    main()
