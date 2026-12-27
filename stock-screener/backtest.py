#!/usr/bin/env python3
"""上市櫃股票回測。規則與 screener.py 相同,資料另存 backtest.sqlite。

  python backtest.py yahoo --market T   下載 1 年股價(Yahoo,約 30 分鐘;需先跑過 screener.py)
  python backtest.py chips --market T --minutes 60
                                       隨機抽股票補集保歷史,可重複執行接續(O 為上櫃)
  python backtest.py report            計算結果
"""
import argparse
import json
import random
import re
import sqlite3
import statistics as st
import time
import urllib.parse
from datetime import datetime, timezone
from bisect import bisect_left
from datetime import date, timedelta

import screener as s
import tdcc

FEE, TAX = 0.001425, 0.003      # 單邊手續費(不打折)、賣出證交稅
TPEX = "https://www.tpex.org.tw/www/zh-tw/"
SEED = 20261225


def open_db(name="backtest.sqlite"):
    db = sqlite3.connect(s.HERE / name, timeout=60)
    db.executescript("""
      create table if not exists px(day text, code text, o real, h real, l real, c real, v real,
                                    primary key(day, code));
      create table if not exists ex(day text, code text, f real, primary key(day, code));
      create table if not exists idx(day text primary key, c real);
      create table if not exists weeks(day text primary key);
      create table if not exists chips(day text, code text, retail real, big real, primary key(day, code));
      create table if not exists listed(code text primary key);     -- 已下載的上市股票
      create table if not exists otc(code text primary key);        -- 已下載的上櫃股票
      create table if not exists twii(day text primary key, c real);
      create table if not exists sample2(market text, ord int, code text, primary key(market, ord));
    """)
    return db


def roc(t):
    y, m, d = re.split(r"\D+", t.strip())[:3]
    return f"{int(y) + (1911 if int(y) < 1911 else 0)}-{int(m):02}-{int(d):02}"


def otc_index(db, c, start, end):
    m = start.replace(day=1)
    while m <= end:     # 逐月
        q = urllib.parse.urlencode({"date": f"{m:%Y/%m/%d}", "response": "json"})
        for t in c.json(TPEX + "indexInfo/inx?" + q).get("tables", []):
            f = [re.sub(r"<[^>]*>|\s", "", x) for x in t.get("fields") or []]
            k = next((i for i, x in enumerate(f) if x.startswith("收市") or x.startswith("收盤")), None)
            if k is not None:
                db.executemany("insert or replace into idx values(?,?)",
                               [(roc(str(r[0])), s.num(r[k])) for r in t["data"]])
        m = (m + timedelta(days=32)).replace(day=1)
    db.commit()


def yahoo(db, market, start, end, delay, sample=None, second=False):
    """sample:只下載隨機抽出的這麼多檔(上市加上櫃合計),給長期檢驗用。"""
    c = s.Client(delay)
    cache = sqlite3.connect(s.HERE / "cache.sqlite")
    last = cache.execute("select max(day) from days where idx is not null").fetchone()[0]
    otc = {q[0] for q in s.fetch_tpex(c, date.fromisoformat(last))}
    codes = [r[0] for r in cache.execute("select distinct code from quotes order by code")]
    if sample:
        first = set(random.Random(SEED).sample(codes, sample))
        codes = sorted(random.Random(SEED + 1).sample([x for x in codes if x not in first], sample) if second else first)
    codes = [x for x in codes if (x in otc) == (market == "O")]
    have = {r[0] for r in db.execute("select code from listed union select code from otc")}
    if market == "O" and not sample and not db.execute("select 1 from idx").fetchone():
        otc_index(db, c, start, end)
    if not db.execute("select 1 from twii").fetchone():
        codes.insert(0, "^TWII")
    p1, p2 = (int(datetime(d.year, d.month, d.day, tzinfo=timezone.utc).timestamp()) for d in (start, end + timedelta(days=1)))
    fail = 0
    for k, code in enumerate(codes):
        if code in have:
            continue
        sym = "%5ETWII" if code == "^TWII" else code + (".TW" if market == "T" else ".TWO")
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?period1={p1}&period2={p2}&interval=1d"
        try:
            res = json.loads(c.get(url))["chart"]["result"][0]
            fail = 0
        except (s.DataError, ValueError, KeyError, TypeError, IndexError) as e:
            print("略過", code, str(e)[-80:].strip(), flush=True)
            fail += 1
            if fail >= 5:
                raise SystemExit("連續失敗,停止")
            continue
        qd, adj = res["indicators"]["quote"][0], res["indicators"]["adjclose"][0]["adjclose"]
        rows, last = [], None
        for i, t in enumerate(res.get("timestamp") or []):
            day = datetime.fromtimestamp(t + 28800, timezone.utc).date().isoformat()
            o, h, l, cl, v = (qd[x][i] for x in ("open", "high", "low", "close", "volume"))
            if None in (o, h, l, cl, adj[i]) or not v and code != "^TWII":
                continue
            ratio = adj[i] / cl
            if last and abs(last / ratio - 1) > 0.0005 and code != "^TWII":
                db.execute("insert or replace into ex values(?,?,?)", (day, code, last / ratio))
            last = ratio
            rows.append((day, code, o, h, l, cl, cl * (v or 0)))
        if code == "^TWII":
            db.executemany("insert or replace into twii values(?,?)", [(r[0], r[5]) for r in rows])
        else:
            db.executemany("insert or replace into px values(?,?,?,?,?,?,?)", rows)
            db.execute(f"insert into {'listed' if market == 'T' else 'otc'} values(?)", (code,))
        db.commit()
        if k % 50 == 0:
            print(k, len(codes), code, len(rows), flush=True)


