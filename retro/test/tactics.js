// node retro/test/tactics.js：檢查戰棋地圖，並讓電腦對打以估計難度
const TK = require('../js/tactics.js'), assert = require('assert'); globalThis.TK = TK;
const teams = { l1: [4, 1, ['qinghe', 'yueying', 'liaohua']], l2: [9, 2, ['qinghe', 'yueying', 'liaohua', 'xiahoulan', 'zhaoyun']], l3: [13, 3, ['qinghe', 'yueying', 'liaohua', 'xiahoulan', 'zhaoyun', 'zhangfei', 'huangzhong']], l4: [17, 4, ['qinghe', 'yueying', 'zhaoyun', 'zhangfei', 'huangzhong', 'weiyan', 'pangtong']], wulin: [21, 5, ['qinghe', 'yueying', 'zhaoyun', 'zhangfei', 'huangzhong', 'weiyan', 'pangtong']] };
for (const id in TAC) {
  const t = TAC[id], [lv, g, ids] = teams[id], mk = () => TK.create(id, ids.map(i => R.hero({ id: i, tp: R.maxTp(i, lv), w: g, a: g }, lv)), LAMPS[id].lv, R.maxSp(lv));
  assert.equal(t.map.length, 11, id); t.map.forEach((r, i) => assert.equal(r.length, 16, id + ' row ' + i)); { const b = mk(), s = new Set(); for (const u of b.u) { assert(TK.cost(b, u, u.x, u.y) < 9, id + u.n + u.x + ',' + u.y); assert(!s.has(u.x + ',' + u.y), id + '重疊' + u.n); s.add(u.x + ',' + u.y); }
    const p = { ...b.u[0], mv: 90 }; b.u = [p]; const o = TK.reach(b, p); for (const [f, x, y] of t.foes) assert(f === 'navy' || o[TK.key(x, y)], id + f + '不可達'); for (const z of [t.find, t.exit]) if (z) assert(o[TK.key(...z)], id + '目標不可達'); }
  const res = { win: 0, lose: 0, late: 0 }; let turns = 0, dead = 0; const N = 80;
  for (let n = 0; n < N; n++) {
    const b = mk(); TK.plan(b, t.plans[n % 3][1]); let r;
    while (!(r = TK.result(b))) { if (t.ally && b.turn === t.ally[0]) { b.u.push(TK.outfit(R.hero({ id: t.ally[1], tp: R.maxTp(t.ally[1], lv), w: g, a: g }, lv), t.ally[2], t.ally[3])); }
      for (const s of [0, 1]) { for (const u of TK.side(b, s)) { if (TK.result(b)) break; if (u.tp <= 0 || u.st.daze) continue; let a = TK.think(b, u);
          if (u.id === 'qinghe' && !(b.t.exit && b.found)) { const F = TK.side(b, 1), c = Object.values(TK.reach(b, u)).filter(c => !c.pass && !b.fire[TK.key(c.x, c.y)]).sort((m, n) => Math.min(...F.map(f => TK.dist(n, f))) - Math.min(...F.map(f => TK.dist(m, f)))); if (!a.act || u.tp < u.max * .6) a = { to: c[0] || u, act: null }; }
          u.x = a.to.x; u.y = a.to.y; if (a.act?.k === 'atk') TK.attack(b, u, a.act.t); else if (a.act) TK.cast(b, u, a.act.s, a.act.x, a.act.y); } TK.tickSide(b, s); } if (!TK.result(b)) TK.endTurn(b); }
    res[r]++; turns += b.turn; dead += ids.length - b.u.filter(u => !u.side && u.tp > 0 && u.id !== 'guanyu').length;
  }
  console.log(LAMPS[id].n, '勝', res.win, '敗', res.lose, '逾時', res.late, `／${N}　平均回合`, (turns / N).toFixed(1), '平均潰散', (dead / N).toFixed(1));
}
