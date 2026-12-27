/* 3D 啟動：先用一般設定，失敗就逐級降低；記憶體少的裝置直接用精簡畫質。
   openGL3D(THREE, canvas) 回傳 { ren, lite }；完全開不了會丟出含原因的錯誤 */
window.openGL3D = function (T, canvas) {
  const KEY = 'gfx-lite', get = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }, set = () => { try { localStorage.setItem(KEY, '1'); } catch (e) { } };
  let why = ''; const note = e => { why = e.statusMessage || why; }; canvas.addEventListener('webglcontextcreationerror', note);
  const tries = [{ antialias: true, powerPreference: 'high-performance' }, { antialias: false }, { antialias: false, powerPreference: 'low-power', precision: 'mediump' }];
  let lite = get() || (navigator.deviceMemory || 8) <= 4, ren = null, err;
  for (let i = lite ? 1 : 0; i < tries.length && !ren; i++) try { ren = new T.WebGLRenderer({ canvas, ...tries[i] }); if (i) lite = true; } catch (e) { err = e; }
  canvas.removeEventListener('webglcontextcreationerror', note);
  if (!ren) throw Object.assign(new Error(why || (window.WebGLRenderingContext ? err && err.message : '瀏覽器沒有提供 WebGL') || '不明'), { gl: true });
  // 顯示記憶體不足時系統會收回繪圖環境：下次改用精簡畫質
  let box; canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); if (document.hidden || box) return; set();
    box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:98;overflow:auto;background:#fff7dc'; showGLError(box, '3D 畫面被系統中斷了', '通常是記憶體不足。重新載入後會改用精簡畫質，進度以最後一次存檔為準。', ''); document.body.append(box);
  });
  canvas.addEventListener('webglcontextrestored', () => { if (box) { box.remove(); box = null; } });
  return { ren, lite };
};
window.showGLError = function (host, title, text, why) {
  host.textContent = ''; const d = document.createElement('div'); d.style.cssText = 'max-width:560px;margin:auto;padding:24px;font:18px/1.6 Huninn,"Noto Sans TC",sans-serif;color:#241a16;text-align:left;-webkit-text-stroke:0;user-select:text;-webkit-user-select:text';
  const add = (t, s, c) => { const e = document.createElement(t); e.textContent = s; e.style.cssText = c; d.append(e); return e; };
  add('div', title, 'font-size:26px'); add('p', text, 'margin:8px 0;white-space:pre-line'); if (why) add('p', '原因：' + why, 'margin:8px 0;font-size:15px;overflow-wrap:anywhere;color:#6b5646');
  add('button', '重新載入', 'font:inherit;min-height:48px;padding:0 22px;background:#ee4a34;color:#fff;border:3px solid #241a16;border-radius:14px;cursor:pointer').onclick = () => location.reload();
  host.append(d);
};
window.GL_HELP = '請依序試試：\n1. 關掉其他分頁和 App，再重新載入\n2. 到 Play 商店更新 Chrome，然後重新開機\n3. 在 Chrome 開 chrome://flags，搜尋 ignore-gpu-blocklist，改成 Enabled';
