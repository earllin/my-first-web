#!/usr/bin/env python3
"""台股挑股程式:籌碼(鱷魚口)+ 右側動能。只用 Python 標準函式庫。

用法:python screener.py --serve            開啟有更新按鈕的網頁
     python screener.py --capital 1000000  只產生報告
"""
import argparse
import csv
import gzip
import html
import http.client
import http.cookiejar
import io
import json
import math
import re
import sqlite3
import ssl
import sys
import threading
import time
import urllib.parse
import urllib.request
import webbrowser
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOLIDAYS = HERE / "holidays.json"
HIGH_DAYS = 20      # 收盤需高於前 N 日最高收盤
MA_DAYS = 20        # 月線
SEASON_DAYS = 60    # 季線:大盤在季線下只觀察、不買
CHIP_WEEKS = 3      # 散戶連續減少週數
FAST_WEEKS = 2      # 快速版鱷魚口的週數
STRONG_DAYS, STRONG_TOP = 60, 0.05  # 爛盤強勢股:60 日漲幅前 5%
VOLUME_X = 2        # 帶量突破:當天成交金額至少為前 20 日平均的倍數
TRIAL = 0.25        # 爛盤試單:風險與單檔上限都只用平常的 1/4
RETAIL = range(1, 9)    # 集保分級 1-8:50 張以下
BIG = range(12, 16)     # 集保分級 12-15:超過 400 張
CHASE = 0.05            # 買進上限:突破價再加 5%,超過不追
MAX_POSITION = 0.20     # 單檔最多占總資金比例
TDCC_PAGE = "https://www.tdcc.com.tw/portal/zh/smWeb/qryStock"


class DataError(RuntimeError):
    pass


