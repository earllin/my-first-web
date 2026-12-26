// 霧海燈誓：規則引擎。狀態為純 JSON，不依賴 DOM，可用 Node 執行。
var CORE = (function (D) {
  const { CLS, SKILL, HERO, TER, ITEM, CH, STATS } = D;
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---- 角色 ----
  function st(u, k) {
    const src = u.hero ? HERO[u.hero] : CLS[u.cls], i = STATS.indexOf(k);
    let v = src.b[i] + src.g[i] * (u.lv - 1);
    if (u.promo) v += D.PROMO[k];
    if (!u.hero && u.diff) { if (k === 'hp') v *= [0, .85, 1, 1.2][u.diff]; if (k === 'atk') v += [0, -1, 0, 2][u.diff]; }
    return Math.floor(v);
  }
  const mov = u => CLS[u.cls].mov + (u.promo ? 1 : 0);
  const might = u => (u.hero ? 3 + u.wlv : 2);
  const className = u => (u.promo ? CLS[u.cls].up : CLS[u.cls].name);
  const skills = u => (u.hero ? HERO[u.hero].sk.slice(0, u.promo ? 2 : 1) : CLS[u.cls].sk || []);
  function newHero(key) {
    const h = HERO[key], u = { id: key, hero: key, name: h.name, cls: h.cls, look: key, side: 'p', lv: h.lv, exp: 0, wlv: 0, promo: 0, lead: h.lead || 0, cd: [0, 0] };
    u.hp = st(u, 'hp');
    return u;
  }
  function newGame(diff) {
    return { ch: 0, diff: diff || 2, gold: 200, bag: { salve: 3, tonic: 0, shell: 0, crystal: 0 }, roster: ['luoxi', 'shidun', 'fengke', 'hemian'].map(newHero), done: 0 };
  }

  // ---- 開戰 ----
  function foe(G, f) {
    const o = f[5] || {}, u = Object.assign({ id: 'e' + G.nid++, cls: f[0], name: CLS[f[0]].name, look: f[0], side: 'e', lv: f[1], x: f[2], y: f[3], ai: f[4], cd: [0, 0], diff: G.diff }, o);
    u.hp = st(u, 'hp');
    return u;
  }
  function startBattle(C) {
    const c = CH[C.ch];
    (c.join || []).forEach(k => { if (!C.roster.some(u => u.hero === k)) C.roster.push(newHero(k)); });
    const G = { ch: C.ch, diff: C.diff, turn: 1, side: 'p', W: c.map[0].length, H: c.map.length, map: c.map.map(r => r.split('')), units: [], nid: 1, gold: C.gold, bag: Object.assign({}, C.bag), rng: (Math.random() * 1e9) | 0, over: null, fallen: [] };
    C.roster.forEach((h, i) => {
      const p = c.start[i]; if (!p) return;
      const u = Object.assign({}, h, { x: p[0], y: p[1], cd: [0, 0], acted: 0, buff: null }); u.hp = st(u, 'hp'); G.units.push(u);
    });
    c.foes.forEach(f => G.units.push(foe(G, f)));
    if (c.hero_foe && !C.roster.some(u => u.hero === c.hero_foe[0])) {
      const q = c.hero_foe; G.units.push(Object.assign(newHero(q[0]), { side: 'e', x: q[1], y: q[2], ai: q[3], recruit: 1 }));
    }
    return G;
  }
  // 戰後把成長帶回營地
  function finish(C, G) {
    const c = CH[C.ch];
    C.gold = G.gold + c.gold; C.bag = G.bag; C.bag.crystal += c.crystal || 0;
    const all = G.units.concat(G.fallen).filter(u => u.hero && u.side === 'p');
    C.roster = C.roster.map(h => all.find(u => u.hero === h.hero) || h);
    all.forEach(u => { if (!C.roster.some(h => h.hero === u.hero)) C.roster.push(u); });
    C.roster.forEach(u => { u.hp = st(u, 'hp'); u.buff = null; u.acted = 0; });
    C.ch++; if (C.ch >= CH.length) C.done = 1;
  }

  // ---- 地圖 ----
  const rnd = G => { let t = G.rng = (G.rng + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const inb = (G, x, y) => x >= 0 && y >= 0 && x < G.W && y < G.H;
  const ter = (G, x, y) => TER[G.map[y][x]];
  const at = (G, x, y) => G.units.find(u => u.x === x && u.y === y);
  const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const cost = (G, u, x, y) => { const t = ter(G, x, y); return t.wall ? 99 : CLS[u.cls].fly ? 1 : t.cost; };
  // 移動範圍：回傳 Map，鍵 y*W+x，值 {x,y,d,from,stop}
  function reach(G, u) {
    const R = new Map(), m = mov(u), Q = [{ x: u.x, y: u.y, d: 0, from: null }];
    while (Q.length) {
      Q.sort((a, b) => a.d - b.d); const n = Q.shift(), k = n.y * G.W + n.x;
      if (R.has(k)) continue;
      const o = at(G, n.x, n.y); n.stop = !o || o === u; R.set(k, n);
      for (const [dx, dy] of DIR) {
        const x = n.x + dx, y = n.y + dy; if (!inb(G, x, y) || R.has(y * G.W + x)) continue;
        const d = n.d + cost(G, u, x, y), b = at(G, x, y);
        if (d <= m && !(b && b.side !== u.side)) Q.push({ x, y, d, from: k });
      }
    }
    return R;
  }
  function pathTo(G, R, x, y) {
    const p = []; let n = R.get(y * G.W + x);
    while (n) { p.unshift([n.x, n.y]); n = n.from == null ? null : R.get(n.from); }
    return p;
  }
  // 從目標往外的距離場，忽略單位
  function field(G, u, tx, ty) {
    const F = new Array(G.W * G.H).fill(999), Q = [[tx, ty]]; F[ty * G.W + tx] = 0;
    while (Q.length) {
      const [x, y] = Q.shift(), c = x === tx && y === ty ? 1 : cost(G, u, x, y);
      for (const [dx, dy] of DIR) {
        const a = x + dx, b = y + dy; if (!inb(G, a, b) || cost(G, u, a, b) > 9) continue;
        const d = F[y * G.W + x] + c; if (d < F[b * G.W + a]) { F[b * G.W + a] = d; Q.push([a, b]); }
      }
    }
    return F;
  }
  function lamps(G, ch) { const o = []; G.map.forEach((r, y) => r.forEach((c, x) => { if (c === 'l' || c === 'L') { if (!ch || c === ch) o.push({ x, y, on: c === 'l' }); } })); return o; }
  const LIGHT = 3;
  const lit = (G, x, y) => lamps(G, 'l').some(l => Math.abs(l.x - x) + Math.abs(l.y - y) <= LIGHT);

  // ---- 戰鬥 ----
  const tri = (a, b) => (D.TRI[a] === b ? 1 : D.TRI[b] === a ? -1 : 0);
  const inRange = (r, d) => d >= r[0] && d <= r[1];
  function calc(G, a, d, sk) {
    const A = CLS[a.cls], B = CLS[d.cls], mag = sk && sk.mag != null ? sk.mag : A.mag, t = tri(A.wt, B.wt);
    const T = B.fly ? { def: 0, avo: 0 } : ter(G, d.x, d.y), buf = d.buff || {};
    let atk = (st(a, 'atk') + might(a)) * (sk && sk.mult || 1), df = st(d, mag ? 'res' : 'def') + (buf[mag ? 'res' : 'def'] || 0) + T.def;
    if (sk && sk.pierce) df = Math.floor(df / 2);
    if (A.wt === 'bow' && B.fly) atk *= 1.5;
    const dmg = Math.max(1, Math.round(atk - df + t * 2));
    let hit = 80 + st(a, 'skl') * 2 - st(d, 'spd') * 1.6 - T.avo - (buf.avo || 0) + t * 12;
    if (a.side === 'p' && lit(G, a.x, a.y)) hit += 12;
    if (d.side === 'p' && lit(G, d.x, d.y)) hit -= 12;
    hit = sk && sk.sure ? 100 : Math.round(clamp(hit, 15, 100));
    const crit = Math.round(clamp(st(a, 'skl') / 2 + (sk && sk.crit || 0), 0, 100));
    return { dmg, hit, crit, n: !sk && st(a, 'spd') - st(d, 'spd') >= 4 ? 2 : 1, tri: t };
  }
  const canHit = (a, d) => inRange(CLS[a.cls].rng, dist(a, d));
  function forecast(G, a, d, sk) { return { a: calc(G, a, d, sk), d: !sk && canHit(d, a) ? calc(G, d, a) : null }; }

  function strike(G, a, d, sk, ev) {
    const f = calc(G, a, d, sk), hit = rnd(G) * 100 < f.hit, crit = hit && rnd(G) * 100 < f.crit, dmg = hit ? (crit ? Math.round(f.dmg * 1.8) : f.dmg) : 0;
    d.hp = Math.max(0, d.hp - dmg);
    ev.push({ t: 'strike', a: a.id, d: d.id, dmg, hit, crit, hp: d.hp });
    return dmg;
  }
  function giveExp(G, u, n, ev) {
    if (!u.hero || u.side !== 'p' || u.hp <= 0) return;
    n = Math.round(clamp(n, 1, 100)); u.exp += n; ev.push({ t: 'exp', u: u.id, n });
    while (u.exp >= 100) {
      u.exp -= 100; const old = STATS.map(k => st(u, k)); u.lv++; const now = STATS.map(k => st(u, k));
      u.hp += now[0] - old[0]; ev.push({ t: 'level', u: u.id, lv: u.lv, old, now });
    }
  }
  // 清理倒下的單位並結算經驗
  function settle(G, u, foes, ev) {
    let xp = 0;
    foes.forEach(d => {
      const gap = d.lv - u.lv; xp += clamp(12 + gap * 3, 3, 30);
      if (d.hp <= 0 && d.side === 'e' && u.side === 'p') xp += clamp(30 + gap * 6, 8, 60) + (d.boss ? 40 : 0);
    });
    foes.concat(u).forEach(d => { if (d.hp <= 0) kill(G, d, ev); });
    if (u.side === 'p') giveExp(G, u, xp, ev);
    else foes.forEach(d => giveExp(G, d, 6, ev));
  }
  function kill(G, d, ev) {
    if (CLS[d.cls].next) {
      d.cls = CLS[d.cls].next; d.look = d.cls; d.name = CLS[d.cls].name; d.hp = st(d, 'hp'); d.cd = [0, 0]; d.ai = 'rush';
      ev.push({ t: 'phase', u: d.id }); return;
    }
    G.units = G.units.filter(u => u !== d);
    ev.push({ t: 'die', u: d.id, name: d.name, side: d.side, look: d.look, x: d.x, y: d.y });
    if (d.hero) { if (d.side === 'p') { G.fallen.push(d); } }
    else { const g = 30 + d.lv * 12 + (d.boss ? 200 : 0); G.gold += g; ev.push({ t: 'gold', n: g }); if (d.drop) { G.bag[d.drop]++; ev.push({ t: 'item', k: d.drop }); } }
  }
  function attack(G, a, d) {
    const ev = [{ t: 'duel', a: a.id, d: d.id }], f = forecast(G, a, d);
    strike(G, a, d, null, ev);
    if (d.hp > 0 && f.d) strike(G, d, a, null, ev);
    if (a.hp > 0 && d.hp > 0 && f.a.n > 1) strike(G, a, d, null, ev);
    if (a.hp > 0 && d.hp > 0 && f.d && f.d.n > 1) strike(G, d, a, null, ev);
    ev.push({ t: 'duelEnd' });
    settle(G, a, [d], ev);
    return done(G, a, ev);
  }
  const healAmt = (u, s) => s.heal + Math.floor(st(u, 'atk') * .8);
  const area = (s, x, y, u) => dist(u, { x, y }) <= s.area;
  function skillTargets(G, u, s, x, y) {
    if (s.self) return [u];
    if (s.heal) return G.units.filter(o => o.side === u.side && area(s, x, y, o) && o.hp < st(o, 'hp'));
    return G.units.filter(o => o.side !== u.side && area(s, x, y, o));
  }
  function useSkill(G, u, i, x, y) {
    const s = SKILL[skills(u)[i]], T = skillTargets(G, u, s, x, y), ev = [{ t: 'skill', u: u.id, k: skills(u)[i], x, y, targets: T.map(o => o.id) }];
    u.cd[i] = s.cd;
    if (s.self) { u.buff = Object.assign({}, s.self); giveExp(G, u, 8, ev); return done(G, u, ev); }
    const mend = (o, n) => { const h = Math.min(n, st(o, 'hp') - o.hp); if (h > 0) { o.hp += h; ev.push({ t: 'heal', u: o.id, n: h, hp: o.hp }); } };
    if (s.heal) { T.forEach(o => mend(o, healAmt(u, s))); giveExp(G, u, 14 + T.length * 5, ev); return done(G, u, ev); }
    T.forEach(o => strike(G, u, o, s, ev));
    if (s.healToo) G.units.filter(o => o.side === u.side && area(s, x, y, o)).forEach(o => mend(o, s.healToo));
    settle(G, u, T, ev);
    return done(G, u, ev);
  }
  function useItem(G, u, k) {
    const it = ITEM[k], ev = []; G.bag[k]--;
    ev.push({ t: 'use', u: u.id, k });
    if (it.heal) { const h = Math.min(it.heal, st(u, 'hp') - u.hp); u.hp += h; ev.push({ t: 'heal', u: u.id, n: h, hp: u.hp }); }
    if (it.buff) u.buff = Object.assign({}, it.buff);
    return done(G, u, ev);
  }
  const nearLamp = (G, u, ch) => lamps(G, ch).find(l => dist(l, u) === 1);
  function toggleLamp(G, u, l) {
    const on = u.side === 'p', ev = [{ t: 'lamp', u: u.id, x: l.x, y: l.y, on }];
    G.map[l.y][l.x] = on ? 'l' : 'L'; giveExp(G, u, 15, ev);
    return done(G, u, ev);
  }
  function openLoot(G, u) {
    const L = CH[G.ch].loot[u.x + ',' + u.y], ev = [];
    G.map[u.y][u.x] = G.map[u.y][u.x] === 'v' ? 'u' : 'o'; G.bag[L[0]]++;
    ev.push({ t: 'loot', u: u.id, text: L[1], k: L[0] });
    return done(G, u, ev);
  }
  function recruit(G, u, d) {
    d.side = 'p'; d.recruit = 0; d.acted = 1; d.ai = null; const ev = [{ t: 'recruit', u: u.id, d: d.id }]; giveExp(G, u, 30, ev);
    return done(G, u, ev);
  }
  const wait = (G, u) => done(G, u, []);
  // 此刻可用的行動
  function options(G, u) {
    const foes = G.units.filter(o => o.side !== u.side), o = { attack: foes.filter(f => canHit(u, f)), skills: [] };
    skills(u).forEach((k, i) => {
      const s = SKILL[k]; let cells = [];
      if (s.self || s.rng[1] === 0) { if (skillTargets(G, u, s, u.x, u.y).length) cells = [{ x: u.x, y: u.y }]; }
      else for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (inRange(s.rng, dist(u, { x, y })) && skillTargets(G, u, s, x, y).length) cells.push({ x, y });
      o.skills.push({ i, k, s, cd: u.cd[i], cells });
    });
    if (u.side === 'p') {
      o.lamp = nearLamp(G, u, 'L');
      const c = G.map[u.y][u.x]; o.loot = c === 'v' ? '訪問' : c === 'c' ? '開箱' : null;
      o.recruit = u.lead ? foes.find(f => f.recruit && dist(f, u) === 1) : null;
    }
    return o;
  }

  function done(G, u, ev) { u.acted = 1; const r = check(G); if (r) ev.push({ t: 'over', r }); return ev; }
  function check(G) {
    if (G.over) return G.over;
    const c = CH[G.ch], lead = G.units.find(u => u.lead);
    let r = null;
    if (!lead) r = 'lose';
    else if (c.obj === 'rout') r = G.units.some(u => u.side === 'e') || c.waves.some(w => w[0] >= G.turn) ? null : 'win';
    else if (c.obj === 'boss') r = G.units.some(u => u.boss) ? null : 'win';
    else if (c.obj === 'reach') r = lead.x === c.exit[0] && lead.y === c.exit[1] && lead.acted ? 'win' : null;
    else if (c.obj === 'lamps') r = lamps(G, 'L').length ? null : 'win';
    return G.over = r;
  }

  // ---- 回合 ----
  function beginSide(G, side) {
    const ev = [];
    if (side === 'p') {
      const w = CH[G.ch].waves.find(w => w[0] === G.turn);
      if (w) w.slice(1).forEach(f => { if (!at(G, f[2], f[3])) { const u = foe(G, f); G.units.push(u); ev.push({ t: 'spawn', u: u.id }); } });
      G.turn++;
    }
    G.side = side;
    G.units.forEach(u => {
      if (u.side !== side) return;
      u.acted = 0; u.buff = null; u.cd = u.cd.map(c => Math.max(0, c - 1));
      const T = ter(G, u.x, u.y), m = st(u, 'hp'); let h = T.heal ? .2 : 0; if (side === 'p' && lit(G, u.x, u.y)) h += .08;
      const n = Math.min(m - u.hp, Math.ceil(m * h)); if (n > 0) { u.hp += n; ev.push({ t: 'heal', u: u.id, n, hp: u.hp }); }
    });
    return ev;
  }

  // ---- 電腦行動（敵軍與委任共用） ----
  function plan(G, u) {
    const R = reach(G, u), ox = u.x, oy = u.y, foes = G.units.filter(o => o.side !== u.side && !(u.side === 'p' && o.recruit)), hero = u.side === 'p', B = [];
    const tiles = [...R.values()].filter(n => n.stop && (u.ai !== 'hold' || (n.x === ox && n.y === oy)));
    const worth = (o, f) => { const e = Math.min(o.hp, f.dmg * f.n) * f.hit / 100; return e + (f.dmg * f.n >= o.hp ? 18 * f.hit / 100 : 0) + (o.lead ? 2 : 0) + (o.boss ? 2 : 0); };
    for (const n of tiles) {
      u.x = n.x; u.y = n.y;
      const T = ter(G, n.x, n.y), base = (CLS[u.cls].fly ? 0 : T.def + T.avo / 10) - n.d * .05 + (hero && lit(G, n.x, n.y) ? 2 : 0);
      for (const o of foes) if (canHit(u, o)) {
        const f = forecast(G, u, o); let s = worth(o, f.a) + base;
        if (f.d) s -= f.d.dmg * f.d.n * f.d.hit / 100 * (f.a.dmg >= o.hp ? .15 : hero ? .6 : .25);
        B.push({ s, x: n.x, y: n.y, act: 'attack', d: o.id });
      }
      skills(u).forEach((k, i) => {
        const s = SKILL[k]; if (u.cd[i] || s.self) return;
        const aims = s.rng[1] === 0 ? [u] : s.heal ? G.units.filter(o => o.side === u.side) : foes;
        for (const a of aims) {
          const p = a === u ? { x: n.x, y: n.y } : a; if (!inRange(s.rng, dist(u, p))) continue;
          const TT = skillTargets(G, u, s, p.x, p.y).filter(o => !(hero && o.recruit)); if (!TT.length) continue;
          let v = base - 1;
          if (s.heal) TT.forEach(o => { const m = st(o, 'hp') - o.hp; v += m < 6 ? -4 : Math.min(m, healAmt(u, s)) + (o.hp < st(o, 'hp') * .4 ? 14 : 0); });
          else TT.forEach(o => { v += worth(o, calc(G, u, o, s)); });
          if (v > 2) B.push({ s: v, x: n.x, y: n.y, act: 'skill', i, tx: p.x, ty: p.y });
        }
      });
      if (hero) {
        const l = nearLamp(G, u, 'L'); if (l) B.push({ s: (CH[G.ch].obj === 'lamps' ? 22 : 7) + base, x: n.x, y: n.y, act: 'lamp', l });
        const c = G.map[n.y][n.x]; if (c === 'v' || c === 'c') B.push({ s: 9, x: n.x, y: n.y, act: 'loot' });
        const q = u.lead && G.units.find(o => o.recruit && dist(o, u) === 1); if (q) B.push({ s: 60, x: n.x, y: n.y, act: 'recruit', d: q.id });
        if (CH[G.ch].obj === 'reach' && u.lead && n.x === CH[G.ch].exit[0] && n.y === CH[G.ch].exit[1]) B.push({ s: 99, x: n.x, y: n.y, act: 'wait' });
      } else if (CLS[u.cls].snuff) { const l = nearLamp(G, u, 'l'); if (l) B.push({ s: 6, x: n.x, y: n.y, act: 'lamp', l }); }
    }
    u.x = ox; u.y = oy;
    if (hero) { const hurt = u.hp < st(u, 'hp') * .4, k = hurt && (G.bag.salve ? 'salve' : G.bag.tonic ? 'tonic' : null); if (k) B.push({ s: 24, x: ox, y: oy, act: 'item', k }); }
    B.sort((a, b) => b.s - a.s);
    if (B.length && B[0].s > (hero ? 0 : -6)) { if (u.ai === 'guard') u.ai = 'rush'; return B[0]; }
    // 無事可做：前進或待命
    const stay = { x: ox, y: oy, act: 'wait' };
    if (u.ai === 'hold') return stay;
    if (u.ai === 'guard') { if (u.hp < st(u, 'hp') || G.turn > 7) u.ai = 'rush'; else return stay; }
    let goals = foes;
    if (hero) {
      const c = CH[G.ch]; if (c.obj === 'lamps') { const l = lamps(G, 'L'); if (l.length) goals = l; }
      if (u.lead && c.obj === 'reach') { const q = G.units.find(o => o.recruit); goals = [q || { x: c.exit[0], y: c.exit[1] }]; }
      if (skills(u)[0] === 'mend') goals = G.units.filter(o => o.side === 'p' && o !== u);
    }
    let best = null;
    goals.forEach(g => { const F = field(G, u, g.x, g.y); tiles.forEach(n => { const v = F[n.y * G.W + n.x] - (ter(G, n.x, n.y).def) * .1; if (!best || v < best.v) best = { v, x: n.x, y: n.y }; }); });
    return best ? { x: best.x, y: best.y, act: 'wait' } : stay;
  }
  function exec(G, u, p) {
    const by = id => G.units.find(o => o.id === id);
    u.x = p.x; u.y = p.y;
    switch (p.act) {
      case 'attack': return attack(G, u, by(p.d));
      case 'skill': return useSkill(G, u, p.i, p.tx, p.ty);
      case 'lamp': return toggleLamp(G, u, p.l);
      case 'loot': return openLoot(G, u);
      case 'recruit': return recruit(G, u, by(p.d));
      case 'item': return useItem(G, u, p.k);
      default: return wait(G, u);
    }
  }
  // ---- 營地 ----
  const forgeCost = u => 150 + u.wlv * 130;
  const canPromote = (C, u) => !u.promo && u.lv >= 5 && C.bag.crystal > 0;
  function promote(C, u) { C.bag.crystal--; u.promo = 1; u.hp = st(u, 'hp'); }

  return { st, mov, might, className, skills, newGame, newHero, startBattle, finish, reach, pathTo, at, ter, lit, lamps, dist, inRange, canHit, forecast, calc, attack, useSkill, useItem, toggleLamp, openLoot, recruit, wait, options, skillTargets, healAmt, beginSide, plan, exec, check, forgeCost, canPromote, promote, LIGHT };
})(typeof DATA !== 'undefined' ? DATA : require('./data.js'));
if (typeof module !== 'undefined') module.exports = CORE;
