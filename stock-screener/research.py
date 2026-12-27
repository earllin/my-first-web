#!/usr/bin/env python3
"""第二階段研究:弱勢盤強勢股、族群領先股、拉回轉強、短週期鱷魚口。只供研究,不影響選股頁。

  python research.py price            價格類規則(需 long.sqlite 與 long2.sqlite,由 experiments.py long-data 產生)
  python research.py chips            籌碼類規則(另需 long.sqlite 內的集保歷史)
  python research.py sectors          下載證交所、櫃買中心的公開產業別,存成 sectors.json
  python research.py pyramid-data 40  從神秘金字塔慢速補 2023-09 起的大戶歷史(最多 40 分鐘,只存本機)
  python research.py pyramid          用上面的歷史做較長期的代用檢驗
  python research.py hedge            弱勢盤交易加 00632R 半額、等額避險(會向 Yahoo 下載 00632R)

條件與參數在看到結果前就寫死並提交,只跑一次,不調整。通過門檻(PASS)也先定好:
計入手續費、證交稅與滑價後,平均報酬 95% 信賴區間整段大於 0、前後兩半都賺、兩批股票都賺、拿掉最賺的 5 筆仍賺。
樣本是目前仍上市櫃的股票,已下市的不在內,所以結果偏樂觀。
"""
import json
import random
import re
import sqlite3
import statistics as st
import sys
import time
from bisect import bisect_left

import backtest as b
import experiments as e
import screener as s

SLIP = e.SLIP                   # 單邊滑價 0.2%
SECTORS = s.HERE / "sectors.json"
MIN_TRADES = 100                # 少於這個筆數一律列為無法驗證


# ---------- 每日排名(只用當天收盤以前的資料) ----------
class Market:
    def __init__(self, days, X, tw, sectors=None):
        self.days, self.X, self.tw, self.n = days, X, tw, len(days)
        self.start = min(252, self.n)
        self.sectors = sectors or {}
        ma = [None] * self.n
        for i in range(59, self.n):
            ma[i] = sum(tw[i - 59:i + 1]) / 60
        self.ma = ma
        self.r60, self.r20, self.top60, self.hot, self.lead = ([{} for _ in range(self.n)] for _ in range(5))
        for c, x in X.items():
            good = 0            # 連續幾天有收盤且沒有異常跳動
            run = 0.0
            for i in range(self.n):
                good = good + 1 if x.c[i] and i not in x.bad else 0
                run += x.v[i] - (x.v[i - 20] if i >= 20 else 0)
                if good > 60 and run / 20 >= 5e7:
                    self.r60[i][c] = x.c[i] / x.c[i - 60] - 1
                    self.r20[i][c] = x.c[i] / x.c[i - 20] - 1
        for i in range(self.n):
            self.top60[i] = self.rank(self.r60[i])
            group = {}
            for c, v in self.r20[i].items():
                if c in self.sectors:
                    group.setdefault(self.sectors[c], {})[c] = v
            group = {g: v for g, v in group.items() if len(v) >= 5}         # 太少檔的族群不排
            order = self.rank({g: st.median(v.values()) for g, v in group.items()})
            for g, v in group.items():
                if order[g] < .2:
                    self.hot[i].update(dict.fromkeys(v, True))
                    self.lead[i].update({c: True for c, k in self.rank(v).items() if k < .2})

    @staticmethod
    def rank(v):
        """0 為最強。"""
        order = sorted(v, key=lambda c: (-v[c], c))
        return {c: k / len(order) for k, c in enumerate(order)}

    def up(self, i):
        return self.ma[i] is not None and self.tw[i] > self.ma[i]

    def regime(self, i):
        if i < 79:
            return None
        rise = self.ma[i] > self.ma[i - 20]
        return "多頭" if self.up(i) and rise else "空頭" if not self.up(i) and not rise else "盤整"

    def excess(self, c, i, k):
        r = (self.r60 if k == 60 else self.r20)[i].get(c)
        return None if r is None else r - (self.tw[i] / self.tw[i - k] - 1)


# ---------- 規則(參數寫死) ----------
def strong(m, c, i):
    """相對強勢:近 20 日與 60 日都贏大盤,且 60 日漲幅排名前 20%。"""
    a, z = m.excess(c, i, 20), m.excess(c, i, 60)
    return a is not None and a > 0 and z > 0 and m.top60[i][c] < .2


