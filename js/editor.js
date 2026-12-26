/* 能力編輯器：不用練功，直接調整數值。
   Editor.open({ title, note, who: [{ n, rows, reset }], pick, save }) 關閉時 resolve。
   row：{ t, get, set, min, max, step } 或 { t, get, set, opts: [[值, 文字]] } */
window.Editor = (function () {
  const CSS = `#edt{position:fixed;inset:0;z-index:99;display:grid;place-items:center;padding:12px;background:rgba(255,201,58,.72);color:#241a16;font:16px/1.45 Huninn,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;touch-action:auto}
#edt *{box-sizing:border-box}#edt .e-card{width:min(560px,100%);max-height:100%;display:flex;flex-direction:column;background:#fff7dc;border:4px solid #241a16;border-radius:22px;overflow:hidden}
#edt h2{margin:0;padding:12px 18px 0;font:inherit;font-size:24px;color:inherit;border:0;background:none}#edt p{margin:0;padding:2px 18px 0;font-size:14px;color:#6b5646}
#edt .e-who{display:flex;gap:7px;overflow-x:auto;padding:10px 18px;flex:none}#edt .e-rows{overflow-y:auto;padding:2px 18px 10px;flex:1 1 auto;min-height:90px}
#edt button,#edt input[type=number],#edt select{font:inherit;color:#241a16;background:#fff;border:3px solid #241a16;border-radius:12px;min-height:44px;margin:0;box-shadow:none}
#edt button{padding:0 14px;cursor:pointer;white-space:nowrap;flex:none}#edt button:hover{background:#ffe9a6}#edt button[aria-pressed=true]{background:#ffc93a}#edt :focus-visible{outline:3px solid #2b7fc4;outline-offset:2px}
#edt .e-row{display:grid;grid-template-columns:5.2em 44px minmax(40px,1fr) 44px 5.6em;gap:8px;align-items:center;padding:5px 0}#edt .e-row button{padding:0;font-size:22px;line-height:1}
#edt .e-row input{width:100%;min-width:0}#edt input[type=range]{accent-color:#ee4a34;height:44px;margin:0}#edt input[type=number]{text-align:center;padding:0 2px;-moz-appearance:textfield}#edt input::-webkit-inner-spin-button{display:none}#edt select{grid-column:2/-1;padding:0 10px;width:100%}
#edt .e-act{display:flex;flex-wrap:wrap;gap:8px;padding:12px 18px 14px;border-top:3px solid #241a16;flex:none}#edt .e-act .hot{background:#ee4a34;color:#fff;margin-left:auto}
@media(max-width:460px){#edt .e-row{grid-template-columns:4.3em 44px minmax(30px,1fr) 44px 4.4em;gap:5px}#edt h2,#edt p,#edt .e-who,#edt .e-rows,#edt .e-act{padding-left:12px;padding-right:12px}#edt .e-act button{flex:1 1 40%}#edt .e-act .hot{margin-left:0}}`;
  const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const btn = (s, f, c) => { const b = el('button', c, s); b.type = 'button'; b.onclick = f; return b; };
  function open(o) {
    if (document.getElementById('edt')) return Promise.resolve();
    if (!document.getElementById('edt-css')) { const s = el('style'); s.id = 'edt-css'; s.textContent = CSS; document.head.append(s); }
    return new Promise(done => {
      let i = Math.max(0, o.pick || 0); const back = document.activeElement;
      const was = o.who.map(w => w.rows.map(r => r.get())); // 開啟時的數值，供「取消修改」
      const root = el('div'); root.id = 'edt'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', o.title);
      const card = el('div', 'e-card'), who = el('div', 'e-who'), rows = el('div', 'e-rows'), act = el('div', 'e-act');
      let sync = [];
      const put = (r, v) => { if (!r.opts) { v = Math.round(+v); if (!Number.isFinite(v)) v = r.get(); v = Math.max(r.min, Math.min(r.max, v)); } if (v !== r.get()) r.set(v); };
      const change = f => { f(); if (o.save) o.save(); sync.forEach(g => g()); };
      function draw() {
        [...who.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
        rows.textContent = ''; sync = [];
        for (const r of o.who[i].rows) {
          const d = el('div', 'e-row'); d.append(el('span', '', r.t));
          if (r.opts) {
            const s = el('select'); s.setAttribute('aria-label', r.t); r.opts.forEach(([v, t]) => { const q = el('option', '', t); q.value = v; s.append(q); });
            s.onchange = () => change(() => put(r, r.opts[s.selectedIndex][0])); sync.push(() => { s.selectedIndex = r.opts.findIndex(q => q[0] === r.get()); }); d.append(s);
          } else {
            const g = el('input'), n = el('input'), st = r.step || 1; g.type = 'range'; n.type = 'number'; n.inputMode = 'numeric';
            for (const x of [g, n]) { x.min = r.min; x.max = r.max; x.setAttribute('aria-label', r.t); } g.step = 1; n.step = 1;
            g.oninput = () => change(() => put(r, g.value)); n.onchange = () => change(() => put(r, n.value === '' ? NaN : n.value));
            const m = btn('−', () => change(() => put(r, r.get() - st))), p = btn('＋', () => change(() => put(r, r.get() + st))); m.setAttribute('aria-label', r.t + '減少'); p.setAttribute('aria-label', r.t + '增加');
            sync.push(() => { const v = r.get(); g.value = v; n.value = v; }); d.append(m, g, p, n);
          }
          rows.append(d);
        }
        sync.forEach(g => g());
      }
      // 開啟期間不讓遊戲收到按鍵與點擊
      const keys = e => { if (e.key === 'Escape' && e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); return close(); } if (!root.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); } };
      const close = () => { if (root.contains(document.activeElement)) document.activeElement.blur(); for (const t of ['keydown', 'keyup']) window.removeEventListener(t, keys, true); root.remove(); if (back && back.isConnected && back !== document.body) back.focus({ preventScroll: true }); done(); };
      for (const t of ['keydown', 'keyup']) window.addEventListener(t, keys, true);
      for (const t of ['keydown', 'keyup', 'click', 'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'contextmenu']) root.addEventListener(t, e => e.stopPropagation(), { passive: true });
      o.who.forEach((w, j) => who.append(btn(w.n, () => { i = j; draw(); rows.scrollTop = 0; })));
      act.append(btn('全部拉滿', () => change(() => o.who[i].rows.forEach(r => { if (!r.opts) put(r, r.max); }))),
        btn('還原預設', () => change(() => o.who[i].reset())),
        btn('取消修改', () => change(() => o.who.forEach((w, a) => w.rows.forEach((r, b) => put(r, was[a][b]))))),
        btn('完成', close, 'hot'));
      card.append(el('h2', '', o.title)); if (o.note) card.append(el('p', '', o.note)); card.append(who, rows, act); root.append(card); document.body.append(root); draw();
      act.lastChild.focus({ preventScroll: true }); who.children[i]?.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
  }
  return { open };
})();
