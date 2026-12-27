import argparse
import io
import socket
import json
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

import backtest as b
import gooaye as g
import screener as s

WEEKS = ["20251226", "20260102", "20260109", "20260116"]     # 都在股價日期 2026-01-21 之前
BULL = {"bull": True, "attack": True, "season": 1, "day": "2026-01-21", "index": 1, "ma": 1}


class Rules(unittest.TestCase):
    def setUp(self):
        self.db = s.open_db(":memory:")

    def prices(self, code, closes, value=1e8):
        for i, c in enumerate(closes):
            d = (date(2026, 1, 1) + timedelta(days=i)).isoformat()
            self.db.execute("insert or ignore into days values(?,?)", (d, 100 + i))
            self.db.execute("insert into quotes values(?,?,?,?,?)", (d, code, "測試", c, value))

    def chips(self, code, retail, big):
        self.db.executemany("insert into chips values(?,?,?,?)",
                            [(w, code, r, b) for w, r, b in zip(WEEKS, retail, big)])

    def test_breakout_needs_strict_new_high(self):
        self.prices("1111", [100] * 20 + [101])
        self.prices("2222", [100] * 20 + [100])
        self.prices("3333", [100] * 20 + [101], value=1e6)
        st = s.price_stats(self.db, "2026-01-21", 5e7)
        self.assertTrue(st["1111"]["breakout"])
        self.assertAlmostEqual(st["1111"]["ma20"], 100.05)
        self.assertFalse(st["2222"]["breakout"])
        self.assertNotIn("3333", st)

    def test_bad_arguments(self):
        for low, high, text in ((1, 9e9, "0"), (1, 9e9, "-5"), (1, float("inf"), "nan"), (1, float("inf"), "inf"), (0, 1, "5")):
            with self.assertRaises(argparse.ArgumentTypeError):
                s.number(low, high)(text)
        self.assertEqual(s.number(1, 65535, int)("8765"), 8765)

    def test_jump_flag(self):
        self.prices("1111", [100] * 10 + [50] * 11)
        self.assertTrue(s.price_stats(self.db, "2026-01-21", 0)["1111"]["jump"])

    def test_season_switch(self):
        for i in range(60):
            self.db.execute("insert into hist values(?,?)", ((date(2025, 10, 1) + timedelta(days=i)).isoformat(), 200))
        self.assertTrue(s.market_state(self.db)["index"] == 200)
        self.prices("1111", [100] * 20 + [101])     # 大盤 100~120,低於季線
        self.chips("1111", [30, 29, 28, 27], [50, 51, 51, 52])
        m = s.market_state(self.db)
        self.assertEqual((m["index"], m["bull"], m["attack"]), (120, True, False))
        p = s.screen(self.db, s.price_stats(self.db, m["day"], 0), WEEKS, m, 1e6, .01)[0]
        self.assertEqual((p[0]["shares"], p[0]["action"]), (0, "防守,只觀察"))
        self.prices("2222", [100] * 21)             # 未突破者維持原本的狀態文字
        self.chips("2222", [30, 29, 28, 27], [50, 51, 51, 52])
        w = s.screen(self.db, s.price_stats(self.db, m["day"], 0), WEEKS, m, 1e6, .01)[1]
        self.assertEqual((w[0]["shares"], w[0]["action"]), (0, "尚未突破"))
        self.db.execute("delete from hist")
        self.assertFalse(s.market_state(self.db)["attack"])     # 資料不足視為防守

    def test_crocodile(self):
        self.chips("1", [30, 29, 28, 27], [50, 51, 51, 52])
        self.chips("2", [30, 29, 29, 27], [50, 51, 51, 52])
        self.chips("3", [30, 29, 28, 27], [50, 51, 51, 50])
        self.chips("4", [30, 29], [50, 51])
        self.assertTrue(s.crocodile(self.db, "1", WEEKS)["ok"])
        self.assertFalse(s.crocodile(self.db, "2", WEEKS)["ok"])
        self.assertFalse(s.crocodile(self.db, "3", WEEKS)["ok"])
        self.assertIsNone(s.crocodile(self.db, "4", WEEKS))

    def test_fast_crocodile_and_strong(self):
        self.chips("1", [28, 29, 28, 27], [50, 51, 51, 52])
        self.assertFalse(s.crocodile(self.db, "1", WEEKS)["ok"])
        self.assertTrue(s.crocodile(self.db, "1", WEEKS[-3:])["ok"])
        for k in range(20):     # 1000 漲最多;1001 次之但沒突破前 5%
            self.prices(str(1000 + k), [100 * (1 + (20 - k) / 2000) ** i for i in range(61)])
        last, bear = "2026-03-02", {"attack": False, "bull": False, "season": 1}
        st = s.price_stats(self.db, last, 0)
        r = s.strong(self.db, st, bear, 1e6, .01)
        self.assertEqual([x["code"] for x in r], ["1000"])
        full = s.position(r[0]["buy_high"], r[0]["stop"], 1e6, .01)[0]
        self.assertAlmostEqual(r[0]["shares"], full / 4, delta=1)
        self.assertEqual(s.strong(self.db, st, {"attack": True}, 1e6, .01)[0]["shares"], 0)
        self.db.execute("delete from days where day='2026-01-01'")
        self.assertIsNone(s.strong(self.db, st, bear, 1e6, .01))

    def test_volume_and_trend(self):
        self.prices("1111", [100] * 60 + [101])
        self.prices("2222", [100 + i for i in range(61)])
        self.prices("3333", [160 - i for i in range(40)] + [122 + i for i in range(21)])     # 月線仍低於季線
        self.db.execute("update quotes set value=2e8 where code='1111' and day='2026-03-02'")
        st = s.price_stats(self.db, "2026-03-02", 0)
        pick = lambda m: sorted(r["code"] for r in s.screen_by(self.db, st, m, BULL, 1e6, .01)[0])
        self.assertEqual((pick("breakout"), pick("volume"), pick("trend")), (["1111", "2222", "3333"], ["1111"], ["1111", "2222"]))
        self.db.execute("update quotes set value=1.99e8 where code='1111' and day='2026-03-02'")
        self.db.execute("update quotes set close=130 where code='1111' and day<'2026-01-20'")   # 季線在上,且有跳動
        st = s.price_stats(self.db, "2026-03-02", 0)
        self.assertEqual((pick("volume"), pick("trend")), ([], ["2222"]))

    def test_etf_split(self):
        import etf
        rows = {"2026-01-01": 100, "2026-01-02": 110, "2026-01-05": 22, "2026-01-06": 23.1}
        with mock.patch("builtins.print"):
            self.assertEqual(etf.unsplit(rows), {"2026-01-01": 100, "2026-01-02": 110, "2026-01-05": 110, "2026-01-06": 115.5})
        self.assertEqual(etf.unsplit({"a": 100, "b": 70}), {"a": 100, "b": 70})     # 大跌不是分割
        self.assertIsNone(etf.perf({"2026-01-01": (1, 1), "2026-12-01": (2, 2)}))   # 歷史不足 3 年

    def test_position(self):
        self.assertEqual(s.position(100, 92, 1e6, .01), (1250, 416))
        self.assertEqual(s.position(100, 99.9, 1e6, .01)[0], 2000)  # 20% 上限
        self.assertEqual(s.position(90, 92, 1e6, .01), (0, 0))

    def test_trade_prices(self):
        x = s.trade_prices({"prev_high": 100, "close": 104, "ma5": 98.77, "ma20": 92.34})
        self.assertEqual((x["buy_low"], x["buy_high"], x["trim"], x["stop"], x["action"]),
                         (100.5, 105, 98.7, 92.3, "區間內可買"))
        x = s.trade_prices({"prev_high": 100, "close": 106, "ma5": 98, "ma20": 92})
        self.assertEqual(x["action"], "已超過,等拉回")
        self.assertEqual(s.tick_down(87.5), 87.5)
        self.assertEqual(s.tick_down(1234), 1230)

    def test_screen_and_report(self):
        for c, last in (("1111", 101), ("2222", 99), ("3333", 101)):
            self.prices(c, [100] * 20 + [last])
        for c in ("1111", "2222"):
            self.chips(c, [30, 29, 28, 27], [50, 51, 51, 52])
        st = s.price_stats(self.db, "2026-01-21", 0)
        p, w, u = s.screen(self.db, st, WEEKS, BULL, 1e6, .01)
        self.assertEqual(([r["code"] for r in p], [r["code"] for r in w], u),
                         (["1111"], ["2222"], ["3333"]))
        with tempfile.TemporaryDirectory() as d:
            base = s.write_reports(Path(d), BULL, WEEKS, p, w, u, 3)
            self.assertIn("1111", Path(f"{base}.html").read_text(encoding="utf-8"))
            self.assertIn("候選,1111", Path(f"{base}.csv").read_text(encoding="utf-8-sig"))