# ---------- 下載 ----------
class Client:
    def __init__(self, delay):
        ctx = ssl.create_default_context()
        # Python 3.13 起的嚴格格式檢查會拒絕部分台灣官方憑證;憑證鏈與主機名稱仍會驗證
        ctx.verify_flags &= ~ssl.VERIFY_X509_STRICT
        self.opener = urllib.request.build_opener(
            urllib.request.HTTPSHandler(context=ctx),
            urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        self.opener.addheaders = [("User-Agent", "Mozilla/5.0"),
                                  ("Accept-Encoding", "gzip")]
        self.delay = delay

    def get(self, url, form=None):
        body = urllib.parse.urlencode(form).encode() if form else None
        for attempt in range(3):
            time.sleep(self.delay * (attempt + 1))
            try:
                with self.opener.open(url, body, timeout=60) as r:
                    data = r.read()
                    if r.headers.get("Content-Encoding") == "gzip":
                        data = gzip.decompress(data)
                    return data.decode("utf-8-sig")
            except (OSError, EOFError, http.client.HTTPException, UnicodeDecodeError) as e:
                error = e
        raise DataError(f"下載失敗:{url}\n  {error}")

    def json(self, url):
        text = self.get(url)
        try:
            return json.loads(text)
        except ValueError:
            raise DataError(f"回應不是 JSON(可能被限流,請稍後再試):{url}") from None


def num(s):
    try:
        return float(str(s).replace(",", "").strip())
    except ValueError:
        return None


def wan(value):
    """元換算成萬元並四捨五入。HTML 版以萬元儲存,兩版用同一單位判斷才會一致。"""
    return math.floor(value / 1e4 + 0.5)


def above(a, b):
    """a 明確大於 b。留一點容差,避免兩種語言的加總誤差讓相等的均線被判成大於。"""
    return a > b + 1e-9


def is_common_stock(code):
    return bool(re.fullmatch(r"[1-9]\d{3}", code))


def find_table(tables, *needed):
    """回傳 (欄名->位置, 資料列)。"""
    for t in tables or []:
        fields = [re.sub(r"<[^>]*>|\s", "", f) for f in t.get("fields") or []]
        if all(n in fields for n in needed):
            return {f: i for i, f in reversed(list(enumerate(fields)))}, t.get("data") or []
    return None, []


def parse_quotes(tables, names):
    """names = (代號, 名稱, 收盤, 成交金額) 欄名。"""
    col, data = find_table(tables, *names)
    if col is None:
        return []
    out = []
    for row in data:
        code, name, close, value = (str(row[col[n]]).strip() for n in names)
        if is_common_stock(code) and num(close):
            out.append((code, name, num(close), num(value) or 0))
    return out


def fetch_twse(client, day):
    """回傳 (大盤收盤, 個股);非交易日回傳 None。"""
    d = client.json("https://www.twse.com.tw/exchangeReport/MI_INDEX"
                    f"?response=json&date={day:%Y%m%d}&type=ALLBUT0999")
    stat = str(d.get("stat", ""))
    if stat != "OK":
        if "沒有符合條件" in stat:
            return None
        raise DataError(f"證交所 {day} 回應異常:{stat}")
    quotes = parse_quotes(d.get("tables"), ("證券代號", "證券名稱", "收盤價", "成交金額"))
    col, data = find_table(d.get("tables"), "指數", "收盤指數")
    index = next((num(r[col["收盤指數"]]) for r in data
                  if str(r[col["指數"]]).strip() == "發行量加權股價指數"), None) if col else None
    if not quotes or index is None:
        raise DataError(f"證交所 {day} 的資料格式與預期不同")
    return index, quotes


def fetch_tpex(client, day):
    q = urllib.parse.urlencode({"date": f"{day:%Y/%m/%d}", "type": "EW", "response": "json"})
    d = client.json(f"https://www.tpex.org.tw/www/zh-tw/afterTrading/dailyQuotes?{q}")
    tables = d.get("tables")
    for value in ("成交金額(元)", "成交金額"):
        quotes = parse_quotes(tables, ("代號", "名稱", "收盤", value))
        if quotes:
            return quotes
    return []


def parse_tdcc_csv(text):
    """集保開放資料 -> (日期, {代號: (散戶%, 大戶%)})。"""
    rows = csv.reader(io.StringIO(text))
    next(rows, None)
    day, acc = None, {}
    for r in rows:
        if len(r) < 6 or not is_common_stock(r[1].strip()) or not re.fullmatch(r"\d{8}", r[0].strip()):
            continue
        day = r[0].strip()
        level, pct = int(r[2]), num(r[5]) or 0
        a = acc.setdefault(r[1].strip(), [0.0, 0.0])
        if level in RETAIL:
            a[0] += pct
        elif level in BIG:
            a[1] += pct
    if not acc:
        raise DataError("集保開放資料格式與預期不同")
    return day, {k: tuple(v) for k, v in acc.items()}


class TdccQuery:
    """集保網站的個股歷史查詢,用來補過去幾週的資料。"""

    def __init__(self, client):
        self.client = client
        self.page = client.get(TDCC_PAGE)
        block = re.search(r"<select[^>]*scaDate.*?</select>", self.page, re.S)
        self.dates = sorted(set(re.findall(r'value="(\d{8})"', block[0])) if block else [])
        if len(self.dates) <= CHIP_WEEKS:
            raise DataError("集保查詢頁格式與預期不同")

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
        if len(c) == 5 and c[0].isdigit() and num(c[4]) is not None:
            levels[int(c[0])] = num(c[4])
    if not all(i in levels for i in range(1, 16)):
        return None
    return sum(levels[i] for i in RETAIL), sum(levels[i] for i in BIG)


# ---------- 快取 ----------
def open_db(path):
    db = sqlite3.connect(path)
    db.executescript("""
      create table if not exists days(day text primary key, idx real);  -- idx 為 NULL 代表休市
      create table if not exists quotes(day text, code text, name text, close real, value real,
                                        primary key(day, code));
      create table if not exists hist(day text primary key, c real);   -- 大盤歷史
      create table if not exists hist_month(m text primary key);
      create table if not exists chips(day text, code text, retail real, big real,
                                       primary key(day, code));
    """)
    return db


def fetch_spark(client, symbols, now, span="1mo"):
    """Yahoo 近期收盤價 -> {代碼: {日期: 收盤}}。盤中價不算收盤,14:00 前不收當天。"""
    q = urllib.parse.urlencode({"symbols": ",".join(symbols), "range": span, "interval": "1d"})
    out = {}
    for sym, d in client.json(f"https://query1.finance.yahoo.com/v8/finance/spark?{q}").items():
        if not isinstance(d, dict):
            continue
        for t, c in zip(d.get("timestamp") or [], d.get("close") or []):
            when = datetime.fromtimestamp(t, now.tzinfo)
            if c and (when.date() < now.date() or now.hour >= 14):
                out.setdefault(sym, {})[when.date().isoformat()] = round(c, 2)
    return out


def yahoo_fill(db, client, now, log):
    """官方來源抓不到時,用 Yahoo 補上快取最後一天之後的收盤價(沒有成交金額)。"""
    last = db.execute("select max(day) from days where idx is not null").fetchone()[0]
    if not last:
        raise DataError("第一次執行需要官方資料,無法只用 Yahoo")
    index = {d: c for d, c in fetch_spark(client, ["^TWII"], now).get("^TWII", {}).items() if d > last}
    if not index:
        return
    names = dict(db.execute("select code, name from quotes where day=?", (last,)))
    rows, codes = [], sorted(names)
    for suffix in (".TW", ".TWO"):      # 先當上市查,查不到的再當上櫃查
        missing = []
        for i in range(0, len(codes), 20):
            log(f"  Yahoo {'上市' if suffix == '.TW' else '上櫃'}({i}/{len(codes)})")
            part = codes[i:i + 20]
            got = fetch_spark(client, [c + suffix for c in part], now)
            for c in part:
                if c + suffix in got:
                    rows += [(d, c, names[c], p, None) for d, p in got[c + suffix].items() if d in index]
                else:
                    missing.append(c)
        codes = missing
    if len({r[1] for r in rows}) < len(names) * 0.8:
        raise DataError("Yahoo 回傳的股票太少,這次不採用")
    db.executemany("insert or replace into quotes values(?,?,?,?,?)", rows)
    db.executemany("insert or replace into days values(?,?)", index.items())
    db.commit()


def update_index(db, client, now, log=print):
    """補足季線需要的大盤歷史。官方按月提供,失敗時改用 Yahoo。"""
    last = db.execute("select max(day) from days where idx is not null").fetchone()[0]
    first = datetime.fromisoformat(last).date() - timedelta(days=100)
    months, m = [], first.replace(day=1)
    while m.isoformat() <= last:
        months.append(m)
        m = (m + timedelta(days=32)).replace(day=1)
    done = {r[0] for r in db.execute("select m from hist_month")}
    todo = [m for m in months if f"{m:%Y-%m}" not in done]
    try:
        for m in todo:
            log(f"  大盤歷史 {m:%Y-%m}")
            d = client.json(f"https://www.twse.com.tw/exchangeReport/FMTQIK?response=json&date={m:%Y%m%d}")
            col = {f: i for i, f in enumerate(d.get("fields") or [])}
            if d.get("stat") != "OK" or "發行量加權股價指數" not in col:
                raise DataError(f"證交所大盤歷史回應異常:{d.get('stat')}")
            rows = []
            for r in d["data"]:
                y, mo, dd = r[0].split("/")
                rows.append((f"{int(y) + 1911}-{mo}-{dd}", num(r[col["發行量加權股價指數"]])))
            db.executemany("insert or replace into hist values(?,?)", rows)
            if f"{m:%Y-%m}" < last[:7]:      # 當月還沒結束,下次要重抓
                db.execute("insert into hist_month values(?)", (f"{m:%Y-%m}",))
            db.commit()
    except DataError as e:
        log(f"官方大盤歷史抓取失敗,改用 Yahoo:{e}")
        got = fetch_spark(client, ["^TWII"], now, "6mo").get("^TWII", {})
        db.executemany("insert or replace into hist values(?,?)", [x for x in got.items() if x[0] <= last])
        db.commit()


def update_prices(db, client, today, need, log=print):
    day, got, tried = today, 0, 0
    while got < need:
        tried += 1
        if tried > need * 3:
            raise DataError("找不到足夠的交易日資料")
        key = day.isoformat()
        cached = db.execute("select idx from days where day=?", (key,)).fetchone()
        if cached:
            got += cached[0] is not None
        elif day.weekday() < 5:
            log(f"  日收盤 {key}({got + 1}/{need})")
            res = fetch_twse(client, day)
            if res is None:
                if day < today:
                    db.execute("insert into days values(?,null)", (key,))
            else:
                otc = fetch_tpex(client, day)
                if otc:
                    db.executemany("insert or replace into quotes values(?,?,?,?,?)",
                                   [(key, *q) for q in res[1] + otc])
                    db.execute("insert into days values(?,?)", (key, res[0]))
                    got += 1
                elif day < today:
                    raise DataError(f"櫃買中心 {key} 沒有資料或格式改變")
            db.commit()
        day -= timedelta(days=1)


def update_chips(db, client, codes, last_day, log=print):
    """更新集保資料,回傳要比較的週別(由舊到新)。不採用晚於股價日期 last_day 的週別。"""
    day, snap = parse_tdcc_csv(client.get("https://opendata.tdcc.com.tw/getOD.ashx?id=1-5"))
    db.executemany("insert or replace into chips values(?,?,?,?)",
                   [(day, c, *v) for c, v in snap.items()])
    db.commit()
    query = TdccQuery(client)
    # 查詢頁的清單可能比開放資料晚更新,兩邊合併才不會漏掉最新一週
    weeks = latest_weeks({*query.dates, day}, last_day, CHIP_WEEKS)
    for i, code in enumerate(codes, 1):
        have = {r[0] for r in db.execute("select day from chips where code=?", (code,))}
        missing = [w for w in weeks if w not in have]
        if missing:
            log(f"  集保歷史 {code}({i}/{len(codes)})")
        for w in missing:
            v = query.fetch(code, w)
            if v:
                db.execute("insert or replace into chips values(?,?,?,?)", (w, code, *v))
        db.commit()
    return weeks


# ---------- 規則 ----------
def index_history(db):
    """大盤每日收盤(由舊到新)。不超過個股股價的最後一天,否則大盤與個股會是不同天。"""
    rows = dict(db.execute("select day, c from hist"))
    prices = dict(db.execute("select day, idx from days where idx is not null").fetchall())
    if prices:
        rows = {d: c for d, c in rows.items() if d <= max(prices)}
    rows.update(prices)
    return sorted(rows.items())


def monday(day):
    """該日所屬那一週的星期一。接受 20260618 或 2026-06-18。"""
    d = datetime.strptime(day.replace("-", ""), "%Y%m%d").date()
    return d - timedelta(days=d.weekday())


def official_closed():
    """證交所公布的休市平日與已確認的臨時休市(holidays.json,由 holidays.py 更新)。讀不到時回傳空集合,一律視為無法確認。"""
    try:
        d = json.loads(HOLIDAYS.read_text(encoding="utf-8"))
        return {x for v in d["years"].values() for x in v} | set(d.get("temporary", []))
    except (OSError, ValueError, KeyError):
        return set()


def weekday_holes(days, off):
    """行情日期之間沒有行情、也沒有休市證據的平日。"""
    have, out = set(days), []
    if have:
        d, last = date.fromisoformat(min(have)), max(have)
        while d.isoformat() < last:
            if d.weekday() < 5 and d.isoformat() not in have and d.isoformat() not in off:
                out.append(d.isoformat())
            d += timedelta(days=1)
    return out


def shut_weeks(days=()):
    """回傳函式:以星期一查詢那一週是否確定整週休市。

    只認官方日曆。資料庫沒有行情不算證據,那可能是資料遺失。days 為有行情的日子,
    與官方日曆矛盾時以有開市為準。
    """
    off = official_closed() - set(days)
    return lambda m: all((m + timedelta(days=i)).isoformat() in off for i in range(5))


def skipped(a, b, shut):
    """星期一 a 與 b 之間,有沒有一週不確定是休市。"""
    return any(not shut(a + timedelta(days=7 * k)) for k in range(1, (b - a).days // 7))


def lost_week(days, shut):
    """行情日期之間是否少了一整週。"""
    m = sorted({monday(d) for d in days})
    return any(skipped(a, b, shut) for a, b in zip(m, m[1:]))


def weeks_problem(weeks, last_day, shut):
    """集保週別能不能用來判斷連續下降。可以回傳空字串,否則回傳 future、gap 或 stale。

    相鄰兩份資料之間、最新一份與股價日期之間,都不可以有開過市卻沒有資料的一週。
    農曆年等整週休市不算缺。last_day 為 None 時只檢查是否連續。
    """
    m = [monday(w) for w in weeks]
    if last_day is not None and weeks and max(weeks) > last_day.replace("-", ""):
        return "future"
    if any(b <= a or skipped(a, b, shut) for a, b in zip(m, m[1:])):
        return "gap"
    return "stale" if last_day is not None and m and skipped(m[-1], monday(last_day), shut) else ""


def latest_weeks(weeks, last_day, k):
    """不晚於股價日期的最近 k + 1 週,由舊到新。"""
    return [w for w in sorted(set(weeks)) if w <= last_day.replace("-", "")][-(k + 1):]


PROBLEMS = {"short": "集保資料週數不足,無法判斷籌碼。",
            "future": "集保資料晚於股價日期,不可使用。請先更新股價。",
            "gap": "集保資料中間有缺週,不能判斷連續下降。請補齊缺的那一週。",
            "stale": "集保資料已過期,缺最近一週。更新前不提供籌碼候選。"}


def market_state(db):
    """季線之上才進攻;季線之下只觀察。資料不足 60 天,或中間少一整週行情時,視為防守。"""
    rows = index_history(db)
    close = [c for _, c in rows]
    avg = lambda n: sum(close[-n:]) / n if len(close) >= n else None
    ma, season = avg(MA_DAYS), avg(SEASON_DAYS)
    stock_days = [r[0] for r in db.execute("select day from days where idx is not null order by day desc limit ?", (STRONG_DAYS + 1,))]
    shut = shut_weeks(d for d, _ in rows)
    if lost_week([d for d, _ in rows[-SEASON_DAYS:]], shut) or lost_week(stock_days, shut):
        season = None       # 均線與前高都算不準
    # 休市證據:官方日曆,或證交所對那天回覆「沒有符合條件」(days 的 idx 為 NULL)
    off = official_closed() | {r[0] for r in db.execute("select day from days where idx is null")}
    holes = sorted({*weekday_holes([d for d, _ in rows[-SEASON_DAYS:]], off), *weekday_holes(stock_days, off)})
    return {"day": rows[-1][0], "index": close[-1], "ma": ma, "season": season, "holes": holes,
            "bull": ma is not None and above(close[-1], ma), "attack": season is not None and above(close[-1], season)}


def price_stats(db, last_day, min_value):
    """計算每檔的月線與前高。資料不足、當日未成交、流動性不足者排除。"""
    series = {}
    first = db.execute("select min(day) from (select day from days where idx is not null "
                       "order by day desc limit ?)", (HIGH_DAYS + 1,)).fetchone()[0]
    for r in db.execute("select code, name, day, close, value from quotes "
                        "where day>=? order by day", (first,)):
        series.setdefault(r[0], []).append(r)
    out = {}
    for code, rows in series.items():
        if len(rows) < HIGH_DAYS + 1 or rows[-1][2] != last_day:
            continue
        close = [r[3] for r in rows]
        traded = [None if r[4] is None else wan(r[4]) for r in rows[-21:]]      # Yahoo 補的日子沒有成交金額
        values = [v for v in traded[-20:] if v is not None]
        value = sum(values) / len(values) * 1e4 if values else 0
        if value < min_value:
            continue
        ma = sum(close[-MA_DAYS:]) / MA_DAYS
        prev_high = max(close[-HIGH_DAYS - 1:-1])
        # 台股單日漲跌幅上限 10%,超過代表除權息、減資或分割,均線會失真
        jump = any(abs(b / a - 1) > 0.105 for a, b in zip(close, close[1:]))
        ratio = None if None in traded or not sum(traded[:-1]) else traded[-1] / (sum(traded[:-1]) / 20)
        out[code] = {"code": code, "ratio": ratio, "name": rows[-1][1], "close": close[-1], "ma20": ma, "ma5": sum(close[-5:]) / 5,
                     "prev_high": prev_high, "value": value, "jump": jump,
                     "breakout": above(close[-1], ma) and above(close[-1], prev_high)}
    return out


def crocodile(db, code, weeks):
    """鱷魚口:散戶比例逐週下降,且大戶比例高於期初。資料不全或中間缺週回傳 None。"""
    rows = dict((r[0], r[1:]) for r in db.execute(
        "select day, retail, big from chips where code=?", (code,)))
    if any(w not in rows for w in weeks):
        return None
    if weeks_problem(weeks, None, lambda m: False) and weeks_problem(weeks, None, shut_weeks(d for d, _ in index_history(db))):
        return None     # 先不看休市日,有疑問才讀交易日曆
    retail = [rows[w][0] for w in weeks]
    big = [rows[w][1] for w in weeks]
    return {"retail": retail[-1], "big": big[-1],
            "retail_chg": retail[-1] - retail[0], "big_chg": big[-1] - big[0],
            "ok": all(b < a - 1e-9 for a, b in zip(retail, retail[1:])) and big[-1] > big[0] + 1e-9}


def tick(price):
    for limit, t in ((10, 0.01), (50, 0.05), (100, 0.1), (500, 0.5), (1000, 1)):
        if price < limit:
            return t
    return 5


def tick_down(price):
    """不高於 price 的最近可下單價格。"""
    t = tick(price)
    return round(math.floor(price / t + 1e-6) * t, 2)


def trade_prices(s):
    """買進區間為突破前高起、至前高 +5%;5 日線為獲利後減碼價;月線為出場價。"""
    low = round(s["prev_high"] + tick(s["prev_high"]), 2)
    high = max(low, tick_down(s["prev_high"] * (1 + CHASE)))
    return {"buy_low": low, "buy_high": high, "trim": tick_down(s["ma5"]),
            "stop": tick_down(s["ma20"]), "loss": tick_down(s["ma20"]) / high - 1,
            "action": "尚未突破" if s["close"] < low else
                      "區間內可買" if s["close"] <= high else "已超過,等拉回"}


def position(close, stop, capital, risk):
    """以月線為停損,回傳 (總股數上限, 第一筆 1/3)。"""
    if close <= stop:
        return 0, 0
    shares = int(min(capital * risk / (close - stop), capital * MAX_POSITION / close))
    return shares, shares // 3


def momentum(db, stats):
    """60 日漲幅排名 -> {代號: (漲幅, 排名比例, 是否均線多頭)}。資料不足 61 天回傳 None。"""
    days = [r[0] for r in db.execute("select day from days where idx is not null order by day desc limit ?",
                                     (STRONG_DAYS + 1,))][::-1]
    if len(days) <= STRONG_DAYS:
        return None
    series = {}
    for code, close in db.execute("select code, close from quotes where day>=? order by day", (days[0],)):
        series.setdefault(code, []).append(close)
    rank = []
    for code in stats:
        c = series.get(code, [])
        # 需要 61 天都有成交,而且沒有除權息、減資或分割造成的跳動
        if len(c) == len(days) and not any(abs(b / a - 1) > 0.105 for a, b in zip(c, c[1:])):
            avg = [sum(c[-n:]) / n for n in (5, 20, 60)]
            rank.append((c[-1] / c[0] - 1, code, above(avg[0], avg[1]) and above(avg[1], avg[2])))
    rank.sort(key=lambda x: (-x[0], x[1]))
    return {code: (gain, k / len(rank), trend) for k, (gain, code, trend) in enumerate(rank)}


def strong(db, stats, market, capital, risk):
    """爛盤強勢股(試驗):60 日漲幅前 5% 且今天突破,只用平常 1/4 的規模。資料不足回傳 None。

    大盤不足 60 天時不知道是不是爛盤,不給股數。
    """
    rank = momentum(db, stats)
    if rank is None:
        return None
    out = []
    for code, (gain, k, _) in rank.items():
        if k < STRONG_TOP and stats[code]["breakout"]:
            r = {**stats[code], **trade_prices(stats[code]), "gain": gain}
            unknown = market.get("season") is None
            r["shares"], r["first"] = (0, 0) if market["attack"] or unknown else position(
                r["buy_high"], r["stop"], capital * TRIAL, risk)
            if unknown:
                r["action"] = "防守,只觀察"
            elif market.get("holes"):
                r["shares"], r["first"], r["action"] = 0, 0, HOLD
            out.append(r)
    return out


def screen_by(db, stats, method, market, capital, risk):
    """不看籌碼的方法:breakout 純突破、volume 帶量突破、trend 均線多頭、strong 強勢動能。

    回傳 (候選, 觀察)。純突破與帶量突破沒有觀察名單。
    """
    rank = momentum(db, stats) or {}
    picks, watch = [], []
    for code, x in stats.items():
        gain, k, trend = rank.get(code, (None, 1, False))
        fit = {"breakout": True, "volume": x["ratio"] is not None and x["ratio"] >= VOLUME_X,
               "trend": trend, "strong": k < STRONG_TOP}[method]
        if not fit or not x["breakout"] and method in ("breakout", "volume"):
            continue
        r = {**x, **trade_prices(x), "gain": gain}
        size(r, market, capital, risk)
        (picks if x["breakout"] else watch).append(r)
    return picks, watch


HOLD = "行情有缺,暫停股數"


def size(r, market, capital, risk):
    """以買進上限估算,確保買在區間內任何價位都不超過風險額度;大盤在月線下時減半,季線下為 0。"""
    r["shares"], r["first"] = position(r["buy_high"], r["stop"], capital, risk if market["bull"] else risk / 2)
    if not market["attack"]:
        r["shares"] = r["first"] = 0
        if r["breakout"]:
            r["action"] = "防守,只觀察"
    elif market.get("holes"):
        r["shares"], r["first"], r["action"] = 0, 0, HOLD


def chips_problem(db, weeks, last_day):
    """weeks_problem 加上資料庫裡的交易日曆。少於 2 週無從比較,視為不足。"""
    return weeks_problem(weeks, last_day, shut_weeks(d for d, _ in index_history(db))) if len(weeks) > 1 else "short"


def screen(db, stats, weeks, market, capital, risk):
    """回傳 (候選, 觀察, 籌碼無法判斷的突破股)。籌碼缺週、過期或晚於股價時,沒有候選也沒有觀察。"""
    picks, watch, unknown = [], [], []
    bad = chips_problem(db, weeks, market["day"])
    for code, s in stats.items():
        c = None if bad else crocodile(db, code, weeks)
        if c is None:
            if s["breakout"]:
                unknown.append(code)
            continue
        if c["ok"]:
            r = {**s, **c, **trade_prices(s)}
            size(r, market, capital, risk)
            (picks if s["breakout"] else watch).append(r)
    for x in (picks, watch):
        x.sort(key=lambda r: -r["big_chg"])
    return picks, watch, unknown


# ---------- 輸出 ----------
COLUMNS = [("代號", "code", "{}"), ("名稱", "name", "{}"), ("收盤", "close", "{:.2f}"),
           ("狀態", "action", "{}"),
           ("上車起", "buy_low", "{:.2f}"), ("上車上限", "buy_high", "{:.2f}"),
           ("獲利後減碼(5日線)", "trim", "{:.2f}"), ("全部下車(月線)", "stop", "{:.2f}"),
           ("到下車價跌幅", "loss", "{:.1%}"),
           ("股數上限", "shares", "{}"), ("第一筆", "first", "{}"),
           ("散戶%", "retail", "{:.2f}"), ("散戶變化", "retail_chg", "{:+.2f}"),
           ("大戶%", "big", "{:.2f}"), ("大戶變化", "big_chg", "{:+.2f}"),
           ("日均成交(億)", "value", "{:.2f}"), ("備註", "jump", "{}")]


def cells(r, is_pick):
    out = []
    for _, key, fmt in COLUMNS:
        v = r[key]
        if key == "value":
            v /= 1e8
        elif key == "jump":
            v = "近期有除權息/減資,均線失真" if v else ""
        elif key in ("shares", "first") and not is_pick:
            v = ""
        out.append(fmt.format(v))
    return out


def market_text(m):
    if m["season"] is None:
        return "大盤資料不足 60 天或中間少一整週,無法判斷季線,先防守"
    if not m["attack"]:
        return "防守(大盤在季線下,空手等,不給買進股數)"
    return "進攻(大盤在季線與月線上)" if m["bull"] else "進攻但減半(大盤在季線上、月線下)"


def holes_text(m):
    return f"缺 {'、'.join(m['holes'])} 的行情,原因不明。均線與前高可能算錯,保留名單但暫停股數。" if m.get("holes") else ""


def write_reports(outdir, market, weeks, picks, watch, unknown, stats_n, problem=""):
    outdir.mkdir(exist_ok=True)
    base = outdir / f"picks-{market['day']}"
    heads = [c[0] for c in COLUMNS]
    with open(f"{base}.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["類別", *heads, "進場理由(自填)", "理由何時算消失(自填)"])
        for label, rows in (("候選" if market["attack"] else "防守中不買", picks), ("觀察", watch)):
            w.writerows([label, *cells(r, label != "觀察"), "", ""] for r in rows)

    def table(rows, is_pick):
        if not rows:
            return "<p>沒有符合的股票。</p>"
        body = "".join("<tr>" + "".join(f"<td>{html.escape(c)}</td>" for c in cells(r, is_pick))
                       + "</tr>" for r in rows)
        return ("<div class=s><table><tr>" + "".join(f"<th>{h}</th>" for h in heads)
                + f"</tr>{body}</table></div>")

    state = market_text(market)
    title = "候選:籌碼與突破都符合" if market["attack"] else "防守中,只觀察不買:籌碼與突破都符合"
    note = (f"<p>有 {len(unknown)} 檔突破但集保資料無法使用,未判斷:{'、'.join(unknown)}</p>"
            if unknown else "")
    Path(f"{base}.html").write_text(f"""<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>挑股結果 {market['day']}</title>
<style>body{{font:16px/1.6 system-ui,"Microsoft JhengHei",sans-serif;max-width:1500px;margin:2em auto;padding:0 1em}}
.s{{overflow-x:auto}}table{{border-collapse:collapse;font-size:14px;white-space:nowrap}}
th,td{{padding:6px 10px;border-bottom:1px solid #ccc;text-align:right}}
th:nth-child(-n+2),td:nth-child(-n+2){{text-align:left}}</style>
<h1>挑股結果 {market['day']}</h1>
<p>加權指數 {market['index']:,.2f},月線 {format(market['ma'] or 0, ",.2f")},季線 {format(market['season'] or 0, ",.2f")}:<b>{state}</b>。
流動性達標 {stats_n} 檔。籌碼期間 {weeks[0] if weeks else "無"} 至 {weeks[-1] if weeks else "無"}。</p>
{f"<p><b>{PROBLEMS[problem]}</b></p>" if problem else ""}{f"<p><b>{holes_text(market)}</b></p>" if market.get("holes") else ""}
<h2>{title}({len(picks)})</h2>{table(picks, True)}{note}
<h2>觀察:籌碼符合、尚未突破({len(watch)})</h2>
<p>只涵蓋已有 {len(weeks)} 週集保資料的股票;每週執行一次,累積 {len(weeks)} 週後涵蓋全市場。</p>
{table(watch, False)}
<h2>價格怎麼用</h2><ul>
<li>上車:股價在「上車起」到「上車上限」之間才買,超過上限不追。</li>
<li>減碼:已有獲利後,收盤跌破 5 日線先減碼。</li>
<li>下車:收盤跌破月線全部賣出。跌幅以買在上限計算,遇跳空可能賠更多。</li>
<li>均線每天會動,持有期間要每天更新減碼與下車價;不預設停利價。</li></ul>
<h2>買進前後</h2><ul><li>寫下進場理由,寫不出來就不買。</li>
<li>理由消失、3 天沒脫離成本、跌破月線,任一成立就出場。</li>
<li>有獲利、守穩 5 日線且再創高才加碼,不攤平。</li></ul>
<p>回測未能證明規則會賺錢(2026 年,詳見 README),僅供篩選,不構成投資建議。</p></html>""", encoding="utf-8")
    return base


def run(a, log=print):
    """更新資料並產生報告,回傳報告路徑(不含副檔名)。"""
    db, client = open_db(a.db), Client(a.delay)
    try:
        log("1/3 更新日收盤")
        today = datetime.now(timezone(timedelta(hours=8)))
        try:
            update_prices(db, client, today.date(), HIGH_DAYS + 1, log)
        except DataError as e:
            log(f"官方股價抓取失敗,改用 Yahoo:{e}")
            yahoo_fill(db, Client(min(a.delay, 1)), today, log)
        update_index(db, client, today, log)
        market = market_state(db)
        if market["holes"]:
            log("注意:" + holes_text(market))
        stats = price_stats(db, market["day"], a.min_value)
        breakout = sorted(c for c, s in stats.items() if s["breakout"])
        log(f"2/3 更新集保籌碼(突破 {len(breakout)} 檔)")
        weeks = update_chips(db, client, breakout, market["day"], log)
        log("3/3 篩選")
        need = (FAST_WEEKS if a.fast else CHIP_WEEKS) + 1
        weeks = weeks[-need:]
        problem = "short" if len(weeks) < need else chips_problem(db, weeks, market["day"])
        if problem:
            log(f"注意:{PROBLEMS[problem]}")
            weeks = [] if problem == "short" else weeks
        picks, watch, unknown = screen(db, stats, weeks, market, a.capital, a.risk)
        base = write_reports(a.out, market, weeks, picks, watch, unknown, len(stats), problem)
    finally:
        db.close()
    log(f"{market['day']} {market_text(market)}")
    for r in picks:
        log(f"  {r['code']} {r['name']} 收盤 {r['close']:.2f} {r['action']}|"
            f"上車 {r['buy_low']:.2f}~{r['buy_high']:.2f} 減碼 {r['trim']:.2f} 下車 {r['stop']:.2f} "
            f"大戶 {r['big_chg']:+.2f}% 第一筆 {r['first']} 股")
    log(f"完成:資料日 {market['day']},候選 {len(picks)} 檔,觀察 {len(watch)} 檔,"
        f"籌碼資料不全 {len(unknown)} 檔")
    return base


# ---------- 本機網頁 ----------
BAR = """<div style="position:sticky;top:0;background:#fff;padding:12px 0;border-bottom:1px solid #ccc">
<button id="go" style="font:inherit;padding:8px 20px;cursor:pointer">更新資料</button>
<span id="msg" role="status" style="margin-left:12px"></span></div>
<script>
const go = document.getElementById("go"), msg = document.getElementById("msg");
let waiting = false;
async function poll() {
  try {
    const s = await (await fetch("/status")).json();
    go.disabled = s.running;
    if (s.running) { waiting = true; msg.textContent = "更新中:" + s.message; }
    else if (waiting && !s.error) { location.reload(); return; }
    else { waiting = false; msg.textContent = s.message; }
    if (s.running) setTimeout(poll, 1000);
  } catch { go.disabled = false; msg.textContent = "連不到程式,請重新啟動後再試。"; }
}
go.onclick = async () => {
  go.disabled = true; msg.textContent = "更新中"; waiting = true;
  try { await fetch("/update", {method: "POST"}); } catch {}
  poll();
};
poll();
</script>"""


class App:
    def __init__(self, args, runner=run):
        self.args, self.runner = args, runner
        self.lock = threading.Lock()
        self.state = {"running": False, "error": False, "message": ""}

    def log(self, text):
        print(text, flush=True)
        self.state["message"] = text.strip()

    def start(self):
        with self.lock:
            if self.state["running"]:
                return
            self.state = {"running": True, "error": False, "message": "準備中"}
        threading.Thread(target=self.work, daemon=True).start()

    def work(self):
        try:
            self.runner(self.args, self.log)
            now = datetime.now(timezone(timedelta(hours=8)))
            self.log(f"{self.state['message']}(更新於 {now:%m/%d %H:%M})")
        except Exception as e:  # 任何錯誤都要顯示在網頁上,而不是讓按鈕一直停用
            self.state["error"] = True
            self.log(f"更新失敗:{e}")
        self.state["running"] = False

    def page(self):
        reports = sorted(self.args.out.glob("picks-*.html"))
        if reports:
            text = reports[-1].read_text(encoding="utf-8")
        else:
            text = ('<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><title>挑股</title>'
                    '<style>body{font:16px/1.6 system-ui,sans-serif;max-width:1500px;margin:2em auto;'
                    'padding:0 1em}</style><h1>還沒有報告</h1><p>按「更新資料」產生第一份,'
                    '首次約需 10 至 20 分鐘。</p></html>')
        return text.replace("<h1>", BAR + "<h1>", 1)


def make_server(app, port):
    hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}

    class Handler(BaseHTTPRequestHandler):
        def reply(self, code, body, kind):
            data = body.encode()
            self.send_response(code)
            self.send_header("Content-Type", kind + "; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def allowed(self):
            # 擋掉其他網站對本機服務發出的請求
            origin = self.headers.get("Origin")
            if self.headers.get("Host") in hosts and (
                    origin is None or origin.removeprefix("http://") in hosts):
                return True
            self.reply(403, "forbidden", "text/plain")
            return False

        def do_GET(self):
            if not self.allowed():
                return
            if self.path == "/":
                self.reply(200, app.page(), "text/html")
            elif self.path == "/status":
                self.reply(200, json.dumps(app.state), "application/json")
            else:
                self.reply(404, "not found", "text/plain")

        def do_POST(self):
            if not self.allowed():
                return
            if self.path == "/update":
                app.start()
                self.reply(202, "{}", "application/json")
            else:
                self.reply(404, "not found", "text/plain")

        def log_message(self, *args):
            pass

    class Server(ThreadingHTTPServer):
        # Windows 上開啟此選項會讓兩個程式同時占用同一埠號
        allow_reuse_address = sys.platform != "win32"

    return Server(("127.0.0.1", port), Handler)


def serve(args):
    url = f"http://127.0.0.1:{args.port}/"
    try:
        server = make_server(App(args), args.port)
    except OSError:
        sys.exit(f"埠號 {args.port} 已被使用。若程式已開啟,請直接瀏覽 {url},或改用 --port。")
    print(f"網頁已開啟:{url}\n關閉這個視窗即可結束程式。")
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


def number(low, high=math.inf, kind=float):
    """命令列數值檢查:須大於等於 low、小於等於 high,且不可為 nan 或無限大。"""
    def check(text):
        v = kind(text)
        if not (low <= v <= high and math.isfinite(v)):
            raise argparse.ArgumentTypeError(f"{text} 超出範圍")
        return v
    return check


def main():
    p = argparse.ArgumentParser(description="台股挑股:鱷魚口籌碼 + 20 日新高")
    p.add_argument("--serve", action="store_true", help="開啟有更新按鈕的本機網頁")
    p.add_argument("--port", type=number(1, 65535, int), default=8765, help="網頁埠號(預設 8765)")
    p.add_argument("--capital", type=number(1), default=1_000_000, help="總資金(預設 100 萬)")
    p.add_argument("--risk", type=number(0.0001, 1), default=0.01, help="單筆最大虧損比例(預設 0.01)")
    p.add_argument("--fast", action="store_true", help="快速版鱷魚口:只看連續 2 週(預設 3 週)")
    p.add_argument("--min-value", type=number(0), default=5e7, help="20 日均成交金額下限(預設 5000 萬)")
    p.add_argument("--delay", type=number(0), default=3, help="每次連線間隔秒數(預設 3,太短會被封鎖)")
    p.add_argument("--db", type=Path, default=HERE / "cache.sqlite")
    p.add_argument("--out", type=Path, default=HERE / "output")
    a = p.parse_args()
    if a.serve:
        return serve(a)
    try:
        base = run(a)
    except DataError as e:
        sys.exit(f"錯誤:{e}")
    print(f"報告:{base}.html\n      {base}.csv")


if __name__ == "__main__":
    main()