class Stock:
    """單一股票的還原股價。價格以最新一天為基準往回還原。"""

    def __init__(self, rows, ex, pos, n):
        self.i = {}
        f, last = 1.0, None
        self.o, self.h, self.l, self.c = ([None] * n for _ in range(4))
        self.v = [0.0] * n
        for day, o, h, l, c, v in reversed(rows):
            i = pos[day]
            if last:
                for d, k in ex:
                    if day < d <= last:
                        f *= k
            self.o[i], self.h[i], self.l[i], self.c[i], self.v[i] = o * f, h * f, l * f, c * f, v or 0
            last = day
        prev, self.bad = None, set()        # 還原後仍跳動過大:減資、分割或剛上櫃無漲跌幅
        for i in range(n):
            if self.c[i] is None:
                continue
            if prev and abs(self.c[i] / prev - 1) > 0.105:
                self.bad.add(i)
            prev = self.c[i]


def load(db):
    days = [r[0] for r in db.execute("select day from twii order by day")]
    pos = {d: i for i, d in enumerate(days)}
    ex, rows = {}, {}
    for d, c, f in db.execute("select * from ex"):
        ex.setdefault(c, []).append((d, f))
    for d, c, *r in db.execute("select day, code, o, h, l, c, v from px order by day"):
        if d not in pos:
            continue
        rows.setdefault(c, []).append((d, *r))
    return days, {c: Stock(r, ex.get(c, []), pos, len(days)) for c, r in rows.items()}


def signal(x, i):
    """第 i 天收盤是否符合流動性、月線與突破條件。"""
    if i < 20:
        return None
    c = x.c[i - 20:i + 1]
    if any(p is None for p in c) or sum(x.v[i - 19:i + 1]) / 20 < 5e7:
        return None
    if any(j in x.bad for j in range(i - 19, i + 1)):
        return None
    prev = max(c[:-1])
    if c[-1] > sum(c[1:]) / 20 and c[-1] > prev:
        return prev
    return None


def trade(x, i, prev, fills=None):
    """第 i 天出訊號,隔天在上車區間內買進。回傳 (進場日, 出場日, 淨報酬, 原因) 或 None。

    fills 給一個 list 時,會加入每筆成交 (日, 賣出比例或買進的 -1, 價格),供 account() 算每日淨值。"""
    fills = [] if fills is None else fills
    n, e = len(x.c), i + 1
    if e >= n or x.o[e] is None or e in x.bad:
        return None
    # 還原價不在跳動單位上,區間直接用比例
    low, high = prev, prev * (1 + s.CHASE)
    if low <= x.o[e] <= high:
        buy = x.o[e]
    elif x.o[e] > high and x.l[e] <= high:
        buy = high
    elif x.o[e] < low and x.h[e] >= low:
        buy = low
    else:
        return None
    cost, got, left, order, held, last = buy * (1 + FEE), 0.0, 1.0, None, 0, e
    fills.append((e, -1, buy))
    net = lambda p: p * (1 - FEE - TAX)
    for j in range(e, n):
        if x.c[j] is None:
            continue
        if order and j > e:         # 前一天收盤決定,今天開盤賣
            if order == "減碼":
                got, left, order = got + 0.5 * net(x.o[j]), 0.5, None
                fills.append((j, .5, x.o[j]))
            else:
                fills.append((j, left, x.o[j]))
                return e, j, (got + left * net(x.o[j])) / cost - 1, order
        held, last = held + 1, j
        w = [p for p in x.c[max(0, j - 30):j + 1] if p is not None]
        if x.c[j] < sum(w[-20:]) / len(w[-20:]):
            order = "跌破月線"
        elif held == 3 and x.c[j] <= buy:
            order = "3天沒脫離成本"
        elif left == 1 and x.c[j] > buy and x.c[j] < sum(w[-5:]) / len(w[-5:]):
            order = "減碼"
    fills.append((last, left, x.c[last]))
    return e, last, (got + left * net(x.c[last])) / cost - 1, "期末未出場"


