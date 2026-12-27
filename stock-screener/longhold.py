#!/usr/bin/env python3
"""第三階段研究:出場規則、低換手策略與 ETF 配置。規則與門檻見 RESEARCH_PLAN.md,只供研究,不影響選股頁。

  python longhold.py exits       A 出場規則
  python longhold.py accounts    A 連續操作的帳戶
  python longhold.py books       B 低換手策略、C 成本敏感度
  python longhold.py etf         E ETF 配置
  python longhold.py premium     E ETF 折溢價(會向證交所查 10 次)

需要 long.sqlite、long2.sqlite(experiments.py long-data)與 long-bench.sqlite(加權報酬指數)。
"""
import math
import random
import sqlite3
import statistics as st
import sys
from bisect import bisect_left

import backtest as b
import experiments as e
import screener as s

COSTS = {"零成本": (0, 0, 0), "低成本": (.0004, .003, .001), "目前": (b.FEE, b.TAX, .002), "高滑價": (b.FEE, b.TAX, .005)}    # 手續費、證交稅、單邊滑價
YEAR = 245
ETF = "0050"


# ---------- 資料 ----------
def clean(x):
    """減資、分割等異常跳動日的報酬改為 0:把那天以前的價格整段縮放。訊號仍會避開這些日子。"""
    f, last = 1.0, None
    for i in range(len(x.c) - 1, -1, -1):
        if x.c[i] is None:
            continue
        if last is not None and last in x.bad:
            f *= x.raw / x.c[i]                 # 讓前一個收盤等於跳動日收盤
        x.raw, last = x.c[i], i
        x.o[i], x.h[i], x.l[i], x.c[i] = (v * f for v in (x.o[i], x.h[i], x.l[i], x.c[i]))
    return x


class Panel:
    def __init__(self, days, X, tw, etf, second=()):
        """tw:加權指數;etf:{日期: (還原開盤, 還原收盤)}。second:第二批股票。"""
        self.days, self.tw, self.n, self.second = days, tw, len(days), set(second)
        self.X = {c: clean(x) for c, x in X.items()}
        n = self.n
        self.F, self.acc, self.val, self.lastbad = {}, {}, {}, {}
        for c, x in self.X.items():
            fill, acc, val, bad, last, run, k = [], [0.0], [], [], None, 0.0, -10 ** 9
            for i in range(n):
                last = x.c[i] if x.c[i] is not None else last
                fill.append(last)
                acc.append(acc[-1] + (last or 0))
                run += x.v[i] - (x.v[i - 20] if i >= 20 else 0)
                val.append(run / 20)
                k = i if last is None or i in x.bad else k          # 還沒上市的日子也算不可用
                bad.append(k)
            self.F[c], self.acc[c], self.val[c], self.lastbad[c] = fill, acc, val, bad
        y = b.Stock([], [], {}, n)
        for i, d in enumerate(days):
            if d in etf:
                y.o[i], y.c[i] = etf[d]
                y.h[i], y.l[i] = max(etf[d]), min(etf[d])
        self.X[ETF] = y
        last, self.F[ETF] = None, []
        for v in y.c:
            last = v or last
            self.F[ETF].append(last)
        acc = [0.0]
        for v in tw:
            acc.append(acc[-1] + v)
        self.twma = lambda i, k: (acc[i + 1] - acc[i + 1 - k]) / k
        self.codes = [c for c in self.X if c != ETF]

    def ma(self, c, i, k):
        return (self.acc[c][i + 1] - self.acc[c][i + 1 - k]) / k

    def ok(self, c, i, back):
        """第 i 天有成交、流動性達標,且回看期間都有資料、沒有異常跳動。"""
        return self.X[c].c[i] is not None and self.val[c][i] >= 5e7 and self.lastbad[c][i] < i - back

    def gain(self, c, i, k):
        return self.F[c][i] / self.F[c][i - k] - 1

    def weak(self, i):
        return self.tw[i] < self.twma(i, 60)

    def regime(self, i):
        up, rise = not self.weak(i), self.twma(i, 60) > self.twma(i - 20, 60)
        return "多頭" if up and rise else "空頭" if not up and not rise else "盤整"

    def limit(self, i):
        return .07 if self.days[i] < "2015-06-01" else .10

    def can_buy(self, c, i):
        """開盤有成交且沒有漲停。"""
        x, p = self.X[c], self.F[c][i - 1]
        return x.o[i] is not None and i not in x.bad and (c == ETF or x.o[i] / p - 1 < self.limit(i) - .005)

    def can_sell(self, c, i):
        """開盤有成交且不是整天鎖跌停。"""
        x, p = self.X[c], self.F[c][i - 1]
        return x.o[i] is not None and not (c != ETF and x.h[i] == x.l[i] and x.o[i] / p - 1 < -(self.limit(i) - .005))


def rates(c, cost):
    """(買進成本率, 賣出成本率)。0050 的證交稅 0.1%,滑價為個股的四分之一。"""
    fee, tax, slip = cost
    return (fee + slip / 4, fee + min(tax, .001) + slip / 4) if c == ETF else (fee + slip, fee + tax + slip)


