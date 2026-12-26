// 遊戲主程式：輸入、選單、大地圖、戰鬥演出與劇情流程
'use strict';
const cv = document.getElementById('screen'), cx = cv.getContext('2d'), S = 3, VW = 256, VH = 224, KEY = 'beacon-courier-v1';
// 介面固定以 256 寬排版並置中；FW 為隨視窗變寬的實際畫面寬，OX 為介面左側位移
let FW = 256, OX = 0;
let G = null, scene = 'boot', tick = 0, busy = true, fade = 0, turbo = 0;
const wins = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const C = { win: '#241c2b', edge: '#e6cf96', edge2: '#8a5a34', txt: '#f6ecd2', dim: '#a5968c', hot: '#ff9a4a', good: '#9fd08a', bad: '#ff7a62' };

// ---------- 輸入 ----------
const held = []; let waiter = null, tap = null;
const waitKey = () => new Promise(r => { waiter = r; });
function press(k) { Snd.unlock(); if (waiter) { const w = waiter; waiter = null; w(k); return; } if (scene === 'field' && !busy) { if (k === 'a') run(interact); if (k === 'b') run(menu); } if (scene === 'battle' && k === 'b') turbo = 0; }
const hold = (d, on) => { const i = held.indexOf(d); if (i >= 0) held.splice(i, 1); if (on) held.unshift(d); };
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', z: 'a', Enter: 'a', ' ': 'a', j: 'a', x: 'b', Escape: 'b', Backspace: 'b', k: 'b' };
addEventListener('keydown', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (e.key.toLowerCase() === 'm' && !e.repeat && !e.ctrlKey && !e.metaKey) { Snd.unlock(); toggleSound(); return; } if (!k || e.ctrlKey || e.metaKey || (e.target.tagName === 'BUTTON' && k === 'a' && e.key !== 'z')) return; e.preventDefault(); if (k !== 'a' && k !== 'b') { if (!e.repeat) hold(k, 1); press(k); } else if (!e.repeat) press(k); });
addEventListener('keyup', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) hold(k, 0); });
addEventListener('blur', () => { held.length = 0; });
cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); tap = [(e.clientX - r.left) / r.width * FW - OX, (e.clientY - r.top) / r.height * VH]; press('tap'); });
const toggleSound = () => { Snd.on = !Snd.on; toast(Snd.on ? '音樂：開' : '音樂：關'); };
async function run(f, ...a) { if (busy) return; busy = true; try { await f(...a); } catch (e) { console.error(e); wins.length = 0; } busy = false; }

// ---------- 繪字與視窗 ----------
const text = (s, x, y, c = C.txt, al = 'left') => { cx.font = '12px FusionPixel, monospace'; cx.textAlign = al; cx.textBaseline = 'alphabetic'; cx.fillStyle = c; cx.fillText(s, x, y + 10); };
const shadow = (s, x, y, c, al) => { for (const [i, j] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) text(s, x + i, y + j, INK, al); text(s, x, y, c, al); };
const width = s => { cx.font = '12px FusionPixel, monospace'; return cx.measureText(s).width; };
const rect = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); };
function panel(x, y, w, h) { rect(x + 1, y, w - 2, h, INK); rect(x, y + 1, w, h - 2, INK); rect(x + 1, y + 1, w - 2, h - 2, C.edge2); rect(x + 2, y + 2, w - 4, h - 4, C.edge); rect(x + 3, y + 3, w - 6, h - 6, C.win); for (const [i, j] of [[2, 2], [w - 5, 2], [2, h - 5], [w - 5, h - 5]]) rect(x + i, y + j, 3, 3, '#c8462e'); }
const bar = (x, y, w, r, c) => { rect(x, y, w, 3, INK); rect(x, y, Math.round(w * Math.max(0, r)), 3, c || (r > .5 ? '#86b45a' : r > .25 ? '#e3a13a' : '#d8472b')); };
const close = w => { const i = wins.indexOf(w); if (i >= 0) wins.splice(i, 1); };
const open = draw => { const w = { draw }; wins.push(w); return w; };

async function choose(items, o = {}) {
  const cols = o.cols || 1, rows = Math.min(o.rows || 9, Math.ceil(items.length / cols)), cw = (o.w - 12) / cols, h = rows * 15 + 11 + (o.title ? 15 : 0), y0 = o.y + 6 + (o.title ? 15 : 0);
  let i = Math.min(o.idx || 0, items.length - 1), top = 0;
  const w = open(() => {
    panel(o.x, o.y, o.w, h); if (o.title) text(o.title, o.x + 8, o.y + 5, C.hot);
    const row = i / cols | 0; if (row < top) top = row; if (row >= top + rows) top = row - rows + 1;
    for (let k = top * cols; k < Math.min(items.length, (top + rows) * cols); k++) { const it = items[k], X = o.x + 6 + (k % cols) * cw, Y = y0 + ((k / cols | 0) - top) * 15; if (k === i) { rect(X, Y, cw - 1, 14, '#5b2a2c'); if (tick % 40 < 28) text('▶', X + 1, Y + 1, C.hot); } text(it.t, X + 13, Y + 1, it.off ? C.dim : it.c || C.txt); if (it.r != null) text(it.r + '', X + cw - 4, Y + 1, it.off ? C.dim : C.edge, 'right'); }
    if (top > 0) text('▲', o.x + o.w - 16, o.y + 3, C.hot); if ((top + rows) * cols < items.length) text('▼', o.x + o.w - 16, o.y + h - 14, C.hot);
    o.side?.(items[i], i);
  });
  let out;
  for (;;) {
    const k = await waitKey(), n = items.length;
    if (k === 'up') i = (i - cols + n + (i - cols < 0 ? (cols - n % cols) % cols : 0)) % n; else if (k === 'down') i = i + cols < n ? i + cols : (i / cols | 0) < ((n - 1) / cols | 0) ? n - 1 : i % cols;
    else if (k === 'left' && cols > 1) i = (i - 1 + n) % n; else if (k === 'right' && cols > 1) i = (i + 1) % n;
    else if (k === 'b') { if (o.must) continue; Snd.fx('no'); out = -1; break; }
    else if (k === 'tap') { const [x, y] = tap, c = Math.floor((x - o.x - 6) / cw), r = Math.floor((y - y0) / 15), j = (r + top) * cols + c; if (c < 0 || c >= cols || r < 0 || r >= rows || j >= n || y > o.y + h) { if (!o.must && (x < o.x || x > o.x + o.w || y < o.y || y > o.y + h)) { out = -1; break; } continue; } i = j; if (items[i].off) { Snd.fx('no'); continue; } Snd.fx('ok'); out = i; break; }
    else if (k === 'a') { if (items[i].off) { Snd.fx('no'); continue; } Snd.fx('ok'); out = i; break; }
    if (k !== 'a') Snd.fx('move');
  }
  close(w); return out;
}
const wrap = (s, W) => { const L = ['']; for (const ch of s) { if (ch === '\n') { L.push(''); continue; } if (width(L.at(-1) + ch) > W && !'，。！？、」：；…'.includes(ch)) L.push(''); L[L.length - 1] += ch; } return L; };
async function say(who, msg, look) {
  if (Array.isArray(msg)) { for (const m of msg) await say(who, m, look); return; }
  look ??= Object.values(CHARS).find(c => c.n === who)?.look || Object.values(FOES).find(c => c.boss && c.n === who)?.look; if (typeof look === 'string') look = CHARS[look]?.look || T[look];
  const L = wrap(msg, look ? 178 : 232), x = look ? 62 : 14, base = who ? 172 : 164;
  for (let p = 0; p < L.length; p += 3) {
    const page = L.slice(p, p + 3), tot = page.join('').length; let n = 0, done = false;
    const w = open(() => { panel(4, 156, 248, 64); if (look) { rect(9, 164, 50, 50, C.edge2); cx.drawImage(Art.portrait(look), 10, 165); } if (who) text(who, x, 159, C.hot); let c = n | 0; page.forEach((l, i) => { text(l.slice(0, c), x, base + i * 15); c = Math.max(0, c - l.length); }); if (n < tot) n += .9; else if (tick % 40 < 26) text('▼', 238, 206, C.hot); done = n >= tot; });
    for (;;) { const k = await waitKey(); if (!'a b tap'.includes(k)) continue; if (!done) { n = 999; continue; } break; } Snd.fx('move'); close(w);
  }
}
async function ask(q, yes = '好', no = '不用了') { const w = open(() => { const L = wrap(q, 214); panel(10, 108, 236, 13 + L.length * 15); L.forEach((l, i) => text(l, 20, 114 + i * 15)); }); const i = await choose([{ t: yes }, { t: no }], { x: 150, y: 160, w: 96 }); close(w); return i === 0; }
const notice = async m => { const L = wrap(m, 200), h = L.length * 15 + 12, w = open(() => { panel(18, 96 - h / 2, 220, h); L.forEach((l, i) => text(l, 128, 102 - h / 2 + i * 15, C.txt, 'center')); }); await sleep(120); for (;;) if ('a b tap'.includes(await waitKey())) break; close(w); };
async function fadeTo(v) { while (Math.abs(fade - v) > .01) { fade += Math.sign(v - fade) * .125; await sleep(28); } fade = v; }

