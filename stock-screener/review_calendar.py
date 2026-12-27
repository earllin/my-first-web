import unittest
import screener as s

class Calendar(unittest.TestCase):
    def test_missing_both(self):
        days = ['2026-11-27','2026-12-07']
        weeks = ['20261120','20261127','20261211','20261218']
        self.assertTrue(s.weeks_problem(weeks,'2026-12-21',s.shut_weeks(days)),
                        '行情和集保都缺一週，無獨立休市證據時應停止判斷')

if __name__ == '__main__':
    unittest.main()
