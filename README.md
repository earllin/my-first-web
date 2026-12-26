# 蒼嵐戰紀

原創的回合制策略網頁遊戲，三國人物逐鹿台灣：經營城池、招募武將、在台灣地形的 3D 六角格戰場行軍攻城，取得 9 座城池即獲勝。

直接用瀏覽器開啟 `index.html` 即可遊玩，不需安裝或建置。

| 檔案 | 內容 |
| --- | --- |
| `js/data.js` | 地形、城池、武將、兵種、設施資料 |
| `js/geo.js` | 台灣海岸線、河川、山峰（海岸線取自 Natural Earth，公有領域） |
| `js/core.js` | 規則引擎（不依賴 DOM，可用 Node 執行） |
| `js/ai.js` | 電腦勢力行為 |
| `js/scene.js` | 3D 地形、軍隊與戰鬥演出（three.js） |
| `js/portrait.js` | 逐人設計的原創武將肖像（SVG） |
| `js/sound.js` | 合成音效 |
| `js/ui.js` | 面板、指令與回合流程 |
| `vendor/` | three.js r159（MIT 授權） |

## 另一款遊戲

[`retro/`](retro/README.md)：《烽燈行》，原創的復古點陣三國 RPG，開啟 `retro/index.html` 遊玩。