// ---------- 狀態 ----------
const gear = (id, w, a) => ({ id, tp: R.maxTp(id, G.lv), w, a });
function fresh() { G = { v: 1, lv: 1, xp: 0, gold: 80, food: 150, sp: R.maxSp(1), vol: 0, items: { herb: 3, scroll: 1 }, flags: {}, known: {}, form: 'wedge', party: [], bench: [], map: 'xinye', x: 11, y: 8, dir: 'up', last: 'xinye', opened: {}, steps: 0 }; G.party.push(gear('qinghe', 1, 0)); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(G)); return true; } catch { return false; } };
const load = () => { try { const g = JSON.parse(localStorage.getItem(KEY)); return g?.v === 1 && g.party?.length ? g : null; } catch { return null; } };
const maxTp = p => R.maxTp(p.id, G.lv), rest = () => { for (const p of [...G.party, ...G.bench]) p.tp = maxTp(p); G.sp = R.maxSp(G.lv); };
const give = (k, n = 1) => { G.items[k] = (G.items[k] || 0) + n; };
async function join(id) { const t = Math.min(4, Math.max(0, TOWNS[G.last].tier - 1)), p = gear(id, t, t); G.flags['j_' + id] = 1; const full = G.party.length >= 5; (full ? G.bench : G.party).push(p); Snd.fx('level'); await notice(`${CHARS[id].t}「${CHARS[id].n}」加入了隊伍！` + (full ? '\n（隊伍已滿，可在選單「編隊」替換）' : '')); }

// ---------- 大地圖 ----------
const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
let M, mv = null, trail = [];
const at = (x, y) => { if (G.map === 'world') for (const [k, [a, b]] of Object.entries(M.gates)) if (a === x && b === y && G.flags['l' + k[1]]) return k === 'g4' ? '=' : '_'; return M.g[y]?.[x]; };
const npcAt = (x, y) => M.npcs?.find(n => n.x === x && n.y === y && !(n.hide && G.flags[n.hide]));
const bossHere = () => M.boss && !G.flags[G.map.split(':')[0]] ? M.boss : null;
const solid = (x, y) => { const c = at(x, y), b = bossHere(); return !c || SOLID.has(c) || !!npcAt(x, y) || (b && b[0] === x && b[1] === y); };
function enter(id, x, y, dir) { G.map = id; M = getMap(id); G.x = x ?? M.start?.[0] ?? M.spawn[0]; G.y = y ?? M.start?.[1] ?? M.spawn[1]; if (dir) G.dir = dir; mv = null; trail = []; Snd.play(M.song); if (TOWNS[id]) G.last = id; }
async function travel(id, x, y, dir) { Snd.fx('step'); await fadeTo(1); enter(id, x, y, dir); save(); await fadeTo(0); const n = TOWNS[id]?.n || (id.includes(':') && LAMPS[id.split(':')[0]].n + (M.boss ? '　敵軍本陣' : '　第 ' + (+id.split(':')[1] + 1) + ' 陣')); if (n) toast(n); }
let toastT = 0, toastS = ''; const toast = s => { toastS = s; toastT = 110; };
function moveField() {
  if (scene !== 'field') return;
  if (mv) { mv.t += .125; if (mv.t >= 1) { trail.unshift([G.x, G.y, G.dir]); trail.length = Math.min(trail.length, 3); G.x = mv.x; G.y = mv.y; mv = null; run(onStep); } return; }
  if (busy || !held.length) return; const d = held[0], [i, j] = DIR[d]; G.dir = d; const x = G.x + i, y = G.y + j;
  if (!solid(x, y)) mv = { x, y, t: 0 }; else if (G.map === 'world' && at(x, y) === 'G') { held.length = 0; run(interact); }
}
async function onStep() {
  const c = at(G.x, G.y), lamp = G.map.split(':')[0]; G.steps++;
  if (G.map === 'world') {
    if (c === 't' || c === 'l') { const k = Object.keys(M.poi).find(k => M.poi[k][0] === G.x && M.poi[k][1] === G.y); if (c === 'l' && G.flags[k]) { if (!await ask(LAMPS[k].n + '之戰已經獲勝。要再進去嗎？', '進入', '離開')) return; } return travel(LAMPS[k] ? k + ':0' : k, null, null, 'up'); }
  } else if (M.town) {
    if (c === 'E') { if (!G.flags.start) { G.y--; return say('守卒', '諸葛先生在廣場等你，先去見他吧。', 'guard'); } const [x, y] = getMap('world').poi[G.map]; return travel('world', x, y, 'down'); }
    if (c === 'D') { const t = M.doors[G.x + ',' + G.y]; await ({ inn, shop, arms, muster })[t](); G.y++; G.dir = 'down'; save(); }
    return;
  } else {
    if (c === '<') { const f = +G.map.split(':')[1]; if (!f) { const [x, y] = getMap('world').poi[lamp]; return travel('world', x, y, 'down'); } const u = getMap(lamp + ':' + (f - 1)).up; return travel(lamp + ':' + (f - 1), u[0], u[1] + 1, 'down'); }
    if (c === '>') { if (M.mid && !G.flags.mid) { if (!await bossFight('mid', [['b_zhangliao', 19]])) return; } return travel(lamp + ':' + (+G.map.split(':')[1] + 1), null, null, 'up'); }
  }
  if (G.steps % 7 === 0) { if (G.food > 0) { G.food--; if (G.food === 10) toast('軍糧將盡！'); } else { for (const p of G.party) p.tp = Math.max(1, Math.round(p.tp * .97)); toast('斷糧！士兵逃散'); } }
  const z = M.zone(G.x, G.y); G.since = (G.since || 0) + 1; const rate = c === '_' || c === '=' ? .035 : G.map === 'world' ? .075 : .06;
  if (z && G.since > 6 && Math.random() < rate) { G.since = 0; const Z = ZONES[z], g = Z.g[Math.random() * Z.g.length | 0]; await battle(g.map(f => [f, Z.lv + (Math.random() * 2 | 0)])); }
}
async function interact() {
  const [i, j] = DIR[G.dir], x = G.x + i, y = G.y + j, c = at(x, y), n = npcAt(x, y), lamp = G.map.split(':')[0], b = bossHere();
  if (n) { n.face = { up: 'down', down: 'up', left: 'right', right: 'left' }[G.dir]; if (n.ev) await EV[n.ev](n); else await say(n.who, n.say(G.flags), n.look); return; }
  if (b && b[0] === x && b[1] === y) { const L = LAMPS[lamp]; if (await bossFight(lamp, bossTeam(L))) await lightLamp(lamp); return; }
  if (c === 'C') { const k = G.map + '/' + x + ',' + y; if (G.opened[k]) return say('', '空的。'); G.opened[k] = 1; Snd.fx('chest'); const [t, v] = M.chests[x + ',' + y]; if (t === 'i') { give(v, 2); return notice(`獲得「${ITEMS[v].n}」兩份！`); } if (t === 'g') { G.gold += v; return notice(`獲得 ${v} 金！`); } await notice(`獲得「${(t === 'w' ? WEAPONS : ARMORS)[v].n}」！`); return equip(t, v, true); }
  if (c === 'B') return say('', G.flags[lamp] ? '我軍的旗幟迎風飄揚。' : '曹軍的帥旗。先擊退守將再說！');
  if (c === 'G') return say('曹軍哨兵', { 14: '此橋通往赤壁江岸，閒人止步！' }[y] || '前方戒嚴！沒有軍令，誰也不准過！', 'guard').then(() => say('', '（打贏這一帶的戰役，守軍也許就會撤走。）'));
  if (c === 'S') { const t = M.doors[(x - 1) + ',' + y]; return say('', '招牌寫著「' + SHOPN[t] + '」。'); }
  if (c === 'c') return say('', '一口老井，水很清涼。');
}
async function lightLamp(k) {
  G.flags[k] = 1; if (k === 'wulin') return ending(); Snd.fx('level'); shake = 6; await sleep(500); await say('', { l1: '博望坡大捷！枯草遇火，曹軍前鋒潰散三十里。', l2: '長坂坡一役，趙雲救回幼主，張飛喝退追兵。百姓的隊伍，終於過了河。', l3: '漢津口奪下了！關羽的船隊靠岸，接走一批又一批的軍民。', l4: '三江口水戰告捷！曹操痛失熟習水戰的將領，北軍更加依賴連環船了。' }[k]); if (BOSS_TEXT[k].join) await join(BOSS_TEXT[k].join); rest(); await chain();
  await say('', { l1: '然而曹操親率大軍南下，荊州牧劉琮不戰而降。劉備帶著百姓南撤，南邊的關口已開，趕往當陽！', l2: '東邊的長橋可以通行了。往漢津去，與關羽的水軍會合！', l3: '北面的關隘已經放行。諸葛亮先到了夏口，正與江東使者商議結盟！', l4: '決戰的時刻到了。通往赤壁的橋，就在夏口的西方！' }[k]); const [x, y] = getMap('world').poi[k]; await travel('world', x, y, 'down');
}
async function bossFight(k, foes) { for (const [w, t] of BOSS_TEXT[k].pre) await say(w, t); const ok = TAC[k] ? await tacBattle(k) : await battle(foes, true); if (ok) { G.flags[k === 'mid' ? 'mid' : 'x'] = 1; for (const [w, t] of BOSS_TEXT[k].post) await say(w, t); } return ok; }

