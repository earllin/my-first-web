// 原創點陣美術：全部由程式以像素繪製，不使用任何外部圖檔
'use strict';
const INK = '#1d1620';
const Art = (() => {
  const cache = {};
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dk = (c, t = .32) => mix(c, '#1b1230', t), lt = (c, t = .3) => mix(c, '#fff3d0', t);
  // 建立小畫布並提供像素工具
  function make(w, h, fn, outline) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    const p = (x, y, col, W = 1, H = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), W, H); };
    const poly = (pts, col) => { // 無反鋸齒多邊形
      const ys = pts.map(q => q[1]); g.fillStyle = col;
      for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
        const xs = [], yy = y + .5; for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [d, e] = pts[(i + 1) % pts.length]; if ((b <= yy) !== (e <= yy)) xs.push(a + (yy - b) / (e - b) * (d - a)); }
        xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) { const s = Math.round(xs[i]), e = Math.round(xs[i + 1]); if (e > s) g.fillRect(s, y, e - s, 1); }
      }
    };
    const line = (x0, y0, x1, y1, col, t = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) p(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, col, t, t); };
    const oval = (cx, cy, rx, ry, col) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y / (ry + .4)) ** 2)); p(cx - w, cy + y, col, w * 2 + 1); } };
    fn({ p, poly, line, oval, g });
    if (outline) {
      const d = g.getImageData(0, 0, w, h), s = d.data.slice(), [r, gg, b] = hex(outline), at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) d.data.set([r, gg, b, 255], (y * w + x) * 4);
      g.putImageData(d, 0, 0);
    }
    return c;
  }
  const memo = (k, f) => (cache[k] ??= f());

  // ---------- 地圖小人 16x18 ----------
  function hatSmall(q, L, dir) {
    const { p } = q, H = L.hatC, D = dk(H), back = dir === 'up';
    switch (L.hat) {
      case 'hero': p(4, 1, L.hair, 8, 3); p(5, 0, L.hair, 5, 1); p(3, 2, L.hair, 1, 4); p(12, 2, L.hair, 1, 4); p(4, 4, H, 8, 1); if (back) { p(6, 4, L.hair, 4, 6); p(5, 5, H, 1, 4); p(10, 5, H, 1, 4); } else if (dir === 'left' || dir === 'right') { const m = dir === 'left'; p(m ? 12 : 2, 3, L.hair, 2, 6); p(m ? 13 : 0, 4, H, 3, 1); p(m ? 14 : 0, 5, H, 1, 3); p(m ? 5 : 9, 5, L.hair, 1, 1); } else { p(6, 5, L.hair, 1, 1); p(9, 5, L.hair); p(13, 4, H, 2, 1); p(14, 5, H, 1, 3); } p(6, 1, lt(L.hair, .25), 3, 1); break;
      case 'scarf': p(4, 2, H, 8, 3); p(3, 4, D, 10, 1); if (dir === 'left') p(12, 4, H, 2, 3); else if (dir === 'right') p(2, 4, H, 2, 3); else p(12, 4, H, 2, 2); break;
      case 'band': p(4, 2, L.hair, 8, 3); p(3, 4, H, 10, 1); break;
      case 'bun': p(4, 2, L.hair, 8, 3); p(6, 0, L.hair, 4, 2); p(6, 2, H, 4, 1); break;
      case 'topknot': p(4, 2, L.hair, 8, 3); p(7, 0, L.hair, 2, 2); p(7, 1, H, 2, 1); break;
      case 'cloth': p(4, 1, H, 8, 4); p(4, 4, D, 8, 1); p(back ? 6 : 11, 3, D, back ? 4 : 2, 4); break;
      case 'crown': p(4, 3, L.hair, 8, 2); p(5, 1, H, 6, 2); p(6, 0, lt(H), 4, 1); break;
      case 'feather': p(4, 2, L.hair, 8, 3); p(3, 4, H, 10, 1); p(10, 0, H, 2, 3); p(12, 0, '#f4e2b0', 1, 2); break;
      case 'plume': p(4, 1, H, 8, 4); p(3, 4, D, 10, 1); p(7, 0, '#d8472b', 3, 2); p(5, 2, lt(H), 2, 1); break;
      case 'horn': p(4, 1, H, 8, 4); p(3, 4, D, 10, 1); p(2, 0, L.trim, 1, 3); p(13, 0, L.trim, 1, 3); p(3, 2, L.trim); p(12, 2, L.trim); break;
      default: p(4, 1, H, 8, 4); p(3, 4, D, 10, 1); p(7, 0, L.trim, 2, 2); p(5, 2, lt(H), 2, 1);
    }
  }
  const walker = (L, dir, f) => memo('w' + (L.id ??= Math.random()) + dir + f, () => make(16, 18, q => {
    const { p } = q, B = L.body, D = dk(B), s = L.skin, side = dir === 'left' || dir === 'right', m = dir === 'left' ? -1 : 1;
    if (L.cape && dir !== 'down') p(side ? (m > 0 ? 3 : 10) : 4, 9, L.cape, side ? 3 : 8, 7);
    if (L.cape && dir === 'down') { p(3, 10, L.cape, 1, 5); p(12, 10, L.cape, 1, 5); }
    p(5, 15, '#4a3228', 2, f ? 1 : 2); p(9, 15, '#4a3228', 2, f ? 2 : 1);
    if (!(L.cape && dir === 'up')) { p(4, 9, B, 8, 6); p(4, 13, D, 8, 2); p(4, 12, L.trim, 8, 1); if (dir === 'down') { p(7, 9, L.trim, 2, 3); } p(m > 0 ? 4 : 10, 9, D, 1, 4); } else { p(4, 9, L.cape, 8, 6); p(4, 14, dk(L.cape), 8, 1); p(5, 9, L.trim, 6, 1); }
    if (side) { p(7, 10, D, 2, 3); p(7 + (f ? m : 0), 12, s, 2, 1); } else { p(3, 10 - f + 1, D, 1, 3); p(12, 10 + f - 0, D, 1, 3); p(3, 13 - f, s); p(12, 12 + f, s); }
    p(4, 3, s, 8, 6); p(4, 8, dk(s, .2), 8, 1);
    if (dir === 'up') p(4, 3, L.hair, 8, 5); else if (side) { p(m > 0 ? 4 : 8, 4, L.hair, 4, L.fem ? 5 : 3); p(m > 0 ? 10 : 5, 6, INK, 1, 2); } else { p(4, 4, L.hair, 1, 3); p(11, 4, L.hair, 1, 3); p(6, 6, INK, 1, 2); p(9, 6, INK, 1, 2); if (L.fem) { p(3, 5, L.hair, 1, 5); p(12, 5, L.hair, 1, 5); } }
    if (L.beard && dir !== 'up') { const l = { thin: 1, short: 1, full: 2, long: 4 }[L.beard]; if (side) p(m > 0 ? 9 : 5, 8, L.hair, 2, l); else p(L.beard === 'full' ? 5 : 7, 8, L.hair, L.beard === 'full' ? 6 : 2, l); }
    hatSmall(q, L, dir);
  }, INK));

  // ---------- 戰場武將 44x40（面向右） ----------
  function beast(L) {
    return make(44, 40, ({ p, poly, oval }) => {
      const B = L.body, D = dk(B), W = L.trim, cat = L.beast === 'tiger';
      poly([[8, 22], [14, 19], [30, 19], [33, 24], [30, 30], [10, 30]], B); poly([[10, 28], [30, 28], [28, 31], [12, 31]], W);
      for (const x of [10, 14, 26, 30]) { p(x, 28, x % 4 ? D : B, 3, 9); p(x, 36, W, 4, 2); }
      if (cat) { poly([[8, 22], [3, 18], [2, 10], [5, 10], [6, 16], [10, 20]], B); p(2, 10, INK, 3, 2); p(3, 15, INK, 2, 1); } else poly([[9, 22], [2, 24], [0, 30], [6, 28], [11, 26]], D);
      oval(33, 18, 6, 6, B); p(29, 9, B, 3, 5); p(35, 9, B, 3, 5); p(30, 10, D, 1, 3); poly([[34, 18], [42, 19], [42, 23], [34, 24]], cat ? W : B); p(40, 18, INK, 3, 2); p(36, 15, '#f7d24a', 2, 2); p(37, 15, INK, 1, 2); p(36, 22, '#fff', 1, 2); p(39, 22, '#fff', 1, 2);
      if (cat) for (const x of [13, 18, 23, 28]) { p(x, 19, INK, 2, 5); p(x + 1, 23, INK, 1, 3); } else for (const x of [14, 19, 24]) p(x, 19, D, 4, 2);
      if (cat) { p(31, 12, INK, 4, 1); p(32, 14, INK, 2, 1); }
    }, INK);
  }
  const fighter = (L, pose = 0) => memo('f' + (L.id ??= Math.random()) + pose, () => L.beast ? beast(L) : make(44, 40, q => {
    const { p, poly, line, oval } = q, B = L.body, D = dk(B), H = lt(B), s = L.skin, tr = L.trim, up = L.horse ? -5 : 0, X = L.horse ? 1 : 0;
    if (L.horse) { const h = L.horse, hd = dk(h); poly([[6, 24], [12, 22], [28, 22], [31, 27], [28, 32], [8, 32]], h); poly([[27, 25], [31, 13], [36, 11], [40, 17], [38, 19], [35, 18], [32, 30]], h); p(31, 11, hd, 2, 12); p(35, 9, h, 2, 3); p(36, 14, INK); for (const x of [8, 12, 24, 28]) { p(x, 30, x % 8 ? hd : h, 3, 8); p(x, 37, INK, 3, 1); } poly([[6, 24], [2, 27], [3, 34], [6, 30]], hd); p(14, 22, tr, 9, 6); p(14, 27, '#8c2f34', 9, 2); }
    const y = up;
    if (L.cape) { poly([[15, 14 + y], [20, 14 + y], [17, 34 + y], [7 - pose, 35 + y], [10, 26 + y]], L.cape); poly([[14, 18 + y], [16, 18 + y], [12, 34 + y], [9, 34 + y]], dk(L.cape)); }
    if (!L.horse) { poly([[14, 28], [19, 28], [18 - pose, 36], [13 - pose, 36]], '#4a3a3c'); poly([[20, 28], [25, 28], [26 + pose, 36], [21 + pose, 36]], '#5a4848'); p(12 - pose, 35, '#2c2126', 7, 3); p(21 + pose, 35, '#3a2a2c', 7, 3); } else { p(17, 23, '#5a4848', 5, 7); p(17, 29, '#2c2126', 6, 3); }
    // 軀幹、甲裙
    poly([[13, 14 + y], [26, 14 + y], [26, 24 + y], [14, 24 + y]], B); p(13, 15 + y, D, 3, 9); p(22, 16 + y, H, 2, 6);
    poly([[13, 23 + y], [26, 23 + y], [28, 31 + y], [12, 31 + y]], D); for (let i = 0; i < 4; i++) p(13 + i * 4, 25 + y, B, 3, 5); p(13, 23 + y, tr, 14, 2); p(20, 22 + y, lt(tr), 3, 3);
    if (/helm|plume|horn/.test(L.hat)) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) p(17 + i * 3, 16 + j * 2 + y, dk(B, .5)); else { line(17, 14 + y, 20, 21 + y, tr); line(24, 14 + y, 20, 21 + y, tr); }
    // 頭
    const hy = y; poly([[15, 5 + hy], [26, 5 + hy], [26, 12 + hy], [23, 14 + hy], [16, 14 + hy]], s); p(15, 6 + hy, L.hair, 4, L.fem ? 11 : 6); p(23, 9 + hy, INK, 1, 2); p(22, 7 + hy, L.hair, 3, 1); p(26, 10 + hy, s, 1, 2); p(17, 13 + hy, dk(s, .25), 6, 1);
    if (L.beard) { const n = { thin: 3, short: 3, full: 5, long: 10 }[L.beard]; if (L.beard === 'full') p(18, 11 + hy, L.hair, 8, 5); else p(22, 12 + hy, L.hair, 3, n); p(22, 11 + hy, L.hair, 4, 1); }
    const h = L.hatC, hd = dk(h), hl = lt(h);
    switch (L.hat) {
      case 'hero': poly([[14, 7 + hy], [14, 3 + hy], [17, 1 + hy], [23, 0 + hy], [27, 3 + hy], [27, 7 + hy], [24, 5 + hy], [18, 5 + hy]], L.hair); poly([[14, 3 + hy], [9 - pose, 4 + hy], [6 - pose, 14 + hy], [10, 17 + hy], [13, 10 + hy], [16, 6 + hy]], L.hair); p(18, 2 + hy, lt(L.hair, .25), 5, 1); p(14, 5 + hy, h, 13, 2); line(13, 6 + hy, 4 - pose, 4 + hy, h, 2); line(13, 7 + hy, 3 - pose, 10 + hy, h, 2); p(25, 7 + hy, L.hair, 1, 2); break;
      case 'scarf': poly([[14, 6 + hy], [16, 2 + hy], [24, 2 + hy], [27, 6 + hy]], h); p(14, 6 + hy, hd, 13, 1); poly([[14, 5 + hy], [6 - pose, 6 + hy], [4 - pose, 10 + hy], [9, 9 + hy], [14, 8 + hy]], h); p(17, 3 + hy, hl, 4, 1); break;
      case 'band': p(15, 2 + hy, L.hair, 11, 4); p(14, 5 + hy, h, 13, 2); p(10, 6 + hy, h, 4, 2); break;
      case 'bun': p(15, 2 + hy, L.hair, 11, 4); oval(19, 0 + hy + 1, 3, 1, L.hair); p(17, 3 + hy, h, 6, 1); p(12, 2 + hy, tr, 5, 1); break;
      case 'cloth': poly([[14, 6 + hy], [15, 1 + hy], [24, 0 + hy], [27, 6 + hy]], h); p(14, 6 + hy, hd, 13, 1); poly([[14, 5 + hy], [11, 14 + hy], [14, 14 + hy], [16, 7 + hy]], hd); break;
      case 'crown': p(15, 4 + hy, L.hair, 11, 2); poly([[16, 4 + hy], [17, 0 + hy], [25, 0 + hy], [25, 4 + hy]], h); p(17, 1 + hy, hl, 8, 1); p(12, 2 + hy, lt(h), 15, 1); break;
      case 'feather': p(15, 2 + hy, L.hair, 11, 4); p(14, 5 + hy, h, 13, 2); poly([[16, 5 + hy], [10, 0 + hy], [13, 0 + hy], [18, 5 + hy]], '#f4e2b0'); poly([[15, 5 + hy], [6, 2 + hy], [8, 1 + hy], [17, 4 + hy]], h); break;
      case 'plume': poly([[14, 7 + hy], [15, 2 + hy], [25, 2 + hy], [27, 7 + hy]], h); p(14, 6 + hy, tr, 13, 1); p(17, 3 + hy, hl, 4, 2); poly([[21, 2 + hy], [18, 0 + hy], [9 - pose, 1 + hy], [7 - pose, 7 + hy], [12, 4 + hy], [19, 3 + hy]], '#d8472b'); p(14, 7 + hy, hd, 3, 6); break;
      case 'horn': poly([[14, 7 + hy], [15, 2 + hy], [25, 2 + hy], [27, 7 + hy]], h); p(14, 6 + hy, tr, 13, 1); poly([[15, 4 + hy], [9, 1 + hy], [9, -3 + hy + 3], [13, 0 + hy], [17, 3 + hy]], tr); poly([[24, 3 + hy], [28, 0 + hy], [30, 0 + hy], [29, 4 + hy], [26, 6 + hy]], tr); p(14, 7 + hy, hd, 3, 6); break;
      case 'topknot': p(15, 2 + hy, L.hair, 11, 4); p(19, 0 + hy, L.hair, 3, 2); break;
      default: poly([[14, 7 + hy], [16, 2 + hy], [24, 2 + hy], [27, 7 + hy]], h); p(14, 6 + hy, tr, 13, 1); p(19, 0 + hy, tr, 2, 3); p(17, 3 + hy, hl, 3, 2); p(14, 7 + hy, hd, 3, 6);
    }
    // 手臂與兵器
    const ax = 27 + pose * 3, ay = 19 + y - pose, st = '#dfe6e4', wd = '#7a4a2a';
    const arm = () => { poly([[14, 14 + y], [19, 14 + y], [20, 19 + y], [15, 20 + y]], /helm|plume|horn/.test(L.hat) ? tr : H); line(18, 18 + y, ax - 1, ay, D, 3); p(ax - 1, ay, s, 3, 3); };
    switch (L.wp) {
      case 'spear': line(8 + pose * 4, 27 + y, 38 + pose * 3, 13 + y, wd, 2); arm(); poly([[36 + pose * 3, 12 + y], [43, 9 + y], [40 + pose * 2, 15 + y]], st); p(35 + pose * 3, 14 + y, '#d8472b', 3, 3); break;
      case 'blade': line(12 + pose * 3, 33 + y, 31 + pose * 3, 12 + y, wd, 2); arm(); poly([[29 + pose * 3, 13 + y], [34 + pose * 3, 2 + y], [40, 1 + y], [40, 7 + y], [34 + pose * 2, 15 + y]], st); line(31 + pose * 3, 12 + y, 38, 3 + y, '#9fb0b4'); break;
      case 'sword': arm(); poly([[ax + 1, ay], [ax + 3, ay - 1], [Math.min(43, ax + 14), ay - 11], [Math.min(43, ax + 14), ay - 7], [ax + 4, ay + 2]], st); p(ax, ay - 1, tr, 3, 2); break;
      case 'bow': arm(); for (let i = -9; i <= 9; i++) p(33 - (i * i) / 14, 18 + y + i, wd, 2, 1); line(27, 9 + y, 27 - pose * 5, 18 + y, '#f0e6cc'); line(27 - pose * 5, 18 + y, 27, 27 + y, '#f0e6cc'); line(24 - pose * 4, 18 + y, 38, 18 + y, st); break;
      case 'fan': arm(); poly([[ax, ay], [ax + 2, ay - 9], [ax + 7, ay - 9], [ax + 10, ay - 5], [ax + 2, ay + 2]], '#f3ead2'); line(ax + 1, ay, ax + 4, ay - 8, '#b8a888'); line(ax + 1, ay, ax + 8, ay - 5, '#b8a888'); break;
      case 'shield': line(20, 26 + y, 39, 9 + y, st, 1); arm(); poly([[25 + pose, 12 + y], [35 + pose, 12 + y], [35 + pose, 28 + y], [30 + pose, 32 + y], [25 + pose, 28 + y]], '#8a7a5c'); poly([[27 + pose, 14 + y], [33 + pose, 14 + y], [33 + pose, 27 + y], [30 + pose, 29 + y], [27 + pose, 27 + y]], h); p(29 + pose, 18 + y, tr, 3, 5); break;
      default: arm();
    }
  }, INK));
  const trooper = (col, f) => memo('t' + col + f, () => make(8, 10, ({ p }) => { p(2, 2, '#dba578', 3, 2); p(2, 1, dk(col), 3, 1); p(1, 4, col, 5, 3); p(1 + f, 7, '#33262a', 1, 2); p(4 - f, 7, '#33262a', 1, 2); p(6, 1, '#d8dcd4', 1, 2); p(6, 3, '#7a4a2a', 1, 5); }, INK));

  // ---------- 肖像 48x48 ----------
  const portrait = L => memo('p' + (L.id ??= Math.random()), () => make(48, 48, q => {
    const { p, poly, line, oval } = q, s = L.skin, sd = dk(s, .2), sl = lt(s, .35), h = L.hair, hl = lt(h, .22), B = L.body, H = L.hatC, HD = dk(H), HL = lt(H), tr = L.trim, armor = /helm|plume|horn/.test(L.hat);
    const bg = L.hero ? '#d9a04c' : L.fem ? '#c9803c' : armor ? '#56665f' : '#8c7a4c'; p(0, 0, bg, 48, 48); for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if ((x + y) % 2 === 0 && y > 14 + Math.sin(x / 7) * 6) p(x, y, dk(bg, .22)); for (let y = 34; y < 48; y++) for (let x = 0; x < 48; x++) if ((x + y) % 2) p(x, y, dk(bg, .22));
    if (L.fem) { poly([[12, 14], [36, 14], [39, 42], [9, 42]], h); line(12, 22, 11, 40, hl); }
    if (L.hero) { poly([[30, 6], [40, 8], [44, 20], [42, 36], [37, 44], [36, 28], [32, 14]], h); line(39, 12, 41, 32, hl); }
    if (L.cape) poly([[2, 48], [6, 36], [16, 33], [32, 33], [42, 36], [46, 48]], L.cape);
    // 肩、胸
    poly([[5, 48], [9, 38], [19, 34], [29, 34], [39, 38], [43, 48]], B); poly([[5, 48], [9, 38], [15, 36], [13, 48]], dk(B)); poly([[34, 37], [39, 38], [42, 48], [37, 48]], lt(B, .18));
    if (armor) { for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) p(13 + i * 3 - (j % 2), 39 + j * 3, dk(B, .45), 2, 1); poly([[3, 46], [7, 37], [15, 36], [14, 44]], tr); poly([[33, 36], [41, 37], [45, 46], [34, 44]], tr); line(5, 44, 14, 42, dk(tr)); line(34, 42, 43, 44, dk(tr)); }
    p(19, 29, sd, 10, 7); poly([[18, 34], [30, 34], [24, 42]], armor ? tr : s); if (!armor) { line(17, 34, 24, 43, tr, 2); line(30, 34, 24, 43, tr, 2); }
    // 臉
    const w = L.fem || L.hero ? 9 : 10; poly([[24 - w, 12], [24 + w, 12], [24 + w, 23], [24 + w - 3, 30], [27, L.fem ? 33 : 34], [L.hero ? 22 : 21, L.fem ? 33 : 34], [24 - w + 3, 30], [24 - w, 23]], s);
    poly([[24 - w, 12], [24 - w + 3, 12], [24 - w + 3, 24], [21, 33], [24 - w + 3, 30], [24 - w, 23]], sd); p(28, 24, sl, 3, 2); p(24 - w - 1, 20, sd, 2, 5); p(24 + w, 20, s, 1, 5);
    // 五官
    const br = L.hair, fierce = L.beard === 'full'; for (const [x, m] of [[17, 1], [27, -1]]) { p(x, 20, '#fff8e6', 5, 3); p(x, 19, INK, 5, 1); p(x + 2, 20, L.fem ? '#5a2f1c' : '#2a2024', 2, 3); p(x + 2, 20, '#fff'); if (L.hero) { p(x + 1, 20, '#6a3f22', 3, 3); p(x + 2, 21, INK, 1, 2); p(x + 1, 20, '#fff'); p(m > 0 ? x - 1 : x + 5, 18, INK, 1, 2); line(x - (m > 0 ? 1 : 0), m > 0 ? 15 : 17, x + 4 + (m > 0 ? 0 : 1), m > 0 ? 17 : 15, br); line(x, m > 0 ? 16 : 18, x + 4, m > 0 ? 18 : 16, br); } else if (L.fem) { p(m > 0 ? x - 1 : x + 5, 19, INK, 1, 2); line(x, 16, x + 4, 16, br); } else { line(x, fierce ? 15 : 17 - (m > 0 ? 0 : 1), x + 4, fierce ? 17 : 17 - (m > 0 ? 1 : 0), br, 2); if (fierce && m < 0) { p(x, 16, br, 2, 2); p(x + 3, 15, s, 2, 2); p(x + 3, 14, br, 2, 2); } } p(x, 23, sd, 4, 1); }
    if (L.patch) { p(26, 18, INK, 8, 7); line(14, 15, 34, 20, INK, 1); p(27, 19, '#4a3a3c', 5, 1); }
    p(24, 21, sd, 1, 4); p(23, 25, dk(s, .3), 3, 1); if (L.fem) { p(22, 28, '#b8392e', 4, 1); p(22, 29, '#d8644e', 3, 1); p(16, 25, mix(s, '#e06a4a', .35), 3, 2); p(30, 25, mix(s, '#e06a4a', .35), 3, 2); } else if (L.hero) { p(21, 29, '#a8503c', 6, 1); p(27, 28, '#a8503c'); p(22, 30, sl, 4, 1); } else p(21, 29, dk(s, .5), 6, 1);
    if (L.beard) { poly([[19, 27], [24, 26], [29, 27], [30, 29], [24, 28], [18, 29]], h); if (L.beard === 'full') { poly([[14, 22], [16, 22], [18, 29], [22, 31], [26, 31], [30, 29], [32, 22], [34, 22], [33, 32], [28, 38], [20, 38], [15, 32]], h); p(21, 29, '#8a3a30', 6, 1); line(18, 32, 20, 36, hl); line(27, 33, 26, 37, hl); } else if (L.beard === 'short') { poly([[20, 31], [28, 31], [27, 36], [21, 36]], h); p(22, 32, hl, 1, 3); } else if (L.beard === 'thin') poly([[23, 31], [26, 31], [25, 38], [24, 38]], h); else { poly([[18, 30], [30, 30], [29, 40], [25, 47], [22, 47], [19, 40]], h); line(21, 33, 23, 44, hl); line(27, 33, 25, 43, dk(h, .2)); p(21, 29, dk(s, .5), 6, 1); } }
    // 鬢髮與冠
    p(13, 13, h, 3, L.fem ? 14 : 9); p(32, 13, h, 3, L.fem ? 14 : 9);
    switch (L.hat) {
      case 'hero': poly([[11, 19], [11, 9], [16, 4], [24, 1], [33, 3], [37, 9], [37, 19], [34, 15], [15, 14]], h); poly([[16, 4], [13, 1], [21, 2]], h); poly([[26, 3], [32, 0], [32, 5]], h); p(12, 11, H, 25, 3); p(12, 13, HD, 25, 1); p(14, 11, HL, 7, 1); poly([[13, 10], [22, 8], [20, 14], [17, 18], [17, 14], [13, 20]], h); poly([[22, 8], [30, 8], [27, 13], [23, 17], [24, 12]], h); poly([[29, 8], [36, 10], [35, 19], [32, 14]], h); line(17, 6, 26, 4, hl, 2); line(16, 11, 18, 15, hl); poly([[36, 11], [43, 7], [47, 2], [47, 6], [43, 12], [37, 14]], H); poly([[36, 12], [42, 15], [46, 23], [43, 22], [40, 17], [36, 15]], HD); break;
      case 'scarf': poly([[12, 15], [13, 7], [19, 3], [29, 3], [35, 7], [36, 15]], H); poly([[12, 13], [36, 13], [36, 16], [12, 16]], HD); line(17, 6, 25, 5, HL, 2); line(16, 10, 30, 8, HD); poly([[34, 10], [44, 7], [47, 13], [42, 13], [45, 20], [38, 17], [34, 14]], H); line(36, 12, 43, 10, HD); poly([[15, 16], [21, 16], [16, 20]], h); break;
      case 'band': poly([[12, 15], [13, 6], [20, 3], [29, 3], [35, 7], [36, 15]], h); line(18, 6, 26, 5, hl); p(12, 12, H, 24, 4); p(12, 15, HD, 24, 1); p(22, 11, tr, 5, 5); poly([[36, 12], [43, 15], [41, 19], [36, 16]], H); break;
      case 'bun': poly([[12, 17], [13, 8], [20, 5], [29, 5], [35, 8], [36, 17], [30, 12], [22, 11], [16, 15]], h); oval(24, 4, 6, 3, h); line(20, 3, 25, 2, hl); p(18, 7, H, 13, 2); line(9, 4, 38, 7, tr); p(8, 3, H, 3, 3); line(17, 10, 24, 9, hl); break;
      case 'topknot': poly([[12, 17], [13, 8], [20, 5], [29, 5], [35, 8], [36, 17], [30, 12], [18, 12]], h); oval(24, 3, 3, 3, h); p(21, 5, H, 7, 2); line(17, 9, 25, 8, hl); break;
      case 'cloth': poly([[11, 15], [14, 3], [31, 2], [37, 15]], H); p(11, 13, HD, 26, 3); line(17, 5, 28, 4, HL); line(20, 6, 18, 12, HD); poly([[35, 12], [40, 28], [36, 28], [33, 16]], HD); break;
      case 'crown': poly([[12, 16], [13, 9], [35, 9], [36, 16], [30, 12], [18, 12]], h); poly([[16, 10], [18, 1], [31, 1], [33, 10]], H); p(17, 7, HD, 15, 2); line(20, 3, 29, 3, HL); line(7, 6, 41, 6, lt(H)); oval(24, 4, 1, 2, '#d8472b'); break;
      case 'feather': poly([[12, 16], [13, 7], [20, 4], [29, 4], [35, 7], [36, 16], [30, 13], [18, 13]], h); p(12, 11, H, 24, 4); p(12, 14, HD, 24, 1); poly([[32, 12], [36, 0], [41, 0], [36, 13]], '#f4e2b0'); poly([[34, 13], [44, 4], [47, 7], [37, 15]], H); line(34, 11, 38, 1, '#b89c68'); break;
      default: { poly([[11, 18], [12, 8], [18, 3], [30, 3], [36, 8], [37, 18]], H); poly([[11, 18], [12, 8], [16, 5], [16, 18]], HD); line(20, 5, 27, 4, HL, 2); p(11, 13, tr, 26, 3); p(11, 15, dk(tr), 26, 1); poly([[21, 16], [24, 9], [27, 16]], lt(tr)); p(23, 13, '#d8472b', 3, 2); poly([[10, 16], [15, 16], [14, 30], [11, 28]], HD); poly([[33, 16], [38, 16], [37, 28], [34, 30]], H); p(11, 26, tr, 3, 1); p(34, 26, tr, 3, 1);
        if (L.hat === 'plume') { poly([[22, 4], [24, 0], [38, 0], [46, 8], [44, 16], [39, 8], [30, 4]], '#d8472b'); line(28, 2, 39, 5, '#f0835a'); } else if (L.hat === 'horn') { poly([[15, 9], [6, 6], [4, 0], [9, 0], [13, 5], [18, 6]], tr); poly([[33, 9], [42, 6], [44, 0], [39, 0], [35, 5], [30, 6]], tr); } else { p(23, 0, tr, 3, 5); poly([[23, 1], [17, 0], [31, 0]], '#d8472b'); } }
    }
  }));

  // ---------- 圖磚 ----------
  const PAL = { g: '#a9a24a', g2: '#97913f', g3: '#bdb35a', dirt: '#d3a868', dirt2: '#bd8f52', wat: '#2d7d86', wat2: '#3f98a0', wat3: '#8fd0c8' };
  const tile = (ch, v, f, dark) => memo('T' + ch + v + f + (dark || ''), () => make(16, 16, q => {
    const { p, poly, line, oval } = q, r = rng(ch.charCodeAt(0) * 31 + v * 7 + 1), P = PAL;
    const grass = () => { p(0, 0, P.g, 16, 16); for (let i = 0; i < 9; i++) p(r() * 16, r() * 16, r() > .5 ? P.g2 : P.g3, 1 + (r() * 2 | 0), 1); if (v % 3 === 1) { const x = 3 + r() * 9 | 0, y = 4 + r() * 8 | 0; p(x, y, P.g2, 1, 3); p(x + 2, y - 1, P.g2, 1, 4); p(x + 4, y, P.g2, 1, 3); } if (v === 5) { p(5, 9, '#e8dca0', 2, 2); p(10, 5, '#d8472b', 1, 1); } };
    const stone = () => { p(0, 0, '#c2b79a', 16, 16); for (const [x, y, w] of [[0, 0, 7], [8, 0, 7], [-4, 8, 7], [4, 8, 7], [12, 8, 7]]) { p(x, y, '#cfc5aa', w, 7); p(x, y + 6, '#b0a588', w, 1); } p(0, 7, '#9a8f74', 16, 1); p(0, 15, '#9a8f74', 16, 1); p(7, 0, '#9a8f74', 1, 7); p(15, 0, '#9a8f74', 1, 7); p(3, 8, '#9a8f74', 1, 7); p(11, 8, '#9a8f74', 1, 7); };
    const floor = () => { if (!dark) { grass(); return; } p(0, 0, '#5b5160', 16, 16); p(0, 0, '#675c6a', 15, 15); p(1, 1, '#61566a', 13, 13); if (v % 4 === 1) line(4, 5, 9, 11, '#4a4150'); for (let i = 0; i < 4; i++) p(r() * 14, r() * 14, '#706478'); };
    const water = () => { p(0, 0, P.wat, 16, 16); for (let i = 0; i < 3; i++) { const x = (r() * 12 + f * 2) % 13 | 0, y = 2 + i * 5; p(x, y, P.wat2, 5, 1); p(x + 1, y - 1, i === v % 3 ? P.wat3 : P.wat2, 3, 1); } };
    switch (ch) {
      case '.': case 'E': grass(); if (ch === 'E') p(0, 0, P.dirt, 16, 16); break;
      case ',': p(0, 0, '#8d8a3c', 16, 16); for (let y = 0; y < 16; y += 4) { p(0, y + 3, '#6f7a44', 16, 1); for (let x = (y / 4 % 2) * 2; x < 16; x += 4) { p(x, y, '#e0bf52', 1, 3); p(x + 1, y + 1, '#c79a35', 1, 2); } } break;
      case '_': p(0, 0, P.dirt, 16, 16); for (let i = 0; i < 9; i++) p(r() * 15, r() * 16, r() > .5 ? P.dirt2 : '#e2bd80', 2, 1); break;
      case ':': stone(); break;
      case '~': water(); break;
      case '=': p(0, 0, P.wat, 16, 16); for (let i = 0; i < 4; i++) { p(i * 4, 1, '#a8733f', 3, 14); p(i * 4 + 3, 1, '#6d4527', 1, 14); p(i * 4, 2, '#c08d54', 3, 1); } p(0, 0, '#6d4527', 16, 1); p(0, 15, '#4c2f1f', 16, 1); break;
      case 'T': { grass(); const c = v % 5 === 0 ? '#c4532c' : v % 5 === 3 ? '#d98a32' : '#5f7a3c', d = dk(c), l = lt(c, .28); p(7, 11, '#5a3a26', 3, 4); p(3, 14, dk(P.g, .3), 11, 1); oval(8, 6, 6, 5, d); oval(7, 5, 5, 4, c); p(4, 3, l, 3, 1); p(7, 2, l, 2, 1); p(9, 6, l, 2, 1); p(5, 7, d, 2, 1); p(11, 8, INK, 1, 1); break; }
      case '^': { grass(); const a = v % 2; poly([[0, 16], [7 - a, 1], [16, 16]], '#7d6a5c'); poly([[7 - a, 1], [16, 16], [8, 16], [9, 9]], '#5a4a4c'); poly([[7 - a, 1], [10 - a, 5], [7, 6], [4, 6]], '#d9cdb0'); line(4, 10, 6, 13, '#938070'); p(2, 14, '#93884a', 3, 2); break; }
      case 't': grass(); p(1, 6, '#b8a582', 14, 9); p(1, 6, '#8c7a5c', 14, 1); for (let i = 0; i < 4; i++) p(1 + i * 4, 4, '#b8a582', 2, 2); poly([[3, 5], [8, 0], [13, 5]], '#b5402a'); p(5, 5, '#e6d3a6', 6, 2); p(6, 9, '#4a2f26', 4, 6); p(7, 10, '#7a4a2a', 2, 5); break;
      case 'l': grass(); for (let i = 0; i < 5; i++) { p(1 + i * 3, 7, '#8a5a34', 2, 8); p(1 + i * 3, 6, '#c89a62', 2, 1); } p(0, 10, '#5a3826', 16, 1); p(4, 2, '#a8733f', 8, 6); p(4, 7, '#5a3826', 8, 1); poly([[2, 3], [8, -1], [14, 3]], '#4b5a7a'); p(6, 4, INK, 4, 2); p(6, 10, INK, 4, 5); break;
      case 'G': p(0, 0, P.dirt, 16, 16); p(0, 2, '#6d4527', 16, 2); p(0, 10, '#6d4527', 16, 2); for (let i = 0; i < 4; i++) { p(i * 4 + 1, 0, '#a8733f', 2, 15); p(i * 4 + 1, 0, '#e2c08a', 2, 1); } p(5, 5, '#b5402a', 6, 5); break;
      case 'r': p(0, 0, '#8a3a2c', 16, 16); p(0, 0, '#5c2822', 16, 3); p(0, 1, '#b86a48', 16, 1); for (let x = 0; x < 16; x += 4) { p(x, 4, '#a84a34', 3, 12); p(x + 3, 4, '#6a2c26', 1, 12); p(x, 9, '#6a2c26', 3, 1); } break;
      case 'R': p(0, 0, '#8a3a2c', 16, 16); for (let x = 0; x < 16; x += 4) { p(x, 0, '#a84a34', 3, 12); p(x + 3, 0, '#6a2c26', 1, 12); p(x, 5, '#6a2c26', 3, 1); oval(x + 1, 12, 1, 1, '#d08a5a'); } p(0, 14, '#4a2220', 16, 2); break;
      case 'W': case 'D': case 'S': p(0, 0, '#e2d3ac', 16, 16); p(0, 0, '#a8946c', 16, 2); p(0, 14, '#8c7452', 16, 2); p(0, 0, '#6d3a26', 1, 16); if (ch === 'W') { p(4, 4, '#6d3a26', 8, 7); p(5, 5, '#f0d58a', 6, 5); p(7, 5, '#6d3a26', 1, 5); p(5, 7, '#6d3a26', 6, 1); } if (ch === 'D') { p(2, 1, '#6d3a26', 12, 15); p(3, 3, '#33222a', 10, 13); p(3, 3, '#b5402a', 10, 3); p(6, 3, '#d9603c', 1, 3); p(9, 3, '#d9603c', 1, 3); } if (ch === 'S') { p(2, 2, '#4a2f26', 12, 11); p(3, 3, '#d9b46a', 10, 9); } break;
      case 'F': grass(); for (let i = 0; i < 4; i++) { p(i * 4, 3, '#a8733f', 3, 12); p(i * 4 + 3, 3, '#5a3826', 1, 12); poly([[i * 4, 4], [i * 4 + 1.5, 0], [i * 4 + 3, 4]], '#c89a62'); } p(0, 8, '#6d4527', 16, 2); break;
      case 'P': if (dark) floor(); else p(0, 0, P.dirt, 16, 16); p(4, 1, '#b5402a', 8, 14); p(4, 1, '#7c2a22', 2, 14); p(9, 1, '#d8694a', 1, 14); p(3, 0, '#d9b46a', 10, 2); p(3, 13, '#8a7c78', 10, 3); break;
      case 'c': grass(); p(3, 5, '#6d4527', 10, 9); p(4, 5, '#a8733f', 8, 9); p(3, 7, '#4a2f26', 10, 1); p(3, 11, '#4a2f26', 10, 1); p(4, 4, '#2c3f42', 8, 2); break;
      case '#': p(0, 0, '#3a3142', 16, 16); for (const [x, y, w] of [[0, 1, 7], [8, 1, 8], [0, 6, 3], [4, 6, 8], [13, 6, 3], [0, 11, 7], [8, 11, 8]]) { p(x, y, '#7a6b6e', w, 4); p(x, y, '#94837e', w, 1); p(x, y + 3, '#5a4d56', w, 1); } if (v === 2) p(5, 7, '#6f7a44', 3, 2); break;
      case 'f': floor(); break;
      case 'x': grass(); for (let i = 0; i < 26; i++) p(r() * 15, r() * 16, r() > .5 ? '#4a3a34' : '#6a5444', 2 + r() * 3, 1); p(5, 9, '#2c2126', 3, 1); break;
      case 'd': for (let i = 0; i < 4; i++) { p(0, i * 4, '#b07c48', 16, 3); p(0, i * 4, '#c99a62', 16, 1); p(0, i * 4 + 3, '#6d4527', 16, 1); p((i * 7 + v * 3) % 14, i * 4, '#6d4527', 1, 3); } break;
      case '>': if (!dark) { p(0, 0, P.dirt, 16, 16); poly([[8, 2], [13, 8], [10, 8], [10, 14], [6, 14], [6, 8], [3, 8]], '#b5402a'); break; } floor(); for (let i = 0; i < 5; i++) { p(1 + i, i * 3, '#c9b48c', 14 - i * 2, 2); p(1 + i, i * 3 + 2, '#4a3d48', 14 - i * 2, 1); } break;
      case '<': if (!dark) { p(0, 0, P.dirt, 16, 16); poly([[8, 14], [3, 8], [6, 8], [6, 2], [10, 2], [10, 8], [13, 8]], '#8a5a34'); break; } floor(); p(1, 1, '#16101c', 14, 14); for (let i = 0; i < 4; i++) p(2 + i, 2 + i * 3, i > 2 ? '#3a3142' : '#857479', 12 - i * 2, 2); break;
      case 'C': case 'O': floor(); p(2, 5, '#5a2f22', 12, 9); p(3, 6, '#a8582f', 10, 7); p(2, 9, '#d9b04a', 12, 1); p(7, 8, '#f4dc84', 2, 3); if (ch === 'O') { p(3, 3, '#5a2f22', 10, 6); p(4, 4, '#1d1620', 8, 4); } break;
      case 'B': case 'b': { floor(); const c = ch === 'B' ? '#3d4d78' : '#c8402c'; p(3, 13, '#8a7c78', 7, 3); p(5, 0, '#5a3826', 2, 14); p(5, 0, '#e6cf96', 2, 1); poly([[7, 1], [15, 2], [15, 9], [7, 10]], c); p(7, 1, dk(c), 2, 9); p(10, 4, '#f0dba6', 3, 1); p(11, 3, '#f0dba6', 1, 5); break; }
    }
  }));
  const flame = f => memo('fl' + f, () => make(12, 14, ({ poly }) => { const d = f % 2 ? 1 : -1; poly([[1, 13], [0, 7], [4, 4], [6 + d * 2, 0], [8, 5], [11, 7], [10, 13]], '#d8472b'); poly([[3, 13], [2, 9], [6 + d, 4], [9, 9], [8, 13]], '#f09a32'); poly([[4, 13], [6, 8], [7, 13]], '#ffe89a'); }));
  const banner = f => memo('bn' + (f % 2), () => make(12, 14, ({ p, poly }) => { const d = f % 2; p(1, 0, '#5a3a26', 2, 14); p(1, 0, '#e6cf96', 2, 1); poly([[3, 1], [11, 2 + d], [9, 5], [11, 8 - d], [3, 8]], '#d8472b'); p(4, 3, '#f6d98a', 3, 1); p(4, 5, '#f6d98a', 3, 1); }));
  return { make, tile, walker, fighter, trooper, portrait, flame, banner, mix, dk, lt, PAL };
})();