RULES = {
    "純突破(對照)": lambda m, c, i: True,
    "爛盤強勢股:60 日前 5%(現有)": lambda m, c, i: m.top60[i].get(c, 1) < .05,
    "相對強勢": strong,
    "抗跌:大盤 20 日跌逾 3%,個股沒跌": lambda m, c, i: m.tw[i] / m.tw[i - 20] - 1 < -.03 and m.r20[i].get(c, -1) >= 0,
    "族群領先股": lambda m, c, i: c in m.lead[i],
    "相對強勢+強勢族群": lambda m, c, i: strong(m, c, i) and c in m.hot[i],
}
NEED_SECTOR = {"族群領先股", "相對強勢+強勢族群"}


def pullback(m, c, i):
    """強勢股拉回量縮後轉強:60 日漲幅前 20%、收盤在季線上;從 20 日最高收盤拉回 3% 至 12%;
    前 5 日均額低於 20 日均額的 80%;今天收盤高於昨天最高價,且成交金額大於昨天。"""
    x = m.X[c]
    if m.top60[i].get(c, 1) >= .2 or x.c[i] <= sum(x.c[i - 59:i + 1]) / 60:
        return False
    drop = x.c[i - 1] / max(x.c[i - 20:i]) - 1
    return (-.12 <= drop <= -.03 and sum(x.v[i - 5:i]) / 5 < .8 * sum(x.v[i - 20:i]) / 20
            and x.c[i] > x.h[i - 1] and x.v[i] > x.v[i - 1])


def walk_free(x, n, start, check):
    """不要求 20 日突破的進場:以訊號日收盤為基準,其餘進出場與正式規則相同。"""
    out, i = [], start
    while i < n:
        t = b.trade(x, i, x.c[i]) if check(i) else None
        if t:
            if not any(j in x.bad for j in range(t[0], t[1] + 1)):
                out.append((i, *t))
            i = t[1]
        else:
            i += 1
    return out


def trades(m, rule, codes=None, start=None):
    return [(*q, c) for c in (codes or m.X) for q in b.walk(m.X[c], m.n, start or m.start, lambda i: rule(m, c, i))]


# ---------- 統計 ----------
def account(ts, m, start, seed, slots=5, cost=2 * SLIP, mark=True):
    """一個帳戶最多 5 檔、每檔兩成,同天訊號太多就隨機挑。資金不足就買不到。回傳每日淨值。
    mark=False:持有期間以成本計(避險組合沒有逐日市價),回撤只反映已實現損益。"""
    rnd, by = random.Random(seed), {}
    for t in ts:
        by.setdefault(t[1], []).append(t)
    cash, held, curve = 1.0, [], []
    for i in range(start, m.n):
        for h in [h for h in held if h[0][2] <= i]:
            cash += h[1] * (1 + h[0][3] - cost)
            held.remove(h)
        worth, new = cash + sum(h[2] for h in held), by.get(i, [])
        rnd.shuffle(new)
        for t in new[:max(0, slots - len(held))]:
            put = min(cash, worth / slots)
            if put > 0:
                cash -= put
                held.append([t, put, put])
        for h in held:
            x = m.X[h[0][5]]
            if mark and x.c[i]:
                h[2] = h[1] * x.c[i] / x.o[h[0][1]]
        curve.append(cash + sum(h[2] for h in held))
    return curve


def measure(ts, m, start, batch=lambda c: 0, cost=2 * SLIP, mark=True):
    """每筆已扣手續費與稅,這裡再扣滑價。信賴區間以進場月份為單位重抽。"""
    ts = sorted(ts, key=lambda t: (t[1], t[5]))
    r = [t[3] - cost for t in ts]
    if len(r) < 2:
        return None
    win, lose = [v for v in r if v > 0], [v for v in r if v <= 0]
    streak = worst = 0
    for v in r:
        streak = streak + 1 if v <= 0 else 0
        worst = max(worst, streak)
    group, mid = {}, (start + m.n) // 2
    for t, v in zip(ts, r):
        group.setdefault(m.days[t[1]][:7], []).append(v)
    g, rnd = list(group.values()), random.Random(1)
    boot = sorted(st.fmean([v for _ in g for v in rnd.choice(g)]) for _ in range(2000))
    mean = lambda v: st.fmean(v) if v else None
    out = {"n": len(r), "win": len(win) / len(r), "mean": st.fmean(r), "ci": (boot[50], boot[1949]),
           "payoff": st.fmean(win) / -st.fmean(lose) if win and lose and st.fmean(lose) else None,
           "streak": worst, "excess": st.fmean(v - (m.tw[t[2] - 1] / m.tw[t[0]] - 1) for t, v in zip(ts, r)),
           "ex5": mean(sorted(r)[:-5]), "half": [mean([v for t, v in zip(ts, r) if (t[0] >= mid) == k]) for k in (False, True)],
           "batch": [mean([v for t, v in zip(ts, r) if batch(t[5]) == k]) for k in (0, 1)]}
    sims = [e.stats(account(ts, m, start, k, cost=cost, mark=mark), (m.n - start) / 245) for k in range(10)]
    out["year"], out["dd"] = st.median(v[0] for v in sims), st.median(v[1] for v in sims)
    return out