const EV = {
  async zhuge() {
    const f = G.flags, s = m => say('諸葛亮', m, 'zhuge');
    if (!f.start) { await s(['小蝦皮，來得正好。夏侯惇領大軍直撲新野，前鋒已近博望坡。', '我軍兵少，不可硬拚。博望坡道路狹窄、草木叢生，正好用火。']); await say('小蝦皮', '我只是個送信的驛卒，先生要我送什麼？'); await s(['送一道軍令，也送一把火。你熟悉那裡每一條小路，由你領隊誘敵，最合適不過。', '內子月英通曉機關與醫術，讓她與你同行。村裡的廖化也是條好漢，不妨邀他一道。']); await say('小蝦皮', '我送信三年，從沒誤過時辰。這道軍令，也一定送到。'); f.start = 1; await join('yueying'); G.gold += 100; give('herb', 2); return notice('獲得 100 金與金創藥兩份！'); }
    if (!f.l1) return s('博望坡在東北方。先把兵力補滿、備足軍糧，找廖化同行再出發。記住，攻擊的威力取決於剩下多少兵力，而夏侯惇的弱點是火。');
    return s('博望坡這一仗打得漂亮。但曹操的主力已到，新野守不住了。我護送百姓先走，你從南邊的關口趕往當陽，接應斷後的趙雲。');
  },
  async zhuge2() { const f = G.flags; return say('諸葛亮', !f.l4 ? ['你從漢津平安脫身，太好了。我正要過江，去說動孫權。', '曹操降了荊州水軍，由蔡瑁操練。先破三江口的水寨，此戰才有勝算。'] : ['周都督與我各在掌心寫了一個字，攤開一看，都是「火」。', '黃蓋已去詐降，龐統獻了連環計。萬事俱備，只等東南風起。去吧！'], 'zhuge'); },
  async liaohua() { await say('廖化', '我做過山賊，也當過逃兵。這回，我想護著人往前走。'); if (await ask('讓廖化加入隊伍嗎？')) await join('liaohua'); },
  async zhaoyun() { await say('趙雲', ['曹軍追得太快，隊伍在長坂坡被衝散了。小主人阿斗還在亂軍之中。', '我正要殺回去找。你認得路？好，常山趙子龍，與你同去！']); await join('zhaoyun'); },
  async huangzhong() { await say('黃忠', ['小伙子，別看我鬍子白了。這張弓，營裡還沒幾個人拉得開。', '老夫守了半輩子城，臨老倒想打一場痛快的仗。']); if (await ask('讓黃忠加入隊伍嗎？')) await join('huangzhong'); },
  async weiyan() { await say('魏延', '想搶渡口，缺個先鋒吧？先打贏我再說！我只跟著比我強的人。'); if (!await ask('接受魏延的挑戰嗎？', '應戰', '改天')) return; if (await battle([['b_weiyan', 11]], true)) { await say('魏延', '痛快！說話算話，這條命借你用。'); await join('weiyan'); } },
  async lusu() { const f = G.flags; if (!f.lusu) { await say('魯肅', ['在下魯肅，奉吳侯之命而來。孫劉兩家若能聯手，曹操不足為懼！', '不過，得先拔掉北邊三江口的曹軍水寨。這些軍資請收下，算是江東的一點心意。'], 'lusu'); f.lusu = 1; G.gold += 500; give('banner', 2); give('oil', 2); return notice('獲得 500 金、聚義旗與猛火油各兩份！'); } await say('魯肅', f.l4 ? '周都督已經點齊火船，西邊的橋也搶下來了。赤壁見！' : '三江口在正北方，守將蔡瑁熟知水性，要用火才制得住他。', 'lusu'); },
  async pangtong() { await say('龐統', '我這人懶，只跟聽得懂話的人走。考你一題：北軍不慣風浪，把戰船全用鐵索連起來了。你說，該用什麼破它？'); const i = await choose([{ t: '決水淹船' }, { t: '順風放火' }, { t: '投石碎船' }], { x: 130, y: 90, w: 118, must: 1 }); if (i !== 1) return say('龐統', '嗯……再想想。船連在一起，最怕的是什麼會傳開？'); await say('龐統', '哈哈，正是！那鐵索說不定還是我勸他們連的呢。走吧。'); await join('pangtong'); },
  async ganning() { await say('甘寧', '這條江上誰不認得我的錦帆？要我開路可以，先請弟兄們喝一頓酒，四百金！'); if (!await ask('付出 400 金嗎？', '請客', '下次吧')) return; if (G.gold < 400) return say('甘寧', '錢不夠？那就去多打幾仗再來！'); G.gold -= 400; await say('甘寧', '爽快！聽見鈴聲，就知道是我到了。'); await join('ganning'); },
};

// ---------- 城鎮設施 ----------
const SHOPN = { inn: '驛館', shop: '雜貨', arms: '兵器鋪', muster: '募兵所' };
const purse = () => { panel(150, 4, 102, 26); text('金', 158, 11, C.hot); text(G.gold + '', 244, 11, C.txt, 'right'); };
async function inn() { const c = TOWNS[G.map].inn; const w = open(purse); if (await ask(`驛館：歇一晚 ${c} 金，全軍兵力與策力回滿。`, '住下', '離開')) { if (G.gold < c) await notice('金不夠。'); else { G.gold -= c; await fadeTo(1); rest(); Snd.fx('heal'); await sleep(500); await fadeTo(0); save(); await notice('全軍恢復，進度已存檔。'); } } close(w); }
async function shop() {
  const w = open(purse); let i = 0;
  for (;;) { const L = [{ t: '軍糧五十份', k: 'food', r: 15, d: '行軍必需，現有 ' + G.food }, ...Object.entries(ITEMS).map(([k, v]) => ({ t: v.n, k, r: v.p, d: v.d + '　現有 ' + (G.items[k] || 0) }))];
    i = await choose(L, { x: 4, y: 34, w: 150, idx: i, title: '雜貨鋪', side: it => { panel(4, 190, 248, 27); text(it.d, 14, 197); } }); if (i < 0) break;
    const it = L[i]; if (G.gold < it.r) { await notice('金不夠。'); continue; } if (it.k !== 'food' && (G.items[it.k] || 0) >= 9) { await notice('最多只能帶九份。'); continue; } G.gold -= it.r; it.k === 'food' ? G.food += 50 : give(it.k); Snd.fx('chest'); }
  close(w);
}
async function arms() {
  const w = open(purse), t = TOWNS[G.map].tier; let i = 0; const mk = (k, v) => ({ t: (k === 'w' ? WEAPONS : ARMORS)[v].n, r: (k === 'w' ? WEAPONS : ARMORS)[v].p, k, v });
  for (;;) { const L = [mk('w', t), mk('a', t), ...(t > 3 ? [mk('w', 5), mk('a', 5)] : [mk('w', t + 1), mk('a', t + 1)])];
    i = await choose(L, { x: 4, y: 34, w: 150, idx: i, title: '兵器鋪', side: it => { panel(4, 190, 248, 27); text((it.k === 'w' ? '兵器　攻擊 ' + WEAPONS[it.v].v : '護甲　防禦 ' + ARMORS[it.v].v) + '　舊裝備折半抵價', 14, 197); } }); if (i < 0) break;
    if (G.gold < L[i].r) { await notice('金不夠。'); continue; } if (await equip(L[i].k, L[i].v)) G.gold -= L[i].r; }
  close(w);
}
async function equip(k, v, free) { // 選擇穿戴者；舊裝備自動折價
  const A = k === 'w' ? WEAPONS : ARMORS, all = [...G.party, ...G.bench], i = await choose(all.map(p => ({ t: CHARS[p.id].n, r: `${A[p[k]].v}→${A[v].v}`, off: p[k] >= v, c: p[k] < v ? C.good : null })), { x: 90, y: 40, w: 160, title: A[v].n + '　給誰？' });
  if (i < 0) { if (free) { const g = A[v].p >> 1; G.gold += g; await notice(`收起來變賣，得到 ${g} 金。`); } return false; } const p = all[i]; G.gold += A[p[k]].p >> 1; p[k] = v; Snd.fx('buff'); return true;
}
async function muster() { const w = open(() => { purse(); panel(4, 4, 142, 26); text('義勇', 12, 11, C.hot); text(G.vol + ' 人', 138, 11, C.txt, 'right'); }), c = TOWNS[G.map].tier * 8 + 4; for (;;) { const i = await choose([{ t: '募兵百人', r: c }, { t: '募兵五百', r: c * 5 }, { t: '以義勇補兵' }, { t: '編隊' }, { t: '存檔' }], { x: 4, y: 34, w: 150, title: '募兵所' }); if (i < 0) break; if (i < 2) { const n = i ? 500 : 100, p = i ? c * 5 : c; if (G.gold < p) { await notice('金不夠。'); continue; } G.gold -= p; G.vol += n; Snd.fx('chest'); } else if (i === 2) await refill(); else if (i === 3) await roster(); else await notice(save() ? '進度已存檔。' : '瀏覽器不允許存檔。'); } close(w); }
async function refill() { let need = 0; if (!G.vol) return notice('沒有義勇。戰場勸降或到募兵所招募。'); for (const p of G.party) { const n = Math.min(G.vol, maxTp(p) - p.tp); p.tp += n; G.vol -= n; need += n; } Snd.fx(need ? 'heal' : 'no'); await notice(need ? `${need} 名義勇編入各隊！` : '各隊都已滿員。'); }

