// 霧海燈誓：WebAudio 合成的原創配樂與音效。
var SOUND = (function () {
  let ac, master, mus, timer, cur = null, want = null, step = 0, next = 0, on = true;
  try { on = localStorage.getItem('mistlamp-sound') !== '0'; } catch (e) { }
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  // m 主旋律、b 低音、c 和弦琶音；數字為 MIDI 音高，0 休止，每格八分音符
  const S = {
    title: { bpm: 76, w: 'triangle', m: [69, 0, 72, 74, 76, 0, 0, 74, 72, 0, 69, 0, 67, 0, 0, 0, 65, 0, 69, 72, 71, 0, 0, 67, 69, 0, 0, 0, 0, 0, 0, 0, 69, 0, 72, 74, 79, 0, 0, 76, 74, 0, 72, 0, 74, 0, 0, 0, 77, 0, 76, 72, 71, 0, 0, 68, 69, 0, 0, 0, 0, 0, 0, 0], ch: [[45, 60, 64], [48, 64, 67], [41, 57, 60], [45, 60, 64], [45, 60, 64], [43, 59, 62], [41, 57, 60], [45, 60, 64]] },
    camp: { bpm: 92, w: 'triangle', m: [67, 0, 71, 0, 74, 72, 71, 0, 69, 0, 71, 67, 64, 0, 0, 0, 66, 0, 69, 0, 72, 71, 69, 0, 71, 0, 0, 74, 71, 0, 0, 0], ch: [[43, 59, 62], [40, 55, 59], [38, 57, 60], [43, 59, 62]] },
    player: { bpm: 126, w: 'square', m: [62, 0, 65, 69, 0, 67, 65, 0, 67, 0, 69, 72, 0, 69, 0, 0, 70, 0, 69, 67, 0, 65, 67, 0, 69, 0, 0, 64, 0, 65, 64, 0, 62, 0, 65, 69, 0, 74, 72, 0, 70, 0, 72, 74, 0, 77, 0, 0, 76, 0, 74, 72, 0, 70, 69, 0, 67, 64, 65, 61, 62, 0, 0, 0], ch: [[38, 57, 62], [41, 57, 60], [34, 58, 62], [45, 57, 61], [38, 57, 62], [34, 58, 62], [36, 55, 60], [38, 57, 62]], drum: 1 },
    enemy: { bpm: 112, w: 'sawtooth', m: [57, 0, 0, 58, 57, 0, 53, 0, 55, 0, 0, 56, 55, 0, 52, 0, 57, 0, 0, 60, 58, 0, 57, 0, 55, 0, 53, 0, 52, 0, 0, 0], ch: [[33, 52, 57], [31, 50, 55], [33, 52, 57], [28, 52, 56]], drum: 1 },
    boss: { bpm: 144, w: 'square', m: [64, 0, 67, 0, 71, 0, 70, 67, 69, 0, 66, 0, 63, 0, 0, 0, 64, 67, 0, 72, 71, 0, 67, 0, 66, 0, 69, 0, 71, 0, 0, 0], ch: [[28, 52, 59], [30, 54, 57], [36, 55, 60], [35, 54, 59]], drum: 1 }
  };
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = on ? .5 : 0; master.connect(ac.destination); mus = ac.createGain(); mus.gain.value = .42; mus.connect(master);
    timer = setInterval(tick, 60); if (want) music(want);
  }
  function note(f, t, d, w, v, out = master, slide) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = w; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02);
  }
  let nb; function noise(t, d, v, f, out = master, type = 'lowpass') {
    if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = nb; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .4, d + .02);
  }
  function tick() {
    if (!cur || !on || document.hidden) { if (ac) next = Math.max(next, ac.currentTime + .05); return; }
    const s = S[cur], d = 30 / s.bpm;
    while (next < ac.currentTime + .2) {
      const i = step % s.m.length, c = s.ch[Math.floor(i / 8) % s.ch.length], n = s.m[i], h = i % 8;
      if (n) { note(hz(n), next, d * 1.9, s.w, s.w === 'triangle' ? .2 : .075, mus); note(hz(n + 12), next, d * 1.2, 'sine', .035, mus); }
      if (h === 0 || h === 5) note(hz(c[0]), next, d * 3, 'triangle', .22, mus); else note(hz(c[1 + h % 2] + (h % 4 === 3 ? 12 : 0)), next, d * 1.4, 'sine', .07, mus);
      if (s.drum) { if (h % 4 === 0) note(120, next, .14, 'sine', .3, mus, 42); if (h % 4 === 2) noise(next, .1, .1, 1800, mus, 'highpass'); if (h % 2) noise(next, .03, .04, 6000, mus, 'highpass'); }
      next += d; step++;
    }
  }
  function music(k) { want = k; if (!ac || cur === k) return; cur = k; step = 0; next = ac.currentTime + .08; }
  const FX = {
    tap: t => note(660, t, .06, 'sine', .14), ok: t => { note(620, t, .07, 'triangle', .2); note(930, t + .05, .1, 'triangle', .2); }, no: t => note(200, t, .12, 'triangle', .2),
    step: t => noise(t, .05, .12, 700), swing: t => noise(t, .16, .22, 2600, master, 'bandpass'),
    hit: t => { noise(t, .16, .5, 1300); note(170, t, .16, 'square', .16, master, 60); }, crit: t => { noise(t, .3, .7, 2200); note(240, t, .32, 'sawtooth', .22, master, 45); note(1400, t, .2, 'sine', .14, master, 500); },
    miss: t => note(520, t, .16, 'sine', .14, master, 900), magic: t => [0, 1, 2, 3].forEach(i => note(500 + i * 190, t + i * .05, .25, 'sine', .13)),
    heal: t => [72, 76, 79, 84].forEach((n, i) => note(hz(n), t + i * .07, .35, 'sine', .15)), lamp: t => { noise(t, .3, .15, 900); [64, 71, 76, 83].forEach((n, i) => note(hz(n), t + .08 + i * .09, .6, 'triangle', .16)); }, snuff: t => { noise(t, .5, .3, 500); note(300, t, .5, 'sine', .2, master, 80); },
    die: t => { note(300, t, .5, 'triangle', .22, master, 50); noise(t, .4, .2, 500); }, level: t => [67, 71, 74, 79, 83].forEach((n, i) => note(hz(n), t + i * .09, .4, 'triangle', .2)),
    turn: t => { note(hz(62), t, .4, 'triangle', .2); note(hz(69), t + .14, .5, 'triangle', .2); }, win: t => [60, 64, 67, 72, 67, 72, 76].forEach((n, i) => note(hz(n), t + i * .13, .5, 'triangle', .22)), lose: t => [64, 62, 59, 52].forEach((n, i) => note(hz(n), t + i * .28, .7, 'triangle', .22)), coin: t => { note(1200, t, .08, 'square', .06); note(1600, t + .07, .16, 'square', .06); }
  };
  const fx = k => { if (ac && on) FX[k](ac.currentTime); };
  function toggle() { on = !on; try { localStorage.setItem('mistlamp-sound', on ? '1' : '0'); } catch (e) { } init(); if (ac) master.gain.value = on ? .5 : 0; return on; }
  return { init, music, fx, toggle, get on() { return on; } };
})();
