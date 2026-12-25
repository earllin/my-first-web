/* 介面與繪圖 */
(function () {
  const D = window.GameData, C = window.Core, AI = window.AI;
  const KEY = 'canglan-save-v1';
  const $ = id => document.getElementById(id);
  const cv = $('map'), ctx = cv.getContext('2d');
  let S = null;
  let sel = null;       // {kind:'city'|'unit', id}
  let mode = null;      // 'attack'|'tactic'|'fire'|'confuse'|'deploy'
  let tab = 'dev';
  let picked = [];      // 出征／調動選中的武將
  let buildAt = null, who = null, sortieType = 'spear', sortieTroops = 4000, dest = null;
  const view = { x: 0, y: 0, z: 1, fitted: false };
  let floats = [];

  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('en-US');

  /* ---------- 存檔 ---------- */
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 無儲存空間時略過 */ } }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } }

  /* ---------- 地圖 ---------- */
  const R = 30, HW = Math.sqrt(3) * R;
  const center = (q, r) => ({ x: HW * (q + 0.5 * (r & 1)) + HW / 2, y: R * 1.5 * r + R });
  const WORLD = { w: HW * (D.W + 0.5), h: R * 1.5 * (D.H - 1) + R * 2 };
  function hexPath(x, y, rad) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 90); ctx[i ? 'lineTo' : 'moveTo'](x + rad * Math.cos(a), y + rad * Math.sin(a)); }
    ctx.closePath();
  }
  function decorate(t, x, y, q, r) {
    const j = ((q * 7 + r * 13) % 5) - 2;
    if (t === 'f') for (const [dx, dy] of [[-10, 4], [8, -6], [6, 11]]) { ctx.fillStyle = '#2f5232'; ctx.beginPath(); ctx.moveTo(x + dx + j, y + dy - 11); ctx.lineTo(x + dx - 7 + j, y + dy + 4); ctx.lineTo(x + dx + 7 + j, y + dy + 4); ctx.fill(); }
    if (t === 'm') { ctx.fillStyle = '#4b4640'; ctx.beginPath(); ctx.moveTo(x - 20, y + 13); ctx.lineTo(x - 4 + j, y - 17); ctx.lineTo(x + 6, y - 2); ctx.lineTo(x + 11, y - 9); ctx.lineTo(x + 21, y + 13); ctx.fill(); ctx.fillStyle = '#e8e4da'; ctx.beginPath(); ctx.moveTo(x - 9 + j, y - 8); ctx.lineTo(x - 4 + j, y - 17); ctx.lineTo(x + 1 + j, y - 9); ctx.fill(); }
    if (t === 'h') { ctx.strokeStyle = '#7d6a40'; ctx.lineWidth = 2; for (const [dx, dy] of [[-7, 6], [9, -3]]) { ctx.beginPath(); ctx.arc(x + dx + j, y + dy, 9, Math.PI, 0); ctx.stroke(); } }
    if (t === 'w' || t === 'r') { ctx.strokeStyle = 'rgba(230,245,255,.45)'; ctx.lineWidth = 1.5; for (const dy of [-7, 7]) { ctx.beginPath(); ctx.moveTo(x - 13 + j, y + dy); ctx.quadraticCurveTo(x - 6 + j, y + dy - 5, x + j, y + dy); ctx.quadraticCurveTo(x + 6 + j, y + dy + 5, x + 13 + j, y + dy); ctx.stroke(); } }
  }
  function highlights() {
    const out = new Map(), u = selUnit();
    if (mode === 'deploy') { C.deployHexes(S, S.cities[sel.id]).forEach(([q, r]) => out.set(q + ',' + r, 'move')); return out; }
    if (!u || u.f !== S.player || u.stun) return out;
    if (mode) {
      const range = mode === 'fire' || mode === 'confuse' ? 2 : D.UNIT_TYPES[u.type].range;
      const t = C.targets(S, u, range);
      for (let r = 0; r < D.H; r++) for (let q = 0; q < D.W; q++) if (C.dist(u, { q, r }) <= range && C.dist(u, { q, r }) > 0) out.set(q + ',' + r, 'range');
      t.units.forEach(e => out.set(e.q + ',' + e.r, 'target'));
      if (mode === 'attack' || mode === 'tactic') t.cities.forEach(c => out.set(c.q + ',' + c.r, 'target'));
    } else if (!u.moved) for (const n of C.reach(S, u).values()) if (n.cost > 0 && !C.unitAt(S, n.q, n.r)) out.set(n.q + ',' + n.r, 'move');
    return out;
  }
  function draw() {
    if (!S) return;
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    if (!view.fitted && w && h) { view.z = Math.max(0.55, Math.min(w / WORLD.w, h / WORLD.h)); view.x = (w - WORLD.w * view.z) / 2; view.y = (h - WORLD.h * view.z) / 2; view.fitted = true; const c = S.cities.find(c => c.f === S.player); if (c && WORLD.w * view.z > w) focus(c); }
    clampView(w, h);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0f1a20'; ctx.fillRect(0, 0, w, h);
    ctx.translate(view.x, view.y); ctx.scale(view.z, view.z);
    const hl = highlights();
    for (let r = 0; r < D.H; r++) for (let q = 0; q < D.W; q++) {
      const t = S.map[r][q], { x, y } = center(q, r);
      hexPath(x, y, R + 0.5); ctx.fillStyle = D.TERRAIN[t].color; ctx.fill();
      decorate(t, x, y, q, r);
      hexPath(x, y, R); ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.stroke();
      const k = hl.get(q + ',' + r);
      if (k) { hexPath(x, y, R - 3); ctx.fillStyle = k === 'move' ? 'rgba(90,170,255,.38)' : k === 'target' ? 'rgba(255,70,50,.55)' : 'rgba(255,220,120,.2)'; ctx.fill(); ctx.strokeStyle = k === 'target' ? '#ff5a45' : 'rgba(255,255,255,.55)'; ctx.stroke(); }
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    S.fires.forEach(f => { const { x, y } = center(f.q, f.r); for (const [dx, col] of [[-9, '#ff9a2e'], [8, '#ffcf3f'], [0, '#e8452a']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + dx, y - 6); ctx.quadraticCurveTo(x + dx + 11, y + 14, x + dx, y + 17); ctx.quadraticCurveTo(x + dx - 11, y + 14, x + dx, y - 6); ctx.fill(); } });
    S.cities.forEach(c => {
      const { x, y } = center(c.q, c.r), col = D.FACTIONS[c.f].color;
      ctx.fillStyle = '#d9cfb8'; ctx.fillRect(x - 19, y - 4, 38, 19);
      for (let i = 0; i < 5; i++) ctx.fillRect(x - 19 + i * 8.5, y - 10, 5, 7);
      ctx.fillStyle = '#4a3b2a'; ctx.fillRect(x - 5, y + 4, 10, 11);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 16, y - 10); ctx.lineTo(x, y - 24); ctx.lineTo(x + 16, y - 10); ctx.fill();
      if (sel && sel.kind === 'city' && sel.id === c.id) { hexPath(x, y, R - 1); ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.font = 'bold 12px sans-serif'; const label = `${c.name} ${(c.troops / 1000).toFixed(1)}千`, tw = ctx.measureText(label).width + 8;
      ctx.fillStyle = col; ctx.fillRect(x - tw / 2, y + 17, tw, 15); ctx.fillStyle = '#fff'; ctx.fillText(label, x, y + 25);
    });
    S.units.forEach(u => {
      const { x, y } = center(u.q, u.r), col = D.FACTIONS[u.f].color;
      ctx.globalAlpha = u.f === S.player && u.moved && u.acted ? 0.6 : 1;
      ctx.beginPath(); ctx.arc(x, y - 3, 19, 0, 7); ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = sel && sel.kind === 'unit' && sel.id === u.id ? '#ffe28a' : '#1d1a14'; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 17px serif'; ctx.fillText(D.UNIT_TYPES[u.type].icon, x, y - 3);
      ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(x - 22, y + 14, 44, 14);
      ctx.fillStyle = u.stun ? '#ffb347' : '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.fillText((u.stun ? '亂 ' : '') + fmt(u.troops), x, y + 21);
      ctx.globalAlpha = 1;
    });
    const now = performance.now();
    floats = floats.filter(f => now - f.t0 < 1500);
    floats.forEach(f => {
      const age = Math.max(0, now - f.t0) / 1500, { x, y } = center(f.q, f.r);
      ctx.globalAlpha = 1 - age * age; ctx.font = 'bold 18px sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = '#1b0d08'; ctx.fillStyle = f.duel ? '#ffe28a' : '#ff8a75';
      const text = f.duel || '-' + fmt(f.n);
      ctx.strokeText(text, x, y - 20 - age * 30); ctx.fillText(text, x, y - 20 - age * 30); ctx.globalAlpha = 1;
    });
    if (floats.length) requestAnimationFrame(draw);
  }
  function addFloats(events) {
    if (!events || !events.length) return;
    const t0 = performance.now();
    events.slice(-12).forEach((e, i) => floats.push({ ...e, t0: t0 + i * 90 }));
    requestAnimationFrame(draw);
  }
  function focus(p) { const c = center(p.q, p.r); view.x = cv.clientWidth / 2 - c.x * view.z; view.y = cv.clientHeight / 2 - c.y * view.z; }
  // 地圖比畫面小就置中，否則不讓邊緣露出空白
  function clampView(w, h) {
    const fit = (v, size, world) => world <= size ? (size - world) / 2 : Math.max(size - world, Math.min(0, v));
    view.x = fit(view.x, w, WORLD.w * view.z); view.y = fit(view.y, h, WORLD.h * view.z);
  }
  function zoom(k, px, py) {
    const z = Math.max(0.4, Math.min(2.2, view.z * k)), f = z / view.z;
    view.x = px - (px - view.x) * f; view.y = py - (py - view.y) * f; view.z = z; draw();
  }

  /* ---------- 面板 ---------- */
  const selUnit = () => sel && sel.kind === 'unit' ? S.units.find(u => u.id === sel.id) : null;
  function face(o) { return `<span class="face" style="background:${D.FACTIONS[o.f || 'n'].color}">${esc(o.name[0])}</span>`; }
  const statLine = o => `統${o.lead} 武${o.war} 智${o.int} 政${o.pol}　${o.skill}`;
  function officerBtn(o, act, on, extra, disabled) {
    return `<button class="officer${on ? ' on' : ''}" data-a="${act}" data-v="${o.id}"${disabled ? ' disabled' : ''}>${face(o)}<span><b>${esc(o.name)}</b>${extra || ''}<span class="meta">${statLine(o)}</span></span></button>`;
  }
  const stats = list => `<div class="stats">${list.map(([k, v]) => `<div><small>${k}</small>${v}</div>`).join('')}</div>`;

  function cityPanel(c) {
    const mine = c.f === S.player, inc = C.income(S, c);
    let h = `<h2>${esc(c.name)} <small style="color:${D.FACTIONS[c.f].color}">${D.FACTIONS[c.f].name}</small></h2>`;
    h += stats([['兵力', fmt(c.troops)], ['城防', `${fmt(c.wall)}/${fmt(c.wallMax)}`], ['訓練', c.train], ['金', mine ? `${fmt(c.gold)} <small>+${inc.gold}/月</small>` : '？'], ['糧', mine ? `${fmt(c.food)} <small>+${fmt(inc.food - inc.upkeep)}/月</small>` : '？'], ['治安', c.order]]);
    if (!mine) {
      const os = C.officersIn(S, c.id, c.f);
      return h + `<h3>守將</h3>` + (os.map(o => officerBtn(o, 'none', false, '', true)).join('') || '<div class="note">無人鎮守</div>');
    }
    h += `<div class="tabs">${[['dev', '內政'], ['war', '出征'], ['people', '人事'], ['move', '調動']].map(([k, n]) => `<button data-a="tab" data-v="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const idle = C.idle(S, c), all = C.officersIn(S, c.id, c.f);
    const chooser = multi => all.map(o => officerBtn(o, multi ? 'pick' : 'who', multi ? picked.includes(o.id) : who === o.id, o.done ? ' <small>（已行動）</small>' : '', o.done)).join('') || '<div class="note">城中沒有武將，可從他城調動。</div>';
    if (who === null || !idle.some(o => o.id === who)) who = idle.length ? idle[0].id : null;
    picked = picked.filter(i => idle.some(o => o.id === i));

    if (tab === 'dev') {
      h += `<h3>執行武將</h3>${chooser(false)}<div class="row">${[['recruit', '徵兵 300金'], ['drill', '訓練'], ['patrol', '巡察修繕'], ['search', '搜索']].map(([a, n]) => `<button data-a="${a}" ${who === null ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
      h += `<h3>城下町（同類相鄰產出 +20%）</h3><div class="plots">${c.plots.map((p, i) => {
        if (!p) return `<button class="empty ${buildAt === i ? 'on' : ''}" data-a="plot" data-v="${i}">空地</button>`;
        const [t, lv] = p.split(':'); return `<button class="${buildAt === i ? 'on' : ''}" data-a="plot" data-v="${i}">${D.BUILDINGS[t].name}<br><small>Lv.${lv}</small></button>`;
      }).join('')}</div>`;
      if (buildAt !== null) {
        const p = c.plots[buildAt], o = who === null ? null : S.officers[who];
        const types = p ? [p.split(':')[0]] : Object.keys(D.BUILDINGS);
        h += `<div class="row">${types.map(t => {
          const lv = p ? +p.split(':')[1] : 0;
          if (lv >= 3) return `<span class="note">${D.BUILDINGS[t].name}已達最高級</span>`;
          const cost = C.buildCost(S, c, buildAt, t, o);
          return `<button data-a="build" data-v="${t}" ${!o || c.gold < cost ? 'disabled' : ''} title="${D.BUILDINGS[t].desc}">${p ? '擴建' : D.BUILDINGS[t].name} ${cost}金</button>`;
        }).join('')}${p ? '<button data-a="demolish">拆除</button>' : ''}</div><div class="note">${types.map(t => `${D.BUILDINGS[t].name}：${D.BUILDINGS[t].desc}`).join('<br>')}</div>`;
      }
    }
    if (tab === 'war') {
      h += `<h3>選擇出陣武將（最多 3 名，首位為主將）</h3>${chooser(true)}`;
      const cap = picked.length ? C.capacity(S, picked) : 0, max = Math.min(cap, c.troops);
      h += `<h3>兵種</h3><div class="row">${Object.entries(D.UNIT_TYPES).map(([k, t]) => `<button data-a="type" data-v="${k}" class="${sortieType === k ? 'on' : ''}">${t.name}</button>`).join('')}</div>`;
      const T = D.UNIT_TYPES[sortieType];
      h += `<div class="note">移動 ${T.mp}・射程 ${T.range}・戰法「${T.tactic.name}」${T.tactic.desc}${sortieType === 'siege' ? '・造價 500 金' : ''}。槍剋騎、騎剋弓、弓剋槍。</div>`;
      if (max >= 1000) {
        sortieTroops = Math.max(1000, Math.min(sortieTroops, max));
        h += `<div class="row"><input type="range" id="troops" min="1000" max="${max}" step="1" value="${sortieTroops}" aria-label="出陣兵力"><b id="troops-v">${fmt(sortieTroops)}</b></div>`;
        h += `<div class="row"><button class="primary" data-a="deploy">${mode === 'deploy' ? '請點選城外藍色格' : '出陣'}</button>${mode === 'deploy' ? '<button data-a="cancel">取消</button>' : ''}</div><div class="note">攜帶兵糧約 ${fmt(sortieTroops * 1.2)}（可撐 6 個月）。</div>`;
      } else h += `<div class="note">${picked.length ? '城內兵力不足 1,000。' : '請先選擇武將。'}</div>`;
    }
    if (tab === 'people') {
      h += `<h3>執行武將</h3>${chooser(false)}`;
      const list = [...C.freeFound(S, c), ...C.captives(S, c)];
      h += `<h3>在野與俘虜</h3>` + (list.map(t => {
        const o = who === null ? null : S.officers[who];
        return `<div class="row"><span style="flex:1"><b>${esc(t.name)}</b> ${t.captive !== null ? '（俘虜）' : '（在野）'}<br><span class="note">${statLine(t)}</span></span><button data-a="hire" data-v="${t.id}" ${o ? '' : 'disabled'}>登用${o ? ` ${Math.round(C.hireChance(S, c, o, t) * 100)}%` : ''}</button></div>`;
      }).join('') || '<div class="note">目前沒有人選。用「內政」分頁的搜索尋找在野武將。</div>');
    }
    if (tab === 'move') {
      const others = S.cities.filter(x => x.f === S.player && x !== c);
      if (!others.length) return h + '<div class="note">只有一座城池，無處可調。</div>';
      if (!others.some(x => x.id === dest)) dest = others[0].id;
      h += `<h3>移駐武將（可多選）</h3>${chooser(true)}<div class="row">目的地 <select id="dest">${others.map(x => `<option value="${x.id}" ${x.id === dest ? 'selected' : ''}>${x.name}</option>`).join('')}</select></div>`;
      h += `<div class="row">攜帶比例 <select id="ratio"><option value="0">僅武將</option><option value="0.5" selected>兵、金、糧各一半</option><option value="1">全部</option></select></div><button data-a="transfer" ${picked.length ? '' : 'disabled'}>出發</button>`;
    }
    return h;
  }

  function unitPanel(u) {
    const T = D.UNIT_TYPES[u.type], mine = u.f === S.player;
    let h = `<h2>${esc(C.leader(S, u).name)}隊 <small style="color:${D.FACTIONS[u.f].color}">${D.FACTIONS[u.f].name}・${T.name}</small></h2>`;
    h += stats([['兵力', fmt(u.troops)], ['氣力', u.spirit], ['兵糧', fmt(u.food)], ['訓練', u.train], ['地形', D.TERRAIN[S.map[u.r][u.q]].name], ['狀態', u.stun ? '混亂' : u.moved && u.acted ? '完畢' : '待命']]);
    h += `<h3>將領</h3>` + u.officers.map(i => officerBtn(S.officers[i], 'none', false, '', true)).join('');
    if (!mine) return h;
    const off = u.acted || u.stun;
    const B = (a, n, cost, desc) => `<button data-a="mode" data-v="${a}" class="${mode === a ? 'on' : ''}" ${off || u.spirit < cost ? 'disabled' : ''} title="${desc}">${n}${cost ? ` <small>${cost}氣</small>` : ''}</button>`;
    h += `<h3>指令</h3><div class="row">${B('attack', '攻擊', 0, '一般攻擊')}${B('tactic', T.tactic.name, T.tactic.cost, T.tactic.desc)}${B('fire', '火計', 30, C.SCHEMES.fire.desc)}${B('confuse', '擾亂', 30, C.SCHEMES.confuse.desc)}<button data-a="rally" ${off || u.spirit < 15 ? 'disabled' : ''}>鼓舞 <small>15氣</small></button></div>`;
    if ((mode === 'fire' || mode === 'confuse') && !off) {
      const list = C.targets(S, u, 2).units;
      h += `<div class="note">${list.map(e => `${C.leader(S, e).name}隊：成功率 ${Math.round(C.schemeChance(S, u, e, mode) * 100)}%`).join('<br>') || '射程內沒有敵軍。'}</div>`;
    }
    h += `<div class="note">藍色格可移動；選擇指令後點紅色目標。移動到我方城池即入城。攻擊後本月不能再移動。</div>`;
    return h;
  }

  function overview() {
    let h = `<h2>天下形勢</h2><div class="scroll"><table><tr><th>勢力</th><th>城</th><th>總兵力</th><th>武將</th></tr>`;
    for (const [f, F] of Object.entries(D.FACTIONS)) {
      const cs = S.cities.filter(c => c.f === f), us = S.units.filter(u => u.f === f);
      h += `<tr><td style="color:${F.color}">${F.name}${f === S.player ? '（你）' : ''}</td><td>${cs.length}</td><td>${fmt(cs.reduce((n, c) => n + c.troops, 0) + us.reduce((n, u) => n + u.troops, 0))}</td><td>${S.officers.filter(o => o.f === f).length}</td></tr>`;
    }
    h += `</table></div><h3>我方城池</h3><div class="row">${S.cities.filter(c => c.f === S.player).map(c => `<button data-a="goto" data-v="${c.id}">${c.name}（閒置 ${C.idle(S, c).length}）</button>`).join('')}</div>`;
    const us = S.units.filter(u => u.f === S.player);
    if (us.length) h += `<h3>出陣部隊</h3><div class="row">${us.map(u => `<button data-a="gounit" data-v="${u.id}">${C.leader(S, u).name}隊 ${fmt(u.troops)}</button>`).join('')}</div>`;
    return h + `<p class="note">目標：佔領全部 12 座城池。點地圖上的城池或部隊下達指令。</p>`;
  }

  function render() {
    if (!S) return;
    if (sel && sel.kind === 'unit' && !selUnit()) { sel = null; mode = null; }
    const cs = S.cities.filter(c => c.f === S.player), F = D.FACTIONS[S.player];
    $('status').innerHTML = `<b style="color:${F.color}">${F.name}</b>　${C.date(S)}　城 <b>${cs.length}/12</b>　金 <b>${fmt(cs.reduce((n, c) => n + c.gold, 0))}</b>　糧 <b>${fmt(cs.reduce((n, c) => n + c.food, 0))}</b>`;
    const panel = $('panel'), top = panel.scrollTop;
    panel.innerHTML = !sel ? overview() : `<div class="row"><button data-a="back">← 天下形勢</button></div>` + (sel.kind === 'city' ? cityPanel(S.cities[sel.id]) : unitPanel(selUnit()));
    panel.scrollTop = top;
    $('log').innerHTML = S.log.slice(-40).reverse().map(l => `<div style="border-color:${l.f ? D.FACTIONS[l.f].color : 'transparent'}">${esc(l.msg)}</div>`).join('');
    $('hint').textContent = mode === 'deploy' ? '點選城外藍色格部署部隊' : mode ? '點選紅色目標（再按一次指令可取消）' : '';
    $('btn-end').disabled = !!S.over;
    draw();
  }

  /* ---------- 對話框 ---------- */
  function modal(html, onClick) {
    $('dialog').innerHTML = html; $('modal').hidden = false; $('dialog').scrollTop = 0;
    $('dialog').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (onClick && onClick(b.dataset) === false) return; $('modal').hidden = true; };
  }
  function toast(msg) { if (msg) { $('hint').textContent = msg; clearTimeout(toast.t); toast.t = setTimeout(() => { $('hint').textContent = ''; }, 2600); } }

  function newGameDialog() {
    const cur = S;
    modal(`<h2>選擇勢力</h2><p>蒼嵐大陸帝統斷絕，四方諸侯並起。佔領全部十二城者，可定天下。</p>` +
      Object.entries(D.FACTIONS).filter(([k]) => k !== 'n').map(([k, F]) => `<button class="officer" data-f="${k}"><span class="face" style="background:${F.color}">${F.name[0]}</span><span><b>${F.name}・${F.ruler}</b><span class="meta">${F.motto}　${F.perk}</span></span></button>`).join('') +
      (cur ? '<div class="row"><button data-close="1">返回目前戰局</button></div>' : ''),
      d => { if (d.f) { start(C.newGame(d.f, (Date.now() % 2147483647) || 1)); save(); } });
  }
  function helpDialog() {
    modal(`<h2>遊戲說明</h2>
      <h3>每月流程</h3><p>每名武將每月可行動一次（內政、登用、出陣或調動）。下達完指令後按「結束本月」。</p>
      <h3>內政</h3><p>城下町有九格用地。農田產糧、市集產金、兵舍增加徵兵量、冶坊強化出陣部隊、書院提升搜索。同類設施上下左右相鄰可加成。治安過低會影響收入與徵兵。</p>
      <h3>軍事</h3><p>槍兵剋騎兵、騎兵剋弓兵、弓兵剋槍兵。森林與丘陵利於防守，淺灘易受傷。敵軍鄰格會使部隊停止前進。守軍歸零，或城防歸零且守軍不足 1,000 時城池陷落。</p>
      <h3>戰法與計略</h3><p>消耗氣力，每月回復。火計在森林更易成功，淺灘無法施放；智力越高成功率越高。武力 75 以上的將領交鋒時可能發生一騎討。</p>
      <p class="note">進度會自動存在這個瀏覽器。</p><button>了解</button>`);
  }
  function officersDialog() {
    const list = S.officers.filter(o => o.f === S.player);
    modal(`<h2>我方武將（${list.length}）</h2><div class="scroll"><table><tr><th>姓名</th><th>統</th><th>武</th><th>智</th><th>政</th><th>特技</th><th>所在</th></tr>${list.map(o => `<tr><td>${o.name}</td><td>${o.lead}</td><td>${o.war}</td><td>${o.int}</td><td>${o.pol}</td><td title="${D.SKILLS[o.skill]}">${o.skill}</td><td>${o.unit !== null ? '出陣中' : S.cities[o.city].name}</td></tr>`).join('')}</table></div><p class="note">${[...new Set(list.map(o => o.skill))].map(k => `${k}：${D.SKILLS[k]}`).join('<br>')}</p><button>關閉</button>`);
  }
  function overDialog() {
    const win = S.over === 'win';
    modal(`<h2>${win ? '天下一統' : '霸業成空'}</h2><p>${win ? `${C.date(S)}，${D.FACTIONS[S.player].ruler}平定蒼嵐十二城。` : `${D.FACTIONS[S.player].name}勢力覆滅。`}</p><div class="row"><button data-n="1">再戰一局</button><button>留在地圖</button></div>`,
      d => { if (d.n) { setTimeout(newGameDialog, 0); } });
  }

  /* ---------- 操作 ---------- */
  function apply(res) {
    if (!res.ok) return toast(res.msg);
    if (res.msg && !res.events) C.log(S, res.msg, S.player);
    addFloats(res.events);
    save(); render(); toast(res.msg);
    if (S.over) overDialog();
  }
  $('panel').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v, c = sel && sel.kind === 'city' ? S.cities[sel.id] : null, u = selUnit();
    if (S.over && !['back', 'goto', 'gounit', 'tab'].includes(a)) return;
    if (a === 'back') { sel = null; mode = null; }
    else if (a === 'tab') { tab = v; mode = null; picked = []; }
    else if (a === 'goto') { select('city', +v); focus(S.cities[+v]); }
    else if (a === 'gounit') { select('unit', +v); focus(selUnit()); }
    else if (a === 'who') who = +v;
    else if (a === 'pick') { const i = +v; if (picked.includes(i)) picked = picked.filter(x => x !== i); else { if (tab === 'war' && picked.length >= 3) return toast('最多 3 名'); picked.push(i); if (tab === 'war' && picked.length === 1) sortieTroops = Math.round(c.troops * 0.7); } }
    else if (a === 'plot') buildAt = buildAt === +v ? null : +v;
    else if (a === 'type') sortieType = v;
    else if (a === 'deploy') mode = 'deploy';
    else if (a === 'cancel') mode = null;
    else if (a === 'mode') mode = mode === v ? null : v;
    else if (['recruit', 'drill', 'patrol', 'search'].includes(a)) return apply(C[a](S, c, who));
    else if (a === 'build') return apply(C.build(S, c, who, buildAt, v));
    else if (a === 'demolish') { if (b.dataset.sure) return apply(C.demolish(S, c, buildAt)); b.dataset.sure = 1; b.textContent = '再按一次確認拆除'; return; }
    else if (a === 'hire') return apply(C.hire(S, c, who, +v));
    else if (a === 'rally') return apply(C.scheme(S, u, 'rally'));
    else if (a === 'transfer') { const k = +$('ratio').value; const res = C.transfer(S, c, S.cities[dest], picked, c.troops * k, c.gold * k, c.food * k); if (res.ok) picked = []; return apply(res); }
    render();
  });
  $('panel').addEventListener('input', e => { if (e.target.id === 'troops') { sortieTroops = +e.target.value; $('troops-v').textContent = fmt(sortieTroops); } });
  $('panel').addEventListener('change', e => { if (e.target.id === 'dest') dest = +e.target.value; });

  function select(kind, id) {
    if (!sel || sel.kind !== kind || sel.id !== id) { buildAt = null; picked = []; who = null; $('panel').scrollTop = 0; }
    sel = { kind, id }; mode = null;
  }
  function clickHex(q, r) {
    const u = selUnit(), city = C.cityAt(S, q, r), unit = C.unitAt(S, q, r);
    if (mode === 'deploy') {
      if (C.deployHexes(S, S.cities[sel.id]).some(([x, y]) => x === q && y === r)) {
        const res = C.sortie(S, S.cities[sel.id], picked, sortieType, sortieTroops, [q, r]);
        if (res.ok) { picked = []; mode = null; sel = { kind: 'unit', id: res.unit.id }; }
        return apply(res);
      }
      mode = null;
    } else if (u && u.f === S.player && !S.over) {
      if (mode && ((unit && unit.f !== u.f) || (city && city.f !== u.f))) {
        const res = mode === 'fire' || mode === 'confuse' ? C.scheme(S, u, mode, q, r) : C.attack(S, u, q, r, mode);
        if (res.ok) mode = null;
        return apply(res);
      }
      if (!mode && !u.moved && !u.stun && !unit && C.reach(S, u).has(q + ',' + r)) return apply(C.move(S, u, q, r));
    }
    if (unit) select('unit', unit.id); else if (city) select('city', city.id); else { sel = null; mode = null; }
    render();
  }
  function pickHex(px, py) {
    const x = (px - view.x) / view.z, y = (py - view.y) / view.z;
    let best = null, bd = R * R;
    for (let r = 0; r < D.H; r++) for (let q = 0; q < D.W; q++) { const c = center(q, r), d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; best = [q, r]; } }
    if (best) clickHex(...best);
  }

  const pointers = new Map(); let dragged = false, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); if (!pointers.size) dragged = false; pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY, sx: e.offsetX, sy: e.offsetY }); if (pointers.size > 1) { dragged = true; pinch = 0; } });
  cv.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId); if (!p) return;
    const dx = e.offsetX - p.x, dy = e.offsetY - p.y; p.x = e.offsetX; p.y = e.offsetY;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch = d; return; }
    if (Math.hypot(e.offsetX - p.sx, e.offsetY - p.sy) > 8) dragged = true;
    if (dragged) { view.x += dx; view.y += dy; draw(); }
  });
  cv.addEventListener('pointerup', e => { const had = pointers.delete(e.pointerId); pinch = 0; if (had && !dragged && S) pickHex(e.offsetX, e.offsetY); });
  cv.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); pinch = 0; });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 0.89, e.offsetX, e.offsetY); }, { passive: false });
  document.querySelectorAll('#zoom button').forEach(b => b.onclick = () => zoom(+b.dataset.z, cv.clientWidth / 2, cv.clientHeight / 2));
  $('btn-end').onclick = () => {
    if (!S || S.over) return;
    mode = null; const events = AI.endTurn(S); save(); render(); addFloats(events);
    if (S.over) overDialog();
  };
  $('btn-new').onclick = newGameDialog;
  $('btn-help').onclick = helpDialog;
  $('btn-officers').onclick = () => S && officersDialog();
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && S) { if (!$('modal').hidden) $('modal').hidden = true; else { mode = null; render(); } } });
  new ResizeObserver(() => draw()).observe($('mapwrap'));

  function start(state) { S = state; sel = null; mode = null; floats = []; view.fitted = false; render(); }
  function boot(data) {
    const saved = (data && data.state) || load();
    if (saved) start(saved);
    else { start(C.newGame('chi', 1)); newGameDialog(); }
  }
  window.claude?.hot?.snapshot(() => ({ state: S }));
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
})();