def account(ts, X, n, start, seed, slots=5, slip=0.0):
    """一個帳戶最多 slots 檔、每檔等分,同天訊號太多就隨機挑,資金不足就買不到。回傳每日淨值。

    ts 每筆是 (訊號日, 進場日, 出場日, 淨報酬, 原因, 代號, fills)。用實際成交價記帳:減碼的現金當天入帳,
    剩餘持股每天以收盤價計價,手續費、證交稅與單邊滑價在成交時扣。停牌日沿用前一天的價格。"""
    rnd, by = random.Random(seed), {}
    for t in ts:
        if t[2] > t[1]:
            by.setdefault(t[1], []).append(t)
    cash, held, curve = 1.0, [], []        # held:[股數, 剩餘比例, 市值, 還沒執行的賣出, 代號]
    for i in range(start, n):
        for h in held:
            while h[3] and h[3][0][0] <= i:
                _, part, price = h[3].pop(0)
                cash += h[0] * part * price * (1 - FEE - TAX - slip)
                h[1] -= part
                h[2] = h[0] * h[1] * price
        held = [h for h in held if h[3]]
        worth, new = cash + sum(h[2] for h in held), by.get(i, [])
        rnd.shuffle(new)
        for t in new[:max(0, slots - len(held))]:
            put = min(cash, worth / slots)
            if put > 0:
                cash -= put
                price = t[6][0][2]
                held.append([put / (price * (1 + FEE + slip)), 1.0, put, list(t[6][1:]), t[5]])
        for h in held:
            c = X[h[4]].c[i]
            if c:
                h[2] = h[0] * h[1] * c
        curve.append(cash + sum(h[2] for h in held))
    return curve


def known(weeks, day):
    """訊號日 day 收盤時確定已公布的週報份數。

    集保每週只公布一次,資料日是該週最後一個交易日,之後才公布;所以只算前幾週的,同一週的一律不用。"""
    this = s.monday(day)
    return bisect_left(weeks, f"{this:%Y%m%d}")


def chip_ok(get, weeks, day, shut=lambda m: False):
    """只用訊號日之前的集保週資料,由新到舊檢查以減少查詢。資料不足、缺週或過期回傳 None。

    shut 由 s.shut_weeks(交易日) 產生,依官方日曆分辨整週休市與缺資料。
    """
    k = known(weeks, day)
    if k < 4:
        return None
    w = weeks[k - 4:k]
    if tdcc.weeks_problem(w, day, shut):
        return None
    a = get(w[3])
    for older in (w[2], w[1], w[0]):
        b = get(older)
        if a is None or b is None:
            return None
        if not a[0] < b[0] - 1e-9:
            return False
        a = b
    return get(w[3])[1] > a[1] + 1e-9


def walk(x, n, start, check=lambda i: True, base=signal, code=None):
    """同一檔股票出場後才接受下一個訊號。base(x, i) 回傳基準價或 None。給 code 時,每筆最後附上代號與成交明細。"""
    out, i = [], start
    while i < n:
        prev, fills = base(x, i), []
        t = trade(x, i, prev, fills) if prev and check(i) else None
        if t:
            if not any(j in x.bad for j in range(t[0], t[1] + 1)):  # 持有期間有分割或減資,報酬算不準,不計
                out.append((i, *t) if code is None else (i, *t, code, fills))
            i = t[1]
        else:
            i += 1
    return out


def first_day(days, weeks):
    return next(i for i, d in enumerate(days) if known(weeks, d) >= 4 and i >= 20)