# ---------- 統計 ----------
def blocks(groups, block=6, reps=2000, level=.95):
    """groups:依時間排序的 [(總和, 筆數)]。以連續 block 組為一塊重抽,回傳平均的信賴區間。"""
    n, rnd = len(groups), random.Random(1)
    A, N = [0.0], [0]
    for v, k in groups + groups:
        A.append(A[-1] + v)
        N.append(N[-1] + k)
    out = []
    for _ in range(reps):
        a = k = 0
        for _ in range(math.ceil(n / block)):
            j = rnd.randrange(n)
            a, k = a + A[j + block] - A[j], k + N[j + block] - N[j]
        if k:
            out.append(a / k)
    out.sort()
    t = int(len(out) * (1 - level) / 2)
    return out[t], out[-1 - t]


def by_month(rows, days):
    """[(日序, 值)] -> 每月 (總和, 筆數),沒有值的月份也保留。"""
    g = {}
    lo, hi = min(i for i, _ in rows), max(i for i, _ in rows)
    for i in range(lo, hi + 1):
        g.setdefault(days[i][:7], [0.0, 0])
    for i, v in rows:
        q = g[days[i][:7]]
        q[0] += v
        q[1] += 1
    return [tuple(v) for _, v in sorted(g.items())]


def perf(nav):
    """每日淨值 -> 年化、最大回撤、夏普(無風險利率 0)、Calmar。"""
    r = [y / x - 1 for x, y in zip(nav, nav[1:])]
    top = dd = 0.0
    for v in nav:
        top = max(top, v)
        dd = min(dd, v / top - 1)
    year, sd = (nav[-1] / nav[0]) ** (YEAR / len(r)) - 1, st.pstdev(r)
    return {"year": year, "dd": dd, "sharpe": st.fmean(r) / sd * YEAR ** .5 if sd else 0.0, "calmar": year / -dd if dd else 0.0}


p2 = lambda v: "無" if v is None else f"{v:+.2%}"
p1 = lambda v: "無" if v is None else f"{v:+.1%}"


# ---------- A 出場規則 ----------
def orig(three=True):
    def rule(P, c, e, buy, j, st8):
        x, ma = P.F[c], P.ma
        if x[j] < ma(c, j, 20):
            return 1
        if three and j == e + 2 and x[j] <= buy:
            return 1
        if not st8.get("half") and x[j] > buy and x[j] < ma(c, j, 5):
            st8["half"] = True
            return .5
        return 0
    return rule


def atr(P, c, i, k=20):
    x, out = P.X[c], []
    for j in range(max(1, i - k + 1), i + 1):
        if x.c[j] is not None:
            p = P.F[c][j - 1]
            out.append(max(x.h[j], p) - min(x.l[j], p))
    return st.fmean(out)


def trail(P, c, e, buy, j, st8):
    x = P.F[c]
    st8["top"] = max(st8.get("top", buy), x[j])
    st8["stop"] = max(st8.get("stop", buy - 3 * atr(P, c, e - 1)), st8["top"] - 3 * atr(P, c, j))
    return 1 if x[j] < st8["stop"] else 0


EXITS = {"原版": orig(), "取消3天": orig(False),
         **{f"固定{k}天": (lambda k: lambda P, c, e, buy, j, st8: 1 if j >= e + k - 1 else 0)(k) for k in (5, 10, 20, 60, 120)},
         "跌破月線": lambda P, c, e, buy, j, st8: 1 if P.F[c][j] < P.ma(c, j, 20) else 0,
         "跌破季線": lambda P, c, e, buy, j, st8: 1 if P.F[c][j] < P.ma(c, j, 60) else 0,
         "ATR 停損": trail}


def enter(P, c, i):
    """突破隔天的成交價,規則同 backtest.trade。買不到回傳 None。"""
    x, prev, e = P.X[c], b.signal(P.X[c], i), i + 1
    if not prev or e >= P.n or x.o[e] is None or e in x.bad:
        return None
    high = prev * (1 + s.CHASE)
    if prev <= x.o[e] <= high:
        return x.o[e]
    return high if x.o[e] > high and x.l[e] <= high else prev if x.o[e] < prev and x.h[e] >= prev else None


def leave(P, c, e, buy, rule):
    """收盤判斷,下一個能成交的開盤賣。回傳成交明細 [(日, -1 或賣出比例, 價格)]。"""
    fills, left, want, state = [(e, -1, buy)], 1.0, 0, {}
    for j in range(e, P.n):
        if want and j > e and P.can_sell(c, j):
            part = min(left, want)
            fills.append((j, part, P.X[c].o[j]))
            left, want = left - part, 0
            if left <= 0:
                return fills
        if P.X[c].c[j] is not None:
            want = max(want, rule(P, c, e, buy, j, state))
    return fills + [(P.n - 1, left, P.F[c][-1])]


def net(fills, cost=COSTS["目前"], code=""):
    buy, sell = rates(code, cost)
    return sum(k * p for _, k, p in fills[1:]) * (1 - sell) / (fills[0][2] * (1 + buy)) - 1


