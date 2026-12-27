#!/usr/bin/env python3
"""方法實驗:快速版鱷魚口、爛盤強勢股、跌深買進、反向 ETF。結果整理在 docs/experiments.json。

  python experiments.py chips    快速版鱷魚口與爛盤強勢股(需 backtest.sqlite)
  python experiments.py methods  選股頁的突破類方法:純突破、帶量突破、均線多頭、強勢動能
  python experiments.py index    跌深買進、反向 ETF、0050 均線(會向 Yahoo 下載 3 檔歷史)
"""
import json
import random
import statistics as st
import sys
import time
from bisect import bisect_left
from datetime import date, datetime, timezone

import backtest as b
import screener as s

ETF_BUY, ETF_SELL = b.FEE, b.FEE + 0.001


def mean_ci(groups):
    """以組(週或事件)為單位重抽的 95% 信賴區間。"""
    rnd = random.Random(1)
    boot = sorted(st.fmean([v for _ in groups for v in rnd.choice(groups)]) for _ in range(2000))
    return f"[{boot[50]:+.2%}~{boot[1949]:+.2%}]"


# ---------- 籌碼與強勢股 ----------
def chips():
    db = b.open_db()
    days, X = b.load(db)
    weeks = [r[0] for r in db.execute("select day from weeks order by day")]
    listed = {r[0] for r in db.execute("select code from listed")}
    start, n = b.first_day(days, weeks), len(days)
    tw = [dict(db.execute("select * from twii")).get(d) for d in days]
    ot = [dict(db.execute("select * from idx")).get(d) for d in days]
    bench = lambda t: t[6][t[2] - 1] / t[6][t[0]] - 1
    go = lambda c, f: [(*t, c, tw if c in listed else ot) for t in b.walk(X[c], n, start, f)]
    up = lambda i: i >= 59 and tw[i] > sum(tw[i - 59:i + 1]) / 60
    C = {}
    for w, c, r, g in db.execute("select * from chips where retail is not null"):
        C.setdefault(c, {})[w] = (r, g)
    sample = [r[0] for r in db.execute("select code from sample2 order by market, ord")]

    def chip(c, i, k):
        """連續 k 週。由新到舊檢查,因為歷史籌碼就是這個順序補的。"""
        j = bisect_left(weeks, days[i].replace("-", ""))
        if j < k + 1:
            return None
        v = [C.get(c, {}).get(w) for w in weeks[j - k - 1:j]]
        for new, old in zip(v[::-1], v[-2::-1]):
            if new is None or old is None:
                return None
            if not new[0] < old[0] - 1e-9:
                return False
        return v[-1][1] > v[0][1] + 1e-9

    pick = lambda k, want: [t for c in sample for t in go(c, lambda i: chip(c, i, k) is want)]
    ok = {k: pick(k, True) for k in (3, 2, 1)}
    for k in ok:
        b.summary(f"鱷魚口連 {k} 週", ok[k], bench)
        b.summary(f"  連 {k} 週,大盤在季線上", [t for t in ok[k] if up(t[0])], bench)
        b.difference(f"  連 {k} 週符合減不符合", ok[k], pick(k, False))
    b.summary("連 2 週,拿掉最賺的 5 筆", sorted(ok[2], key=lambda t: -t[3])[5:], bench)
    mid = (start + n) // 2
    b.summary("連 2 週,前半", [t for t in ok[2] if t[0] < mid], bench)
    b.summary("連 2 週,後半", [t for t in ok[2] if t[0] >= mid], bench)
    first = max(start, 60)
    print("季線下天數", sum(not up(i) for i in range(first, n)))
    for back in (20, 40, 60):
        rank = {}
        for i in range(first, n):
            if up(i):
                continue
            r = sorted(((x.c[i] / x.c[i - back] - 1, c) for c, x in X.items()
                        if x.c[i] and x.c[i - back] and sum(x.v[i - 19:i + 1]) / 20 >= 5e7
                        and not any(j in x.bad for j in range(i - back, i + 1))), reverse=True)
            rank[i] = {c: k / len(r) for k, (_, c) in enumerate(r)}
        for top in (.05, .10):
            b.summary(f"季線下突破,{back} 日漲幅前 {top:.0%}",
                      [t for c in X for t in go(c, lambda i: rank.get(i, {}).get(c, 1) < top)], bench)


def methods():
    """全市場,同一期間、同一套進出場。條件在回測前就定好,只跑一次。"""
    db = b.open_db()
    days, X = b.load(db)
    listed = {r[0] for r in db.execute("select code from listed")}
    n, start = len(days), 60
    tw = [dict(db.execute("select * from twii")).get(d) for d in days]
    ot = [dict(db.execute("select * from idx")).get(d) for d in days]
    bench = lambda t: t[6][t[2] - 1] / t[6][t[0]] - 1
    up = [i >= 59 and tw[i] > sum(tw[i - 59:i + 1]) / 60 for i in range(n)]
    clean = lambda x, i: x.c[i] and all(x.c[i - 60:i + 1]) and not any(j in x.bad for j in range(i - 59, i + 1))
    rank = {}
    for i in range(start, n):
        r = sorted(((x.c[i] / x.c[i - 60] - 1, c) for c, x in X.items()
                    if clean(x, i) and sum(x.v[i - 19:i + 1]) / 20 >= 5e7), reverse=True)
        rank[i] = {c: k / len(r) for k, (_, c) in enumerate(r)}
    avg = lambda x, i, k: sum(x.c[i - k + 1:i + 1]) / k
    rules = {"純突破": lambda c, x, i: True,
             "帶量突破": lambda c, x, i: x.v[i] >= 2 * sum(x.v[i - 20:i]) / 20,
             "均線多頭": lambda c, x, i: clean(x, i) and avg(x, i, 5) > avg(x, i, 20) > avg(x, i, 60),
             "強勢動能": lambda c, x, i: rank[i].get(c, 1) < s.STRONG_TOP}
    mid, base = (start + n) // 2, None
    print(f"{days[start]} 至 {days[-1]},加權 {tw[-1] / tw[start] - 1:+.1%}")
    for name, rule in rules.items():
        t = [(*q, c, tw if c in listed else ot) for c, x in X.items() for q in b.walk(x, n, start, lambda i: rule(c, x, i))]
        b.summary(name, t, bench)
        b.summary("  大盤在季線上", [q for q in t if up[q[0]]], bench)
        b.summary("  前半", [q for q in t if q[0] < mid], bench)
        b.summary("  後半", [q for q in t if q[0] >= mid], bench)
        base = base or t
        if t is not base:
            b.difference("  減純突破", t, base)


