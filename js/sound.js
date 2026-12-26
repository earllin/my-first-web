/* 以 WebAudio 合成的簡單音效 */
(function () {
  let ac = null, muted = false;
  try { muted = localStorage.getItem('canglan-mute') === '1'; } catch (e) { /* 無儲存空間 */ }
  function ctx() {
    if (muted) return null;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return null; }
    return ac;
  }
  function tone(type, f0, f1, dur, vol, at) {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + (at || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
  }
  function noise(freq, dur, vol, at) {
    const a = ctx(); if (!a) return;
    const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + (at || 0));
  }
  const drum = at => { tone('sine', 130, 45, 0.35, 0.5, at); noise(200, 0.12, 0.3, at); };
  window.Sound = {
    click: () => tone('triangle', 620, 420, 0.06, 0.08),
    march: () => { for (let i = 0; i < 3; i++) noise(260, 0.09, 0.25, i * 0.13); },
    hit: () => { noise(2400, 0.16, 0.35); noise(500, 0.22, 0.45, 0.03); },
    clash: () => { tone('square', 2100, 900, 0.09, 0.07); noise(4200, 0.18, 0.35); },
    block: () => { tone('triangle', 900, 500, 0.12, 0.16); noise(1500, 0.1, 0.25); },
    charge: () => tone('sawtooth', 160, 520, 0.35, 0.06),
    finisher: () => { drum(0); tone('sawtooth', 120, 900, 0.3, 0.1); noise(3000, 0.45, 0.5, 0.18); drum(0.2); },
    arrow: () => noise(3200, 0.3, 0.2),
    fire: () => noise(700, 0.9, 0.5),
    tactic: () => { drum(0); drum(0.14); tone('sawtooth', 220, 440, 0.4, 0.07, 0.1); },
    month: () => { drum(0); tone('sine', 392, 390, 1.2, 0.09, 0.05); tone('sine', 587, 585, 1.2, 0.05, 0.05); },
    capture: () => { drum(0); drum(0.2); drum(0.4); [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.45, 0.13, 0.4 + i * 0.14)); },
    get muted() { return muted; },
    toggle() { muted = !muted; try { localStorage.setItem('canglan-mute', muted ? '1' : '0'); } catch (e) { /* 無儲存空間 */ } return muted; },
  };
})();