class Parsers(unittest.TestCase):
    def test_tdcc_csv_levels(self):
        rows = "\n".join(f"20261218,2330  ,{i},1,1,{i}" for i in range(1, 18))
        day, d = s.parse_tdcc_csv("日期,代號,分級,人數,股數,比例\n" + rows)
        self.assertEqual((day, d), ("20261218", {"2330": (36.0, 54.0)}))

    def test_tdcc_page(self):
        page = "".join(f"<tr><td>{i}</td><td>x</td><td>1</td><td>1</td><td>{i}.0</td></tr>"
                       for i in range(1, 16))
        self.assertEqual(s.parse_tdcc_page(page), (36, 54))
        self.assertIsNone(s.parse_tdcc_page("<p>查無此資料</p>"))

    def test_quotes_skip_etf_and_no_trade(self):
        t = [{"fields": ["代號", "名稱", "收盤", "成交金額"],
              "data": [["0050", "ETF", "1", "1"], ["2330", "台積電", "1,000.5", "9"],
                       ["1234", "無成交", "--", "0"]]}]
        self.assertEqual(s.parse_quotes(t, ("代號", "名稱", "收盤", "成交金額")),
                         [("2330", "台積電", 1000.5, 9)])


class Backtest(unittest.TestCase):
    def stock(self, closes, opens=None, ex=()):
        days = [f"2026-01-{i + 1:02}" for i in range(len(closes))]
        rows = [(d, o, max(o, c), min(o, c), c, 1e8) for d, c, o in zip(days, closes, opens or closes)]
        return b.Stock(rows, list(ex), {d: i for i, d in enumerate(days)}, len(days))

    def test_buy_next_open_and_exit_after_3_days(self):
        # 第 20 天突破;隔天開盤 102 買;3 天沒脫離成本,再隔天開盤 101 賣
        x = self.stock([100] * 20 + [101, 102, 102, 102, 101], [100] * 21 + [102, 102, 102, 101])
        self.assertEqual(b.signal(x, 20), 100)
        i, o, ret, why = b.trade(x, 20, 100)
        self.assertEqual((i, o, why), (21, 24, "3天沒脫離成本"))
        self.assertAlmostEqual(ret, 101 * (1 - .001425 - .003) / (102 * 1.001425) - 1)

    def test_no_chase(self):
        x = self.stock([100] * 20 + [104, 110], [100] * 21 + [108])
        self.assertIsNone(b.trade(x, 20, 100))

    def test_ex_dividend_is_adjusted(self):
        x = self.stock([100] * 10 + [90] * 11, ex=[("2026-01-11", .9)])
        self.assertAlmostEqual(x.c[0], 90)
        self.assertEqual(x.bad, set())

    def test_chips_use_only_weeks_before_signal(self):
        weeks = ["20260102", "20260109", "20260116", "20260123", "20260130"]
        good = dict(zip(weeks, [(30, 50), (29, 50), (28, 50), (27, 51), (99, 0)]))
        self.assertTrue(b.chip_ok(good.get, weeks, "2026-01-30"))    # 當天的資料還沒公布
        self.assertFalse(b.chip_ok(good.get, weeks, "2026-02-02"))
        self.assertIsNone(b.chip_ok(good.get, weeks, "2026-01-23"))


