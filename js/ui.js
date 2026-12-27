/* 介面：面板、指令與回合流程。3D 演出在 scene.js */
(function () {
  const D = window.GameData, C = window.Core, AI = window.AI, V = window.Scene3D, Sound = window.Sound;
  const KEY = 'canglan-save-v1';
  const $ = id => document.getElementById(id);
  let S = null, sel = null, mode = 'attack', tab = 'dev', picked = [], buildAt = null, who = null;
  let sortieType = 'spear', sortieTroops = 4000, dest = null, ratio = 0.5, home = false, deploying = false;
  let busy = false, skip = false, spd = 1, forecast = {};
  let queue = [];
  const FAST = 1.6;

  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const color = f => D.FACTIONS[f].color;
  const phone = () => innerWidth <= 760;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 無儲存空間時略過 */ } }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } }

  /* ---------- 面板元件 ---------- */
  const selUnit = () => sel && sel.kind === 'unit' ? S.units.find(u => u.id === sel.id) : null;
  const selCity = () => sel && sel.kind === 'city' ? S.cities[sel.id] : null;
  function person(o, act, on, disabled, tag) {
    return `<button class="person${on ? ' on' : ''}${o.done && act !== 'none' ? ' done' : ''}" data-a="${act}" data-v="${o.id}" title="${o.skill}：${D.SKILLS[o.skill]}${o.hurt ? '（負傷 ' + o.hurt + ' 個月，野戰時統率與武力八折）' : ''}"${disabled ? ' disabled style="opacity:1"' : ''}>${portrait(o)}${tag ? `<span class="tag">${tag}</span>` : ''}${o.hurt ? '<span class="hurt">負傷</span>' : ''}<div><b>${esc(o.name)}</b>統${o.lead} 武${o.war}<br>智${o.int} 政${o.pol}<br>${o.skill}</div></button>`;
  }
  const stat = (k, v, extra, bar) => `<div><small>${k}</small><b>${v}</b> ${extra || ''}${bar !== undefined ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, bar))}%"></i></div>` : ''}</div>`;
  const delta = n => `<span class="${n < 0 ? 'neg' : ''}">${n < 0 ? '' : '+'}${fmt(n)}</span>`;
  const ICON = {
    farm: '<path d="M4 30L20 20L36 30L20 40Z" fill="#c9b54a"/><path d="M10 28L24 36M16 24L30 32" stroke="#8d7a26" stroke-width="2"/><path d="M12 14v12M20 8v12M28 14v12" stroke="#5d7a2a" stroke-width="3"/>',
    market: '<path d="M7 20H33V36H7Z" fill="#d8c59b"/><path d="M4 20L10 8H30L36 20Z" fill="#b5442f"/><path d="M12 20L15 8H21L20 20Z" fill="#f0e2c0"/><path d="M16 26H25V36H16Z" fill="#6b4a2c"/>',
    barracks: '<path d="M6 36L20 10L34 36Z" fill="#dccfae"/><path d="M20 10L16 36H24Z" fill="#5b4330"/><path d="M20 12V2L30 5L20 8" fill="#b5442f" stroke="#5b4330"/>',
    smith: '<path d="M7 18H33V36H7Z" fill="#8b8279"/><path d="M4 18L20 7L36 18Z" fill="#4d4640"/><path d="M27 12V3H32V15Z" fill="#6b625a"/><path d="M14 36V26Q20 20 26 26V36Z" fill="#f08a2c"/>',
    academy: '<path d="M8 22H32V36H8Z" fill="#e6d9b8"/><path d="M3 22Q20 18 20 9Q20 18 37 22Z" fill="#39586b"/><path d="M12 22v14M28 22v14" stroke="#8a3a2a" stroke-width="3"/><path d="M17 27H23V36H17Z" fill="#5b4330"/>',
  };
  const icon = t => `<svg viewBox="0 0 40 40" aria-hidden="true">${ICON[t]}</svg>`;

  function cityPanel(c) {
    const mine = c.f === S.player, inc = C.income(S, c);
    let h = `<button class="x" data-a="close" aria-label="關閉">✕</button><div style="--c:${color(c.f)}"><h2>${esc(c.name)}<small>${D.FACTIONS[c.f].name}</small></h2></div><div class="stats">`;
    h += stat('守軍', fmt(c.troops)) + stat('城防', fmt(c.wall), '', c.wall / c.wallMax * 100) + stat('訓練', c.train, '', c.train);
    if (mine) h += stat('金', fmt(c.gold), delta(inc.gold)) + stat('糧', fmt(c.food), delta(inc.food - inc.upkeep));
    h += stat('治安', c.order, '', c.order) + '</div>';
    if (!mine) {
      const os = C.officersIn(S, c.id, c.f);
      return h + `<h3>守將</h3>` + (os.length ? `<div class="people">${os.map(o => person(o, 'none', false, true)).join('')}</div>` : '<div class="note">無將鎮守，正是進攻良機。</div>');
    }
    h += `<div class="tabs">${[['dev', '內政'], ['war', '出征'], ['people', '人事'], ['move', '調動']].map(([k, n]) => `<button data-a="tab" data-v="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const idle = C.idle(S, c), all = C.officersIn(S, c.id, c.f).sort((a, b) => a.done - b.done);
    const chooser = multi => all.length ? `<div class="people">${all.map(o => person(o, multi ? 'pick' : 'who', multi ? picked.includes(o.id) : who === o.id, o.done, o.done ? '已行動' : multi && picked[0] === o.id ? '主將' : '')).join('')}</div>` : '<div class="note">城中沒有武將，可從他城調動。</div>';
    if (who === null || !idle.some(o => o.id === who)) who = idle.length ? idle[0].id : null;
    picked = picked.filter(i => idle.some(o => o.id === i));
    const o = who === null ? null : S.officers[who];

    if (tab === 'dev') {
      const off = o ? '' : 'disabled';
      const men = o ? Math.round((800 + o.lead * 10) * (1 + 0.25 * C.bLevel(c, 'barracks')) * (c.order / 100)) : 0;
      h += `<h3>${o ? `由${o.name}執行` : '本月已無可行動的武將'}</h3><div class="cmds">
        <button data-a="recruit" ${off || (c.gold < 300 ? 'disabled' : '')}><b>徵兵</b><small>300 金　兵 +${fmt(men)}</small></button>
        <button data-a="drill" ${off}><b>訓練</b><small>訓練 +${o ? Math.round((5 + o.lead / 8) * (o.skill === '練兵' ? 2 : 1)) : 0}</small></button>
        <button data-a="patrol" ${off}><b>巡察</b><small>治安 +${o ? Math.round(5 + o.war / 8) : 0}　修繕城防</small></button>
        <button data-a="search" ${off}><b>搜索</b><small>尋訪人才與藏金</small></button></div>`;
      h += `<h3>城下町</h3><div class="plots">${c.plots.map((p, i) => {
        if (!p) return `<button class="empty ${buildAt === i ? 'on' : ''}" data-a="plot" data-v="${i}">＋ 建設</button>`;
        const [t, lv] = p.split(':'); return `<button class="${buildAt === i ? 'on' : ''}" data-a="plot" data-v="${i}">${icon(t)}${D.BUILDINGS[t].name} ${lv}</button>`;
      }).join('')}</div>`;
      if (buildAt !== null) {
        const p = c.plots[buildAt], lv = p ? +p.split(':')[1] : 0, types = p ? [p.split(':')[0]] : Object.keys(D.BUILDINGS);
        h += `<div class="cmds" style="margin-top:7px">${lv >= 3 ? '<span class="note">已達最高級</span>' : types.map(t => { const cost = C.buildCost(S, c, buildAt, t, o); return `<button data-a="build" data-v="${t}" ${!o || c.gold < cost ? 'disabled' : ''}><b>${p ? '擴建' : ''}${D.BUILDINGS[t].name}</b><small>${cost} 金　${D.BUILDINGS[t].desc}</small></button>`; }).join('')}${p ? '<button data-a="demolish"><b>拆除</b><small>清出空地</small></button>' : ''}</div>`;
      } else h += '<div class="note">同類設施相鄰，產出 +20%。</div>';
      h += `<h3>執行武將</h3>${chooser(false)}<button class="wide" style="margin-top:9px" data-a="auto" ${off}>本城委任給副手處理</button>`;
    }
    if (tab === 'war') {
      const max = picked.length ? Math.min(C.capacity(S, picked), c.troops) : 0, T = D.UNIT_TYPES[sortieType];
      h += `<h3>兵種</h3><div class="cmds">${Object.entries(D.UNIT_TYPES).map(([k, t]) => `<button data-a="type" data-v="${k}" class="${sortieType === k ? 'on' : ''}"><b>${t.name}</b><small>移動 ${t.mp}　射程 ${t.range}${k === 'siege' ? '　500 金' : ''}</small></button>`).join('')}</div><div class="note" style="margin-top:5px">戰法「${T.tactic.name}」：${T.tactic.desc}。槍剋騎、騎剋弓、弓剋槍。</div>`;
      h += `<h3>出陣武將（最多 3 名）</h3>${chooser(true)}`;
      if (max >= 1000) {
        sortieTroops = Math.max(1000, Math.min(sortieTroops, max));
        h += `<div class="row"><span>兵力</span><input type="range" id="troops" min="1000" max="${max}" value="${sortieTroops}" aria-label="出陣兵力"><b id="troops-v">${fmt(sortieTroops)}</b></div><div class="note">城中留守 <span id="troops-l">${fmt(c.troops - sortieTroops)}</span></div><button class="primary wide" style="margin-top:8px" data-a="deploy">${deploying ? '點選城外藍色格' : '出陣'}</button>`;
      } else h += `<div class="note" style="margin-top:8px">${picked.length ? '城內兵力不足 1,000。' : '點選武將以編組部隊，第一位為主將。'}</div>`;
    }
    if (tab === 'people') {
      const list = [...C.freeFound(S, c), ...C.captives(S, c)];
      h += `<h3>在野與俘虜</h3>` + (list.length ? `<div class="people">${list.map(t => `<div>${person(t, 'none', false, true, t.captive !== null ? '俘虜' : '在野')}<button class="wide" data-a="hire" data-v="${t.id}" ${o ? '' : 'disabled'}>登用${o ? ` ${Math.round(C.hireChance(S, c, o, t) * 100)}%` : ''}</button></div>`).join('')}</div>` : '<div class="note">目前沒有人選。用內政的「搜索」尋訪在野武將，或在戰場俘虜敵將。</div>') + `<h3>前往說服的武將</h3>${chooser(false)}`;
    }
    if (tab === 'move') {
      const others = S.cities.filter(x => x.f === S.player && x !== c);
      if (!others.length) return h + '<p class="note">只有一座城池，無處可調。</p>';
      if (!others.some(x => x.id === dest)) dest = others[0].id;
      h += `<h3>移駐武將（可多選）</h3>${chooser(true)}<div class="row">前往 <select id="dest">${others.map(x => `<option value="${x.id}" ${x.id === dest ? 'selected' : ''}>${x.name}</option>`).join('')}</select> 攜帶 <select id="ratio">${[[0, '僅武將'], [0.5, '兵金糧一半'], [0.8, '兵金糧八成']].map(([v, n]) => `<option value="${v}" ${v === ratio ? 'selected' : ''}>${n}</option>`).join('')}</select></div><button class="primary wide" data-a="transfer" ${picked.length ? '' : 'disabled'}>出發</button>`;
    }
    return h;
  }
  function unitPanel(u) {
    const T = D.UNIT_TYPES[u.type];
    return `<button class="x" data-a="close" aria-label="關閉">✕</button><div style="--c:${color(u.f)}"><h2>${esc(C.leader(S, u).name)}隊<small>${D.FACTIONS[u.f].name}${T.name}</small></h2></div><div class="stats">${stat('兵力', fmt(u.troops))}${stat('氣力', u.spirit, '', u.spirit)}${stat('訓練', u.train, '', u.train)}${stat('兵糧', fmt(u.food), `<small style="display:inline">${u.troops ? Math.floor(u.food / (u.troops * 0.2)) : 0} 個月</small>`)}${stat('地形', D.TERRAIN[S.map[u.r][u.q]].name)}${stat('狀態', u.stun ? '混亂' : u.acted ? '已行動' : u.moved ? '可攻擊' : '待命')}</div><h3>將領</h3><div class="people">${u.officers.map((i, k) => person(S.officers[i], 'none', false, true, k ? '副將' : '主將')).join('')}</div>` +
      (u.f === S.player ? `<p class="note">點藍色格移動，點紅色敵軍攻擊。移到我方城池即可入城。</p>` : '');
  }
  function homePanel() {
    let h = `<button class="x" data-a="close" aria-label="關閉">✕</button><h2>天下形勢</h2><p class="note">取得 ${D.WIN_CITIES} 座城池即成就霸業。</p><table><tr><th>勢力</th><th>城</th><th>總兵力</th><th>武將</th></tr>`;
    for (const [f, F] of Object.entries(D.FACTIONS)) { const cs = S.cities.filter(c => c.f === f), us = S.units.filter(u => u.f === f); h += `<tr><td><span class="dot" style="background:${F.color}"></span>${F.name}${f === S.player ? '（我方）' : ''}</td><td>${cs.length}</td><td>${fmt([...cs, ...us].reduce((n, c) => n + c.troops, 0))}</td><td>${S.officers.filter(o => o.f === f).length}</td></tr>`; }
    h += `</table><h3>我方城池</h3><div class="cmds">${S.cities.filter(c => c.f === S.player).map(c => `<button data-a="goto" data-v="${c.id}"><b>${c.name}</b><small>兵 ${fmt(c.troops)}　待命 ${C.idle(S, c).length} 人</small></button>`).join('')}</div>`;
    const us = S.units.filter(u => u.f === S.player);
    if (us.length) h += `<h3>出陣部隊</h3><div class="cmds">${us.map(u => `<button data-a="gounit" data-v="${u.id}"><b>${C.leader(S, u).name}隊</b><small>兵 ${fmt(u.troops)}　${u.acted ? '已行動' : '待命'}</small></button>`).join('')}</div>`;
    return h + `<h3>近況</h3>${S.log.slice(-25).reverse().map(l => `<div class="note">${esc(l.msg)}</div>`).join('')}`;
  }

  /* ---------- 繪製 ---------- */
  function highlights() {
    const out = [], u = selUnit(), c = selCity();
    forecast = {};
    if (busy || S.over) return out;
    if (deploying && c) return C.deployHexes(S, c).map(([q, r]) => ({ q, r, k: 'deploy' }));
    if (!u || u.f !== S.player || u.stun) return out;
    if (!u.moved) for (const n of C.reach(S, u).values()) if (n.cost > 0 && !C.unitAt(S, n.q, n.r)) out.push({ q: n.q, r: n.r, k: 'move' });
    if (!u.acted) {
      const dare = mode === 'dare', scheme = mode === 'fire' || mode === 'confuse', t = C.targets(S, u, dare ? 1 : scheme ? 2 : undefined);
      const list = dare ? t.units.filter(e => C.duelist(S, e)) : scheme ? t.units : [...t.units, ...t.cities];
      list.forEach(e => {
        out.push({ q: e.q, r: e.r, k: 'target' });
        if (dare) { const a = C.duelist(S, u), b = C.duelist(S, e); forecast[e.q + ',' + e.r] = `${a.name}（武 ${a.war}）對 ${b.name}（武 ${b.war}）：應戰率 ${Math.round(C.dareChance(S, u, e) * 100)}%，評估勝算 ${Math.round(C.duelOdds(S, u, e) * 100)}%`; }
        else if (scheme) forecast[e.q + ',' + e.r] = `${C.SCHEMES[mode].name}成功率 ${Math.round(C.schemeChance(S, u, e, mode) * 100)}%`;
        else { const f = C.forecast(S, u, e.q, e.r, mode); if (f) forecast[e.q + ',' + e.r] = f.captured ? '可攻陷！' : `預估殺傷 ${fmt(f.deal)}，我方折損 ${fmt(f.take)}`; }
      });
    }
    return out;
  }
  function render() {
    if (!S) return;
    if (sel && sel.kind === 'unit' && !selUnit()) sel = null;
    const F = D.FACTIONS[S.player], cs = S.cities.filter(c => c.f === S.player), sum = k => fmt(cs.reduce((n, c) => n + c[k], 0));
    $('status').innerHTML = `<span class="f" style="--c:${F.color}">${F.name}</span><span class="d">${C.date(S)}</span><span><small>城</small>${cs.length}/${D.WIN_CITIES}</span><span><small>金</small>${sum('gold')}</span><span><small>糧</small>${sum('food')}</span>`;
    const p = $('panel'), top = p.scrollTop, u = selUnit(), c = selCity(), show = !busy && (home || !!u || !!c) && !(phone() && (deploying || (u && u.f === S.player && !home)));
    p.hidden = !show; document.body.classList.toggle('open', show);
    if (show) { p.innerHTML = home ? homePanel() : c ? cityPanel(c) : unitPanel(u); p.scrollTop = top; }
    V.inset = { right: show && !phone() ? 372 : 0, bottom: show && phone() ? innerHeight * 0.5 : 0 };
    const hl = highlights();
    V.highlight(hl);
    const act = $('actions'), can = u && u.f === S.player && !busy && !S.over && !home;
    act.hidden = !can;
    if (can) {
      const T = D.UNIT_TYPES[u.type], off = u.acted || u.stun, B = (m, n, cost, d) => `<button data-m="${m}" class="${mode === m && !off ? 'on' : ''}" title="${d}" ${off || u.spirit < cost ? 'disabled' : ''}>${n}<small>${cost ? cost + ' 氣力' : '普通'}</small></button>`;
      const canDare = !u.dared && C.duelist(S, u) && C.targets(S, u, 1).units.some(e => C.duelist(S, e));
      if (mode === 'dare' && (!canDare || u.spirit < C.DARE_COST)) mode = 'attack';
      if (['tactic', 'fire', 'confuse'].includes(mode) && u.spirit < (mode === 'tactic' ? T.tactic.cost : 30)) mode = 'attack';
      act.innerHTML = B('attack', '攻擊', 0, '一般攻擊') + B('tactic', T.tactic.name, T.tactic.cost, T.tactic.desc) + B('fire', '火計', 30, C.SCHEMES.fire.desc) + B('confuse', '擾亂', 30, C.SCHEMES.confuse.desc) + B('rally', '鼓舞', 15, C.SCHEMES.rally.desc) + B('dare', '單挑', canDare ? C.DARE_COST : 999, '向相鄰敵將叫陣，一對一決勝').replace('999', C.DARE_COST);
    }
    $('turn').hidden = busy || !!deploying; $('play').hidden = !busy || !playing;
    $('btn-end').disabled = S.over === 'lose';
    $('btn-next').disabled = !nextIdle(); $('btn-auto').disabled = !cs.some(x => C.idle(S, x).length);
    $('log').innerHTML = busy || (phone() && can) ? '' : S.log.slice(phone() ? -2 : -4).map(l => `<div style="border-color:${l.f ? color(l.f) : 'transparent'}">${esc(l.msg)}</div>`).join('');
    V.sync(S, sel);
    const fk = Object.keys(forecast);
    baseHint = deploying ? '點選城外藍色格部署，點其他地方取消' : fk.length === 1 ? forecast[fk[0]] : fk.length ? '點選紅色目標' + (mode === 'attack' ? '攻擊' : '') : '';
    if (!hintT) $('hint').textContent = busy ? '' : baseHint;
  }
  /* ---------- 小地圖 ---------- */
  const mini = $('mini'), mc = mini.getContext('2d'); let miniBase = null, miniOf = '';
  function drawMini() {
    if (!S) return;
    const v = V.view(), k = Math.min(mini.width / (v.W + 1), mini.height / (v.DEP + 1)), X = x => x * k + 3, Z = z => z * k + 3;
    const key = [v.x.toFixed(1), v.z.toFixed(1), v.dist.toFixed(0), S.turn, S.cities.map(c => c.f).join(), S.units.map(u => u.f + u.q + u.r).join()].join('|'); if (key === miniOf) return; miniOf = key;
    if (!miniBase) { miniBase = document.createElement('canvas'); miniBase.width = mini.width; miniBase.height = mini.height; const g = miniBase.getContext('2d'); g.beginPath(); window.GeoData.coast.forEach(p => p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z)))); g.fillStyle = '#7f9a5b'; g.fill(); S.map.forEach((row, r) => [...row].forEach((t, q) => { if (t !== 'm') return; const [x, z] = V.spot(q, r); g.fillStyle = '#4b6b45'; g.beginPath(); g.arc(X(x), Z(z), k * 0.95, 0, 7); g.fill(); })); }
    mc.clearRect(0, 0, mini.width, mini.height); mc.drawImage(miniBase, 0, 0);
    S.cities.forEach(c => { const [x, z] = V.spot(c.q, c.r); mc.fillStyle = '#241a16'; mc.fillRect(X(x) - 9, Z(z) - 9, 18, 18); mc.fillStyle = color(c.f); mc.fillRect(X(x) - 7, Z(z) - 7, 14, 14); });
    S.units.forEach(u => { const [x, z] = V.spot(u.q, u.r); mc.fillStyle = color(u.f); mc.strokeStyle = '#fff'; mc.lineWidth = 1.5; mc.beginPath(); mc.arc(X(x), Z(z), 5, 0, 7); mc.fill(); mc.stroke(); });
    const h = v.dist * 0.72, w = Math.min(h * innerWidth / innerHeight, 40); mc.strokeStyle = '#ee4a34'; mc.lineWidth = 2.5; mc.strokeRect(X(v.x - w / 2), Z(v.z - h / 2), w * k, h * k);
  }
  const miniGo = e => { const b = mini.getBoundingClientRect(), v = V.view(), k = Math.min(mini.width / (v.W + 1), mini.height / (v.DEP + 1)), f = mini.width / b.width; V.goto(((e.clientX - b.left) * f - 3) / k, ((e.clientY - b.top) * f - 3) / k); };
  mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); miniGo(e); });
  mini.addEventListener('pointermove', e => { if (e.buttons) miniGo(e); });

  let baseHint = '', hintT = 0, playing = false;
  function toast(msg) { if (!msg) return; $('hint').textContent = msg; clearTimeout(hintT); hintT = setTimeout(() => { hintT = 0; $('hint').textContent = busy ? '' : baseHint; }, 2300); }

  /* ---------- 演出 ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function cutin(e) {
    if (skip) return;
    const el = $('cutin'), o = S.officers[e.lead];
    el.style.setProperty('--c', color(e.f)); el.innerHTML = `${portrait({ ...o, f: e.f })}<b>${e.tactic || e.name}</b><span>${D.FACTIONS[e.f].name}　${esc(o.name)}</span>`;
    el.style.animationDuration = 850 / spd + 'ms'; el.hidden = true; void el.offsetWidth; el.hidden = false; await sleep(850 / spd); el.hidden = true;
  }
  function banner(html) { const b = $('banner'); b.hidden = true; void b.offsetWidth; b.innerHTML = html; b.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => { b.hidden = true; }, 1300); }
  const near = (q, r) => S.cities.some(c => c.f === S.player && C.dist(c, { q, r }) <= 3) || S.units.some(u => u.f === S.player && C.dist(u, { q, r }) <= 3);
  function watch(e) {
    if (!playing) return true;
    if (e.f === S.player || e.foe === S.player || e.old === S.player || e.t === 'capture') return true;
    if (e.t === 'move' || e.t === 'push') return near(...e.path[e.path.length - 1]);
    if (e.t === 'spawn') return near(e.u.q, e.u.r);
    return near(e.q, e.r);
  }
  const playOpt = { duel: e => (skip ? null : Duel.watch(S, e, () => spd * (playing ? 1.2 : 1), () => skip)), skip: () => skip, speed: () => (playing ? spd * FAST : 1.25), watch, cutin, captured: async e => { banner(`${S.cities[e.city].name}陷落<small>${D.FACTIONS[e.f].name}奪城</small>`); await sleep(skip ? 0 : 900 / spd); } };
  // 執行規則 → 收集事件 → 播放 → 與戰局對齊
  async function perform(fn, focusAfter) {
    if (busy) return; busy = true; skip = false; queue = []; C.onEvent = e => queue.push(e);
    let res; try { res = fn(); } finally { C.onEvent = null; }
    if (!res.ok) { busy = false; toast(res.msg); render(); return res; }
    save();
    if (queue.length) { render2(); await V.play(S, queue, playOpt); }
    busy = false; if (focusAfter) focusAfter(res);
    render(); if (S.over) overDialog(); return res;
  }
  // 由玩家逐回合出招的單挑；結束後才寫入戰局
  async function playerDuel(u, enemy) {
    busy = true; render2(); render();
    const d = C.duelNew(S, u, enemy);
    S.duel = [u.id, enemy.id]; save(); // 先記下，避免重新整理逃掉敗績
    await Duel.play(S, d);
    C.duelEnd(S, d); delete S.duel; save(); busy = false; return d;
  }
  async function attackWith(u, q, r, m) {
    const enemy = C.unitAt(S, q, r);
    if (enemy && enemy.f !== u.f && C.dist(u, enemy) === 1 && !(m === 'tactic' && u.spirit < D.UNIT_TYPES[u.type].tactic.cost) && C.duelTrigger(S, u, enemy)) {
      await playerDuel(u, enemy);
      if (m === 'tactic' && u.spirit < D.UNIT_TYPES[u.type].tactic.cost) m = 'attack';
    }
    return perform(() => C.attack(S, u, q, r, m, true));
  }
  async function dareTo(u, q, r) {
    const res = await perform(() => C.dare(S, u, q, r));
    if (!res || !res.ok) return;
    if (!res.accepted) return toast(res.msg);
    const d = await playerDuel(u, res.enemy); render(); toast(d.msg);
  }
  function render2() { $('actions').hidden = true; $('turn').hidden = true; V.highlight([]); $('hint').textContent = ''; clearTimeout(hintT); hintT = 0; }
  async function endTurn() {
    if (busy || !S || S.over === 'lose') return;
    S.over = null; sel = null; home = false; deploying = false; busy = true; playing = true; skip = false; queue = []; C.onEvent = e => queue.push(e);
    try { AI.endTurn(S); } finally { C.onEvent = null; }
    save(); $('panel').hidden = true; document.body.classList.remove('open'); V.inset = { right: 0, bottom: 0 }; render2(); $('log').innerHTML = '';
    $('play').hidden = false; $('play-t').textContent = '諸侯行動中'; $('btn-speed').textContent = `速度 ${spd}×`;
    await V.play(S, queue, playOpt);
    busy = false; playing = false; V.season(S.turn % 12); render();
    if (S.over) return overDialog();
    Sound.month(); banner(C.date(S));
    const c = S.cities.find(x => x.f === S.player), u = S.units.find(x => x.f === S.player); if (u || c) V.focus((u || c).q, (u || c).r);
  }

  /* ---------- 操作 ---------- */
  function simple(res) { if (res.ok) { C.log(S, res.msg, S.player); Sound.click(); save(); } toast(res.msg); render(); }
  function select(kind, id) { if (!sel || sel.kind !== kind || sel.id !== id) { buildAt = null; picked = []; who = null; $('panel').scrollTop = 0; } sel = { kind, id }; mode = 'attack'; home = false; deploying = false; }
  function nextIdle() { const u = S.units.find(x => x.f === S.player && !x.acted && !x.stun && !(sel && sel.kind === 'unit' && sel.id === x.id)); if (u) return ['unit', u.id, u]; const c = S.cities.find(x => x.f === S.player && C.idle(S, x).length && !(sel && sel.kind === 'city' && sel.id === x.id)); return c ? ['city', c.id, c] : null; }
  function autoCity(c) { const hook = C.onEvent; C.onEvent = null; AI.develop(S, c); C.onEvent = hook; C.log(S, `${c.name}政務已委任處理。`, S.player); }

  $('panel').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b || busy) return;
    const a = b.dataset.a, v = b.dataset.v, c = selCity();
    if (a === 'none') return;
    if (a === 'close') { sel = null; home = false; deploying = false; }
    else if (a === 'tab') { tab = v; deploying = false; picked = []; $('panel').scrollTop = 0; }
    else if (a === 'goto') { select('city', +v); V.focus(S.cities[+v].q, S.cities[+v].r); }
    else if (a === 'gounit') { select('unit', +v); V.focus(selUnit().q, selUnit().r); }
    else if (a === 'who') who = +v;
    else if (a === 'pick') { const i = +v; if (picked.includes(i)) picked = picked.filter(x => x !== i); else { if (tab === 'war' && picked.length >= 3) return toast('最多 3 名'); picked.push(i); if (tab === 'war') sortieTroops = Math.round(c.troops * 0.7); } }
    else if (a === 'plot') buildAt = buildAt === +v ? null : +v;
    else if (a === 'type') sortieType = v;
    else if (a === 'deploy') { deploying = !deploying; V.focus(c.q, c.r); }
    else if (['recruit', 'drill', 'patrol', 'search'].includes(a)) return simple(C[a](S, c, who));
    else if (a === 'build') return simple(C.build(S, c, who, buildAt, v));
    else if (a === 'demolish') { if (b.dataset.sure) return simple(C.demolish(S, c, buildAt)); b.dataset.sure = 1; b.innerHTML = '<b>確定拆除</b><small>再按一次</small>'; return; }
    else if (a === 'hire') return simple(C.hire(S, c, who, +v));
    else if (a === 'auto') { autoCity(c); save(); toast('已委任處理'); }
    else if (a === 'transfer') { const res = C.transfer(S, c, S.cities[dest], picked, c.troops * ratio, c.gold * ratio, c.food * ratio); if (res.ok) picked = []; return simple(res); }
    Sound.click(); render();
  });
  $('panel').addEventListener('input', e => { if (e.target.id === 'troops') { sortieTroops = +e.target.value; $('troops-v').textContent = fmt(sortieTroops); $('troops-l').textContent = fmt(selCity().troops - sortieTroops); } });
  $('panel').addEventListener('change', e => { if (e.target.id === 'dest') dest = +e.target.value; if (e.target.id === 'ratio') ratio = +e.target.value; });
  $('actions').addEventListener('click', e => { const b = e.target.closest('button'), u = selUnit(); if (!b || !u) return; if (b.dataset.m === 'rally') perform(() => C.scheme(S, u, 'rally')); else { mode = b.dataset.m; Sound.click(); render(); } });

  function clickHex(q, r) {
    if (busy) return;
    const u = selUnit(), city = C.cityAt(S, q, r), unit = C.unitAt(S, q, r);
    if (deploying) {
      const c = selCity(); deploying = false;
      if (c && C.deployHexes(S, c).some(([x, y]) => x === q && y === r)) return perform(() => C.sortie(S, c, picked, sortieType, sortieTroops, [q, r]), res => { picked = []; select('unit', res.unit.id); });
      return render();
    }
    if (u && u.f === S.player && !S.over && !u.stun) {
      const foe = unit ? unit.f !== u.f : city && city.f !== u.f;
      if (foe && !u.acted && mode === 'dare') { mode = 'attack'; if (unit && C.dist(u, unit) === 1) return dareTo(u, q, r); }
      else if (foe && !u.acted) {
        const scheme = mode === 'fire' || mode === 'confuse', range = scheme ? 2 : D.UNIT_TYPES[u.type].range;
        if (C.dist(u, { q, r }) <= range && (unit || !scheme)) { const m = mode; mode = 'attack'; return scheme ? perform(() => C.scheme(S, u, m, q, r)) : attackWith(u, q, r, m); }
      }
      if (!u.moved && !unit && C.reach(S, u).has(q + ',' + r)) return perform(() => C.move(S, u, q, r));
    }
    if (unit) select('unit', unit.id); else if (city) { select('city', city.id); } else { sel = null; home = false; }
    if (unit || city) { V.focus(q, r); Sound.click(); }
    render();
  }

  const cv = $('map'), pts = new Map(); let dragged = false, pinch = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); if (!pts.size) dragged = false; pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button }); pinch = null; if (pts.size > 1) dragged = true; });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && !busy && Object.keys(forecast).length > 1 && !hintT) { const h = V.pick(e.clientX, e.clientY); $('hint').textContent = (h && forecast[h.join()]) || baseHint; } return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), g = Math.atan2(b.y - a.y, b.x - a.x); if (pinch) { V.zoom(pinch.d / d); const t = g - pinch.g; if (Math.abs(t) < 0.5) V.rotate(t); } pinch = { d, g }; return; }
    if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) dragged = true;
    if (dragged) { if (p.b === 2) V.rotate(-dx * 0.005); else V.pan(dx, dy); }
  });
  cv.addEventListener('pointerup', e => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); pinch = null; if (p && !dragged && S && p.b === 0) { const h = V.pick(e.clientX, e.clientY); if (h) clickHex(...h); } });
  cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); V.zoom(e.deltaY < 0 ? 0.89 : 1.12); }, { passive: false });
  addEventListener('keydown', e => {
    if (!$('duel').hidden) return;
    if (e.key === 'Escape') { if (!$('modal').hidden) { if (S && started) { $('modal').hidden = true; if (S.over === 'win' && !busy) resume(); } } else if (!busy && S) { sel = null; home = false; deploying = false; render(); } }
    if (!$('modal').hidden || busy || e.target.closest('select,input')) return;
    const k = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (k) { e.preventDefault(); V.pan(...k); }
  });
  $('btn-end').onclick = endTurn;
  $('btn-next').onclick = () => { const n = nextIdle(); if (n) { select(n[0], n[1]); V.focus(n[2].q, n[2].r); render(); } };
  $('btn-auto').onclick = () => { S.cities.filter(c => c.f === S.player).forEach(autoCity); save(); toast('各城政務已委任，武將本月行動完畢'); render(); };
  $('btn-skip').onclick = () => { skip = true; V.hurry(); };
  $('btn-speed').onclick = () => { spd = spd === 1 ? 2 : spd === 2 ? 4 : 1; $('btn-speed').textContent = `速度 ${spd}×`; };
  $('btn-home').onclick = () => { if (busy) return; home = !home; render(); };
  const sndLabel = () => { $('btn-sound').textContent = Sound.muted ? '音效 關' : '音效 開'; };
  $('btn-sound').onclick = () => { Sound.toggle(); sndLabel(); }; sndLabel();
  $('btn-help').onclick = helpDialog; $('btn-new').onclick = () => { if (!busy) newDialog(); };
  $('btn-officers').onclick = () => { if (!busy) officersDialog(); };
  addEventListener('resize', () => S && !busy && render());

  /* ---------- 對話框 ---------- */
  function modal(html, onClick) { $('dialog').innerHTML = html; $('modal').hidden = false; $('dialog').scrollTop = 0; $('dialog').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; $('modal').hidden = true; if (onClick) onClick(b.dataset); }; }
  let started = false;
  function newDialog() {
    const lead = f => C.newGame(f, 1).officers.find(o => o.name === D.FACTIONS[f].ruler);
    modal(`<h1>蒼嵐戰紀</h1><p>三國群雄逐鹿寶島。選擇你的旗幟，取得 ${D.WIN_CITIES} 座城池，成就霸業。</p><div class="pick">${Object.entries(D.FACTIONS).filter(([k]) => k !== 'n').map(([k, F]) => `<button data-f="${k}" style="--c:${F.color}">${portrait(lead(k))}<div><b>${F.name}　${F.ruler}</b>${F.motto}<em>${F.perk}</em></div></button>`).join('')}</div>${started ? '<button>返回目前戰局</button>' : ''}`,
      d => { if (d.f) { started = true; start(C.newGame(d.f, (Date.now() % 2147483647) || 1)); save(); toast('點選我方城池下達指令'); } });
  }
  function helpDialog() {
    modal(`<h2>怎麼玩</h2><h3>一個月的流程</h3><p>每名武將每月行動一次：徵兵、建設、登用或領軍出陣。不想管內政時按「全部委任」。都安排好後按「結束本月」，諸侯依序行動。</p><h3>打仗</h3><p>在城池的「出征」編組部隊，點藍色格行軍，點紅色目標攻擊。下方指令列可切換戰法與計略，消耗氣力。槍剋騎、騎剋弓、弓剋槍；森林與丘陵利於防守，渡河時最脆弱。守軍歸零，或城防歸零且守軍不足 1,000 時城池陷落。</p><h3>單挑</h3><p>與敵軍相鄰時可「單挑」叫陣，近戰也有機會直接觸發。猛攻克蓄勢、架擋克猛攻、蓄勢克架擋；鬥志滿 2 可放絕招。每回合會提示敵將的架勢，我方智力越高，提示越可靠。敗者全隊氣力歸零、折損一成兵力，被打倒的武將還會負傷 3 個月。</p><h3>操作</h3><p>拖曳移動視角，點左上小地圖可快速跳轉，滾輪或雙指縮放，右鍵拖曳或雙指旋轉。進度會自動存在這個瀏覽器。</p><button class="primary">了解</button>`);
  }
  function officersDialog() {
    const list = S.officers.filter(o => o.f === S.player).sort((a, b) => b.lead + b.war + b.int + b.pol - a.lead - a.war - a.int - a.pol);
    modal(`<h2>麾下武將（${list.length}）</h2><div class="people" style="grid-template-columns:repeat(auto-fill,minmax(108px,1fr))">${list.map(o => person(o, 'none', false, true, o.unit !== null ? '出陣中' : S.cities[o.city].name)).join('')}</div><h3>特技</h3><p class="note">${[...new Set(list.map(o => o.skill))].map(k => `${k}：${D.SKILLS[k]}`).join('　')}</p><div class="row"><button data-edit="1">能力編輯器</button><button class="primary">關閉</button></div>`, d => { if (d.edit) editOfficers(list); });
  }
  // 自由調整麾下武將的能力與特技，隨戰局存檔
  async function editOfficers(list) {
    const num = (o, k, t) => ({ t, min: 1, max: 150, step: 5, get: () => o[k], set: v => { o[k] = v; } });
    await Editor.open({ title: '能力編輯器', note: '改完立即生效並存檔。', save, who: list.map(o => ({ n: o.name, rows: [num(o, 'lead', '統率'), num(o, 'war', '武力'), num(o, 'int', '智力'), num(o, 'pol', '政治'), { t: '特技', opts: Object.entries(D.SKILLS).map(([k, d]) => [k, `${k}：${d}`]), get: () => o.skill, set: v => { o.skill = v; } }], reset: () => { [, o.lead, o.war, o.int, o.pol, o.skill] = D.OFFICERS[o.id]; } })) });
    render(); officersDialog();
  }
  // 勝利後繼續征戰：清除結束狀態，部隊才能再下令
  function resume() { S.over = null; save(); render(); }
  function overDialog() {
    const win = S.over === 'win';
    if (win) Sound.capture();
    modal(`<h1>${win ? '霸業已成' : '旗幟傾頹'}</h1><p>${win ? `${C.date(S)}，${D.FACTIONS[S.player].ruler}坐擁 ${S.cities.filter(c => c.f === S.player).length} 城，天下歸心。` : `${D.FACTIONS[S.player].name}失去最後的城池。`}</p><div class="row"><button class="primary" data-n="1">再戰一局</button><button>${win ? '繼續征戰' : '留在地圖'}</button></div>`, d => { if (win) resume(); if (d.n) newDialog(); });
  }

  function start(state) {
    S = C.upgrade(state); const left = C.duelAbandon(S); if (left) save();
    sel = null; home = false; deploying = false; V.clear(); V.season(S.turn % 12); render();
    const c = S.cities.find(x => x.f === S.player) || S.cities[0]; V.jump(c.q, c.r, phone() ? 17 : 19);
    if (left) toast(left);
    if (S.over) overDialog(); // 在結局畫面關閉網頁後重開
  }
  function boot(data) {
    setTimeout(() => {
      try { V.init(cv, $('labels'), C.buildMap(), drawMini); } catch (e) { window.showGLError($('loading'), e.gl ? '這台裝置的瀏覽器沒有開放 3D 繪圖（WebGL）' : '3D 地圖載入失敗', window.GL_HELP, e.message); console.error(e); return; }
      $('loading').remove();
      const saved = (data && data.state) || load();
      // 存檔損壞時改開新局，避免停在空白畫面
      try { if (saved) { start(saved); started = true; } } catch (e) { console.warn('存檔無法讀取', e); }
      if (!started) { start(C.newGame('chi', 1)); newDialog(); }
    }, 30);
  }
  window.claude?.hot?.snapshot(() => (started ? { state: S } : {}));
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
})();
