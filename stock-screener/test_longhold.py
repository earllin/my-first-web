"""第三階段研究程式的檢查:不偷看未來、記帳、出場、門檻。只用合成資料。"""
import contextlib
import io
import random
import unittest

import backtest as b
import longhold as h
from test_research import fake

NOW = h.COSTS["目前"]


def panel(n=700, cut=None, codes=60, seed=5):
    days, tw, X = fake(n, seed, codes)
    days = [f"{2010 + i // 240}-{i % 240 // 20 + 1:02}-{i % 20 + 1:02}" for i in range(n)]
    k = cut or n
    pos = {d: i for i, d in enumerate(days[:k])}
    S = {c: b.Stock([(d, *r[1:]) for d, r in zip(days[:k], v)], [], pos, k) for c, v in X.items()}
    etf = {d: (tw[max(i - 1, 0)] / 2, tw[i] / 2) for i, d in enumerate(days[:k])}
    return h.Panel(days[:k], S, tw[:k], etf, sorted(X)[::2])


class Longhold(unittest.TestCase):
    def test_no_lookahead(self):
        """刪掉未來資料,過去每天的買賣決定與淨值都不能改變。"""
        full, cuts = panel(), [panel(cut=k) for k in (560, 580, 600, 601, 602, 603)]
        for name, make in {**h.STOCK, **h.TIMING, "隨機": lambda P, C: h.shuffle(P, 1)}.items():
            a = h.run(full, make(full, full.codes), 252)
            for P in cuts:          # 要比到最後一天,才抓得到只偷看隔天一天的錯
                z = h.run(P, make(P, P.codes), 252)
                for x, y in zip(a.nav, z.nav):
                    self.assertAlmostEqual(x, y, msg=name)
                self.assertEqual([t for t in a.trades if t[2] < P.n], z.trades, name)
        cut = cuts[2]
        for name, rule in h.EXITS.items():
            for c in full.codes[:20]:
                for i in range(252, 400, 30):
                    f, g = (h.leave(P, c, i + 1, 50.0, rule) for P in (full, cut))
                    self.assertEqual([x for x in f if x[0] < 599], [x for x in g if x[0] < 599], name)

    def test_strategies_trade(self):
        P = panel(1200)
        used = {k: len(h.run(P, f(P, P.codes), 252).trades) for k, f in h.STOCK.items() if k != "恐慌強股"}
        self.assertTrue(all(used.values()), used)

    def test_clean_removes_jump_only(self):
        n, c = 6, [100, 110, 55, 60, None, 66]
        x = b.Stock([(str(i), v, v, v, v, 1) for i, v in enumerate(c) if v], [], {str(i): i for i in range(n)}, n)
        self.assertEqual(x.bad, {2})
        h.clean(x)
        self.assertEqual([None if v is None else round(v, 6) for v in x.c], [50, 55, 55, 60, None, 66])

    def test_book_accounting(self):
        """手算:買進、停牌延後賣、漲停買不到、成本。"""
        P = panel(300)
        c, d = P.codes[:2]
        x, y = P.X[c], P.X[d]
        for z, i, v in ((x, 253, 100.0), (x, 254, None), (x, 255, 120.0)):
            z.o[i] = v
        P.F[c][252] = 100.0
        y.o[253] = P.F[d][252] * 1.0651       # 2011 年漲停 7%,開盤接近漲停就買不到
        k = h.Book(P, 252, NOW, 2)
        k.buy = [c, d]
        k.step(252 + 1)
        put, (bu, se) = .5, h.rates(c, NOW)
        self.assertEqual(list(k.pos), [c])
        n = put / (1 + bu) / 100
        self.assertAlmostEqual(k.nav[-1], .5 + n * P.F[c][253])
        k.sell = {c}
        k.step(254)
        self.assertIn(c, k.pos)             # 停牌,延後
        k.step(255)
        self.assertAlmostEqual(k.nav[-1], .5 + n * 120 * (1 - se))
        self.assertAlmostEqual(k.trades[0][3], 1.2 * (1 - se) / (1 + bu) - 1)

    def test_exits(self):
        P = panel(300)
        c = P.codes[0]
        x, i = P.X[c], 253
        for k in (5, 60):
            f = h.leave(P, c, i, 100.0, h.EXITS[f"固定{k}天"]) if i + k < 300 else None
            if f:
                self.assertEqual(f, [(i, -1, 100.0), (i + k, 1.0, x.o[i + k])])
        gap = P.X[P.codes[1]]            # 到期那天缺價,下一個有成交的日子仍要賣
        gap.o[258] = gap.h[258] = gap.l[258] = gap.c[258] = None
        self.assertEqual(h.leave(P, P.codes[1], 254, 100.0, h.EXITS["固定5天"])[-1][0], 260)
        self.assertEqual(h.leave(P, c, i, 1e6, h.EXITS["原版"])[-1][0] <= i + 3, True)       # 3 天沒脫離成本
        for name, rule in h.EXITS.items():
            f = h.leave(P, c, i, 100.0, rule)
            self.assertAlmostEqual(sum(k for _, k, _ in f[1:]), 1, msg=name)
        self.assertAlmostEqual(h.net([(0, -1, 100.0), (5, .5, 110.0), (9, .5, 90.0)], h.COSTS["零成本"]), 0)
        # 舊引擎與新引擎的「原版」出場要一致(沒有停牌、跌停、異常跳動時)
        same = 0
        for c in P.codes:
            for i in range(252, 270):
                buy = h.enter(P, c, i)
                if buy and not P.X[c].bad:
                    t = b.trade(P.X[c], i, b.signal(P.X[c], i))
                    f = h.leave(P, c, i + 1, buy, h.EXITS["原版"])
                    self.assertEqual(t[1], f[-1][0])
                    self.assertAlmostEqual(t[2], h.net(f, (b.FEE, b.TAX, 0)))
                    same += 1
        self.assertGreater(same, 5)

    def test_stats_and_gate(self):
        lo, hi = h.blocks([(1.0, 1)] * 24)
        self.assertEqual((lo, hi), (1, 1))
        q = h.perf([1, 1.1, .99, 1.2])
        self.assertAlmostEqual(q["dd"], -.1)
        good = {"n": 200, "ci": (.001, .02), "half": [.1, .1], "ex5": .1, "beat": (.001, .01), "year": .2, "better": True}
        self.assertEqual(h.judge(good, [.1, .1], .1, 100), "通過")
        self.assertIn("無法驗證", h.judge({**good, "n": 99}, [.1, .1], .1, 100))
        self.assertEqual(h.judge({**good, "beat": (-.001, .01)}, [.1, .1], .1, 100), "觀察")
        for bad, batch in (({"ci": (-.001, .02)}, [.1, .1]), ({"half": [.1, -.1]}, [.1, .1]), ({}, [.1, -.1]), ({"ex5": -.1}, [.1, .1]), ({"beat": (-.1, .1), "better": False}, [.1, .1])):
            self.assertTrue(h.judge({**good, **bad}, batch, .1, 100).startswith("未通過"))

    def test_etf_mix(self):
        A = [(f"d{i}", v, w, 1.0) for i, (v, w) in enumerate(((1, 1), (2, 1), (2, 2), (4, 1)))]
        free = ((0, 0),) * 2
        nav, turns = h.mix(A, 0, lambda i: (.5, .5, 0.) if i in (0, 1) else None, *free)
        self.assertEqual([round(v, 6) for v in nav], [1, 1, 1.5, 1.875])      # 第 1 天收盤才成交;第 2 天再平衡 .75/.75,之後一個加倍、一個減半
        self.assertEqual(turns, 2)
        nav, _ = h.mix(A, 0, lambda i: (1., 0., 0.) if i == 0 else None, (.1, .1), (0, 0))
        self.assertAlmostEqual(nav[-1], .9 * 2)
        days = [f"2008-12-{d:02}" for d in range(1, 31)] + ["2009-01-05", "2009-01-06"]
        tr = {d: 100.0 + i for i, d in enumerate(days)}
        us = {d: (1, 10.0 + i) for i, d in enumerate(["2008-11-28", *days])}
        A = h.assets(tr, {"2009-01-05": (1, 50.0), "2009-01-06": (1, 55.0)}, us, us, {d: (1, 1.0) for d in us})
        self.assertEqual(A[0][2], 10)               # 台灣 12-01 只能用前一個美股交易日
        self.assertAlmostEqual(A[-1][1] / A[-2][1], 1.1)
        bad = {d: (1, .05 if d == "2008-12-10" else 1.0) for d in us}      # 匯率單日錯值不影響淨值
        self.assertEqual(h.assets(tr, {"2009-01-05": (1, 50.0), "2009-01-06": (1, 55.0)}, us, us, bad), A)

    def test_premium(self):
        """收盤看到折價,隔天開盤才買;同一檔不重疊;除權息或錯價不在這裡處理。"""
        days = [f"2026-01-{d:02}" for d in range(1, 21)]
        px = {d: (100.0 + i, 0) for i, d in enumerate(days)}
        gap = {d: (-1.0 if d in ("2026-01-03", "2026-01-05", "2026-01-10") else 0.0) for d in days}
        T = h.premium_trades(gap, px, lambda v: v <= -.5)
        self.assertEqual([t[0] for t in T], ["2026-01-03", "2026-01-10"])
        self.assertAlmostEqual(T[0][1], 108 / 103 - 1)

    def test_reports_run(self):
        P = panel(1900)
        P.days = [f"{2011 + i // 120}-{i % 120 // 10 + 1:02}-{i % 10 + 1:02}" for i in range(P.n)]
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            h.exits(P)
            h.exit_accounts(P)
            h.books(P)
        text = out.getvalue()
        self.assertEqual((text.count("→"), "nan" in text), (19, False), text[-500:])
        random.seed()


if __name__ == "__main__":
    unittest.main()
