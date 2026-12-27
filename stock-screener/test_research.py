"""第二階段研究程式的檢查:不偷看未來、帳戶與統計算得對。只用合成資料。"""
import random
import unittest

import backtest as b
import research as r


def fake(n, seed=5, codes=40):
    rnd = random.Random(seed)
    days = [f"d{i:05}" for i in range(n)]
    tw, X = [100.0], {}
    for _ in range(n - 1):
        tw.append(tw[-1] * (1 + rnd.gauss(0, .012)))
    for k in range(codes):
        rows, p = [], 50.0
        for d in days:
            o = p * (1 + rnd.gauss(0, .005))
            p *= 1 + rnd.gauss(.0005, .02)
            rows.append((d, o, max(o, p) * 1.003, min(o, p) * .997, p, rnd.uniform(3e7, 3e8)))
        X[f"{1000 + k}"] = rows
    return days, tw, X


def market(days, tw, X, n):
    pos = {d: i for i, d in enumerate(days[:n])}
    return r.Market(days[:n], {c: b.Stock(v[:n], [], pos, n) for c, v in X.items()}, tw[:n], {c: str(int(c) % 5) for c in X})


class Research(unittest.TestCase):
    def test_no_lookahead(self):
        """把未來資料刪掉,過去每一天的訊號都不能改變。"""
        data = fake(420)
        full, cut = market(*data, 420), market(*data, 360)
        rules = {**r.RULES, "拉回": r.pullback}
        hits = dict.fromkeys(rules, 0)
        for i in range(252, 360):
            self.assertEqual(full.regime(i), cut.regime(i))
            for c in full.X:
                for k, f in rules.items():
                    a = f(full, c, i)
                    self.assertEqual(a, f(cut, c, i), (k, c, i))
                    hits[k] += bool(a)
        self.assertTrue(all(hits.values()), hits)       # 每條規則都真的有觸發

    def test_measure(self):
        m = market(*fake(300, codes=1), 300)
        ts = [(260 + k, 261 + k, 262 + k, v + 2 * r.SLIP, "", "1000", [(261 + k, -1, 50.0), (262 + k, 1.0, 50.0)]) for k, v in enumerate([.1, -.05, -.05, .2])]
        q = r.measure(ts, m, 252)
        self.assertEqual((q["n"], q["win"], q["streak"]), (4, .5, 2))
        self.assertAlmostEqual(q["mean"], .05)
        self.assertAlmostEqual(q["payoff"], 3)
        self.assertIn("樣本不足", r.verdict(q))

    def test_account_books_every_fill(self):
        """逐日對帳:用實際成交價進場、減碼後的現金與剩餘持股分開算、成本在成交時扣。"""
        n, buy, sell = 30, 1 + b.FEE + r.SLIP, 1 - b.FEE - b.TAX - r.SLIP
        c = [100.0] * 10 + [104, 110, 120, 90, 95] + [95.0] * 15
        x = b.Stock([(f"d{i:02}", v, v, v, v, 1e8) for i, v in enumerate(c)], [], {f"d{i:02}": i for i in range(n)}, n)
        x.o[10] = 108           # 開盤高於成交價:淨值要用成交價 105,不是開盤價
        t = (9, 10, 14, 0, "", "1", [(10, -1, 105.0), (12, .5, 118.0), (14, .5, 95.0)])
        k = .2 / (105 * buy)    # 兩成資金買到的股數
        want = [1.0] * 10 + [.8 + k * 104, .8 + k * 110, .8 + k * .5 * 118 * sell + k * .5 * 120, .8 + k * .5 * 118 * sell + k * .5 * 90]
        want += [.8 + k * .5 * (118 + 95) * sell] * 16
        for a, z in zip(b.account([t], {"1": x}, n, 0, 1, slip=r.SLIP), want):
            self.assertAlmostEqual(a, z)

    def test_account_limits_slots_and_matches_trade_returns(self):
        m = market(*fake(300, codes=8), 300)
        ts = r.trades(m, lambda m, c, i: i == 259, base=r.free)
        self.assertGreater(len(ts), 5)
        for t in ts:            # 只有一筆時,帳戶報酬等於那一筆報酬的兩成
            self.assertAlmostEqual(b.account([t], m.X, m.n, 252, 1)[-1], 1 + .2 * t[3])
        first = [(*t[:2], 290, .1, "", t[5], [(t[1], -1, 100.0), (290, 1.0, 110 * (1 + b.FEE) / (1 - b.FEE - b.TAX))]) for t in ts]
        self.assertAlmostEqual(b.account(first, m.X, m.n, 252, 1)[-1], 1.1)       # 同天超過 5 檔,只買得起 5 檔

    def test_same_stock_never_overlaps(self):
        """隨機對照與其他規則用同一套重疊限制。"""
        m = market(*fake(420), 420)
        for name, ts in r.price_sets(m).items():
            last = {}
            for t in sorted(ts):
                self.assertGreaterEqual(t[0], last.get(t[5], 0), name)
                last[t[5]] = t[2]
        self.assertGreater(len(r.price_sets(m)["隨機買進(對照)"]), 20)

    def test_chips_wait_for_publication(self):
        """週報的資料日之後才公布:同一週的一律不用,就算資料日早於訊號日。"""
        weeks = ["20260605", "20260611", "20260618"]
        self.assertEqual([b.known(weeks, d) for d in ("2026-06-12", "2026-06-15", "2026-06-19", "2026-06-22")], [1, 2, 2, 3])

    def test_parse_pyramid(self):
        cell = lambda *v: "<tr>" + "".join(f"<td>&nbsp;{x}&nbsp;" for x in v) + "</tr>"
        page = cell("20230915", "25,932,071", "1,260,736", "20.57", "23,165,349", "89.33", "2,502", "558.00") + cell("20230922", "-", "", "")
        self.assertEqual(r.parse_pyramid(page), {"20230915": (89.33, 1260736)})

    def test_hedged_cost_is_not_charged_twice(self):
        m = market(*fake(300, codes=1), 300)
        q = r.measure([(259, 260, 265, .10, "", "1000", None), (269, 270, 275, 0.0, "", "1000", None)], m, 252, cost=0, mark=False)
        self.assertAlmostEqual((1 + q["year"]) ** (48 / 245), 1.02)
        self.assertAlmostEqual(q["dd"], 0)

    def test_verdict_needs_every_gate(self):
        good = {"n": 200, "ci": (.001, .02), "ex5": .001, "half": [.01, .01], "batch": [.01, .01]}
        self.assertEqual(r.verdict(good), "通過")
        for bad in ({"ci": (-.001, .02)}, {"ex5": -.001}, {"half": [.01, -.01]}, {"batch": [-.01, .01]}):
            self.assertEqual(r.verdict({**good, **bad}), "未通過")
            self.assertEqual(r.verdict({**good, **bad}, False), "未通過")
        for q, two in ((good, False), ({**good, "batch": [.01, None]}, True), ({**good, "batch": [None, None]}, False)):
            self.assertIn("驗證不足", r.verdict(q, two))       # 沒有第二批股票,再漂亮也不能通過


if __name__ == "__main__":
    unittest.main()
