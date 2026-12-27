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
 const S={days,idx,hist:days.map((d,i)=>[d,idx[i]]).slice(-hist),m,otcDay:days.at(-2),
  q:{2330:['測試','O',Array(59).fill(100).concat(101,null),Array(61).fill(6000)]},
  chips:Object.fromEntries(weeks.map((d,i)=>[d,{2330:[30-i,45+i]}]))}
 return vm.runInNewContext(html.slice(a,b)+'\ncompute()', {S,BASE:{off:[]},MIN_VALUE:5000,DAY:864e5,ymd:w=>Date.parse(w.slice(0,4)+'-'+w.slice(4,6)+'-'+w.slice(6))},{timeout:1000})
}
const valid=['20261204','20261211','20261218','20261224']
test('上櫃行情落後，移除候選或取消買進提示並歸零',()=>{
 for(const r of run(['20261127','20261204','20261211','20261218']).picks.filter(r=>r.otc)){
  assert.deepEqual([r.shares,r.first,r.action==='區間內可買'],[0,0,false])
 }
})