def verdict(q, two=True):
    if not q or q["n"] < MIN_TRADES:
        return "無法驗證(樣本不足)"
    ok = q["ci"][0] > 0 and q["ex5"] > 0 and all(v is not None and v > 0 for v in q["half"] + (q["batch"] if two else []))
    return "通過" if ok else "未通過"


def show(name, q, two=True):
    p = lambda v: "無" if v is None else f"{v:+.2%}"
    if not q:
        return print(f"{name}: 沒有足夠交易")
    print(f"{name}: {q['n']} 筆 勝率 {q['win']:.0%} 平均 {p(q['mean'])} [{p(q['ci'][0])}~{p(q['ci'][1])}] 盈虧比 {q['payoff'] or 0:.2f} "
          f"超額 {p(q['excess'])} 去5 {p(q['ex5'])} 前後半 {p(q['half'][0])}/{p(q['half'][1])}"
          + (f" 兩批 {p(q['batch'][0])}/{p(q['batch'][1])}" if two else "")
          + f" 連敗 {q['streak']} 帳戶年化 {q['year']:+.1%} 回撤 {q['dd']:.0%} → {verdict(q, two)}")


def slices(name, ts, m, start, batch, two=True):
    show(name, measure(ts, m, start, batch), two)
    for k, f in (("季線下", lambda i: not m.up(i)), ("多頭", lambda i: m.regime(i) == "多頭"),
                 ("盤整", lambda i: m.regime(i) == "盤整"), ("空頭", lambda i: m.regime(i) == "空頭")):
        show("  " + k, measure([t for t in ts if f(t[0])], m, start, batch), two)


# ---------- 執行 ----------
def load():
    """兩批股票合併後排名,批次只用來驗證。"""
    first, second = b.open_db("long.sqlite"), b.open_db("long2.sqlite")
    days, X = b.load(first)
    d2, Y = b.load(second)
    assert days == d2, "兩批資料的交易日不同,請用同一天下載的資料"
    index = dict(first.execute("select * from twii"))
    sectors = json.loads(SECTORS.read_text(encoding="utf-8"))["code"] if SECTORS.exists() else {}
    return Market(days, {**X, **Y}, [index[d] for d in days], sectors), (lambda c: int(c in Y)), first


def price_sets(m):
    out = {k: trades(m, f) for k, f in RULES.items() if m.sectors or k not in NEED_SECTOR}
    out["強勢股拉回量縮後轉強"] = [(*q, c) for c, x in m.X.items() for q in walk_free(x, m.n, m.start, lambda i: pullback(m, c, i))]
    rnd = random.Random(7)
    out["隨機買進(對照)"] = [(i, *t, c) for i in range(m.start, m.n - 1) for c in sorted(m.r60[i]) if rnd.random() < .02
                      for t in [b.trade(m.X[c], i, m.X[c].c[i])] if t and not any(j in m.X[c].bad for j in range(t[0], t[1] + 1))]
    return out


def price():
    m, batch, _ = load()
    print(f"{m.days[m.start]} 至 {m.days[-1]},{len(m.X)} 檔,每邊滑價 {SLIP:.1%};季線下 {sum(not m.up(i) for i in range(m.start, m.n))} 天"
          + ("" if m.sectors else ";沒有 sectors.json,族群規則略過"))
    for name, ts in price_sets(m).items():
        slices(name, ts, m, m.start, batch)


