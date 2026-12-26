/* 原創武將肖像（SVG）。每人逐一設計，依據史書與演義的文字描述，不取自任何既有作品 */
(function () {
  const D = window.GameData;
  // face 臉型｜eye 眼｜brow 眉｜beard 鬚｜hat 冠盔｜wear 衣甲｜prop 隨身物｜hair 髮色｜tone 膚色｜c 衣色（省略則用勢力色）
  const P = {
    曹操: { face: 'lord', eye: 'tyrant', brow: 'tyrant', beard: 'lord', hat: 'warcrown', wear: 'warlord', c: '#8c1f22', tone: '#d9a67c', prop: 'sword', grim: 1 },
    夏侯惇: { face: 'square', eye: 'patch', brow: 'thick', beard: 'full', hat: 'plume', wear: 'scale', prop: 'blade' },
    郭嘉: { face: 'slim', eye: 'sleepy', brow: 'thin', hat: 'loose', wear: 'robe', c: '#56687d', tone: '#f3dcc6', prop: 'cup' },
    典韋: { face: 'broad', eye: 'fierce', brow: 'thick', beard: 'wild', hat: 'bald', wear: 'fur', prop: 'halberds', tone: '#c08a64', scar: 1 },
    荀彧: { face: 'oval', eye: 'calm', brow: 'soft', beard: 'three', hat: 'official', wear: 'robe', c: '#6f3a35', prop: 'scroll' },
    孫權: { face: 'square', eye: 'tyrant', iris: '#2f9c86', brow: 'tyrant', beard: 'lord', hair: '#6a2b3e', hat: 'tide', wear: 'tiger', c: '#14506e', prop: 'waves', tone: '#ecc49c' },
    周瑜: { face: 'oval', eye: 'phoenix', brow: 'silk', hat: 'jadecrown', wear: 'admiral', c: '#a8302c', tone: '#f3d3b6', prop: 'redcliff' },
    太史慈: { face: 'oval', eye: 'fierce', brow: 'sharp', beard: 'short', hat: 'band', wear: 'scale', prop: 'bow' },
    陸遜: { face: 'slim', eye: 'wide', brow: 'soft', hat: 'cap', wear: 'plate', c: '#3b6f6a', prop: 'flame', tone: '#f2d8c0' },
    魯肅: { face: 'round', eye: 'smile', brow: 'thick', beard: 'full', hat: 'official', wear: 'robe', c: '#54633f' },
    劉備: { face: 'lord', eye: 'king', brow: 'silk', beard: 'king', hat: 'mian', wear: 'royal', c: '#2c6a43', tone: '#ecc39b', prop: 'twin', ears: 1.6 },
    關羽: { face: 'lord', eye: 'phoenix', brow: 'silk', beard: 'beauty', hat: 'dragoncap', wear: 'azure', c: '#1f6b4a', tone: '#b9553f', prop: 'moonblade', grim: 1 },
    諸葛亮: { face: 'oval', eye: 'king', brow: 'silk', beard: 'sage', hat: 'lunjin', wear: 'sage', c: '#eceae0', tone: '#f1d6ba', prop: 'stars' },
    張飛: { face: 'broad', eye: 'ring', brow: 'tyrant', beard: 'tiger', hat: 'ironband', wear: 'leopard', c: '#7a2a22', tone: '#a06a48', prop: 'thunder', grim: 1 },
    黃月英: { face: 'heart', eye: 'wide', brow: 'thin', hat: 'braid', hair: '#6b4425', wear: 'robe', c: '#8a6a34', prop: 'gear', fem: 1, tone: '#dcab7f' },
    袁紹: { face: 'oval', eye: 'phoenix', brow: 'sharp', beard: 'noble', hat: 'phoenixhelm', wear: 'brocade', c: '#a3271f', tone: '#efc9a2', prop: 'banners' },
    顏良: { face: 'square', eye: 'fierce', brow: 'thick', beard: 'short', hat: 'horn', wear: 'scale' },
    田豐: { face: 'long', eye: 'glare', brow: 'sharp', beard: 'three', hair: '#8b8680', hat: 'official', wear: 'robe', c: '#5f5a49' },
    文醜: { face: 'broad', eye: 'fierce', brow: 'sharp', beard: 'wild', hat: 'mask', wear: 'plate', tone: '#b98662', scar: 1 },
    沮授: { face: 'oval', eye: 'sleepy', brow: 'soft', beard: 'goatee', hat: 'cap', wear: 'robe', c: '#7d6a2d', prop: 'scroll' },
    張遼: { face: 'square', eye: 'fierce', brow: 'sharp', beard: 'three', hat: 'plume', wear: 'plate', c: '#4a5a86', prop: 'crescent' },
    許褚: { face: 'round', eye: 'narrow', brow: 'thick', beard: 'short', hat: 'bald', wear: 'half', tone: '#d29d74', c: '#7a4b2c' },
    甘寧: { face: 'oval', eye: 'fierce', brow: 'sharp', beard: 'short', hat: 'feather', wear: 'half', prop: 'bells', tone: '#c18a5f', c: '#2f6f8d', scar: 1 },
    張昭: { face: 'long', eye: 'narrow', brow: 'old', beard: 'white', hair: '#dcd8cf', hat: 'official', wear: 'robe', c: '#3a4a66' },
    趙雲: { face: 'oval', eye: 'sharp', brow: 'sharp', hat: 'silverdragon', wear: 'silver', c: '#2f5f8f', tone: '#f0d0b0', prop: 'whitespear' },
    糜竺: { face: 'round', eye: 'smile', brow: 'soft', beard: 'mustache', hat: 'cap', wear: 'robe', c: '#8c5a7a', prop: 'coin' },
    呂布: { face: 'oval', eye: 'tyrant', brow: 'tyrant', hat: 'warpheasant', wear: 'beast', c: '#a02430', tone: '#e2b48c', prop: 'skyhalberd', grim: 1 },
    陳宮: { face: 'long', eye: 'narrow', brow: 'thin', beard: 'goatee', hat: 'cap', wear: 'robe', c: '#465a4d' },
    張郃: { face: 'slim', eye: 'narrow', brow: 'thin', beard: 'mustache', hat: 'silver', wear: 'scale', c: '#5b7b9a' },
    審配: { face: 'square', eye: 'glare', brow: 'thick', beard: 'full', hair: '#5b5650', hat: 'official', wear: 'plate', c: '#6b5a2b' },
    孟獲: { face: 'broad', eye: 'wide', brow: 'thick', beard: 'wild', hat: 'tusk', wear: 'fur', c: '#6a5b2a', tone: '#a8704a', paint: '#e8e0c8' },
    祝融: { face: 'heart', eye: 'fierce', brow: 'sharp', hat: 'flamecrown', hair: '#7a2a1c', wear: 'half', c: '#a8432a', tone: '#b97f55', fem: 1, paint: '#e0502f', prop: 'flame' },
    馬超: { face: 'slim', eye: 'glare', brow: 'sharp', hat: 'lion', wear: 'plate', c: '#dfe3e6', prop: 'spear', tone: '#f0d0b0' },
    馬岱: { face: 'oval', eye: 'calm', brow: 'thick', beard: 'short', hat: 'furhat', wear: 'fur', c: '#6f5b45', tone: '#d3a076' },
    公孫瓚: { face: 'square', eye: 'fierce', brow: 'sharp', beard: 'mustache', hat: 'silver', wear: 'cloak', c: '#e3e5e4' },
    田豫: { face: 'oval', eye: 'calm', brow: 'soft', beard: 'short', hat: 'furhat', wear: 'scale', c: '#50687a' },
    黃忠: { face: 'square', eye: 'fierce', brow: 'old', beard: 'white', hair: '#e2ded5', hat: 'goldhelm', wear: 'scale', c: '#a0702a', prop: 'bow', tone: '#d5a17b' },
    龐統: { face: 'round', eye: 'smile', brow: 'thick', beard: 'bristle', hat: 'straw', wear: 'robe', c: '#5b5a3c', tone: '#bd8b66' },
    司馬懿: { face: 'long', eye: 'phoenix', brow: 'sharp', beard: 'goatee', hair: '#4e4b50', hat: 'official', wear: 'cloak', c: '#3d3357', tone: '#e4c8ae' },
    貂蟬: { face: 'heart', eye: 'doe', brow: 'thin', hat: 'blossom', wear: 'silk', c: '#c2607d', fem: 1, tone: '#f8dfcd' },
    孫尚香: { face: 'heart', eye: 'wide', brow: 'sharp', hat: 'ponytail', hair: '#3a2320', wear: 'half', c: '#b8453c', fem: 1, tone: '#f0cba8', prop: 'bow' },
    華佗: { face: 'long', eye: 'smile', brow: 'old', beard: 'white', hair: '#ece9e2', hat: 'wrap', wear: 'robe', c: '#7a8b6a', prop: 'gourd', tone: '#ddb08c' },
  };
  const mix = (hex, k) => '#' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0'); }).join('');
  const p = (d, fill, extra) => `<path d="${d}" fill="${fill}" ${extra || ''}/>`;
  const l = (d, col, w, extra) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra || ''}/>`;
  const GOLD = '#d9b258', INK = '#1a1213', STEEL = '#6d7480';
  const FACE = { lord: [25, 23, 81], oval: [23.5, 19, 77], long: [22, 17.5, 82], square: [25, 24, 78], broad: [28, 27, 79], round: [27, 25, 76], slim: [21.5, 15.5, 78.5], heart: [22.5, 14, 76] };

  // 身後的兵器與器物
  // 左右對稱：以 x=50 為軸，座標為距中軸的距離
  const both = fn => [-1, 1].map(m => `<g transform="translate(50 0) scale(${m} 1)">${fn(m)}</g>`).join('');
  const edge = w => `stroke="${INK}" stroke-width="${w || .7}"`, BR = 'stroke="#6e4d15" stroke-width=".8"';
  const BACK = {
    moonblade: () => '<circle cx="34" cy="26" r="31" fill="#f4e7b4" opacity=".28"/><circle cx="34" cy="26" r="24" fill="#f8efcb" opacity=".3"/>' + l('M94 112L84 30', '#5e1f1a', 3.600)
      + p('M80 36Q58 22 66 -12Q70 6 84 10L88 2L91 12Q100 18 96 32Q90 28 88 38Z', '#d3dde0', edge(.9)) + p('M80 32Q63 20 67 -4Q71 12 85 16Z', '#f7fbfb') + p('M78 38Q84 32 91 37L89 45Q84 41 80 45Z', GOLD, BR) + p('M81 44Q74 54 80 64Q82 56 86 62Q86 52 87 44Z', '#c2352c'),
    thunder: () => [['M12 -14L4 14L12 13L2 44L20 8L12 9L20 -14Z', .9], ['M34 -14L30 0L35 -1L30 14L41 -5L36 -4L40 -14Z', .55]].map(([d, a]) => p(d, '#ffe9a0', `opacity="${a}" stroke="#fff" stroke-width=".6"`)).join('') + l('M98 112L88 40', '#241a17', 4)
      + p('M84 42Q74 33 83 25Q91 19 83 11Q77 4 87 -13Q97 -1 92 9Q88 16 94 23Q100 32 92 41Z', '#d2dadf', edge(.9)) + l('M88 38Q82 32 88 26Q95 19 88 11Q84 4 87 -7', '#76838c', 1.200) + p('M82 41L95 39L96 45L83 47Z', GOLD, BR),
    whitespear: () => l('M-2 14Q30 -2 62 -10M0 30Q20 18 34 14M70 -4Q92 4 102 16M4 48Q10 42 18 40', '#fff', 1.500, 'opacity=".5"') + `<g transform="rotate(9 14 60)">${l('M12 114V22', '#e9e2d0', 3.200)}${p('M7 22Q8 4 12 -12Q16 4 17 22L12 27Z', '#eef4f7', edge(.8))}${l('M12 -6V20', '#8d9ca8', 1)}${p('M8 26H16L20 46L15 42L12 50L9 42L4 46Z', '#cf2f2f', edge(.5))}<rect x="8.500" y="23" width="7" height="4.500" rx="1.500" fill="${GOLD}"/></g>`,
    stars: () => `<g opacity=".7"><circle cx="50" cy="38" r="47" fill="none" stroke="#f3e6b0" stroke-width="1"/><circle cx="50" cy="38" r="38" fill="none" stroke="#f3e6b0" stroke-width=".8"/>${[7, 5, 3, 1, 0, 2, 4, 6].map((b, i) => `<g transform="rotate(${i * 45} 50 38)">${[0, 1, 2].map(k => b >> k & 1 ? `<rect x="43" y="${-7.500 + k * 2.500}" width="14" height="1.300" fill="#f3e6b0"/>` : `<rect x="43" y="${-7.500 + k * 2.500}" width="6" height="1.300" fill="#f3e6b0"/><rect x="51" y="${-7.500 + k * 2.500}" width="6" height="1.300" fill="#f3e6b0"/>`).join('')}</g>`).join('')}</g>`
      + l('M6 -4L15 3L13 14L4 13', '#fff', .6) + [[6, -4], [15, 3], [13, 14], [4, 13], [88, -6], [95, 6], [92, 20]].map(([x, y]) => p(`M${x} ${y - 3}L${x + .8} ${y - .8}L${x + 3} ${y}L${x + .8} ${y + .8}L${x} ${y + 3}L${x - .8} ${y + .8}L${x - 3} ${y}L${x - .8} ${y - .8}Z`, '#fff')).join(''),
    skyhalberd: () => p('M-4 96Q-2 60 8 46Q7 60 14 62Q12 44 24 30Q21 54 30 70L20 100ZM104 96Q102 60 92 46Q93 60 86 62Q88 44 76 30Q79 54 70 70L80 100Z', '#b3262b', 'opacity=".75"') + `<g transform="rotate(7 88 60)">${l('M88 116V18', '#2a1c1e', 3.800)}${p('M83 20L88 -13L93 20Z', '#e3eaed', edge(.9))}${l('M88 -6V18', '#83919b', 1)}${p('M84 22Q66 16 66 34Q66 48 82 46Q73 40 74 34Q75 28 84 30Z', '#cfd8dc', edge(.9))}${p('M92 22Q102 20 104 32Q102 44 94 45Q98 38 97 33Q97 29 92 30Z', '#b4bfc5', edge(.9))}<rect x="83.500" y="19" width="9" height="4" fill="${GOLD}"/>${p('M84 46H92L95 64L90 59L88 66L85 59L81 64Z', '#d5a83c', edge(.5))}</g>`,
    redcliff: () => p('M-4 82Q-4 40 6 24Q6 40 13 40Q9 18 22 2Q20 24 28 34Q34 52 24 84Z', '#e2561f', 'opacity=".92"') + p('M-2 82Q0 56 8 44Q10 56 16 54Q15 40 21 30Q22 46 26 54Q27 68 20 84Z', '#ffc64f', 'opacity=".9"') + p('M104 82Q104 44 95 30Q95 44 88 44Q91 24 80 10Q82 30 73 40Q68 56 76 84Z', '#e2561f', 'opacity=".92"') + p('M102 82Q101 60 93 50Q91 60 85 58Q86 46 80 38Q79 52 75 58Q74 70 80 84Z', '#ffc64f', 'opacity=".9"')
      + [[36, -4], [68, -8], [60, 1], [30, -10], [86, -2], [8, 6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.300" fill="#ffd97a"/>`).join('') + p('M0 70H22L18 78H4ZM10 70V52L20 66H11ZM78 70H100L96 78H82ZM88 70V54L79 66H87Z', '#241519'),
    waves: () => p('M-4 44Q6 18 24 20Q38 24 32 38Q26 30 18 34Q8 42 16 56Q22 70 30 74V112H-4Z', '#1c6d92', `stroke="${INK}" stroke-width=".7"`) + p('M104 52Q96 24 78 26Q64 30 70 44Q76 36 84 41Q92 50 84 62Q78 74 70 78V112H104Z', '#17597b', `stroke="${INK}" stroke-width=".7"`)
      + l('M0 48Q8 24 24 25M4 60Q8 40 20 37M8 76Q6 60 14 50M100 56Q92 30 78 31M96 68Q94 46 82 43M92 82Q96 66 88 56', '#a9e0ea', 1.4) + [[34, 14], [28, 9], [40, 20], [66, 20], [74, 14], [61, 13]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.3 : 2}" fill="#e3f6f8"/>`).join(''),
    twin: () => [-1, 1].map(m => `<g transform="translate(50 0) scale(${m} 1) translate(-3 0) rotate(15 38 60)">${p('M35 66V116H41V66Z', '#245238', `stroke="${INK}" stroke-width=".7"`)}<rect x="35.300" y="36" width="5.400" height="22" rx="2" fill="#1e3a2a" stroke="${INK}" stroke-width=".6"/>${l('M35.500 41L40.500 44M35.500 46L40.500 49M35.500 51L40.500 54', GOLD, 1)}<circle cx="38" cy="33" r="4.200" fill="#d8efe0" stroke="${GOLD}" stroke-width="1.300"/>${p('M28 58Q38 53 48 58L46 64Q38 60 30 64Z', GOLD, 'stroke="#6e4d15" stroke-width=".7"')}</g>`).join('')
      + '<circle cx="50" cy="38" r="45" fill="#fff0b0" opacity=".16"/><circle cx="50" cy="38" r="35" fill="#fff0b0" opacity=".16"/>',
    banners: () => [-1, 1].map(m => `<g transform="translate(50 0) scale(${m} 1)">${l('M41 112V-12', '#5a2f1a', 2.4)}${p('M41 -9Q24 -13 17 -5Q24 6 16 16Q24 26 18 40Q30 34 41 38Z', '#a3271f', `stroke="${INK}" stroke-width=".7"`)}${l('M37 -5Q27 -8 21 -3M37 34Q30 31 23 34', '#f0cf74', 1.300)}${p('M41 -14L44 -9L41 -5L38 -9Z', GOLD)}</g>`).join(''),
    sword: () => [-62, -40, -20, 20, 40, 62].map(a => p('M50 44L45.5 -40L54.5 -40Z', '#ffb648', `opacity=".17" transform="rotate(${a} 50 44)"`)).join('') + p('M-4 86Q-2 56 8 40Q8 54 14 58Q14 40 24 28Q20 52 28 66L18 96ZM104 86Q102 56 92 40Q92 54 86 58Q86 40 76 28Q80 52 72 66L82 96Z', '#e8622a', 'opacity=".6"')
      + `<g transform="rotate(24 84 60)">${p('M80.500 66V120H87.500V66Z', '#4a1a1a', `stroke="${INK}" stroke-width=".7"`)}<rect x="81" y="38" width="6" height="22" rx="2" fill="#3a1614" stroke="${INK}" stroke-width=".6"/>${l('M81 43L87 46M81 48L87 51M81 53L87 56', GOLD, 1)}<circle cx="84" cy="35" r="4.600" fill="${GOLD}" stroke="#6e4d15" stroke-width=".7"/><circle cx="84" cy="35" r="1.800" fill="#b3202a"/>${p('M72 59Q84 54 96 59L94 66Q84 62 74 66Z', GOLD, 'stroke="#6e4d15" stroke-width=".7"')}</g>`,
    blade: () => l('M88 112L78 20', '#5a3b26', 3) + p('M74 24Q70 4 82 -4Q88 12 82 24Z', '#c9d0d6', `stroke="${INK}"`),
    halberds: () => [[8, 1], [92, -1]].map(([x, m]) => l(`M${x} 112L${x + m * 4} 14`, '#4d3322', 3.4) + p(`M${x + m * 4 - 3} 18L${x + m * 4} -2L${x + m * 4 + 3} 18Z`, '#c9d0d6') + p(`M${x + m * 4} 20Q${x + m * 20} 16 ${x + m * 16} 36Q${x + m * 12} 28 ${x + m * 4} 30Z`, '#aeb6bd')).join(''),
    crescent: () => l('M91 112L84 26', '#7a2c22', 3.2) + p('M80 32Q60 18 72 -6Q76 14 92 16Q94 28 84 34Z', '#d5dce0', `stroke="${INK}" stroke-width=".8"`) + p('M81 33L89 32L88 39L83 40Z', GOLD),
    snake: () => l('M90 112L85 34', '#3d2a20', 3.2) + p('M82 34Q74 26 83 19Q91 13 84 6Q80 2 85 -8Q93 0 90 8Q86 15 90 21Q94 29 88 35Z', '#c4ccd2', `stroke="${INK}" stroke-width=".8"`),
    spear: () => l('M10 112L17 22', '#e3dccb', 2.8) + p('M12 24L18.5 -4L22 25Z', '#e6ecf0', `stroke="${INK}" stroke-width=".7"`) + p('M12 24Q6 34 9 42Q14 36 17 38Q22 34 22 25Z', '#b83a34'),
    ji: () => l('M92 112L85 20', '#3a2a2a', 3.2) + p('M82 22L83 -8L89 21Z', '#dbe2e6', `stroke="${INK}" stroke-width=".7"`) + p('M83 24Q64 20 66 42Q72 32 84 34Z', '#c2cad0', `stroke="${INK}" stroke-width=".7"`) + p('M88 24Q99 26 97 40Q94 33 88 33Z', '#aab3ba'),
    bow: () => l('M94 8Q70 50 98 108', '#6b3f22', 3.6) + l('M94 8L98 108', '#e8e0cc', .8) + [80, 85, 90].map((x, i) => l(`M${x - 72} 90L${x - 66} ${26 + i * 3}`, '#8b6a42', 1.4) + p(`M${x - 68} ${24 + i * 3}l5 -2l0 10l-5 3z`, ['#c4503f', '#e9e2cf', '#4a6a78'][i])).join(''),
    flame: () => p('M4 72Q-4 50 8 34Q8 46 15 42Q10 26 22 14Q19 32 27 42Q30 58 18 76Z', '#e0602a', 'opacity=".85"') + p('M8 72Q4 56 13 46Q15 54 20 50Q24 62 16 74Z', '#f7c04c', 'opacity=".9"') + p('M96 66Q104 46 92 32Q92 42 85 38Q88 54 80 60Z', '#e0602a', 'opacity=".7"'),
  };
  // 身前的器物
  const FRONT = {
    // 羽扇
    stars: () => `<g transform="translate(77 107) rotate(-6)">${[-66, -48, -30, -12, 6, 24, 42].map((a, i) => `<g transform="rotate(${a})">${p('M0 0Q-8.500 -16 0 -35Q8.500 -16 0 0Z', i % 2 ? '#fffdf5' : '#e9e6da', 'stroke="#8f8a7c" stroke-width=".7"')}${p('M-3.600 -25Q0 -37 3.600 -25Q0 -28 -3.600 -25Z', '#4b5a63')}${l('M0 -3V-28', '#b5af9e', .7)}</g>`).join('')}${p('M-7 -3Q0 -13 7 -3L3 4H-3Z', '#7a4a22', BR)}<circle cy="-3" r="2.200" fill="#3f9d7c"/></g>`,
    fan: () => l('M80 108L76 92', '#8a6a3a', 3) + [-52, -34, -16, 2, 20, 38].map((a, i) => `<g transform="rotate(${a} 76 94)">${p('M76 94Q66 78 76 62Q86 78 76 94Z', i % 2 ? '#fbfaf3' : '#e6e4d8', 'stroke="#8f8b7c" stroke-width=".7"')}${l('M76 93V68', '#a8a38f', .7)}</g>`).join('') + `<circle cx="76" cy="94" r="4" fill="${GOLD}"/>`,
    scroll: () => `<g transform="rotate(-12 74 98)"><rect x="56" y="90" width="38" height="17" fill="#d9c08a" stroke="#6b4c25"/>${[61, 66, 71, 76, 81, 86].map(x => l(`M${x} 90V107`, '#8f6d3a', .9)).join('')}${l('M56 95H94M56 102H94', '#8a3b2a', 1)}</g>`,
    cup: () => p('M68 92H86L82 103H72Z', '#7fa39a', `stroke="${INK}" stroke-width=".7"`) + `<ellipse cx="77" cy="92" rx="9" ry="2.4" fill="#d8efe6"/>`,
    zither: () => `<g transform="rotate(-14 70 100)"><rect x="40" y="96" width="66" height="13" rx="3" fill="#5a2f1e" stroke="${GOLD}"/>${[99, 101.5, 104, 106].map(y => l(`M43 ${y}H103`, '#e6d9b8', .5)).join('')}</g>`,
    gear: () => `<g transform="translate(80 95)">${[0, 45, 90, 135].map(a => `<rect x="-2.6" y="-14" width="5.2" height="28" fill="#a87b34" transform="rotate(${a})"/>`).join('')}<circle r="10.4" fill="#c29545" stroke="#5c3f18"/><circle r="4" fill="#4a3216"/></g>`,
    bells: () => [[30, 95], [40, 99], [50, 101], [60, 99], [70, 95]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.7" fill="#e3b94f" stroke="#6e4d15" stroke-width=".8"/>${l(`M${x - 2} ${y + 1}h4`, '#6e4d15', .9)}`).join(''),
    coin: () => [[74, 98], [83, 94], [80, 103]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#d9a93f" stroke="#73500f"/><rect x="${x - 1.8}" y="${y - 1.8}" width="3.6" height="3.6" fill="#73500f"/>`).join(''),
    gourd: () => `<circle cx="80" cy="99" r="9.5" fill="#c08434" stroke="#5d3a11"/><circle cx="80" cy="85" r="6" fill="#cf9544" stroke="#5d3a11"/>` + p('M78 80V75H82V80Z', '#5d3a11') + l('M74 90Q80 93 86 90', '#a6342b', 2),
  };

  function wear(o, c, dark) {
    const lite = mix(c, .35), body = 'M0 112Q3 87 34 80L50 91L66 80Q97 87 100 112Z';
    const scales = () => { let s = ''; for (let y = 0; y < 4; y++) for (let x = 0; x < 12; x++) s += p(`M${4 + x * 8 - (y % 2) * 4} ${87 + y * 6.4}h7.4v4q-3.7 4.4 -7.4 0z`, (x + y) % 3 ? '#565c68' : '#6c7380'); return s; };
    const pads = m => p('M-2 108Q-2 84 24 80Q31 88 29 98Q12 98 6 110Z', c, `stroke="${m}" stroke-width="1.5"`) + p('M102 108Q102 84 76 80Q69 88 71 98Q88 98 94 110Z', dark, `stroke="${m}" stroke-width="1.5"`) + l('M3 100Q8 90 25 87M97 100Q92 90 75 87', lite, 1, 'opacity=".7"');
    const lapel = (a, b) => p('M33 80L56 112H45L25 84Z', a) + p('M67 80L46 112H57L75 84Z', b) + l('M33 80L56 112M67 80L51 103', INK, .8, 'opacity=".5"');
    const folds = l('M14 112Q16 98 24 90M86 112Q84 98 76 90M8 112Q8 102 13 95M92 112Q92 102 87 95', INK, .9, 'opacity=".45"');
    const fur = col => { let s = ''; for (let i = 0; i < 15; i++) { const x = 6 + i * 6.3, y = 95 - Math.sin(i / 14 * Math.PI) * 11; s += p(`M${x - 6} ${y - 4}L${x - 3} ${y + 11}L${x} ${y + 3}L${x + 2} ${y + 13}L${x + 6} ${y - 4}Z`, i % 2 ? col : mix(col, -.22)); } return s; };
    switch (o.wear) {
      case 'scale': return p(body, '#3d414b') + `<g clip-path="url(#b@@)">${scales()}</g>` + pads(GOLD) + `<circle cx="50" cy="99" r="6" fill="${GOLD}" stroke="#6e5118"/><circle cx="50" cy="99" r="3" fill="${c}"/>`;
      case 'plate': return p(body, '#8b949f') + p('M22 86Q36 100 48 98V112H12Z', '#a7b0ba') + p('M78 86Q64 100 52 98V112H88Z', '#6b7480') + pads('#e4e8ec') + l('M50 92V112', '#4b525c', 1.4) + l('M36 84Q50 98 64 84', GOLD, 2.6);
      case 'cloak': return p(body, dark) + lapel(lite, c) + p('M-2 112Q-4 82 30 77L38 84Q20 92 16 112Z', c, `stroke="${GOLD}" stroke-width="1.4"`) + p('M102 112Q104 82 70 77L62 84Q80 92 84 112Z', mix(c, -.25), `stroke="${GOLD}" stroke-width="1.4"`) + `<circle cx="29" cy="84" r="3.6" fill="${GOLD}"/><circle cx="71" cy="84" r="3.6" fill="${GOLD}"/>`;
      case 'azure': { // 青龍戰袍，右肩鐵甲
        const dragon = l('M10 108Q4 96 14 92Q26 89 24 98Q21 104 17 99', GOLD, 2.200) + l('M7 100L3 98M9 94L6 90M16 91L16 87M23 92L27 89', GOLD, 1.200);
        return p(body, c) + folds + p('M32 80L50 106L68 80L75 84L56 112H44L25 84Z', '#e8dcb2', `stroke="${GOLD}" stroke-width="1.200"`) + dragon + p('M104 112Q106 82 76 78Q66 84 68 92Q84 92 88 112Z', '#4d5a5c', `stroke="${GOLD}" stroke-width="1.600"`)
          + l('M72 86Q90 86 97 106M80 81Q98 86 102 100', '#94a5a5', 1) + p('M78 84Q86 80 92 88Q90 97 84 97Q77 94 78 84Z', GOLD, BR) + p('M80.500 87L84 89L82 91ZM90 88L86.500 89.500L88.500 91.500Z', '#7c1218') + l('M82 94H88', '#6e4d15', 1);
      }
      case 'leopard': { // 豹皮披肩、鐵甲
        const spots = [[8, 98], [14, 90], [20, 98], [24, 86], [12, 106], [4, 108], [27, 94], [17, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.100" fill="#7a4a1e" stroke="#1d1310" stroke-width="1.300" stroke-dasharray="2.600 1.300"/>`).join('');
        const side = p('M-6 112Q-8 84 12 77L32 76Q36 88 27 96L30 101L23 101L25 108L18 105L17 114Z', '#d9a24e', edge(.9)) + spots;
        return p(body, '#2e2a2d') + `<g clip-path="url(#b@@)">${scales()}</g>` + p('M34 80L50 98L66 80L72 86L50 112L28 86Z', c, `stroke="${INK}" stroke-width=".7"`) + `<g>${side}</g><g transform="matrix(-1 0 0 1 100 0)">${side}</g>`;
      }
      case 'silver': // 銀甲白袍
        return p(body, '#dfe7ee') + p('M-6 112Q-6 92 10 84L22 112ZM106 112Q106 92 90 84L78 112Z', '#f8fafb', 'stroke="#9fb0bf" stroke-width=".8"') + `<g clip-path="url(#b@@)">${Array.from({ length: 24 }, (_, i) => p(`M${30 + (i % 6) * 6.700} ${90 + Math.floor(i / 6) * 6}h6.200v3.500q-3.100 4 -6.200 0z`, i % 2 ? '#c3d0da' : '#eef4f8', 'stroke="#8799a8" stroke-width=".4"')).join('')}</g>`
          + p('M32 79Q50 98 68 79L73 84Q50 108 27 84Z', c, 'stroke="#eef4f8" stroke-width="1.300"') + both(() => p('M52 104Q52 80 28 77Q19 83 20 92Q36 90 42 108Z', '#e6eef4', 'stroke="#71869a" stroke-width="1.100"') + p('M48 95Q46 84 32 81Q40 88 40 97Z', '#a9bccb') + l('M24 88Q38 86 45 103', '#fff', 1.300) + `<circle cx="28" cy="84" r="2.800" fill="${c}" stroke="#fff" stroke-width=".9"/>`)
          + `<circle cx="50" cy="104" r="5" fill="#f7fbfd" stroke="#71869a"/><circle cx="50" cy="104" r="2.600" fill="${c}"/>`;
      case 'sage': // 鶴氅
        return p(body, c) + folds + lapel('#2f4b5c', '#24394a') + l('M29 82L48 112M71 82L52 112', GOLD, 1) + both(() => [[46, 88, 18], [40, 85, 8], [51, 95, 26], [34, 82, 0]].map(([x, y, a]) => `<g transform="rotate(${-a} ${x} ${y})">${p(`M${x - 4} ${y - 3}Q${x} ${y - 7} ${x + 4} ${y - 3}Q${x + 4} ${y + 12} ${x} ${y + 18}Q${x - 4} ${y + 12} ${x - 4} ${y - 3}Z`, '#fbfaf4', 'stroke="#9a968a" stroke-width=".7"')}${p(`M${x - 3} ${y + 10}Q${x} ${y + 7} ${x + 3} ${y + 10}Q${x + 2} ${y + 15} ${x} ${y + 18}Q${x - 2} ${y + 15} ${x - 3} ${y + 10}Z`, '#2d3438')}</g>`).join(''));
      case 'beast': { // 獸面吞肩、紅錦百花袍
        const pad = p('M-6 112Q-9 82 10 76Q30 73 34 88Q32 102 20 112Z', '#3a2d33', `stroke="${GOLD}" stroke-width="1.700"`) + p('M2 82Q-7 70 1 61Q4 71 13 76ZM22 76Q26 66 34 64Q33 75 28 81Z', '#e8dfc8', edge(.7)) + p('M5 86L13 90L11 94Q5 93 5 86ZM26 85L18 90L20 94Q26 92 26 85Z', '#ff5a3c') + p('M4 100Q15 94 27 100L24 105L21 101L18 107L15 102L12 107L9 101L6 105Z', '#f3ead2', edge(.6)) + l('M4 84Q9 81 14 87M27 83Q22 81 17 87', GOLD, 1.500);
        return p(body, c) + `<g clip-path="url(#b@@)">${[[40, 108], [60, 108], [50, 111]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.400" fill="#f0c862"/><circle cx="${x}" cy="${y}" r="1" fill="#fff"/>`).join('')}</g>` + p('M31 79L50 100L69 79L76 85L50 112L24 85Z', '#2b2529', `stroke="${GOLD}" stroke-width="1.500"`) + p('M43 97L50 91L57 97L54 106L50 109L46 106Z', GOLD, BR) + '<path d="M46 98l3 1.500-1.500 2zM54 98l-3 1.500 1.500 2z" fill="#a01722"/>' + `<g>${pad}</g><g transform="matrix(-1 0 0 1 100 0)">${pad}</g>`;
      }
      case 'admiral': // 都督：金緣銀甲、赤披風
        return p(body, '#5d6b78') + `<g clip-path="url(#b@@)">${scales()}</g>` + p('M33 80Q50 99 67 80L72 85Q50 110 28 85Z', '#f6efe2', 'stroke="#b9a988" stroke-width=".7"') + both(m => p('M58 112Q60 84 34 77L22 80Q18 86 22 92Q38 94 38 112Z', c, `stroke="${GOLD}" stroke-width="1.700"`) + l('M44 88Q52 96 52 110M34 84Q46 92 45 110', mix(c, -.4), 1.200) + `<circle cx="25" cy="86" r="4.200" fill="${GOLD}" ${BR}/><circle cx="25" cy="86" r="2" fill="#3aa58c"/>`) + l('M26 88Q50 108 74 88', GOLD, 1.400);
      case 'tiger': {
        // 虎首肩甲、鱗甲與浪紋戰袍
        const pad = p('M-5 112Q-8 86 8 79Q26 74 33 88Q32 102 20 112Z', '#d8953a', `stroke="${INK}" stroke-width=".9"`) + p('M0 84L1 72L10 78ZM19 77L27 70L30 82Z', '#d8953a', `stroke="${INK}" stroke-width=".9"`) + l('M13 80V87M8 81L10 87M18 80L16 87M-2 94L4 95M-2 100L4 100M30 92L25 94M30 98L25 98', INK, 1.700) + p('M4 91L12 94L10 97Q5 97 4 91ZM25 90L17 94L19 97Q24 96 25 90Z', '#e9f7b0', `stroke="${INK}" stroke-width=".7"`) + p('M12 99H18L15 102.500Z', INK) + p('M7 105Q15 101 23 105L20 112H10Z', '#fff3dc', `stroke="${INK}" stroke-width=".7"`);
        return p(body, '#2f4a5c') + `<g clip-path="url(#b@@)">${scales()}</g>` + p('M33 81Q50 101 67 81L72 87Q50 112 28 87Z', c, `stroke="${GOLD}" stroke-width="1.400"`) + `<g>${pad}</g><g transform="matrix(-1 0 0 1 100 0)">${pad}</g>`;
      }
      case 'royal': return p(body, c) + folds + p('M30 80L50 104L70 80L77 84L58 112H42L23 84Z', '#f0e3bd', `stroke="${GOLD}" stroke-width="1.300"`) + l('M36 84L50 101L64 84', c, 1.300) + [-1, 1].map(m => `<g transform="translate(50 0) scale(${m} 1)">${p('M54 112Q56 86 30 79Q23 84 25 92Q40 92 44 112Z', mix(c, -.3), `stroke="${GOLD}" stroke-width="1.700"`)}${l('M32 87Q40 86 41 92Q38 96 35 92M44 94Q50 97 49 104Q45 106 45 101', GOLD, 1.300)}<circle cx="27" cy="87" r="3.200" fill="#d8efe0" stroke="${GOLD}" stroke-width="1.200"/></g>`).join('');
      case 'brocade': {
        const flower = (x, y, r) => [0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="${x}" cy="${y - r}" rx="${r * .5}" ry="${r * .75}" fill="#f0cf74" transform="rotate(${a} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${r * .45}" fill="#fff0c0"/>`;
        return p(body, '#b98a2a') + `<g clip-path="url(#b@@)">${Array.from({ length: 28 }, (_, i) => p(`M${32 + (i % 7) * 5.400} ${90 + Math.floor(i / 7) * 6}h5v4q-2.500 3 -5 0z`, i % 2 ? '#e2b950' : '#c6982f')).join('')}</g>` + `<circle cx="50" cy="102" r="6.500" fill="#fff0c0" stroke="#6e4d15"/><circle cx="50" cy="102" r="3.500" fill="#2f7f6a"/>`
          + [-1, 1].map(m => `<g transform="translate(50 0) scale(${m} 1)">${p('M55 112Q57 84 30 77Q20 83 19 90Q31 94 32 112Z', c, `stroke="${GOLD}" stroke-width="1.700"`)}${flower(39, 95, 3.600)}${flower(29, 86, 2.300)}${flower(48, 106, 2.500)}</g>`).join('') + p('M29 78Q50 98 71 78L74 84Q50 107 26 84Z', '#f3ead8', 'stroke="#a08a63" stroke-width=".7"') + l('M34 85L35 89M42 90L43 94M58 90L57 94M66 85L65 89', '#5b4a35', 1.500);
      }
      case 'warlord': {
        // 獸面肩甲、黑裘領、金紋胸甲
        const pad = `${p('M-4 112Q-6 84 12 79Q26 77 32 88Q30 100 20 112Z', '#2a2529', `stroke="${GOLD}" stroke-width="1.6"`)}${p('M4 84Q-4 76 0 68Q6 76 13 79ZM22 79Q24 72 31 70Q29 79 27 84Z', GOLD, 'stroke="#6e4d15" stroke-width=".6"')}${p('M4 92L13 95L12 99Q6 99 4 92ZM26 91L18 95L19 99Q25 98 26 91Z', '#ffcf5a')}${l('M15.500 91V100M10 106Q16 101 22 105M3 88Q9 86 13 91M27 87Q22 86 18 91', GOLD, 1.3)}`;
        return p(body, '#332c31') + p('M34 84L50 96L66 84L72 112H28Z', '#453a3d') + l('M50 97V112M38 92Q34 102 42 108Q47 103 43 98M62 92Q66 102 58 108Q53 103 57 98', GOLD, 1.5) + p('M-6 112Q-8 96 2 88L10 112ZM106 112Q108 96 98 88L90 112Z', c)
          + `<g>${pad}</g><g transform="matrix(-1 0 0 1 100 0)">${pad}</g>` + Array.from({ length: 13 }, (_, i) => { const k = i / 12, x = 21 + k * 58, y = 78 + Math.sin(k * Math.PI) * 13; return p(`M${x - 6} ${y - 4}L${x - 4} ${y + 9}L${x - 1} ${y + 4}L${x + 1} ${y + 11}L${x + 3} ${y + 4}L${x + 6} ${y + 8}L${x + 6} ${y - 4}Z`, i % 2 ? '#1b171a' : '#383036'); }).join('');
      }
      case 'fur': return p(body, c) + folds + fur('#7c6248');
      case 'crane': return p(body, c) + folds + lapel('#4b6675', '#38505d') + [12, 20, 80, 88].map(x => l(`M${x} 112Q${x + 1} 102 ${x + 4} 95`, '#8f9a98', 1.4)).join('') + p('M0 112Q2 96 12 92L10 112ZM100 112Q98 96 88 92L90 112Z', '#2b3338');
      case 'half': return p(body, c) + folds + lapel(mix(c, .55), mix(c, .4)) + p('M102 108Q102 84 76 80Q69 88 71 98Q88 98 94 110Z', '#5b626d', `stroke="${GOLD}" stroke-width="1.5"`) + l('M74 90Q88 90 96 100M73 95Q86 95 93 105', '#9aa3ae', 1);
      case 'silk': return p(body, mix(c, .25)) + p('M30 80Q50 104 70 80L78 84Q52 118 22 84Z', '#fbe9e4') + p('M0 112Q4 88 22 84L34 112Z', c) + p('M100 112Q96 88 78 84L66 112Z', mix(c, -.18)) + [[12, 100], [22, 106], [86, 100], [78, 107]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fbd9dc"/>`).join('');
      default: return p(body, c) + folds + lapel(mix(c, .62), mix(c, .45));
    }
  }

  const hairCap = h => p('M24 46Q21 15 50 15Q79 15 76 46Q74 33 66 29Q50 23 34 29Q26 33 24 46Z', h) + l('M32 27Q40 18 50 17M68 27Q62 20 54 17M28 34Q31 25 38 21', mix(h, .28), .8, 'opacity=".7"');
  const helm = (m, rim) => p('M21 45Q18 10 50 9Q82 10 79 45L73 39Q50 29 27 39Z', m) + p('M50 9Q82 10 79 45L73 39Q63 34 55 33Z', INK, 'opacity=".28"') + l('M33 17Q26 25 25 36', '#fff', 1.6, 'opacity=".45"') + p('M20 46L27 38Q50 28 73 38L80 46L77 50Q50 35 23 50Z', rim, `stroke="${INK}" stroke-width=".6"`);
  const flaps = c => p('M20 46Q17 60 22 72L30 68Q27 58 28 47ZM80 46Q83 60 78 72L70 68Q73 58 72 47Z', c, `stroke="${INK}" stroke-width=".6"`) + l('M22 54l6-1M22 60l6-1M78 54l-6-1M78 60l-6-1', '#fff', .8, 'opacity=".35"');
  const knot = (h, c) => `<circle cx="50" cy="11" r="8" fill="${h}"/>` + p('M43 15H57L58 20H42Z', c);
  // [髮後層, 髮前層]
  const topknot = h => p('M50 17Q34 22 27 45Q27 31 35 24ZM50 17Q66 22 73 45Q73 31 65 24Z', h);
  const HAT = {
    dragoncap: (h, c) => [p('M72 16Q98 26 94 66Q86 48 70 36Z', mix(c, -.35), edge(.6)) + p('M22 40Q14 54 20 72L30 62Z', h), p('M21 42Q12 4 40 -2Q50 -8 62 -2Q88 4 79 42Q50 23 21 42Z', c, edge(.8)) + l('M28 28Q34 8 48 2M72 28Q66 8 54 2M36 25Q42 12 50 8Q58 12 64 25', mix(c, -.45), 1.200) + p('M21 43Q50 23 79 43L78 35Q50 15 22 35Z', GOLD, BR) + l('M27 36Q50 21 73 36', '#fff0b8', .8)
      + p('M50 33Q38 31 35 19L41 22Q39 12 45 7L47 13L50 3L53 13L55 7Q61 12 59 22L65 19Q62 31 50 33Z', '#edc65c', BR) + p('M42.500 21L48 23.500L45.500 25.500ZM57.500 21L52 23.500L54.500 25.500Z', '#7c1218') + '<circle cx="50" cy="29" r="2.300" fill="#c3202a" stroke="#fff0b8" stroke-width=".7"/>'],
    ironband: (h, c) => [p('M22 48L4 44L16 36L2 24L18 22L10 4L28 12L28 -8L41 6L50 -13L59 6L72 -8L72 12L90 4L82 22L98 24L84 36L96 44L78 48L74 72L66 60H34L26 72Z', h), hairCap(h) + l('M36 20L31 4M44 17L42 0M56 17L58 0M64 20L69 4', mix(h, .28), .9) + p('M21 41Q50 24 79 41L78 31Q50 14 22 31Z', '#34363c', edge(.8)) + l('M23 33Q50 17 77 33M22 39Q50 22 78 39', '#8d949e', .9) + [30, 40, 60, 70].map(x => `<circle cx="${x}" cy="${x === 40 || x === 60 ? 27.500 : 31}" r="1.700" fill="#c9d0d6" ${edge(.4)}/>`).join('') + p('M50 14L58 24L50 36L42 24Z', c, `stroke="${GOLD}" stroke-width="1.500"`)],
    silverdragon: (h, c) => [p('M50 6Q40 -8 50 -14Q78 -16 92 8Q98 26 88 46Q86 24 72 12Q60 4 50 10Z', '#fafcfd', 'stroke="#9fb0bf" stroke-width=".8"') + l('M54 -7Q78 -6 88 22M56 0Q74 2 84 26', '#c4d2dd', 1.100) + p('M26 42Q18 58 22 78L32 68ZM74 42Q82 58 78 78L68 68Z', h),
      helm('#d5e0e8', '#fbfdfe') + flaps('#b4c5d2') + both(() => p('M5 33Q19 31 26 17Q20 20 18 15Q14 22 10 20Q10 27 5 33Z', '#f7fbfd', 'stroke="#71869a" stroke-width=".8"') + l('M9 29Q17 27 21 20', '#8fb3cc', .9)) + p('M50 36L42 25L45 14L48 18L50 4L52 18L55 14L58 25Z', c, 'stroke="#f7fbfd" stroke-width="1.400"') + '<circle cx="50" cy="24" r="2.600" fill="#8fd3f0" stroke="#fff" stroke-width=".8"/>' + l('M33 16Q28 24 28 32', '#fff', 1.600)],
    lunjin: h => [p('M72 6Q94 24 86 66Q80 48 68 34Z', '#3b5564', edge(.6)) + p('M24 42Q17 60 22 80L31 70ZM76 42Q83 60 78 80L69 70Z', h), hairCap(h) + p('M25 31L28 -5Q50 -13 72 -5L75 31Q50 15 25 31Z', '#4d6b7c', edge(.8)) + [34, 42, 50, 58, 66].map(x => l(`M${x} ${-7 + Math.abs(x - 50) * .12}L${50 + (x - 50) * 1.1} ${20 + Math.abs(x - 50) * .28}`, '#2c414e', 1.400) + l(`M${x + 2} ${-7 + Math.abs(x - 50) * .12}L${52 + (x - 50) * 1.1} ${20 + Math.abs(x - 50) * .28}`, '#86a5b4', .6)).join('') + p('M24.500 33Q50 15 75.500 33L75 26Q50 8 25 26Z', '#f2eedd', 'stroke="#a49a7c" stroke-width=".7"') + `<rect x="45" y="11" width="10" height="11" rx="2" fill="#3f9d7c" stroke="${GOLD}" stroke-width="1.400"/>` + l('M48 14V19M52 14V19', '#c9f0df', .9)],
    warpheasant: (h, c) => [[-1, 1].map(m => { const d = `M${50 + m * 8} 6C${50 + m * 16} -22 ${50 + m * 44} -14 ${50 + m * 47} 34`; return l(d, '#3a2013', 4.600) + l(d, '#d79a45', 3.200) + `<path d="${d}" fill="none" stroke="#4a2412" stroke-width="3.200" stroke-dasharray="1.100 3.400"/>` + l(d, '#ffe9b0', .7); }).join('') + p('M25 42Q12 66 20 98L34 84L31 46ZM75 42Q88 66 80 98L66 84L69 46Z', h),
      hairCap(h) + topknot(h) + p('M27 30Q29 14 37 17L35 2L44 12L50 -9L56 12L65 2L63 17Q71 14 73 30Q50 15 27 30Z', '#7a3f8c', `stroke="${GOLD}" stroke-width="1.700"`) + p('M26 34Q50 18 74 34L73 28Q50 12 27 28Z', GOLD, BR) + '<circle cx="50" cy="14" r="4.200" fill="#e0342f" stroke="#ffe39a" stroke-width="1.300"/><circle cx="48.700" cy="12.700" r="1.100" fill="#fff"/>' + p('M33 27Q26 38 29 54Q31 40 39 33ZM68 27Q74 38 72 52Q69 40 62 32Z', h)],
    jadecrown: (h, c) => [p('M26 40Q12 66 18 100L35 84L31 46ZM74 40Q88 66 82 100L65 84L69 46Z', h) + p('M58 4Q82 -4 96 14Q90 14 88 24Q78 8 60 10ZM57 7Q76 8 84 34Q74 24 58 13Z', c, edge(.5)),
      hairCap(h) + topknot(h) + `<ellipse cx="50" cy="3" rx="9" ry="10" fill="${h}"/>` + p('M36 17Q36 3 43 6L50 -8L57 6Q64 3 64 17Q50 9 36 17Z', '#f2f6f1', `stroke="${GOLD}" stroke-width="1.500"`) + '<ellipse cx="50" cy="6.500" rx="3" ry="4" fill="#3aa58c" stroke="#fff" stroke-width=".6"/>' + l('M27 9L73 5', GOLD, 2.200) + '<circle cx="27" cy="9" r="2.400" fill="#3aa58c"/>' + p('M36 25Q25 36 28 56Q31 42 42 33Z', h) + p('M66 26Q74 36 73 50Q69 40 61 31Z', h) + l('M33 32Q29 40 29 48', mix(h, .3), .8)],
    tide: (h, c) => [p('M24 40Q14 58 20 82L31 72L30 46ZM76 40Q86 58 80 82L69 72L70 46Z', h) + p('M46 6Q42 -8 50 -13Q58 -8 54 6Z', '#e9f4f5', 'stroke="#6f96a3" stroke-width=".7"'),
      helm('#1d5674', GOLD) + flaps('#17465f') + p('M50 34Q34 32 27 18Q24 6 34 0Q30 12 40 14Q38 4 50 -5Q62 4 60 14Q70 12 66 0Q76 6 73 18Q66 32 50 34Z', '#dfb64f', 'stroke="#6e4d15" stroke-width="1"') + l('M31 14Q36 24 46 27M69 14Q64 24 54 27M44 12Q45 19 50 23Q55 19 56 12', '#8a621d', 1.100) + '<circle cx="50" cy="28" r="4.200" fill="#27a08c" stroke="#fff0b8" stroke-width="1.200"/><circle cx="48.800" cy="26.800" r="1.100" fill="#fff"/>'],
    mian: (h, c) => ['', hairCap(h) + p('M31 28L34 5H66L69 28Q50 18 31 28Z', '#1e2621', `stroke="${GOLD}" stroke-width="1.300"`) + p('M43 8H57L55 22H45Z', GOLD, 'stroke="#6e4d15" stroke-width=".7"') + `<circle cx="50" cy="14.500" r="3.400" fill="#cfeedd" stroke="#6e4d15" stroke-width=".7"/>` + p('M27 30Q50 18 73 30V25Q50 13 27 25Z', GOLD, 'stroke="#6e4d15" stroke-width=".6"') + p('M16 2L84 2L88 -6L12 -6Z', '#26302a', `stroke="${GOLD}" stroke-width="1.500"`)
      + [18, 24, 30, 70, 76, 82].map(x => l(`M${x} 2V${Math.abs(x - 50) > 28 ? 34 : 27}`, '#e9d9a0', .6) + Array.from({ length: Math.abs(x - 50) > 28 ? 6 : 5 }, (_, i) => `<circle cx="${x}" cy="${6 + i * 5.200}" r="1.700" fill="${['#f7f2e2', '#c23b35', '#4aa37a'][i % 3]}" stroke="#5a4a2a" stroke-width=".3"/>`).join('')).join('') + l('M24 40Q23 56 27 70M76 40Q77 56 73 70', '#c23b35', 1.300)],
    phoenixhelm: (h, c) => [[-1, 1].map(m => `<g transform="translate(50 0) scale(${m} 1)">${p('M20 28Q42 22 44 -10Q36 -2 32 -3Q32 4 26 4Q26 11 18 12Z', '#e9c25a', 'stroke="#6e4d15" stroke-width=".9"')}${l('M24 22Q36 14 41 -2M22 17Q30 12 33 2', '#94691f', 1)}</g>`).join('') + p('M50 8Q40 -6 50 -14Q60 -6 50 8Z', '#c8322a', `stroke="${INK}" stroke-width=".6"`),
      helm('#d0a03a', '#f7dd8c') + flaps('#b5842a') + l('M37 13Q31 22 31 32M63 13Q69 22 69 32', '#fff0b8', 1.300) + p('M50 36Q42 32 36 22Q44 24 46 20Q45 12 50 6Q55 12 54 20Q56 24 64 22Q58 32 50 36Z', '#fbe7a4', 'stroke="#7a541a" stroke-width=".9"') + p('M50 16L54 23L50 31L46 23Z', '#b3202a', 'stroke="#7a541a" stroke-width=".7"')],
    warcrown: (h, c) => [p('M24 40Q14 58 18 84L31 74L30 46ZM76 40Q86 58 82 84L69 74L70 46Z', h)
        + p('M50 2Q38 -4 44 -14Q56 -16 70 -10Q88 -2 91 24Q80 6 66 4Q58 2 52 6Z', '#b3202a', `stroke="${INK}" stroke-width=".6"`) + l('M50 -8Q72 -8 84 10M52 -2Q68 -2 76 5', '#e8584e', 1)
        + p('M29 24Q12 18 9 -8Q20 4 38 8ZM71 24Q88 18 91 -8Q80 4 62 8Z', GOLD, 'stroke="#6e4d15" stroke-width=".9"') + l('M14 1Q20 14 32 18M86 1Q80 14 68 18', '#fff0b8', .9),
      helm('#2b262b', GOLD) + flaps('#2b262b') + p('M46.500 34V8L50 0L53.500 8V34Z', GOLD, 'stroke="#6e4d15" stroke-width=".6"') + l('M36 14Q30 22 30 32M64 14Q70 22 70 32', GOLD, 1.2)
        + p('M34 40Q33 28 41 25Q45 30 50 27Q55 30 59 25Q67 28 66 40Q58 35 50 39Q42 35 34 40Z', '#e6bd5a', 'stroke="#5e3f0f" stroke-width=".9"') + p('M39 31L47 34L45 36.500Q40 35.500 39 31ZM61 31L53 34L55 36.500Q60 35.500 61 31Z', '#7c1218') + l('M48 30L50 33L52 30', '#5e3f0f', 1)],
    crown: (h, c) => ['', hairCap(h) + p('M38 20L41 4H59L62 20Q50 15 38 20Z', '#2b2024', `stroke="${GOLD}" stroke-width="1.3"`) + p('M30 5L70 1L72 5L31 9Z', GOLD) + `<circle cx="50" cy="12" r="3" fill="${c}"/>`],
    plume: (h, c) => [p('M50 10Q56 -12 84 -6Q96 6 90 26Q82 8 50 14Z', c), helm(STEEL, GOLD) + flaps(c) + p('M46 34L50 20L54 34Z', GOLD)],
    loose: h => [p('M22 44Q14 80 24 100L36 84L30 40ZM78 44Q88 78 76 98L66 82L70 40Z', h), hairCap(h) + p('M50 17Q30 24 25 60Q32 42 44 34Q40 44 41 47Q48 34 60 24Z', h)],
    bald: (h, c, t) => ['', p('M23 44Q21 32 26 27L29 40ZM77 44Q79 32 74 27L71 40Z', h, 'opacity=".55"') + l('M38 22Q46 18 54 19', '#fff', 2, 'opacity=".3"') + l('M40 32Q50 29 60 32M42 28Q50 25.500 58 28', mix(t, -.35), .9)],
    official: (h, c) => [p('M8 22Q22 16 34 20V25Q20 22 8 27ZM92 22Q78 16 66 20V25Q80 22 92 27Z', '#2a2527'), hairCap(h) + p('M29 28L33 9Q50 4 67 9L71 28Q50 19 29 28Z', '#2a2527', 'stroke="#554c4e"') + p('M36 9L40 -2H60L64 9Q50 5 36 9Z', '#39322f') + `<rect x="46.500" y="14" width="7" height="6" fill="${c}" stroke="${GOLD}"/>`],
    pin: (h, c) => [p('M24 44Q18 70 26 92L34 82L30 44ZM76 44Q82 70 74 92L66 82L70 44Z', h), hairCap(h) + knot(h, GOLD) + l('M32 13L68 9', '#e9e4d4', 2) + p('M34 28Q40 36 32 50Q30 38 27 38Z', h)],
    band: (h, c) => [p('M24 40Q12 52 18 74L30 62ZM76 40Q88 52 82 74L70 62Z', h) + p('M78 34Q94 36 98 52Q88 46 78 42Z', c), hairCap(h) + knot(h, c) + p('M23 37Q50 24 77 37L76 43Q50 31 24 43Z', c, `stroke="${INK}" stroke-width=".5"`)],
    cap: (h, c) => [p('M66 14Q86 18 84 44Q76 30 64 24Z', mix(c, -.35)), hairCap(h) + p('M27 32Q26 6 50 5Q74 6 73 32Q50 20 27 32Z', mix(c, -.3), `stroke="${INK}" stroke-width=".6"`) + p('M27 32Q50 20 73 32L74 27Q50 14 26 27Z', mix(c, .35))],
    wrap: (h, c) => [p('M70 20Q90 26 86 54Q80 40 68 32Z', mix(c, -.3)), p('M22 42Q16 6 48 5Q82 4 78 42Q50 24 22 42Z', c, `stroke="${INK}" stroke-width=".6"`) + l('M28 32Q38 14 58 8M34 31Q48 18 70 18M46 28Q60 23 76 30', mix(c, -.45), 1.1) + p('M22 42Q50 24 78 42L77 36Q50 19 23 36Z', GOLD)],
    lun: h => [p('M70 16Q88 30 82 58Q76 40 66 30Z', '#4a5e6b'), hairCap(h) + p('M27 31L31 2Q50 -4 69 2L73 31Q50 19 27 31Z', '#5f7785', `stroke="${INK}" stroke-width=".6"`) + l('M38 3L36 25M46 1L45 22M54 1L55 22M62 3L64 25', '#33454f', 1.1) + p('M27 31Q50 19 73 31V26Q50 14 27 26Z', '#e8e4d4')],
    braid: (h, c) => [p('M24 40Q12 60 20 104L32 104Q24 70 32 44ZM76 40Q88 60 80 104L68 104Q76 70 68 44Z', h) + l('M20 62l8 5M19 74l8 5M19 86l9 5M80 62l-8 5M81 74l-8 5M81 86l-9 5', mix(h, -.45), 1.4), hairCap(h) + p('M50 17Q33 24 27 48Q28 32 34 25ZM50 17Q67 24 73 48Q72 32 66 25Z', h) + `<circle cx="30" cy="19" r="8" fill="${h}"/><circle cx="70" cy="19" r="8" fill="${h}"/><circle cx="30" cy="25" r="2.6" fill="${GOLD}"/><circle cx="70" cy="25" r="2.6" fill="${GOLD}"/>`],
    goldhelm: (h, c) => [p('M46 6Q40 -8 50 -14Q60 -8 54 6Z', c), helm('#c7993a', '#f0d27c') + flaps(mix(c, -.2)) + p('M40 32Q50 14 60 32Q50 26 40 32Z', '#a83a2c', `stroke="${INK}" stroke-width=".5"`)],
    horn: () => [p('M28 26Q4 20 6 -6Q14 10 36 14ZM72 26Q96 20 94 -6Q86 10 64 14Z', '#e6dcc0', `stroke="${INK}" stroke-width=".8"`), helm('#4d4a4f', GOLD) + flaps('#7a5a1c') + l('M50 10V33', GOLD, 3)],
    mask: () => [p('M22 30Q10 14 18 -2Q22 12 34 16ZM78 30Q90 14 82 -2Q78 12 66 16Z', '#7d2d24'), helm('#38363d', '#a3472f') + flaps('#38363d') + p('M38 34Q44 24 50 30Q56 24 62 34Q50 28 38 34Z', GOLD)],
    feather: (h, c) => [p('M66 20Q74 -8 92 -10Q90 10 72 26Z', '#d8573c') + p('M70 24Q86 0 100 4Q94 20 74 30Z', '#e9dcb8') + p('M24 40Q14 56 20 78L30 62Z', h), hairCap(h) + p('M50 17Q36 24 30 44Q30 32 36 24ZM54 18Q48 30 52 40Q58 30 66 26Z', h) + p('M23 36Q50 23 77 36L76 42Q50 30 24 42Z', '#c24a36')],
    silver: (h, c) => [p('M48 8Q46 -10 58 -14Q74 -8 78 14Q64 0 52 10Z', '#eef0f2', 'stroke="#97a0a9" stroke-width=".7"'), helm('#c4ccd4', '#eef2f5') + flaps('#a9b4bf') + p('M44 33L50 15L56 33L50 29Z', mix(c, -.25), `stroke="${INK}" stroke-width=".4"`)],
    pheasant: (h, c) => [l('M40 14Q20 -14 -4 14', '#8a5a2c', 4) + l('M60 14Q80 -14 104 14', '#8a5a2c', 4) + l('M40 14Q20 -14 -4 14M60 14Q80 -14 104 14', '#f0dca8', 2.4, 'stroke-dasharray="2.500 3.500"') + p('M24 44Q16 72 24 96L34 82L30 44ZM76 44Q84 72 76 96L66 82L70 44Z', h), hairCap(h) + p('M32 25Q34 4 50 3Q66 4 68 25Q50 15 32 25Z', GOLD, 'stroke="#6e4d15"') + `<circle cx="50" cy="12" r="4" fill="${c}" stroke="#6e4d15"/>` + p('M36 27Q42 34 36 46Q32 36 28 40Z', h)],
    tusk: (h, c) => [p('M24 38Q4 30 8 74L28 66ZM76 38Q96 30 92 74L72 66Z', h) + [[-34, '#c9532e'], [-17, '#e3b34a'], [0, '#4f8a5b'], [17, '#e3b34a'], [34, '#c9532e']].map(([a, col]) => `<g transform="rotate(${a} 50 34)">${p('M50 24Q42 4 50 -14Q58 4 50 24Z', col, `stroke="${INK}" stroke-width=".6"`)}</g>`).join(''), hairCap(h) + p('M22 38Q50 22 78 38L77 45Q50 31 23 45Z', '#8a5a2c') + [32, 41, 50, 59, 68].map((x, i) => p(`M${x - 2.5} ${[36, 33, 32, 33, 36][i]}h5l-2.500 9z`, '#f2ead2')).join('')],
    flamecrown: h => [p('M24 40Q8 60 16 100L36 88L30 42ZM76 40Q92 60 84 100L64 88L70 42Z', h), hairCap(h) + p('M50 17Q32 24 26 50Q27 34 34 25ZM50 17Q68 24 74 50Q73 34 66 25Z', h) + p('M30 24Q26 8 36 2Q36 10 42 8Q42 -6 50 -14Q58 -6 58 8Q64 10 64 2Q74 8 70 24Q50 14 30 24Z', '#e59a33', 'stroke="#8d2c17" stroke-width="1.2"') + `<circle cx="50" cy="13" r="3.6" fill="#c22f22"/>`],
    lion: () => [p('M20 40Q8 24 18 8Q22 -6 38 -4Q50 -14 62 -4Q78 -6 82 8Q92 24 80 40Q88 58 80 78L70 60L30 60L20 78Q12 58 20 40Z', '#e5dcc6', 'stroke="#a8987a"') + l('M18 20l8 6M24 6l8 9M40 -4l3 9M60 -4l-3 9M76 6l-8 9M82 20l-8 6', '#a8987a', 1.2), helm('#d3dae0', GOLD) + p('M41 31Q42 17 50 16Q58 17 59 31Q50 24 41 31Z', GOLD, 'stroke="#6e4d15" stroke-width=".7"') + '<circle cx="46.500" cy="22.500" r="1.200" fill="#40200f"/><circle cx="53.500" cy="22.500" r="1.200" fill="#40200f"/>'],
    furhat: (h, c) => ['', hairCap(h) + p('M24 28Q24 2 50 1Q76 2 76 28Q50 16 24 28Z', c, `stroke="${INK}" stroke-width=".6"`) + Array.from({ length: 12 }, (_, i) => { const x = 22 + i * 5.1, y = 31 - Math.sin(i / 11 * Math.PI) * 9; return p(`M${x - 4} ${y - 5}L${x - 2} ${y + 8}L${x + 1} ${y + 3}L${x + 4} ${y + 8}L${x + 5} ${y - 5}Z`, i % 2 ? '#a58a68' : '#8a7051'); }).join('')],
    straw: h => [p('M24 40Q16 60 24 76L32 60Z', h), hairCap(h) + p('M-2 30Q50 -30 102 30Q50 14 -2 30Z', '#c9a85c', 'stroke="#6f5524"') + l('M50 -3L12 26M50 -3L30 21M50 -3V18M50 -3L70 21M50 -3L88 26', '#8f7134', .9) + l('M12 26Q50 11 88 26', '#8f7134', .8)],
    blossom: h => [p('M23 40Q10 70 16 112H36L30 44ZM77 40Q90 70 84 112H64L70 44Z', h), hairCap(h) + p('M50 17Q31 22 26 52Q27 34 33 25ZM50 17Q69 22 74 52Q73 34 67 25Z', h) + `<ellipse cx="36" cy="9" rx="11" ry="8" fill="${h}" transform="rotate(-24 36 9)"/><ellipse cx="64" cy="9" rx="11" ry="8" fill="${h}" transform="rotate(24 64 9)"/><ellipse cx="50" cy="8" rx="8" ry="9" fill="${h}"/>` + [0, 72, 144, 216, 288].map(a => `<ellipse cx="50" cy="13.500" rx="3" ry="4.200" fill="#f6b4c1" transform="rotate(${a} 50 18)"/>`).join('') + `<circle cx="50" cy="18" r="2" fill="${GOLD}"/>` + l('M74 16L79 30M79 14L85 27', GOLD, 1) + '<circle cx="79" cy="32" r="1.800" fill="#e76f86"/><circle cx="85" cy="29" r="1.800" fill="#e76f86"/>'],
    ponytail: (h, c) => [p('M56 8Q92 -8 94 34Q96 64 84 86Q86 54 78 36Q70 20 54 20Z', h) + l('M66 8Q86 10 87 42', mix(h, .3), 1), hairCap(h) + p('M50 17Q34 22 27 46Q26 32 34 24ZM48 18Q50 32 62 40Q74 44 75 54Q76 34 66 25Z', h) + p('M54 6L66 3L68 14L56 16Z', c) + p('M66 12Q80 20 82 32Q74 24 64 18Z', c)],
  };
  const BEARD = {
    beauty: h => p('M50 65.500Q42 62 34 68Q28 78 26 92Q36 76 45 70Q50 68 55 70Q64 76 74 92Q72 78 66 68Q58 62 50 65.500Z', h) + p('M25.500 52Q28 68 36 74Q43 77 45 74Q50 72.500 55 74Q57 77 64 74Q72 68 74.500 52Q82 82 72 112H28Q18 82 25.500 52Z', h) + l('M30 74Q30 96 34 112M37 80Q38 98 40 112M44 79Q45 98 46 112M50 77V112M56 79Q55 98 54 112M63 80Q62 98 60 112M70 74Q70 96 66 112', mix(h, .38), .9, 'opacity=".7"'),
    tiger: h => p('M50 65Q40 61 32 66L14 58L25 69L10 72L27 75Q38 72 45 70Q50 68.500 55 70Q62 72 73 75L90 72L75 69L86 58L68 66Q60 61 50 65Z', h) + p('M22 50Q28 68 36 75Q43 78 45 74Q50 72.500 55 74Q57 78 64 75Q72 68 78 50L90 62L81 64L93 78L80 77L86 91L73 86L73 101L62 92L57 107L50 95L43 107L38 92L27 101L27 86L14 91L20 77L7 78L19 64L10 62Z', h) + l('M30 74L22 84M37 80L32 93M45 80L44 98M55 80L56 98M63 80L68 93M70 74L78 84', mix(h, .36), .9, 'opacity=".65"'),
    sage: h => p('M50 66Q43 63.500 37 69Q33 76 32 87Q38 77 45 69.500Q50 68 55 69.500Q62 77 68 87Q67 76 63 69Q57 63.500 50 66Z', h) + p('M44.500 75Q50 73 55.500 75Q58 90 50 107Q42 90 44.500 75Z', h) + l('M48 79Q47 92 50 102M52 79Q53 92 50 102', mix(h, .38), .8, 'opacity=".7"'),
    king: h => p('M50 66Q42 63 35 68Q31 72 29 79Q37 71 45 69.500Q50 68 55 69.500Q63 71 71 79Q69 72 65 68Q58 63 50 66Z', h) + p('M42 77Q50 73 58 77Q60 90 50 106Q40 90 42 77Z', h) + l('M47 80Q47 90 50 100M53 80Q53 90 50 100', mix(h, .35), .8, 'opacity=".6"'),
    noble: h => p('M50 66Q43 63 36 68Q31 71 25 67Q29 76 38 73Q45 70 50 69Q55 70 62 73Q71 76 75 67Q69 71 64 68Q57 63 50 66Z', h) + p('M45 75Q50 73 55 75Q57 85 50 97Q43 85 45 75Z', h),
    lord: h => p('M50 65.500Q42 62 34 67Q29 70 27 76Q36 71 44 70Q50 68.500 56 70Q64 71 73 76Q71 70 66 67Q58 62 50 65.500Z', h) + p('M26 54Q28 68 34 74Q38 78 42 75Q50 72 58 75Q62 78 66 74Q72 68 74 54Q77 74 67 86Q61 98 50 107Q39 98 33 86Q23 74 26 54Z', h) + l('M36 80Q40 92 47 100M43 79Q45 92 49 102M57 79Q55 92 51 102M64 80Q60 92 53 100', mix(h, .36), .9, 'opacity=".65"'),
    mustache: h => p('M50 66Q42 63 34 71Q43 69.500 50 68Q57 69.500 66 71Q58 63 50 66Z', h),
    goatee: h => p('M50 66Q43 63.500 37 70Q44 69 50 68Q56 69 63 70Q57 63.500 50 66Z', h) + p('M45 75Q50 73 55 75Q55 86 50 95Q45 86 45 75Z', h),
    three: h => p('M50 66Q43 64 38 70Q35 78 36 90Q40 78 45 69Q50 68 55 69Q60 78 64 90Q65 78 62 70Q57 64 50 66Z', h) + p('M45.500 75Q50 73.500 54.500 75Q56 88 50 101Q44 88 45.500 75Z', h),
    short: h => p('M27 56Q29 68 38 67Q50 62 62 67Q71 68 73 56Q74 70 64 78Q50 88 36 78Q26 70 27 56ZM42 70Q50 74 58 70Q50 67.500 42 70Z', h, 'opacity=".82" fill-rule="evenodd"'),
    full: h => p('M26 54Q29 67 38 66Q50 61 62 66Q71 67 74 54Q78 74 66 86Q58 96 50 98Q42 96 34 86Q22 74 26 54ZM42 69.500Q50 74 58 69.500Q50 67 42 69.500Z', h, 'fill-rule="evenodd"') + l('M38 78Q42 88 47 93M62 78Q58 88 53 93M50 78V94', mix(h, .32), .8, 'opacity=".6"'),
    wild: h => p('M24 50Q28 66 38 65Q50 60 62 65Q72 66 76 50L82 62L77 64L82 76L74 75L76 88L66 85L63 97L55 91L50 102L45 91L37 97L34 85L24 88L26 75L18 76L23 64L18 62ZM41 69Q50 75 59 69Q50 66 41 69Z', h, 'fill-rule="evenodd"') + l('M36 76L32 84M44 80L42 90M56 80L58 90M64 76L68 84', mix(h, .3), .8, 'opacity=".6"'),
    bristle: h => p('M25 50Q28 66 38 66Q50 60 62 66Q72 66 75 50L88 54L78 60L90 66L78 68L87 78L74 76L80 88L67 82L68 95L58 87L55 99L50 88L45 99L42 87L32 95L33 82L20 88L26 76L13 78L22 68L10 66L22 60L12 54ZM41 69Q50 77 59 69Q50 66 41 69Z', h, 'fill-rule="evenodd"'),
    flowing: h => p('M26 52Q29 67 39 66Q50 62 61 66Q71 67 74 52Q80 82 70 112H30Q20 82 26 52ZM43 69.500Q50 73 57 69.500Q50 67.500 43 69.500Z', h, 'fill-rule="evenodd"') + l('M33 74Q34 94 38 111M41 78Q42 96 45 111M50 78V111M59 78Q58 96 55 111M67 74Q66 94 62 111', mix(h, .34), .9, 'opacity=".65"'),
    white: h => p('M27 56Q30 68 39 66Q50 62 61 66Q70 68 73 56Q77 80 62 98Q56 107 50 110Q44 107 38 98Q23 80 27 56ZM43 69.500Q50 73 57 69.500Q50 67.500 43 69.500Z', h, 'fill-rule="evenodd"') + l('M36 76Q38 92 46 104M44 79Q46 94 50 106M56 79Q54 94 50 106M64 76Q62 92 54 104', '#a29c90', .8),
  };
  function eyes(o, skin, h) {
    let s = ''; const dark = mix(skin, -.5);
    // [寬, 上緣, 下緣, 外眼角偏移, 瞳孔半徑]
    const E = { ring: [8.4, 6, 3.6, -2.4, 2.5], king: [8, 4.3, 2.2, -2.2, 2.7], tyrant: [8.6, 3.5, 1.9, -3.4, 2.1], calm: [7, 4.6, 2.4, -1, 2.7], narrow: [7.4, 2.8, 1.5, -1.6, 2.1], sharp: [7, 4, 2, -2, 2.4], fierce: [7.4, 4.2, 2.2, -2.8, 2.3], glare: [7.8, 5.4, 3, -2.6, 2.2], wide: [7, 6.2, 3.2, -.8, 3.1], sleepy: [7, 3.2, 2.4, .8, 2.5], phoenix: [8.6, 3.2, 1.6, -4, 2.2], doe: [7.4, 6.4, 3, -1.8, 3.5], smile: [7, 0, 0, 0, 0], patch: [7.4, 4.2, 2.2, -2.8, 2.3] }[o.eye];
    for (const m of [-1, 1]) {
      const x = 50 + m * 11.8, y = 50, ix = x - m * E[0], ox = x + m * E[0], oy = y + E[3];
      if (o.eye === 'patch' && m === -1) { s += p('M29 44Q38 40 46 45Q47 56 38 58Q29 56 29 44Z', '#1c1618', `stroke="${GOLD}" stroke-width=".9"`) + l('M46 45L74 33M30 45L24 41', '#1c1618', 2); continue; }
      if (o.eye === 'smile') s += l(`M${ix} ${y + 1}Q${x} ${y - 5} ${ox} ${y + 1}`, INK, 2) + l(`M${ox} ${y + 2}l${m * 3} 1.500M${ox} ${y}l${m * 3.4} -.500`, dark, .8);
      else {
        const lid = `M${ix} ${y + 1}Q${x - m} ${y - E[1] * 1.7} ${ox} ${oy}`;
        s += p(`${lid}Q${x} ${y + E[2] * 1.7} ${ix} ${y + 1}Z`, '#fbf7ee') + `<clipPath id="e${m + 1}@@"><path d="${lid}Q${x} ${y + E[2] * 1.7} ${ix} ${y + 1}Z"/></clipPath><g clip-path="url(#e${m + 1}@@)"><circle cx="${x}" cy="${y - .8}" r="${E[4] + .9}" fill="${o.iris || '#4c2f1f'}"/><circle cx="${x}" cy="${y - .8}" r="${E[4] * .6}" fill="#140c0a"/></g><circle cx="${x + 1}" cy="${y - 2}" r="${o.fem ? 1.1 : .8}" fill="#fff"/>` + l(lid, INK, o.fem ? 2.2 : 1.8) + l(`M${ox} ${oy}Q${x} ${y + E[2] * 1.7} ${ix + m * 2} ${y + 1.6}`, dark, .7);
        if (o.fem) s += l(`M${ox} ${oy}l${m * 3} -2`, INK, 1.7);
        if (['fierce', 'glare', 'tyrant', 'ring'].includes(o.eye)) s += l(`M${ix + m} ${y + 5}Q${x} ${y + 7} ${ox - m * 2} ${y + 4.5}`, dark, .8, 'opacity=".6"');
      }
      // 眉：粗筆壓尾
      const B = { tyrant: [5.4, 5, -5.5], thin: [1.5, 0, -1], soft: [2.3, 0, 1], sharp: [3, 3.2, -4], thick: [4.6, 2.6, -1.5], silk: [3.2, 1.5, -5], old: [3.6, 1, 4] }[o.brow], by = 41.5;
      s += p(`M${ix - m} ${by + B[1]}Q${x} ${by - 4.5} ${ox + m * 3} ${by + B[2]}Q${x} ${by - 3 + B[0]} ${ix - m * .5} ${by + B[1] + B[0]}Z`, h);
      if (o.brow === 'old') s += l(`M${ox + m * 2} ${by + 3}Q${ox + m * 5} ${by + 9} ${ox + m * 4} ${by + 15}`, h, 1.8);
    }
    return s;
  }

  const cache = {}; let uid = 0;
  window.portrait = function (o) {
    const f = o.f || 'n', key = o.name + f;
    if (!cache[key]) cache[key] = draw(o, f);
    return cache[key].replace(/@@/g, 'p' + (++uid));
  };
  function draw(o, f) {
    const q = P[o.name] || { face: 'oval', eye: 'calm', brow: 'soft', hat: 'cap', wear: 'robe' };
    const F = D.FACTIONS[f].color, c = q.c || F, dark = mix(c, -.45), h = q.hair || '#1f191b', skin = q.tone || '#e8c09b', shade = mix(skin, -.2), line = mix(skin, -.52);
    const [cw, jw, cy] = FACE[q.face], L = 50 - cw, R = 50 + cw, ear = q.ears || 1;
    const face = `M${L} 40C${L} 14 ${R} 14 ${R} 40L${R - .6} 53C${R - 1} 64 ${50 + jw} 68 ${50 + jw * .45} ${cy - 2}Q50 ${cy + 1.5} ${50 - jw * .45} ${cy - 2}C${50 - jw} 68 ${L + 1} 64 ${L + .6} 53Z`;
    const [behind, front] = HAT[q.hat](h, c, skin);
    let s = `<defs><radialGradient id="g@@" cx=".5" cy=".36" r=".85"><stop offset="0" stop-color="${mix(F, .55)}"/><stop offset=".55" stop-color="${mix(F, -.15)}"/><stop offset="1" stop-color="${mix(F, -.72)}"/></radialGradient><linearGradient id="s@@" x1="0" x2="1" y1="0" y2=".35"><stop offset="0" stop-color="${mix(skin, .2)}"/><stop offset=".55" stop-color="${skin}"/><stop offset="1" stop-color="${shade}"/></linearGradient><linearGradient id="v@@" x1="0" x2="0" y1=".6" y2="1"><stop offset="0" stop-color="#0c0708" stop-opacity="0"/><stop offset="1" stop-color="#0c0708" stop-opacity=".5"/></linearGradient><clipPath id="b@@"><path d="M0 112Q3 87 34 80L50 91L66 80Q97 87 100 112Z"/></clipPath><clipPath id="f@@"><path d="${face}"/></clipPath></defs><rect y="-14" width="100" height="124" fill="url(#g@@)"/>`;
    // 背景墨痕
    s += p('M-4 34Q30 14 104 22L104 30Q40 24 -4 46Z', '#fff', 'opacity=".09"') + p('M-4 78Q40 58 104 70L104 84Q46 70 -4 92Z', '#000', 'opacity=".13"');
    if (BACK[q.prop]) s += BACK[q.prop]();
    s += behind + wear(q, c, dark);
    s += p('M39 64H61V80L50 92L39 80Z', shade) + p('M39 72Q50 84 61 70V76Q50 90 39 78Z', line, 'opacity=".35"');
    for (const m of [-1, 1]) { const x = 50 + m * (cw + 1.5); s += `<ellipse cx="${x}" cy="${51 + (ear - 1) * 5}" rx="4" ry="${6.6 * ear}" fill="${m < 0 ? skin : shade}" stroke="${line}" stroke-width=".6"/>`; if (q.fem) s += `<circle cx="${x}" cy="60" r="1.800" fill="${GOLD}"/>`; }
    s += p(face, 'url(#s@@)', `stroke="${line}" stroke-width=".9"`);
    // 臉部明暗
    s += `<g clip-path="url(#f@@)">${p(`M${R + 2} 20V90H52Q${R - 10} 74 ${R - 7} 52Q${R - 6} 34 ${R - 14} 22Z`, shade, 'opacity=".55"')}<ellipse cx="50" cy="24" rx="32" ry="13" fill="${line}" opacity=".22"/><ellipse cx="${50 - cw * .62}" cy="60" rx="6.500" ry="3.600" fill="${q.fem ? '#e8806f' : '#d9775a'}" opacity="${q.fem ? .34 : .17}"/><ellipse cx="${50 + cw * .62}" cy="60" rx="6.500" ry="3.600" fill="${q.fem ? '#e8806f' : '#d9775a'}" opacity="${q.fem ? .34 : .17}"/></g>`;
    if (q.paint) s += l('M30 57L38 60M30 61L37 64M70 57L62 60M70 61L63 64', q.paint, 2) + p('M48 38L50 31L52 38L50 43Z', q.paint);
    s += eyes(q, skin, h);
    // 鼻、口、皺紋
    const wide = ['broad', 'round', 'square'].includes(q.face) ? 1.4 : 0;
    s += l(`M${51 + wide * .4} 47Q53 55 ${54 + wide} 59.500Q52 62 49 61`, line, 1.1) + l(`M${46 - wide} 60Q46.500 61.500 48 61`, line, .9) + p('M48.500 46Q47.500 55 48.500 59L50 59L50 46Z', '#fff', 'opacity=".2"');
    if (q.fem) s += p('M44.500 67.500Q48 65 50 66.200Q52 65 55.500 67.500Q50 72.500 44.500 67.500Z', '#b93f45') + l('M44.500 67.500Q50 68.800 55.500 67.500', '#6e1f28', .7);
    else { const grim = q.grim || ['fierce', 'glare', 'patch'].includes(q.eye); s += l(q.eye === 'smile' ? 'M43 67Q50 73 57 67' : grim ? 'M43.500 69.500Q50 66.500 56.500 69.500' : 'M44 68.500Q50 70 56 68', '#7c3a30', 1.7) + l('M47 73Q50 74 53 73', line, .8, 'opacity=".6"'); if (grim) s += l('M47.500 41L48.500 45M52.500 41L51.500 45', line, .9); }
    if (['white'].includes(q.beard) || q.hair === '#8b8680') s += l('M35 56Q38 58 40 57M65 56Q62 58 60 57M41 34Q50 32 59 34M43 60Q40 63 39 66M57 60Q60 63 61 66', line, .8, 'opacity=".7"');
    if (q.beard) s += BEARD[q.beard](h);
    if (q.scar) s += l('M62 55L70 64M64.500 60l3-2.500', '#96493a', 1.5);
    s += front;
    if (FRONT[q.prop]) s += FRONT[q.prop]();
    s += '<rect y="-14" width="100" height="124" fill="url(#v@@)"/>';
    if (o.name === D.FACTIONS[f].ruler) s += `<rect x="1.500" y="-12.500" width="97" height="121" fill="none" stroke="${GOLD}" stroke-width="2.600"/>`;
    return `<svg viewBox="0 -14 100 124" aria-hidden="true" preserveAspectRatio="xMidYMin slice">${s}</svg>`;
  }
})();