def exits(P, start=252):
    fixed = []
    for c in P.codes:
        i = start
        while i < P.n - 121:
            buy = enter(P, c, i)
            if buy:
                fixed.append((c, i, buy))
                i += 120
            else:
                i += 1
    print(f"A. 固定進場 {len(fixed)} 筆,{P.days[start]} 至 {P.days[-122]}")
    mid, bench, R = (start + P.n) // 2, P.F[ETF], {}
    for name, rule in EXITS.items():
        R[name] = [leave(P, c, i + 1, buy, rule) for c, i, buy in fixed]
    base = [net(f) for f in R["原版"]]
    for name, F in R.items():
        r = [net(f) for f in F]
        x = [v - (bench[f[-1][0] - 1] / bench[i] - 1) for v, f, (_, i, _) in zip(r, F, fixed)]       # 訊號日收盤至出場前一日收盤
        when = [i for _, i, _ in fixed]
        ci = lambda v, level=.95: blocks(by_month(list(zip(when, v)), P.days), level=level)
        a, z, d = ci(r), ci(x), ci([u - v for u, v in zip(r, base)])
        pick = lambda f: st.fmean([v for v, q in zip(r, fixed) if f(q)] or [math.nan])
        half, batch = [pick(lambda q: (q[1] >= mid) == k) for k in (False, True)], [pick(lambda q: (q[0] in P.second) == k) for k in (False, True)]
        ex5 = st.fmean(sorted(r)[:-5])
        win, lose = [v for v in r if v > 0], [v for v in r if v <= 0]
        ok = len(r) >= 100 and a[0] > 0 and z[0] > 0 and min(half + batch) > 0 and ex5 > 0
        gross = st.fmean(net(f, COSTS["零成本"]) for f in F) + 1
        hold = st.fmean(sum(k * (j - f[0][0]) for j, k, _ in f[1:]) for f in F)
        print(f"{name}: 平均 {p2(st.fmean(r))} [{p2(a[0])}~{p2(a[1])}] 超額 {p2(st.fmean(x))} [{p2(z[0])}~{p2(z[1])}] 勝率 {len(win) / len(r):.0%} 盈虧比 {st.fmean(win) / -st.fmean(lose):.2f} "
              f"持有 {hold:.0f} 天 前後半 {p2(half[0])}/{p2(half[1])} 兩批 {p2(batch[0])}/{p2(batch[1])} 去5 {p2(ex5)} 減原版 {p2(st.fmean(r) - st.fmean(base))} [{p2(d[0])}~{p2(d[1])}] → {'通過' if ok else '未通過'}")
        if ok:
            print("   99.7% 區間:", *(f"{p2(u)}~{p2(v)}" for u, v in (ci(r, .997), ci(x, .997))))
        print("   " + " ".join(f"{k} {p2(st.fmean(net(f, v) for f in F))}" for k, v in COSTS.items()) + f" 損益兩平一趟 {1 - 1 / gross:.2%}")
        line = []
        for k, f in (("季線下", P.weak), *((g, lambda i, g=g: P.regime(i) == g) for g in ("多頭", "盤整", "空頭"))):
            v = [(i, u, w) for i, u, w in zip(when, r, x) if f(i)]
            lo, hi = blocks(by_month([(i, u) for i, u, _ in v], P.days))
            line.append(f"{k} {len(v)} 筆 {p2(st.fmean(u for _, u, _ in v))}[{p2(lo)}~{p2(hi)}] 超額 {p2(st.fmean(w for *_, w in v))}")
        print("   " + ";".join(line))
    # 每年用前 5 年(已出場的交易)平均最好的規則
    rows, used = [], []
    for y in range(2016, 2027):
        first, last = bisect_left(P.days, f"{y - 5}-01-01"), bisect_left(P.days, f"{y}-01-01")
        past = {k: [net(f) for f, (_, i, _) in zip(F, fixed) if i >= first and f[-1][0] < last] for k, F in R.items()}
        best = max(past, key=lambda k: st.fmean(past[k]))
        used.append(f"{y}:{best}")
        rows += [(i, net(f)) for f, (_, i, _) in zip(R[best], fixed) if P.days[i][:4] == str(y)]
    lo, hi = blocks(by_month(rows, P.days))
    print(f"滾動選最佳出場: {len(rows)} 筆 平均 {p2(st.fmean(v for _, v in rows))} [{p2(lo)}~{p2(hi)}] " + " ".join(used))


def exit_accounts(P, start=252):
    print("連續操作,5 檔帳戶(10 次隨機挑股的中位數):")
    fee = COSTS["目前"]
    for name, rule in EXITS.items():
        ts = []
        for c in P.codes:
            i = start
            while i < P.n - 1:
                buy = enter(P, c, i)
                if buy:
                    f = leave(P, c, i + 1, buy, rule)
                    ts.append((i, i + 1, f[-1][0], net(f), "", c, f))
                    i = f[-1][0]
                else:
                    i += 1
        q = [perf(b.account(ts, P.X, P.n, start, k, slip=fee[2])) for k in range(10)]
        m = {k: st.median(v[k] for v in q) for k in q[0]}
        print(f"  {name}: {len(ts)} 筆訊號 年化 {p1(m['year'])} 回撤 {m['dd']:.0%} 夏普 {m['sharpe']:.2f} Calmar {m['calmar']:.2f}")


