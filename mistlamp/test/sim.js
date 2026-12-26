// 地圖檢查與平衡模擬：node test/sim.js [局數]
const D = require('../js/data.js'), K = require('../js/core.js'), assert = require('assert');
D.CH.forEach((c, i) => {
  const w = c.map[0].length, used = new Set(), T = (x, y) => D.TER[c.map[y][x]];
  c.map.forEach((r, y) => { assert.equal(r.length, w, `第${i + 1}章第${y}列寬度`); [...r].forEach((k, x) => { assert(D.TER[k], k); if ('vc'.includes(k)) assert(c.loot[x + ',' + y], `第${i + 1}章 ${x},${y} 無內容`); }); });
  Object.keys(c.loot).forEach(k => { const [x, y] = k.split(','); assert('vc'.includes(c.map[y][x]), `loot ${i + 1} ${k}`); });
  const put = (x, y, f) => { const k = x + ',' + y; assert(!used.has(k), `第${i + 1}章重疊 ${k}`); used.add(k); assert(!T(x, y).wall && (f || !T(x, y).sea), `第${i + 1}章位置 ${k}`); };
  c.start.forEach(p => put(p[0], p[1])); c.foes.forEach(f => put(f[2], f[3], D.CLS[f[0]].fly)); if (c.hero_foe) put(c.hero_foe[1], c.hero_foe[2]);
  c.waves.forEach(v => v.slice(1).forEach(f => assert(!T(f[2], f[3]).wall && (D.CLS[f[0]].fly || !T(f[2], f[3]).sea), `增援 ${i + 1} ${f}`)));
});
const N = +process.argv[2] || 60;
for (const diff of [1, 2, 3]) {
  const S = D.CH.map(() => ({ n: 0, win: 0, turns: 0, fall: 0, lv: 0 })); let clear = 0;
  for (let g = 0; g < N; g++) {
    const C = K.newGame(diff);
    while (!C.done) {
      // 營地：轉職、鍛造、補藥
      C.roster.forEach(u => { if (K.canPromote(C, u)) K.promote(C, u); });
      while (C.bag.salve < 3 && C.gold >= 80) { C.gold -= 80; C.bag.salve++; }
      for (let r = 0; r < 3; r++) C.roster.forEach(u => { if (u.wlv < 5 && C.gold >= K.forgeCost(u)) { C.gold -= K.forgeCost(u); u.wlv++; } });
      const s = S[C.ch]; let ok = 0;
      for (let tries = 0; tries < 6 && !ok; tries++) {
        const G = K.startBattle(C); s.n++;
        while (!G.over && G.turn < 40) {
          for (const side of ['p', 'e']) {
            if (side === 'e') K.beginSide(G, 'e');
            for (const u of G.units.filter(u => u.side === side)) {
              if (G.over || !G.units.includes(u) || u.side !== side || u.acted) continue;
              const p = K.plan(G, u); K.exec(G, u, p);
              assert(!isNaN(u.hp)); const pos = G.units.map(o => o.x + ',' + o.y); assert.equal(new Set(pos).size, pos.length, '單位重疊');
            }
          }
          if (!G.over) K.beginSide(G, 'p');
        }
        if (G.over === 'win') { ok = 1; s.win++; s.turns += G.turn; s.fall += G.fallen.length; K.finish(C, G); s.lv += C.roster.reduce((a, u) => a + u.lv, 0) / C.roster.length; }
      }
      if (!ok) break;
    }
    clear += C.done;
  }
  console.log(['', '輕鬆', '標準', '艱難'][diff], `通關 ${clear}/${N}`); S.forEach((s, i) => console.log(`  第${i + 1}章 勝率 ${(100 * s.win / s.n).toFixed(0)}%  回合 ${(s.turns / s.win).toFixed(1)}  倒下 ${(s.fall / s.win).toFixed(1)}  戰後平均等級 ${(s.lv / s.win).toFixed(1)}`));
}