def chips(db, market, minutes, delay):
    client = s.Client(delay)
    q = tdcc.TdccQuery(client)
    db.executemany("insert or ignore into weeks values(?)", [(d,) for d in q.dates])
    db.commit()
    weeks = [r[0] for r in db.execute("select day from weeks order by day")]
    days, X = load(db)
    listed = {r[0] for r in db.execute("select code from listed")}
    X = {c: x for c, x in X.items() if (c in listed) == (market == "T")}
    shut = s.shut_weeks(days)
    start = first_day(days, weeks)
    order = sorted(c for c, x in X.items() if any(signal(x, i) for i in range(start, len(days))))
    random.Random(SEED).shuffle(order)
    until, done = time.time() + minutes * 60, db.execute("select count(*) from sample2 where market=?", (market,)).fetchone()[0]
    print("曾出訊號", len(order), "檔,已完成", done, flush=True)
    for k in range(done, len(order)):
        if time.time() > until:
            break
        code = order[k]
        cache = {r[0]: r[1:] for r in db.execute("select day, retail, big from chips where code=?", (code,))}

        def get(w):
            if w not in cache:
                cache[w] = v = q.fetch(code, w) or (None, None)
                db.execute("insert or replace into chips values(?,?,?,?)", (w, code, *v))
                db.commit()     # 不在等待網路時占住資料庫
            return cache[w] if cache[w][0] is not None else None

        # 查每個訊號日,讓「籌碼符合」與「不符合」都能比較
        for i in range(start, len(days)):
            if signal(X[code], i):
                chip_ok(get, weeks, days[i], shut)
        db.execute("insert into sample2 values(?,?,?)", (market, k, code))
        db.commit()
        print(k + 1, code, len(cache), flush=True)


