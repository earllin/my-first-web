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
  qinghe: { n: '阮青禾', t: '荊州驛卒', hp: 1.0, str: 1.0, int: 1.05, agi: 1.35, sk: [['fire', 1], ['rally', 5], ['blaze', 12]],
    look: { fem: 1, skin: '#eab98c', hair: '#3a2430', hat: 'scarf', hatC: '#d8472b', body: '#2f8a80', trim: '#f0d9a0', cape: null, wp: 'sword' } },
  liaohua: { n: '廖化', t: '山寨舊將', hp: 1.12, str: 1.08, int: .7, agi: .95, sk: [['wall', 3], ['rally', 9]],
    look: { skin: '#cf9560', hair: '#2a2024', hat: 'band', hatC: '#c9a13a', body: '#7a5a34', trim: '#d8b45c', cape: null, wp: 'blade', beard: 'short' } },
  yueying: { n: '黃月英', t: '沔南巧匠', hp: .84, str: .74, int: 1.5, agi: 1.05, sk: [['heal', 1], ['rock', 4], ['healall', 9], ['quake', 15]],
    look: { fem: 1, skin: '#d9a067', hair: '#a8622c', hat: 'bun', hatC: '#4fa3a0', body: '#8b4a6b', trim: '#f2dfb0', cape: null, wp: 'fan' } },
  xiahoulan: { n: '夏侯蘭', t: '知法軍正', hp: 1.05, str: 1.02, int: 1.0, agi: 1.0, sk: [['daze', 1], ['wall', 6]],
    look: { skin: '#e2ae82', hair: '#2b2730', hat: 'helm', hatC: '#7f8c98', body: '#55687a', trim: '#cfd6d8', cape: '#7a2f38', wp: 'spear', beard: 'thin' } },
  zhaoyun: { n: '趙雲', t: '常山虎將', hp: 1.12, str: 1.3, int: .95, agi: 1.3, sk: [['rally', 1], ['rock', 10]],
    look: { skin: '#edc09a', hair: '#24242e', hat: 'plume', hatC: '#e6ecec', body: '#c9d4d6', trim: '#4f97b8', cape: '#3f7fa6', wp: 'spear' } },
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
  b_xiahoulan: { n: '夏侯蘭', k: 1.3, hp: 3.6, agi: 1.1, boss: 1, weak: 'fire', cast: ['daze'], look: CHARS.xiahoulan.look },
  b_caochun: { n: '曹純', k: 1.42, hp: 5.6, agi: 1.4, boss: 1, weak: 'rock', cast: ['rally'], look: { skin: '#e6b48a', hair: '#26222c', hat: 'plume', hatC: '#3a3f5c', body: '#343b5e', trim: '#e0b64a', cape: '#8c2f34', wp: 'spear', horse: '#33272b', beard: 'thin' } },
  b_caoren: { n: '曹仁', k: 1.5, hp: 5.8, agi: .9, boss: 1, weak: 'water', def: 1.35, cast: ['wall', 'rock'], look: { skin: '#d49a6c', hair: '#2a2226', hat: 'horn', hatC: '#6a7078', body: '#4a5564', trim: '#d0a848', cape: '#27406b', wp: 'blade', beard: 'full' } },
  b_wenpin: { n: '文聘', k: 1.48, hp: 4.7, agi: 1.15, boss: 1, weak: 'fire', cast: ['flood', 'heal'], look: { skin: '#c98d5e', hair: '#2b2328', hat: 'helm', hatC: '#2d6e78', body: '#25606c', trim: '#e2d6a4', cape: '#16404c', wp: 'spear', beard: 'short' } },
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
      { x: 11, y: 7, look: 'zhuge', who: '諸葛亮', ev: 'zhuge' },
      { x: 8, y: 12, look: 'liaohua', who: '廖化', ev: 'liaohua', hide: 'j_liaohua' },
      { x: 14, y: 14, look: 'woman', who: '農婦', say: f => f.l1 ? '烽火又亮了！夜裡看得見光，心就不慌。' : '烽臺一熄，沿江各縣就斷了音訊。大家都在收拾行李。' },
      { x: 6, y: 15, look: 'kid', who: '孩童', say: () => '陣形要相剋！鋒矢破雁行，雁行破方圓，方圓破鋒矢。我用石頭排過好多次！' },
      { x: 17, y: 16, look: 'guard', who: '守卒', say: () => '城外往東北走就是博望臺。路上記得帶糧，斷糧的話士兵會一路逃散。' },
    ] },
  dangyang: { n: '當陽', tier: 2, inn: 25, spawn: [11, 17], ground: '.', song: 'town',
    houses: [['shop', 2, 2], ['inn', 9, 3], ['muster', 16, 2], ['arms', 2, 10]], big: null,
    npcs: [
      { x: 13, y: 11, look: 'zhaoyun', who: '趙雲', ev: 'zhaoyun', hide: 'j_zhaoyun' },
      { x: 17, y: 12, look: 'elder', who: '老翁', say: f => f.l2 ? '橋頭的火光照著逃難的人，一夜走了上萬。姑娘，這是積德啊。' : '虎豹騎一日一夜能追三百里。硬碰硬不行，聽說他們最怕落石。' },
      { x: 9, y: 15, look: 'woman', who: '難民', say: () => '我們從新野走到這裡，鞋都磨穿了。只要東邊的橋還在，就還有路。' },
      { x: 5, y: 15, look: 'man', who: '鐵匠', say: () => '敵兵只剩三成人馬的時候，不妨「勸降」。降卒會編入義勇，可以拿來補兵。' },
    ] },
  jiangling: { n: '江陵', tier: 3, inn: 45, spawn: [11, 17], ground: ':', song: 'town',
    houses: [['arms', 2, 3], ['shop', 2, 10], ['inn', 15, 10], ['muster', 15, 3]], big: [8, 2],
    npcs: [
      { x: 9, y: 9, look: 'huangzhong', who: '黃忠', ev: 'huangzhong', hide: 'j_huangzhong' },
      { x: 13, y: 13, look: 'weiyan', who: '魏延', ev: 'weiyan', hide: 'j_weiyan' },
      { x: 6, y: 15, look: 'man', who: '船工', say: () => '曹仁的重甲刀砍不動，可是一泡水就走不了路。盾甲兵也是一樣。' },
      { x: 16, y: 15, look: 'woman', who: '布商', say: f => f.l3 ? '商船又敢靠岸了，這都要謝謝那把火。' : '江陵存著荊州大半的軍糧，難怪曹軍搶著要。' },
    ] },
  xiakou: { n: '夏口', tier: 4, inn: 70, spawn: [11, 17], ground: ':', song: 'town', quay: 1,
    houses: [['inn', 2, 4], ['arms', 9, 4], ['shop', 16, 4], ['muster', 2, 11]], big: null,
    npcs: [
      { x: 13, y: 10, look: 'lusu', who: '魯肅', ev: 'lusu' },
      { x: 9, y: 13, look: 'pangtong', who: '龐統', ev: 'pangtong', hide: 'j_pangtong' },
      { x: 17, y: 12, look: 'ganning', who: '甘寧', ev: 'ganning', hide: 'j_ganning' },
      { x: 15, y: 16, look: 'elder', who: '老漁夫', say: () => '冬至前後，江上偶爾會颳一陣東南風。北方人不知道，我們打魚的都知道。' },
      { x: 6, y: 16, look: 'guard', who: '水寨兵', say: () => '烏林的船都用鐵索連起來了。穩是穩，可要是著了火……嘿。' },
    ] },
};