// ---------- 選單 ----------
const line5 = (sel) => { panel(92, 4, 160, 180); G.party.forEach((p, i) => { const c = CHARS[p.id], y = 9 + i * 34; if (sel === i) rect(95, y - 2, 154, 34, '#5b2a2c'); cx.drawImage(Art.walker(c.look, 'down', 0), 98, y + 4); text(c.n, 119, y); text(p.tp + '', 206, y, p.tp < maxTp(p) * .3 ? C.bad : C.txt, 'right'); text('/' + maxTp(p), 246, y, C.dim, 'right'); text(WEAPONS[p.w].n + ' ' + ARMORS[p.a].n, 119, y + 14, C.dim); bar(119, y + 28, 126, p.tp / maxTp(p)); }); };
async function menu() {
  Snd.fx('ok'); let i = 0; const w = open(() => { line5(); panel(4, 142, 86, 42); text('等級', 11, 147, C.hot); text(G.lv + '', 83, 147, C.txt, 'right'); text('升級', 11, 163, C.hot); text(R.need(G.lv) - G.xp + '', 83, 163, C.txt, 'right'); panel(4, 187, 248, 34); [['金', G.gold], ['糧', G.food], ['義勇', G.vol], ['策力', G.sp]].forEach(([a, b], k) => { const x = [12, 80, 134, 200][k]; text(a, x, 191, C.hot); text(b + '', x, 205); }); });
  while ((i = await choose(['武將', '道具', '計策', '補兵', '編隊', '陣形', '輿圖', '系統'].map(t => ({ t })), { x: 4, y: 4, w: 86, idx: i })) >= 0) {
    if (i === 0) await officers(); if (i === 1) { if (await bag() === 'exit') break; } if (i === 2) await fieldSkill(); if (i === 3) await refill(); if (i === 4) await roster();
    if (i === 5) { const k = await choose(FORM_KEYS.map(k => ({ t: FORMS[k].n, r: k === G.form ? '現用' : '' })), { x: 40, y: 60, w: 110, idx: FORM_KEYS.indexOf(G.form), title: '平時陣形', side: (_, j) => { const f = FORMS[FORM_KEYS[j]]; panel(4, 187, 248, 34); text(f.d + '，剋制' + FORMS[f.beats].n, 14, 197); } }); if (k >= 0) G.form = FORM_KEYS[k]; }
    if (i === 6) await chain(true); if (i === 7) { const r = await choose([{ t: '存檔' }, { t: '音樂', r: Snd.on ? '開' : '關' }, { t: '回標題' }], { x: 40, y: 80, w: 100 }); if (r === 0) await notice(save() ? '進度已存檔。' : '瀏覽器不允許存檔。'); if (r === 1) toggleSound(); if (r === 2 && await ask('未存檔的進度會遺失。回到標題？', '回標題', '取消')) { close(w); setTimeout(title, 30); return; } }
  }
  close(w);
}
async function officers() { const all = [...G.party, ...G.bench]; await choose(all.map(p => ({ t: CHARS[p.id].n })), { x: 4, y: 4, w: 86, title: '武將', side: (_, i) => { const p = all[i], c = CHARS[p.id], u = R.hero(p, G.lv); panel(92, 4, 160, 180); rect(99, 10, 50, 50, C.edge2); cx.drawImage(Art.portrait(c.look), 100, 11); text(c.n, 156, 11, C.hot); text(c.t, 156, 27, C.dim); text(CLASSES[CLASS_OF[p.id]].n[G.lv >= 18 ? 2 : G.lv >= 10 ? 1 : 0], 246, 44, C.edge, 'right'); text('' + p.tp, 156, 44); [['武力', u.str], ['智力', u.int], ['敏捷', u.agi], ['攻擊', u.atk], ['防禦', u.def]].forEach(([a, b], j) => { const x = 101 + (j % 2) * 76, y = 66 + (j >> 1) * 15; text(a, x, y, C.dim); text(Math.round(b) + '', x + 62, y, C.txt, 'right'); }); c.sk.slice(0, 5).forEach(([k, l], j) => { const y = 113 + (j >> 1) * 15 * 1, x = 101 + (j % 2) * 76; const ok = l <= G.lv; text(SKILLS[k].n, x, y, ok ? C.good : C.dim); if (!ok) text(l + '級', x + 66, y, C.dim, 'right'); }); text(WEAPONS[p.w].n + '　' + ARMORS[p.a].n, 101, 165, C.edge); } }); }
const pick = async t => choose(G.party.map(p => ({ t: CHARS[p.id].n, r: p.tp + '/' + maxTp(p) })), { x: 60, y: 60, w: 180, title: t });
async function bag() {
  for (;;) { const ks = Object.keys(G.items).filter(k => G.items[k] > 0); if (!ks.length) { await notice('行囊空空如也。'); return; }
    const i = await choose(ks.map(k => ({ t: ITEMS[k].n, r: G.items[k], off: ITEMS[k].use === 'oil', k })), { x: 30, y: 30, w: 140, title: '道具', side: it => { panel(4, 187, 248, 34); text(ITEMS[it.k].d, 14, 197); } }); if (i < 0) return; const k = ks[i];
    if (k === 'horn') { if (M.town) { await notice('已經在城裡了。'); continue; } G.items.horn--; setTimeout(() => run(travel, G.last, null, null, 'up'), 60); return 'exit'; }
    const l = k === 'herb' ? [await pick('給哪一隊？')] : k === 'banner' ? G.party.map((_, j) => j) : []; if (l[0] === -1) continue; G.items[k]--; for (const j of l) { const p = G.party[j]; p.tp = Math.min(maxTp(p), p.tp + Math.round(maxTp(p) * .4)); } if (k === 'scroll') G.sp = Math.min(R.maxSp(G.lv), G.sp + 15); Snd.fx('heal'); }
}
async function fieldSkill() { for (;;) { const L = G.party.flatMap(p => CHARS[p.id].sk.filter(([k, l]) => l <= G.lv && SKILLS[k].k === 'heal').map(([k]) => ({ t: CHARS[p.id].n + '・' + SKILLS[k].n, r: SKILLS[k].c, k, p, off: SKILLS[k].c > G.sp }))); if (!L.length) return notice('沒有能在行軍時施展的計策。'); const i = await choose(L, { x: 30, y: 30, w: 170, title: '策力 ' + G.sp }); if (i < 0) return; const s = SKILLS[L[i].k], u = R.hero(L[i].p, G.lv); const j = s.all ? 0 : await pick('整頓哪一隊？'); if (j < 0) continue; G.sp -= s.c; for (const p of s.all ? G.party : [G.party[j]]) p.tp = Math.min(maxTp(p), Math.round(p.tp + maxTp(p) * s.p + u.int * 2)); Snd.fx('heal'); } }
async function roster() { if (!G.bench.length) return notice('目前沒有待命的武將。'); const i = await choose(G.bench.map(p => ({ t: CHARS[p.id].n, r: p.tp })), { x: 20, y: 40, w: 130, title: '調誰上陣？' }); if (i < 0) return; if (G.party.length < 5) { G.party.push(G.bench.splice(i, 1)[0]); return; } const j = await choose(G.party.map(p => ({ t: CHARS[p.id].n, r: p.tp, off: p.id === 'qinghe' })), { x: 110, y: 40, w: 130, idx: 1, title: '換下誰？' }); if (j < 0) return; [G.party[j], G.bench[i]] = [G.bench[i], G.party[j]]; Snd.fx('buff'); }

// 輿圖：顯示各場戰役的進度
async function chain(plain) {
  const W = getMap('world'), col = { '^': '#7d6a5c', '~': '#2d7d86', T: '#7f8a3e', ',': '#c9a840', _: '#e2bd80', '=': '#a8733f' }, img = Art.make(64, 56, ({ p }) => W.g.forEach((r, y) => r.forEach((c, x) => p(x, y, col[c] || '#b3ab55'))));
  const w = open(() => { rect(-OX, 0, FW, VH, '#31222a'); rect(29, 17, 198, 174, C.edge2); cx.drawImage(img, 32, 20, 192, 168); for (const [k, [x, y]] of Object.entries(W.poi)) { const X = 32 + x * 3, Y = 20 + y * 3; if (LAMPS[k]) { rect(X - 2, Y - 1, 7, 6, INK); if (G.flags[k]) cx.drawImage(Art.banner(tick >> 4), X - 5, Y - 14); } else rect(X - 2, Y - 2, 7, 7, '#b5402a'); shadow((LAMPS[k] || TOWNS[k]).n, X + 1, Y + 6, LAMPS[k] ? (G.flags[k] ? '#ffc86a' : '#d8ccc0') : '#fff', 'center'); } if (G.map === 'world' && tick % 30 < 20) { rect(32 + G.x * 3 - 1, 20 + G.y * 3 - 1, 5, 5, '#fff'); } text('荊州輿圖', 128, 2, C.edge, 'center'); const n = ['l1', 'l2', 'l3', 'l4', 'wulin'].filter(k => G.flags[k]).length; text(`戰役已勝 ${n} / 5`, 128, 202, C.hot, 'center'); });
  if (!plain) Snd.fx('level'); await sleep(200); for (;;) if ('a b tap'.includes(await waitKey())) break; close(w);
}

