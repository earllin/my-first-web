# 專案說明

- `stock-screener/`:台股挑股程式。Python 版只用標準函式庫;HTML 版是單一檔案。說明見該目錄的 `README.md`。
- `market-notes/`:產業研究紀錄。

## 規則

- 修改 `stock-screener/` 後,提交前必須用 `verify` 技能(`.claude/skills/verify/SKILL.md`)驗證,並回報實際看到的結果。
- 選股規則在 `screener.py` 與 `standalone_template.html` 各有一份,必須同步。
- 不提交快取、資料庫與產生的報告(見 `.gitignore`)。
- 用繁體中文撰寫說明與介面。結論要分清事實、推論與未驗證的假設。
