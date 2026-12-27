#!/usr/bin/env python3
"""方法實驗:快速版鱷魚口、爛盤強勢股、跌深買進、反向 ETF。結果整理在 docs/experiments.json。

  python experiments.py chips    快速版鱷魚口與爛盤強勢股(需 backtest.sqlite)
  python experiments.py methods  選股頁的突破類方法:純突破、帶量突破、均線多頭、強勢動能
  python experiments.py long-data [2]   下載隨機 600 檔自 2010 年起的股價(約 15 分鐘);2 是不重複的第二批
  python experiments.py long [2]        長期檢驗:隨機對照、滑價、逐年、帳戶模擬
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
    shut = s.shut_weeks(days)

    def chip(c, i, k):
        """連續 k 週。由新到舊檢查,因為歷史籌碼就是這個順序補的。"""
        j = bisect_left(weeks, days[i].replace("-", ""))
        if j < k + 1 or s.weeks_problem(weeks[j - k - 1:j], days[i], shut):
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


# ---------- 長期檢驗 ----------
LONG = "long2.sqlite" if sys.argv[2:] == ["2"] else "long.sqlite"
SLIP = 0.002        # 單邊滑價假設


def long_data():
    db = b.open_db(LONG)
    for m in "TO":
        b.yahoo(db, m, date(2010, 1, 1), date(2026, 12, 24), 1.5, 600, LONG == "long2.sqlite")


def group_ci(rows, key):
    g = {}
    for k, v in rows:
        g.setdefault(key(k), []).append(v)
    return st.fmean(v for _, v in rows), mean_ci(list(g.values()))


def account(trades, X, n, start, seed, slots=5):
    """一個帳戶:最多 5 檔、每檔兩成。同天訊號太多就隨機挑。回傳每日淨值。"""
    rnd, by = random.Random(seed), {}
    for t in trades:
        by.setdefault(t[1], []).append(t)
    cash, held, curve = 1.0, [], []
    for i in range(start, n):
        for h in [h for h in held if h[0][2] <= i]:      # 出場日入帳
            cash += h[1] * (1 + h[0][3] - 2 * SLIP)
            held.remove(h)
        worth = cash + sum(h[2] for h in held)
        new = by.get(i, [])
        rnd.shuffle(new)
        for t in new[:max(0, slots - len(held))]:
            if t[2] > i and cash > 0:
                m = min(cash, worth / slots)
                cash -= m
                held.append([t, m, m])
        for h in held:
            x, e = X[h[0][5]], h[0][1]
            if x.c[i] and x.o[e]:
                h[2] = h[1] * x.c[i] / x.o[e]
        curve.append(cash + sum(h[2] for h in held))
    return curve


def stats(curve, years):
    top, dd = 0, 0
    for v in curve:
        top = max(top, v)
        dd = min(dd, v / top - 1)
    return (curve[-1] / curve[0]) ** (1 / years) - 1, dd


def filled(x):
    """停牌日沿用前一天收盤,並附累計值,方便算長天期均線。"""
    c, last, acc = [], None, [0.0]
    for v in x.c:
        last = v or last
        c.append(last)
        acc.append(acc[-1] + (last or 0))
    return c, lambda i, k: (acc[i + 1] - acc[i + 1 - k]) / k


def minervini(x):
    """Minervini 趨勢樣板(價格部分):收盤 > 50 > 150 > 200 日線、200 日線上揚、離 52 週高低點的位置。"""
    c, avg = filled(x)

    def ok(i):
        if i < 252 or c[i - 252] is None or any(j in x.bad for j in range(i - 251, i + 1)):
            return False
        w = c[i - 251:i + 1]
        return (c[i] > avg(i, 50) > avg(i, 150) > avg(i, 200) > avg(i - 21, 200)
                and c[i] >= 1.3 * min(w) and c[i] >= .75 * max(w))
    return ok


def swing(x, start, n, liquid, enter, leave):
    """條件成立隔天開盤買,另一條件成立隔天開盤賣。"""
    out, i = [], start
    while i < n - 1:
        if not (i in liquid and enter(i) and x.o[i + 1]):
            i += 1
            continue
        e = i + 1
        j = next((j for j in range(e, n - 1) if leave(j) and x.o[j + 1]), None)
        k = j + 1 if j else max(t for t in range(e, n) if x.c[t])
        got = x.o[k] if j else x.c[k]
        if not any(t in x.bad for t in range(e, k + 1)):
            out.append((i, e, k, got * (1 - b.FEE - b.TAX) / (x.o[e] * (1 + b.FEE)) - 1, ""))
        i = k
    return out


def rotate(days, X, liquid, start, n):
    """每月第一個交易日排名,隔天開盤換股,等權重 10 檔。對照組是所有合格股票等權重。"""
    turn = [i for i in range(start, n - 1) if days[i][:7] != days[i - 1][:7]]
    score = {"月動能(過去 12 個月,略過最近 1 個月)": lambda c, i: c[i - 21] / c[i - 252],
             "接近 52 週高點": lambda c, i: c[i] / max(c[i - 251:i + 1]),
             "低波動(60 日)": lambda c, i: -st.pstdev(c[j] / c[j - 1] for j in range(i - 59, i + 1))}
    F = {k: filled(x)[0] for k, x in X.items()}
    skip = []
    names = [(k, q) for k in score for q in range(20)]      # 同分很多(都在最高點),隨機挑 20 次
    held, month, rnd = {k: set() for k in names}, {k: [] for k in names}, random.Random(3)
    base = []
    for i, z in zip(turn, turn[1:]):
        pool = {}
        for c in liquid[i]:
            x = X[c]
            if F[c][i - 252] and x.o[i + 1] and x.o[i + 1] / F[c][i] < 1.095 and not any(j in x.bad for j in range(i - 251, z + 2)):
                pool[c] = (x.o[z + 1] or F[c][z]) / x.o[i + 1] - 1
        if len(pool) < 20:          # Yahoo 缺當天資料,各組同樣略過這個月
            skip.append(days[i])
            continue
        base.append(st.fmean(pool.values()))
        val = {k: {c: -f(F[c], i) for c in pool} for k, f in score.items()}
        for name in names:
            top = set(sorted(pool, key=lambda c: (val[name[0]][c], rnd.random()))[:10])
            new = len(top - held[name]) / 10
            held[name] = top
            month[name].append(st.fmean(pool[c] for c in top) - new * (2 * b.FEE + b.TAX + 2 * SLIP))
    print(f"\n每月換股,{days[turn[0]]} 起 {len(turn) - 1} 個月,略過 {skip or '無'}")

    def year(m):
        curve = [1.0]
        for v in m:
            curve.append(curve[-1] * (1 + v))
        return stats(curve, len(m) / 12)

    for k in score:
        runs = [month[k, q] for q in range(20)]
        ys = sorted(year(m) for m in runs)
        diff = [[st.fmean(m) - z] for m, z in zip(zip(*runs), base)]
        half = len(base) // 2
        print(f"{k}: 年化中位 {ys[10][0]:+.1%}({ys[0][0]:+.1%}~{ys[-1][0]:+.1%})最大回撤(月)中位 {sorted(y[1] for y in ys)[10]:.0%}"
              f" 每月贏對照 {st.fmean(v[0] for v in diff):+.2%} {mean_ci(diff)}"
              f" 前半 {st.fmean(v[0] for v in diff[:half]):+.2%} 後半 {st.fmean(v[0] for v in diff[half:]):+.2%}")
    print("全部等權重(對照,不計成本): 年化 {:+.1%} 最大回撤(月) {:.0%}".format(*year(base)))


def long():
    db = b.open_db(LONG)
    days, X = b.load(db)
    n, start = len(days), 252
    tw = [dict(db.execute("select * from twii")).get(d) for d in days]
    up = [i >= 59 and tw[i] > sum(tw[i - 59:i + 1]) / 60 for i in range(n)]
    clean = lambda x, i: x.c[i] and all(x.c[i - 60:i + 1]) and not any(j in x.bad for j in range(i - 59, i + 1))
    rank, year = {}, [d[:4] for d in days]
    liquid = {i: [] for i in range(start, n)}
    for c, x in X.items():
        run = sum(x.v[start - 20:start])
        for i in range(start, n):
            run += x.v[i] - x.v[i - 20]
            if x.c[i] and run / 20 >= 5e7:
                liquid[i].append(c)
    for i in range(start, n):
        r = sorted(((X[c].c[i] / X[c].c[i - 60] - 1, c) for c in liquid[i] if clean(X[c], i)), reverse=True)
        rank[i] = {c: k / len(r) for k, (_, c) in enumerate(r)}
    avg = lambda x, i, k: sum(x.c[i - k + 1:i + 1]) / k
    rules = {"純突破": lambda c, x, i: True,
             "帶量突破": lambda c, x, i: x.v[i] >= 2 * sum(x.v[i - 20:i]) / 20,
             "均線多頭": lambda c, x, i: clean(x, i) and avg(x, i, 5) > avg(x, i, 20) > avg(x, i, 60),
             "強勢動能": lambda c, x, i: rank[i].get(c, 1) < s.STRONG_TOP}
    sets = {k: [(*q, c) for c, x in X.items() for q in b.walk(x, n, start, lambda i: up[i] and f(c, x, i))]
            for k, f in rules.items()}
    sets["Minervini 樣板+突破"], sets["MACD(10/21 日均線)"], sets["RSI(14)低於 30 買、高於 70 賣"] = [], [], []
    ok = {c: set() for c in X}
    for i, v in liquid.items():
        for c in v:
            ok[c].add(i)
    for c, x in X.items():
        f, (p, ma) = minervini(x), filled(x)
        sets["Minervini 樣板+突破"] += [(*q, c) for q in b.walk(x, n, start, lambda i: up[i] and rank[i].get(c, 1) < .3 and f(i))]
        cross = lambda i: ma(i, 10) > ma(i, 21)
        sets["MACD(10/21 日均線)"] += [(*q, c) for q in swing(x, start, n, ok[c], lambda i: p[i - 30] and cross(i) and not cross(i - 1),
                                                          lambda i: not cross(i))]
        g = l = None
        r = [50.0] * n
        for i in range(1, n):
            if p[i - 1]:
                d = p[i] - p[i - 1]
                g, l = (max(d, 0), max(-d, 0)) if g is None else ((g * 13 + max(d, 0)) / 14, (l * 13 + max(-d, 0)) / 14)
                r[i] = 100 * g / (g + l) if g + l else 50
        sets["RSI(14)低於 30 買、高於 70 賣"] += [(*q, c) for q in swing(x, start, n, ok[c], lambda i: r[i] < 30, lambda i: r[i] > 70)]
    # 對照:同樣的流動性、大盤開關與出場規則,但隨機挑日子買
    rnd, out = random.Random(7), []
    for i in range(start, n - 1):
        if up[i]:
            for c in liquid[i]:
                x = X[c]
                if rnd.random() < .03 and clean(x, i):
                    t = b.trade(x, i, x.c[i])
                    if t and not any(j in x.bad for j in range(t[0], t[1] + 1)):
                        out.append((i, *t, c))
    sets["隨機買進(對照)"] = out
    print(f"{days[start]} 至 {days[-1]},{len(X)} 檔,大盤在季線上才買,每邊滑價 {SLIP:.1%}")
    span = (n - start) / 245
    month = lambda i: days[i][:7]
    pct = lambda v: f"{v:+.2%}"
    for name, t in sets.items():
        net = [(q[1], q[3] - 2 * SLIP) for q in t]
        m, ci = group_ci(net, month)
        ex, eci = group_ci([(q[1], q[3] - 2 * SLIP - (tw[q[2] - 1] / tw[q[0]] - 1)) for q in t], month)
        print(f"{name}: {len(t)} 筆 勝率 {sum(v > 0 for _, v in net) / len(net):.1%} 未計滑價 {pct(m + 2 * SLIP)} 計滑價 {pct(m)} {ci} 超額 {pct(ex)} {eci}")
        ys = {}
        for i, v in net:
            ys.setdefault(year[i], []).append(v)
        print("  逐年 " + " ".join(f"{y[2:]}:{st.fmean(v):+.1%}" for y, v in sorted(ys.items())))
        sims = sorted(stats(account(t, X, n, start, k), span) for k in range(20))
        print(f"  帳戶(20 次隨機挑股):年化中位 {sims[10][0]:+.1%},最差 {sims[0][0]:+.1%},最好 {sims[-1][0]:+.1%};最大回撤中位 {sorted(v[1] for v in sims)[10]:.0%}")
        if t is not out:
            b.difference("  減隨機買進", t, out)
    print("加權指數(不含息):年化 {:+.1%},最大回撤 {:.0%}".format(*stats(tw[start:], span)))
    rotate(days, X, liquid, start, n)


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
    {"chips": chips, "methods": methods, "long": long, "long-data": long_data, "index": index}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: print(__doc__))()
