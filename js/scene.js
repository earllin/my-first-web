/* 3D 戰場：地形、城郭、軍隊與演出。只讀取戰局，不改變規則 */
(function () {
  const T = window.THREE, D = window.GameData, C = window.Core;
  const SQ = Math.sqrt(3), W = SQ * (D.W + 0.5), DEP = 1.5 * (D.H - 1) + 2;
  const hx = (q, r) => SQ * (q + 0.5 * (r & 1)) + SQ / 2, hz = r => 1.5 * r + 1;
  const PAD = 12, WATER = -0.12;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // 手繪卡通材質：兩階明暗、外擴黑邊（沿平滑法線往外推的背面），以及蠟筆紋貼圖
  const INK = '#241a16';
  const GRAD = new T.DataTexture(new Uint8Array([165, 165, 165, 255, 165, 165, 165, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1); GRAD.minFilter = GRAD.magFilter = T.NearestFilter; GRAD.needsUpdate = true;
  const toon = o => new T.MeshToonMaterial(Object.assign({ gradientMap: GRAD }, o));
  function outlineMat(max, px) {
    const m = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 nS;').replace('#include <project_vertex>', `#include <project_vertex>
    { mat3 im = mat3(1.); float sc = length(modelMatrix[0].xyz);
    #ifdef USE_INSTANCING
    im = mat3(instanceMatrix); sc *= length(im[0]);
    #endif
    float len = length(nS); if (len > .001) { vec3 d = normalize(normalMatrix * im * nS); mvPosition.xyz += d * min(len * sc, min(${max.toFixed(4)}, -mvPosition.z / projectionMatrix[1][1] * ${px.toFixed(5)})); gl_Position = projectionMatrix * mvPosition; } }`); };
    m.customProgramCacheKey = () => 'ink' + max + px; return m;
  }
  // 平滑法線：同一位置的法線取平均，長度代表這個零件允許的線寬
  function smoothN(P, N, glow) {
    const M = new Map(), n = P.length / 3, key = i => Math.round(P[i * 3] * 2e3) + ',' + Math.round(P[i * 3 + 1] * 2e3) + ',' + Math.round(P[i * 3 + 2] * 2e3), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], out = new Array(P.length).fill(0);
    if (glow) return out; for (let i = 0; i < n; i++) { const k = key(i); let v = M.get(k); if (!v) M.set(k, v = [0, 0, 0]); for (let a = 0; a < 3; a++) { v[a] += N[i * 3 + a]; lo[a] = Math.min(lo[a], P[i * 3 + a]); hi[a] = Math.max(hi[a], P[i * 3 + a]); } }
    const w = Math.max(.001, Math.min(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])) * .5; if (w < .0011) return out;
    for (let i = 0; i < n; i++) { const v = M.get(key(i)), l = Math.hypot(...v) || 1; for (let a = 0; a < 3; a++) out[i * 3 + a] = v[a] / l * w; } return out;
  }
  function crayonTex(rep, base = '#fff', k = 1) {
    const c = document.createElement('canvas'), S = 512; c.width = c.height = S; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = base; g.fillRect(0, 0, S, S); g.lineCap = 'round';
    for (let i = 0; i < 620; i++) { const x = r() * S, y = r() * S, l = 14 + r() * 40; g.strokeStyle = i % 2 ? `rgba(255,255,255,${k * (.1 + r() * .2)})` : `rgba(90,70,40,${k * (.03 + r() * .07)})`; g.lineWidth = 4 + r() * 8; for (const a of [0, -S, S]) for (const b of [0, -S, S]) { g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + a + l, y + b - l * .9); g.stroke(); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t;
  }
  
  const V = {}, G = window.GeoData;
  let sun, renderer, scene, cam, canvas, labels, map, groundMat, treeMats = [], waterMat, onFrame;
  const look = { x: W / 2, z: DEP / 2, dist: 24, yaw: 0, goal: null, shake: 0 };
  const marks = [], cities = {}, units = {}, fires = {}, tweens = [], floats = [];
  let hiGroup, borderMesh, gridLines, ring, speed = 1;

  /* ---------- 雜訊與高度 ---------- */
  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  }
  const fbm = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.2;
  const ridge = (x, y) => 1 - Math.abs(fbm(x, y) * 2 - 1) * 1.6;
  const STEP = 0.24, GX = Math.ceil((W + PAD * 2) / STEP), GZ = Math.ceil((DEP + PAD * 2) / STEP);
  let grid, rivers;
  const segDist = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); };
  // 有號離岸距離：陸地為正，海面為負
  const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  let boxes;
  function shore(x, z) {
    boxes = boxes || G.coast.map(p => [Math.min(...p.map(a => a[0])), Math.max(...p.map(a => a[0])), Math.min(...p.map(a => a[1])), Math.max(...p.map(a => a[1]))]);
    let d = 4, land = false;
    G.coast.forEach((p, n) => {
      const b = boxes[n]; if (x < b[0] - 4 || x > b[1] + 4 || z < b[2] - 4 || z > b[3] + 4) return;
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], c = p[i]; if (Math.abs(a[0] - x) > d + 3 || Math.abs(a[1] - z) > d + 3) continue; d = Math.min(d, segDist(x, z, [a[0], a[1], c[0], c[1]])); }
      if (!land && inside(x, z, p)) land = true;
    });
    return land ? d : -d;
  }
  const fordCells = [];
  function rawHeight(x, z) {
    const coast = shore(x, z);
    if (coast < -1) return -0.3 - Math.min(0.65, (-coast - 1) * 0.3);
    let h = fbm(x * 0.35, z * 0.35) * 0.3, m = 0, hill = 0, city = 0;
    const r0 = Math.round((z - 1) / 1.5);
    for (let r = r0 - 2; r <= r0 + 2; r++) {
      if (r < 0 || r >= D.H) continue;
      const q0 = Math.round((x - SQ / 2) / SQ - 0.5 * (r & 1));
      for (let q = q0 - 1; q <= q0 + 1; q++) {
        if (q < 0 || q >= D.W) continue;
        const t = map[r][q]; if (t !== 'm' && t !== 'h') continue;
        const w = smooth(1.55, 0, Math.hypot(x - hx(q, r), z - hz(r)));
        if (t === 'm') m = Math.max(m, w * (1.7 + hash(q, r) * 1.1)); else hill = Math.max(hill, w * 0.6);
      }
    }
    for (const c of D.CITIES) city = Math.max(city, smooth(1.45, 1.0, Math.hypot(x - hx(c[1], c[2]), z - hz(c[2]))));
    h += m * (0.45 + 0.8 * ridge(x * 0.9, z * 0.9)) + hill;
    for (const p of G.peaks) h += smooth(1.7, 0, Math.hypot(x - p.x, z - p.z)) * p.h * 0.8;
    h = (h + 0.04) * smooth(-0.15, 0.9, coast) - 0.3 * smooth(0.3, -1, coast);
    const fl = city * smooth(-1, -0.4, coast); h = h * (1 - fl) + 0.16 * fl;
    let d = 9, ford = 0;
    for (const s of rivers) { const k = segDist(x, z, s); if (k < d) { d = k; } }
    if (d < 1.5) {
      for (const f of fordCells) ford = Math.max(ford, smooth(1.0, 0.4, Math.hypot(x - f[0], z - f[1])));
      const k = smooth(0.95, 0.35, d + noise(x * 2, z * 2) * 0.25);
      h = h * (1 - k) + (-0.62 + ford * 0.42) * k;
    }
    return h;
  }
  const H = (x, z) => {
    const u = clamp((x + PAD) / STEP, 0, GX - 0.001), v = clamp((z + PAD) / STEP, 0, GZ - 0.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = GX + 1;
    return (grid[j * n + i] * (1 - a) + grid[j * n + i + 1] * a) * (1 - b) + (grid[(j + 1) * n + i] * (1 - a) + grid[(j + 1) * n + i + 1] * a) * b;
  };

  /* ---------- 地表 ---------- */
  function paintGround() {
    const TW = 1300, TH = Math.round(TW * (DEP + PAD * 2) / (W + PAD * 2)), sx = (W + PAD * 2) / TW;
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    let g = cv.getContext('2d'); const img = g.createImageData(TW, TH), px = img.data;
    const near = (x, z, t) => { let b = 0; const r0 = Math.round((z - 1) / 1.5); for (let r = r0 - 1; r <= r0 + 1; r++) { const q0 = Math.round((x - SQ / 2) / SQ - 0.5 * (r & 1)); for (let q = q0 - 1; q <= q0 + 1; q++) if (map[r] && map[r][q] === t) b = Math.max(b, smooth(1.35, 0.5, Math.hypot(x - hx(q, r), z - hz(r)))); } return b; };
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const C6 = [[79, 184, 234], [150, 222, 246], [255, 228, 158], [164, 214, 94], [184, 226, 116], [116, 190, 82], [240, 208, 138], [139, 200, 96], [201, 168, 130], [255, 255, 255]], cls = new Uint8Array(TW * TH), INKED = { 2: 1 };
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
      const x = i * sx - PAD, z = j * sx - PAD, h = H(x, z), n = noise(x * 1.4, z * 1.4) * 0.3; let c = 3;
      if (h < -0.42) c = 0; else if (h < -0.14) c = 1; else if (h < 0.03) c = 2;
      else if (h > 2.7 + n) c = 9; else if (h > 1.45 + n) c = 8;
      else if (near(x, z, 'm') > 0.45 + n) c = 7; else if (near(x, z, 'f') > 0.35 + n) c = 5; else if (near(x, z, 'h') > 0.45 + n) c = 6; else if (fbm(x * 0.6, z * 0.6) > 0.52) c = 4;
      cls[j * TW + i] = c;
    }
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
      const k = j * TW + i, c = cls[k], p = k * 4; let e = 0;
      if (i > 1 && j > 1) for (const o of [cls[k - 2], cls[k - TW * 2], cls[k - 1], cls[k - TW]]) if (o !== c && (INKED[Math.max(o, c)] && Math.max(o, c) !== 1)) e = 1;
      const v = e ? [36, 26, 22] : C6[c]; px[p] = v[0]; px[p + 1] = v[1]; px[p + 2] = v[2]; px[p + 3] = 255;
    }
    g.putImageData(img, 0, 0); const big = document.createElement('canvas'); const X = lite ? 1 : 2; big.width = TW * X; big.height = TH * X; g = big.getContext('2d'); g.scale(X, X); g.drawImage(cv, 0, 0); g.lineCap = 'round'; for (let i = 0; i < 9000; i++) { const x = hash(i, 71) * TW, y = hash(i, 72) * TH, l = 5 + hash(i, 73) * 11; g.strokeStyle = i % 3 ? `rgba(255,255,255,${0.1 + hash(i, 74) * 0.18})` : `rgba(70,50,20,${0.03 + hash(i, 75) * 0.06})`; g.lineWidth = 1.5 + hash(i, 76) * 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * 0.9); g.stroke(); }
    const P = (x, z) => [(x + PAD) / sx, (z + PAD) / sx];
    // 溪流與日月潭（僅景觀，不影響通行）
    g.lineCap = g.lineJoin = 'round';
    for (const [w, col] of [[5, INK], [3.4, '#6cc8f0']]) { g.lineWidth = w; g.strokeStyle = col; G.streams.forEach(l => { g.beginPath(); l.forEach(([x, z], k) => { const [a, b] = P(x, z); if (!k) g.moveTo(a, b); else { const [c, d] = P(...l[k - 1]); g.quadraticCurveTo((a + c) / 2 + 9, (b + d) / 2 - 7, a, b); } }); g.stroke(); }); }
    { const [a, b] = P(...G.lake); g.fillStyle = '#6cc8f0'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(a, b, 13, 9, 0.5, 0, 7); g.fill(); g.stroke(); }
    // 城郊田畝
    D.CITIES.forEach(([, q, r], n) => {
      for (let k = 0; k < 9; k++) {
        const a = k * 0.7 + n, d = 1.15 + hash(k, n) * 0.75, [x, y] = P(hx(q, r) + Math.cos(a) * d, hz(r) + Math.sin(a) * d);
        g.save(); g.translate(x, y); g.rotate(hash(n, k) * 3); g.fillStyle = ['#ffe27a', '#7cc64a', '#e8b868'][k % 3]; g.fillRect(-9, -6, 18, 12);
        g.strokeStyle = 'rgba(36,26,22,.6)'; g.lineWidth = 0.8; for (let l = -4; l < 6; l += 3) { g.beginPath(); g.moveTo(-9, l); g.lineTo(9, l); g.stroke(); } g.restore();
      }
    });
    // 官道：沿實際可走的路徑
    const roads = [];
    G.roads.forEach(([a, b]) => { const p = pathBetween(D.CITIES[a], D.CITIES[b]); if (p.length) roads.push(p); });
    g.lineCap = g.lineJoin = 'round';
    for (const [w, col] of [[6.6, INK], [5, '#ffe2a0']]) {
      g.lineWidth = w; g.strokeStyle = col;
      roads.forEach(pts => { g.beginPath(); pts.forEach(([q, r], k) => { const [x, y] = P(hx(q, r), hz(r)); if (!k) g.moveTo(x, y); else if (k === pts.length - 1) g.lineTo(x, y); else { const [x2, y2] = P(hx(...pts[k + 1]), hz(pts[k + 1][1])); g.quadraticCurveTo(x, y, (x + x2) / 2, (y + y2) / 2); } }); g.stroke(); });
    }
    const t = new T.CanvasTexture(big); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function pathBetween(a, b) {
    const key = (q, r) => q + ',' + r, seen = new Map([[key(a[1], a[2]), { q: a[1], r: a[2], c: 0, p: null }]]), open = [seen.get(key(a[1], a[2]))];
    while (open.length) {
      open.sort((x, y) => x.c - y.c); const n = open.shift();
      if (n.q === b[1] && n.r === b[2]) { const out = []; for (let k = n; k; k = k.p) out.push([k.q, k.r]); return out; }
      for (const [q, r] of C.neighbors(n.q, n.r)) { const t = D.TERRAIN[map[r][q]].cost; if (t > 9) continue; const c = n.c + t, e = seen.get(key(q, r)); if (!e || e.c > c) { const m = { q, r, c, p: n }; seen.set(key(q, r), m); open.push(m); } }
    }
    return [];
  }

  /* ---------- 幾何工具 ---------- */
  function merge(parts) { // [geometry, color, x, y, z, ry]
    const pos = [], nor = [], col = [], smo = [], c = new T.Color();
    parts.forEach(([geo, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, plain = 0]) => {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z);
      c.set(color); const n = g.attributes.position.count, sn = smoothN(g.attributes.position.array, g.attributes.normal.array, plain); for (const v of sn) smo.push(v);
      for (let i = 0; i < n * 3; i++) { pos.push(g.attributes.position.array[i]); nor.push(g.attributes.normal.array[i]); }
      for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b);
    });
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    out.setAttribute('nS', new T.Float32BufferAttribute(smo, 3)); out.addGroup(0, Infinity, 0); out.addGroup(0, Infinity, 1); return out;
  }
  const box = (a, b, c) => new T.BoxGeometry(a, b, c), cone = (r, h, n) => new T.ConeGeometry(r, h, n), cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n);
  const pyr = (r, h) => { const g = cone(r, h, 4); g.rotateY(Math.PI / 4); return g; };
  const ink = outlineMat(0.022, 0.0042), vmat = () => [toon({ vertexColors: true }), ink];
  let castleGeo, roofGeo, soldierGeo = {}, bannerGeo, sharedMat;
  function buildModels() {
    sharedMat = vmat();
    const wall = '#fff0c8', stone = '#b9b0a4', wood = '#a8683a', p = [], roof = [];
    const base = cyl(0.98, 1.14, 0.22, 4); base.rotateY(Math.PI / 4); p.push([base, stone, 0, 0.08, 0]);
    for (const [x, z, a, b] of [[0, 0.64, 1.3, 0.13], [0, -0.64, 1.3, 0.13], [0.64, 0, 0.13, 1.3], [-0.64, 0, 0.13, 1.3]]) {
      p.push([box(a, 0.3, b), wall, x, 0.34, z]);
      for (let k = -3; k <= 3; k++) p.push([box(0.09, 0.08, 0.09), wall, x + (a > b ? k * 0.18 : 0), 0.52, z + (a > b ? 0 : k * 0.18)]);
    }
    p.push([box(0.3, 0.26, 0.17), wood, 0, 0.3, 0.65], [box(0.44, 0.2, 0.26), wall, 0, 0.58, 0.64]); roof.push([pyr(0.38, 0.2), '#ffffff', 0, 0.78, 0.64]);
    for (const x of [-0.64, 0.64]) for (const z of [-0.64, 0.64]) { p.push([box(0.27, 0.58, 0.27), wall, x, 0.44, z]); roof.push([pyr(0.3, 0.24), '#ffffff', x, 0.84, z]); }
    [[0.7, 0.34, 0.36], [0.52, 0.28, 0.74], [0.34, 0.24, 1.07]].forEach(([w, h, y]) => { p.push([box(w, h, w), '#fffaf0', 0, y, 0], [box(w * 1.03, 0.05, w * 1.03), wood, 0, y - 0.02, 0]); const g = cyl(w * 0.4, w * 0.84, 0.12, 4); g.rotateY(Math.PI / 4); roof.push([g, '#ffffff', 0, y + h / 2 + 0.05, 0]); });
    roof.push([pyr(0.26, 0.26), '#ffffff', 0, 1.36, 0]);
    for (const [x, z] of [[-0.42, 0.3], [0.42, 0.28], [-0.4, -0.36], [0.4, -0.38]]) { p.push([box(0.2, 0.14, 0.16), '#ffe2a0', x, 0.26, z]); p.push([pyr(0.17, 0.12), '#d9743a', x, 0.39, z]); }
    castleGeo = merge(p); roofGeo = merge(roof);
    // 士兵：每名分為制服（勢力色）與裝備兩個網格
    const spots = []; for (let i = 0; i < 16; i++) spots.push([(i % 4 - 1.5) * 0.23, (Math.floor(i / 4) - 1.5) * 0.23]);
    const wide = []; for (let i = 0; i < 9; i++) wide.push([(i % 3 - 1) * 0.33, (Math.floor(i / 3) - 1) * 0.38]);
    const make = (list, body, gear) => { const a = [], b = []; list.forEach(([x, z]) => { body.forEach(o => a.push([o[0], '#ffffff', x + o[1], o[2], z + o[3], 0, o[4] || 0])); gear.forEach(o => b.push([o[0], o[1], x + o[2], o[3], z + o[4], 0, o[5] || 0, o[6] || 0])); }); const A = merge(a), B = merge(b); A.userData.per = A.attributes.position.count / list.length; B.userData.per = B.attributes.position.count / list.length; return { body: A, gear: B, n: list.length }; };
    const eye = (x, y, z) => [new T.SphereGeometry(0.0115, 5, 4), '#241a16', x, y, z, 0, 1], torso = [cyl(0.05, 0.078, 0.14, 8), 0, 0.09, 0], head = [new T.SphereGeometry(0.074, 10, 8), '#f8cfa0', 0, 0.215, 0], helm = [new T.SphereGeometry(0.079, 10, 5, 0, 6.2832, 0, 1.35), '#5a6478', 0, 0.228, -0.006], face = (y, z) => [eye(-0.026, y, z + 0.07), eye(0.026, y, z + 0.07)];
    soldierGeo.spear = make(spots, [torso], [head, helm, ...face(0.21, 0), [box(0.014, 0.52, 0.014), '#a8683a', 0.07, 0.27, 0.03, 0.2], [cone(0.02, 0.07, 4), '#d9dde2', 0.07, 0.55, 0.085, 0.2]]);
    soldierGeo.bow = make(spots, [torso], [head, helm, ...face(0.21, 0), [new T.TorusGeometry(0.1, 0.009, 4, 8, Math.PI), '#a8683a', 0.06, 0.16, 0.06]]);
    soldierGeo.horse = make(wide, [[cone(0.07, 0.18, 6), 0, 0.33, -0.02], [box(0.115, 0.03, 0.17), 0, 0.235, -0.02]], [[head[0], head[1], 0, 0.46, -0.02], [helm[0], helm[1], 0, 0.473, -0.026], ...face(0.455, -0.02), [box(0.1, 0.12, 0.28), '#b5733e', 0, 0.17, 0], [box(0.06, 0.16, 0.07), '#b5733e', 0, 0.27, 0.15, 0.4], [box(0.05, 0.05, 0.12), '#b5733e', 0, 0.33, 0.21], ...[[-0.035, 0.1], [0.035, 0.1], [-0.035, -0.1], [0.035, -0.1]].map(([x, z]) => [box(0.024, 0.13, 0.024), '#8a5230', x, 0.06, z]), [box(0.012, 0.012, 0.42), '#a8683a', 0.09, 0.33, 0.12]]);
    soldierGeo.siege = make([[-0.24, 0], [0.24, 0]], [[pyr(0.24, 0.14), 0, 0.88, 0], [box(0.3, 0.05, 0.3), 0, 0.72, 0]], [[box(0.26, 0.62, 0.26), '#d09a58', 0, 0.42, 0], [box(0.29, 0.03, 0.29), '#8a5230', 0, 0.3, 0], [box(0.29, 0.03, 0.29), '#8a5230', 0, 0.52, 0], ...[[-0.15, 0.1], [0.15, 0.1], [-0.15, -0.1], [0.15, -0.1]].map(([x, z]) => { const g = cyl(0.08, 0.08, 0.04, 9); g.rotateZ(Math.PI / 2); return [g, '#33241a', x, 0.08, z]; })]);
    bannerGeo = new T.PlaneGeometry(0.46, 0.34, 6, 1); bannerGeo.translate(0.23, 0, 0);
  }
  const fmats = {};
  const factionMat = f => fmats[f] || (fmats[f] = [toon({ color: D.FACTIONS[f].color, vertexColors: true }), ink]);
  const banners = [];
  const bannerMats = {};
  function bannerMat(f) {
    if (bannerMats[f]) return bannerMats[f];
    const c = document.createElement('canvas'); c.width = 92; c.height = 68; const g = c.getContext('2d');
    g.fillStyle = D.FACTIONS[f].color; g.fillRect(0, 0, 92, 68); g.strokeStyle = INK; g.lineWidth = 9; g.strokeRect(0, 0, 92, 68); g.fillStyle = '#fff'; g.lineJoin = 'round';
    g.font = '46px Huninn,"Noto Sans TC","PingFang TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(D.FACTIONS[f].name[0], 46, 36); g.fillText(D.FACTIONS[f].name[0], 46, 36);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return (bannerMats[f] = new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }));
  }
  function banner(f, h) {
    const g = new T.Group(), pole = new T.Mesh(cyl(0.014, 0.014, h, 5), toon({ color: '#8a5230' })); pole.position.y = h / 2;
    const flag = new T.Mesh(bannerGeo.clone(), bannerMat(f)); flag.position.y = h - 0.19; g.add(pole, flag); g.userData.flag = flag; banners.push(flag); return g;
  }
  function dropBanner(g) { const i = banners.indexOf(g.userData.flag); if (i >= 0) banners.splice(i, 1); g.userData.flag.geometry.dispose(); }

  /* ---------- 建立場景 ---------- */
  let lite = false; // 精簡畫質：不開陰影、地面貼圖減半
  V.init = function (cv, labelRoot, m, frame) {
    canvas = cv; labels = labelRoot; map = m; onFrame = frame;
    const gl = window.openGL3D(T, canvas); renderer = gl.ren; lite = gl.lite;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2));
    renderer.shadowMap.enabled = !lite; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = T.NoToneMapping;
    scene = new T.Scene(); scene.background = new T.Color('#8fd6f2'); scene.fog = new T.Fog('#8fd6f2', 48, 125);
    cam = new T.PerspectiveCamera(38, 1, 0.5, 180);
    scene.add(new T.HemisphereLight('#ffffff', '#e8dcc0', 1.7));
    sun = new T.DirectionalLight('#fff4dc', 1.65); sun.position.set(W / 2 - 18, 24, DEP / 2 - 8); sun.target.position.set(W / 2, 0, DEP / 2); sun.castShadow = !lite;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 80 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    // 河道與渡口
    rivers = []; G.rivers.forEach(([, l]) => { for (let k = 1; k < l.length; k++) rivers.push([...l[k - 1], ...l[k]]); });
    for (let r = 0; r < D.H; r++) for (let q = 0; q < D.W; q++) if (map[r][q] === 'r') fordCells.push([hx(q, r), hz(r)]);
    grid = new Float32Array((GX + 1) * (GZ + 1));
    const pos = [], uv = [], idx = [], n = GX + 1;
    for (let j = 0; j <= GZ; j++) for (let i = 0; i <= GX; i++) { const x = i * STEP - PAD, z = j * STEP - PAD, h = rawHeight(x, z); grid[j * n + i] = h; pos.push(x, h, z); uv.push((x + PAD) / (W + PAD * 2), 1 - (z + PAD) / (DEP + PAD * 2)); if (i < GX && j < GZ) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    groundMat = toon({ map: paintGround() });
    const ground = new T.Mesh(g, groundMat); ground.receiveShadow = true; ground.castShadow = true; scene.add(ground);
    waterMat = new T.MeshBasicMaterial({ color: '#4fb8ea', transparent: true, opacity: 0.72 });
    const wg = new T.PlaneGeometry(W + 90, DEP + 90, 90, 110); wg.rotateX(-Math.PI / 2); const water = new T.Mesh(wg, waterMat); water.position.set(W / 2, WATER, DEP / 2); scene.add(water); V.water = water;
    const floor = new T.Mesh(new T.PlaneGeometry(400, 400), toon({ color: '#4fb8ea' })); floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, -0.97, DEP / 2); scene.add(floor);
    G.places.concat(G.peaks).forEach(p => { const el = label(p.h ? 'geo peak' : /海峽|洋/.test(p.name) ? 'geo sea' : 'geo'); el.textContent = p.name; marks.push({ el, x: p.x, z: p.z, y: Math.max(H(p.x, p.z), 0) + (p.h ? 0.5 : 0.1) }); });
    buildModels(); plantTrees();
    hiGroup = new T.Group(); scene.add(hiGroup);
    const lp = []; for (let r = 0; r < D.H; r++) for (let q = 0; q < D.W; q++) { if (D.TERRAIN[map[r][q]].cost > 9) continue; for (let k = 0; k < 6; k++) { const a = corner(q, r, k, 0.97), b = corner(q, r, k + 1, 0.97); lp.push(...a, ...b); } }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3)); gridLines = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#2d2412', transparent: true, opacity: 0.2 })); scene.add(gridLines);
    ring = new T.Mesh(new T.RingGeometry(0.72, 0.84, 40), new T.MeshBasicMaterial({ color: '#ffe08a', transparent: true, depthWrite: false, side: T.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 3; scene.add(ring);
    resize(); new ResizeObserver(resize).observe(canvas.parentElement);
    let last = performance.now();
    renderer.setAnimationLoop(now => { const raw = (now - last) / 1000, dt = Math.min(0.3, raw); last = now; adapt(raw); tick(now / 1000, dt); if (tweens.length) renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); });
  };
  // 裝置跑不動時自動降低解析度
  let slow = 0, frames = 0;
  function adapt(dt) {
    if (++frames < 20 || dt > 1) return;
    slow = slow * 0.95 + dt * 0.05;
    const pr = renderer.getPixelRatio();
    if (slow > 0.045 && pr > 0.75) { renderer.setPixelRatio(Math.max(0.75, pr * 0.75)); resize(); slow = 0; frames = 0; }
  }
  V.hurry = () => { speed = 60; };
  function plantTrees() {
    const pine = [], leaf = [];
    const add = (x, z, s) => { const h = H(x, z); if (h < 0.05 || h > 2.4 || D.CITIES.some(c => Math.hypot(x - hx(c[1], c[2]), z - hz(c[2])) < 1.25)) return; (hash(x * 91, z * 77) < 0.55 ? pine : leaf).push([x, h, z, s]); };
    for (let r = 0; r < D.H; r++) for (let q = 0; q < D.W; q++) { const k = map[r][q] === 'f' ? 17 : map[r][q] === 'h' ? 3 : map[r][q] === '.' ? 1 : map[r][q] === 'm' ? 13 : 0; for (let i = 0; i < k; i++) { const a = hash(q * 31 + i, r * 17) * 6.283, d = Math.sqrt(hash(q + i * 7, r * 5 + i)) * 0.92; add(hx(q, r) + Math.cos(a) * d, hz(r) + Math.sin(a) * d, 0.75 + hash(i, q * r + 3) * 0.6); } }
    for (let i = 0; i < 700; i++) { const x = hash(i, 5) * (W + PAD * 2) - PAD, z = hash(i, 9) * (DEP + PAD * 2) - PAD; if (map[clamp(Math.round((z - 1) / 1.5), 0, D.H - 1)][clamp(Math.round((x - SQ / 2) / SQ), 0, D.W - 1)] === 's') add(x, z, 0.8 + hash(i, 2) * 0.4); }
    const pg = merge([[cyl(0.02, 0.03, 0.14, 5), '#a8683a', 0, 0.06, 0], [cone(0.15, 0.24, 6), '#ffffff', 0, 0.2, 0], [cone(0.11, 0.22, 6), '#ffffff', 0, 0.34, 0]]);
    const lgeo = merge([[cyl(0.02, 0.03, 0.16, 5), '#a8683a', 0, 0.07, 0], [new T.SphereGeometry(0.14, 8, 6), '#ffffff', 0, 0.24, 0], [new T.SphereGeometry(0.1, 8, 6), '#ffffff', 0.08, 0.3, 0.03]]);
    [[pg, pine], [lgeo, leaf]].forEach(([geo, list]) => {
      const mat = vmat(), mesh = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(); mesh.castShadow = true;
      list.forEach(([x, h, z, s], i) => { o.position.set(x, h - 0.03, z); o.scale.setScalar(s); o.rotation.y = i; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); treeMats.push(mat[0]); scene.add(mesh);
    });
  }
  // 四季：春櫻、夏綠、秋楓、冬雪
  V.season = function (month) {
    const k = month < 2 || month === 11 ? 3 : month < 5 ? 0 : month < 8 ? 1 : 2;
    groundMat.color.set(['#ffffff', '#f2ffe4', '#ffe9bd', '#e6eefc'][k]);
    treeMats[0].color.set(['#4fae4a', '#3fa04a', '#7aa83e', '#5fb58a'][k]); treeMats[1].color.set(['#ffa8c4', '#7cc94e', '#ff8f3a', '#c9dc7a'][k]);
    const sky = ['#9adcf4', '#7ccff4', '#ffcf86', '#b9def2'][k]; scene.background.set(sky); scene.fog.color.set(sky);
  };
  const corner = (q, r, k, s) => { const a = Math.PI / 3 * k + Math.PI / 6, x = hx(q, r) + Math.cos(a) * s, z = hz(r) + Math.sin(a) * s; return [x, Math.max(H(x, z), WATER) + 0.045, z]; };

  /* ---------- 格線標示與國界 ---------- */
  const HI = { move: ['#1f8dff', 0.4], target: ['#ff3d28', 0.62], deploy: ['#1fa5ff', 0.6] };
  V.highlight = function (list) {
    hiGroup.children.slice().forEach(m => { m.geometry.dispose(); m.material.dispose(); hiGroup.remove(m); });
    const by = {}; list.forEach(h => (by[h.k] = by[h.k] || []).push(h));
    for (const k in by) {
      const p = [];
      by[k].forEach(({ q, r }) => { const c = [hx(q, r), Math.max(H(hx(q, r), hz(r)), WATER) + 0.06, hz(r)]; for (let i = 0; i < 6; i++) { const a = corner(q, r, i, 0.9), b = corner(q, r, i + 1, 0.9), am = corner(q, r, i, 0.45), bm = corner(q, r, i + 1, 0.45); p.push(...c, ...bm, ...am, ...am, ...bm, ...b, ...am, ...b, ...a); } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: HI[k][0], transparent: true, opacity: HI[k][1], toneMapped: false, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); m.userData.base = HI[k][1]; m.renderOrder = 2; hiGroup.add(m);
    }
    gridLines.material.opacity = list.length ? 0.42 : 0.16;
  };
  const owner = [];
  function borders(S) {
    if (!owner.length) for (let r = 0; r < D.H; r++) for (let q = 0; q < D.W; q++) owner.push(S.cities.map(c => [C.dist(c, { q, r }), c.id]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][1]);
    if (borderMesh) { scene.remove(borderMesh); borderMesh.geometry.dispose(); borderMesh.material.dispose(); }
    const p = [], col = [], c = new T.Color(), f = (q, r) => S.cities[owner[r * D.W + q]].f;
    for (let r = 0; r < D.H; r++) for (let q = 0; q < D.W; q++) {
      const me = f(q, r); if (me === 'n' || D.TERRAIN[map[r][q]].cost > 9) continue; c.set(D.FACTIONS[me].color).multiplyScalar(1.3);
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 3 * (k + 1), x = hx(q, r) + Math.cos(a) * SQ, z = hz(r) + Math.sin(a) * SQ, r2 = Math.round((z - 1) / 1.5), q2 = Math.round((x - SQ / 2) / SQ - 0.5 * (r2 & 1));
        if (r2 >= 0 && r2 < D.H && q2 >= 0 && q2 < D.W && f(q2, r2) === me) continue;
        const A = corner(q, r, k, 0.97), B = corner(q, r, k + 1, 0.97), a2 = corner(q, r, k, 0.84), b2 = corner(q, r, k + 1, 0.84);
        p.push(...A, ...B, ...b2, ...A, ...b2, ...a2); for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    borderMesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.75, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 })); borderMesh.renderOrder = 1; scene.add(borderMesh);
  }

  /* ---------- 城池與部隊 ---------- */
  const label = cls => { const e = document.createElement('div'); e.className = 'lb ' + cls; labels.appendChild(e); return e; };
  function setCity(c, f) {
    let v = cities[c.id];
    if (!v) { const g = new T.Group(); g.position.set(hx(c.q, c.r), 0.14, hz(c.r)); const a = new T.Mesh(castleGeo, sharedMat); a.castShadow = a.receiveShadow = true; g.add(a); scene.add(g); v = cities[c.id] = { g, el: label('city'), x: g.position.x, z: g.position.z }; if (c.id < 4) g.scale.setScalar(1.12); }
    if (v.f !== f) {
      if (v.roof) { v.g.remove(v.roof); v.g.remove(v.flag); dropBanner(v.flag); }
      v.roof = new T.Mesh(roofGeo, factionMat(f)); v.roof.castShadow = true; v.flag = banner(f, 0.85); v.flag.position.set(0.7, 0.75, -0.64); v.g.add(v.roof, v.flag); v.f = f;
    }
  }
  function cityLabel(c, f) {
    const v = cities[c.id]; v.el.style.setProperty('--c', D.FACTIONS[f || c.f].color);
    v.el.innerHTML = `<b>${c.name}</b><i>${c.troops.toLocaleString('en-US')}</i><u><s style="width:${Math.round(c.wall / c.wallMax * 100)}%"></s></u>`;
  }
  function addUnit(u, S) {
    const geo = soldierGeo[u.type], g = new T.Group(), body = new T.Mesh(geo.body.clone(), factionMat(u.f)), gear = new T.Mesh(geo.gear.clone(), sharedMat);
    body.castShadow = gear.castShadow = true; const army = new T.Group(); army.add(body, gear); const flag = banner(u.f, 0.95); flag.position.set(-0.45, 0, -0.35); g.add(army, flag); scene.add(g);
    const v = units[u.id] = { id: u.id, g, army, body, gear, geo, flag, f: u.f, type: u.type, el: label('unit'), q: u.q, r: u.r, face: u.f === 'chi' || u.f === 'xuan' ? 1.57 : -1.57, walking: 0 };
    v.name = S.officers[u.lead !== undefined ? u.lead : u.officers[0]].name; v.el.style.setProperty('--c', D.FACTIONS[u.f].color);
    place(v, hx(u.q, u.r), hz(u.r)); setTroops(v, u.troops); return v;
  }
  function place(v, x, z) { v.x = x; v.z = z; v.g.position.set(x, Math.max(H(x, z), WATER - 0.05) + 0.02, z); }
  function setTroops(v, n) {
    v.troops = n; const k = clamp(Math.ceil(n / (9000 / v.geo.n)), 1, v.geo.n);
    v.body.geometry.setDrawRange(0, k * v.geo.body.userData.per); v.gear.geometry.setDrawRange(0, k * v.geo.gear.userData.per);
    v.el.innerHTML = `<em>${D.UNIT_TYPES[v.type].icon}</em><b>${v.name}</b><i>${Math.max(0, n).toLocaleString('en-US')}</i>${v.stun ? '<q>亂</q>' : ''}`;
  }
  function removeUnit(id) { const v = units[id]; if (!v) return; scene.remove(v.g); dropBanner(v.flag); v.body.geometry.dispose(); v.gear.geometry.dispose(); v.el.remove(); delete units[id]; }
  V.sync = function (S, sel) {
    renderer.shadowMap.needsUpdate = true;
    S.cities.forEach(c => { setCity(c, c.f); cityLabel(c); });
    const live = new Set(S.units.map(u => u.id));
    Object.keys(units).forEach(id => { if (!live.has(+id)) removeUnit(id); });
    S.units.forEach(u => { const v = units[u.id] || addUnit(u, S); v.stun = u.stun; v.q = u.q; v.r = u.r; if (!v.walking) place(v, hx(u.q, u.r), hz(u.r)); setTroops(v, u.troops); v.el.classList.toggle('spent', u.f === S.player && u.acted && u.moved); });
    const burning = new Set(S.fires.map(f => f.q + ',' + f.r));
    Object.keys(fires).forEach(k => { if (!burning.has(k)) { scene.remove(fires[k]); delete fires[k]; } });
    S.fires.forEach(f => lightFire(f.q, f.r));
    const s = sel && (sel.kind === 'unit' ? S.units.find(u => u.id === sel.id) : S.cities[sel.id]);
    ring.visible = !!s; if (s) { ring.position.set(hx(s.q, s.r), Math.max(H(hx(s.q, s.r), hz(s.r)), WATER) + 0.1, hz(s.r)); ring.scale.setScalar(sel.kind === 'city' ? 1.3 : 0.95); V.ringUnit = sel.kind === 'unit' ? sel.id : null; }
    borders(S);
  };
  V.clear = function () { Object.keys(units).forEach(removeUnit); Object.keys(fires).forEach(k => { scene.remove(fires[k]); delete fires[k]; }); tweens.length = 0; floats.splice(0).forEach(f => f.el.remove()); };

  /* ---------- 火焰與粒子 ---------- */
  let flameTex;
  function sprite(color) {
    if (!flameTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.beginPath(); g.moveTo(32, 5); g.quadraticCurveTo(62, 34, 50, 52); g.quadraticCurveTo(32, 66, 14, 52); g.quadraticCurveTo(4, 36, 22, 26); g.quadraticCurveTo(30, 18, 32, 5); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke(); flameTex = new T.CanvasTexture(c); }
    return new T.Sprite(new T.SpriteMaterial({ map: flameTex, color, transparent: true, depthWrite: false }));
  }
  function lightFire(q, r) {
    const k = q + ',' + r; if (fires[k]) return;
    const g = new T.Group(); g.position.set(hx(q, r), Math.max(H(hx(q, r), hz(r)), WATER), hz(r));
    for (let i = 0; i < 16; i++) { const s = sprite(i % 3 ? '#ff7a1f' : '#ffd04a'); s.userData = { x: (hash(i, 1) - 0.5) * 1.2, z: (hash(i, 2) - 0.5) * 1.2, o: hash(i, 3) }; g.add(s); }
    fires[k] = g; scene.add(g);
  }
  function burst(x, y, z, color, n) {
    for (let i = 0; i < n; i++) { const s = sprite(color), a = Math.random() * 6.28, v = 0.6 + Math.random() * 1.6, up = 1 + Math.random() * 1.6; s.scale.setScalar(0.22); scene.add(s); tween(0.55, k => { s.position.set(x + Math.cos(a) * v * k, y + 0.3 + up * k - 2 * k * k, z + Math.sin(a) * v * k); s.material.opacity = 1 - k; }, () => { scene.remove(s); s.material.dispose(); }); }
  }

  /* ---------- 動畫 ---------- */
  function tween(dur, fn, end) { return new Promise(res => tweens.push({ t: 0, dur: Math.max(0.001, dur / speed), fn, end: () => { if (end) end(); res(); } })); }
  const wait = s => tween(s, () => {});
  function float(x, y, z, text, cls) { const el = label('float ' + (cls || '')); el.textContent = text; floats.push({ el, x, y, z, t: 0 }); }
  function walk(v, path) {
    const pts = path.map(([q, r]) => [hx(q, r), hz(r)]), n = pts.length - 1; v.walking = 1;
    return tween(0.17 * n + 0.1, k => { const p = Math.min(k * n, n - 1e-4), i = Math.floor(p), a = p - i, A = pts[i], B = pts[i + 1]; v.face = Math.atan2(B[0] - A[0], B[1] - A[1]); place(v, A[0] + (B[0] - A[0]) * a, A[1] + (B[1] - A[1]) * a); }, () => { v.walking = 0; [v.q, v.r] = path[path.length - 1]; });
  }
  function volley(v, x, z, rock) {
    const y0 = v.g.position.y + (rock ? 0.9 : 0.3), y1 = Math.max(H(x, z), WATER) + 0.3;
    return Promise.all(Array.from({ length: rock ? 3 : 14 }, (_, i) => {
      const m = new T.Mesh(rock ? new T.DodecahedronGeometry(0.11) : box(0.018, 0.018, 0.3), toon({ color: rock ? '#77706a' : '#4a3018' })), ox = (Math.random() - 0.5) * 0.8, oz = (Math.random() - 0.5) * 0.8, d = i * 0.02; scene.add(m);
      let prev = new T.Vector3(v.x, y0, v.z);
      return tween(0.55 + d, k => { k = clamp(k * (1 + d) - d, 0, 1); const p = new T.Vector3(v.x + ox + (x - v.x) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * (rock ? 1.7 : 1.2), v.z + oz + (z - v.z) * k); m.position.copy(p); m.lookAt(p.clone().multiplyScalar(2).sub(prev)); prev = p; }, () => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
    }));
  }
  // 依序播放規則引擎產生的事件。cutin：戰法特寫；watch：是否值得讓鏡頭跟隨
  V.play = async function (S, events, opt) {
    for (const e of events) {
      if (opt.skip()) return;
      speed = opt.speed(); const near = opt.watch(e);
      if (e.t === 'spawn') { if (!units[e.u.id]) addUnit(e.u, S); if (near) { Sound.march(); V.focus(e.u.q, e.u.r); await wait(0.25); } }
      else if (e.t === 'move' || e.t === 'push') { const v = units[e.id]; if (!v) continue; if (near) { V.focus(...e.path[e.path.length - 1]); Sound.march(); await walk(v, e.path); } else walk(v, e.path); }
      else if (e.t === 'leave') removeUnit(e.id);
      else if (e.t === 'refuse') { if (near) { V.focus(e.q, e.r); Sound.block(); float(hx(e.q, e.r), 1.1, hz(e.r), '拒戰', 'word'); await wait(0.6); } }
      else if (e.t === 'duel') { if (near) { V.focus(e.q, e.r); await opt.duel(e); } for (const id in e.left) if (units[id]) setTroops(units[id], e.left[id]); }
      else if (e.t === 'attack' || e.t === 'scheme' || e.t === 'burn') {
        const v = units[e.id], x = hx(e.q, e.r), z = hz(e.r); if (near) V.focus(e.q, e.r);
        if (near && (e.tactic || e.t === 'scheme')) { Sound.tactic(); await opt.cutin(e); }
        if (v && (v.x !== x || v.z !== z)) v.face = Math.atan2(x - v.x, z - v.z);
        if (e.t === 'attack' && v && near) {
          if (e.type === 'bow' || e.type === 'siege') { Sound.arrow(); await volley(v, x, z, e.type === 'siege'); }
          else { const sx = v.x, sz = v.z; await tween(0.2, k => place(v, sx + (x - sx) * 0.42 * k * k, sz + (z - sz) * 0.42 * k * k)); tween(0.3, k => place(v, sx + (x - sx) * 0.42 * (1 - k), sz + (z - sz) * 0.42 * (1 - k))); }
          Sound.hit(); look.shake = e.tactic ? 0.28 : 0.12; burst(x, H(x, z), z, e.tactic ? '#ffd07a' : '#e8dcc0', e.tactic ? 22 : 10);
          const t = units[e.target]; if (t) { const tx = t.x, tz = t.z; tween(0.3, k => { t.g.position.x = tx + Math.sin(k * 25) * 0.07 * (1 - k); t.g.position.z = tz; }); }
        }
        if (e.kind === 'fire' && e.ok) { lightFire(e.q, e.r); if (near) { Sound.fire(); burst(x, H(x, z), z, '#ff7a1f', 24); } }
        if (near) e.hits.forEach(h => float(hx(h.q, h.r), 1.1, hz(h.r), h.duel || '-' + h.n.toLocaleString('en-US'), h.duel ? 'word' : h.q === e.q && h.r === e.r ? '' : 'back'));
        for (const id in e.left) if (units[id]) setTroops(units[id], e.left[id]);
        if (near) await wait(0.5);
      } else if (e.t === 'destroy') { const v = units[e.id]; if (v) { if (near) { float(v.x, 1.2, v.z, '潰滅', 'word'); await tween(0.4, k => { v.army.scale.y = 1 - k * 0.9; }); } removeUnit(e.id); } }
      else if (e.t === 'capture') { const c = S.cities[e.city]; setCity(c, e.f); cityLabel(c, e.f); V.focus(c.q, c.r); if (near) { Sound.capture(); look.shake = 0.35; const v = cities[c.id]; burst(v.x, 0.8, v.z, D.FACTIONS[e.f].color, 40); } await opt.captured(e); }
    }
  };

  /* ---------- 鏡頭 ---------- */
  function resize() { const w = canvas.parentElement.clientWidth, h = canvas.parentElement.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); V.w = w; V.h = h; }
  V.inset = { right: 0, bottom: 0 };
  V.focus = (q, r) => { look.goal = [hx(q, r), hz(r)]; };
  V.jump = (q, r, dist) => { look.x = hx(q, r); look.z = hz(r); if (dist) look.dist = dist; look.goal = null; };
  V.pan = (dx, dy) => { const k = look.dist * 0.72 / V.h; look.goal = null; const c = Math.cos(look.yaw), s = Math.sin(look.yaw), a = -dx * k, b = -dy * k * 1.35; look.x += a * c + b * s; look.z += -a * s + b * c; };
  V.zoom = k => { look.dist = clamp(look.dist * k, 7, 78); };
  V.rotate = d => { look.yaw = clamp(look.yaw + d, -0.9, 0.9); };
  let wf = 0, sunAt = [-99, 0];
  V.view = () => ({ x: look.x, z: look.z, dist: look.dist, W, DEP });
  V.goto = (x, z) => { look.goal = null; look.x = x; look.z = z; };
  V.spot = (q, r) => [hx(q, r), hz(r)];
  const P = new T.Vector3();
  function screen(x, y, z) { P.set(x, y, z).project(cam); return [(P.x + 1) / 2 * V.w, (1 - P.y) / 2 * V.h, P.z < 1]; }
  const ray = new T.Raycaster();
  V.pick = function (px, py) {
    ray.setFromCamera({ x: px / V.w * 2 - 1, y: 1 - py / V.h * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction;
    // 城樓與軍隊較高，先判斷是否點在模型附近
    let best = null, bd = 26 * Math.max(0.6, 20 / look.dist);
    const test = (x, y, z, q, r) => { const [a, b] = screen(x, y, z), k = Math.hypot(a - px, b - py); if (k < bd) { bd = k; best = [q, r]; } };
    Object.values(units).forEach(v => test(v.x, v.g.position.y + 0.25, v.z, v.q, v.r)); D.CITIES.forEach(c => test(hx(c[1], c[2]), 0.6, hz(c[2]), c[1], c[2]));
    if (best) return best;
    for (let t = 1; t < 130; t += 0.05) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y > 6) continue; if (y <= Math.max(H(x, z), WATER)) { const r0 = Math.round((z - 1) / 1.5); let hit = null, m = 1.05; for (let r = r0 - 1; r <= r0 + 1; r++) for (let q = 0; q < D.W; q++) { const k = Math.hypot(hx(q, r) - x, hz(r) - z); if (r >= 0 && r < D.H && k < m) { m = k; hit = [q, r]; } } return hit; } }
    return null;
  };

  function tick(t, dt) {
    for (const w of tweens.slice()) { w.t += dt; w.fn(Math.min(1, w.t / w.dur)); if (w.t >= w.dur) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.end(); } }
    if (look.goal) { const k = 1 - Math.exp(-dt * 6 * speed); look.x += (look.goal[0] - look.x) * k; look.z += (look.goal[1] - look.z) * k; if (Math.hypot(look.goal[0] - look.x, look.goal[1] - look.z) < 0.03) look.goal = null; }
    look.x = clamp(look.x, 1, W - 1); look.z = clamp(look.z, 1, DEP - 1); look.shake *= Math.exp(-dt * 7);
    const pitch = 0.78 + clamp((look.dist - 10) / 50, 0, 1) * 0.42, hd = Math.cos(pitch) * look.dist, sh = look.shake;
    cam.position.set(look.x + Math.sin(look.yaw) * hd + (Math.random() - 0.5) * sh, Math.sin(pitch) * look.dist + (Math.random() - 0.5) * sh, look.z + Math.cos(look.yaw) * hd);
    cam.lookAt(look.x, 0.2, look.z); cam.setViewOffset(V.w, V.h, V.inset.right / 2, V.inset.bottom / 2, V.w, V.h); cam.updateMatrixWorld();
    if (Math.hypot(look.x - sunAt[0], look.z - sunAt[1]) > 3) { sunAt = [look.x, look.z]; sun.position.set(look.x - 18, 24, look.z - 8); sun.target.position.set(look.x, 0, look.z); renderer.shadowMap.needsUpdate = true; }
    const wp = V.water.geometry.attributes.position; for (let i = 0; i < wp.count; i++) wp.array[i * 3 + 1] = Math.sin(t * 1.6 + wp.array[i * 3] * 2 + wp.array[i * 3 + 2] * 1.4) * 0.03; wp.needsUpdate = true; 
    banners.forEach((b, n) => { const p = b.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 5 - p.getX(i) * 9 + n) * 0.09 * p.getX(i) / 0.46); p.needsUpdate = true; });
    for (const id in units) { const v = units[id]; let d = v.face - v.army.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); v.army.rotation.y += d * Math.min(1, dt * 12); v.army.position.y = v.walking ? Math.abs(Math.sin(t * 14)) * 0.05 : 0; }
    for (const k in fires) fires[k].children.forEach(s => { const a = (t * 0.9 + s.userData.o) % 1; s.position.set(s.userData.x * (1 - a * 0.5), a * 1.1, s.userData.z * (1 - a * 0.5)); s.scale.setScalar(0.6 * (1 - a) + 0.12); s.material.opacity = 1 - a; });
    hiGroup.children.forEach(m => { m.material.opacity = m.userData.base * (0.8 + 0.2 * Math.sin(t * 4)); });
    if (ring.visible) { ring.material.opacity = 0.7 + 0.3 * Math.sin(t * 5); const v = units[V.ringUnit]; if (v) ring.position.set(v.x, v.g.position.y + 0.08, v.z); }
    const put = (el, x, y, z, k) => { const [a, b, ok] = screen(x, y, z); el.style.transform = `translate(${a.toFixed(1)}px,${b.toFixed(1)}px) translate(-50%,-50%)${k ? ` scale(${k})` : ''}`; el.style.display = ok && a > -80 && a < V.w + 80 && b > -40 && b < V.h + 40 ? '' : 'none'; };
    labels.classList.toggle('far', look.dist > 44); const k = clamp(22 / look.dist, 0.62, 1.15).toFixed(2);
    for (const id in cities) put(cities[id].el, cities[id].x, 2.15, cities[id].z, k);
    for (const id in units) put(units[id].el, units[id].x, units[id].g.position.y + 1.12, units[id].z, k);
    for (const m of marks) put(m.el, m.x, m.y, m.z, k);
    for (const f of floats.slice()) { f.t += dt * Math.max(1, speed * 0.7); put(f.el, f.x, f.y + f.t * 0.8, f.z, 1); f.el.style.opacity = clamp(2.4 - f.t * 1.8, 0, 1); if (f.t > 1.35) { f.el.remove(); floats.splice(floats.indexOf(f), 1); } }
    if (onFrame) onFrame();
  }
  window.Scene3D = V;
})();
