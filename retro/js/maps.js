// 地圖生成：全部以固定種子產生，每次結果相同
'use strict';
if (typeof require !== 'undefined' && typeof TOWNS === 'undefined') Object.assign(globalThis, require('./data.js'));

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SOLID = new Set(['T', '^', '~', 'R', 'r', 'W', 'w', '#', 'B', 'G', 'P', 'F', 'C', 'c', 'S', 'b', 'x', 'h', 'K']);

// 圖磚代號：. 草地 , 稻田 : 石板 _ 道路 = 橋 T 樹 ^ 山 ~ 水 t 城鎮 l 戰場 G 關卡
//           R/r 屋頂 W 牆 D 門 S 招牌 F 圍籬 P 柱 # 牆或山林 f 地面 > 上樓 < 下樓 C 寶箱 B 帥旗
function buildWorld() {
  const W = 64, H = 56, r = rng(208), g = Array.from({ length: H }, () => Array(W).fill('.'));
  const N = Array.from({ length: 13 }, () => Array.from({ length: 14 }, r));
  const noise = (x, y) => { const s = 5, i = x / s | 0, j = y / s | 0, u = x / s - i, v = y / s - j; return (N[j][i] * (1 - u) + N[j][i + 1] * u) * (1 - v) + (N[j + 1][i] * (1 - u) + N[j + 1][i + 1] * u) * v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = noise(x, y), e = Math.min(x, y, W - 1 - x, H - 1 - y), k = r();
    if (n > .66) g[y][x] = 'T'; else if (n > .6 && k > .5) g[y][x] = 'T'; else if (n < .3) g[y][x] = n < .24 ? '^' : ','; else if (k > .965) g[y][x] = 'T';
    if (e < 3 + (r() > .6)) g[y][x] = '^';
    if (Math.abs(y - (27 + Math.round(Math.sin(x / 5) * 1.6))) < 2) g[y][x] = '^';
  }
  const river = y => 31 + Math.round(Math.sin(y / 6) * 2.4);
  for (let y = 0; y < H; y++) for (let d = -1; d < 3; d++) g[y][river(y) + d] = '~';
  for (let x = 0; x < W; x++) for (let y = 51 + Math.round(Math.sin(x / 7)); y < H; y++) g[y][x] = '~';
  // 烏林：水環繞的半島
  for (let y = 5; y < 17; y++) for (let x = 36; x < 48; x++) { const d = Math.hypot(x - 41, (y - 10) * 1.1); if (d < 5.6) g[y][x] = d < 2.6 ? '.' : '~'; }
  const poi = { xinye: [9, 17], l1: [24, 8], dangyang: [11, 36], l2: [24, 46], jiangling: [42, 45], l3: [56, 37], xiakou: [55, 20], l4: [55, 7], wulin: [41, 10] };
  const gates = { g1: [16, 27], g2: [31, 40], g3: [50, 27], g4: [41, 14] };
  const road = (a, b, seed) => {
    const q = rng(seed); let [x, y] = a; const put = (x, y) => { if (g[y][x] !== '=') g[y][x] = g[y][x] === '~' ? '=' : '_'; };
    put(x, y); let guard = 0;
    while ((x !== b[0] || y !== b[1]) && guard++ < 400) {
      const dx = b[0] - x, dy = b[1] - y;
      if (dx && (!dy || q() < Math.abs(dx) / (Math.abs(dx) + Math.abs(dy)))) x += Math.sign(dx); else y += Math.sign(dy);
      put(x, y);
      for (const [i, j] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if ('T^'.includes(g[y + j][x + i]) && Math.abs(y + j - 27) > 3) g[y + j][x + i] = '.';
    }
  };
  // 橋與關口附近強制直行
  road(poi.xinye, poi.l1, 1); road(poi.xinye, [16, 23], 2); road([16, 23], [16, 31], 3); road([16, 31], poi.dangyang, 4);
  road(poi.dangyang, poi.l2, 5); road(poi.dangyang, [26, 40], 6); road([26, 40], [37, 40], 7); road([37, 40], poi.jiangling, 8);
  road(poi.jiangling, poi.l3, 9); road(poi.jiangling, [50, 31], 10); road([50, 31], [50, 23], 11); road([50, 23], poi.xiakou, 12);
  road(poi.xiakou, poi.l4, 13); road(poi.xiakou, [41, 18], 14); road([41, 18], poi.wulin, 15);
  for (const [x, y] of Object.values(gates)) g[y][x] = 'G';
  for (const [k, [x, y]] of Object.entries(poi)) g[y][x] = LAMPS[k] ? 'l' : 't';
  const zone = (x, y) => Math.hypot(x - 41, y - 10) < 6 ? 'e' : x < river(y) + 1 ? (y < 27 ? 'a' : 'b') : (y > 27 ? 'c' : 'd');
  return { id: 'world', w: W, h: H, g, poi, gates, zone, song: 'field' };
}

function buildTown(id) {
  const t = TOWNS[id], W = 23, H = 20, r = rng(id.length * 97 + t.tier), g = Array.from({ length: H }, () => Array(W).fill(t.ground)), doors = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!x || !y || x === W - 1 || y === H - 1) g[y][x] = 'F';
    else if (x === 1 || x === W - 2 || y === 1) g[y][x] = r() > .45 ? 'T' : '.';
  }
  if (t.quay) for (let x = 0; x < W; x++) { g[1][x] = g[0][x] = '~'; g[2][x] = x % 6 === 3 ? '=' : '~'; if (x && x < W - 1) g[3][x] = ':'; }
  const house = (type, x, y, w = 5) => {
    for (let i = 0; i < w; i++) { g[y][x + i] = 'r'; g[y + 1][x + i] = 'R'; g[y + 2][x + i] = 'W'; }
    const d = x + (w >> 1); if (type) { g[y + 2][d] = 'D'; g[y + 2][d + 1] = 'S'; doors[d + ',' + (y + 2)] = type; } else g[y + 2][d] = 'P';
    return [d, y + 3];
  };
  const ends = t.houses.map(h => house(...h)); if (t.big) ends.push(house(null, t.big[0], t.big[1], 6));
  const walk = (x, y) => { if (!SOLID.has(g[y][x]) && g[y][x] !== 'D') g[y][x] = '_'; };
  for (let y = 6; y < H; y++) walk(11, y); g[H - 1][11] = 'E'; g[H - 1][10] = g[H - 1][12] = 'P';
  for (const [x, y] of ends) { walk(x, y); for (let i = Math.min(x, 11); i <= Math.max(x, 11); i++) walk(i, y); }
  for (const [x, y] of [[4, 13], [18, 13], [7, 17], [15, 17], [19, 17]]) if (g[y][x] === t.ground) g[y][x] = x % 3 ? 'c' : 'T';
  for (const n of t.npcs) if (SOLID.has(g[n.y][n.x])) g[n.y][n.x] = t.ground;
  return { id, w: W, h: H, g, doors, npcs: t.npcs, song: t.song, town: 1, spawn: t.spawn };
}

