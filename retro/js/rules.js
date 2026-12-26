// 戰鬥與成長規則（不依賴 DOM，可用 Node 執行模擬）
'use strict';
if (typeof require !== 'undefined' && typeof CHARS === 'undefined') Object.assign(globalThis, require('./data.js'));

const R = {
  rand: Math.random,
  need: lv => Math.round(40 + 22 * lv ** 1.5),
  maxTp: (c, lv) => Math.round(CHARS[c].hp * (300 + 85 * lv)),
  stat: (k, lv) => k * (9 + 2.1 * lv),
  maxSp: lv => 14 + lv * 3,
  hero(p, lv) { // p：{id,tp,w,a}
    const c = CHARS[p.id];
    return { ref: p, id: p.id, side: 0, n: c.n, look: c.look, lv, max: R.maxTp(p.id, lv), tp: p.tp, str: R.stat(c.str, lv), int: R.stat(c.int, lv), agi: R.stat(c.agi, lv),
      atk: WEAPONS[p.w].v, def: ARMORS[p.a].v, hum: 1, st: {}, sk: c.sk.filter(s => s[1] <= lv).map(s => s[0]) };
  },
  foe(id, lv) {
    const f = FOES[id], k = f.k, max = Math.round((180 + 74 * lv) * k * (f.hp || 1));
    return { id, side: 1, n: f.n, look: f.look, lv, max, tp: max, str: R.stat(k * .92, lv), int: R.stat(k * .8, lv), agi: R.stat(f.agi, lv), atk: (2 + lv * 2.0) * k, def: (1 + lv * 1.05) * (f.def || 1),
      hum: f.hum || f.noble, noble: f.noble, boss: f.boss, weak: f.weak, cast: f.cast, st: {}, sk: [], xp: Math.round((8 + 4 * lv) * k * (f.boss ? 7 : 1)), gold: Math.round((9 + 2.3 * lv) * k * (f.boss ? 6 : f.hum ? 1 : .6)) };
  },
  battle: (allies, foes, form, sp) => ({ a: allies, f: foes, form: [form, FORM_KEYS[R.rand() * 3 | 0]], sp, round: 1, vol: 0 }),
  edge(b, side) { // 陣形：1 優勢、-1 劣勢、0 平手
    const m = b.form[side], o = b.form[1 - side];
    return FORMS[m].beats === o ? 1 : FORMS[o].beats === m ? -1 : 0;
  },
  live: l => l.filter(u => u.tp > 0),
  side: (b, s) => (s ? b.f : b.a),
  agi: (b, u) => u.agi * (b.form[u.side] === 'wing' ? 1.3 : 1) * (.8 + R.rand() * .4),
  hurt(b, u, t, power, armorK, el) {
    const e = [.8, 1, 1.25][R.edge(b, u.side) + 1];
    let d = power * 4.6 * (70 / (70 + t.def * armorK * 2.2)) * e * (.9 + R.rand() * .2);
    if (b.form[u.side] === 'wedge') d *= 1.1;
    if (b.form[t.side] === 'round') d *= .9;
    if (t.st.def) d *= .62; if (t.guard) d *= .5;
    const weak = el && t.weak === el; if (weak) d *= 1.5;
    d = Math.max(1, Math.min(t.tp, Math.round(d))); t.tp -= d;
    return { t: 'hit', to: t, d, el, weak, dead: t.tp <= 0 };
  },
  // cmd：{k:'atk'|'sk'|'item'|'guard'|'persuade', to, s}
  act(b, u, cmd) {
    const ev = []; if (u.tp <= 0) return ev;
    const foes = R.live(R.side(b, 1 - u.side)), mates = R.live(R.side(b, u.side)); if (!foes.length) return ev;
    u.guard = 0;
    if (u.st.daze) { ev.push({ t: 'msg', m: u.n + '軍心大亂，無法行動' }); return ev; }
    const morale = .45 + .55 * u.tp / u.max; let to = cmd.to && cmd.to.tp > 0 ? cmd.to : null;
    if (cmd.k === 'guard') { u.guard = 1; ev.push({ t: 'msg', m: u.n + '結盾固守' }); return ev; }
    if (cmd.k === 'atk') {
      to ??= foes[R.rand() * foes.length | 0]; const crit = R.rand() < .07 + (u.agi > to.agi * 1.4 ? .06 : 0);
      ev.push({ t: 'atk', from: u, to, m: u.n + (crit ? '抓住破綻，猛攻！' : '發動攻擊') });
      ev.push(R.hurt(b, u, to, (u.str + u.atk) * morale * (u.st.atk ? 1.45 : 1) * (crit ? 1.7 : 1), crit ? .5 : 1)); return ev;
    }
    if (cmd.k === 'persuade') {
      to ??= foes[0]; ev.push({ t: 'atk', soft: 1, from: u, to, m: u.n + '向' + to.n + '喊話勸降' });
      if (to.boss || to.noble || !to.hum) { ev.push({ t: 'msg', m: to.hum || to.boss ? to.n + '不為所動' : '……野獸聽不懂' }); return ev; }
      const p = to.tp / to.max > .5 ? .06 : Math.min(.9, .3 + (.5 - to.tp / to.max) * 1.3 + (u.int - to.int) / 120);
      if (R.rand() < p) { const n = to.tp; to.tp = 0; to.surr = 1; b.vol += n; ev.push({ t: 'surr', to, d: n, m: to.n + '放下兵器，' + n + '人歸降！' }); }
      else ev.push({ t: 'msg', m: to.n + '拒絕投降' });
      return ev;
    }
    const s = cmd.k === 'item' ? { oil: { n: '猛火油', k: 'dmg', el: 'fire', all: 1, item: 1 }, herb: { n: '金創藥', k: 'heal', p: .4, item: 1 }, banner: { n: '聚義旗', k: 'heal', p: .4, all: 1, item: 1 }, scroll: { n: '策囊', k: 'sp', item: 1 } }[cmd.s] : SKILLS[cmd.s];
    if (u.side === 0 && !s.item) { if (b.sp < s.c) { ev.push({ t: 'msg', m: '策力不足！' }); return ev; } b.sp -= s.c; }
    ev.push({ t: 'cast', from: u, s, m: u.n + (s.item ? '使用' : '施展') + '「' + s.n + '」' });
    if (s.k === 'dmg') {
      const pw = s.item ? 14 + u.lv * 2.4 : (u.int * 1.35 + 5) * s.p * (.7 + .3 * morale);
      for (const t of s.all ? foes : [to ?? foes[R.rand() * foes.length | 0]]) ev.push(R.hurt(b, u, t, pw, .45, s.el));
    } else if (s.k === 'heal') {
      for (const t of s.all ? mates : [to ?? u]) { const n = Math.min(t.max - t.tp, Math.round(t.max * s.p + (s.item ? 0 : u.int * 2))); t.tp += n; ev.push({ t: 'heal', to: t, d: n }); }
    } else if (s.k === 'daze') {
      const t = to ?? foes[R.rand() * foes.length | 0], ok = R.rand() < Math.max(.12, Math.min(.85, (t.boss ? .35 : .65) + (u.int - t.int) / 90)) && !t.st.daze;
      if (ok) t.st.daze = t.boss ? 1 : 2; ev.push(ok ? { t: 'daze', to: t, m: t.n + '陷入混亂' } : { t: 'msg', m: t.n + '識破了計謀' });
    } else if (s.k === 'buff') { for (const t of mates) t.st[s.b] = 4; ev.push({ t: 'buff', l: mates, b: s.b }); }
    else if (s.k === 'sp') { b.sp += 15; ev.push({ t: 'msg', m: '策力回復了' }); }
    return ev;
  },
  foeCmd(b, u) {
    if (u.cast && R.rand() < (u.boss ? .38 : .3)) {
      let s = u.cast[R.rand() * u.cast.length | 0];
      if (SKILLS[s].k === 'heal' && u.tp > u.max * .6 || SKILLS[s].b && u.st[SKILLS[s].b]) return { k: 'atk' };
      return { k: 'sk', s, to: SKILLS[s].k === 'heal' ? u : null };
    }
    return { k: 'atk' };
  },
  order: (b, cmds) => [...R.live(b.a).map(u => [u, cmds.get(u) || { k: 'atk' }]), ...R.live(b.f).map(u => [u, null])].map(x => [R.agi(b, x[0]) + (x[1]?.k === 'guard' ? 999 : 0), ...x]).sort((p, q) => q[0] - p[0]).map(x => x.slice(1)),
  endRound(b) {
    for (const u of [...b.a, ...b.f]) { u.guard = 0; for (const k in u.st) if (u.st[k] > 0) u.st[k]--; }
    b.round++; let changed = false;
    if (b.round % 3 === 0 || (R.live(b.f).some(u => u.boss) && R.rand() < .3)) { const o = b.form[1]; b.form[1] = FORM_KEYS[R.rand() * 3 | 0]; changed = o !== b.form[1]; }
    return changed;
  },
  reward: b => ({ xp: b.f.reduce((s, u) => s + u.xp, 0), gold: b.f.reduce((s, u) => s + u.gold, 0), vol: b.vol }),
};
if (typeof module !== 'undefined') module.exports = R;