class Gooaye(unittest.TestCase):
    PAGE = ('<div data-post="Gooaye/7"><div class="x js-message_text" dir="auto">看法<br/>&lt;b&gt; https://a.test/x</div>'
            '<time datetime="2026-12-24T10:00:00+00:00"></time></div>'
            '<div data-post="Gooaye/8"><time datetime="2026-12-24T10:00:00+00:00"></time></div>'
            '<div data-post="Gooaye/9"><div class="js-message_text">本集由某某贊助播出</div><time datetime="2026-12-24T10:00:00+00:00"></time></div>')
    FEED = ('<rss><channel><item><title>EP7 | x</title><pubDate>Sat, 26 Dec 2026 08:00:00 GMT</pubDate><link>https://p.test</link>'
            '<enclosure url="https://a.test/7.mp3"/></item></channel></rss>').encode()
    GOOD = {"summary": "重點", "points": [{"topic": "進場", "text": "等突破", "minute": 3}], "ideas": []}

    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        self.path = Path(self.dir.name) / "g.json"
        self.calls = []

    def run_with(self, summary=None, page=None, feed=None, **kw):
        def get(url, timeout=60):
            return (self.PAGE if page is None else page).encode() if "t.me" in url else feed or self.FEED

        def summarize(url):
            self.calls.append(url)
            if summary is None:
                raise g.Busy("過載")
            return g.check_summary(summary)
        with mock.patch.multiple(g, get=get, summarize=summarize), mock.patch("builtins.print"), mock.patch("time.sleep"):
            ok = g.run(self.path, **kw)
        return ok, json.loads(self.path.read_text(encoding="utf-8"))

    def test_posts(self):
        p = g.parse_posts(self.PAGE)
        self.assertEqual([(x["id"], x["ad"]) for x in p], [(7, False), (9, True)])
        self.assertEqual((p[0]["text"], p[0]["links"]), ("看法 <b>", ["https://a.test/x"]))

    def test_run_is_incremental_and_survives_failures(self):
        ok, d = self.run_with()                         # 摘要失敗:清單仍保存,下次再試
        self.assertFalse(ok)
        self.assertEqual((len(d["posts"]), "summary" in d["episodes"][0], "audio" in d["episodes"][0]), (2, False, False))
        ok, d = self.run_with(self.GOOD)
        self.assertEqual((ok, d["episodes"][0]["summary"]), (True, "重點"))
        self.calls.clear()
        ok, d = self.run_with(self.GOOD)                # 已摘要的不重做
        self.assertEqual((ok, self.calls, d["episodes"][0]["summary"]), (True, [], "重點"))
        ok, d = self.run_with(self.GOOD, page="<html>改版</html>", feed=b"<bad")
        self.assertEqual((ok, len(d["posts"]), d["episodes"][0]["summary"]), (False, 2, "重點"))

    def test_busy_model_falls_back(self):
        used = []

        def urlopen(req, timeout):
            used.append(req.full_url)
            if len(used) == 1:
                raise urllib.error.HTTPError(req.full_url, 502, "", {}, io.BytesIO(b"upstream"))
            if len(used) == 2:
                raise TimeoutError("timed out")
            r = mock.MagicMock()
            r.__enter__.return_value.read.return_value = b'{"ok": 1}'
            return r
        with mock.patch("urllib.request.urlopen", urlopen), mock.patch("time.sleep"), mock.patch("builtins.print"):
            self.assertEqual(g.generate(b"{}"), {"ok": 1})
        self.assertEqual([m in u for m, u in zip(g.MODELS, used)], [True] * 3)

    def test_bad_ai_output(self):
        with self.assertRaises(RuntimeError):
            g.check_summary({"summary": "x", "points": [], "ideas": []})
        d = g.check_summary({"summary": "長" * 500, "points": [{"topic": "怪", "text": "x", "minute": 1}] + self.GOOD["points"] * 9, "ideas": ["a"] * 5})
        self.assertEqual((len(d["summary"]), len(d["points"]), len(d["ideas"])), (120, 6, 2))