// ---------- 戰鬥 ----------
let B = null, shake = 0, bmsg = '', bfx = [], target = null, active = null, bg = null;
const upos = u => { if (!u.side) { const i = B.a.indexOf(u); return [46 + (i % 2) * 28, 23 + i * 17, 1]; } const i = B.f.indexOf(u), n = B.f.length; if (u.boss) return [n > 1 ? 118 : 138, 42, 2]; const y = n === 1 ? 60 : n === 2 ? 34 + i * 48 : n === 3 ? 25 + i * 35 : 23 + i * 24; return [n > 1 && B.f.some(f => f.boss) ? 208 : 184 - (i % 2) * 28, y, 1]; };
function drawBg() {
  const z = G.map === 'world' ? M.zone(G.x, G.y) : M.dark ? 'dark' : 'town';
  return Art.make(448, 140, ({ p, poly }) => {
    const r = rng(z.charCodeAt(0) + G.map.length), dark = z === 'dark';
    if (dark) { p(0, 0, '#3a3142', 448, 140); for (let y = 0; y < 46; y += 8) for (let x = (y / 8 % 2) * -10; x < 448; x += 20) { p(x, y, '#5f535c', 19, 7); p(x, y, '#77686b', 19, 1); } p(0, 46, '#241c2b', 448, 2); p(0, 48, '#5b5160', 448, 92); for (let y = 50; y < 140; y += 12) { p(0, y, '#4a4150', 448, 1); for (let x = (y % 24) * 2; x < 448; x += 44) p(x, y, '#4a4150', 1, 12); } for (const x of [40, 132, 224, 316, 408]) { p(x - 3, 20, '#8a6a3c', 6, 3); p(x - 1, 23, '#5a4428', 2, 10); } }
    else {
      const sky = z === 'b' ? ['#e8a35c', '#f0bd78', '#f6d79c'] : z === 'e' ? ['#6b3a4a', '#a8504a', '#e08a4c'] : ['#8fc0b4', '#b6d2b4', '#e6dfb4']; p(0, 0, sky[0], 448, 14); p(0, 14, sky[1], 448, 14); p(0, 28, sky[2], 448, 22); for (let x = 0; x < 448; x += 2) { p(x, 14, sky[0]); p(x + 1, 28, sky[1]); }
      for (let i = 0; i < 15; i++) { const x = i * 34 - 20 + r() * 14, h = 14 + r() * 18; poly([[x - 26, 48], [x, 48 - h], [x + 28, 48]], i % 2 ? '#8b8a6c' : '#7a7d68'); } if (z !== 'a') { p(0, 42, '#3f98a0', 448, 6); for (let i = 0; i < 42; i++) p(r() * 442, 42 + r() * 5, '#8fd0c8', 6, 1); }
      p(0, 47, '#7f7a36', 448, 2); p(0, 48, '#a9a24a', 448, 92); for (let i = 0; i < 460; i++) p(r() * 448, 50 + r() * 88, r() > .5 ? '#97913f' : '#bdb35a', 2 + r() * 4, 1); for (let i = 0; i < 46; i++) { const x = r() * 448, y = 54 + r() * 80; p(x, y, '#8a8238', 1, 3); p(x + 2, y - 1, '#8a8238', 1, 4); } poly([[186, 48], [246, 48], [296, 140], [136, 140]], '#c9a361'); for (let i = 0; i < 60; i++) p(166 + r() * 110, 52 + r() * 86, r() > .5 ? '#bd8f52' : '#d8b678', 4, 1);
      for (const x of [12, 38, 70, 102, 122, 322, 340, 372, 398, 424]) { p(x + 4, 42, '#5a3a26', 2, 7); poly([[x - 3, 40], [x, 32], [x + 5, 29], [x + 10, 32], [x + 13, 40], [x + 5, 44]], x % 4 ? '#c4532c' : '#d98a32'); }
    }
  });
}
function drawBattle() {
  cx.save(); if (shake > 0) { cx.translate((shake % 2 ? 1 : -1) * Math.min(3, shake), 0); shake -= .5; }
  cx.drawImage(bg, -96, 0);
  const all = [...B.a, ...B.f].filter(u => u.tp > 0 || u.fall > 0).sort((a, b) => upos(a)[1] - upos(b)[1]);
  for (const u of all) {
    const [x, y, z] = upos(u), dx = (u.lunge || 0) * (u.side ? -1 : 1), k = Art.fighter(u.look, u.pose ? 1 : 0), foot = y + 39 * z; u.shown = (u.shown ?? u.tp) + (u.tp - (u.shown ?? u.tp)) * .15;
    cx.fillStyle = 'rgba(29,22,32,.35)'; cx.fillRect(x + 4 * z, foot - 2 * z, 30 * z, 3 * z);
    if (!u.look.beast) { const n = Math.ceil(u.tp / u.max * 7), col = u.side ? u.look.body : '#2f8a80'; for (let i = 0; i < n; i++) { const sx = u.side ? x + 38 * z + (i % 3) * 8 + (i > 2 ? 4 : 0) : x - 6 - (i % 3) * 9 - (i > 2 ? 4 : 0), sy = foot - 16 + (i / 3 | 0) * 6, im = Art.trooper(col, (tick + i * 7) >> 4 & 1); cx.save(); if (u.side) { cx.translate(sx + 8, sy); cx.scale(-1, 1); cx.drawImage(im, 0, 0); } else cx.drawImage(im, sx, sy); cx.restore(); } }
    if (u.fall > 0) { u.fall -= .05; cx.globalAlpha = Math.max(0, u.fall); }
    if (!(u.flash > 0 && (u.flash-- >> 1) % 2)) { cx.save(); if (u.side) { cx.translate(x + dx + 44 * z, y); cx.scale(-z, z); } else cx.translate(x + dx, y); cx.drawImage(k, 0, u === active && tick % 20 < 10 ? -1 : 0); cx.restore(); } cx.globalAlpha = 1;
    if (u.side && u.tp > 0) bar(x + 6 * z, foot + 2, 32 * z, u.shown / u.max);
    if (u.st.daze) text('？', x + 18 * z, y - 4, '#fff', 'center'); if (u.st.atk) text('▲', x + 4 * z, y + 2, '#ff9a4a'); if (u.st.def) text('◆', x + 4 * z, y + 12, '#8fd0c8');
    if (u === active) shadow('▼', x + 20 * z, y - 12 + (tick >> 3 & 1), C.hot, 'center'); if (target?.includes(u)) shadow('▼', x + 20 * z, y - 11 + (tick >> 3 & 1), '#fff', 'center');
  }
  bfx = bfx.filter(f => f.draw(f.t++) !== false); cx.restore();
  rect(-OX, 138, FW, 86, INK); panel(0, 139, 140, 85); B.a.forEach((u, i) => { const y = 143 + i * 15; if (u === active) rect(4, y, 132, 15, '#5b2a2c'); u.shown = u.shown ?? u.tp; text(u.n, 8, y + 1, u.tp > 0 ? C.txt : C.dim); text(Math.round(u.shown) + '', 80, y + 1, u.tp <= 0 ? C.dim : u.tp < u.max * .3 ? C.bad : C.txt, 'right'); bar(86, y + 6, 46, u.shown / u.max); });
  if (!wins.length) { panel(141, 139, 115, 85); const e = R.edge(B, 0); text('我', 150, 145, C.dim); text(FORMS[B.form[0]].n, 166, 145); text(e > 0 ? '優勢' : e < 0 ? '劣勢' : '相持', 222, 145, e > 0 ? C.good : e < 0 ? C.bad : C.dim); text('敵', 150, 161, C.dim); text(FORMS[B.form[1]].n, 166, 161); text('策力', 150, 177, C.dim); text(B.sp + '', 182, 177); if (turbo) text('委任中', 150, 200, C.hot); if (turbo) text('取消鍵停', 190, 200, C.dim); }
  if (bmsg) { panel(4, 2, 248, 22); text(bmsg, 128, 7, C.txt, 'center'); }
}
const T_ = ms => sleep(turbo ? ms * .35 : ms);
const pop = (u, s, c) => { const [x, y, z] = upos(u); bfx.push({ t: 0, draw: t => { shadow(s, x + 22 * z, y + 14 * z - Math.min(14, t * .9), c, 'center'); return t < 40; } }); };
function burst(u, el) { const [x, y, z] = upos(u), r = rng(tick + x), P = Array.from({ length: 20 }, () => [r() * 40 * z, r() * 34 * z, r() * 14, r()]), c = { fire: ['#d8472b', '#f09a32', '#ffe89a'], water: ['#2d7d86', '#8fd0c8', '#e6f6ee'], rock: ['#7d6a5c', '#a8937c', '#5a4a4c'], heal: ['#9fd08a', '#e6f0b0', '#fff'] }[el] || ['#fff', '#f6ecd2', '#ffe89a']; bfx.push({ t: 0, draw: t => { for (const [a, b, d, e] of P) { const q = t - d; if (q < 0 || q > 16) continue; const s = Math.max(1, (el ? 7 : 4) - q * .35) | 0; if (el === 'rock') rect(x + a, y + b - 40 + q * 3, s + 1, s, c[e * 3 | 0]); else if (el === 'water') rect(x + a - 20 + q * 2.6, y + b, s + 4, 2, c[e * 3 | 0]); else if (el) rect(x + a, y + b + 10 - q * 1.4, s, s, c[Math.min(2, (16 - q) / 6 | 0)]); else rect(x + 20 * z + (a / z - 20) * q * .12, y + 20 * z + (b / z - 17) * q * .12, s, s, c[e * 3 | 0]); } return t < 32; } }); }
async function play(evs) {
  for (const e of evs) {
    if (e.m) bmsg = e.m;
    if (e.t === 'msg') await T_(620);
    if (e.t === 'atk') { Snd.fx('swing'); for (const v of [3, 8, 14]) { e.from.lunge = v; e.from.pose = v > 5; await T_(45); } if (e.soft) await T_(350); setTimeout(() => { e.from.lunge = 0; e.from.pose = 0; }, turbo ? 60 : 180); }
    if (e.t === 'cast') { e.from.pose = 1; await T_(420); e.from.pose = 0; const k = e.s.el || { heal: 'heal', buff: 'buff', sp: 'heal' }[e.s.k]; if (k) Snd.fx(k); if (e.s.all && e.s.el) shake = 8; }
    if (e.t === 'hit') { burst(e.to, e.el); if (!e.el) Snd.fx('hit'); await T_(e.el ? 170 : 60); e.to.flash = 14; if (!e.to.side) shake = Math.max(shake, 4); pop(e.to, e.d + (e.weak ? '！' : ''), e.weak ? '#ffc86a' : e.to.side ? '#fff' : '#ff9a82'); if (e.weak && e.to.side) G.known[e.to.id] = 1; await T_(e.el ? 200 : 380); if (e.dead) { e.to.fall = 1; Snd.fx('down'); bmsg = e.to.n + (e.to.hum ? '潰敗！' : '倒下了！'); await T_(480); } }
    if (e.t === 'heal') { burst(e.to, 'heal'); pop(e.to, '+' + e.d, '#b8e89a'); await T_(260); }
    if (e.t === 'surr') { e.to.fall = 1; Snd.fx('level'); await T_(900); }
    if (e.t === 'daze' || e.t === 'buff') { for (const u of e.l || [e.to]) burst(u, e.t === 'buff' ? 'heal' : null); await T_(520); }
  }
}
async function pickFoe(all) {
  const L = R.live(B.f); let i = 0; if (all) return L[0]; const w = open(() => { const u = L[i]; target = [u]; panel(141, 139, 115, 85); text(u.n, 150, 146, C.hot); text('等級 ' + u.lv, 150, 162); text('兵力 ' + u.tp, 150, 178); text(G.known[u.id] ? '弱點 ' + { fire: '火', water: '水', rock: '石' }[u.weak] : '弱點 ？', 150, 194, G.known[u.id] ? '#ffc86a' : C.dim); });
  let out = null; for (;;) { const k = await waitKey(); if (k === 'a') { out = L[i]; Snd.fx('ok'); break; } if (k === 'b') { Snd.fx('no'); break; } if (k === 'tap') { const j = L.findIndex(u => { const [x, y, z] = upos(u); return tap[0] > x - 4 && tap[0] < x + 46 * z && tap[1] > y && tap[1] < y + 42 * z; }); if (j >= 0) { if (j === i) { out = L[i]; Snd.fx('ok'); break; } i = j; } } else i = (i + (k === 'up' || k === 'left' ? L.length - 1 : 1)) % L.length; Snd.fx('move'); }
  target = null; close(w); return out;
}
const pickAlly = async () => { const L = R.live(B.a), i = await choose(L.map(u => ({ t: u.n, r: u.tp })), { x: 122, y: 60, w: 132, title: '哪一隊？' }); return i < 0 ? null : L[i]; };
async function command(u, first) {
  active = u; let i = 0;
  for (;;) {
    bmsg = `${u.n}　策力 ${B.sp}　敵陣 ${FORMS[B.form[1]].n}`; const e = R.edge(B, 0);
    i = await choose(['攻擊', '計策', '道具', '勸降', '固守', '變陣', '委任', first ? '撤退' : '返回'].map(t => ({ t })), { x: 141, y: 139, w: 115, cols: 2, idx: i, title: FORMS[B.form[0]].n + (e > 0 ? '　優勢' : e < 0 ? '　劣勢' : '　相持') });
    if (i < 0) { if (!first) return 'back'; i = 0; continue; }
    if (i === 0) { const to = await pickFoe(); if (to) return { k: 'atk', to }; }
    if (i === 1) { if (!u.sk.length) { bmsg = u.n + '還不會計策'; await sleep(600); continue; } const j = await choose(u.sk.map(k => ({ t: SKILLS[k].n, r: SKILLS[k].c, off: SKILLS[k].c > B.sp, k })), { x: 122, y: 30, w: 132, title: '計策', side: it => { panel(4, 2, 248, 22); text(SKILLS[it.k].d, 128, 7, C.txt, 'center'); } }); if (j < 0) continue; const s = SKILLS[u.sk[j]]; const to = s.all || s.k === 'buff' ? 1 : s.k === 'heal' ? await pickAlly() : await pickFoe(); if (to) return { k: 'sk', s: u.sk[j], to: to === 1 ? null : to }; }
    if (i === 2) { const ks = ['herb', 'banner', 'scroll', 'oil'].filter(k => G.items[k] > 0); if (!ks.length) { bmsg = '沒有可用的道具'; await sleep(600); continue; } const j = await choose(ks.map(k => ({ t: ITEMS[k].n, r: G.items[k], k })), { x: 122, y: 30, w: 132, title: '道具', side: it => { panel(4, 2, 248, 22); text(ITEMS[it.k].d, 128, 7, C.txt, 'center'); } }); if (j < 0) continue; const to = ks[j] === 'herb' ? await pickAlly() : 1; if (to) { G.items[ks[j]]--; return { k: 'item', s: ks[j], to: to === 1 ? null : to }; } }
    if (i === 3) { const to = await pickFoe(); if (to) return { k: 'persuade', to }; }
    if (i === 4) return { k: 'guard' };
    if (i === 5) { const j = await choose(FORM_KEYS.map(k => ({ t: FORMS[k].n, r: FORMS[k].beats === B.form[1] ? '剋敵' : FORMS[B.form[1]].beats === k ? '受制' : '' })), { x: 122, y: 60, w: 132, title: '變陣', idx: FORM_KEYS.indexOf(B.form[0]), side: (_, j) => { panel(4, 2, 248, 22); text(FORMS[FORM_KEYS[j]].d, 128, 7, C.txt, 'center'); } }); if (j >= 0) { B.form[0] = FORM_KEYS[j]; Snd.fx('buff'); } }
    if (i === 6) return 'auto'; if (i === 7) return first ? 'run' : 'back';
  }
}
async function battle(foes, boss) {
  Snd.fx('enc'); for (let i = 0; i < 6; i++) { fade = i % 2 ? 0 : .8; await sleep(60); } await fadeTo(1);
  const heroes = G.party.map(p => R.hero(p, G.lv)); B = R.battle(heroes, foes.map(([i, l]) => R.foe(i, l)), G.form, G.sp); bg = drawBg(); bfx = []; bmsg = ''; turbo = 0; scene = 'battle'; held.length = 0; Snd.play(boss ? 'boss' : 'battle'); await fadeTo(0);
  const names = [...new Set(B.f.map(f => f.n))].join('、'); bmsg = names + '來襲！'; await sleep(800); let ran = false;
  while (R.live(B.a).length && R.live(B.f).length) {
    const cmds = new Map();
    if (!turbo) { const L = R.live(B.a).filter(u => !u.st.daze); let i = 0; while (i < L.length) { const c = await command(L[i], i === 0); if (c === 'back') { i--; const o = cmds.get(L[i]); if (o?.k === 'item') G.items[o.s]++; cmds.delete(L[i]); continue; } if (c === 'auto') { turbo = 1; break; } if (c === 'run') { ran = 'try'; break; } cmds.set(L[i], c); i++; } }
    active = null;
    if (ran === 'try') { cmds.clear(); if (boss) { bmsg = '首領當前，無路可退！'; ran = false; await sleep(700); continue; } if (Math.random() < .7) { bmsg = '全軍撤退成功'; Snd.fx('step'); await sleep(700); ran = true; break; } bmsg = '退路被截斷了！'; await sleep(700); for (const u of R.live(B.a)) cmds.set(u, { k: 'guard' }); ran = false; }
    if (turbo) for (const u of R.live(B.a)) if (!cmds.has(u)) cmds.set(u, { k: 'atk', to: R.live(B.f).sort((a, b) => a.tp - b.tp)[0] });
    for (const [u, c] of R.order(B, cmds)) { if (!R.live(B.a).length || !R.live(B.f).length) break; await play(R.act(B, u, c || R.foeCmd(B, u))); await T_(120); }
    if (R.endRound(B) && R.live(B.f).length) { bmsg = '敵軍變換為' + FORMS[B.form[1]].n + '陣！'; Snd.fx('buff'); await T_(750); }
  }
  for (const u of B.a) u.ref.tp = Math.max(1, u.tp); G.sp = Math.min(B.sp, R.maxSp(G.lv)); turbo = 0; const win = !ran && R.live(B.a).length > 0;
  if (win) {
    Snd.play(null); Snd.fx('win'); const r = R.reward(B); G.gold += r.gold; G.xp += r.xp; G.vol += r.vol; bmsg = `勝利！經驗 ${r.xp}　金 ${r.gold}` + (r.vol ? `　義勇 ${r.vol}` : ''); await Promise.race([waitKey(), sleep(2600)]); waiter = null;
    await levelUp();
  } else if (!ran) { bmsg = '全軍潰散……'; Snd.play(null); Snd.fx('down'); await sleep(1500); }
  await fadeTo(1); scene = 'field'; bmsg = ''; B = null;
  if (!win && !ran) return defeat();
  Snd.play(M.song); await fadeTo(0); return win;
}
async function levelUp() {
while (G.xp >= R.need(G.lv)) { const old = [...G.party, ...G.bench].map(maxTp); G.xp -= R.need(G.lv); G.lv++; [...G.party, ...G.bench].forEach((p, i) => { p.tp += maxTp(p) - old[i]; }); G.sp = Math.min(R.maxSp(G.lv), G.sp + 6); Snd.fx('level'); const learn = [...G.party, ...G.bench].flatMap(p => CHARS[p.id].sk.filter(s => s[1] === G.lv).map(s => `${CHARS[p.id].n}領悟「${SKILLS[s[0]].n}」！`)); await notice([`全軍升到 ${G.lv} 級！兵力上限提高`, ...(G.lv === 10 || G.lv === 18 ? ['各隊兵種升階，戰力大增！'] : []), ...learn].join('\n')); }
}
async function defeat() {
  { G.gold = G.gold >> 1; for (const p of G.party) p.tp = Math.round(maxTp(p) * .6); enter(G.last, null, null, 'up'); save(); await fadeTo(0); await say('', `一行人退回${TOWNS[G.last].n}重整旗鼓，途中失去了一半的金錢。`); return false; }
}

