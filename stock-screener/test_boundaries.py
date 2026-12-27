"""資料邊界測試:行情缺漏、休市、大盤不足 60 天。不連網。HTML 版的相同情境在 test_browser.js。"""
import unittest
from datetime import date, timedelta
from unittest import mock

import backtest as b
import screener as s
import tdcc

DAY = "2026-06-18"      # 週四
WEEKS = ["20260522", "20260529", "20260605", "20260612"]
RETAIL, BIG = [30, 29, 28, 27], [50, 51, 51, 52]
SHORT = {"day": DAY, "bull": True, "attack": False, "season": None, "index": 1, "ma": 1}


def trading_days(n, last=DAY, holidays=()):
    out, d = [], date.fromisoformat(last)
    while len(out) < n:
        if d.weekday() < 5 and d.isoformat() not in holidays:
            out.append(d.isoformat())
        d -= timedelta(days=1)
    return out[::-1]


class Boundaries(unittest.TestCase):
    def make(self, days=70, last=DAY, holidays=()):
        """一檔突破的股票。"""
        db = s.open_db(":memory:")
        self.addCleanup(db.close)
        for i, d in enumerate(trading_days(days, last, holidays)):
            db.execute("insert into days values(?,?)", (d, 100 + i))
            db.execute("insert into quotes values(?,?,?,?,?)", (d, "1111", "測試", 100 + i, 1e8))
        return db

    def rows(self, db, market, method="breakout"):
        return [(r["code"], r["shares"] > 0, r["action"]) for r in s.screen_by(db, s.price_stats(db, market["day"], 0), method, market, 1e6, .01)[0]]

    def test_normal_case_still_works(self):
        db = self.make()
        self.assertEqual(self.rows(db, s.market_state(db)), [("1111", True, "區間內可買")])

    def test_lost_week_is_not_a_holiday(self):
        """行情少一整週:官方日曆沒有休市,就是資料遺失。"""
        weeks, lost = ["20260515", "20260522", "20260605", "20260612"], [f"2026-05-{d}" for d in range(25, 30)]
        db = self.make(holidays=lost)
        m = s.market_state(db)      # 大盤也少一週,均線不可信:所有新倉歸零
        self.assertEqual((m["season"], m["attack"]), (None, False))
        for method in ("breakout", "volume", "trend", "strong"):
            for r in sum(s.screen_by(db, s.price_stats(db, DAY, 0), method, m, 1e6, .01), []):
                self.assertEqual((r["shares"], r["first"]), (0, 0))
        self.assertIsNone(b.chip_ok(dict(zip(weeks, zip(RETAIL, BIG))).get, weeks, DAY, s.shut_weeks(trading_days(70, DAY, lost))))

    def test_single_day_hole(self):
        """缺一天:有休市證據才放行,否則保留名單、暫停股數。"""
        day = "2026-06-03"
        db = self.make(holidays=[day])
        m = s.market_state(db)
        self.assertEqual((m["holes"], m["attack"]), ([day], True))
        self.assertEqual(self.rows(db, m), [("1111", False, "行情有缺,暫停股數")])
        db.execute("insert into days values(?,null)", (day,))        # 證交所回覆過「沒有符合條件」
        m = s.market_state(db)
        self.assertEqual((m["holes"], self.rows(db, m)), ([], [("1111", True, "區間內可買")]))
        db = self.make(holidays=[day])
        with mock.patch.object(s, "official_closed", lambda: {day}):
            self.assertEqual(s.market_state(db)["holes"], [])
        old = "2026-03-20"       # 超出均線會用到的範圍,不影響
        self.assertEqual(s.market_state(self.make(days=70, holidays=[old]))["holes"], [])

    def test_temporary_closure_needs_official_listing(self):
        import holidays
        days, listed = ["2026-07-09", "2026-07-13"], {"2026-07-01", "2026-07-09", "2026-07-13"}
        self.assertEqual(holidays.temporary(days, set(), lambda m: listed), ["2026-07-10"])
        self.assertEqual(holidays.temporary(days, set(), lambda m: listed | {"2026-07-10"}), [])     # 官方有開市:是資料遺失
        self.assertEqual(holidays.temporary(days, set(), lambda m: {"2026-07-01", "2026-07-09"}), [])   # 清單還沒更新到那天之後

    def test_lunar_new_year_keeps_market_open(self):
        off = [f"2026-02-{d}" for d in (12, 13, 16, 17, 18, 19, 20, 27)]
        self.assertTrue(s.market_state(self.make(last="2026-03-10", holidays=off))["attack"])

    def test_official_calendar(self):
        import holidays
        rows = [["2026-02-11", "農曆春節前最後交易日", ""], ["2026-02-12", "市場無交易,僅辦理結算交割作業", ""], ["2026-02-15", "農曆除夕及春節", ""],
                ["2026-02-23", "農曆春節後開始交易日", ""]] + [[f"2026-03-{d:02}", "假", ""] for d in range(2, 14)]
        d = {"stat": "ok", "queryYear": 2026, "fields": ["日期", "名稱", "說明"], "data": rows}
        out = holidays.parse(d, 2026)
        self.assertEqual((out[0], len(out)), ("2026-02-12", 11))       # 開始與最後交易日、週末都不算
        for bad in ({**d, "stat": "x"}, {**d, "queryYear": 2025}, {**d, "data": rows[:2]}):
            with self.assertRaises(s.DataError):
                holidays.parse(bad, 2026)
        off = s.official_closed()
        self.assertTrue({"2026-02-16", "2026-02-20", "2026-12-25"} <= off and not {"2026-02-11", "2026-02-23"} & off)
        with mock.patch.object(s, "HOLIDAYS", s.HERE / "不存在.json"):       # 沒有日曆就無法確認,一律當成缺資料
            self.assertFalse(s.shut_weeks()(date(2026, 2, 16)))
        self.assertTrue(s.shut_weeks()(date(2026, 2, 16)))
        self.assertFalse(s.shut_weeks(["2026-02-18"])(date(2026, 2, 16)))    # 有行情就不是休市

    # 大盤不足 60 天
    def test_short_market_history_gives_no_shares(self):
        db = self.make(days=59)
        m = s.market_state(db)
        self.assertEqual((m["season"], m["attack"]), (None, False))
        db = self.make()
        st = s.price_stats(db, DAY, 0)
        for rows in (s.screen_by(db, st, k, SHORT, 1e6, .01)[0] for k in ("breakout", "strong")):
            self.assertEqual([(r["shares"], r["first"], r["action"]) for r in rows], [(0, 0, "防守,只觀察")])
        self.assertTrue(s.market_state(self.make(days=60))["attack"])

    def test_very_short_history_does_not_crash(self):
        m = s.market_state(self.make(days=5))
        self.assertEqual((m["bull"], m["attack"]), (False, False))

    # 其他不一致
    def test_index_never_runs_ahead_of_prices(self):
        db = self.make()        # 官方大盤月資料已有隔天,但個股還沒有
        db.execute("insert into hist values('2026-06-19', 1)")
        self.assertEqual(s.market_state(db)["day"], DAY)

    def test_liquidity_uses_same_unit_as_html(self):
        db = self.make()
        db.execute("update quotes set value=49999999")      # 換算成萬元後四捨五入為 5000
        self.assertIn("1111", s.price_stats(db, DAY, 5e7))
        db.execute("update quotes set value=49994999")
        self.assertNotIn("1111", s.price_stats(db, DAY, 5e7))

    # 舊的籌碼回測:只用公布過的週別,缺週與過期不判斷
    def test_backtest_chips(self):
        good = lambda weeks: dict(zip(weeks, zip(RETAIL, BIG))).get
        self.assertTrue(b.chip_ok(good(WEEKS), WEEKS, DAY))
        gap = ["20260515", "20260529", "20260605", "20260612"]
        self.assertIsNone(b.chip_ok(good(gap), gap, DAY))
        self.assertIsNone(b.chip_ok(good(WEEKS), WEEKS, "2026-06-23"))
        lunar, days = ["20260206", "20260213", "20260226", "20260306"], trading_days(40, "2026-03-10", [f"2026-02-{d}" for d in (16, 17, 18, 19, 20, 27)])
        self.assertEqual([tdcc.weeks_problem(w, d, s.shut_weeks()) for w, d in ((WEEKS, DAY), (gap, DAY), (WEEKS, "2026-06-23"), (WEEKS, "2026-06-11"))],
                         ["", "gap", "stale", "future"])
        self.assertTrue(b.chip_ok(good(lunar), lunar, "2026-03-10", s.shut_weeks(days)))


if __name__ == "__main__":
    unittest.main()
