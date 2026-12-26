// 遊戲資料：人物、敵軍、計策、裝備、道具、城鎮與劇情文字
'use strict';

// 陣形相剋：鋒矢 → 雁行 → 方圓 → 鋒矢
const FORMS = {
  wedge: { n: '鋒矢', beats: 'wing', d: '攻勢加一成' },
  wing: { n: '雁行', beats: 'round', d: '先手加三成' },
  round: { n: '方圓', beats: 'wedge', d: '受創減一成' },
};
const FORM_KEYS = Object.keys(FORMS);

// hp/str/int/agi 為成長係數；look 同時決定地圖小人、戰場武將與肖像
const CHARS = {
  qinghe: { n: '小蝦皮', t: '荊州驛卒', hp: 1.0, str: 1.0, int: 1.05, agi: 1.35, sk: [['fire', 1], ['rally', 5], ['blaze', 12]],
    look: { hero: 1, skin: '#f0c49c', hair: '#33283c', hat: 'hero', hatC: '#d8472b', body: '#2f8a80', trim: '#f6e6b8', cape: '#c8402c', wp: 'sword' } },
  liaohua: { n: '廖化', t: '山寨舊將', hp: 1.12, str: 1.08, int: .7, agi: .95, sk: [['wall', 3], ['rally', 9]],
    look: { skin: '#cf9560', hair: '#2a2024', hat: 'band', hatC: '#c9a13a', body: '#7a5a34', trim: '#d8b45c', cape: null, wp: 'blade', beard: 'short' } },
  yueying: { n: '黃月英', t: '沔南巧匠', hp: .84, str: .74, int: 1.5, agi: 1.05, sk: [['heal', 1], ['rock', 4], ['healall', 9], ['quake', 15]],
    look: { fem: 1, skin: '#d9a067', hair: '#a8622c', hat: 'bun', hatC: '#4fa3a0', body: '#8b4a6b', trim: '#f2dfb0', cape: null, wp: 'fan' } },
  xiahoulan: { n: '夏侯蘭', t: '知法軍正', hp: 1.05, str: 1.02, int: 1.0, agi: 1.0, sk: [['daze', 1], ['wall', 6]],
    look: { skin: '#e2ae82', hair: '#2b2730', hat: 'helm', hatC: '#7f8c98', body: '#55687a', trim: '#cfd6d8', cape: '#7a2f38', wp: 'spear', beard: 'thin' } },
  zhaoyun: { n: '趙雲', t: '常山虎將', hp: 1.12, str: 1.3, int: .95, agi: 1.3, sk: [['rally', 1], ['rock', 10]],
    look: { skin: '#edc09a', hair: '#24242e', hat: 'plume', hatC: '#e6ecec', body: '#c9d4d6', trim: '#4f97b8', cape: '#3f7fa6', wp: 'spear' } },
  zhangfei: { n: '張飛', t: '燕人猛將', hp: 1.25, str: 1.4, int: .6, agi: 1.05, sk: [['daze', 1], ['rally', 11]],
    look: { skin: '#b06a42', hair: '#1a161c', hat: 'band', hatC: '#7a2f38', body: '#33303c', trim: '#c9a13a', cape: '#5c2230', wp: 'spear', beard: 'full' } },
  huangzhong: { n: '黃忠', t: '老當益壯', hp: 1.0, str: 1.42, int: .75, agi: .85, sk: [['rally', 1], ['blaze', 16]],
    look: { skin: '#d59d6c', hair: '#e4e0d4', hat: 'helm', hatC: '#c08a2e', body: '#a8641f', trim: '#f0d080', cape: '#7d3a1c', wp: 'bow', beard: 'long' } },
  weiyan: { n: '魏延', t: '義陽猛士', hp: 1.2, str: 1.34, int: .62, agi: 1.02, sk: [['daze', 10], ['wall', 12]],
    look: { skin: '#a8623c', hair: '#1f1a1e', hat: 'horn', hatC: '#5d3a3a', body: '#6b2430', trim: '#d9a441', cape: '#2d2a33', wp: 'blade', beard: 'full' } },
  pangtong: { n: '龐統', t: '江東鳳雛', hp: .86, str: .66, int: 1.62, agi: .9, sk: [['blaze', 1], ['flood', 1], ['daze', 1], ['quake', 17], ['inferno', 19]],
    look: { skin: '#c98d5a', hair: '#33272a', hat: 'cloth', hatC: '#5c6b3a', body: '#74803f', trim: '#e6d9a8', cape: null, wp: 'fan', beard: 'thin' } },
  ganning: { n: '甘寧', t: '錦帆游俠', hp: 1.1, str: 1.28, int: .85, agi: 1.42, sk: [['flood', 1], ['rally', 14]],
    look: { skin: '#c4804c', hair: '#2a1d1f', hat: 'feather', hatC: '#e0553a', body: '#d0672c', trim: '#ffe08a', cape: '#1f6f78', wp: 'sword', beard: 'short' } },
};