# ---------- 指數與 ETF ----------
def history(client, symbol):
    res = client.json(f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}"
                      f"?period1=1000000000&period2={int(time.time())}&interval=1d")["chart"]["result"][0]
    q, adj, out = res["indicators"]["quote"][0], res["indicators"]["adjclose"][0]["adjclose"], {}
    for t, o, c, a in zip(res["timestamp"], q["open"], q["close"], adj):
        if o and c and a:
            out[datetime.fromtimestamp(t + 28800, timezone.utc).date().isoformat()] = (o * a / c, a)
    return out


def repair(etf, index, mult):
    """Yahoo 漏還原部分 ETF 分割。單日報酬與指數倍數差超過 15 個百分點時,以指數報酬代替那一天。"""
    out, f, last = {}, 1.0, None
    for d in sorted(etf):
        o, c = etf[d]
        if last and d in index and last in index:
            real, want = c / etf[last][1] - 1, mult * (index[d][1] / index[last][1] - 1)
            if abs(real - want) > .15:
                print(f"  修正 {last}→{d}:{real:+.1%} 改為 {want:+.1%}")
                f *= (1 + want) / (1 + real)
        out[d], last = (o * f, c * f), d
    return out


def index():
    client = s.Client(1)
    tw = history(client, "%5ETWII")
    e50 = repair({d: v for d, v in history(client, "0050.TW").items() if d >= "2010"}, tw, 1)
    inv = repair(history(client, "00632R.TW"), tw, -1)
    days = sorted(tw)
    c, pos = [tw[d][1] for d in days], {d: i for i, d in enumerate(days)}
    ma = lambda i, n: sum(c[i - n + 1:i + 1]) / n

    def hold(name, etf, want):
        """收盤決定,隔天開盤換手。"""
        ds, cur, eq, peak, dd, turns = [d for d in days if d in etf], False, 1.0, 1.0, 0.0, 0
        for y, d in zip(ds, ds[1:]):
            w = pos[y] >= 240 and bool(want(pos[y]))
            (o, close), prev = etf[d], etf[y][1]
            if w != cur:
                eq *= (1 - ETF_BUY) * close / o if w else o / prev * (1 - ETF_SELL)
                cur, turns = w, turns + 1
            elif cur:
                eq *= close / prev
            peak = max(peak, eq)
            dd = min(dd, eq / peak - 1)
        years = (date.fromisoformat(ds[-1]) - date.fromisoformat(ds[0])).days / 365.25
        print(f"{name}: {ds[0]} 起 累積 {eq - 1:+.1%} 年化 {eq ** (1 / years) - 1:+.1%} 最大回撤 {dd:.1%} 換手 {turns}")

    hold("反一,季線下持有", inv, lambda i: c[i] < ma(i, 60))
    hold("反一,季線下且季線下彎", inv, lambda i: c[i] < ma(i, 60) < ma(i - 5, 60))
    hold("反一,月線與季線空頭排列", inv, lambda i: c[i] < ma(i, 20) < ma(i, 60))
    hold("反一,年線下持有", inv, lambda i: c[i] < ma(i, 240))
    hold("反一,創 60 日新低後持有至站上 10 日線", inv, lambda i: c[i] < ma(i, 10) and c[i] <= min(c[i - 60:i]))
    hold("0050,季線上持有", e50, lambda i: c[i] > ma(i, 60))
    hold("0050,年線上持有", e50, lambda i: c[i] > ma(i, 240))
    hold("0050,一直持有", e50, lambda i: True)

    # 跌深買進用指數本身,才能包含 2001、2008 年。隔日收盤買,抱滿天數,扣 0.4% 成本
    def dips(th, keep):
        out, k = [], 60
        while k < len(c) - 1 - keep:
            if c[k] / ma(k, 60) - 1 < th:
                out.append((days[k], c[k + 1 + keep] / c[k + 1] - 1 - .004))
                k += keep + 1
            else:
                k += 1
        return out
    for keep in (10, 20, 40):
        for th in (-.08, -.10, -.12, -.15, 9):
            r = dips(th, keep)
            old, new = [v for d, v in r if d < "2010"], [v for d, v in r if d >= "2010"]
            f = lambda v: f"{len(v)} 次 平均 {st.fmean(v):+.2%} 勝率 {sum(x > 0 for x in v) / len(v):.0%} 最差 {min(v):+.1%}" if v else "無"
            name = "任意時點" if th == 9 else f"低於季線 {-th:.0%}"
            print(f"{name},抱 {keep} 天: 全部 {f([v for _, v in r])} {mean_ci([[v] for _, v in r])} | 2010 前 {f(old)} | 2010 後 {f(new)}")


if __name__ == "__main__":
    {"chips": chips, "methods": methods, "index": index}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: print(__doc__))()
