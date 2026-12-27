"""集保籌碼的下載與週別檢查。鱷魚口已於 2026-12-27 從選股移除,這裡只供重跑舊回測(backtest.py、experiments.py、research.py)。"""
import html
import re

import screener as s

RETAIL = range(1, 9)    # 集保分級 1-8:50 張以下
BIG = range(12, 16)     # 集保分級 12-15:超過 400 張
TDCC_PAGE = "https://www.tdcc.com.tw/portal/zh/smWeb/qryStock"


class TdccQuery:
    """集保網站的個股歷史查詢,用來補過去幾週的資料。"""

    def __init__(self, client):
        self.client = client
        self.page = client.get(TDCC_PAGE)
        block = re.search(r"<select[^>]*scaDate.*?</select>", self.page, re.S)
        self.dates = sorted(set(re.findall(r'value="(\d{8})"', block[0])) if block else [])
        if len(self.dates) <= 3:
            raise s.DataError("集保查詢頁格式與預期不同")

    def fetch(self, code, day):
        form = {}
        for tag in re.findall(r"<input[^>]*>", self.page):
            a = dict(re.findall(r'(\w+)="([^"]*)"', tag))
            if a.get("type") == "hidden" and a.get("name"):
                form[a["name"]] = html.unescape(a.get("value", ""))
        form.update(scaDate=day, sqlMethod="StockNo", stockNo=code, stockName="")
        self.page = self.client.get(TDCC_PAGE, form)
        return parse_tdcc_page(self.page)


def parse_tdcc_page(page):
    """回傳 (散戶%, 大戶%);查無資料回傳 None。"""
    levels = {}
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        c = [re.sub(r"<[^>]*>|\s|&nbsp;", "", x) for x in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if len(c) == 5 and c[0].isdigit() and s.num(c[4]) is not None:
            levels[int(c[0])] = s.num(c[4])
    if not all(i in levels for i in range(1, 16)):
        return None
    return sum(levels[i] for i in RETAIL), sum(levels[i] for i in BIG)


def weeks_problem(weeks, last_day, shut):
    """集保週別能不能用來判斷連續下降。可以回傳空字串,否則回傳 future、gap 或 stale。

    相鄰兩份資料之間、最新一份與股價日期之間,都不可以有開過市卻沒有資料的一週。
    農曆年等整週休市不算缺。last_day 為 None 時只檢查是否連續。
    """
    m = [s.monday(w) for w in weeks]
    if last_day is not None and weeks and max(weeks) > last_day.replace("-", ""):
        return "future"
    if any(b <= a or s.skipped(a, b, shut) for a, b in zip(m, m[1:])):
        return "gap"
    return "stale" if last_day is not None and m and s.skipped(m[-1], s.monday(last_day), shut) else ""