// 計策。el：fire / water / rock
const SKILLS = {
  fire: { n: '火攻', c: 3, k: 'dmg', el: 'fire', p: 1.25, d: '焚燒一隊敵軍' },
  blaze: { n: '燎原', c: 9, k: 'dmg', el: 'fire', p: .95, all: 1, d: '火勢席捲敵全軍' },
  inferno: { n: '連環火', c: 18, k: 'dmg', el: 'fire', p: 1.7, all: 1, d: '鐵索連舟，一炬焚之' },
  flood: { n: '決水', c: 10, k: 'dmg', el: 'water', p: 1.0, all: 1, d: '引水沖擊敵全軍' },
  rock: { n: '落石', c: 4, k: 'dmg', el: 'rock', p: 1.45, d: '機關投石砸一隊敵軍' },
  quake: { n: '地崩', c: 13, k: 'dmg', el: 'rock', p: 1.25, all: 1, d: '亂石崩落擊敵全軍' },
  heal: { n: '整隊', c: 3, k: 'heal', p: .38, d: '收攏一隊的散兵' },
  healall: { n: '重整', c: 10, k: 'heal', p: .32, all: 1, d: '收攏全軍的散兵' },
  daze: { n: '疑兵', c: 4, k: 'daze', d: '迷惑一隊，使其停手' },
  wall: { n: '堅壁', c: 5, k: 'buff', b: 'def', d: '全軍四回合受創大減' },
  rally: { n: '擂鼓', c: 5, k: 'buff', b: 'atk', d: '全軍四回合攻擊大增' },
};

const WEAPONS = [
  { n: '木棍', v: 4, p: 20 }, { n: '環首刀', v: 9, p: 80 }, { n: '鐵脊矛', v: 16, p: 260 },
  { n: '百鍊刀', v: 25, p: 620 }, { n: '蒲元鋼刃', v: 36, p: 1250 }, { n: '赤焰古兵', v: 46, p: 2600 },
];
const ARMORS = [
  { n: '布衣', v: 2, p: 15 }, { n: '皮甲', v: 6, p: 70 }, { n: '札甲', v: 11, p: 230 },
  { n: '魚鱗鎧', v: 17, p: 560 }, { n: '明光鐵鎧', v: 24, p: 1100 }, { n: '玄鐵重鎧', v: 31, p: 2400 },
];
const ITEMS = {
  herb: { n: '金創藥', p: 15, d: '一隊回復四成兵力', use: 'one' },
  banner: { n: '聚義旗', p: 70, d: '全軍回復四成兵力', use: 'all' },
  scroll: { n: '策囊', p: 40, d: '回復十五點策力', use: 'sp' },
  oil: { n: '猛火油', p: 30, d: '戰場投擲，焚敵全軍', use: 'oil' },
  horn: { n: '歸營角', p: 25, d: '立即返回最近城鎮', use: 'warp' },
};