def chips():
    m, _, db = load()
    weeks = [r[0] for r in db.execute("select day from weeks order by day")]
    codes = [r[0] for r in db.execute("select code from sample2 order by ord")]
    C = {}
    for w, c, r, g in db.execute("select * from chips where retail is not null"):
        C.setdefault(c, {})[w] = (r, g)
    start, shut = b.first_day(m.days, weeks), s.shut_weeks(m.days)

    def last4(c, i):
        """訊號日之前公布的 4 份連續週報,缺一份就不判斷。當天日期的週報不用,因為收盤時還沒公布。"""
        k = bisect_left(weeks, m.days[i].replace("-", ""))
        w = weeks[max(0, k - 4):k]
        if len(w) < 4 or s.weeks_problem(w, m.days[i], shut):
            return None
        v = [C.get(c, {}).get(x) for x in w]
        return None if None in v else v

    def down(v, k):
        return all(z[0] < a[0] - 1e-9 for a, z in zip(v[-k - 1:], v[-k:])) and v[-1][1] > v[-k - 1][1] + 1e-9

    def speed(v):
        d = [z[1] - a[1] for a, z in zip(v, v[1:])]
        return v[-1][0] < v[-2][0] - 1e-9 and d[2] > 1e-9 and d[2] > (d[0] + d[1]) / 2 + 1e-9

    net = lambda v: v[-1][0] < v[0][0] - 1e-9 and v[-1][1] > v[0][1] + 1e-9
    rules = {"三週鱷魚口(原版)": lambda v: down(v, 3), "兩週鱷魚口(現有)": lambda v: down(v, 2), "一週鱷魚口": lambda v: down(v, 1),
             "近三週淨變化": net, "淨變化幅度:散戶減、大戶增都達 1 個百分點": lambda v: v[0][0] - v[-1][0] >= 1 and v[-1][1] - v[0][1] >= 1,
             "加速度:大戶增幅大於前兩週平均": speed}
    print(f"\n籌碼:{m.days[start]} 至 {m.days[-1]},隨機 {len(codes)} 檔;樣本外只有前後半,沒有第二批股票")
    go = lambda f: [t for c in codes for t in b.walk(m.X[c], m.n, start, lambda i: f(c, i)) for t in [(*t, c)]]
    has = lambda c, i: last4(c, i) is not None
    zero = lambda c: 0
    base = go(has)
    slices("突破(同一批股票的對照)", base, m, start, zero, False)
    slices("突破+相對強勢,不看籌碼", go(lambda c, i: has(c, i) and strong(m, c, i)), m, start, zero, False)
    for name, f in rules.items():
        yes, no = (go(lambda c, i: has(c, i) and f(last4(c, i)) is want) for want in (True, False))
        slices(name, yes, m, start, zero, False)
        b.difference("  符合減不符合", yes, no)
        yes, no = (go(lambda c, i: has(c, i) and strong(m, c, i) and f(last4(c, i)) is want) for want in (True, False))
        show("  再加相對強勢", measure(yes, m, start, zero), False)
        b.difference("  相對強勢股中,符合減不符合", yes, no)


