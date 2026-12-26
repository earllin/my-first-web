// 霧海燈誓：程式繪製的美術（小人、立繪、地形、標題）。全部為原創向量圖。
var ART = (function () {
  const PC = {}, P = d => PC[d] || (PC[d] = new Path2D(d));
  const INK = '#17282e';
  const mix = (a, b, t) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = h(a), y = h(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dk = (c, t = .28) => mix(c, '#12232c', t), lt = (c, t = .3) => mix(c, '#fff6e0', t);
  // 填色加描邊
  function F(c, d, fill, line = INK, w = 1.5) { const p = typeof d === 'string' ? P(d) : d; if (fill) { c.fillStyle = fill; c.fill(p); } if (line) { c.strokeStyle = line; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(p); } }
  const L = (c, d, col = INK, w = 1.5) => F(c, d, null, col, w);
  const E = (c, x, y, a, b, fill, line, w) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = w || 1.5; c.stroke(); } };

  // 外觀表。hs 髮型、wp 武器、a 主色、b 輔色、cp 披風
  const LOOK = {
    luoxi: { skin: '#f6d3b4', hair: '#b8452f', hs: 'long', eye: '#2f8f86', a: '#f3e6c8', b: '#d9503f', cp: '#d9503f', wp: 'sword', lamp: 1 },
    shidun: { skin: '#d8a57e', hair: '#c9c6bb', hs: 'elder', eye: '#4b5a63', a: '#5d7f86', b: '#c8a45a', wp: 'spear', shield: '#7fa3a3', armor: 1, beard: 1 },
    fengke: { skin: '#efc09a', hair: '#c9762b', hs: 'pony', eye: '#6b8b2f', a: '#4f7a4a', b: '#e0b35a', cp: '#3b5d42', wp: 'bow' },
    hemian: { skin: '#fbe0cb', hair: '#8fb7c9', hs: 'buns', eye: '#5b6fb5', a: '#fbf6ea', b: '#58a6b0', wp: 'staff', sleepy: 1 },
    zhushuo: { skin: '#f0cfb2', hair: '#9184a8', hs: 'messy', eye: '#a5542a', a: '#4a3f6b', b: '#e7a13f', cp: '#33294f', wp: 'candle', glasses: 1 },
    yanjiu: { skin: '#b97a50', hair: '#2b2522', hs: 'mane', eye: '#7a4a1e', a: '#a8432f', b: '#e8d2a0', wp: 'axe', scar: 1, brawn: 1 },
    ling: { skin: '#f7d6b5', hair: '#e9c763', hs: 'bob', eye: '#3a7fc0', a: '#3f86b8', b: '#f7f1de', cp: '#f7f1de', wp: 'spear', goggles: 1, mount: '#f7f3e8' },
    mosheng: { skin: '#e8cdb9', hair: '#23262e', hs: 'veil', eye: '#8a4fb0', a: '#3a3f4d', b: '#7d5aa0', cp: '#2a2e39', wp: 'twin', mask: 1 },
    xiuya: { skin: '#c78e63', hair: '#6e3a1f', hs: 'hat', eye: '#8a6a1e', a: '#6d3a2a', b: '#d3a640', cp: '#3f2a26', wp: 'axe', beard: 1, brawn: 1 },
    feilan: { skin: '#ecc3a6', hair: '#5a1424', hs: 'crop', eye: '#b02c3c', a: '#7e1c2e', b: '#e6c9a4', cp: '#4b1020', wp: 'rope', patch: 1 },
    chenming: { skin: '#cfc3b8', hair: '#777', hs: 'bell', eye: '#4a6a76', a: '#3c5560', b: '#b99a55', cp: '#26383f', wp: 'staff', robe: 1 },
    oulan: { skin: '#ecdcd0', hair: '#dfe6e6', hs: 'silver', eye: '#3b5f78', a: '#23323c', b: '#8fb3bd', cp: '#16222a', wp: 'sword', dark: 1 },
    fsword: { fog: 1, a: '#5a7480', b: '#9fc0c4', wp: 'sword' }, fspear: { fog: 1, a: '#54687e', b: '#a9b9d0', wp: 'spear' },
    faxe: { fog: 1, a: '#6d6470', b: '#c0a9b0', wp: 'axe', brawn: 1 }, fbow: { fog: 1, a: '#56756b', b: '#a7cbb8', wp: 'bow' },
    monk: { fog: 1, a: '#5b4a72', b: '#c3a9d8', wp: 'staff', robe: 1 }, fgull: { fog: 1, a: '#4a5a66', b: '#93a9b3', wp: 'spear', mount: '#46525c' },
    crab: { beast: 'crab', a: '#c4694a' }, bcrab: { beast: 'crab', a: '#9a3f3a', big: 1 }, btide: { beast: 'tide', a: '#1d3440' }
  };

  // ---- 武器（以握把為原點，朝上） ----
  function weapon(c, k, up) {
    const steel = up ? '#fff3c9' : '#dfe9ea';
    if (k === 'sword' || k === 'twin') { F(c, 'M-2.2 -5 L-1.8 -24 L0 -28 L1.8 -24 L2.2 -5Z', steel); L(c, 'M0 -8V-23', '#9db4b8', .8); F(c, 'M-5 -5H5V-2.6H-5Z', '#c99a3d'); F(c, 'M-1.3 -2.6H1.3V4H-1.3Z', '#6b432c'); }
    if (k === 'spear') { F(c, 'M-1.1 -30H1.1V16H-1.1Z', '#8a5f3c', INK, 1.2); F(c, 'M-3.6 -29 L0 -42 L3.6 -29 L0 -26Z', steel); F(c, 'M-2 -27H2V-23H-2Z', '#d9503f', INK, 1); }
    if (k === 'axe') { F(c, 'M-1.3 -26H1.3V9H-1.3Z', '#7a4f31'); F(c, 'M1 -25 Q12 -29 13 -18 Q13 -9 2 -12Z', steel); F(c, 'M-1 -22 L-6 -20 L-1 -16Z', '#a9b9bb', INK, 1.1); }
    if (k === 'bow') { L(c, 'M2 -19 Q15 0 2 19', INK, 4.4); L(c, 'M2 -19 Q15 0 2 19', '#b67a3f', 2.4); L(c, 'M2 -19 L-1 0 L2 19', '#f2ead2', .9); }
    if (k === 'staff') { F(c, 'M-1.1 -24H1.1V14H-1.1Z', '#8f6b45', INK, 1.2); E(c, 0, -28, 5.4, 5.4, '#bfe6e2', INK); E(c, -1.6, -29.6, 1.7, 1.7, '#fff'); L(c, 'M-6 -24 Q0 -19 6 -24', '#d8b04f', 2); }
    if (k === 'candle') { F(c, 'M-1.2 -18H1.2V13H-1.2Z', '#c99a3d', INK, 1.2); F(c, 'M-7 -20H7L5 -17H-5Z', '#c99a3d'); [-5, 0, 5].forEach((x, i) => { F(c, `M${x - 1.4} -20V${-26 - (i % 2) * 4}H${x + 1.4}V-20Z`, '#fdf3da', INK, .9); E(c, x, -29 - (i % 2) * 4, 1.5, 2.7, '#ffb347'); }); }
    if (k === 'rope') { L(c, 'M0 2 Q10 -14 0 -20 Q-9 -26 2 -32 Q12 -36 9 -24', INK, 4); L(c, 'M0 2 Q10 -14 0 -20 Q-9 -26 2 -32 Q12 -36 9 -24', '#e0483f', 2.3); }
  }

  // ---- 坐騎與巨獸 ----
  function gull(c, col, t) {
    const w = Math.sin(t * 5) * 7;
    F(c, `M-6 -18 Q-26 ${-32 - w} -38 ${-20 - w} Q-26 -16 -8 -10Z`, dk(col, .14)); L(c, `M-14 -17 Q-26 ${-25 - w} -35 ${-19 - w}`, dk(col, .35), 1);
    F(c, 'M-20 -14 L-29 -9 L-19 -8Z', dk(col, .3)); F(c, 'M-20 -12 Q-10 -24 10 -19 Q20 -18 20 -11 Q12 -2 -4 -4 Q-16 -5 -20 -12Z', col);
    F(c, 'M10 -18 Q13 -31 21 -30 Q29 -28 26 -21 Q22 -14 18 -10Z', col); F(c, 'M26 -26 L38 -22 L36 -19 L26 -21Z', '#f0a03c'); E(c, 22.5, -25.5, 1.4, 1.7, INK);
    F(c, 'M9 -19 Q16 -15 21 -18 L20 -14 Q14 -11 8 -15Z', '#d9503f', INK, 1);
  }
  const wingFront = (c, col, t) => { const w = Math.sin(t * 5) * 7; F(c, `M2 -16 Q-10 ${-20 + w} -22 ${-4 + w} Q-6 ${-2 + w * .4} 8 -10Z`, lt(col, .15)); L(c, `M-2 -12 Q-10 ${-10 + w} -18 ${-4 + w}`, dk(col, .35), 1); };
  function crab(c, l, t, atk) {
    const a = l.a, s = l.big ? 1.32 : 1, b = Math.sin(t * 3) * .8; c.save(); c.scale(s, s);
    for (const q of [-1, 1]) for (let i = 0; i < 3; i++) L(c, `M${q * 12} ${-9 + b} Q${q * (20 + i * 3)} ${-14 + i * 4} ${q * (19 + i * 4)} ${-1 - i}`, INK, 5), L(c, `M${q * 12} ${-9 + b} Q${q * (20 + i * 3)} ${-14 + i * 4} ${q * (19 + i * 4)} ${-1 - i}`, dk(a, .2), 2.6);
    c.translate(0, b);
    for (const q of [-1, 1]) { c.save(); c.translate(q * 18, -17 - (q > 0 ? atk * 8 : 0)); c.scale(q, 1); c.rotate(q > 0 ? atk * .6 : 0); F(c, 'M-4 6 Q-2 -2 4 -4 Q2 -15 11 -17 Q9 -11 12 -8 Q17 -12 17 -16 Q23 -6 14 2 Q6 8 -4 6Z', a); L(c, 'M5 -4 Q6 -10 9 -13', lt(a, .4), 1.6); c.restore(); }
    F(c, 'M-20 -10 Q-19 -28 0 -29 Q19 -28 20 -10 Q12 -2 0 -2 Q-12 -2 -20 -10Z', a); F(c, 'M-18 -9 Q0 -14 18 -9 Q10 -3 0 -3 Q-10 -3 -18 -9Z', dk(a, .3), null);
    L(c, 'M-13 -21 Q-6 -26 2 -26', lt(a, .5), 2); [[-9, -18], [0, -21], [9, -18]].forEach(p => F(c, `M${p[0] - 3} ${p[1]} L${p[0]} ${p[1] - 7} L${p[0] + 3} ${p[1]}Z`, dk(a, .15)));
    for (const x of [-5, 5]) { L(c, `M${x} -12V-15`, INK, 2); E(c, x, -12, 3, 3.2, '#fff4d2', INK); E(c, x + .8, -11.6, 1.3, 1.6, INK); }
    c.restore();
  }
  function tide(c, l, t, atk) {
    const w = Math.sin(t * 2) * 2; const g = c.createLinearGradient(0, -74, 0, 4); g.addColorStop(0, '#4a7d89'); g.addColorStop(.5, '#1d3947'); g.addColorStop(1, '#0c1a22');
    F(c, `M-34 2 Q-40 -30 -22 -48 Q-12 -70 ${8 + w} -74 Q34 -72 ${32 + atk * 8} -50 Q30 -42 20 -46 Q24 -56 12 -58 Q28 -30 34 2 Q0 10 -34 2Z`, g, INK, 2);
    L(c, `M-24 -4 Q-28 -28 -12 -44`, '#7fb4ba', 1.6); L(c, `M22 -4 Q20 -26 8 -42`, '#7fb4ba', 1.4); L(c, `M-10 0 Q-12 -14 -4 -24`, '#5c929c', 1.4);
    F(c, `M-26 2 Q-36 -8 -42 -${12 + w * 2} Q-30 -14 -20 -6Z`, '#1d3947'); F(c, `M26 2 Q38 -8 44 -${14 - w * 2} Q32 -16 20 -6Z`, '#1d3947');
    F(c, 'M-12 -40 Q0 -50 12 -40 Q12 -24 0 -19 Q-12 -24 -12 -40Z', '#dfe9e6'); F(c, 'M-8 -36 Q-5 -39 -2 -35 Q-5 -32 -8 -36Z', '#0c1a22', null); F(c, 'M8 -36 Q5 -39 2 -35 Q5 -32 8 -36Z', '#0c1a22', null); L(c, 'M-5 -32 L-6 -26M5 -32 L6 -26', '#6c98a2', 1.3); L(c, 'M-3 -25 Q0 -27 3 -25', INK, 1.3);
  }

  // ---- 小人 ----
  function hairSmall(c, l, back) {
    const h = l.hair, d = dk(h, .3);
    if (back) {
      if (l.hs === 'long' || l.hs === 'silver') F(c, 'M-12 -44 Q-20 -30 -17 -15 Q-12 -11 -8 -15 L8 -15 Q14 -12 16 -17 Q19 -30 12 -44Z', d);
      if (l.hs === 'pony') F(c, 'M-10 -48 Q-26 -50 -24 -30 Q-24 -22 -19 -19 Q-19 -30 -9 -38Z', d);
      if (l.hs === 'mane') F(c, 'M-12 -48 L-20 -42 L-17 -37 L-21 -30 L-15 -28 L-16 -22 L0 -26 L15 -24 L19 -32 L16 -38 L19 -45Z', d);
      if (l.hs === 'buns') { E(c, -12, -50, 6, 6, h, INK); E(c, 12, -50, 6, 6, h, INK); }
      return;
    }
    const cap = 'M-14 -36 Q-16 -53 0 -54 Q16 -53 14 -36 ';
    if (l.hs === 'elder') { F(c, 'M-14 -36 Q-16 -50 -8 -52 Q0 -55 8 -52 Q16 -50 14 -36 L11 -42 Q0 -48 -11 -42Z', h); }
    if (l.hs === 'long') F(c, cap + 'Q12 -42 7 -45 Q2 -38 -5 -39 Q-2 -42 -2 -44 Q-9 -38 -11 -34Z', h);
    if (l.hs === 'silver') F(c, cap + 'Q12 -45 2 -48 Q-8 -46 -11 -34Z', h);
    if (l.hs === 'pony') F(c, cap + 'L10 -42 L7 -37 L4 -42 L0 -37 L-4 -42 L-8 -37Z', h);
    if (l.hs === 'buns') F(c, cap + 'L11 -39 Q0 -42 -11 -39Z', h);
    if (l.hs === 'messy') F(c, 'M-14 -35 L-18 -42 L-14 -46 L-15 -52 L-8 -53 L-5 -58 L1 -54 L8 -58 L10 -52 L16 -51 L14 -45 L18 -40 L13 -35 L10 -42 L6 -37 L2 -43 L-3 -37 L-7 -42Z', h);
    if (l.hs === 'mane') { F(c, cap + 'L10 -43 L4 -41 L-4 -42 L-10 -41Z', h); F(c, 'M-14 -42 Q0 -50 14 -42 L14 -46 Q0 -54 -14 -46Z', '#e8d2a0', INK, 1.2); }
    if (l.hs === 'bob') F(c, 'M-14 -29 Q-19 -52 0 -54 Q19 -52 14 -29 L11 -30 L11 -41 Q4 -39 2 -44 Q-4 -38 -11 -40 L-11 -30Z', h);
    if (l.hs === 'crop') F(c, 'M-13 -37 Q-17 -50 -4 -55 Q14 -56 15 -40 L12 -36 Q12 -44 4 -44 Q-6 -42 -13 -37Z', h);
    if (l.hs === 'veil') { F(c, 'M-15 -26 Q-20 -54 0 -57 Q20 -54 15 -26 L11 -28 Q14 -46 0 -48 Q-14 -46 -11 -28Z', l.a); F(c, 'M-10 -42 L-2 -47 L6 -46 L2 -40 L-3 -42 L-7 -37Z', h, INK, 1); }
    if (l.hs === 'hat') { F(c, 'M-13 -38 L-11 -46 L11 -46 L13 -38 L9 -42 H-9Z', h); F(c, 'M-21 -45 Q0 -52 21 -45 Q17 -56 8 -57 Q0 -61 -8 -57 Q-17 -56 -21 -45Z', '#3f2a26'); L(c, 'M-17 -47 Q0 -54 17 -47', l.b, 1.6); }
    if (l.hs === 'bell') { F(c, 'M-17 -37 Q-12 -42 -12 -54 Q-10 -63 0 -64 Q10 -63 12 -54 Q12 -42 17 -37 Q0 -43 -17 -37Z', l.b); L(c, 'M-11 -50 Q0 -54 11 -50', dk(l.b, .4), 1.3); E(c, 0, -65, 2.4, 2.4, l.b, INK, 1.2); }
  }
  function human(c, l, o) {
    const t = o.t || 0, k = o.atk || 0, up = o.promo, bob = l.mount ? -13 + Math.sin(t * 5) * 1.2 : Math.sin(t * 2.6 + (o.ph || 0)) * .7;
    if (l.mount) { c.save(); c.translate(0, -6 + Math.sin(t * 5) * 1.5); gull(c, l.mount, t); c.restore(); }
    c.save(); c.translate(l.mount ? -2 : 0, bob); c.rotate(k * .12);
    const cp = l.cp || (up ? l.b : null);
    if (cp) F(c, `M-9 -25 Q-19 -12 ${-18 - Math.sin(t * 2) * 1.5} -1 Q-6 2 8 -2 L9 -25Z`, dk(cp, .12));
    if (!l.fog && l.hair) hairSmall(c, l, 1);
    // 腿
    if (!l.robe && !l.mount) { F(c, 'M-7 -11H-1V-1.5Q-1 0 -3 0H-9Q-9 -3 -7 -4Z', '#5a4234'); F(c, 'M1 -11H7V-4Q10 -3 10 0H3Q1 0 1 -1.5Z', '#6b4e3c'); }
    // 後手
    if (l.shield) { /* 盾在前 */ } else F(c, 'M-8 -24 Q-14 -20 -13 -13 L-9 -12 Q-7 -17 -5 -20Z', dk(l.a, .18));
    if (l.wp === 'twin') { c.save(); c.translate(-12, -13); c.rotate(-1.9 - k); c.scale(.72, .72); weapon(c, 'sword', up); c.restore(); }
    // 身體
    const w = l.brawn ? 1.18 : 1; c.save(); c.scale(w, 1);
    if (l.robe || l.hs === 'buns') F(c, 'M-8 -26 Q0 -29 8 -26 L12 -1 Q0 3 -12 -1Z', l.a); else F(c, 'M-8 -26 Q0 -29 8 -26 L9.5 -8 Q0 -5 -9.5 -8Z', l.a);
    c.save(); c.clip(P(l.robe || l.hs === 'buns' ? 'M-8 -26 Q0 -29 8 -26 L12 -1 Q0 3 -12 -1Z' : 'M-8 -26 Q0 -29 8 -26 L9.5 -8 Q0 -5 -9.5 -8Z'));
    F(c, 'M-14 -30 L-4 -30 Q-6 -14 -4 4 L-16 4Z', dk(l.a, .22), null); F(c, 'M-12 -15H12V-11.5H-12Z', l.b, INK, 1); if (!l.armor) F(c, 'M-1.8 -28H2.4V-15H-1.8Z', l.b, null); c.restore();
    c.restore();
    if (l.armor || up) { F(c, 'M-13 -24 Q-12 -30 -5 -28 L-5 -21 Q-10 -19 -13 -24Z', up ? '#e4bd5b' : '#a9c0c0'); F(c, 'M13 -24 Q12 -30 5 -28 L5 -21 Q10 -19 13 -24Z', up ? '#f0cd70' : '#c3d6d4'); }
    // 頭
    if (l.fog) {
      F(c, 'M-15 -25 Q-20 -52 0 -56 Q20 -52 15 -25 Q0 -20 -15 -25Z', l.a); F(c, 'M-15 -25 Q-20 -50 -3 -55 Q-14 -42 -10 -24Z', dk(l.a, .25), null);
      F(c, 'M-9 -38 Q-8 -48 2 -48 Q12 -47 11 -36 Q9 -26 1 -25 Q-7 -26 -9 -38Z', '#e6ece6'); F(c, 'M-5 -38 Q-2 -40 0 -36 Q-3 -34 -5 -38Z', '#142129', null); F(c, 'M9 -38 Q6 -40 4 -36 Q7 -34 9 -38Z', '#142129', null); E(c, -2.3, -37, .9, .9, '#8ff0e4'); E(c, 6.4, -37, .9, .9, '#8ff0e4'); L(c, 'M-6 -44 L10 -43', l.b, 1.6);
    } else {
      F(c, 'M-12 -38 Q-13 -51 0 -51 Q13 -51 12 -38 Q11 -26 0 -25 Q-11 -26 -12 -38Z', l.skin); c.save(); c.clip(P('M-12 -38 Q-13 -51 0 -51 Q13 -51 12 -38 Q11 -26 0 -25 Q-11 -26 -12 -38Z')); F(c, 'M-14 -52H-6Q-11 -36 -3 -24H-14Z', mix(l.skin, '#a5483a', .22), null); c.restore();
      for (const x of [-3.6, 6]) {
        if (l.patch && x < 0) { F(c, 'M-7 -38H0V-32Q-4 -31 -7 -34Z', INK, null); L(c, 'M-12 -41L12 -36', INK, 1); continue; }
        if (l.sleepy) { L(c, `M${x - 2.3} -34.5 Q${x} -32.5 ${x + 2.3} -34.5`, INK, 1.5); continue; }
        E(c, x, -35, 1.9, o.hurt ? .6 : 2.8, l.eye); E(c, x, -35.6, 1.3, o.hurt ? .4 : 1.9, INK); if (!o.hurt) E(c, x + .6, -36.3, .7, .7, '#fff');
      }
      E(c, -6, -30.6, 1.8, 1, '#e8806a66'); E(c, 8.5, -30.6, 1.8, 1, '#e8806a66');
      if (l.mask) F(c, 'M-11 -32 Q1 -35 12 -32 Q10 -24 0 -23 Q-10 -24 -11 -32Z', l.b); else if (l.beard) F(c, 'M-12 -34 Q-12 -20 1 -15 Q12 -20 12 -34 Q8 -29 5 -30 Q1 -32 -3 -30 Q-8 -29 -12 -34Z', l.hair); else L(c, k ? 'M0 -29.5 Q1.5 -27 3.5 -29.5Z' : 'M.2 -29.4 Q1.6 -28.3 3.2 -29.4', '#7a3528', 1.1);
      hairSmall(c, l, 0);
      if (l.glasses) { L(c, 'M10 -34 L13 -26', '#c99a3d', 1); E(c, 6, -35, 3.6, 3.4, '#ffffff44', INK, 1.1); }
      if (l.goggles) { L(c, 'M-14 -45 Q0 -51 14 -45', '#6b432c', 3); E(c, -4, -48, 3.6, 3.2, '#a6e0e6', INK, 1.2); E(c, 5, -48, 3.6, 3.2, '#a6e0e6', INK, 1.2); }
      if (l.scar) L(c, 'M8 -41 L5 -30', '#7a3528', 1);
    }
    if (l.lamp) { L(c, 'M-10 -14 V-9', INK, 1.2); F(c, 'M-13 -9H-7L-6 -2H-14Z', '#ffd36b'); F(c, 'M-13 -10H-7V-8H-13Z', '#8a5f3c', INK, 1); }
    // 前手與武器
    const A = { sword: [.5, -1.7], twin: [.6, -1.7], axe: [.35, -1.7], spear: [.12, 1.35], bow: [0, 0], staff: [.1, .5], candle: [.1, .5], rope: [.4, 1.2] }[l.wp], ang = A[0] + A[1] * (l.wp === 'spear' || l.wp === 'staff' || l.wp === 'candle' || l.wp === 'rope' ? k : k < .5 ? k * 1.1 : -(k - .5) * 1.6 + .55);
    c.save(); c.translate(11 + k * 6 + (l.brawn ? 2 : 0), -14 - (l.wp === 'spear' ? k * 3 : 0)); c.rotate(ang); if (l.fog) c.scale(.94, .94); weapon(c, l.wp, up); c.restore();
    F(c, `M6 -25 Q13 -23 ${14 + k * 6} -15 L${10 + k * 6} -11 Q6 -15 4 -20Z`, l.a); E(c, 11.5 + k * 6, -13, 2.7, 2.7, l.fog ? '#c7d6d4' : l.skin, INK, 1.2);
    if (l.shield) { F(c, 'M-20 -27 Q-11 -31 -3 -27 Q-2 -10 -11 -4 Q-21 -10 -20 -27Z', up ? '#d9b04f' : l.shield); L(c, 'M-11 -27V-8M-18 -19H-5', '#f3e6c8', 1.7); }
    c.restore();
    if (l.mount) { c.save(); c.translate(0, -6 + Math.sin(t * 5) * 1.5); wingFront(c, l.mount, t); c.restore(); }
  }
  // o: x y 腳底位置、s 倍率、f 面向、t 時間、atk 攻擊姿勢 0..1、gray、hurt、promo
  function sprite(c, look, o) {
    const l = LOOK[look]; c.save(); c.translate(o.x, o.y); c.scale(o.s, o.s);
    if (o.shadow !== 0) E(c, 0, 0, l.beast ? 24 : 14, 4.5, '#0a1c2255');
    c.scale(o.f || 1, 1); if (o.gray) c.filter = 'none';
    if (l.beast === 'crab') crab(c, l, o.t || 0, o.atk || 0); else if (l.beast === 'tide') tide(c, l, o.t || 0, o.atk || 0); else human(c, l, o);
    c.restore();
  }

  // ---- 立繪（240×280） ----
  function hairBig(c, l, back) {
    const h = l.hair, d = dk(h, .3), hi = lt(h, .35);
    if (back) {
      if (l.hs === 'long') F(c, 'M70 90 Q42 150 54 214 Q48 246 34 262 Q70 268 92 236 L156 236 Q176 266 210 256 Q190 238 188 206 Q198 146 170 88Z', d, INK, 3);
      if (l.hs === 'silver') F(c, 'M72 84 Q48 160 58 276 L186 276 Q194 160 168 84Z', d, INK, 3);
      if (l.hs === 'pony') { F(c, 'M150 56 Q214 34 218 106 Q222 170 192 204 Q200 150 168 104Z', d, INK, 3); L(c, 'M176 74 Q204 96 202 160', hi, 3); }
      if (l.hs === 'buns') { for (const x of [66, 174]) { E(c, x, 62, 27, 26, h, INK, 3); L(c, `M${x - 14} 60 Q${x} 42 ${x + 14} 58 M${x - 10} 70 Q${x} 58 ${x + 12} 72`, d, 2.4); } F(c, 'M74 100 Q60 160 74 196 L166 196 Q180 160 166 100Z', d, INK, 3); }
      if (l.hs === 'mane') F(c, 'M76 60 L46 76 L58 96 L34 124 L56 136 L42 170 L72 170 L70 200 L170 200 L172 172 L200 168 L186 138 L208 122 L184 98 L196 74 L164 58Z', d, INK, 3);
      if (l.hs === 'bob') F(c, 'M70 90 Q54 150 72 180 L168 180 Q186 150 170 90Z', d, INK, 3);
      return;
    }
    const top = 'M72 122 Q56 34 120 32 Q184 34 168 122 ';
    if (l.hs === 'long') { F(c, top + 'Q166 96 146 78 Q132 104 98 106 Q108 96 110 84 Q86 100 72 122Z', h, INK, 3); F(c, 'M74 106 Q62 150 74 190 Q80 170 82 130Z M166 106 Q180 150 166 196 Q158 166 160 128Z', h, INK, 2.4); L(c, 'M86 74 Q100 48 134 50 M100 88 Q116 70 142 66', hi, 4); }
    if (l.hs === 'elder') { F(c, 'M73 118 Q60 60 92 44 Q120 32 148 44 Q180 60 167 118 L160 92 Q150 72 120 72 Q90 72 80 92Z', h, INK, 3); L(c, 'M92 60 Q112 46 138 54', '#fff', 3.4); }
    if (l.hs === 'pony') { F(c, top + 'L158 90 L148 112 L138 86 L122 110 L112 84 L96 112 L86 90Z', h, INK, 3); L(c, 'M88 70 Q108 44 142 52', hi, 4); F(c, 'M150 50 L166 44 L170 60 L156 66Z', l.b, INK, 2.4); }
    if (l.hs === 'buns') { F(c, 'M70 170 Q54 34 120 34 Q186 34 170 170 Q158 150 160 108 Q120 98 80 108 Q82 150 70 170Z', h, INK, 3); L(c, 'M86 74 Q110 50 148 60', '#ffffff99', 4); L(c, 'M100 104V84M120 101V78M140 104V84', d, 2); }
    if (l.hs === 'messy') { F(c, 'M72 126 L54 104 L68 88 L52 64 L80 60 L82 34 L108 44 L124 22 L140 42 L166 34 L164 58 L188 66 L172 86 L186 108 L168 126 L162 94 L150 114 L138 84 L118 112 L106 84 L90 116 L82 96Z', h, INK, 3); L(c, 'M84 72 L100 58 M116 56 L132 50 M150 66 L160 74', hi, 4); }
    if (l.hs === 'mane') { F(c, top + 'L160 92 L140 98 L120 90 L98 98 L80 92Z', h, INK, 3); F(c, 'M68 92 Q120 62 172 92 L170 66 Q120 40 70 66Z', '#e8d2a0', INK, 3); L(c, 'M72 78 Q120 52 168 78', '#d9503f', 4); F(c, 'M168 72 L198 62 L190 82 L204 96 L170 90Z', '#e8d2a0', INK, 2.6); }
    if (l.hs === 'bob') { F(c, 'M70 168 Q48 34 120 32 Q192 34 170 168 Q160 158 162 104 Q142 104 132 82 Q112 106 78 104 Q80 156 70 168Z', h, INK, 3); L(c, 'M82 92 Q100 70 128 70', hi, 3.4); }
    if (l.hs === 'crop') { F(c, 'M74 112 Q58 62 96 40 Q150 18 174 66 Q180 92 168 118 L160 90 Q146 74 126 74 Q94 80 74 112Z', h, INK, 3); L(c, 'M92 66 Q120 44 152 58', lt(h, .4), 4); }
    if (l.hs === 'silver') { F(c, 'M72 126 Q56 36 120 32 Q184 36 168 126 Q168 92 128 60 Q86 78 72 126Z', h, INK, 3); F(c, 'M74 100 Q58 170 74 236 Q84 190 80 126Z M166 100 Q182 170 168 236 Q156 190 160 126Z', h, INK, 2.4); L(c, 'M84 84 Q98 54 124 50 M136 56 Q156 70 162 98', '#fff', 3); F(c, 'M82 76 Q120 48 158 76 L152 84 Q120 62 88 84Z', '#7fa3ad', INK, 2.4); F(c, 'M120 50 L128 64 L120 80 L112 64Z', '#16222a', INK, 2); }
    if (l.hs === 'veil') { F(c, 'M56 206 Q34 24 120 20 Q206 24 184 206 L164 176 Q184 62 120 58 Q56 62 76 176Z', l.a, INK, 3); L(c, 'M62 150 Q56 50 110 34', lt(l.a, .3), 3); F(c, 'M80 100 L98 64 L140 60 L148 84 L128 80 L120 108 L108 84 L92 116Z', h, INK, 2.6); }
    if (l.hs === 'hat') { F(c, 'M72 122 L78 84 H162 L168 122 L158 98 H82Z', h, INK, 3); F(c, 'M24 92 Q120 58 216 92 Q204 48 168 42 Q120 6 72 42 Q36 48 24 92Z', '#3f2a26', INK, 3); L(c, 'M40 82 Q120 50 200 82', l.b, 5); E(c, 120, 48, 9, 9, l.b, INK, 2.4); }
    if (l.hs === 'bell') { F(c, 'M44 116 Q66 96 68 54 Q74 14 120 12 Q166 14 172 54 Q174 96 196 116 Q120 86 44 116Z', l.b, INK, 3); L(c, 'M70 62 Q120 44 170 62 M64 84 Q120 62 176 84', dk(l.b, .4), 3); L(c, 'M86 32 Q92 24 104 22', '#fff3c9', 4); E(c, 120, 10, 7, 7, l.b, INK, 3); F(c, 'M60 112 L56 220 L76 210 L78 104Z M180 112 L184 220 L164 210 L162 104Z', l.a, INK, 2.4); }
  }
  function portrait(cv, look, o = {}) {
    const l = LOOK[look], c = cv.getContext('2d'); c.save(); c.clearRect(0, 0, cv.width, cv.height); c.scale(cv.width / 240, cv.height / 280);
    if (!o.bare) { const g = c.createLinearGradient(0, 0, 0, 280); g.addColorStop(0, l.fog || l.dark || l.beast ? '#3a5560' : lt(l.b, .45)); g.addColorStop(1, l.fog || l.dark || l.beast ? '#182a32' : mix(l.b, '#17404a', .35)); c.fillStyle = g; c.fillRect(0, 0, 240, 280); E(c, 176, 78, 58, 58, '#fff6dc2e'); }
    if (l.beast) { sprite(c, look, { x: 120, y: l.beast === 'tide' ? 262 : 210, s: l.beast === 'tide' ? 3.2 : l.big ? 3.2 : 4.2, t: 1 }); c.restore(); return; }
    if (l.fog) { c.save(); c.translate(112, 366); c.scale(5.6, 5.6); human(c, Object.assign({}, l, { mount: null }), { t: 0 }); c.restore(); c.restore(); return; }
    hairBig(c, l, 1);
    // 肩與衣
    const sh = l.brawn || l.armor ? 'M4 284 Q8 214 58 200 L98 186 H142 L182 200 Q232 214 236 284Z' : 'M22 284 Q28 222 70 206 L100 190 H140 L170 206 Q212 222 218 284Z';
    if (l.cp) F(c, 'M8 284 Q12 204 74 196 H166 Q228 204 232 284Z', l.cp, INK, 3);
    F(c, 'M100 160 H140 V204 Q120 220 100 204Z', mix(l.skin, '#a5483a', .2), INK, 3);
    F(c, sh, l.a, INK, 3); c.save(); c.clip(P(sh)); F(c, 'M0 190 H72 Q56 230 60 290 H0Z', dk(l.a, .2), null); c.restore();
    F(c, 'M100 188 L120 222 L140 188 L140 198 Q120 214 100 198Z', mix(l.skin, '#a5483a', .12), null);
    if (l.armor) { for (const q of [0, 1]) { c.save(); if (q) { c.translate(240, 0); c.scale(-1, 1); } F(c, 'M0 262 Q0 204 46 196 Q78 202 74 236 Q40 238 22 276Z', q ? '#c3d6d4' : '#93acae', INK, 3); L(c, 'M12 246 Q22 214 52 208', '#eef6f2', 3); E(c, 56, 222, 4, 4, l.b, INK, 2); c.restore(); } F(c, 'M88 196 L120 220 L152 196 L160 284 H80Z', '#7f9a9e', INK, 3); L(c, 'M120 220V284', INK, 2.4); }
    else if (l.robe || l.hs === 'buns') { F(c, 'M92 190 L120 236 L148 190 L164 200 L128 284 H112 L76 200Z', l.b, INK, 3); if (l.hs === 'buns') { E(c, 120, 246, 9, 9, '#f2c65a', INK, 2.4); L(c, 'M120 250V256', INK, 2.4); } }
    else { F(c, 'M90 192 L120 240 L104 256 L68 206Z', l.b, INK, 3); F(c, 'M150 192 L120 240 L136 256 L172 206Z', lt(l.b, .15), INK, 3); L(c, 'M120 242V284', INK, 2.4); }
    if (l.lamp) { F(c, 'M108 236H132L138 268H102Z', '#ffd76f', INK, 3); F(c, 'M112 262 Q114 248 120 242 Q128 252 127 262Z', '#ff8a3c', null); F(c, 'M106 230H134V238H106Z', '#9a6a3c', INK, 2.6); F(c, 'M100 266H140V274H100Z', '#9a6a3c', INK, 2.6); }
    // 臉
    const face = l.brawn || l.armor ? 'M76 96 Q74 150 92 174 Q120 196 148 174 Q166 150 164 96 Q160 50 120 50 Q80 50 76 96Z' : 'M78 96 Q77 146 98 170 Q120 190 142 170 Q163 146 162 96 Q158 50 120 50 Q82 50 78 96Z';
    if (l.hs !== 'veil' && l.hs !== 'buns') { E(c, 75, 128, 8, 13, mix(l.skin, '#a5483a', .18), INK, 2.6); E(c, 165, 128, 8, 13, l.skin, INK, 2.6); }
    F(c, face, l.skin, INK, 3); c.save(); c.clip(P(face));
    F(c, 'M70 40 H92 Q80 120 106 190 H70Z', mix(l.skin, '#a5483a', .16), null); F(c, 'M70 40H170V104Q120 90 70 108Z', mix(l.skin, '#a5483a', .13), null);
    E(c, 94, 150, 11, 6, '#ee7f6a4d'); E(c, 148, 150, 11, 6, '#ee7f6a4d'); c.restore();
    // 五官
    const br = l.hs === 'elder' || l.beard ? 6 : l.sleepy ? 3 : 4, bc = l.hair === '#dfe6e6' ? '#8b9a9e' : dk(l.hair === '#777' ? '#888888' : l.hair, .25);
    const stern = l.dark || l.patch || l.beard || l.scar || l.mask;
    L(c, stern ? 'M86 108 L110 114' : l.sleepy ? 'M87 112 Q98 106 109 110' : 'M87 110 Q98 102 110 109', bc, br); L(c, stern ? 'M154 108 L132 114' : l.sleepy ? 'M153 112 Q142 106 133 110' : 'M153 110 Q144 102 132 109', bc, br);
    for (const x of [99, 142]) {
      if (l.patch && x < 120) { L(c, 'M74 92 L166 128', INK, 4); F(c, 'M84 112 H114 V130 Q100 144 86 132Z', '#1d1418', INK, 2.4); continue; }
      const h = l.sleepy ? 7 : l.dark || l.robe || l.beard ? 7.5 : 11, y = 129;
      const p = new Path2D(`M${x - 13} ${y + 1} Q${x - 4} ${y - h - 3} ${x + 12} ${y - 2} Q${x + 11} ${y + h} ${x} ${y + h} Q${x - 9} ${y + h - 1} ${x - 13} ${y + 1}Z`);
      F(c, p, '#fffdf6', null); c.save(); c.clip(p); E(c, x, y + 1, 7.6, 10, l.eye); E(c, x, y + 5, 5.4, 5, lt(l.eye, .35)); E(c, x, y, 3.6, 5, INK); F(c, `M${x - 14} ${y - 14}H${x + 14}V${y - 5}H${x - 14}Z`, '#17282e44', null); c.restore(); E(c, x + 3, y - 3, 2.6, 2.8, '#fff'); E(c, x - 3, y + 5, 1.4, 1.4, '#ffffffcc');
      L(c, `M${x - 14} ${y + 1} Q${x - 4} ${y - h - 4} ${x + 13} ${y - 2}`, INK, 3.6); if (l.sleepy) L(c, `M${x - 11} ${y - 8} Q${x} ${y - 15} ${x + 11} ${y - 9}`, dk(l.skin, .3), 1.6);
    }
    L(c, 'M121 140 Q125 148 119 150', mix(l.skin, '#7a3528', .55), 2.2);
    if (l.beard) { F(c, l.hs === 'elder' ? 'M77 128 Q72 200 120 232 Q168 200 163 128 Q156 158 142 156 Q120 146 98 156 Q84 158 77 128Z' : 'M77 128 Q74 186 98 204 L108 196 L120 212 L132 196 L142 204 Q166 186 163 128 Q156 158 142 156 Q120 148 98 156 Q84 158 77 128Z', l.hair, INK, 3); L(c, 'M92 172 Q100 194 112 206 M148 172 Q140 194 128 206', lt(l.hair, .4), 2.4); F(c, 'M108 164 Q120 170 133 163 Q121 176 108 164Z', '#7a3528', INK, 2); if (l.hs === 'hat') F(c, 'M122 166 L128 165 L126 171Z', '#f2c65a', INK, 1.2); }
    else if (l.mask) { F(c, 'M74 142 Q120 128 166 142 Q168 190 142 206 Q120 216 98 206 Q72 190 74 142Z', l.b, INK, 3); L(c, 'M82 160 Q120 148 158 160 M88 180 Q120 170 152 182', dk(l.b, .35), 2.4); }
    else L(c, l.dark || l.robe ? 'M110 166 Q120 163 131 166' : l.patch ? 'M108 166 Q122 168 133 160' : l.sleepy ? 'M114 164 Q120 168 127 164' : 'M108 162 Q121 173 133 161', '#7a3528', 3);
    if (l.scar) L(c, 'M154 100 L140 146 M142 128 L152 132', '#8a3b2a', 2.6);
    if (l.robe) L(c, 'M90 150 L98 160 M150 150 L142 160', mix(l.skin, '#4a3a34', .4), 2);
    hairBig(c, l, 0);
    if (l.glasses) { L(c, 'M161 136 Q176 168 160 204', INK, 4); L(c, 'M161 136 Q176 168 160 204', '#e7b04a', 2); E(c, 143, 130, 20, 19, '#ffffff22', INK, 6); E(c, 143, 130, 20, 19, null, '#e7b04a', 3); L(c, 'M132 124 L140 117', '#fff', 2.6); }
    if (l.goggles) { L(c, 'M66 84 Q120 52 174 84', INK, 13); L(c, 'M66 84 Q120 52 174 84', '#7a4f31', 8); for (const x of [98, 142]) { E(c, x, 70, 20, 17, '#c99a3d', INK, 3); E(c, x, 70, 14, 11.5, '#9fe0e6', INK, 2.4); L(c, `M${x - 7} 68 L${x} 62`, '#fff', 3); } }
    if (o.promo) { F(c, 'M150 236 L160 214 L170 236 L192 238 L175 252 L181 274 L160 261 L139 274 L145 252 L128 238Z', '#f2c65a', INK, 3); }
    c.restore();
  }

  // ---- 地形 ----
  const TH = {
    shore: { g: '#8fb86a', g2: '#7ba65b', w: '#3f9ea6', w2: '#2b7d8b', rock: '#8d8577', tree: '#3f7d55', pave: '#cdbf9f', fog: '#cfe4df', fa: .16 },
    harbor: { g: '#9aae6c', g2: '#87995c', w: '#2f7f93', w2: '#22637a', rock: '#7d7770', tree: '#53794a', pave: '#c9b698', fog: '#f0c9a6', fa: .16 },
    forest: { g: '#5d8f6c', g2: '#4c7d5e', w: '#2d6a7a', w2: '#1f5264', rock: '#64706c', tree: '#23604f', pave: '#a9ab98', fog: '#123845', fa: .36 },
    temple: { g: '#8a9a72', g2: '#76875f', w: '#3a7180', w2: '#295a69', rock: '#7b7280', tree: '#4d6b4c', pave: '#bcae9f', fog: '#3a2c55', fa: .32 },
    tower: { g: '#7a8a8c', g2: '#6a797c', w: '#173845', w2: '#0f2832', rock: '#465663', tree: '#38585a', pave: '#8b9aa3', fog: '#081d2c', fa: .44 }
  };
  const hash = (x, y, i) => { const s = Math.sin(x * 127.1 + y * 311.7 + i * 74.7) * 43758.5453; return s - Math.floor(s); };
  const T = 64;
  function tree(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); E(c, 2, 1, 15, 5, '#0a1c2240'); F(c, 'M-2.5 -10H2.5V1H-2.5Z', '#6b4a34'); F(c, 'M-15 -10 Q-19 -22 -9 -26 Q-6 -40 4 -37 Q14 -36 13 -26 Q20 -20 14 -10 Q0 -4 -15 -10Z', col); F(c, 'M-15 -10 Q-19 -22 -9 -26 Q-12 -14 6 -7 Q-6 -5 -15 -10Z', dk(col, .3), null); L(c, 'M0 -32 Q7 -34 9 -27 M4 -20 Q11 -22 12 -16', lt(col, .35), 2.2); c.restore(); }
  function terrain(c, G, theme) {
    const h = TH[theme], at = (x, y) => (G.map[y] || [])[x], base = theme === 'tower' || theme === 'temple' || theme === 'harbor' ? h.pave : h.g;
    const near = (x, y) => { let s = 0, g = 0, p = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = at(x + a, y + b); if (q === 's') s++; if ('.fh'.includes(q || '-')) g++; if (q === 'p') p++; } return p > g && p > s ? 'p' : s > g ? 's' : g ? '.' : base === h.pave ? 'p' : '.'; };
    for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) {
      const k = at(x, y), X = x * T, Y = y * T; let u = k; if ('fh'.includes(k)) u = '.'; if ('rg#'.includes(k)) u = 'p'; if ('vucodLl'.includes(k)) u = near(x, y); if ((k === 'L' || k === 'l') && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => 'wb'.includes(at(x + d[0], y + d[1]) || '-')).length > 1) u = 'w'; if (k === 'b') u = 'w';
      c.fillStyle = u === 'w' ? h.w : u === 's' ? '#e6cf9c' : u === 'p' ? h.pave : (x + y) % 2 ? h.g : h.g2; c.fillRect(X, Y, T + 1, T + 1);
      if (u === '.') for (let i = 0; i < 4; i++) { const a = X + 6 + hash(x, y, i) * 50, b = Y + 12 + hash(y, x, i) * 46; L(c, `M${a - 3} ${b} l1 -5 M${a} ${b} v-7 M${a + 3} ${b} l-1 -5`, dk(h.g, .22), 1.3); if (i === 0 && hash(x, y, 9) > .72) { E(c, a + 9, b - 4, 2.6, 2.6, '#fff3d4'); E(c, a + 9, b - 4, 1, 1, '#e8a13f'); } }
      if (u === 's') for (let i = 0; i < 6; i++) E(c, X + hash(x, y, i) * 62, Y + hash(y, x, i + 3) * 62, 1.4, 1, '#b99a63');
      if (u === 'p') { const l = dk(h.pave, .24); L(c, `M${X} ${Y + 32}H${X + 64} M${X} ${Y}H${X + 64} M${X + 20 + (y % 2) * 14} ${Y}v32 M${X + 44 - (y % 2) * 8} ${Y + 32}v32`, l, 1.4); if (hash(x, y, 1) > .6) { c.fillStyle = lt(h.pave, .18) + '80'; c.fillRect(X + 1, Y + 1, 19 + (y % 2) * 14, 30); } if (hash(x, y, 2) > .8) L(c, `M${X + 26} ${Y + 40} l6 8 l-3 7`, l, 1.3); }
      if (u === 'w') { c.fillStyle = h.w2; for (let i = 0; i < 3; i++) { const a = X + hash(x, y, i) * 34, b = Y + 10 + i * 19; L(c, `M${a} ${b} q7 -5 14 0 t14 0`, lt(h.w, .22), 1.8); } }
    }
    // 岸線
    const wet = (x, y) => { const k = at(x, y); return k == null ? null : k === 'w' || k === 'b' || ((k === 'L' || k === 'l') && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => 'wb'.includes(at(x + d[0], y + d[1]) || '-')).length > 1); };
    for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (wet(x, y)) {
      const X = x * T, Y = y * T; if (wet(x, y - 1) === false) { c.fillStyle = dk(h.pave, .45); c.fillRect(X, Y, T, 9); L(c, `M${X} ${Y + 12}q16 5 32 0t32 0`, '#ffffffb0', 2.4); }
      if (wet(x, y + 1) === false) L(c, `M${X} ${Y + 60}q16 -6 32 0t32 0`, '#ffffffb0', 2.4); if (wet(x - 1, y) === false) L(c, `M${X + 4} ${Y}q6 16 0 32t0 32`, '#ffffffb0', 2.4); if (wet(x + 1, y) === false) L(c, `M${X + 60} ${Y}q-6 16 0 32t0 32`, '#ffffffb0', 2.4);
    }
    // 物件
    for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) {
      const k = at(x, y), X = x * T + 32, Y = y * T + 32; c.save(); c.translate(X, Y);
      if (k === 'b') { const run = (dx, dy) => { let n = 1; for (const q of [1, -1]) for (let i = 1; at(x + dx * i * q, y + dy * i * q) === 'b'; i++) n++; return n; }; if (run(0, 1) > run(1, 0)) c.rotate(Math.PI / 2); c.fillStyle = '#0a1c2255'; c.fillRect(-32, 20, 64, 9); F(c, 'M-32 -22H32V20H-32Z', '#b98a57', null); for (let i = -32; i < 32; i += 11) L(c, `M${i} -22V20`, '#7c5434', 1.8); L(c, 'M-32 -23H32M-32 21H32', INK, 5); L(c, 'M-32 -23H32M-32 21H32', '#8f6238', 2.6); }
      if (k === 'f') { [[-15, 4, .85], [15, 0, .8], [0, 24, 1.05]].forEach((p, i) => tree(c, p[0] + (hash(x, y, i) - .5) * 6, p[1], p[2], i % 2 ? h.tree : lt(h.tree, .08))); }
      if (k === 'h') { F(c, 'M-30 22 Q-24 -8 -8 -14 Q2 -4 6 -4 Q16 -14 28 22 Q0 30 -30 22Z', dk(h.g, .12), INK, 2); F(c, 'M-30 22 Q-24 -8 -8 -14 Q-14 6 -4 24 Q-18 26 -30 22Z', dk(h.g, .32), null); L(c, 'M-6 -10 Q2 -1 4 8 M10 -4 Q18 4 21 14', lt(h.g, .3), 2.4); }
      if (k === 'r') { E(c, 0, 22, 26, 6, '#0a1c2244'); F(c, 'M-22 22V-10L-16 -14L-10 -8V22Z', lt(h.rock, .2), INK, 2); F(c, 'M-22 22V-10L-18 -12V22Z', h.rock, null); F(c, 'M4 24V4L12 0L18 6V24Z', lt(h.rock, .1), INK, 2); F(c, 'M-6 26 L-4 18 L8 17 L10 26Z', h.rock, INK, 2); L(c, 'M-10 6H-22M-10 -1H-22', dk(h.rock, .3), 1.5); }
      if (k === '#') { const dn = at(x, y + 1) !== '#'; F(c, 'M-32 -32H32V32H-32Z', h.rock, null); F(c, `M-32 -32H32V${dn ? 4 : 32}H-32Z`, lt(h.rock, .2), null); L(c, 'M-20 -18 L-4 -24 L6 -12 M10 -4 L24 -14', dk(h.rock, .1), 2.4); if (dn) { L(c, 'M-32 4H32', INK, 2); L(c, 'M-32 18H32M-12 4V18M14 4V18M-22 18V32M2 18V32M24 18V32', dk(h.rock, .35), 2); c.fillStyle = '#0a1c2240'; c.fillRect(-32, 28, 64, 5); } }
      if (k === 'd') { E(c, 0, 24, 28, 6, '#0a1c2255'); F(c, 'M-24 24V-14H-14V-8H-5V-14H5V-8H14V-14H24V24Z', lt(h.rock, .28), INK, 2.2); F(c, 'M-24 24V-14H-15V24Z', h.rock, null); F(c, 'M-7 24V8Q0 0 7 8V24Z', '#3a2d28', INK, 2); L(c, 'M0 -14V-30', INK, 2.4); F(c, 'M0 -30 L16 -25 L0 -20Z', '#58a6b0', INK, 1.8); }
      if (k === 'v' || k === 'u') { E(c, 2, 24, 27, 6, '#0a1c2255'); F(c, 'M-20 24V-4H20V24Z', '#f3e6c8', INK, 2.2); F(c, 'M-20 24V-4H-8V24Z', '#cdb890', null); F(c, 'M-28 0 L-14 -26 H14 L28 0Z', '#c9583f', INK, 2.2); L(c, 'M-19 -9H20M-15 -18H15', '#8f3527', 2); F(c, 'M-5 24V8H6V24Z', '#7a4f31', INK, 1.8); F(c, 'M11 4H17V11H11Z', k === 'v' ? '#ffd76f' : '#53656b', INK, 1.6); F(c, 'M10 -26V-34H16V-24Z', '#8d8577', INK, 1.8); }
      if (k === 'c' || k === 'o') { E(c, 0, 16, 20, 5, '#0a1c2255'); F(c, 'M-17 -2H17V16H-17Z', '#9a5f34', INK, 2.2); F(c, k === 'c' ? 'M-18 -2Q-18 -14 0 -14Q18 -14 18 -2Z' : 'M-17 -2L-14 -18H14L17 -2Z', k === 'c' ? '#b97842' : '#3a2d28', INK, 2.2); L(c, 'M-10 -2V16M10 -2V16', '#e4bd5b', 3); F(c, 'M-4 -5H4V4H-4Z', '#e4bd5b', INK, 1.8); }
      if (k === 'g') { E(c, 0, 26, 28, 6, '#0a1c2255'); F(c, 'M-20 28 L-15 -46 H15 L20 28Z', '#f3ead6', INK, 2.4); F(c, 'M-20 28 L-15 -46 H-6 L-8 28Z', '#c9bea4', null); F(c, 'M-17.4 -10 L-16 -28 H16 L17.4 -10Z', '#d9503f', INK, 2); F(c, 'M-9 28V8Q0 -3 9 8V28Z', '#3a2d28', INK, 2.2); F(c, 'M-12 -46V-60H12V-46Z', '#9fd3d3', INK, 2.2); F(c, 'M-17 -60 L0 -74 L17 -60Z', '#d9503f', INK, 2.2); }
      if (k === 'L' || k === 'l') lamp(c, k === 'l');
      c.restore();
    }
    // 格線
    c.strokeStyle = '#0f2a3322'; c.lineWidth = 1; c.beginPath(); for (let x = 1; x < G.W; x++) { c.moveTo(x * T, 0); c.lineTo(x * T, G.H * T); } for (let y = 1; y < G.H; y++) { c.moveTo(0, y * T); c.lineTo(G.W * T, y * T); } c.stroke();
  }
  function lamp(c, on) {
    E(c, 0, 24, 22, 6, '#0a1c2255'); F(c, 'M-18 25 L-14 14 H14 L18 25Z', '#8e989a', INK, 2.2); F(c, 'M-8 14 L-5 -10 H5 L8 14Z', '#c9d0cb', INK, 2.2); F(c, 'M-8 14 L-5 -10 H-1 L-2 14Z', '#97a3a3', null);
    F(c, 'M-13 -10H13L10 -28H-10Z', on ? '#ffe08a' : '#40545c', INK, 2.2); if (on) { F(c, 'M-6 -11 Q-7 -20 0 -26 Q8 -19 6 -11Z', '#ff9a45', null); F(c, 'M-3 -11 Q-3 -16 0 -19 Q4 -15 3 -11Z', '#fff7d8', null); } L(c, 'M-4 -10L-3 -28M4 -10L3 -28', INK, 1.4); F(c, 'M-14 -28H14L0 -40Z', on ? '#d9503f' : '#6d5a58', INK, 2.2); F(c, 'M-15 -10H15V-6H-15Z', '#b08a4a', INK, 1.8);
  }
  // 霧與燈光層
  function fog(c, G, theme, lamps, R) {
    const h = TH[theme]; c.clearRect(0, 0, G.W * T, G.H * T); c.globalAlpha = h.fa; c.fillStyle = h.fog; c.fillRect(0, 0, G.W * T, G.H * T); c.globalAlpha = 1;
    c.globalCompositeOperation = 'destination-out'; lamps.forEach(l => { const X = l.x * T + 32, Y = l.y * T + 20, g = c.createRadialGradient(X, Y, 20, X, Y, (R + .7) * T); g.addColorStop(0, '#000'); g.addColorStop(.6, '#000c'); g.addColorStop(1, '#0000'); c.fillStyle = g; c.fillRect(0, 0, G.W * T, G.H * T); });
    c.globalCompositeOperation = 'source-over'; lamps.forEach(l => { const X = l.x * T + 32, Y = l.y * T + 14, g = c.createRadialGradient(X, Y, 4, X, Y, (R + .5) * T); g.addColorStop(0, '#ffd98a99'); g.addColorStop(.35, '#ffc46a40'); g.addColorStop(1, '#ffc46a00'); c.fillStyle = g; c.fillRect(0, 0, G.W * T, G.H * T); });
  }

  // ---- 大景：標題與戰鬥背景 ----
  function cloud(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); F(c, 'M-120 20 Q-124 -6 -88 -8 Q-76 -40 -34 -30 Q-8 -56 28 -32 Q66 -40 76 -10 Q120 -10 122 20Z', col, null); c.restore(); }
  function title(c, W, H, t) {
    const hz = H * .62, g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#123f4c'); g.addColorStop(.55, '#3b8287'); g.addColorStop(1, '#f2b28a'); c.fillStyle = g; c.fillRect(0, 0, W, hz + 2);
    for (let i = 0; i < 46; i++) E(c, hash(i, 1, 0) * W, hash(i, 2, 0) * hz * .6, 1.3, 1.3, `rgba(255,246,224,${.35 + .35 * Math.sin(t * 1.4 + i)})`);
    const lx = W * (W > H ? .78 : .74), s = Math.min(H / 640, W / 620) * 1.12, ly = hz + 26 * s;
    for (let i = 0; i < 3; i++) cloud(c, ((i * .43 + t * .006 * (i + 1)) % 1.4 - .2) * W, hz - (90 - i * 28) * s, s * (1.5 - i * .2), ['#6fa9a4', '#a9bea6', '#e8bd9a'][i]);
    // 遠島
    c.save(); c.translate(W * .1, hz); c.scale(s, s); F(c, 'M-220 4 Q-160 -34 -110 -40 Q-60 -92 -10 -60 Q30 -66 70 -26 Q120 -18 170 4Z', '#3c7780', null); F(c, 'M-10 -60 Q30 -66 70 -26 Q120 -18 170 4 L40 4 Q30 -30 -10 -60Z', '#5a9590', null); c.restore();
    // 海
    const q = c.createLinearGradient(0, hz, 0, H); q.addColorStop(0, '#e2a184'); q.addColorStop(.16, '#3f8a8c'); q.addColorStop(1, '#0f3844'); c.fillStyle = q; c.fillRect(0, hz, W, H - hz);
    // 光束
    const top = ly - 338 * s, a = Math.sin(t * .35) * .16; for (const [w, o] of [[.13, .16], [.06, .22]]) { c.save(); c.translate(lx, top); c.rotate(Math.PI + .1 + a); const b = c.createLinearGradient(0, 0, W * .95, 0); b.addColorStop(0, `rgba(255,236,176,${o * 3})`); b.addColorStop(1, 'rgba(255,236,176,0)'); c.fillStyle = b; c.beginPath(); c.moveTo(0, -5); c.lineTo(W, -W * w); c.lineTo(W, W * w); c.lineTo(0, 5); c.fill(); c.restore(); }
    for (let i = 0; i < 26; i++) { const y = hz + 10 + Math.pow(i / 26, 1.5) * (H - hz), x = (hash(i, 3, 0) * 1.2 - .1) * W + Math.sin(t * .6 + i) * 14, w = 20 + i * 4; L(c, `M${x} ${y}q${w / 2} ${-3 - i * .16} ${w} 0`, i % 4 ? '#8cc5bd66' : '#ffe2b888', 2); }
    // 燈塔島
    c.save(); c.translate(lx, ly); c.scale(s, s);
    F(c, 'M-230 34 Q-190 -16 -120 -22 Q-80 -66 -20 -58 Q60 -74 100 -30 Q190 -22 240 34 Q0 60 -230 34Z', '#4a6a5e', INK, 3); F(c, 'M-230 34 Q-190 -16 -120 -22 Q-80 -66 -20 -58 Q-90 -10 -40 44 Q-150 48 -230 34Z', '#2c4b4b', null); L(c, 'M20 -52 Q70 -52 92 -26 M120 -20 Q160 -12 186 6', '#a9c08a', 5);
    F(c, 'M-40 -50 L-25 -310 H25 L40 -50 Q0 -38 -40 -50Z', '#f6ead0', INK, 3.5); F(c, 'M-40 -50 L-25 -310 H-8 L-12 -44 Q-28 -44 -40 -50Z', '#c5b494', null); F(c, 'M-34.8 -140 L-31 -206 H31 L34.8 -140Z', '#d9503f', INK, 3); F(c, 'M-34.8 -140 L-31 -206 H-10 L-11 -140Z', '#a93a33', null);
    F(c, 'M-34 -310H34V-298H-34Z', '#8a5f3c', INK, 3); F(c, 'M-20 -310V-352H20V-310Z', '#ffe9a6', INK, 3); L(c, 'M-7 -310V-352M7 -310V-352', INK, 2.4); F(c, 'M-28 -352 Q0 -392 28 -352Z', '#d9503f', INK, 3); L(c, 'M0 -374V-392', INK, 3.4); F(c, 'M-10 -46V-78Q0 -90 10 -78V-46Z', '#5a3a2c', INK, 3); F(c, 'M-7 -240h12v18h-12z M-5 -110h12v18h-12z', '#3b6c74', INK, 2.6);
    c.restore(); const gl = c.createRadialGradient(lx, top, 2, lx, top, 130 * s); gl.addColorStop(0, '#fff4ca'); gl.addColorStop(.25, '#ffe29a99'); gl.addColorStop(1, '#ffe29a00'); c.fillStyle = gl; c.fillRect(lx - 140 * s, top - 140 * s, 280 * s, 280 * s);
    // 船與眾人
    const bx = W * (W > H ? .5 : .36), by = H * (W > H ? .9 : .84) + Math.sin(t * 1.1) * 5, k = s * 1.12; c.save(); c.translate(bx, by); c.rotate(Math.sin(t * .9) * .02); c.scale(k, k);
    L(c, 'M14 -20V-190', INK, 9); L(c, 'M14 -20V-190', '#8a5f3c', 5); F(c, 'M8 -184 Q-84 -150 -100 -56 Q-46 -72 8 -56Z', '#f6ead0', INK, 3.4); F(c, 'M8 -184 Q-84 -150 -100 -56 L-74 -62 Q-56 -138 8 -184Z', '#cdbd9b', null); E(c, -36, -98, 17, 17, '#d9503f', INK, 3); F(c, 'M-36 -108 Q-26 -98 -31 -90 H-41 Q-46 -98 -36 -108Z', '#ffe08a', null); F(c, 'M20 -178 Q74 -130 84 -62 L20 -62Z', '#e8d8b4', INK, 3.4); F(c, 'M14 -190 L40 -198 L14 -206Z', '#d9503f', INK, 2.6);
    ['yanjiu', 'fengke', 'hemian', 'shidun'].forEach((n, i) => sprite(c, n, { x: -92 + i * 38, y: -14, s: 1.02, t, ph: i, shadow: 0 })); sprite(c, 'luoxi', { x: 98, y: -18, s: 1.25, t, shadow: 0 });
    F(c, 'M-140 -30 Q0 -10 142 -40 Q124 26 82 34 H-88 Q-124 22 -140 -30Z', '#8f5736', INK, 4); F(c, 'M-140 -30 Q-124 22 -88 34 H-30 Q-90 14 -110 -26Z', '#663a28', null); L(c, 'M-128 -8 Q0 12 130 -14 M-112 12 Q0 28 114 10', '#5a3324', 2.6); L(c, 'M-140 -30 Q0 -10 142 -40', '#d8a764', 5); c.restore();
    for (let i = 0; i < 3; i++) L(c, `M${bx - 170 * k} ${by + 34 * k + i * 9}q${40 * k} -9 ${80 * k} 0t${80 * k} 0t${80 * k} 0t${90 * k} 0`, ['#d9f0e6cc', '#8cc5bd88', '#8cc5bd44'][i], 3.4);
    c.globalAlpha = .5; for (let i = 0; i < 3; i++) cloud(c, ((i * .5 + t * .012 * (i + 1)) % 1.5 - .25) * W, H + (4 - i * 10) * s, s * 2.1, '#cfe4df'); c.globalAlpha = 1;
  }
  function arena(c, W, H, theme, ka, kd) {
    const h = TH[theme], hz = H * .52, dark = theme === 'tower' || theme === 'temple' || theme === 'forest', g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, dark ? '#14323f' : '#4f9aa3'); g.addColorStop(1, dark ? mix(h.fog, '#8fb3ad', .4) : '#f5d7ae'); c.fillStyle = g; c.fillRect(0, 0, W, hz + 1);
    for (let i = 0; i < 3; i++) cloud(c, W * (.12 + i * .4), hz * (.3 + (i % 2) * .22), H / 420, dark ? '#ffffff14' : '#fff6e077');
    c.fillStyle = mix(h.rock, dark ? '#26424d' : '#cfe0cf', .5); c.beginPath(); c.moveTo(0, hz); for (let i = 0; i <= 10; i++) c.lineTo(W * i / 10, hz - (hash(i, 5, 0) * .5 + .2) * hz * .55); c.lineTo(W, hz); c.fill();
    if (theme === 'forest' || theme === 'shore') for (let i = 0; i < 15; i++) tree(c, W * i / 14, hz + 5, H / 260 * (.75 + hash(i, 6, 0) * .5), mix(h.tree, dark ? '#14323f' : '#cfe0cf', .3));
    if (theme === 'temple' || theme === 'tower') for (let i = 0; i < 6; i++) { const x = W * (i + .5) / 6, w = H * .055; F(c, `M${x - w} ${hz + 6}V${hz * .12}h${w * 2}V${hz + 6}Z`, mix(h.rock, h.fog, .3), INK, 2); F(c, `M${x + w * .3} ${hz + 6}V${hz * .12}h${w * .7}V${hz + 6}Z`, lt(h.rock, .15), null); F(c, `M${x - w * 1.4} ${hz * .12}h${w * 2.8}v${w * .7}h${-w * 2.8}Z`, h.rock, INK, 2); }
    if (theme === 'harbor') for (let i = 0; i < 5; i++) { const x = W * (.04 + i * .22), w = H * .17; F(c, `M${x} ${hz + 6}v${-w}h${w}v${w}Z`, ['#efe0bd', '#d7b58c', '#e6cfa6'][i % 3], INK, 2); F(c, `M${x - 8} ${hz + 6 - w}l${w * .3} ${-w * .5}h${w * .6}l${w * .3} ${w * .5}Z`, i % 2 ? '#c9583f' : '#4d8088', INK, 2); F(c, `M${x + w * .3} ${hz - w * .6}h${w * .22}v${w * .26}h${-w * .22}Z`, '#ffd76f', INK, 2); }
    const gr = k => ('sw'.includes(k) ? '#e0c896' : k === 'b' ? '#b98a57' : 'prdg#co'.includes(k) ? h.pave : h.g);
    [[0, ka], [1, kd]].forEach(([s, k]) => { const q = c.createLinearGradient(0, hz, 0, H), b = gr(k); q.addColorStop(0, dk(b, .12)); q.addColorStop(1, dk(b, .5)); c.fillStyle = q; c.fillRect(s * W / 2, hz, W / 2 + 1, H - hz); });
    for (let i = 0; i < 34; i++) { const y = hz + 8 + hash(i, 8, 0) * (H - hz), x = hash(i, 9, 0) * W; L(c, `M${x} ${y}l3 -7M${x + 6} ${y}v-9M${x + 12} ${y}l-3 -7`, '#0f2a3344', 2); }
  }
  return { LOOK, sprite, portrait, terrain, fog, lamp, title, arena, T, TH, F, E, L };
})();
