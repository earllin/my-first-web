# 蒼嵐戰紀

原創的回合制策略網頁遊戲，三國人物逐鹿台灣：經營城池、招募武將、在台灣地形的 3D 六角格戰場行軍攻城，取得 9 座城池即獲勝。

直接用瀏覽器開啟 `index.html` 即可遊玩，不需安裝或建置。

| 檔案 | 內容 |
| --- | --- |
| `js/data.js` | 地形、城池、武將、兵種、設施資料 |
| `js/geo.js` | 台灣海岸線、河川、山峰（海岸線取自 Natural Earth，公有領域） |
| `js/core.js` | 規則引擎（不依賴 DOM，可用 Node 執行） |
| `js/ai.js` | 電腦勢力行為 |
| `js/gl.js` | 3D 啟動與精簡畫質（記憶體少或啟動失敗時自動切換） |
| `js/scene.js` | 3D 地形、軍隊與戰鬥演出（three.js） |
| `js/portrait.js` | 逐人設計的原創武將肖像（SVG） |
| `js/duel.js` | 武將單挑的畫面與操作（規則在 `core.js`） |
| `js/editor.js` | 能力編輯器（「武將」視窗內開啟） |
| `js/sound.js` | 合成音效 |
| `js/ui.js` | 面板、指令與回合流程 |
| `vendor/` | three.js r159（MIT 授權） |
| `tests/` | 規則、電腦勢力、肖像測試；`tests/e2e/` 為瀏覽器測試 |

## 測試

- `npm test`：規則引擎與電腦勢力，只需 Node 20 以上，不必安裝套件
- `npm run test:e2e`：以真實瀏覽器操作遊戲，需先執行 `npm install --no-save playwright && npx playwright install chromium`

## 作品集網站

`portfolio/index.html` 是介紹五款遊戲作品的個人網站，直接用瀏覽器開啟即可。