// ---------- 標題與結局 ----------
function river(red) { // 江景剪影
  const sky = red ? ['#4a1c2c', '#8c2f34', '#d8582f', '#f09a42'] : ['#1f3f48', '#2d6068', '#5d9088', '#e0b478']; [0, 44, 80, 108].forEach((y, i) => { rect(-OX, y, FW, 50, sky[i]); cx.fillStyle = sky[i]; for (let x = -OX; x < FW - OX; x += 4) cx.fillRect(x, y - 2, 2, 2); });
  if (!red) { cx.fillStyle = '#f6e2b0'; cx.beginPath(); cx.fillRect(224, 12, 16, 20); cx.fillRect(222, 14, 20, 16); }
  const hill = (b, h, c, o) => { cx.fillStyle = c; for (let x = -OX; x < FW - OX; x += 2) { const y = b - Math.abs(Math.sin((x + o) / 41)) * h - Math.sin(x / 13 + o) * 3; cx.fillRect(x, y | 0, 2, 150 - y); } }; hill(138, 34, red ? '#5c2230' : '#3a6a66', 30); hill(144, 20, red ? '#3f1a28' : '#244a4c', 80);
  rect(-OX, 142, FW, 82, red ? '#6b2632' : '#1b4750'); for (let i = 0; i < 80; i++) { const x = (i * 53 + tick * (.1 + i % 3 * .06)) % (FW + 20) - 10 - OX, y = 145 + (i * 29) % 76; rect(x | 0, y, 6 + i % 9, 1, red ? '#e08a4c' : i % 4 ? '#3f8a90' : '#c9a86a'); }
}
// 帆船：z 為倍率，帆面以竹骨分格
const ship = (x, y, z, c = '#f0e0b4') => { x = Math.round(x); y = Math.round(y + Math.sin(tick / 40 + x * .05) * z); cx.fillStyle = INK; for (let k = 0; k < 6; k++) cx.fillRect(x - (17 - k) * z, y + k * z, (34 - k * 2) * z, z); cx.fillStyle = '#7a4a2a'; cx.fillRect(x - 15 * z, y + z, 30 * z, z); cx.fillStyle = INK; cx.fillRect(x - z, y - 36 * z, 2 * z, 36 * z); for (let k = 0; k < 28; k++) { const w = 9 + Math.sin(k / 28 * 2.6) * 6; cx.fillStyle = k % 7 === 6 ? '#8a5a34' : k % 7 > 3 ? Art.dk(c, .14) : c; cx.fillRect(x - 7 * z, y - (34 - k) * z, w * z, z); } };
const fleet = (v = 1) => { const W = FW + 120; for (const [i, y, z, c] of [[0, 144, .5], [90, 146, .5], [200, 145, .5, '#d8694a'], [310, 147, .5], [150, 158, 1, '#d8694a'], [330, 162, 1], [40, 186, 2]]) ship((i + 20 + tick * .06 * z * v) % W - 60 - OX + (FW - 256) / 2 * (z === 2), y, z, c); };
function drawTitle() { river(); fleet(); cx.drawImage(Art.fighter(CHARS.qinghe.look, tick >> 5 & 1), 84, 134, 66, 60); cx.save(); cx.translate(128, 30); cx.scale(4, 4); for (const [i, j] of [[-.75, 0], [.75, 0], [0, .75], [0, -.75], [.75, 1.25]]) text('赤壁行', i, -1 + j, INK, 'center'); text('赤壁行', 0, -1, '#ffd98a', 'center'); cx.restore(); shadow('從博望坡到赤壁', 128, 82, '#fff', 'center'); }
async function title(at0 = 0) {
  scene = 'title'; busy = true; wins.length = 0; fade = 0; tick = 0; Snd.play('title'); const s = load();
  const i = await choose([...(s ? [{ t: '繼續旅程', r: s.lv + ' 級' }] : []), { t: '新的旅程' }, { t: '操作說明' }, { t: '音樂', r: Snd.on ? '開' : '關' }], { x: 120, y: s ? 150 : 158, w: 130, must: 1, idx: at0 }), k = i + (s ? 0 : 1);
  if (k === 3) { toggleSound(); return title(i); }
  if (k === 2) { await notice('方向鍵／WASD：移動與選擇\nZ 或 Enter：確定、調查\nX 或 Esc：選單、取消　M：音樂\n觸控：按鍵或直接點選項目\n兵力越多，攻擊越強\n陣形相剋與弱點是致勝關鍵'); return title(); }
  if (k === 0) { G = s; await fadeTo(1); enter(G.map, G.x, G.y); scene = 'field'; await fadeTo(0); busy = false; return; }
  if (s && !await ask('開始新旅程，下次存檔會蓋過舊進度。', '開始', '返回')) return title();
  await fadeTo(1); fresh(); scene = 'intro'; Snd.play('tower'); await fadeTo(0);
  for (const t of ['漢末，天下大亂。曹操平定北方，揮軍南指。', '劉備寄居荊州小城新野，三顧茅廬，請得諸葛亮出山。', '軍師的第一道軍令，要送往城東北的博望坡。\n接下這道軍令的，是荊州最年輕的驛卒，小蝦皮。']) await say('', t);
  await fadeTo(1); enter('xinye', 11, 8, 'up'); scene = 'field'; await fadeTo(0); await sleep(500); await EV.zhuge(); save(); busy = false; toast('先找廖化，備妥軍糧再出城');
}
async function ending() {
  Snd.fx('fire'); shake = 10; await say('', '東南風大作。黃蓋的火船撞進水寨，連環船首尾相接，火舌一艘接一艘地燃了開去。'); await fadeTo(1); scene = 'end'; Snd.play('end'); await fadeTo(0);
  for (const t of ['那一夜，赤壁的火映紅了整條大江。', '曹操敗走華容道，率殘部北還。\n孫、劉聯軍以少勝多，天下三分之勢，由此而始。', '從博望坡到赤壁，史書記下了許多將軍的名字。', '卻沒有寫到，每一道軍令、每一場火之前，\n都有一個繫著紅頭帶的驛卒，先跑過了那條路。']) await say('', t);
  await notice(`《赤壁行》　全劇終\n\n最終等級 ${G.lv}　行軍 ${G.steps} 步\n同行武將 ${G.party.length + G.bench.length} 名\n\n感謝遊玩！`); G.flags.done = 1; await fadeTo(1); rest(); enter('xiakou', null, null, 'up'); save(); await title();
}
const boat = (x, y, i) => { cx.fillStyle = INK; for (let k = 0; k < 7; k++) cx.fillRect(x + k, y + k, 44 - k * 2, 1); cx.fillRect(x + 8, y - 8, 26, 8); cx.fillRect(x + 20, y - 30, 2, 24); cx.fillStyle = '#7a2a2c'; cx.fillRect(x + 11, y - 28, 20, 14); for (let k = 0; k < 4; k++) cx.drawImage(Art.flame((tick >> 3) + k + i), x + k * 10, y - 18 - (k % 2) * 9, 14, 18); };
function drawEnd() { river(1); for (const [x, y, z] of [[24, 148, .5], [92, 146, .5], [168, 147, .5], [232, 149, .5]]) ship((x + tick * .05) % 280 - 12, y, z); [[4, 172], [70, 160], [136, 174], [204, 162]].forEach(([x, y], i) => boat(x, y + Math.sin(tick / 30 + i) * 1.5 | 0, i)); for (const [x, y, i] of [[-78, 166, 5], [288, 170, 6]]) boat(x, y, i); for (let i = 0; i < 64; i++) rect((i * 97.3 + tick * .6) % FW - OX | 0, (i * 41 + 400 - tick * (.4 + i % 4 * .2) % 224) % 224, 1, 1, i % 2 ? '#ffc86a' : '#f0835a'); }

