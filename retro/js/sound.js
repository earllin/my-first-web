// 原創晶片音樂與音效，以 Web Audio 即時合成
'use strict';
const Snd = (() => {
  let ac, master, on = true, cur = null, timer, next = 0, step = 0;
  const N = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const hz = s => 440 * 2 ** ((N[s[0]] + (s[1] === '#' ? 1 : 0) + 12 * (+s.at(-1) + 1) - 69) / 12);
  // 樂句：音名 + 八度，- 延音，. 休止；每格為八分音符
  const SONGS = {
    title: { bpm: 84, a: 'd4 - a4 - g4 - e4 - d4 - - e4 g4 - - - a4 - d5 - c5 - a4 - g4 - - - e4 - - - c5 - - a4 g4 - e4 - d4 - g4 - a4 - - - g4 - e4 d4 c4 - d4 - d4 - - - . . . .', b: 'd2 - a2 - d3 - a2 - c2 - g2 - c3 - g2 - d2 - a2 - f2 - c3 - g2 - d3 - e2 - b2 - f2 - c3 - g2 - d3 - a2 - e3 - g2 - d3 - c2 - g2 - d2 - a2 - d2 - a2 - d3 -', p: '' },
    town: { bpm: 108, a: 'g4 . a4 b4 d5 - b4 a4 g4 - e4 - d4 - . . e4 . g4 a4 b4 - a4 g4 a4 - - - . . . . d5 . e5 d5 b4 - g4 - a4 b4 a4 g4 e4 - . . d4 . e4 g4 a4 - b4 a4 g4 - - - . . . .', b: 'g2 . d3 . g2 . d3 . e2 . b2 . e2 . b2 . c3 . g2 . c3 . g2 . d3 . a2 . d3 . a2 . g2 . d3 . g2 . d3 . a2 . e3 . c3 . g2 . d3 . a2 . d3 . a2 . g2 . d3 . g2 . . .', p: 'h . h . h . h h' },
    field: { bpm: 132, a: 'a4 - - e4 a4 - b4 - d5 - - b4 a4 - g4 - e4 - g4 - a4 - - - . . e4 g4 a4 b4 d5 - e5 - - d5 b4 - d5 - a4 - - b4 a4 g4 e4 - g4 - a4 - b4 - g4 - a4 - - - - - . .', b: 'a2 . a2 e3 a2 . a2 e3 g2 . g2 d3 g2 . g2 d3 e2 . e2 b2 e2 . e2 b2 a2 . a2 e3 g2 . g2 d3 a2 . a2 e3 a2 . a2 e3 d3 . d3 a2 d3 . d3 a2 e3 . e3 b2 g2 . g2 d3 a2 . a2 e3 a2 . a2 .', p: 'k . h h s . h h' },
    tower: { bpm: 96, a: 'e4 - . f4 - . e4 . c4 - - - . . b3 . c4 - . e4 - . a4 . g#4 - - - . . . . a4 - . c5 - . b4 . f4 - - - . . e4 . d4 - f4 - e4 - c4 - b3 - - - . . . .', b: 'a2 . . . e2 . . . f2 . . . c2 . . . a2 . . . e2 . . . e2 . . . b2 . . . f2 . . . d2 . . . d2 . . . a2 . . . b2 . . . a2 . . . e2 . . . e2 . b2 .', p: 'k . . . . . h .' },
    battle: { bpm: 164, a: 'd5 . d5 c5 d5 - a4 . c5 . c5 a4 g4 - . . a4 . c5 d5 f5 - d5 . e5 d5 c5 a4 c5 - . . f5 . f5 d5 f5 - g5 . a5 - g5 f5 d5 - . . c5 . d5 . f5 e5 c5 a4 d5 - - - . . a4 c5', b: 'd2 d3 d2 d3 d2 d3 d2 d3 c2 c3 c2 c3 c2 c3 c2 c3 f2 f3 f2 f3 d2 d3 d2 d3 a2 a3 a2 a3 c2 c3 c2 c3 d2 d3 d2 d3 d2 d3 d2 d3 f2 f3 f2 f3 g2 g3 g2 g3 c2 c3 c2 c3 a2 a3 a2 a3 d2 d3 d2 d3 d2 d3 d2 d3', p: 'k . h . s . h k' },
    boss: { bpm: 152, a: 'e4 e4 . e4 g4 - f#4 - e4 - . b3 e4 - . . e4 e4 . g4 b4 - a4 - f#4 - . d4 f#4 - . . b4 b4 . a4 c5 - b4 - a4 g4 f#4 g4 e4 - . . d#4 - f#4 - a4 - c5 - b4 - - - - - . .', b: 'e2 e2 e3 e2 e2 e2 e3 e2 e2 e2 e3 e2 d2 d2 d3 d2 c2 c2 c3 c2 c2 c2 c3 c2 d2 d2 d3 d2 d2 d2 d3 d2 e2 e2 e3 e2 a2 a2 a3 a2 a2 a2 a3 a2 e2 e2 e3 e2 b2 b2 b3 b2 b2 b2 b3 b2 b2 b2 b3 b2 b2 a2 g2 f#2', p: 'k k h . s . k h' },
    end: { bpm: 92, a: 'd4 - g4 - b4 - d5 - e5 - d5 b4 g4 - - - a4 - b4 - d5 - b4 - a4 - - - . . . . g4 - b4 - e5 - d5 - b4 - a4 g4 e4 - - - d4 - g4 - a4 - b4 - g4 - - - - - - .', b: 'g2 - d3 - g3 - d3 - c3 - g3 - e3 - c3 - d3 - a3 - g2 - d3 - d3 - a3 - d3 - a2 - g2 - d3 - e2 - b2 - g2 - d3 - c3 - g3 - g2 - d3 - d3 - a3 - g2 - d3 - g2 - . .', p: '' },
  };
  for (const k in SONGS) for (const c of ['a', 'b', 'p']) SONGS[k][c] = SONGS[k][c] ? SONGS[k][c].split(' ') : [];
  function tone(f, t, d, type, v, slide) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v * .7, t + d * .5); g.gain.linearRampToValueAtTime(0.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + .02); }
  let nb; function noise(t, d, v, hp = 800) { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = hp; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + d); }
  function tick() {
    if (!cur || !ac) return; const S = SONGS[cur], q = 30 / S.bpm; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) {
      for (const [c, ty, v] of [['a', 'square', .045], ['b', 'triangle', .12]]) { const s = S[c], n = s[step % s.length]; if (/[a-g]/.test(n)) { let l = 1; while (s[(step + l) % s.length] === '-' && l < 8) l++; tone(hz(n), next, q * l * .94, ty, v); if (c === 'a') tone(hz(n) * 1.004, next + q * .5, q * l * .8, 'square', .012); } }
      const p = S.p[step % (S.p.length || 1)]; if (p === 'k') tone(130, next, .1, 'triangle', .2, 40); if (p === 's') noise(next, .11, .07); if (p === 'h') noise(next, .03, .03, 6000);
      step++; next += q;
    }
  }
  const FX = {
    move: t => tone(520, t, .035, 'square', .04), ok: t => { tone(660, t, .05, 'square', .06); tone(990, t + .05, .07, 'square', .06); }, no: t => tone(180, t, .1, 'square', .06, 120),
    hit: t => { noise(t, .16, .22, 300); tone(200, t, .12, 'square', .1, 60); }, swing: t => noise(t, .09, .08, 2500), fire: t => { noise(t, .55, .16, 200); tone(90, t, .5, 'sawtooth', .06, 200); }, water: t => { for (let i = 0; i < 5; i++) noise(t + i * .08, .2, .09, 500 + i * 300); },
    rock: t => { for (let i = 0; i < 4; i++) { noise(t + i * .1, .18, .2, 90); tone(80, t + i * .1, .15, 'square', .08, 40); } }, heal: t => ['g4', 'b4', 'd5', 'g5'].forEach((n, i) => tone(hz(n), t + i * .07, .14, 'triangle', .14)), buff: t => { for (let i = 0; i < 6; i++) tone(i % 3 ? 120 : 90, t + i * .09, .08, 'triangle', .22, 50); },
    chest: t => ['d5', 'g5', 'b5', 'd6'].forEach((n, i) => tone(hz(n), t + i * .08, .12, 'square', .06)), level: t => ['g4', 'c5', 'e5', 'g5', 'e5', 'g5'].forEach((n, i) => tone(hz(n), t + i * .1, .14, 'square', .07)), step: t => tone(110, t, .03, 'triangle', .1),
    win: t => ['d5', 'd5', 'd5', 'g5', 'e5', 'g5', 'a5'].forEach((n, i) => { const x = [0, .1, .2, .3, .5, .7, .85][i]; tone(hz(n), t + x, i > 5 ? .5 : .14, 'square', .07); tone(hz(n) / 2, t + x, i > 5 ? .5 : .14, 'triangle', .12); }), down: t => tone(300, t, .45, 'square', .08, 50), enc: t => { for (let i = 0; i < 6; i++) tone(260 + i * 90, t + i * .05, .06, 'square', .08); },
  };
  return {
    unlock() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = on ? .8 : 0; master.connect(ac.destination); timer = setInterval(tick, 60); } if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch { } },
    play(s) { if (s === cur) return; cur = s; step = 0; next = ac ? ac.currentTime + .05 : 0; },
    fx(k) { if (ac && on && ac.state === 'running') FX[k](ac.currentTime + .005); },
    get on() { return on; }, set on(v) { on = v; if (master) master.gain.value = v ? .8 : 0; },
  };
})();
addEventListener('visibilitychange', () => { if (document.hidden) { Snd._was = Snd.on; Snd.on = false; } else if (Snd._was) Snd.on = true; });