// 戰場各陣：2 格寬通道的迷宮，另開部分環路；最頂層為首領廳
function buildFloor(lamp, fl) {
  const L = LAMPS[lamp], id = lamp + ':' + fl;
  if (fl === L.floors) {
    const W = 15, H = 14, g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => !x || !y || x === W - 1 || y === H - 1 || y === 1 ? '#' : 'f'));
    for (const [x, y] of [[3, 4], [11, 4], [3, 8], [11, 8]]) g[y][x] = 'P';
    for (let x = 1; x < W - 1; x++) if (x !== 7) g[6][x] = '#';
    g[3][7] = 'B'; g[12][7] = '<';
    return { id, w: W, h: H, g, start: [7, 11], boss: [7, 6], chests: {}, zone: () => null, song: 'tower', dark: !L.out };
  }
  const CW = 7, CH = 6, W = CW * 3 + 1, H = CH * 3 + 2, r = rng(L.seed * 13 + fl), g = Array.from({ length: H }, () => Array(W).fill('#'));
  const X = c => c * 3 + 1, Y = c => c * 3 + 2, key = (x, y) => y * CW + x, adj = {}, seen = new Set();
  const cell = (x, y) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) g[Y(y) + j][X(x) + i] = 'f'; };
  const link = (x, y, i, j) => {
    for (let k = 0; k < 2; k++) if (i) g[Y(y) + k][X(x) + (i > 0 ? 2 : -1)] = 'f'; else g[Y(y) + (j > 0 ? 2 : -1)][X(x) + k] = 'f';
    (adj[key(x, y)] ??= []).push(key(x + i, y + j)); (adj[key(x + i, y + j)] ??= []).push(key(x, y));
  };
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], inb = (x, y) => x >= 0 && y >= 0 && x < CW && y < CH, st = [[r() * CW | 0, CH - 1]], s0 = st[0];
  seen.add(key(...s0)); cell(...s0);
  while (st.length) {
    const [x, y] = st[st.length - 1], o = D.filter(([i, j]) => inb(x + i, y + j) && !seen.has(key(x + i, y + j)));
    if (!o.length) { st.pop(); continue; }
    const [i, j] = o[r() * o.length | 0]; seen.add(key(x + i, y + j)); cell(x + i, y + j); link(x, y, i, j); st.push([x + i, y + j]);
  }
  const bfs = () => { const d = { [key(...s0)]: 0 }, q = [key(...s0)]; for (const c of q) for (const n of adj[c]) if (!(n in d)) { d[n] = d[c] + 1; q.push(n); } return d; };
  for (let n = 0; n < 7; n++) { const x = r() * (CW - 1) | 0, y = r() * (CH - 1) | 0, [i, j] = r() > .5 ? [1, 0] : [0, 1]; if (!adj[key(x, y)].includes(key(x + i, y + j))) link(x, y, i, j); }
  const d = bfs(), far = Object.keys(d).map(Number).sort((a, b) => d[b] - d[a]), goal = far[0], chests = {};
  const at = k => [X(k % CW), Y(k / CW | 0)];
  const dead = far.filter(k => k !== goal && k !== key(...s0)).sort((a, b) => adj[a].length - adj[b].length || d[b] - d[a]).slice(0, 4);
  const tier = { l1: 1, l2: 2, l3: 3, l4: 4, wulin: 5 }[lamp];
  const loot = [['w', tier], ['i', 'banner'], ['g', 60 * tier * tier + 40], ['i', 'scroll'], ['a', tier], ['i', 'oil']];
  dead.forEach((k, i) => { const [x, y] = at(k); g[y][x] = 'C'; chests[x + ',' + y] = loot[(i + fl * 2) % 6]; });
  const [gx, gy] = at(goal), [sx, sy] = at(key(...s0)); g[gy][gx] = '>'; g[sy + 1][sx] = '<';
  const m = { id, w: W, h: H, g, start: [sx + 1, sy + 1], up: [gx, gy], chests, zone: () => L.zone, song: 'tower', dark: !L.out };
  if (lamp === 'wulin' && fl === 2) { m.mid = [gx, gy]; }
  return m;
}
const MAPS = {};
function getMap(id) { return MAPS[id] ??= id === 'world' ? buildWorld() : id.includes(':') ? buildFloor(id.split(':')[0], +id.split(':')[1]) : buildTown(id); }
if (typeof module !== 'undefined') module.exports = { rng, SOLID, getMap };