// ---------- 場景繪製 ----------
const dark = (() => { let m; return () => m ??= Art.make(512, 448, ({ p }) => { for (let y = 0; y < 448; y += 2) for (let x = 0; x < 512; x += 2) { const d = Math.hypot(x - 256, y - 224) / 105; if (d > .72) { const q = (x / 2 + y / 2) % 2; if (d > 1.12 || (d > .9 ? q || (x / 2) % 2 : q)) p(x, y, '#1a1322', 2, 2); } } }); })();
function drawField() {
  const [i, j] = mv ? DIR[G.dir] : [0, 0], t = mv ? mv.t : 0, px = (G.x + i * t) * 16, py = (G.y + j * t) * 16, W = M.w * 16, H = M.h * 16;
  const cl = (v, s, m) => s <= m ? (s - m) / 2 : Math.max(0, Math.min(s - m, v)), ox = Math.round(cl(px - FW / 2 + 8, W, FW)), oy = Math.round(cl(py - 104, H, VH)); rect(0, 0, FW, VH, M.dark ? '#1a1322' : '#3d5a3a');
  const f = (tick >> 5) & 1, lampId = G.map.split(':')[0]; const x0 = Math.floor(ox / 16), y0 = Math.floor(oy / 16);
  for (let y = y0; y <= y0 + 14; y++) for (let x = x0; x <= x0 + Math.ceil(FW / 16); x++) { let c = at(x, y); if (!c) continue; if (c === 'C' && G.opened[G.map + '/' + x + ',' + y]) c = 'O'; if (c === 'B' && G.flags[G.map.split(':')[0]]) c = 'b'; if (LAMPS[lampId]?.out) { if (c === '#') c = (x * 5 + y * 3) % 7 < 2 ? '^' : 'T'; else if (c === 'f') c = '.'; } cx.drawImage(Art.tile(c, (x * 7 + y * 13 + (x * y) % 5) % 7, c === '~' ? f : 0, M.dark ? 1 : 0), x * 16 - ox, y * 16 - oy); if (c === 'D' || c === 'S') { if (c === 'S') text({ inn: '宿', shop: '貨', arms: '武', muster: '兵' }[M.doors[x - 1 + ',' + y]], x * 16 - ox + 8, y * 16 - oy + 2, '#4a1f1c', 'center'); } }
  const lamp = G.map.split(':')[0]; if (G.map === 'world') for (const k in LAMPS) if (G.flags[k]) cx.drawImage(Art.banner(tick >> 4), M.poi[k][0] * 16 + 6 - ox, M.poi[k][1] * 16 - 10 - oy);
  const L = []; for (const n of M.npcs || []) if (!(n.hide && G.flags[n.hide])) L.push([n.x * 16, n.y * 16, CHARS[n.look]?.look || T[n.look], n.face || 'down', tick >> 5 & 1]); const b = bossHere(); if (b) L.push([b[0] * 16, b[1] * 16, FOES[LAMPS[lamp].boss].look, 'down', tick >> 5 & 1]);
  if (G.map !== 'world') trail.slice(0, 1).forEach((q, k) => { const p = G.party[1]; if (!p) return; const n = k ? trail[k - 1] : [G.x, G.y], x = q[0] + (n[0] - q[0]) * t, y = q[1] + (n[1] - q[1]) * t; L.push([x * 16, y * 16, CHARS[p.id].look, mv ? q[2] : G.dir, mv ? tick >> 3 & 1 : 0]); });
  L.push([px, py, CHARS.qinghe.look, G.dir, mv ? tick >> 3 & 1 : 0, 1]); L.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k, d, fr] of L) { cx.fillStyle = 'rgba(29,22,32,.3)'; cx.fillRect(Math.round(x - ox) + 3, Math.round(y - oy) + 13, 10, 3); cx.drawImage(Art.walker(k, d, fr), Math.round(x - ox), Math.round(y - oy) - 3); }
  if (M.dark && !G.flags[lamp]) { const mx = Math.round(px - ox + 8 - 256); cx.drawImage(dark(), mx, Math.round(py - oy + 8 - 224)); if (mx > 0) rect(0, 0, mx, VH, '#1a1322'); if (mx + 512 < FW) rect(mx + 512, 0, FW - mx - 512, VH, '#1a1322'); }
}
function drawToast() {
  if (toastT > 0) { toastT--; const w = width(toastS) + 24; panel(128 - w / 2 | 0, 8, w | 0, 24); text(toastS, 128, 14, C.edge, 'center'); }
}
let last = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame); acc = Math.min(acc + now - last, 100); last = now; if (acc < 1000 / 60 - 1) return; let n = 0; while (acc >= 1000 / 60 - 1 && n++ < 6) { acc -= 1000 / 60; tick++; moveField(); } if (acc < 0) acc = 0;
  cx.setTransform(S, 0, 0, S, 0, 0); cx.imageSmoothingEnabled = false;
  if (scene !== 'field') cx.translate(OX, 0);
  if (scene === 'title') drawTitle(); else if (scene === 'field') { cx.save(); if (shake > 0) { cx.translate(shake % 2 ? 1 : -1, 0); shake -= .25; } drawField(); cx.restore(); cx.translate(OX, 0); } else if (scene === 'battle') drawBattle(); else if (scene === 'tac') drawTac(); else if (scene === 'end') drawEnd(); else if (scene === 'intro') { river(); fleet(.25); } else rect(-OX, 0, FW, VH, INK);
  for (const w of wins) w.draw(); drawToast(); if (fade > 0) { cx.fillStyle = `rgba(20,12,22,${fade})`; cx.fillRect(-OX, 0, FW, VH); }
}