// k：強度係數；weak：弱點
const FOES = {
  bandit: { n: '山賊', k: .85, agi: .9, hum: 1, weak: 'fire', look: { skin: '#c98d5a', hair: '#2c2224', hat: 'band', hatC: '#6e7a34', body: '#6d5136', trim: '#a98a55', wp: 'blade', beard: 'full' } },
  wolf: { n: '野狼群', k: .72, agi: 1.5, weak: 'fire', look: { beast: 'wolf', body: '#6d6a72', trim: '#b7b2ae' } },
  soldier: { n: '曹軍步卒', k: .95, agi: .9, hum: 1, weak: 'rock', look: { skin: '#e0ad80', hair: '#2a2730', hat: 'helm', hatC: '#4b5a7a', body: '#3d4d78', trim: '#aab4c8', wp: 'spear' } },
  archer: { n: '曹軍弓手', k: .85, agi: 1.2, hum: 1, weak: 'rock', look: { skin: '#e0ad80', hair: '#2a2730', hat: 'cloth', hatC: '#33426a', body: '#5a6a92', trim: '#c8b48a', wp: 'bow' } },
  tiger: { n: '猛虎', k: 1.2, agi: 1.3, weak: 'fire', look: { beast: 'tiger', body: '#d98a32', trim: '#f4e2c0' } },
  rider: { n: '虎豹騎', k: 1.2, agi: 1.35, hum: 1, weak: 'rock', look: { skin: '#dba578', hair: '#2a2730', hat: 'plume', hatC: '#30364a', body: '#2c3247', trim: '#c9a13a', wp: 'spear', horse: '#6b4630' } },
  shield: { n: '盾甲兵', k: 1.15, agi: .6, hum: 1, weak: 'water', def: 1.6, look: { skin: '#d8a074', hair: '#2a2730', hat: 'helm', hatC: '#7d8590', body: '#5c6470', trim: '#c4ccd0', wp: 'shield' } },
  mage: { n: '方士', k: .8, agi: 1.0, hum: 1, weak: 'water', cast: ['fire', 'daze'], look: { skin: '#e8cda8', hair: '#d8d4c8', hat: 'crown', hatC: '#5b3a6e', body: '#6a4a86', trim: '#e6c96a', wp: 'fan', beard: 'long' } },
  navy: { n: '荊州水軍', k: 1.0, agi: 1.15, hum: 1, weak: 'fire', cast: ['flood'], look: { skin: '#bd7e4e', hair: '#231f25', hat: 'scarf', hatC: '#2c7c86', body: '#2b616e', trim: '#d8d2b4', wp: 'sword' } },
  guard: { n: '中軍精銳', k: 1.25, agi: 1.05, hum: 1, weak: 'fire', def: 1.2, look: { skin: '#e0ad80', hair: '#2a2730', hat: 'horn', hatC: '#8c2f34', body: '#722a36', trim: '#d9b154', cape: '#2e2a38', wp: 'blade' } },
  // 首領
  b_xiahoudun: { n: '夏侯惇', k: 1.3, hp: 3.0, agi: 1.05, boss: 1, weak: 'fire', cast: ['rally'], look: { skin: '#d49a6c', hair: '#221d24', hat: 'plume', hatC: '#5a4a34', body: '#6a4a2c', trim: '#d8b45c', cape: '#27406b', wp: 'blade', beard: 'short', patch: 1 } },
  b_xiahoulan: { n: '夏侯蘭', k: 1.05, hp: 1.3, agi: 1.1, noble: 1, weak: 'fire', cast: ['daze'], look: CHARS.xiahoulan.look },
  b_caochun: { n: '曹純', k: 1.42, hp: 5.6, agi: 1.4, boss: 1, weak: 'rock', cast: ['rally'], look: { skin: '#e6b48a', hair: '#26222c', hat: 'plume', hatC: '#3a3f5c', body: '#343b5e', trim: '#e0b64a', cape: '#8c2f34', wp: 'spear', horse: '#33272b', beard: 'thin' } },
  b_wenpin: { n: '文聘', k: 1.5, hp: 5.6, def: 1.15, agi: 1.15, boss: 1, weak: 'fire', cast: ['flood', 'heal'], look: { skin: '#c98d5e', hair: '#2b2328', hat: 'helm', hatC: '#2d6e78', body: '#25606c', trim: '#e2d6a4', cape: '#16404c', wp: 'spear', beard: 'short' } },
  b_caimao: { n: '蔡瑁', k: 1.48, hp: 5.0, agi: 1.1, boss: 1, weak: 'fire', cast: ['flood', 'heal'], look: { skin: '#e0ae84', hair: '#2a252b', hat: 'crown', hatC: '#2d6e78', body: '#3a4a7a', trim: '#e2d6a4', cape: '#5a2f4a', wp: 'sword', beard: 'thin' } },
  b_zhangliao: { n: '張遼', k: 1.55, hp: 5.4, agi: 1.35, boss: 1, weak: 'rock', cast: ['rally', 'daze'], look: { skin: '#d9a273', hair: '#201c24', hat: 'plume', hatC: '#514a7c', body: '#443f72', trim: '#d8c070', cape: '#8c2f34', wp: 'blade', beard: 'thin' } },
  b_caocao: { n: '曹操', k: 1.58, hp: 6.4, agi: 1.15, boss: 1, weak: 'fire', cast: ['blaze', 'daze', 'rally', 'healself'], look: { skin: '#e4b48c', hair: '#221e26', hat: 'crown', hatC: '#c79a2c', body: '#7a1f2e', trim: '#f0cc62', cape: '#241f33', wp: 'sword', beard: 'long' } },
};
FOES.b_weiyan = { n: '魏延', k: 1.35, hp: 2.6, agi: 1.0, boss: 1, weak: 'fire', cast: ['daze'], look: CHARS.weiyan.look };
SKILLS.healself = { n: '收攏殘部', c: 0, k: 'heal', p: .1, d: '' };