# ---------- 較長的籌碼歷史(代用) ----------
def sectors():
    client = s.Client(3)
    get = lambda url, code, kind: {r[code].strip(): r[kind].strip() for r in client.json(url)}
    out = {**get("https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap03_O", "SecuritiesCompanyCode", "SecuritiesIndustryCode"),
           **get("https://openapi.twse.com.tw/v1/opendata/t187ap03_L", "公司代號", "產業別")}
    SECTORS.write_text(json.dumps({"source": "證交所、櫃買中心開放資料,產業別為官方代碼(目前分類,非歷史分類)", "code": dict(sorted(out.items()))},
                                  ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(out), "檔,", len(set(out.values())), "類")


def parse_pyramid(page):
    """回傳 {日期: (400 張以上持股 %, 總股東人數)}。"""
    text = re.sub(r"<[^>]*>|&nbsp;|\s", " ", page)
    row = r"(20\d{6}) +([\d,]+) +([\d,]+) +([\d.,]+) +([\d,]+) +([\d.]+) "     # 日期、總張數、總人數、平均、大戶張數、大戶 %
    return {d: (float(p), int(n.replace(",", ""))) for d, _, n, _, _, p in re.findall(row, text)}


def pyramid_db():
    db = sqlite3.connect(s.HERE / "long-pyramid.sqlite", timeout=60)
    db.executescript("create table if not exists big(code text, day text, pct real, people real, primary key(code, day));"
                     "create table if not exists done(ord int, code text primary key);")
    return db


def pyramid_data():
    m, _, _ = load()
    db, client, until = pyramid_db(), s.Client(3), time.time() + float(sys.argv[2]) * 60
    start = bisect_left(m.days, "2023-10-15")
    codes = sorted(c for c, x in m.X.items() if any(b.signal(x, i) for i in range(start, m.n)))
    random.Random(b.SEED).shuffle(codes)
    done, fail = {r[0] for r in db.execute("select code from done")}, 0
    print("曾突破", len(codes), "檔", flush=True)
    for k, c in enumerate(codes):
        if c in done:
            continue
        if time.time() > until or fail >= 3:
            break
        try:
            rows = parse_pyramid(client.get(f"https://norway.twsthr.info/StockHolders.aspx?stock={c}"))
        except s.DataError as x:
            print(x, flush=True)
            fail += 1
            continue
        fail = 0 if rows else fail + 1
        db.executemany("insert or replace into big values(?,?,?,?)", [(c, d, *v) for d, v in rows.items()])
        db.execute("insert into done values(?,?)", (k, c))
        db.commit()


def pyramid():
    """代用條件:400 張以上大戶持股上升,且總股東人數下降。與正式鱷魚口的散戶、大戶定義不同,只能當旁證。"""
    m, batch, _ = load()
    db = pyramid_db()
    C = {}
    for c, d, p, n in db.execute("select * from big"):
        C.setdefault(c, {})[d] = (n, p)
    seen = {}
    for v in C.values():
        for d in v:
            seen[d] = seen.get(d, 0) + 1
    weeks, last = [], None
    for d in sorted(d for d, k in seen.items() if k >= len(C) / 2):         # 每週留最後一份
        if last and s.monday(d) == s.monday(last):
            weeks.pop()
        weeks.append(d)
        last = d
    codes = [r[0] for r in db.execute("select code from done order by ord") if r[0] in C]
    start, shut = b.first_day(m.days, weeks), s.shut_weeks(m.days)

    def view(c, i, k):
        j = bisect_left(weeks, m.days[i].replace("-", ""))
        w = weeks[max(0, j - k - 1):j]
        if len(w) <= k or s.weeks_problem(w, m.days[i], shut):
            return None
        v = [C[c].get(x) for x in w]
        return None if None in v else v

    down = lambda v: all(z[0] < a[0] for a, z in zip(v, v[1:])) and v[-1][1] > v[0][1] + 1e-9
    net = lambda v: v[-1][0] < v[0][0] and v[-1][1] > v[0][1] + 1e-9
    go = lambda f: [(*t, c) for c in codes for t in b.walk(m.X[c], m.n, start, lambda i: view(c, i, 3) is not None and f(c, i))]
    print(f"\n代用籌碼:{m.days[start]} 至 {m.days[-1]},隨機 {len(codes)} 檔,{len(weeks)} 週")
    slices("突破(對照)", go(lambda c, i: True), m, start, batch)
    slices("突破+相對強勢,不看籌碼", go(lambda c, i: strong(m, c, i)), m, start, batch)
    for name, k, f in (("連 3 週", 3, down), ("連 2 週", 2, down), ("1 週", 1, down), ("近 3 週淨變化", 3, net)):
        yes, no = (go(lambda c, i: f(view(c, i, k)) is want) for want in (True, False))
        slices("代用鱷魚口 " + name, yes, m, start, batch)
        b.difference("  符合減不符合", yes, no)
        yes, no = (go(lambda c, i: strong(m, c, i) and f(view(c, i, k)) is want) for want in (True, False))
        show("  再加相對強勢", measure(yes, m, start, batch))
        b.difference("  相對強勢股中,符合減不符合", yes, no)


def hedge():
    """弱勢盤(季線下)交易,同時買 00632R。報酬以股票加避險的總投入金額計算。"""
    m, batch, _ = load()
    client = s.Client(1)
    inv = e.repair(e.history(client, "00632R.TW"), {d: (v, v) for d, v in zip(m.days, m.tw)}, -1)
    fee = 2 * b.FEE + .001 + 2 * .0005          # 手續費、ETF 證交稅 0.1%、單邊滑價 0.05%
    first = min(inv)
    print(f"\n避險:00632R {first} 起")
    for name, ts in price_sets(m).items():
        ts = [t for t in ts if not m.up(t[0]) and m.days[t[1]] in inv and m.days[t[2]] in inv]
        for h in (0, .5, 1):
            out = [(*t[:3], (t[3] - 2 * SLIP + h * (inv[m.days[t[2]]][0] / inv[m.days[t[1]]][0] - 1 - fee)) / (1 + h), *t[4:]) for t in ts]
            show(f"{name},季線下,避險 {h:.0%}", measure(out, m, bisect_left(m.days, first), batch, 0, False))


if __name__ == "__main__":
    {"price": price, "chips": chips, "hedge": hedge, "sectors": sectors, "pyramid-data": pyramid_data, "pyramid": pyramid}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: print(__doc__))()
