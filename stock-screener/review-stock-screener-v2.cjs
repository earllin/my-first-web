// 放進 stock-screener/，執行 node --test review-stock-screener.cjs
// 只使用合成資料。擷取範圍依據 claude/elegant-feynman-d1x3o0 的 standalone_template.html。
// 若新增共用驗證函式，須讓擷取範圍同時涵蓋這些相依函式。
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const html=fs.readFileSync(path.join(__dirname,'standalone_template.html'),'utf8')
const a=html.indexOf('const METHODS = ['), b=html.indexOf('// ---------- 持股',a)
assert(a>=0&&b>a,'找不到網頁版選股邏輯')
const days=[]
for(let d=Date.UTC(2026,11,24);days.length<61;d-=86400000){
 const day=new Date(d)
 if(day.getUTCDay()%6)days.unshift(day.toISOString().slice(0,10))
}
function run(weeks,m='croc3',hist=61){
 const idx=Array(60).fill(100).concat(105)
 const S={days,idx,hist:days.map((d,i)=>[d,idx[i]]).slice(-hist),m,otcDay:days.at(-1),
  q:{2330:['測試','T',Array(60).fill(100).concat(101),Array(61).fill(6000)]},
  chips:Object.fromEntries(weeks.map((d,i)=>[d,{2330:[30-i,45+i]}]))}
 return vm.runInNewContext(html.slice(a,b)+'\ncompute()', {S,BASE:{off:[]},MIN_VALUE:5000,DAY:864e5,ymd:w=>Date.parse(w.slice(0,4)+'-'+w.slice(4,6)+'-'+w.slice(6))},{timeout:1000})
}
const valid=['20261204','20261211','20261218','20261224']
for(const m of ['croc2','croc3']){
 test(m+' 連續週報可通過',()=>assert(run(valid,m).picks[0]?.shares>0))
 for(const [name,w] of Object.entries({
  缺週:['20261127','20261204','20261218','20261224'],
  過期:['20261002','20261009','20261016','20261023'],
  未來資料不足以補齊歷史:['20261204','20261218','20261224','20261231']
 }))test(m+' '+name,()=>assert.equal(run(w,m).picks.filter(r=>r.shares>0).length,0))
}
test('個股有 61 天但指數只有 59 天，試驗單也不應給股數',()=>{
 const r=run(valid,'croc3',59)
 assert.equal((r.strong||[]).filter(x=>x.shares>0).length,0)
})
function lunar(off,open=[]){
 const S={days:open,hist:[],off}
 const scope={S,BASE:{off:[]},DAY:864e5,ymd:w=>Date.parse(w.slice(0,4)+'-'+w.slice(4,6)+'-'+w.slice(6))}
 return vm.runInNewContext(html.slice(a,b)+"\nweeksProblem(['20260206','20260213','20260226','20260306'],4,'2026-03-10',shutWeeks())",scope)
}
const off=[16,17,18,19,20].map(d=>'2026-02-'+d)
test('農曆年整週確認休市時允許跳週',()=>assert.equal(lunar(off),''))
test('休市紀錄不完整時不得跳週',()=>assert.equal(lunar(off.slice(1)),'gap'))
test('有交易紀錄優先於休市標記',()=>assert.equal(lunar(off,[off[0]]),'gap'))