class Web(unittest.TestCase):
    def test_button_flow(self):
        calls, gate = [], threading.Event()

        def runner(args, log):
            calls.append(1)
            gate.wait(5)
            raise s.DataError("測試錯誤")

        with tempfile.TemporaryDirectory() as d:
            app = s.App(SimpleNamespace(out=Path(d)), runner)
            with socket.socket() as k:      # 挑空的埠,同時跑兩份測試才不會相撞
                k.bind(("127.0.0.1", 0))
                port = k.getsockname()[1]
            server = s.make_server(app, port)
            threading.Thread(target=server.serve_forever, daemon=True).start()
            url = f"http://127.0.0.1:{port}"
            try:
                self.assertIn("更新資料", urllib.request.urlopen(url + "/").read().decode())
                bad = urllib.request.Request(url + "/update", b"", {"Origin": "http://evil.test"})
                with self.assertRaises(urllib.error.HTTPError) as e:
                    urllib.request.urlopen(bad)
                e.exception.close()
                self.assertEqual(calls, [])
                for _ in range(2):  # 連按兩次只跑一次
                    urllib.request.urlopen(url + "/update", b"").close()
                gate.set()
                for _ in range(50):
                    st = json.load(urllib.request.urlopen(url + "/status"))
                    if not st["running"]:
                        break
                    time.sleep(0.05)
                self.assertEqual((len(calls), st["error"]), (1, True))
                self.assertIn("測試錯誤", st["message"])
            finally:
                server.shutdown()
                server.server_close()


if __name__ == "__main__":
    unittest.main()
