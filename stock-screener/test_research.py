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
        ts = [(260 + k, 261 + k, 262 + k, v + 2 * r.SLIP, "", "1000") for k, v in enumerate([.1, -.05, -.05, .2])]
        q = r.measure(ts, m, 252)
        self.assertEqual((q["n"], q["win"], q["streak"]), (4, .5, 2))
        self.assertAlmostEqual(q["mean"], .05)
        self.assertAlmostEqual(q["payoff"], 3)
        self.assertIn("樣本不足", r.verdict(q))

    def test_account_uses_real_returns_and_limits_slots(self):
        m = market(*fake(300, codes=8), 300)
        ts = [(259, 260, 265, .10 + 2 * r.SLIP, "", c) for c in m.X]        # 8 檔同天,只買得起 5 檔
        self.assertAlmostEqual(r.account(ts, m, 252, 1)[-1], 1.10)
        self.assertAlmostEqual(r.account(ts[:1], m, 252, 1)[-1], 1.02)

    def test_parse_pyramid(self):
        cell = lambda *v: "<tr>" + "".join(f"<td>&nbsp;{x}&nbsp;" for x in v) + "</tr>"
        page = cell("20230915", "25,932,071", "1,260,736", "20.57", "23,165,349", "89.33", "2,502", "558.00") + cell("20230922", "-", "", "")
        self.assertEqual(r.parse_pyramid(page), {"20230915": (89.33, 1260736)})

    def test_hedged_cost_is_not_charged_twice(self):
        m = market(*fake(300, codes=1), 300)
        q = r.measure([(259, 260, 265, .10, "", "1000"), (269, 270, 275, 0.0, "", "1000")], m, 252, cost=0, mark=False)
        self.assertAlmostEqual((1 + q["year"]) ** (48 / 245), 1.02)
        self.assertEqual(q["dd"], 0)

    def test_verdict_needs_every_gate(self):
        good = {"n": 200, "ci": (.001, .02), "ex5": .001, "half": [.01, .01], "batch": [.01, .01]}
        self.assertEqual(r.verdict(good), "通過")
        for bad in ({"ci": (-.001, .02)}, {"ex5": -.001}, {"half": [.01, -.01]}, {"batch": [-.01, .01]}):
            self.assertEqual(r.verdict({**good, **bad}), "未通過")


if __name__ == "__main__":
    unittest.main()
