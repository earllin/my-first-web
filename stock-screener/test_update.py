"""每日更新測試模式的檢查。不連網。"""
import json
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

import screener as s
import update_check as u

T8 = timezone(timedelta(hours=8))
OLD = {"days": ["2026-12-23", "2026-12-24"], "q": {**{str(1101 + i): ["x", "T", [10, 10]] for i in range(100)}, **{str(5000 + i): ["x", "O", [10, 10]] for i in range(100)}}}
quotes = lambda first, n=100, p=10: [(str(first + i), "x", p, 1) for i in range(n)]


class Update(unittest.TestCase):
    def test_expected_day(self):
        off = {"2026-12-25"}
        for t, want in (("2026-12-24T17:59", 23), ("2026-12-24T18:00", 24), ("2026-12-28T09:00", 24), ("2026-12-28T18:00", 28)):
            self.assertEqual(u.expected_day(datetime.fromisoformat(t).replace(tzinfo=T8), off), date(2026, 12, want), t)

    def test_check(self):
        same, new, good = date(2026, 12, 24), date(2026, 12, 28), (1, quotes(1101))
        self.assertEqual(u.check(same, good, quotes(5000), OLD), [])
        self.assertEqual(u.check(new, good, quotes(5000), OLD), [])
        for day, a, b in ((same, None, []), (same, good, []), (same, (1, quotes(1101, 90)), quotes(5000)), (same, good, quotes(5000, p=11)), (new, good, quotes(5000, p=20))):
            self.assertEqual(len(u.check(day, a, b, OLD, {"2026-12-25"})), 1)

    def test_old_page_does_not_fail(self):
        """網頁停在較早的日子時,多日累積漲跌不能當成資料錯誤。"""
        self.assertEqual(u.check(date(2027, 1, 15), (1, quotes(1101, p=13)), quotes(5000, p=13), OLD, {"2026-12-25"}), [])

    def test_run_logs_failure_and_stops_after_success(self):
        now = datetime(2026, 12, 24, 19, tzinfo=T8)
        with tempfile.TemporaryDirectory() as d, mock.patch("builtins.print"):
            log, docs = Path(d) / "log.json", Path(d)
            (docs / "index.html").write_text(f'<script id="data" type="application/json">{json.dumps(OLD)}</script>')
            with mock.patch.object(u.build_html, "DOCS", docs), mock.patch.object(s, "fetch_tpex", lambda c, d: quotes(5000)):
                with mock.patch.object(s, "fetch_twse", side_effect=s.DataError("擋")):
                    u.run(now, None, log)
                with mock.patch.object(s, "fetch_twse", return_value=(1, quotes(1101))) as f:
                    u.run(now, None, log)
                    u.run(now, None, log)
                self.assertEqual(f.call_count, 1)
            self.assertEqual([x["ok"] for x in json.loads(log.read_text(encoding="utf-8"))], [False, True])


if __name__ == "__main__":
    unittest.main()