# ---------- B 低換手策略 ----------
class Book:
    """一個帳戶。收盤決定、隔天開盤成交;賣不掉就延後,買不到就放棄。"""

    def __init__(self, P, start, cost, slots=10):
        self.P, self.start, self.cost, self.slots = P, start, cost, slots
        self.cash, self.pos, self.sell, self.buy = 1.0, {}, set(), []       # pos:代號 -> [股數, 進場日, 投入金額]
        self.nav, self.used, self.trades, self.bought, self.paid = [1.0], [], [], 0.0, 0.0

    def step(self, i):
        P, last = self.P, self.nav[-1]
        for c in sorted(self.sell):
            if P.can_sell(c, i):
                n, e, put = self.pos.pop(c)
                gross = n * P.X[c].o[i]
                fee = gross * rates(c, self.cost)[1]
                self.cash += gross - fee
                self.paid += fee / last
                self.trades.append((c, e, i, (gross - fee) / put - 1, (gross - fee - put) / last))
                self.sell.discard(c)
        for c in self.buy:
            if len(self.pos) >= self.slots:
                break
            if c in self.pos or not P.can_buy(c, i):
                continue
            put = min(self.cash, last / self.slots)
            if put < 1e-6 * last:
                break
            rate = rates(c, self.cost)[0]
            self.pos[c] = [put / (1 + rate) / P.X[c].o[i], i, put]
            self.cash -= put
            self.bought += put / last
            self.paid += put * rate / (1 + rate) / last
        self.buy = []
        worth = sum(q[0] * P.F[c][i] for c, q in self.pos.items())
        self.nav.append(self.cash + worth)
        self.used.append(worth / self.nav[-1])


def run(P, plan, start, cost=COSTS["目前"], codes=None, slots=10):
    """plan(i, held, codes) 回傳 (要賣的, 要買的依優先順序);沒有動作回傳 None。"""
    k, codes = Book(P, start, cost, slots), codes or P.codes
    for i in range(start, P.n):
        k.step(i)
        act = plan(i, k.pos, codes) if i < P.n - 1 else None
        if act:
            k.sell |= set(act[0]) & set(k.pos)
            k.buy = [c for c in act[1] if c not in k.pos]
    return k


def monthly(P, i):
    return P.days[i][:7] != P.days[i - 1][:7]


def top(score, held, keep=30):
    order = sorted(score, key=lambda c: (-score[c], c))
    return [c for c in held if c not in set(order[:keep])], order[:10]


def momentum(P, k):
    return lambda i, held, codes: top({c: P.gain(c, i, k) for c in codes if P.ok(c, i, k)}, held) if monthly(P, i) else None


def ranks(v):
    order = sorted(v, key=lambda c: (-v[c], c))
    return {c: 1 - k / len(order) for k, c in enumerate(order)}


def relative(P):
    def plan(i, held, codes):
        if not monthly(P, i):
            return None
        a, z = ({c: P.gain(c, i, k) for c in codes if P.ok(c, i, 120)} for k in (60, 120))
        ra, rz, ta, tz = ranks(a), ranks(z), P.tw[i] / P.tw[i - 60] - 1, P.tw[i] / P.tw[i - 120] - 1
        order = sorted(a, key=lambda c: (-(ra[c] + rz[c]), c))
        keep = {c for c in order[:30] if z[c] > tz}
        return [c for c in held if c not in keep], [c for c in order[:10] if a[c] > ta and z[c] > tz]
    return plan


def below60(P, i, held):
    return [c for c in held if P.F[c][i] < P.ma(c, i, 60)]


def trend(P):
    def plan(i, held, codes):
        hit = [c for c in codes if P.ok(c, i, 200) and P.F[c][i] > P.ma(c, i, 200) and P.F[c][i] > max(P.F[c][i - 120:i])]
        return below60(P, i, held), sorted(hit, key=lambda c: (-P.gain(c, i, 60), c))
    return plan