def summary(name, trades, bench):
    if not trades:
        return print(f"{name}: 沒有交易")
    r = [t[3] for t in trades]
    x = [t[3] - bench(t) for t in trades]
    win, lose = [v for v in r if v > 0], [v for v in r if v <= 0]
    pf = sum(win) / -sum(lose) if lose and sum(lose) else float("inf")
    # 同一天的交易會同漲同跌,信賴區間以進場週為單位重抽
    groups = {}
    for t, v, e in zip(trades, r, x):
        groups.setdefault(t[1] // 5, []).append((v, e))
    g, rnd, boot = list(groups.values()), random.Random(1), []
    for _ in range(2000):
        z = [p for _ in g for p in rnd.choice(g)]
        boot.append((sum(p[0] for p in z) / len(z), sum(p[1] for p in z) / len(z)))
    ci = lambda k: "{:+.2%}~{:+.2%}".format(*(sorted(b[k] for b in boot)[i] for i in (50, 1949)))
    print(f"{name}: {len(r)} 筆 勝率 {len(win) / len(r):.1%} 平均 {st.mean(r):+.2%} [{ci(0)}] 中位 {st.median(r):+.2%} "
          f"均賺 {st.mean(win) if win else 0:+.1%} 均賠 {st.mean(lose) if lose else 0:+.1%} 獲利因子 {pf:.2f} "
          f"最差 {min(r):+.1%} 持有 {st.mean(t[2] - t[1] for t in trades):.1f} 天 | "
          f"超額 {st.mean(x):+.2%} [{ci(1)}]")


def difference(name, a, b):
    """兩組平均報酬的差,以進場週為單位重抽,兩組共用同一批週。"""
    if not a or not b:
        return print(f"{name}: 樣本不足")
    groups = {}
    for k, rows in enumerate((a, b)):
        for t in rows:
            groups.setdefault(t[1] // 5, ([], []))[k].append(t[3])
    g, rnd, boot = list(groups.values()), random.Random(1), []
    while len(boot) < 2000:
        z = [rnd.choice(g) for _ in g]
        x, y = [v for q in z for v in q[0]], [v for q in z for v in q[1]]
        if x and y:
            boot.append(st.fmean(x) - st.fmean(y))
    boot.sort()
    print(f"{name}: {st.fmean(t[3] for t in a) - st.fmean(t[3] for t in b):+.2%} [{boot[50]:+.2%}~{boot[1949]:+.2%}]")


def report(db):
    days, X = load(db)
    weeks = [r[0] for r in db.execute("select day from weeks order by day")]
    listed = {r[0] for r in db.execute("select code from listed")}
    start, n, shut = first_day(days, weeks), len(days), s.shut_weeks(days)
    ix = {"T": dict(db.execute("select * from twii")), "O": dict(db.execute("select * from idx"))}
    ix = {m: [v.get(d) for d in days] for m, v in ix.items()}
    mk = lambda c: "T" if c in listed else "O"
    bench = lambda t: t[6][t[2] - 1] / t[6][t[0]] - 1   # 訊號日收盤至出場前一日收盤
    print(f"訊號期間 {days[start]} 至 {days[-1]},{n - start} 個交易日;"
          + ",".join(f"{'加權' if m == 'T' else '櫃買'}指數 {v[-1] / v[start] - 1:+.1%}" for m, v in ix.items()) + "(不含息)")
    go = lambda c, f=lambda i: True: [(*t, c, ix[mk(c)]) for t in walk(X[c], n, start, f)]
    allp = {c: go(c) for c in X}
    summary("A 全市場,只看突破", [t for v in allp.values() for t in v], bench)
    for m, name in (("T", "上市"), ("O", "上櫃")):
        summary(f"A-{name}", [t for c, v in allp.items() if mk(c) == m for t in v], bench)
    C = {}
    for w, c, r, b in db.execute("select * from chips"):
        C.setdefault(c, {})[w] = (r, b) if r is not None else None
    sample = [r[0] for r in db.execute("select code from sample2 order by market, ord")]
    ok, no, base = [], [], []
    for c in sample:
        get = C.get(c, {}).get
        base += allp[c]
        ok += go(c, lambda i: chip_ok(get, weeks, days[i], shut) is True)
        no += go(c, lambda i: chip_ok(get, weeks, days[i], shut) is False)
    print(f"隨機抽樣 {len(sample)} 檔(上市 {sum(c in listed for c in sample)})")
    summary("B 抽樣股,只看突破", base, bench)
    summary("C 抽樣股,突破+鱷魚口(本程式)", ok, bench)
    summary("D 抽樣股,突破但鱷魚口不符", no, bench)
    ma = lambda t: sum(t[6][t[0] - 19:t[0] + 1]) / 20
    mid, top = (start + n) // 2, sorted(ok, key=lambda t: -t[3])
    for name, rows in (("上市", [t for t in ok if t[5] in listed]), ("上櫃", [t for t in ok if t[5] not in listed]),
                       ("大盤在月線上", [t for t in ok if t[6][t[0]] > ma(t)]),
                       ("大盤在月線下", [t for t in ok if t[6][t[0]] <= ma(t)]),
                       ("前半年", [t for t in ok if t[0] < mid]), ("後半年", [t for t in ok if t[0] >= mid]),
                       ("拿掉最賺的 5 筆", top[5:])):
        summary("  C " + name, rows, bench)
    # 季線開關與主程式相同:一律看加權指數,資料滿 60 天才有判定
    tw = ix["T"]
    up = lambda t: tw[t[0]] > sum(tw[t[0] - 59:t[0] + 1]) / 60
    late = [t for t in ok if t[0] >= 59]
    summary("  C 有季線可比的期間", late, bench)
    summary("  C 大盤在季線上(開關開啟)", [t for t in late if up(t)], bench)
    summary("  C 大盤在季線下(開關擋掉)", [t for t in late if not up(t)], bench)
    difference("  C 減 D(鱷魚口的貢獻)", ok, no)
    difference("  C 季線上減季線下", [t for t in late if up(t)], [t for t in late if not up(t)])
    why = {}
    for t in ok:
        why.setdefault(t[4], []).append(t[3])
    for k, v in sorted(why.items()):
        print(f"  C 出場:{k} {len(v)} 筆,平均 {st.mean(v):+.2%}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("step", choices=["yahoo", "chips", "report"])
    p.add_argument("--market", choices=["T", "O"], default="T", help="T 上市,O 上櫃")
    p.add_argument("--minutes", type=float, default=60)
    p.add_argument("--delay", type=float, default=2)
    p.add_argument("--start", type=date.fromisoformat, default=date(2025, 12, 1))
    p.add_argument("--end", type=date.fromisoformat, default=date(2026, 12, 24))
    a = p.parse_args()
    db = open_db()
    if a.step == "yahoo":
        yahoo(db, a.market, a.start, a.end, a.delay)
    elif a.step == "chips":
        chips(db, a.market, a.minutes, a.delay)
    else:
        report(db)


if __name__ == "__main__":
    main()
