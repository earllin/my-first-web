---
name: verify
description: 驗證 stock-screener 挑股程式。修改 stock-screener/ 內的程式、規則、網頁或資料抓取後,以及提交前使用。實際執行、嘗試弄壞它,再回報觀察到的結果。
---

# 驗證挑股程式

目標是找出錯誤,不是證明自己沒錯。在 `stock-screener/` 內執行。

## 1. 每次都跑(不連網,約 10 秒)

```bash
python3 -m unittest -q test_screener test_boundaries test_research test_update test_longhold
node test_browser.js
```

Windows 用 `python`。`test_browser.js` 需要 playwright;沒有就 `npm install playwright` 並 `npx playwright install chromium`,不要把 `node_modules` 提交進去。

`test_boundaries.py` 與瀏覽器測試的 `boundaries` 檢查行情缺漏、休市、落後、大盤不足 60 天,並用隨機資料比對兩版。

瀏覽器測試會比對 HTML 版與 Python 版的每一檔價格、股數與狀態,並操作更新、匯入、斷線、持股追蹤、重新整理與手機寬度。規則同時寫在 `screener.py` 與 `standalone_template.html`,改一邊就要改另一邊。

## 2. 依修改內容加做

| 改了什麼 | 加做 |
|---|---|
| 抓資料的程式 | `python3 build_html.py`,再 `node test_browser.js --live`;Python 版用快取副本跑一次 `screener.py --db <副本> --out <暫存>` |
| 選股或進出場規則 | 兩版同步修改;`python3 backtest.py report`(需先有 `backtest.sqlite`),並更新 README 的回測表 |
| 畫面 | 截圖並親眼檢查,含 390 px 寬 |
| 命令列參數 | 試 0、負數、nan、文字、超大值 |
| 儲存或更新流程 | 更新途中用 `kill -9` 中斷,重跑後確認資料與未中斷時相同 |

## 3. 嘗試弄壞

- 針對這次修改,想三個使用者可能碰到的怪情況並實際執行。
- 新增測試後,把程式故意改壞一次(在暫存副本),確認測試會失敗。測試抓不到就補強。

## 4. 回報

列出:執行了什麼、看到什麼、找到並修好的問題、**沒有驗證的部分**。失敗要附輸出。測試通過只代表程式照規則執行,不代表策略會賺錢。

## 限制

- 對證交所、櫃買、集保不可平行或密集連線,間隔至少 3 秒;被擋就停,不要繞過。`--live` 與手動下載合計每輪不超過 3 次,證交所曾因測試太密而擋下。
- 不為了通過而刪除、略過或放寬測試。
- 不拿使用者的 `cache.sqlite` 做破壞測試,先複製。
- 從未在 Windows 執行過 `start.bat`,也沒在真手機開過 HTML;有機會測到才能改掉這句。