const LAMPS = {
  l1: { n: '博望臺', zone: 'd1', floors: 1, boss: 'b_xiahoulan', lv: 5, seed: 11 },
  l2: { n: '長坂臺', zone: 'd2', floors: 2, boss: 'b_caochun', lv: 9, seed: 27 },
  l3: { n: '江陵臺', zone: 'd3', floors: 2, boss: 'b_caoren', lv: 13, seed: 35 },
  l4: { n: '漢津臺', zone: 'd4', floors: 2, boss: 'b_wenpin', lv: 17, seed: 48 },
  wulin: { n: '烏林水寨', zone: 'e', floors: 3, boss: 'b_caocao', lv: 21, seed: 63 },
};

// 首領戰前後台詞：[說話者, 文字]
const BOSS_TEXT = {
  l1: { pre: [['夏侯蘭', '站住。擅闖軍臺者，依律當斬。'], ['阮青禾', '這座烽臺是給百姓報平安的，不該由你來熄。'], ['夏侯蘭', '……軍令如山。拔刀吧！']],
    post: [['夏侯蘭', '我讀了半輩子律令，卻忘了律令是為誰而寫。'], ['夏侯蘭', '若不嫌棄敗軍之將，請讓我隨你們走。']], join: 'xiahoulan' },
  l2: { pre: [['曹純', '一群難民，也敢擋虎豹騎的路？'], ['趙雲', '你們追的是扶老攜幼的百姓，算什麼精銳！'], ['曹純', '哼，踏過去！']],
    post: [['曹純', '竟有人能停住虎豹騎……撤！'], ['阮青禾', '點火！讓過橋的人看清腳下。']] },
  l3: { pre: [['曹仁', '我守的城，還沒有人攻破過。'], ['阮青禾', '我不要城。我只要臺上的那把火。'], ['曹仁', '有趣。那就看你爬不爬得上來。']],
    post: [['曹仁', '好膽色。這座臺讓給你，下回可沒這麼便宜。']] },
  l4: { pre: [['文聘', '荊州不能保全，我已無顏見故主。至少這條江，我要守住。'], ['阮青禾', '文將軍，江的兩岸都是荊州人。'], ['文聘', '……不必多說，亮兵器！']],
    post: [['文聘', '風向要變了。去烏林吧，別讓這把火白點。']] },
  mid: { pre: [['張遼', '能走到這裡，足見不凡。雁門張遼，請賜教。']], post: [['張遼', '痛快！丞相就在前面，能不能過，看你們了。']] },
  wulin: { pre: [['曹操', '一個送信的小卒，竟把我沿江的烽臺全點亮了。'], ['阮青禾', '送信的人只懂一件事：信要送到，路要讓人走得通。'], ['曹操', '說得好！我平生愛才，可惜你我今日只能有一人看見日出。']],
    post: [['曹操', '東南風……哈哈哈！天意如此，非戰之罪！'], ['曹操', '小驛卒，我記住你了。往華容道，撤！']] },
};
if (typeof module !== 'undefined') module.exports = { FORMS, FORM_KEYS, CHARS, SKILLS, WEAPONS, ARMORS, ITEMS, FOES, ZONES, TOWNS, LAMPS, BOSS_TEXT, T };