// 各區遇敵：[敵軍組合..]，lv 為基準等級
const ZONES = {
  a: { lv: 1, g: [['wolf', 'wolf'], ['bandit', 'bandit'], ['bandit', 'wolf'], ['bandit', 'bandit', 'wolf']] },
  d1: { lv: 3, g: [['bandit', 'soldier'], ['soldier', 'soldier'], ['soldier', 'archer', 'bandit']] },
  b: { lv: 6, g: [['soldier', 'soldier', 'archer'], ['tiger', 'wolf'], ['wolf', 'wolf', 'wolf'], ['rider', 'soldier']] },
  d2: { lv: 8, g: [['rider', 'soldier', 'archer'], ['rider', 'rider'], ['soldier', 'soldier', 'archer', 'archer']] },
  c: { lv: 10, g: [['shield', 'archer', 'archer'], ['tiger', 'tiger'], ['mage', 'shield'], ['rider', 'rider', 'archer']] },
  d3: { lv: 12, g: [['shield', 'shield', 'mage'], ['mage', 'mage', 'soldier'], ['shield', 'archer', 'archer', 'mage']] },
  d: { lv: 14, g: [['navy', 'navy', 'archer'], ['tiger', 'tiger', 'wolf'], ['navy', 'rider', 'rider'], ['mage', 'navy', 'navy']] },
  d4: { lv: 16, g: [['navy', 'navy', 'navy'], ['navy', 'shield', 'mage'], ['navy', 'navy', 'archer', 'archer']] },
  e: { lv: 18, g: [['guard', 'guard'], ['guard', 'navy', 'mage'], ['rider', 'rider', 'guard'], ['guard', 'shield', 'archer', 'mage']] },
};

const T = { // 村民用的樣貌
  man: { skin: '#dba578', hair: '#2c2428', hat: 'topknot', hatC: '#5b4a3a', body: '#7c6a4c', trim: '#cbb78c', wp: null },
  woman: { fem: 1, skin: '#edc09a', hair: '#30222a', hat: 'bun', hatC: '#c8553d', body: '#b0574a', trim: '#f0d9b0', wp: null },
  elder: { skin: '#d8a880', hair: '#e2ddd0', hat: 'cloth', hatC: '#6f6a5a', body: '#56604e', trim: '#d6caa6', wp: null, beard: 'long' },
  kid: { skin: '#eebf94', hair: '#2a2226', hat: 'topknot', hatC: '#d8472b', body: '#3f8f86', trim: '#f0d9a0', wp: null },
  guard: { skin: '#d8a074', hair: '#2a2730', hat: 'helm', hatC: '#4f7a58', body: '#3f6a4a', trim: '#d8c890', wp: 'spear' },
  zhuge: { skin: '#eec6a0', hair: '#25222a', hat: 'crown', hatC: '#3d6f6c', body: '#e6dfca', trim: '#3d6f6c', wp: 'fan', beard: 'thin' },
  lusu: { skin: '#e0ae84', hair: '#2a252b', hat: 'cloth', hatC: '#8a3a34', body: '#a3443a', trim: '#f0d9a0', wp: null, beard: 'full' },
};

