/* 程序生成的武將肖像（SVG），外觀由武將資料決定 */
(function () {
  const D = window.GameData;
  const cache = {};
  const LONG = ['霍凌霜', '柳含煙', '江映月', '鐵心蘭', '蘇明禾', '白芷', '杜若', '鳳九歌', '獨孤雪', '唐小棠', '方小滿'];
  const mix = (hex, k) => '#' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0'); }).join('');

  window.portrait = function (o) {
    const f = o.f || 'n', key = o.id + f;
    if (cache[key]) return cache[key];
    let seed = o.id * 7919 + 17;
    const rnd = n => { seed = (seed * 16807) % 2147483647; return seed % n; };
    rnd(9);
    const C = D.FACTIONS[f].color, dark = mix(C, -0.45), skin = ['#f0cfae', '#e6bd98', '#d9a982', '#f4d9bf'][rnd(4)];
    const shade = mix(skin, -0.16), long = LONG.includes(o.name), old = !long && (o.pol > 84 || o.int > 90) && rnd(2);
    const hair = old ? '#b9b4aa' : ['#1d1a1c', '#2b211c', '#33272a'][rnd(3)];
    const warrior = o.war >= 74, scholar = !warrior && o.int >= 66;
    const ruler = o.name === D.FACTIONS[f].ruler;
    const jaw = long ? 21 : warrior ? 26 : 23, brow = warrior ? 3.4 : 2.1, tilt = warrior ? 3 : long ? -1 : 1;
    let s = `<defs><radialGradient id="g${key}" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="${mix(C, 0.35)}"/><stop offset="1" stop-color="${mix(C, -0.65)}"/></radialGradient></defs><rect width="100" height="110" fill="url(#g${key})"/>`;
    // 後髮
    if (long) s += `<path d="M22 50Q20 12 50 12Q80 12 78 50L84 104H16Z" fill="${hair}"/>`;
    // 身體
    s += `<path d="M4 110Q8 84 36 79L50 88L64 79Q92 84 96 110Z" fill="${warrior ? '#4b4d55' : dark}"/>`;
    if (warrior) {
      for (let y = 0; y < 3; y++) for (let x = 0; x < 9; x++) s += `<path d="M${14 + x * 8.4 - (y % 2) * 4} ${90 + y * 8}h8v5q-4 4 -8 0z" fill="${x % 2 ? '#676a74' : '#5a5d67'}"/>`;
      s += `<path d="M2 104Q2 82 26 80L30 96Q14 98 8 110H2ZM98 104Q98 82 74 80L70 96Q86 98 92 110H98Z" fill="${C}" stroke="#d9b45f" stroke-width="1.6"/>`;
    } else s += `<path d="M36 79L52 110H44L28 82ZM64 79L48 110H58L72 82Z" fill="${mix(C, 0.55)}"/>`;
    // 頸與臉
    s += `<path d="M41 66H59V80L50 88L41 80Z" fill="${shade}"/>`;
    s += `<ellipse cx="25.5" cy="51" rx="4" ry="6.5" fill="${shade}"/><ellipse cx="74.5" cy="51" rx="4" ry="6.5" fill="${shade}"/>`;
    s += `<path d="M26 40Q26 20 50 20Q74 20 74 40V54Q${50 + jaw} 72 50 78Q${50 - jaw} 72 26 54Z" fill="${skin}"/><path d="M58 24Q74 26 74 42V54Q${50 + jaw} 72 50 78Q66 62 62 40Z" fill="${shade}" opacity=".55"/>`;
    // 眉眼
    for (const m of [-1, 1]) {
      const x = 50 + m * 12;
      s += `<path d="M${x - m * 7} ${43 + tilt * .7}Q${x} ${40 - tilt * .3} ${x + m * 8} ${42 - tilt}" stroke="${hair}" stroke-width="${brow}" fill="none" stroke-linecap="round"/>`;
      s += `<path d="M${x - 6.5} 50Q${x} ${long ? 44.5 : 46} ${x + 6.5} 50Q${x} 53 ${x - 6.5} 50Z" fill="#fff"/><circle cx="${x}" cy="49.4" r="${long ? 2.9 : 2.5}" fill="#2a1c16"/><circle cx="${x + 1}" cy="48.5" r=".8" fill="#fff"/><path d="M${x - 7} 50Q${x} ${long ? 44 : 45.5} ${x + 7} 50" stroke="#20150f" stroke-width="1.5" fill="none"/>`;
    }
    s += `<path d="M50 50L47.5 60H51.5" stroke="${mix(skin, -0.38)}" stroke-width="1.3" fill="none"/>`;
    s += `<path d="M44 67.5Q50 ${warrior ? 66 : 70} 56 67.5" stroke="${long ? '#b8473f' : '#8d4a3c'}" stroke-width="${long ? 2.8 : 2}" fill="none" stroke-linecap="round"/>`;
    // 鬍鬚與傷疤
    if (!long) {
      const b = old ? 3 : rnd(4);
      if (b === 1) s += `<path d="M42 65Q50 61 58 65L61 68Q50 63.5 39 68Z" fill="${hair}"/>`;
      if (b === 2) s += `<path d="M27 54Q31 68 42 65Q50 61.5 58 65Q69 68 73 54Q74 74 60 84L50 92L40 84Q26 74 27 54ZM44 68Q50 71 56 68Q50 66 44 68Z" fill="${hair}" fill-rule="evenodd"/>`;
      if (b === 3) s += `<path d="M42 65Q50 61 58 65L63 76Q56 66 50 65.5Q44 66 37 76ZM46 73H54L50 98Z" fill="${hair}"/>`;
    }
    if (warrior && rnd(3) === 0) s += `<path d="M62 54L69 63" stroke="#a8604d" stroke-width="1.6"/>`;
    // 頭飾
    if (long) s += `<path d="M24 50Q22 16 50 16Q78 16 76 50Q72 32 54 27Q36 30 24 50Z" fill="${hair}"/>` + (warrior ? `<path d="M25 33Q50 22 75 33L74 38Q50 28 26 38Z" fill="${C}" stroke="#d9b45f"/><circle cx="50" cy="30" r="3.4" fill="#f1d98c"/>` : `<circle cx="50" cy="13" r="9" fill="${hair}"/><path d="M34 12L68 8" stroke="#e6c566" stroke-width="2.4"/><circle cx="69" cy="8" r="3.4" fill="${mix(C, 0.4)}"/>`);
    else if (warrior) {
      const crest = rnd(3);
      s += `<path d="M22 42Q20 12 50 12Q80 12 78 42L74 38Q50 28 26 38Z" fill="#5c5f69"/><path d="M50 12Q80 12 78 42L74 38Q64 33 52 32Z" fill="#474a53"/><path d="M22 42L26 38Q50 28 74 38L78 42L76 46Q50 34 24 46Z" fill="#d9b45f"/><path d="M22 42V62L29 66V46ZM78 42V62L71 66V46Z" fill="${C}"/>`;
      s += crest === 0 ? `<path d="M50 13Q44 2 52 -4Q66 0 72 10Q60 6 50 13Z" fill="${C}"/>` : crest === 1 ? `<path d="M48 30Q30 22 26 4Q38 16 50 20Q62 16 74 4Q70 22 52 30Z" fill="#e6c566"/>` : `<path d="M47 24L50 0L53 24Z" fill="#e6c566"/><circle cx="50" cy="27" r="4" fill="${C}"/>`;
    } else {
      s += `<path d="M25 46Q23 18 50 18Q77 18 75 46Q70 30 50 29Q30 30 25 46Z" fill="${hair}"/>`;
      s += scholar ? `<path d="M30 25L34 4H66L70 25Q50 18 30 25Z" fill="${dark}"/><path d="M29 27Q50 18 71 27V21Q50 13 29 21Z" fill="${mix(C, 0.3)}"/>` : `<ellipse cx="50" cy="12" rx="8" ry="8" fill="${hair}"/><path d="M42 17H58V21H42Z" fill="${C}"/>`;
    }
    if (ruler) s += `<rect x="1.5" y="1.5" width="97" height="107" fill="none" stroke="#e8c765" stroke-width="3"/>`;
    return (cache[key] = `<svg viewBox="0 0 100 110" aria-hidden="true" preserveAspectRatio="xMidYMin slice">${s}</svg>`);
  };
})();