// ---------- 觸控按鍵 ----------
{
  const pad = document.getElementById('pad'); let cur = null, rep;
  const set = d => { if (d === cur) return; if (cur) hold(cur, 0); clearInterval(rep); cur = d; pad.dataset.d = d || ''; if (d) { hold(d, 1); press(d); rep = setInterval(() => { if (waiter) press(d); }, 180); } };
  const calc = e => { const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) < r.width * .1) return; set(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'); };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch { } calc(e); }); pad.addEventListener('pointermove', e => { if (cur) calc(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, () => set(null));
  for (const k of ['a', 'b']) { const b = document.getElementById('btn-' + k); b.addEventListener('pointerdown', e => { e.preventDefault(); press(k); }); b.addEventListener('click', e => { if (e.detail === 0) press(k); }); }
  document.addEventListener('contextmenu', e => { if (e.target.closest('main')) e.preventDefault(); });
}
// 畫面鋪滿視窗；直向觸控裝置在下方留按鍵空間
function fit() {
  const { clientWidth: w, clientHeight: H } = document.documentElement, touch = document.body.classList.contains('touch'), h = H - (touch && w < H ? 190 : 0);
  FW = Math.max(256, Math.min(448, Math.floor(VH * w / h / 2) * 2)); OX = (FW - 256) / 2; const k = Math.min(w / FW, h / VH);
  if (cv.width !== FW * S) cv.width = FW * S; cv.style.width = FW * k + 'px'; cv.style.height = VH * k + 'px';
}
const useTouch = () => { document.body.classList.add('touch'); fit(); };
addEventListener('resize', fit); addEventListener('touchstart', useTouch, { once: true, passive: true });
if (matchMedia('(pointer:coarse)').matches) useTouch(); else fit();
const boot = async d => {
  requestAnimationFrame(frame); try { await Promise.race([Promise.all([document.fonts.load('12px FusionPixel', '赤壁'), document.fonts.load('12px FusionPixel', 'A1')]), sleep(6000)]); } catch { }
  if (d?.G?.v === 1) { G = d.G; enter(G.map, G.x, G.y); scene = 'field'; busy = false; } else title();
};
{ const h = window.claude?.hot; h?.snapshot?.(() => (G && scene === 'field' ? { G } : {})); if (h?.ready) h.ready(boot); else boot(h?.data ?? {}); }