// NPC：x,y 位置；who 姓名；say(flags) 回傳字串或字串陣列；ev 觸發事件
const TOWNS = {
  xinye: { n: '新野', tier: 1, inn: 10, spawn: [11, 17], ground: '.', song: 'town',
    houses: [['inn', 2, 3], ['shop', 15, 3], ['arms', 2, 9], ['muster', 15, 9]], big: [8, 2],
    npcs: [
      { x: 11, y: 7, look: 'zhuge', who: '諸葛亮', ev: 'zhuge', hide: 'l2' },
      { x: 8, y: 12, look: 'liaohua', who: '廖化', ev: 'liaohua', hide: 'j_liaohua' },
      { x: 14, y: 14, look: 'woman', who: '農婦', say: f => f.l1 ? '博望坡那把火，城裡都看得見！聽說十萬大軍還沒站穩就退了。' : '曹軍要打過來了。新野這麼小，真的守得住嗎？' },
      { x: 6, y: 15, look: 'kid', who: '孩童', say: () => '陣形要相剋！鋒矢破雁行，雁行破方圓，方圓破鋒矢。我用石頭排過好多次！' },
      { x: 17, y: 16, look: 'guard', who: '守卒', say: () => '城外往東北走就是博望坡，夏侯惇的大軍正往那裡去。路上記得帶糧，斷糧的話士兵會一路逃散。' },
    ] },
  dangyang: { n: '當陽', tier: 2, inn: 25, spawn: [11, 17], ground: '.', song: 'town',
    houses: [['shop', 2, 2], ['inn', 9, 3], ['muster', 16, 2], ['arms', 2, 10]], big: null,
    npcs: [
      { x: 13, y: 11, look: 'zhaoyun', who: '趙雲', ev: 'zhaoyun', hide: 'j_zhaoyun' },
      { x: 17, y: 12, look: 'elder', who: '老翁', say: f => f.l2 ? '橋頭那一聲大喝，我在這裡都聽見了！鄉親們總算過了河。' : '劉使君不肯丟下百姓，一天只走十幾里。虎豹騎一日一夜能追三百里啊！聽說他們最怕落石。' },
      { x: 9, y: 15, look: 'woman', who: '難民', say: () => '我們從新野走到這裡，鞋都磨穿了。只要東邊的橋還在，就還有路。' },
      { x: 5, y: 15, look: 'man', who: '鐵匠', say: () => '敵兵只剩三成人馬的時候，不妨「勸降」。降卒會編入義勇，可以拿來補兵。' },
    ] },
  jiangling: { n: '漢津', tier: 3, inn: 45, spawn: [11, 17], ground: ':', song: 'town',
    houses: [['arms', 2, 3], ['shop', 2, 10], ['inn', 15, 10], ['muster', 15, 3]], big: [8, 2],
    npcs: [
      { x: 9, y: 9, look: 'huangzhong', who: '黃忠', ev: 'huangzhong', hide: 'j_huangzhong' },
      { x: 13, y: 13, look: 'weiyan', who: '魏延', ev: 'weiyan', hide: 'j_weiyan' },
      { x: 6, y: 15, look: 'man', who: '船工', say: () => '盾甲兵刀砍不動，可是一泡水就走不了路。守將文聘倒是怕火，渡口全是木寨。' },
      { x: 16, y: 15, look: 'woman', who: '布商', say: f => f.l3 ? '關將軍的船隊接走了好多人！聽說都往夏口去了。' : '大家都說關將軍會帶船來接應，可是渡口被曹軍佔住了，船靠不了岸。' },
    ] },
  xiakou: { n: '夏口', tier: 4, inn: 70, spawn: [11, 17], ground: ':', song: 'town', quay: 1,
    houses: [['inn', 2, 4], ['arms', 9, 4], ['shop', 16, 4], ['muster', 2, 11]], big: null,
    npcs: [
      { x: 9, y: 9, look: 'zhuge', who: '諸葛亮', ev: 'zhuge2' },
      { x: 13, y: 10, look: 'lusu', who: '魯肅', ev: 'lusu' },
      { x: 9, y: 13, look: 'pangtong', who: '龐統', ev: 'pangtong', hide: 'j_pangtong' },
      { x: 17, y: 12, look: 'ganning', who: '甘寧', ev: 'ganning', hide: 'j_ganning' },
      { x: 15, y: 16, look: 'elder', who: '老漁夫', say: () => '冬至前後，江上偶爾會颳一陣東南風。北方人不知道，我們打魚的都知道。' },
      { x: 6, y: 16, look: 'guard', who: '水寨兵', say: () => '烏林的船都用鐵索連起來了。穩是穩，可要是著了火……嘿。' },
    ] },
};