def against(P):
    def plan(i, held, codes):
        hit = []
        if P.weak(i):
            order = sorted((c for c in codes if P.ok(c, i, 80)), key=lambda c: (-P.gain(c, i, 60), c))     # 同一天減去同樣的大盤報酬,名次相同
            t = P.tw[i] / P.tw[i - 60] - 1
            hit = [c for c in order[:len(order) // 10] if P.gain(c, i, 60) > t and P.F[c][i] > P.ma(c, i, 60) > P.ma(c, i - 20, 60)]
        return below60(P, i, held), hit
    return plan


def breadth(P, k, codes):
    """每天收盤站上 k 日均線的股票比例。"""
    out = [None] * P.n
    for i in range(k, P.n):
        v = [P.F[c][i] > P.ma(c, i, k) for c in codes if P.X[c].c[i] is not None and P.lastbad[c][i] < i - k]
        out[i] = sum(v) / len(v) if len(v) >= 50 else None
    return out


def panic(P, codes, etf):
    """恐慌後廣度改善才進場,抱 60 個交易日。"""
    w, state = breadth(P, 20, codes), {"until": -1}

    def plan(i, held, codes):
        if held:
            return (list(held), []) if i >= state["until"] else None
        if i <= state["until"] or w[i] is None or w[i] <= .4 or w[i - 1] is None or w[i - 1] > .4:
            return None
        near = range(i - 19, i + 1)
        if min(P.tw[j] / P.tw[j - 20] - 1 for j in near) > -.08 or min(w[j] or 1 for j in near) >= .15:
            return None
        state["until"] = i + 60
        pool = [ETF] if etf else sorted((c for c in codes if P.ok(c, i, 60)), key=lambda c: (-P.gain(c, i, 20), c))[:10]
        return [], pool
    return plan


def wide(P, codes):
    w = breadth(P, 60, codes)

    def plan(i, held, codes):
        if w[i] is None:
            return None
        return (list(held), []) if held and w[i] < .4 else ([], [ETF]) if not held and w[i] > .5 else None
    return plan


def shuffle(P, seed):
    """對照:每月隨機換掉約三分之一。"""
    rnd = random.Random(seed)

    def plan(i, held, codes):
        if not monthly(P, i):
            return None
        pool = [c for c in codes if P.ok(c, i, 60)]
        rnd.shuffle(pool)
        return [c for c in held if rnd.random() < 1 / 3], pool[:20]
    return plan


STOCK = {"動能3": lambda P, C: momentum(P, 60), "動能6": lambda P, C: momentum(P, 120), "動能12": lambda P, C: momentum(P, 250), "相對強勢": lambda P, C: relative(P),
         "趨勢": lambda P, C: trend(P), "逆勢強股": lambda P, C: against(P), "恐慌強股": lambda P, C: panic(P, C, False)}
TIMING = {"恐慌0050": lambda P, C: panic(P, C, True), "廣度0050": wide}


def months(P, start, nav):
    """月底淨值算出的月報酬 [(月底日序, 報酬)]。nav[k] 對應第 start - 1 + k 天收盤。"""
    end = [i for i in range(start, P.n) if i == P.n - 1 or P.days[i][:7] != P.days[i + 1][:7]]
    out, last = [], nav[0]
    for i in end:
        v = nav[i - start + 1]
        out.append((i, v / last - 1))
        last = v
    return out


def daily_by(P, start, nav, f):
    """前一天收盤符合條件 f 的日子,每日報酬 [(日序, 報酬)]。"""
    return [(i, nav[i - start + 1] / nav[i - start] - 1) for i in range(start, P.n) if f(i - 1)]


def describe(P, start, name, k, bench, extra=None):
    """印出一個帳戶的完整統計並回傳判斷所需的數字。"""
    q, span = perf(k.nav), (P.n - start) / YEAR
    done = k.trades + [(c, v[1], P.n - 1, v[0] * P.F[c][-1] * (1 - rates(c, k.cost)[1]) / v[2] - 1, (v[0] * P.F[c][-1] * (1 - rates(c, k.cost)[1]) - v[2]) / k.nav[-1]) for c, v in k.pos.items()]
    m, half = months(P, start, k.nav), len(k.nav) // 2
    a = blocks([(v, 1) for _, v in m])
    d = [v - w for (_, v), (_, w) in zip(m, months(P, start, bench))]
    z = blocks([(v, 1) for v in d])
    halves, hb = [perf(k.nav[:half + 1]), perf(k.nav[half:])], [perf(bench[:half + 1]), perf(bench[half:])]
    part = sorted((t[4] for t in done), reverse=True)
    win, lose = [t[3] for t in done if t[3] > 0], [t[3] for t in done if t[3] <= 0]
    streak = worst = 0
    for t in sorted(done, key=lambda t: t[2]):
        streak = streak + 1 if t[3] <= 0 else 0
        worst = max(worst, streak)
    seg = [k.nav[round(j * (len(k.nav) - 1) / 5)] for j in range(6)]
    turn = k.bought / span
    print(f"{name}: 年化 {p1(q['year'])} 回撤 {q['dd']:.0%} 夏普 {q['sharpe']:.2f} Calmar {q['calmar']:.2f} | 月均 {p2(st.fmean(v for _, v in m))} [{p2(a[0])}~{p2(a[1])}] 每月贏0050 {p2(st.fmean(d))} [{p2(z[0])}~{p2(z[1])}]")
    print(f"   {len(done)} 筆 勝率 {len(win) / max(1, len(done)):.0%} 盈虧比 {st.fmean(win) / -st.fmean(lose) if win and lose else 0:.2f} 連敗 {worst} 持有 {st.fmean(t[2] - t[1] for t in done) if done else 0:.0f} 天 "
          f"年換手 {turn:.1f} 倍 年成本 {k.paid / span:.1%} 資金使用 {st.fmean(k.used):.0%} 前後半 {p1(halves[0]['year'])}/{p1(halves[1]['year'])}(0050 {p1(hb[0]['year'])}/{p1(hb[1]['year'])}) 五段 "
          + " ".join(p1((y / x) ** (5 / span) - 1) for x, y in zip(seg, seg[1:])))
    line = []
    for g, f in (("季線下", P.weak), *((g, lambda i, g=g: P.regime(i) == g) for g in ("多頭", "盤整", "空頭"))):
        v, w = daily_by(P, start, k.nav, f), daily_by(P, start, bench, f)
        lo, hi = blocks(by_month(v, P.days))
        line.append(f"{g} {st.fmean(x for _, x in v) * YEAR:+.0%}[{lo * YEAR:+.0%}~{hi * YEAR:+.0%}](0050 {st.fmean(x for _, x in w) * YEAR:+.0%})")
    print("   各盤勢的年化日均報酬:" + ";".join(line))
    return {"n": len(done), "ci": a, "beat": z, "half": [x["year"] for x in halves], "ex5": sum(part[5:]), "year": q["year"], "turn": turn,
            "better": all(x[f] > y[f] for x, y in zip(halves, hb) for f in ("sharpe", "calmar")), "m": m, "d": d}


def judge(q, batch, rand, need):
    if q["n"] < need:
        return f"無法驗證(只有 {q['n']} 筆)"
    if not (q["ci"][0] > 0 and min(q["half"] + batch) > 0 and q["ex5"] > 0):
        return "未通過"
    if q["beat"][0] > 0 and q["year"] > rand:
        return "通過"
    return "觀察" if q["better"] else "未通過(沒有贏過 0050)"


def books(P, start=252):
    now = COSTS["目前"]
    print(f"B. {P.days[start]} 至 {P.days[-1]},{len(P.codes)} 檔")
    hold = run(P, lambda i, held, C: ([], [ETF]) if not held else None, start, slots=1)
    bench = hold.nav
    print("--- 比較基準"); describe(P, start, "0050 長抱", hold, bench)
    acc = [0.0]
    for v in P.tw:
        acc.append(acc[-1] + v)
    long = run(P, lambda i, held, C: ((list(held), []) if P.tw[i] < P.twma(i, 200) else None) if held else ([], [ETF]) if P.tw[i] > P.twma(i, 200) else None, start, slots=1)
    describe(P, start, "0050 高於 200 日線才持有", long, bench)
    same = [1.0]
    for i in range(start, P.n):
        v = [P.F[c][i] / P.F[c][i - 1] - 1 for c in P.codes if P.val[c][i - 1] >= 5e7 and P.lastbad[c][i - 1] < i - 61]
        same.append(same[-1] * (1 + st.fmean(v)))
    q = perf(same)
    print(f"同池等權重(每日平衡、不計成本): 年化 {p1(q['year'])} 回撤 {q['dd']:.0%} 夏普 {q['sharpe']:.2f} Calmar {q['calmar']:.2f}")
    if hasattr(P, "tr"):
        q = perf(P.tr[start - 1:])
        print(f"加權報酬指數(含息): 年化 {p1(q['year'])} 回撤 {q['dd']:.0%} 夏普 {q['sharpe']:.2f} Calmar {q['calmar']:.2f}")
    rand = sorted(perf(run(P, shuffle(P, k), start).nav)["year"] for k in range(20))
    print(f"隨機換股 20 次: 年化中位 {p1(st.median(rand))}({p1(rand[0])}~{p1(rand[-1])})")
    print("--- 策略")
    two, R = [[c for c in P.codes if (c in P.second) == k] for k in (False, True)], {}
    for name, make in {**STOCK, **TIMING}.items():
        slots, need = (1, 20) if name in TIMING else (10, 100)
        k = run(P, make(P, P.codes), start, now, slots=slots)
        q = R[name] = describe(P, start, name, k, bench)
        batch = [perf(run(P, make(P, C), start, now, C, slots).nav)["year"] for C in two]
        costs = {x: perf(run(P, make(P, P.codes), start, v, slots=slots).nav)["year"] for x, v in COSTS.items()}
        free, turn = math.log(1 + costs["零成本"]), max(q["turn"], 1e-9)
        print(f"   兩批 {p1(batch[0])}/{p1(batch[1])} 去5筆貢獻 {q['ex5']:+.2f} 成本情境 " + " ".join(f"{x} {p1(v)}" for x, v in costs.items())
              + f" 損益兩平一趟約 {free / turn:.2%} 追平0050一趟約 {(free - math.log(1 + perf(bench)['year'])) / turn:.2%} → {judge(q, batch, st.median(rand), need)}")
        if judge(q, batch, st.median(rand), need) == "通過":
            print("   99.7% 區間:", *(f"{p2(u)}~{p2(v)}" for u, v in (blocks([(v, 1) for _, v in q['m']], level=.997), blocks([(v, 1) for v in q['d']], level=.997))))
    # 每年用前 5 年夏普值最好的月動能類策略;換策略時多扣一趟成本
    pick, used, last = [], [], None
    for y in range(2016, 2027):
        past = {k: [v for i, v in R[k]["m"] if str(y - 5) <= P.days[i][:4] < str(y)] for k in list(STOCK)[:4]}
        best = max(past, key=lambda k: st.fmean(past[k]) / st.pstdev(past[k]))
        v = [x for i, x in R[best]["m"] if P.days[i][:4] == str(y)]
        v[0] -= .0099 if last and best != last else 0
        pick, last = pick + v, best
        used.append(f"{y}:{best}")
    b0 = [w for i, w in months(P, start, bench) if P.days[i] >= "2016"]
    f = lambda v: math.prod(1 + x for x in v) ** (12 / len(v)) - 1
    lo, hi = blocks([(x - w, 1) for x, w in zip(pick, b0)])
    print(f"滾動選最佳: 年化 {p1(f(pick))},同期 0050 {p1(f(b0))},每月差 {p2(st.fmean(x - w for x, w in zip(pick, b0)))} [{p2(lo)}~{p2(hi)}] " + " ".join(used))


# ---------- E ETF ----------
def assets(tr, e50, spy, ief, fx):
    """台灣交易日 -> 三種資產的台幣淨值。美股只用前一個美股交易日,股息預扣稅以每日平均扣除。"""
    days = sorted(d for d in tr if d >= "2004-04-01")
    ud, fd, out = sorted(set(spy) & set(ief)), sorted(fx), []
    old = [d for d in days if d < "2009-01-05"]
    split = old[-1]
    for k, d in enumerate(days):
        j = bisect_left(fd, d)
        u, f = ud[bisect_left(ud, d) - 1], st.median(fx[x][1] for x in fd[max(0, j - 5):j])     # Yahoo 匯率有錯值(2011-10-25 為 1.80),取前 5 日中位數
        e5 = [x for x in (d,) if x in e50]
        tw = tr[d] / tr[split] if d <= split else (e50[d][1] / e50[min(x for x in e50 if x >= "2009-01-05")][1] if e5 else out[-1][1])
        out.append((d, tw, spy[u][1] * f * (1 - .005 / YEAR) ** k, ief[u][1] * f * (1 - .008 / YEAR) ** k))
    return out


def mix(A, start, target, tw=(b.FEE + .0005, b.FEE + .001 + .0005), us=(.0025, .0025)):
    """target(i) 回傳三種資產的目標比重,None 為不調整。收盤決定,隔天收盤成交。回傳淨值、換手次數。"""
    rate, nav, w, order, turns = (tw, us, us), [1.0], [0.0] * 3, target(start), 0
    for i in range(start + 1, len(A)):
        w = [x * A[i][k + 1] / A[i - 1][k + 1] for k, x in enumerate(w)] if any(w) else w
        cash = nav[-1] - sum(x * A[i - 1][k + 1] / A[i][k + 1] for k, x in enumerate(w))
        total = cash + sum(w)
        if order:
            turns += 1
            fee = sum(abs(g * total - x) * rate[k][g * total < x] for k, (g, x) in enumerate(zip(order, w)))
            total -= fee
            w = [g * total for g in order]
        nav.append(total)
        order = target(i)
    return nav, turns


def etf_rules(A):
    acc = [0.0]
    for r in A:
        acc.append(acc[-1] + r[1])
    end = lambda i: i + 1 < len(A) and A[i][0][:7] != A[i + 1][0][:7]
    new = lambda i: A[i][0][:4] != A[i - 1][0][:4]
    state = {}

    def change(name, v):        # 目標沒變就不交易
        if state.get(name) == v:
            return None
        state[name] = v
        return v

    def dual(i):
        g = [A[i][k] / A[i - 250][k] - 1 for k in (1, 2, 3)]
        return tuple(float(max(g) > 0 and k == g.index(max(g))) for k in range(3))
    fixed = lambda v: lambda i, first: v if first or new(i) else None
    return {"台股長抱": lambda i, first: (1., 0., 0.) if first else None, "SPY 長抱": lambda i, first: (0., 1., 0.) if first else None,
            "台股年線": lambda i, first: change("ma", (float(A[i][1] > (acc[i + 1] - acc[i - 199]) / 200), 0., 0.)) if first or end(i) else None,
            "雙動能": lambda i, first: change("dual", dual(i)) if first or end(i) else None,
            "六四": fixed((.6, 0., .4)), "台美各半": fixed((.5, .5, 0.)), "三等分": fixed((1 / 3, 1 / 3, 1 / 3))}


def etf_report(A):
    start = next(i for i, r in enumerate(A) if r[0] >= "2005-04-01")
    days, base = [r[0] for r in A], None
    print(f"E. {days[start]} 至 {days[-1]},台幣計價")
    ends = [i for i in range(start + 1, len(A)) if i == len(A) - 1 or days[i][:7] != days[i + 1][:7]]
    for name, f in etf_rules(A).items():
        nav, turns = mix(A, start, lambda i: f(i, i == start))
        q, h = perf(nav), len(nav) // 2
        halves = [perf(nav[:h + 1]), perf(nav[h:])]
        m, last = [], nav[0]
        for i in ends:
            m.append(nav[i - start] / last - 1)
            last = nav[i - start]
        base = base or (m, halves)
        d = [x - y for x, y in zip(m, base[0])]
        z = blocks([(v, 1) for v in d]) if any(d) else (0, 0)
        crash = nav[bisect_left(days, "2008-12-31") - start] / nav[bisect_left(days, "2007-10-31") - start] - 1
        better = all(x[k] > y[k] for x, y in zip(halves, base[1]) for k in ("sharpe", "calmar"))
        print(f"{name}: 年化 {p1(q['year'])} 回撤 {q['dd']:.0%} 夏普 {q['sharpe']:.2f} Calmar {q['calmar']:.2f} 前後半 {p1(halves[0]['year'])}/{p1(halves[1]['year'])} 夏普 {halves[0]['sharpe']:.2f}/{halves[1]['sharpe']:.2f} "
              f"2007-10 至 2008-12 {p1(crash)} 調整 {turns} 次 每月贏台股 {p2(st.fmean(d))} [{p2(z[0])}~{p2(z[1])}] → {'基準' if not any(d) else '通過' if z[0] > 0 else '觀察' if better else '未通過'}")


POOL = {"台股": ("0050", "006208", "0056", "00878", "00713", "00919", "00929"), "美股": ("00646", "00662", "00757")}


def premium_trades(gap, px, hit, hold=5):
    """gap:{日: 折溢價 %};px:{日: (還原開盤, 還原收盤)}。收盤符合 hit,隔天開盤買,抱 hold 天後開盤賣。
    回傳 [(訊號日, 毛報酬, 同一檔所有日子的平均毛報酬)]。"""
    days = sorted(px)
    r = [px[days[i + 1 + hold]][0] / px[days[i + 1]][0] - 1 for i in range(len(days) - hold - 1)]
    all_, out, i = [v for d, v in zip(days, r) if d in gap], [], 0
    while i < len(r):
        if days[i] in gap and hit(gap[days[i]]):
            out.append((days[i], r[i], st.fmean(all_)))
            i += hold + 1
        else:
            i += 1
    return out


def premium_report(data):
    """data:{代號: (gap, px)}"""
    buy, sell = rates(ETF, COSTS["目前"])
    for group, codes in POOL.items():
        for name, hit in (("折價達 0.5% 買進", lambda v: v <= -.5), ("溢價達 1% 時", lambda v: v >= 1)):
            T = sorted(t for c in codes for t in premium_trades(*data[c], hit))
            if not T:
                print(f"{group} {name}: 0 筆 → 無法驗證")
                continue
            days = sorted({d for g, _ in data.values() for d in g})
            at = {d: i for i, d in enumerate(days)}
            r, x = [(1 + v) * (1 - sell) / (1 + buy) - 1 for _, v, _ in T], [v - m for _, v, m in T]
            a, z = (blocks(by_month([(at[t[0]], v) for t, v in zip(T, w)], days)) for w in (r, x))
            ok = len(T) >= 100 and a[0] > 0 and z[0] > 0
            print(f"{group} {name}: {len(T)} 筆({len({t[0][:7] for t in T})} 個月) 淨報酬 {p2(st.fmean(r))} [{p2(a[0])}~{p2(a[1])}] 比平常多 {p2(st.fmean(x))} [{p2(z[0])}~{p2(z[1])}] → "
                  + ("觀察" if ok else "無法驗證(樣本不足)" if len(T) < 100 else "未通過"))


# ---------- 執行 ----------
def load():
    first, second = b.open_db("long.sqlite"), b.open_db("long2.sqlite")
    (days, X), (d2, Y) = b.load(first), b.load(second)
    assert days == d2, "兩批資料的交易日不同"
    index, client = dict(first.execute("select * from twii")), s.Client(1)
    tr = total_return()
    e50 = e.repair({d: v for d, v in e.history(client, "0050.TW").items() if d >= "2010"}, {d: (v, v) for d, v in tr.items()}, 1)
    P = Panel(days, {**X, **Y}, [index[d] for d in days], e50, Y)
    last, P.tr = None, []
    for d in days:
        last = tr.get(d, last)
        P.tr.append(last)
    return P


def total_return():
    return dict(sqlite3.connect(s.HERE / "long-bench.sqlite").execute("select * from twtr"))


def etf():
    c, tr = s.Client(1), total_return()
    e50 = e.repair({d: v for d, v in e.history(c, "0050.TW").items() if d >= "2009"}, {d: (v, v) for d, v in tr.items()}, 1)
    etf_report(assets(tr, e50, *(e.history(c, k) for k in ("SPY", "IEF", "TWD=X"))))


def premium():
    """每檔查一次並存檔。證交所拒絕時立刻停止,改天再執行會從還沒拿到的接續。"""
    import json
    import time
    import urllib.parse
    import urllib.request
    from datetime import date
    db = sqlite3.connect(s.HERE / "long-bench.sqlite")
    db.execute("create table if not exists premium(code text, day text, gap real, primary key(code, day))")
    today, data, c = date.today(), {}, s.Client(3)
    for code in (k for v in POOL.values() for k in v):
        if not db.execute("select 1 from premium where code=?", (code,)).fetchone():
            q = urllib.parse.urlencode({"id": code, "startDate": f"{today.year - 3}/{today:%m/%d}", "endDate": f"{today:%Y/%m/%d}", "type": "fundPric"})
            req = urllib.request.Request("https://www.twse.com.tw/zh/ETFortune/ajaxEtfInfoChart", q.encode(), {"User-Agent": "Mozilla/5.0"})
            try:
                got = json.load(urllib.request.urlopen(req, timeout=30))["atmps"]
            except OSError as err:
                sys.exit(f"{code} 查詢被拒({err}),已停止。已取得的會保留,改天再執行。")
            db.executemany("insert into premium values(?,?,?)", [(code, r["date"].replace("/", "-"), float(r["count"])) for r in got if r["count"] not in (None, "")])
            db.commit()
            time.sleep(5)
    for code in (k for v in POOL.values() for k in v):
        gap = dict(db.execute("select day, gap from premium where code=?", (code,)))
        data[code] = gap, {d: v for d, v in e.history(c, f"{code}.TW").items() if d >= min(gap)}
        v = sorted(gap.values())
        print(f"{code}: {len(gap)} 天,{min(gap)} 起,折溢價 {v[0]:.2f}% 至 {v[-1]:.2f}%,中位 {st.median(v):.2f}%;缺股價 {len(set(gap) - set(data[code][1]))} 天")
    premium_report(data)


if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else ""
    exits(load()) if k == "exits" else exit_accounts(load()) if k == "accounts" else books(load()) if k == "books" else etf() if k == "etf" else premium() if k == "premium" else print(__doc__)
