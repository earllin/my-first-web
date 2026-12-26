/* 電腦勢力 */
(function (root) {
  const node = typeof module !== 'undefined';
  const D = node ? require('./data.js') : root.GameData;
  const C = node ? require('./core.js') : root.Core;
  const AI = {};

  function develop(s, city) {
    const idle = () => C.idle(s, city);
    // 俘虜與在野
    for (const t of [...C.captives(s, city), ...C.freeFound(s, city)]) {
      const o = idle().sort((a, b) => b.pol - a.pol)[0]; if (o) C.hire(s, city, o.id, t.id);
    }
    for (const o of idle()) {
      if (city.order < 55) { C.patrol(s, city, o.id); continue; }
      if (city.troops < 11000 && city.gold >= 300 && city.food > city.troops) { C.recruit(s, city, o.id); continue; }
      if (city.wall < city.wallMax * 0.6) { C.patrol(s, city, o.id); continue; }
      const empty = city.plots.indexOf(null);
      const want = C.bLevel(city, 'farm') < 4 ? 'farm' : C.bLevel(city, 'market') < 4 ? 'market' : C.bLevel(city, 'barracks') < 2 ? 'barracks' : 'smith';
      if (empty >= 0 && city.gold > 900) { C.build(s, city, o.id, empty, want); continue; }
      if (city.train < 85) { C.drill(s, city, o.id); continue; }
      C.search(s, city, o.id);
    }
  }

  AI.develop = develop; // 玩家「委任內政」也用同一套邏輯

  // 前線判定：無接壤敵城的後方城池，把兵力與武將送往前線
  function nearestEnemy(s, city) {
    return s.cities.filter(c => c.f !== city.f).sort((a, b) => C.dist(city, a) - C.dist(city, b))[0];
  }
  function reinforce(s, city) {
    const mine = s.cities.filter(c => c.f === city.f && c !== city);
    const e = nearestEnemy(s, city);
    if (!mine.length || !e || C.dist(city, e) <= 7) return;
    const front = mine.sort((a, b) => C.dist(a, nearestEnemy(s, a) || a) - C.dist(b, nearestEnemy(s, b) || b))[0];
    const os = C.idle(s, city);
    if (os.length && city.troops > 4000) C.transfer(s, city, front, os.slice(0, Math.max(1, os.length - 1)).map(o => o.id), city.troops - 2000, city.gold * 0.6, city.food * 0.5);
  }

  function attackPlan(s, city) {
    if (s.units.some(u => u.f === city.f && u.home === city.id)) return;
    const os = C.idle(s, city).sort((a, b) => (b.lead + b.war) - (a.lead + a.war));
    if (!os.length || city.troops < 5500) return;
    const targets = s.cities.filter(c => c.f !== city.f)
      .map(c => ({ c, score: C.dist(city, c) * 900 + c.troops + c.wall + (c.f === 'n' ? 0 : 1200) }))
      .sort((a, b) => a.score - b.score);
    const t = targets[0]; if (!t) return;
    let waves = 0;
    while (city.troops > 4000 && waves < 3) {
      const free = C.idle(s, city).sort((a, b) => (b.lead + b.war) - (a.lead + a.war));
      if (!free.length) break;
      const team = free.slice(0, waves === 2 ? 3 : Math.max(1, Math.min(2, free.length))).map(o => o.id);
      const amount = Math.min(C.capacity(s, team), city.troops - 1800);
      if (amount < 2500) break;
      const type = waves === 1 ? 'bow' : waves === 2 ? 'siege' : (C.best(s, team, 'war') > 80 ? 'horse' : 'spear');
      let res = C.sortie(s, city, team, type, amount);
      if (!res.ok && type === 'siege') res = C.sortie(s, city, team, 'spear', amount);
      if (!res.ok) break;
      res.unit.target = t.c.id; waves++;
    }
  }

  // 可通行距離場：讓部隊能繞過山河
  function field(s, goal) {
    const d = new Map([[`${goal.q},${goal.r}`, 0]]), open = [[goal.q, goal.r, 0]];
    while (open.length) {
      open.sort((a, b) => a[2] - b[2]);
      const [q, r, c] = open.shift();
      for (const [x, y] of C.neighbors(q, r)) {
        const t = D.TERRAIN[s.map[y][x]].cost, k = `${x},${y}`;
        if (t > 9) continue;
        if (!d.has(k) || d.get(k) > c + t) { d.set(k, c + t); open.push([x, y, c + t]); }
      }
    }
    return d;
  }

  AI.unitTurn = function (s, u) {
    if (!s.units.includes(u)) return [];
    const events = [];
    if (u.stun) { u.stun = 0; return events; }
    const act = () => {
      if (u.acted || !s.units.includes(u)) return;
      const T = D.UNIT_TYPES[u.type], tg = C.targets(s, u);
      const enemy = tg.units.sort((a, b) => a.troops - b.troops)[0];
      const goal = tg.cities.find(c => c.id === u.target) || tg.cities[0];
      let res;
      // 猛將見敵將武藝不如己，偶爾叫陣單挑
      const rival = tg.units.find(e => { const a = C.duelist(s, u), b = C.duelist(s, e); return a && b && C.dist(u, e) === 1 && a.war >= 80 && a.war > b.war + 2 && b.war >= 60; });
      if (rival && u.spirit >= C.DARE_COST && C.rand(s) < 0.25) {
        const d = C.dare(s, u, rival.q, rival.r);
        if (d.ok && d.accepted) { C.duelEnd(s, C.duelAuto(s, C.duelNew(s, u, rival))); return; }
      }
      const near = s.units.filter(e => e.f !== u.f && C.dist(u, e) <= 2);
      const burnable = near.find(e => C.schemeChance(s, u, e, 'fire') > 0.6);
      if (burnable && u.spirit >= 30 && C.best(s, u.officers, 'int') >= 75) res = C.scheme(s, u, 'fire', burnable.q, burnable.r);
      else if (enemy && !(goal && goal.troops < u.troops)) res = C.attack(s, u, enemy.q, enemy.r, u.spirit >= T.tactic.cost ? 'tactic' : 'attack');
      else if (goal) res = C.attack(s, u, goal.q, goal.r, u.spirit >= T.tactic.cost ? 'tactic' : 'attack');
      if (res && res.events) events.push(...res.events);
    };
    let goal = u.target !== null ? s.cities[u.target] : null;
    const retreat = u.troops < 1200 || u.food < u.troops * 0.25;
    if (retreat || !goal || goal.f === u.f) {
      const homes = s.cities.filter(c => c.f === u.f).sort((a, b) => C.dist(u, a) - C.dist(u, b));
      if (!retreat && (!goal || goal.f === u.f) && u.troops > 3000) {
        const next = s.cities.filter(c => c.f !== u.f).sort((a, b) => C.dist(u, a) - C.dist(u, b))[0];
        u.target = next ? next.id : null; goal = next;
      } else { goal = homes[0]; u.target = goal ? goal.id : null; }
    }
    if (!goal) { act(); return events; }
    if (!(goal.f !== u.f && C.dist(u, goal) <= D.UNIT_TYPES[u.type].range) && !u.moved) {
      const d = field(s, goal);
      const best = [...C.reach(s, u).values()]
        .filter(n => { const o = C.unitAt(s, n.q, n.r); return !o || o === u; })
        .map(n => ({ n, v: (d.has(`${n.q},${n.r}`) ? d.get(`${n.q},${n.r}`) : 999) + n.cost * 0.01 }))
        .sort((a, b) => a.v - b.v)[0];
      if (best && (best.n.q !== u.q || best.n.r !== u.r)) {
        const res = C.move(s, u, best.n.q, best.n.r);
        if (res.entered) return events;
      }
    }
    act();
    return events;
  };

  AI.factionTurn = function (s, f) {
    const events = [];
    for (const c of s.cities.filter(x => x.f === f)) { develop_or_war(s, c); }
    for (const u of s.units.filter(x => x.f === f)) events.push(...AI.unitTurn(s, u));
    return events;
  };
  function develop_or_war(s, c) {
    if (c.f === 'n') { C.idle(s, c).forEach(o => C.drill(s, c, o.id)); return; }
    reinforce(s, c);
    attackPlan(s, c);
    develop(s, c);
  }

  // 結束玩家回合：電腦行動後進入下個月
  AI.endTurn = function (s) {
    const events = [];
    s.units.filter(u => u.f === s.player && u.stun).forEach(u => { u.stun = 0; });
    // 行動順序逐月輪替，避免固定的先手優勢
    const all = ['chi', 'qing', 'xuan', 'jin'], k = s.turn % 4;
    for (const f of [...all.slice(k), ...all.slice(0, k), 'n']) {
      if (f !== s.player && !s.over) events.push(...AI.factionTurn(s, f));
    }
    C.endMonth(s);
    return events;
  };

  root.AI = AI;
  if (node) module.exports = AI;
})(typeof window !== 'undefined' ? window : globalThis);