// 五場戰役。out：野外戰場；with：首領的副將
const LAMPS = {
  l1: { n: '博望坡', zone: 'd1', floors: 1, boss: 'b_xiahoudun', lv: 5, seed: 11, out: 1, with: [['b_xiahoulan', 3]] },
  l2: { n: '長坂坡', zone: 'd2', floors: 2, boss: 'b_caochun', lv: 9, seed: 27, out: 1 },
  l3: { n: '漢津口', zone: 'd3', floors: 2, boss: 'b_wenpin', lv: 13, seed: 35 },
  l4: { n: '三江口', zone: 'd4', floors: 2, boss: 'b_caimao', lv: 17, seed: 48 },
  wulin: { n: '赤壁', zone: 'e', floors: 3, boss: 'b_caocao', lv: 21, seed: 63, with: [['guard', 19], ['guard', 19]] },
};
const bossTeam = L => { const w = L.with || [], b = [L.boss, L.lv]; return w.length > 1 ? [w[0], b, w[1]] : [b, ...w]; };

// 首領戰前後台詞：[說話者, 文字]
const BOSS_TEXT = {
  l1: { pre: [['夏侯惇', '劉備就派這幾個人來攔我？連個像樣的陣仗都沒有！'], ['夏侯蘭', '將軍，此處道路狹窄，兩旁都是枯草，恐怕有詐……'], ['夏侯惇', '怕什麼！全軍壓上！'], ['小蝦皮', '諸葛先生算準了，他們真的追進來了。放火！']],
    post: [['夏侯惇', '火從哪裡來的？！退，快退！'], ['夏侯蘭', '……我勸過將軍的。敗軍之將，任憑處置。'], ['廖化', '聽說你熟知律令，軍中正缺這樣的人。留下來吧。']], join: 'xiahoulan' },
  l2: { pre: [['曹純', '丞相有令，不許放走劉備一人！虎豹騎，踏過去！'], ['趙雲', '小主人在我懷中。要過去，先問我這桿槍！'], ['小蝦皮', '百姓還沒過完橋，我們能多擋一刻是一刻！']],
    post: [['曹純', '此人是誰？竟在萬軍之中來去自如……'], ['張飛', '燕人張翼德在此！誰敢過橋，與我決一死戰！'], ['小蝦皮', '敵軍退了……張將軍這一聲，連河水都像停了。'], ['張飛', '哈哈！橋我拆了，追兵一時過不來。走，俺跟你們一道！']], join: 'zhangfei' },
  l3: { pre: [['文聘', '荊州不能保全，我已無顏見故主。至少這處渡口，我要守住。'], ['小蝦皮', '文將軍，等著上船的，也都是荊州人。'], ['文聘', '……不必多說，亮兵器！']],
    post: [['文聘', '看，江上來船了。是關雲長的旗號。'], ['文聘', '走吧。我今天什麼也沒看見。']] },
  l4: { pre: [['蔡瑁', '北軍不習水戰，丞相的水師全仗我一人操練。你們來得正好，拿你們試刀！'], ['小蝦皮', '拿故鄉換來的官，坐得安穩嗎？'], ['蔡瑁', '放肆！放箭！']],
    post: [['蔡瑁', '我的水寨……丞相不會饒了我的……'], ['小蝦皮', '沒有他，曹軍的船就只能靠鐵索站穩了。快回報周都督！']] },
  mid: { pre: [['張遼', '黃蓋的降船剛到，火就起了。果然是詐降！'], ['張遼', '能趁亂殺到這裡，足見不凡。雁門張遼，請賜教。']], post: [['張遼', '痛快！可惜我得先護著丞相走。後會有期！']] },
  wulin: { pre: [['曹操', '東南風……隆冬時節，竟有東南風。'], ['小蝦皮', '江邊的漁夫都知道，冬至前後會颳這陣風。丞相沒有問過他們。'], ['曹操', '好一個小驛卒！我橫槊江上，號稱八十萬眾，倒讓你給上了一課。'], ['曹操', '但我還沒有輸。來吧！']],
    post: [['曹操', '哈哈哈！勝敗乃兵家常事。天下，還長得很！'], ['曹操', '往華容道，撤！']] },
};
if (typeof module !== 'undefined') module.exports = { FORMS, FORM_KEYS, CHARS, SKILLS, WEAPONS, ARMORS, ITEMS, FOES, ZONES, TOWNS, LAMPS, bossTeam, BOSS_TEXT, T };
