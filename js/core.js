/* 規則引擎：不碰 DOM，可在 Node 執行 */
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root.GameData;
  const C = {};
  C.onEvent = null; // 介面掛上後可收到行軍、交戰等演出事件
  const emit = e => { if (C.onEvent) C.onEvent(e); return e; };
  const snap = u => ({ id: u.id, f: u.f, type: u.type, q: u.q, r: u.r, troops: u.troops, lead: u.officers[0] });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  C.rand = function (s) { // mulberry32，亂數狀態存於存檔
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ---------- 六角格 (odd-r) ---------- */
  C.neighbors = function (q, r) {
    const odd = r & 1;
    return [[1, 0], [-1, 0], [odd, -1], [odd - 1, -1], [odd, 1], [odd - 1, 1]]
      .map(([dq, dr]) => [q + dq, r + dr])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < D.W && y < D.H);
  };
  C.dist = function (a, b) {
    const ax = a.q - ((a.r - (a.r & 1)) >> 1), bx = b.q - ((b.r - (b.r & 1)) >> 1);
    const dx = ax - bx, dz = a.r - b.r;
    return Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dx + dz));
  };

  C.buildMap = function () {
    const g = D.MAP.map(row => row.split(''));
    D.CITIES.forEach(([, q, r]) => {
      g[r][q] = '.';
      C.neighbors(q, r).forEach(([x, y]) => { if (g[y][x] !== 's' && D.TERRAIN[g[y][x]].cost > 2) g[y][x] = '.'; });
    });
    return g.map(row => row.join(''));
  };

  /* ---------- 開局 ---------- */
  C.newGame = function (player, seed) {
    const s = { v: 1, mv: 4, seed: seed | 0 || 1, player, turn: 0, map: C.buildMap(), cities: [], officers: [], units: [], fires: [], log: [], over: null, nextId: 1 };
    D.CITIES.forEach(([name, q, r, f], i) => {
      const own = f !== 'n';
      const capital = i < 4;
      s.cities.push({
        id: i, name, q, r, f, gold: own ? D.START[f][2] : 600, food: own ? 24000 : 12000,
        troops: own ? D.START[f][capital ? 0 : 1] : D.GARRISON[name] || 4000, train: own ? 60 : 45, order: 80,
        wall: own ? 2500 : 1800, wallMax: own ? 2500 : 1800,
        plots: own ? ['farm:1', 'market:1', null, null, 'barracks:1', null, null, null, null] : ['farm:1', 'market:1', null, null, null, null, null, null, null],
      });
    });
    D.OFFICERS.forEach(([name, lead, war, int, pol, skill, at], i) => {
      let city, f = null, free = false;
      if (D.FACTIONS[at] && at !== 'n') { city = s.cities.find(c => c.f === at); f = at; }
      else if (at) { city = s.cities.find(c => c.name === at); f = city.f; }
      else { city = s.cities[4 + Math.floor(C.rand(s) * 8)]; free = true; }
      s.officers.push({ id: i, name, lead, war, int, pol, skill, f: free ? null : f, city: city.id, unit: null, done: false, loyal: 90, found: false, captive: null });
    });
    C.log(s, `天下分崩，${D.FACTIONS[player].ruler}舉「${D.FACTIONS[player].name}」之旗。`);
    return s;
  };

  C.log = function (s, msg, f) {
    s.log.push({ t: s.turn, msg, f: f || null });
    if (s.log.length > 120) s.log.shift();
  };
  C.date = s => `蒼嵐 ${201 + Math.floor(s.turn / 12)} 年 ${s.turn % 12 + 1} 月`;

  /* ---------- 查詢 ---------- */
  C.officersIn = (s, cid, f) => s.officers.filter(o => o.unit === null && o.city === cid && o.f === f);
  C.idle = (s, city) => C.officersIn(s, city.id, city.f).filter(o => !o.done);
  C.captives = (s, city) => s.officers.filter(o => o.captive === city.id);
  C.freeFound = (s, city) => s.officers.filter(o => o.f === null && o.captive === null && o.found && o.city === city.id);
  C.cityAt = (s, q, r) => s.cities.find(c => c.q === q && c.r === r);
  C.unitAt = (s, q, r) => s.units.find(u => u.q === q && u.r === r);
  C.leader = (s, u) => s.officers[u.officers[0]];
  C.best = (s, ids, key) => Math.max(0, ...ids.map(i => s.officers[i][key]));
  C.hasSkill = (s, ids, sk) => ids.some(i => s.officers[i].skill === sk);
  C.alive = (s, f) => s.cities.some(c => c.f === f) || s.units.some(u => u.f === f);

  C.bLevel = (city, type) => city.plots.reduce((n, p) => n + (p && p.startsWith(type + ':') ? +p.split(':')[1] : 0), 0);
  // 箱庭配置：同類設施上下左右相鄰，產出 +20%
  C.plotYield = function (city, type) {
    let total = 0;
    city.plots.forEach((p, i) => {
      if (!p || !p.startsWith(type + ':')) return;
      const x = i % 3, y = Math.floor(i / 3);
      const adj = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([a, b]) => a >= 0 && a < 3 && b >= 0 && b < 3 && (city.plots[b * 3 + a] || '').startsWith(type + ':'));
      total += +p.split(':')[1] * (adj ? 1.2 : 1);
    });
    return total;
  };
  C.income = function (s, city) {
    const ids = C.officersIn(s, city.id, city.f).map(o => o.id);
    const pol = ids.length ? C.best(s, ids, 'pol') : 30;
    const k = (0.6 + city.order / 250) * (0.8 + pol / 250);
    let gold = (100 + C.plotYield(city, 'market') * 140) * k;
    let food = (600 + C.plotYield(city, 'farm') * 900) * k;
    if (C.hasSkill(s, ids, '商才')) gold *= 1.15;
    if (C.hasSkill(s, ids, '農政')) food *= 1.15;
    if (city.f === 'qing') gold *= 1.15;
    if (city.f === 'jin') food *= 1.15;
    return { gold: Math.round(gold), food: Math.round(food), upkeep: Math.round(city.troops * 0.12) };
  };

  /* ---------- 內政 ---------- */
  const fail = msg => ({ ok: false, msg });
  const done = msg => ({ ok: true, msg });
  function actor(s, city, oid) {
    const o = s.officers[oid];
    return o && o.f === city.f && o.city === city.id && o.unit === null && !o.done && o.captive === null ? o : null;
  }
  C.buildCost = function (s, city, idx, type, o) {
    const p = city.plots[idx];
    const lv = p ? +p.split(':')[1] : 0;
    return Math.round(D.BUILDINGS[type].cost * (lv + 1) * (o && o.skill === '築城' ? 0.75 : 1));
  };
  C.build = function (s, city, oid, idx, type) {
    const o = actor(s, city, oid); if (!o) return fail('沒有可行動的武將');
    const p = city.plots[idx];
    if (p && !p.startsWith(type + ':')) return fail('此地已有其他設施');
    const lv = p ? +p.split(':')[1] : 0;
    if (lv >= 3) return fail('已達最高級');
    const cost = C.buildCost(s, city, idx, type, o);
    if (city.gold < cost) return fail(`金不足（需 ${cost}）`);
    city.gold -= cost; city.plots[idx] = `${type}:${lv + 1}`; o.done = true;
    return done(`${o.name}在${city.name}${lv ? '擴建' : '興建'}${D.BUILDINGS[type].name}。`);
  };
  C.demolish = function (s, city, idx) {
    if (!city.plots[idx]) return fail('空地');
    city.plots[idx] = null; return done('設施已拆除。');
  };
  C.recruit = function (s, city, oid) {
    const o = actor(s, city, oid); if (!o) return fail('沒有可行動的武將');
    if (city.gold < 300) return fail('金不足（需 300）');
    if (city.order < 30) return fail('治安過低，無人應募');
    const n = Math.round((800 + o.lead * 10) * (1 + 0.25 * C.bLevel(city, 'barracks')) * (city.order / 100));
    city.train = Math.round((city.train * city.troops + 30 * n) / (city.troops + n));
    city.troops += n; city.gold -= 300; city.order = clamp(city.order - 8, 0, 100); o.done = true;
    return done(`${o.name}在${city.name}徵兵 ${n}。`);
  };
  C.drill = function (s, city, oid) {
    const o = actor(s, city, oid); if (!o) return fail('沒有可行動的武將');
    if (city.train >= 100) return fail('訓練度已滿');
    const n = Math.round((5 + o.lead / 8) * (o.skill === '練兵' ? 2 : 1));
    city.train = clamp(city.train + n, 0, 100); o.done = true;
    return done(`${o.name}操練士卒，訓練 +${n}。`);
  };
  C.patrol = function (s, city, oid) {
    const o = actor(s, city, oid); if (!o) return fail('沒有可行動的武將');
    const n = Math.round(5 + o.war / 8);
    const w = Math.round((150 + o.pol * 2) * (o.skill === '築城' ? 2 : 1));
    city.order = clamp(city.order + n, 0, 100);
    city.wall = Math.min(city.wallMax, city.wall + w); o.done = true;
    return done(`${o.name}巡察修繕，治安 +${n}，城防回復。`);
  };
  C.search = function (s, city, oid) {
    const o = actor(s, city, oid); if (!o) return fail('沒有可行動的武將');
    o.done = true;
    const hidden = s.officers.filter(x => x.f === null && x.captive === null && !x.found && x.city === city.id);
    const bonus = C.bLevel(city, 'academy') * 0.1;
    if (hidden.length && C.rand(s) < 0.35 + o.int / 250 + bonus) {
      hidden[0].found = true;
      return done(`${o.name}尋得在野賢才「${hidden[0].name}」！可進行登用。`);
    }
    if (C.rand(s) < 0.5) { const g = 100 + Math.floor(C.rand(s) * 300); city.gold += g; return done(`${o.name}搜得藏金 ${g}。`); }
    return done(`${o.name}一無所獲。`);
  };
  C.hireChance = function (s, city, o, target) {
    let p = 0.25 + (o.pol + o.int - 100) / 300 + (o.skill === '仁德' ? 0.25 : 0);
    if (target.captive !== null) p += (100 - target.loyal) / 200 - 0.1;
    else p += 0.15;
    return clamp(p, 0.05, 0.9);
  };
  C.hire = function (s, city, oid, tid) {
    const o = actor(s, city, oid); if (!o) return fail('沒有可行動的武將');
    const t = s.officers[tid];
    if (!(t.captive === city.id || (t.f === null && t.found && t.city === city.id))) return fail('無法登用此人');
    o.done = true;
    if (C.rand(s) < C.hireChance(s, city, o, t)) {
      t.f = city.f; t.captive = null; t.city = city.id; t.done = true; t.loyal = 75; t.found = false;
      return done(`${t.name}願效犬馬之勞，加入${D.FACTIONS[city.f].name}！`);
    }
    if (t.captive !== null) t.loyal = Math.max(20, t.loyal - 12);
    return done(`${t.name}婉拒了${o.name}的邀請。`);
  };
  C.transfer = function (s, from, to, oids, troops, gold, food) {
    if (from.f !== to.f || from === to) return fail('目標必須是我方其他城池');
    const os = oids.map(i => actor(s, from, i));
    if (!os.length || os.some(o => !o)) return fail('需指派可行動的武將押運');
    troops = clamp(Math.floor(troops), 0, from.troops); gold = clamp(Math.floor(gold), 0, from.gold); food = clamp(Math.floor(food), 0, from.food);
    if (troops) to.train = Math.round((to.train * to.troops + from.train * troops) / (to.troops + troops));
    from.troops -= troops; to.troops += troops; from.gold -= gold; to.gold += gold; from.food -= food; to.food += food;
    os.forEach(o => { o.city = to.id; o.done = true; });
    return done(`${os.map(o => o.name).join('、')}自${from.name}移駐${to.name}。`);
  };

  /* ---------- 出征與移動 ---------- */
  C.deployHexes = (s, city) => C.neighbors(city.q, city.r).filter(([q, r]) => D.TERRAIN[s.map[r][q]].cost < 99 && !C.unitAt(s, q, r) && !C.cityAt(s, q, r));
  C.sortie = function (s, city, oids, type, troops, hex) {
    const os = oids.map(i => actor(s, city, i));
    if (!os.length || os.length > 3 || os.some(o => !o)) return fail('請選 1～3 名可行動的武將');
    troops = Math.floor(troops);
    if (troops < 1000 || troops > city.troops) return fail('兵力需至少 1000 且不超過城內兵力');
    if (troops > C.capacity(s, oids)) return fail(`超過帶兵上限 ${C.capacity(s, oids)}`);
    if (type === 'siege' && city.gold < 500) return fail('井闌需金 500');
    const hexes = C.deployHexes(s, city);
    if (!hexes.length) return fail('城外沒有空地');
    const [q, r] = hex || hexes[0];
    const food = Math.min(city.food, Math.round(troops * 1.2));
    if (food < troops * 0.3) return fail('兵糧不足');
    if (type === 'siege') city.gold -= 500;
    city.troops -= troops; city.food -= food;
    const u = { id: s.nextId++, f: city.f, type, officers: oids.slice(), troops, food, train: city.train, spirit: 70, smith: C.bLevel(city, 'smith'), q, r, moved: false, acted: false, stun: 0, home: city.id, target: null };
    os.forEach(o => { o.unit = u.id; o.done = true; });
    s.units.push(u);
    emit({ t: 'spawn', u: snap(u) });
    return { ok: true, msg: `${os[0].name}率${D.UNIT_TYPES[type].name} ${troops} 自${city.name}出陣。`, unit: u };
  };
  C.capacity = (s, oids) => oids.reduce((n, i, k) => n + (k ? 1500 : 3000 + s.officers[i].lead * 70), 0);

  // 回傳 Map "q,r" -> {q,r,cost,prev}；敵軍鄰格會停止前進 (ZOC)
  C.reach = function (s, u) {
    const mp = D.UNIT_TYPES[u.type].mp;
    const out = new Map([[`${u.q},${u.r}`, { q: u.q, r: u.r, cost: 0, prev: null }]]);
    const open = [out.get(`${u.q},${u.r}`)];
    while (open.length) {
      open.sort((a, b) => a.cost - b.cost);
      const cur = open.shift();
      if (cur.cost > 0 && C.neighbors(cur.q, cur.r).some(([x, y]) => { const e = C.unitAt(s, x, y); return e && e.f !== u.f; })) continue;
      if (cur.cost > 0 && C.cityAt(s, cur.q, cur.r)) continue;
      for (const [q, r] of C.neighbors(cur.q, cur.r)) {
        const t = D.TERRAIN[s.map[r][q]];
        const city = C.cityAt(s, q, r), other = C.unitAt(s, q, r);
        if (t.cost > 9 || (city && city.f !== u.f) || (other && other.f !== u.f)) continue;
        const cost = cur.cost + t.cost;
        const key = `${q},${r}`;
        if (cost <= mp && (!out.has(key) || out.get(key).cost > cost)) {
          const node = { q, r, cost, prev: cur };
          out.set(key, node); open.push(node);
        }
      }
    }
    return out;
  };
  C.move = function (s, u, q, r) {
    if (u.moved || u.stun) return fail('此部隊無法移動');
    const node = C.reach(s, u).get(`${q},${r}`);
    if (!node) return fail('超出移動範圍');
    if (C.unitAt(s, q, r) && C.unitAt(s, q, r) !== u) return fail('該格已有部隊');
    const path = [];
    for (let n = node; n; n = n.prev) path.unshift([n.q, n.r]);
    if (path.length > 1) emit({ t: 'move', id: u.id, f: u.f, path });
    u.q = q; u.r = r; u.moved = true;
    const city = C.cityAt(s, q, r);
    if (city) return C.enter(s, u, city);
    return done('');
  };
  C.enter = function (s, u, city) {
    emit({ t: 'leave', id: u.id });
    city.train = Math.round((city.train * city.troops + u.train * u.troops) / Math.max(1, city.troops + u.troops));
    city.troops += u.troops; city.food += u.food;
    u.officers.forEach(i => { const o = s.officers[i]; o.unit = null; o.city = city.id; o.done = true; });
    s.units.splice(s.units.indexOf(u), 1);
    return { ok: true, msg: `部隊返回${city.name}。`, entered: true };
  };

  /* ---------- 戰鬥 ---------- */
  function power(s, u) {
    // 負傷的武將統率與武力打八折
    const fit = k => Math.max(...u.officers.map(i => s.officers[i][k] * (s.officers[i].hurt ? 0.8 : 1)));
    const L = fit('lead'), W = fit('war');
    let atk = (W * 0.6 + L * 0.4) * D.UNIT_TYPES[u.type].atk;
    let def = L * 0.7 + W * 0.3;
    const k = (0.7 + u.train / 200) * (1 + u.smith * 0.05) * (u.food > 0 ? 1 : 0.6);
    if (u.type === 'horse' && (C.hasSkill(s, u.officers, '騎神'))) atk *= 1.2;
    if (u.type === 'horse' && u.f === 'chi') atk *= 1.1;
    if (u.type === 'bow' && C.hasSkill(s, u.officers, '神射')) atk *= 1.2;
    return { atk: atk * k, def: def * k };
  }
  function reduce(s, f, ids) { return (C.hasSkill(s, ids, '鐵壁') ? 0.85 : 1) * (f === 'xuan' ? 1 - D.SHU_GUARD : 1); }
  function hit(s, atk, def, troops) {
    return Math.round(Math.sqrt(Math.max(troops, 0)) * 15 * (atk / (def + 20)) * (0.9 + C.rand(s) * 0.2));
  }
  C.targets = function (s, u, range) {
    range = range || D.UNIT_TYPES[u.type].range;
    const units = s.units.filter(e => e.f !== u.f && C.dist(u, e) <= range);
    const cities = s.cities.filter(c => c.f !== u.f && C.dist(u, c) <= range);
    return { units, cities };
  };
  function retreatOfficers(s, ids, f, byF, atCity) {
    const homes = s.cities.filter(c => c.f === f);
    const captor = s.cities.filter(c => c.f === byF).sort((a, b) => C.dist(a, atCity) - C.dist(b, atCity))[0];
    ids.forEach(i => {
      const o = s.officers[i]; o.unit = null; o.done = true;
      const ruler = o.name === D.FACTIONS[f].ruler;
      if (captor && C.rand(s) < (homes.length ? (ruler ? 0.1 : 0.3) : 0.6)) {
        o.f = null; o.captive = captor.id; o.city = captor.id;
        C.log(s, `${o.name}為${D.FACTIONS[byF].name}所俘。`, byF);
      } else if (homes.length) {
        o.city = homes.sort((a, b) => C.dist(a, atCity) - C.dist(b, atCity))[0].id;
      } else {
        o.f = null; o.city = Math.floor(C.rand(s) * s.cities.length); o.found = false;
      }
    });
  }
  C.destroyUnit = function (s, u, byF) {
    emit({ t: 'destroy', id: u.id, f: u.f, q: u.q, r: u.r, lead: u.officers[0] });
    s.units.splice(s.units.indexOf(u), 1);
    C.log(s, `${C.leader(s, u).name}隊潰滅！`, u.f);
    retreatOfficers(s, u.officers, u.f, byF, u);
    C.checkEnd(s);
  };
  C.capture = function (s, city, u) {
    const old = city.f;
    emit({ t: 'capture', city: city.id, f: u.f, old });
    const losers = C.officersIn(s, city.id, old).map(o => o.id);
    city.f = u.f; city.troops = 0; city.wall = Math.round(city.wallMax * 0.4); city.order = 40; city.train = 40;
    C.log(s, `${D.FACTIONS[u.f].name}攻陷${city.name}！`, u.f);
    // 俘虜重獲自由
    s.officers.filter(o => o.captive === city.id).forEach(o => { o.captive = null; o.f = null; o.found = true; });
    retreatOfficers(s, losers, old, u.f, city);
    if (old !== 'n' && !s.cities.some(c => c.f === old)) {
      C.log(s, `${D.FACTIONS[old].name}勢力覆滅。`, old);
      s.units.filter(x => x.f === old).slice().forEach(x => C.destroyUnit(s, x, u.f));
      s.officers.filter(o => o.f === old).forEach(o => { o.f = null; o.city = city.id; o.found = false; o.unit = null; });
    }
    if (C.dist(u, city) <= 2) C.enter(s, u, city);
    C.checkEnd(s);
  };
  C.checkEnd = function (s) {
    if (s.over) return;
    if (!C.alive(s, s.player)) s.over = 'lose';
    else if (s.cities.filter(c => c.f === s.player).length >= D.WIN_CITIES && !s.won) { s.over = 'win'; s.won = true; }
  };

  // kind: 'attack' | 'tactic'
  // noDuel：不觸發單挑（預估傷害，或介面已先處理過單挑時使用）
  C.attack = function (s, u, q, r, kind, noDuel) {
    if (u.acted || u.stun) return fail('此部隊本月已行動');
    const T = D.UNIT_TYPES[u.type];
    if (C.dist(u, { q, r }) > T.range) return fail('超出射程');
    const enemy = C.unitAt(s, q, r), city = C.cityAt(s, q, r);
    if (!(enemy && enemy.f !== u.f) && !(city && city.f !== u.f)) return fail('沒有目標');
    let tactic = kind === 'tactic';
    if (tactic && u.spirit < T.tactic.cost) return fail('氣力不足');
    if (!noDuel && enemy && enemy.f !== u.f && C.duelTrigger(s, u, enemy)) {
      C.duelEnd(s, C.duelAuto(s, C.duelNew(s, u, enemy)));
      if (u.spirit < T.tactic.cost) tactic = false;
    }
    let mult = 1;
    if (tactic) { u.spirit -= T.tactic.cost; mult = T.tactic.mult * (C.hasSkill(s, u.officers, '猛將') ? 1.25 : 1); }
    u.acted = true; u.moved = true;
    const me = power(s, u), name = C.leader(s, u).name;
    const head = tactic ? `${name}隊使出【${T.tactic.name}】` : `${name}隊攻擊`;
    const events = [];
    const ev = emit({ t: 'attack', id: u.id, f: u.f, type: u.type, q, r, target: enemy && enemy.f !== u.f ? enemy.id : null, foe: enemy && enemy.f !== u.f ? enemy.f : city.f, city: enemy && enemy.f !== u.f ? null : city.id, tactic: tactic ? T.tactic.name : null, lead: u.officers[0], hits: events, left: {} });
    const note = () => { [u, enemy].forEach(x => { if (x) ev.left[x.id] = Math.max(0, x.troops); }); };

    if (city && city.f !== u.f) {
      const ids = C.officersIn(s, city.id, city.f).map(o => o.id);
      const lead = ids.length ? C.best(s, ids, 'lead') : 50;
      const cdef = (lead * 0.7 + 30) * (0.7 + city.train / 200);
      const raw = hit(s, me.atk * mult, cdef, u.troops);
      const wallDmg = Math.round(raw * (u.type === 'siege' ? (tactic ? 2.2 : 1.6) : 0.45));
      const armyDmg = Math.round(raw * (city.wall > 0 ? 0.65 : 1.2) * reduce(s, city.f, ids));
      city.wall = Math.max(0, city.wall - wallDmg);
      city.troops = Math.max(0, city.troops - armyDmg);
      events.push({ q, r, n: armyDmg });
      C.log(s, `${head}${city.name}：守軍 -${armyDmg}、城防 -${wallDmg}。`, u.f);
      note();
      if (city.troops <= 0 || (city.wall <= 0 && city.troops < 1000)) { C.capture(s, city, u); return { ok: true, msg: `${city.name}陷落！`, events, captured: true }; }
      if (C.dist(u, city) === 1) {
        const back = Math.round(hit(s, cdef * 0.55, me.def, city.troops) * reduce(s, u.f, u.officers));
        u.troops -= back; events.push({ q: u.q, r: u.r, n: back });
      }
    } else {
      const strike = (target, m) => {
        const foe = power(s, target);
        let k = m * D.TERRAIN[s.map[target.r][target.q]].def * reduce(s, target.f, target.officers);
        if (D.COUNTER[u.type] === target.type) k *= 1.3;
        const dmg = Math.round(hit(s, me.atk, foe.def, u.troops) * k);
        target.troops -= dmg; events.push({ q: target.q, r: target.r, n: dmg });
        ev.left[target.id] = Math.max(0, target.troops); // 亂射波及的部隊也要更新兵力標示
        C.log(s, `${head}${C.leader(s, target).name}隊，殺傷 ${dmg}。`, u.f);
        return dmg;
      };
      strike(enemy, mult);
      if (tactic && u.type === 'bow') s.units.filter(e => e !== enemy && e.f !== u.f && C.dist(e, enemy) === 1).forEach(e => { strike(e, 0.7); if (e.troops <= 0) C.destroyUnit(s, e, u.f); });
      if (tactic && u.type === 'horse') enemy.spirit = Math.max(0, enemy.spirit - 30);
      if (tactic && u.type === 'spear' && enemy.troops > 0 && C.rand(s) < 0.6) {
        const away = C.neighbors(enemy.q, enemy.r).find(([x, y]) => C.dist(u, { q: x, r: y }) > C.dist(u, enemy) && D.TERRAIN[s.map[y][x]].cost < 9 && !C.unitAt(s, x, y) && !C.cityAt(s, x, y));
        if (away) { enemy.q = away[0]; enemy.r = away[1]; emit({ t: 'push', id: enemy.id, path: [[q, r], away] }); C.log(s, `${C.leader(s, enemy).name}隊被逼退！`, u.f); }
      }
      if (enemy.troops <= 0) C.destroyUnit(s, enemy, u.f);
      else if (C.dist(u, enemy) <= D.UNIT_TYPES[enemy.type].range && !enemy.stun) {
        const foe = power(s, enemy);
        const back = Math.round(hit(s, foe.atk, me.def, enemy.troops) * 0.65 * reduce(s, u.f, u.officers) * D.TERRAIN[s.map[u.r][u.q]].def);
        u.troops -= back; events.push({ q: u.q, r: u.r, n: back });
      }
    }
    note();
    u.spirit = Math.min(100, u.spirit + 5);
    if (u.troops <= 0 && s.units.includes(u)) C.destroyUnit(s, u, (enemy || city).f);
    return { ok: true, msg: head, events };
  };

  /* ---------- 單挑 ---------- */
  // 三招相剋：猛攻勝蓄勢、架擋勝猛攻、蓄勢勝架擋；鬥志滿 2 可放絕招
  C.MOVES = {
    strike: { name: '猛攻', desc: '克蓄勢，怕架擋' }, guard: { name: '架擋', desc: '克猛攻，怕蓄勢' },
    focus: { name: '蓄勢', desc: '積鬥志，怕猛攻' }, finish: { name: '絕招', desc: '耗 2 鬥志，重創對手' },
  };
  C.DARE_COST = 20;
  const DUEL_ROUNDS = 8;
  C.duelist = (s, u) => u.officers.map(i => s.officers[i]).filter(o => !o.hurt).sort((a, b) => b.war - a.war)[0] || null;
  C.duelTrigger = function (s, u, enemy) {
    const a = C.duelist(s, u), b = C.duelist(s, enemy);
    return !!a && !!b && C.dist(u, enemy) === 1 && a.war >= 70 && b.war >= 70 && C.rand(s) < 0.12;
  };
  C.duelNew = function (s, u, enemy) {
    const side = x => { const o = C.duelist(s, x); return { o: o.id, unit: x.id, f: x.f, war: o.war, int: o.int, skill: o.skill, hp: 100, g: 0 }; };
    return { a: side(u), b: side(enemy), rounds: [], over: false, win: null, fled: false };
  };
  C.duelThink = function (s, me, foe) {
    const w = { strike: 0.42 + (me.skill === '猛將' ? 0.1 : 0), guard: 0.3 + (foe.g >= 2 ? 0.2 : 0) + (me.hp < 35 ? 0.1 : 0), focus: me.g >= 3 ? 0 : 0.28, finish: me.g >= 2 ? 0.9 : 0 };
    let k = C.rand(s) * (w.strike + w.guard + w.focus + w.finish);
    for (const m in w) { k -= w[m]; if (k < 0) return m; }
    return 'strike';
  };
  // 對手先決定招式；智力高者較能看破
  C.duelPlan = function (s, d) {
    d.next = C.duelThink(s, d.b, d.a);
    d.sight = clamp(0.55 + (d.a.int - d.b.int) / 250, 0.35, 0.85);
    const others = ['strike', 'guard', 'focus'].filter(m => m !== d.next);
    const lie = others[Math.floor(C.rand(s) * others.length)];
    d.tell = C.rand(s) < d.sight ? d.next : lie;
    return d;
  };
  C.duelRound = function (s, d, ma, mb) {
    const { a, b } = d;
    const blow = (x, y) => clamp(20 + (x.war - y.war) * 0.35, 8, 36) * (0.85 + C.rand(s) * 0.3);
    // x 出 m、y 出 n 時，y 受到的傷害
    const dmg = (x, y, m, n) => Math.round(
      m === 'strike' ? blow(x, y) * ({ strike: 1, guard: 0.25, focus: 1.35, finish: 0.5 }[n])
        : m === 'guard' ? (n === 'strike' ? blow(x, y) * 0.85 : 0)
          : m === 'finish' ? blow(x, y) * ({ strike: 2.1, guard: 1.1, focus: 2.4, finish: 1.8 }[n]) : 0);
    const db = dmg(a, b, ma, mb), da = dmg(b, a, mb, ma);
    const gain = (m, n) => (m === 'finish' ? -2 : m === 'focus' ? (n === 'guard' ? 2 : 1) : 0);
    a.g = clamp(a.g + gain(ma, mb), 0, 3); b.g = clamp(b.g + gain(mb, ma), 0, 3);
    a.hp = Math.max(0, a.hp - da); b.hp = Math.max(0, b.hp - db);
    const R = { ma, mb, da, db, ha: a.hp, hb: b.hp, ga: a.g, gb: b.g };
    d.rounds.push(R);
    if (a.hp <= 0 || b.hp <= 0 || d.rounds.length >= DUEL_ROUNDS) {
      d.over = true;
      const gap = a.hp - b.hp;
      d.win = (a.hp <= 0 || b.hp <= 0) ? (gap > 0 ? 'a' : gap < 0 ? 'b' : null) : Math.abs(gap) < 12 ? null : gap > 0 ? 'a' : 'b';
    }
    return R;
  };
  C.duelFlee = function (d) { d.over = true; d.win = 'b'; d.fled = true; return d; };
  C.duelAuto = function (s, d) { while (!d.over) C.duelRound(s, d, C.duelThink(s, d.a, d.b), C.duelThink(s, d.b, d.a)); return d; };
  C.duelEnd = function (s, d) {
    const ua = s.units.find(x => x.id === d.a.unit), ub = s.units.find(x => x.id === d.b.unit);
    const na = s.officers[d.a.o].name, nb = s.officers[d.b.o].name;
    let msg;
    if (!d.win) { msg = `單挑！${na}與${nb}大戰 ${d.rounds.length} 合，不分勝負。`; }
    else {
      const [W, L, uw, ul] = d.win === 'a' ? [na, nb, ua, ub] : [nb, na, ub, ua];
      const loser = s.officers[(d.win === 'a' ? d.b : d.a).o];
      uw.spirit = Math.min(100, uw.spirit + 25);
      if (d.fled) { ul.spirit = Math.max(0, ul.spirit - 40); ul.troops -= Math.round(ul.troops * 0.05); msg = `單挑！${L}不敵${W}，撥馬而走。`; }
      else {
        ul.spirit = 0; ul.troops -= Math.round(ul.troops * 0.1);
        if ((d.win === 'a' ? d.b : d.a).hp <= 0) loser.hurt = 3;
        msg = `單挑！${W}擊敗${L}${loser.hurt ? `，${L}負傷` : ''}！`;
      }
    }
    C.log(s, msg, d.win === 'b' ? d.b.f : d.a.f);
    emit({ t: 'duel', f: d.a.f, foe: d.b.f, q: ub.q, r: ub.r, a: { o: d.a.o, f: d.a.f }, b: { o: d.b.o, f: d.b.f }, rounds: d.rounds, win: d.win, msg, left: { [ua.id]: ua.troops, [ub.id]: ub.troops } });
    d.msg = msg; return d;
  };
  // 單挑中途離開（關閉或重載網頁）：重開時視為撤退
  C.duelAbandon = function (s) {
    if (!s.duel) return null;
    const [u, enemy] = s.duel.map(id => s.units.find(x => x.id === id)); delete s.duel;
    if (!u || !enemy || !C.duelist(s, u) || !C.duelist(s, enemy)) return null;
    return C.duelEnd(s, C.duelFlee(C.duelNew(s, u, enemy))).msg;
  };
  C.dareChance = function (s, u, enemy) {
    const a = C.duelist(s, u), b = C.duelist(s, enemy);
    if (!a || !b) return 0;
    return clamp(0.6 + (b.war - a.war) / 60 + (b.skill === '猛將' ? 0.2 : 0), 0.1, 0.95);
  };
  // 叫陣：對手可能拒戰；拒戰則對方士氣受挫，我方仍可攻擊
  C.dare = function (s, u, q, r) {
    if (u.acted || u.stun) return fail('此部隊本月已行動');
    if (u.dared) return fail('本月已叫陣過');
    if (u.spirit < C.DARE_COST) return fail('氣力不足');
    const enemy = C.unitAt(s, q, r);
    if (!enemy || enemy.f === u.f || C.dist(u, enemy) !== 1) return fail('單挑需與敵軍相鄰');
    const a = C.duelist(s, u), b = C.duelist(s, enemy);
    if (!a) return fail('我方將領負傷，無法單挑');
    if (!b) return fail('敵將負傷，不會應戰');
    u.spirit -= C.DARE_COST; u.dared = true;
    if (C.rand(s) < C.dareChance(s, u, enemy)) { u.acted = true; u.moved = true; return { ok: true, msg: `${b.name}應戰！`, accepted: true, enemy }; }
    enemy.spirit = Math.max(0, enemy.spirit - 15);
    const msg = `${a.name}叫陣，${b.name}拒不應戰。`;
    C.log(s, msg, u.f);
    emit({ t: 'refuse', f: u.f, foe: enemy.f, q, r });
    return { ok: true, msg, accepted: false };
  };
  C.duelOdds = function (s, u, enemy) {
    const t = { seed: 4242, officers: s.officers }; let w = 0; const N = 80;
    for (let i = 0; i < N; i++) { const d = C.duelAuto(t, C.duelNew(t, u, enemy)); w += d.win === 'a' ? 1 : 0; }
    return w / N;
  };

  C.forecast = function (s, u, q, r, kind) {
    const hook = C.onEvent; C.onEvent = null;
    try {
      const t = JSON.parse(JSON.stringify(s)); t.seed = 977;
      const res = C.attack(t, t.units.find(x => x.id === u.id), q, r, kind, true);
      if (!res.ok) return null;
      const sum = (a, b) => res.events.filter(e => e.n && e.q === a && e.r === b).reduce((n, e) => n + e.n, 0);
      return { deal: sum(q, r), take: sum(u.q, u.r), captured: !!res.captured };
    } finally { C.onEvent = hook; }
  };

  // 舊存檔換上新地圖：城池依序對應到新地點，野外部隊全數回城
  C.upgrade = function (s) {
    if (s.mv === 4) return s;
    s.officers.forEach((o, i) => { [o.name, o.lead, o.war, o.int, o.pol, o.skill] = D.OFFICERS[i]; });
    if (s.mv === 3) { s.mv = 4; return s; }
    s.map = C.buildMap(); s.mv = 4; s.fires = [];
    s.cities.forEach((c, i) => { [c.name, c.q, c.r] = D.CITIES[i]; });
    s.units.slice().forEach(u => {
      const home = s.cities.filter(c => c.f === u.f).sort((a, b) => C.dist(a, u) - C.dist(b, u))[0];
      if (home) C.enter(s, u, home); else C.destroyUnit(s, u, 'n');
    });
    return s;
  };

  C.SCHEMES = {
    fire: { name: '火計', cost: 30, range: 2, desc: '焚燒敵軍，火勢延續兩個月' },
    confuse: { name: '擾亂', cost: 30, range: 2, desc: '使敵軍下回合無法行動' },
    rally: { name: '鼓舞', cost: 15, range: 0, desc: '自身與鄰近友軍氣力 +25' },
  };
  C.schemeChance = function (s, u, enemy, kind) {
    const a = C.best(s, u.officers, 'int'), b = C.best(s, enemy.officers, 'int');
    let p = 0.45 + (a - b) / 100;
    if (C.hasSkill(s, u.officers, '鬼謀')) p += 0.2;
    if (kind === 'fire') { if (C.hasSkill(s, u.officers, '火神')) p += 0.25; if (s.map[enemy.r][enemy.q] === 'r') p = 0; else if (s.map[enemy.r][enemy.q] === 'f') p += 0.15; }
    return clamp(p, 0, 0.95);
  };
  function burn(s, u, mult) {
    const n = Math.min(u.troops, Math.round((250 + u.troops * 0.08) * mult));
    u.troops -= n; return n;
  }
  C.scheme = function (s, u, kind, q, r) {
    const S = C.SCHEMES[kind];
    if (u.acted || u.stun) return fail('此部隊本月已行動');
    if (u.spirit < S.cost) return fail('氣力不足');
    const name = C.leader(s, u).name;
    if (kind === 'rally') {
      u.spirit -= S.cost;
      s.units.filter(a => a.f === u.f && C.dist(a, u) <= 1).forEach(a => { a.spirit = Math.min(100, a.spirit + 25); });
      u.acted = true; C.log(s, `${name}隊鼓舞士氣。`, u.f);
      emit({ t: 'scheme', id: u.id, f: u.f, foe: u.f, kind, name: S.name, lead: u.officers[0], q: u.q, r: u.r, ok: true, hits: [{ q: u.q, r: u.r, duel: '士氣大振' }], left: {} });
      return done('士氣大振！');
    }
    const enemy = C.unitAt(s, q, r);
    if (!enemy || enemy.f === u.f || C.dist(u, enemy) > S.range) return fail('沒有可施計的目標');
    const p = C.schemeChance(s, u, enemy, kind);
    u.spirit -= S.cost; u.acted = true; u.moved = true;
    const ev = emit({ t: 'scheme', id: u.id, f: u.f, foe: enemy.f, kind, name: S.name, lead: u.officers[0], q, r, ok: false, hits: [{ q, r, duel: '識破！' }], left: {} });
    if (C.rand(s) >= p) { C.log(s, `${name}的${S.name}被識破。`, u.f); return { ok: true, msg: `${S.name}失敗`, events: [{ q, r, duel: '識破！' }] }; }
    ev.ok = true;
    if (kind === 'confuse') { ev.hits = [{ q, r, duel: '混亂！' }]; enemy.stun = 1; C.log(s, `${name}擾亂${C.leader(s, enemy).name}隊！`, u.f); return { ok: true, msg: '擾亂成功', events: [{ q, r, duel: '混亂！' }] }; }
    const mult = C.hasSkill(s, u.officers, '火神') ? 1.6 : 1;
    const n = burn(s, enemy, mult * 1.4);
    ev.hits = [{ q, r, n }]; ev.left[enemy.id] = enemy.troops;
    s.fires.push({ q, r, turns: 2, mult, f: u.f });
    C.log(s, `${name}施展火計，${C.leader(s, enemy).name}隊 -${n}！`, u.f);
    if (enemy.troops <= 0) C.destroyUnit(s, enemy, u.f);
    return { ok: true, msg: '火計成功', events: [{ q, r, n }] };
  };

  /* ---------- 月末結算 ---------- */
  C.endMonth = function (s) {
    s.fires.forEach(f => {
      const u = C.unitAt(s, f.q, f.r);
      if (u && u.f !== f.f) { const n = burn(s, u, f.mult); emit({ t: 'burn', id: u.id, f: f.f, foe: u.f, q: u.q, r: u.r, hits: [{ q: u.q, r: u.r, n }], left: { [u.id]: Math.max(0, u.troops) } }); C.log(s, `${C.leader(s, u).name}隊受火勢所困 -${n}。`, f.f); if (u.troops <= 0) C.destroyUnit(s, u, f.f); }
      f.turns--;
    });
    s.fires = s.fires.filter(f => f.turns > 0);
    for (const u of s.units.slice()) {
      // 兵糧剛好吃完的當月仍算吃飽，不足時才逃散
      const need = Math.round(u.troops * 0.2), hungry = u.food < need;
      u.food = Math.max(0, u.food - need);
      if (hungry) { u.troops -= Math.round(u.troops * 0.15) + 200; C.log(s, `${C.leader(s, u).name}隊斷糧，士卒逃散。`, u.f); }
      if (u.troops <= 0) { C.destroyUnit(s, u, 'n'); continue; }
      u.moved = false; u.acted = false; u.dared = false;
      u.spirit = Math.min(100, u.spirit + 8);
    }
    for (const c of s.cities) {
      const inc = C.income(s, c);
      if (c.f !== 'n') { c.gold += inc.gold; c.food += inc.food; }
      else { c.troops = Math.max(c.troops, Math.min(6000, c.troops + 120)); c.food = Math.max(c.food, 8000); c.wall = Math.min(c.wallMax, c.wall + 80); }
      c.food -= inc.upkeep;
      if (c.food < 0) { c.food = 0; c.troops = Math.round(c.troops * 0.85); c.order = clamp(c.order - 10, 0, 100); }
      c.wall = Math.min(c.wallMax, c.wall + 60);
      c.order = clamp(c.order + 2, 0, 100);
    }
    s.officers.forEach(o => { o.done = false; if (o.hurt) o.hurt--; });
    s.turn++;
    if (s.turn % 3 === 0 && C.rand(s) < 0.6) {
      const c = s.cities[Math.floor(C.rand(s) * s.cities.length)], e = Math.floor(C.rand(s) * 3);
      if (e === 0) { c.food += 6000; C.log(s, `${c.name}大豐收，糧 +6000。`); }
      else if (e === 1) { c.food = Math.round(c.food * 0.7); C.log(s, `${c.name}遭蝗災，存糧受損。`); }
      else { c.troops = Math.round(c.troops * 0.9); c.order = clamp(c.order - 10, 0, 100); C.log(s, `${c.name}疫病流行。`); }
    }
    C.checkEnd(s);
  };

  root.Core = C;
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
