// 霧海燈誓：職業、角色、地形、關卡與劇情資料。不依賴 DOM。
var DATA = {
  // 數值順序：體力 攻擊 防禦 魔防 速度 技巧
  STATS: ['hp', 'atk', 'def', 'res', 'spd', 'skl'],
  STAT_NAME: { hp: '體力', atk: '攻擊', def: '防禦', res: '魔防', spd: '速度', skl: '技巧' },
  WT: { sword: '劍', axe: '斧', spear: '槍', bow: '弓', magic: '術', beast: '爪' },
  // 相剋：鍵勝過值
  TRI: { sword: 'axe', axe: 'spear', spear: 'sword' },
  PROMO: { hp: 5, atk: 3, def: 2, res: 2, spd: 2, skl: 2 },

  CLS: {
    keeper: { name: '見習燈守', up: '曙燈使', wt: 'sword', mov: 5, rng: [1, 1] },
    reef: { name: '礁衛', up: '磐礁將', wt: 'spear', mov: 4, rng: [1, 1] },
    scout: { name: '哨弓手', up: '千里哨', wt: 'bow', mov: 5, rng: [2, 3] },
    tide: { name: '汐醫', up: '潮聖', wt: 'magic', mov: 5, rng: [1, 2], mag: 1 },
    candle: { name: '燭術士', up: '燭賢', wt: 'magic', mov: 4, rng: [1, 2], mag: 1 },
    ship: { name: '船斧手', up: '破浪王', wt: 'axe', mov: 5, rng: [1, 1] },
    gull: { name: '信天騎', up: '天信翼', wt: 'spear', mov: 6, rng: [1, 1], fly: 1 },
    veil: { name: '霧行者', up: '無影客', wt: 'sword', mov: 6, rng: [1, 1] },
    // 敵方：b 為一級數值，g 為每級成長
    fsword: { name: '霧卒', wt: 'sword', mov: 4, rng: [1, 1], b: [15, 7, 3, 1, 5, 4], g: [1.6, .75, .4, .3, .55, .5] },
    fspear: { name: '霧槍兵', wt: 'spear', mov: 4, rng: [1, 1], b: [17, 7, 4, 1, 4, 4], g: [1.7, .75, .55, .2, .45, .5] },
    faxe: { name: '霧斧手', wt: 'axe', mov: 4, rng: [1, 1], b: [19, 8, 3, 0, 3, 3], g: [2, .9, .4, .2, .4, .4] },
    fbow: { name: '霧弓手', wt: 'bow', mov: 4, rng: [2, 3], b: [14, 6, 2, 1, 5, 5], g: [1.4, .75, .3, .3, .55, .6] },
    monk: { name: '靜潮僧', wt: 'magic', mov: 4, rng: [1, 2], mag: 1, snuff: 1, b: [14, 6, 1, 5, 4, 4], g: [1.3, .8, .25, .7, .45, .5] },
    fgull: { name: '霧鴉騎', wt: 'spear', mov: 6, rng: [1, 1], fly: 1, b: [15, 7, 3, 3, 8, 5], g: [1.5, .7, .4, .4, .75, .5] },
    crab: { name: '殼蟹', wt: 'beast', mov: 3, rng: [1, 1], b: [20, 8, 7, 0, 1, 3], g: [2, .9, .8, .1, .2, .4] },
    bcrab: { name: '裂礁巨蟹', wt: 'beast', mov: 3, rng: [1, 1], b: [36, 9, 8, 1, 3, 5], g: [0, 0, 0, 0, 0, 0] },
    brust: { name: '港霸', wt: 'axe', mov: 5, rng: [1, 1], b: [44, 12, 8, 3, 7, 7], g: [0, 0, 0, 0, 0, 0], sk: ['quake'] },
    brope: { name: '獵長', wt: 'spear', mov: 5, rng: [1, 2], b: [50, 14, 9, 6, 11, 9], g: [0, 0, 0, 0, 0, 0], sk: ['rush'] },
    bbell: { name: '雙鐘祭司', wt: 'magic', mov: 4, rng: [1, 2], mag: 1, b: [58, 17, 10, 12, 10, 10], g: [0, 0, 0, 0, 0, 0], sk: ['toll'] },
    bolan: { name: '熄燈者', wt: 'sword', mov: 5, rng: [1, 2], mag: 1, b: [62, 19, 13, 12, 13, 12], g: [0, 0, 0, 0, 0, 0], sk: ['toll'], next: 'btide' },
    btide: { name: '無光之潮', wt: 'beast', mov: 3, rng: [1, 3], mag: 1, b: [84, 21, 13, 10, 10, 11], g: [0, 0, 0, 0, 0, 0], sk: ['quake', 'toll'] }
  },

  // cd 冷卻回合；rng 施放距離；area 影響半徑；mult 攻擊倍率
  SKILL: {
    blade: { name: '燈刃', cd: 3, rng: [1, 1], area: 0, mult: 1.35, pierce: 1, desc: '燃起刀身的火光，無視一半防禦。' },
    dawn: { name: '曙光環', cd: 4, rng: [0, 0], area: 2, mult: 1.1, mag: 1, healToo: 12, desc: '以自身為中心，傷敵並治療兩格內的同伴。' },
    wall: { name: '礁壁', cd: 3, self: { def: 7, res: 7 }, desc: '到下回合前，防禦與魔防提高 7。' },
    quake: { name: '震礁', cd: 3, rng: [0, 0], area: 1, mult: 1.2, desc: '重擊地面，傷害身旁所有敵人。' },
    pierce: { name: '穿霧箭', cd: 3, rng: [2, 4], area: 0, mult: 1.3, sure: 1, desc: '必定命中，射程四格。' },
    rain: { name: '箭雨', cd: 4, rng: [2, 4], area: 1, mult: 1.05, desc: '射向一格與其周圍。' },
    mend: { name: '汐癒', cd: 0, rng: [0, 2], heal: 10, area: 0, desc: '治療兩格內的一名同伴。' },
    chorus: { name: '群汐', cd: 3, rng: [0, 0], area: 3, heal: 10, desc: '治療三格內所有同伴。' },
    burst: { name: '燭爆', cd: 3, rng: [1, 3], area: 1, mult: 1.05, mag: 1, desc: '在遠處引爆燭火，波及周圍。' },
    hundred: { name: '百燭齊明', cd: 5, rng: [1, 3], area: 2, mult: 1.2, mag: 1, desc: '大範圍的燭火之雨。' },
    wave: { name: '破浪斬', cd: 3, rng: [1, 1], area: 0, mult: 1.6, desc: '蓄滿全力的一斧。' },
    sweep: { name: '迴瀾', cd: 3, rng: [0, 0], area: 1, mult: 1.3, desc: '橫掃身旁所有敵人。' },
    dive: { name: '俯衝', cd: 3, rng: [1, 1], area: 0, mult: 1.5, desc: '從高空墜擊單一敵人。' },
    gale: { name: '颶翼', cd: 4, rng: [1, 2], area: 1, mult: 1.15, desc: '以羽翼掀起狂風。' },
    back: { name: '背影', cd: 3, rng: [1, 1], area: 0, mult: 1.25, crit: 50, desc: '繞到身後，暴擊率提高 50。' },
    hide: { name: '霧隱', cd: 3, self: { avo: 45 }, desc: '到下回合前，迴避提高 45。' },
    rush: { name: '緋索', cd: 3, rng: [1, 3], area: 0, mult: 1.3, desc: '甩出長索，遠距抽擊。' },
    toll: { name: '沉鐘', cd: 3, rng: [1, 3], area: 1, mult: 1, mag: 1, desc: '鐘聲化為黑潮。' }
  },

  HERO: {
    luoxi: { name: '洛汐', cls: 'keeper', lv: 1, b: [22, 8, 5, 4, 8, 7], g: [1.9, .85, .5, .5, .8, .7], sk: ['blade', 'dawn'], w: '守燈短劍', lead: 1, bio: '最年輕的見習燈守，在漂燈灣接下了師父留下的火種。' },
    shidun: { name: '石墩', cls: 'reef', lv: 1, b: [27, 8, 10, 1, 3, 5], g: [2.4, .75, .9, .25, .35, .5], sk: ['wall', 'quake'], w: '礁石長槍', bio: '守了三十年海堤的老衛士，話少，飯量大。' },
    fengke: { name: '楓珂', cls: 'scout', lv: 1, b: [19, 8, 4, 3, 7, 9], g: [1.5, .85, .4, .35, .65, .8], sk: ['pierce', 'rain'], w: '哨塔弓', bio: '瞭望塔上的哨兵，能數清三里外船帆的補丁。' },
    hemian: { name: '禾眠', cls: 'tide', lv: 1, b: [17, 6, 2, 7, 6, 6], g: [1.4, .75, .3, .8, .6, .5], sk: ['mend', 'chorus'], w: '潮鈴杖', bio: '島上唯一的醫者，總是想睡，卻從不錯過傷患。' },
    zhushuo: { name: '燭朔', cls: 'candle', lv: 3, b: [16, 8, 2, 5, 5, 6], g: [1.3, 1, .25, .7, .5, .6], sk: ['burst', 'hundred'], w: '無盡燭台', bio: '被學院除名的術士，堅持火光可以計算。' },
    yanjiu: { name: '雁九', cls: 'ship', lv: 3, b: [24, 9, 5, 1, 5, 4], g: [2.3, .95, .5, .25, .5, .5], sk: ['wave', 'sweep'], w: '拆船斧', bio: '鏽錨港的船匠，欠錢從不還，欠情一定還。' },
    ling: { name: '翎', cls: 'gull', lv: 5, b: [18, 7, 4, 3, 8, 5], g: [1.7, .8, .45, .4, .85, .6], sk: ['dive', 'gale'], w: '羽信槍', bio: '騎巨型信天翁送信的少年，沒有送不到的信。' },
    mosheng: { name: '墨笙', cls: 'veil', lv: 6, b: [17, 6, 3, 2, 9, 7], g: [1.5, .8, .4, .35, .9, .8], sk: ['back', 'hide'], w: '無聲雙刃', bio: '曾為靜潮教團熄過七座燈，如今一座一座點回來。' }
  },

  ITEM: {
    salve: { name: '藥草膏', cost: 80, heal: 20, desc: '回復 20 點體力。' },
    tonic: { name: '潮汐靈藥', cost: 220, heal: 99, desc: '完全回復體力。' },
    shell: { name: '貝殼護符', cost: 150, buff: { def: 5, res: 5 }, desc: '到下回合前，防禦與魔防提高 5。' },
    crystal: { name: '潮晶', cost: 900, desc: '五級以上的同伴可用它在營地轉職。' }
  },

  TER: {
    '.': { name: '草地', cost: 1, def: 0, avo: 0 },
    s: { name: '沙灘', cost: 1, def: 0, avo: 0 },
    p: { name: '石板', cost: 1, def: 0, avo: 0 },
    b: { name: '木橋', cost: 1, def: 0, avo: 0 },
    f: { name: '森林', cost: 2, def: 1, avo: 20 },
    h: { name: '丘陵', cost: 2, def: 2, avo: 10 },
    r: { name: '廢墟', cost: 2, def: 1, avo: 15 },
    d: { name: '堡壘', cost: 1, def: 2, avo: 15, heal: 1 },
    g: { name: '燈塔門', cost: 1, def: 0, avo: 0 },
    v: { name: '民家', cost: 1, def: 0, avo: 10 },
    u: { name: '民家（已訪）', cost: 1, def: 0, avo: 10 },
    c: { name: '寶箱', cost: 1, def: 0, avo: 0 },
    o: { name: '空寶箱', cost: 1, def: 0, avo: 0 },
    w: { name: '海水', cost: 99, def: 0, avo: 0, sea: 1 },
    '#': { name: '岩壁', cost: 99, def: 0, avo: 0, wall: 1 },
    L: { name: '燈台（熄滅）', cost: 99, def: 0, avo: 0, wall: 1 },
    l: { name: '燈台（點亮）', cost: 99, def: 0, avo: 0, wall: 1 }
  },

  CH: [
    {
      name: '漂燈灣的火種', theme: 'shore', obj: 'rout', goal: '擊退所有敵人', gold: 300,
      map: [
        'wwwwwwwwffhh..ff',
        'wwwwsss..f.....f',
        'wwwss....L...c..',
        'wwss..f.....ff..',
        'wss...ff.....h..',
        'wss.......L..h..',
        'wss..v....f.....',
        'wwss......ff..L.',
        'wwwss..l.....d..',
        'wwwwsss...f.....',
        'wwwwwwwssffhhfff'],
      start: [[5, 7], [6, 6], [4, 8], [5, 9]],
      foes: [['fsword', 1, 9, 5, 'rush'], ['fsword', 1, 10, 7, 'rush'], ['fspear', 1, 11, 4, 'guard'], ['faxe', 1, 12, 8, 'guard'], ['fbow', 1, 13, 5, 'guard'], ['monk', 1, 13, 3, 'guard'], ['bcrab', 3, 14, 8, 'guard', { name: '裂礁巨蟹', boss: 1, drop: 'tonic' }]],
      waves: [],
      loot: { '5,6': ['salve', '「燈還亮著啊……這罐藥膏妳帶著。」'], '13,2': ['shell', '箱裡放著一枚溫熱的貝殼護符。'] },
      intro: [
        [null, '霧海之上，每座島都有一盞燈。燈亮著，海霧便不敢上岸。'],
        [null, '但今年秋天，燈一座接一座熄了。被霧吞沒的島，再也沒有船回來。'],
        ['luoxi', '師父說只去鄰島看一眼……已經過了十二天。'],
        ['fengke', '洛汐！霧裡有人影上岸，走路沒有聲音！'],
        ['shidun', '是霧僕。老頭子守了三十年堤，頭一回見它們成群。'],
        ['hemian', '呵啊……傷藥我帶了。拜託大家，別讓我太忙。'],
        ['luoxi', '燈台的光能護住我們。靠近熄掉的燈台，就把它點起來。走吧！']],
      outro: [
        ['shidun', '巨蟹的殼上綁著布條。這是……燈守的衣料。'],
        ['luoxi', '是師父的字跡：「火種不可留在灣內，送往無光塔。」'],
        ['fengke', '無光塔？那座塔一百年前就熄了。'],
        ['luoxi', '所以才要有人去點。我去。']]
    },
    {
      name: '鏽錨港的債', theme: 'harbor', obj: 'boss', goal: '擊敗港霸鏽牙', gold: 500,
      join: ['zhushuo', 'yanjiu'],
      map: [
        'ppppwwwwwwwwpppp',
        'pvppwwwwwwwwpppd',
        'ppppbbbbbbbbpppp',
        'pp.pwwwLwwwwpp.p',
        '....wwwwwwww....',
        'f..Lwwppppww.Lvf',
        '....bbpcppbb....',
        '.f..wwppppww..f.',
        'pp.pwwwwwwwwp..p',
        'ppppbbbbbbbbpppp',
        'plppwwwwwwwwpphh'],
      start: [[1, 7], [2, 8], [1, 8], [0, 9], [2, 6], [1, 5]],
      foes: [['fsword', 2, 6, 5, 'rush'], ['faxe', 3, 8, 7, 'rush'], ['fspear', 2, 7, 2, 'rush'], ['fbow', 3, 9, 5, 'guard'], ['fsword', 3, 12, 9, 'guard'], ['fspear', 3, 12, 6, 'guard'], ['monk', 3, 13, 4, 'guard'], ['fbow', 3, 13, 2, 'guard'], ['faxe', 3, 14, 3, 'guard'], ['brust', 5, 15, 1, 'hold', { name: '鏽牙', boss: 1, drop: 'tonic', look: 'xiuya' }]],
      waves: [[4, ['fgull', 3, 8, 0, 'rush'], ['fgull', 3, 10, 10, 'rush']]],
      loot: { '1,1': ['salve', '「鏽牙的人搶走了燈油，這點東西你們拿去。」'], '14,5': ['shell', '「我們躲在地窖裡，謝謝你們。」'], '7,6': ['tonic', '貨艙裡還剩一瓶靈藥。'] },
      intro: [
        [null, '要渡海就得有船。眾人來到鏽錨港，碼頭上卻只聽得見鐵鏈聲。'],
        ['yanjiu', '買船？行。先幫我個忙，港裡來了個混帳，把燈油全賣給了教團。'],
        ['zhushuo', '更正，賣了九成四。剩下的六分，正好夠照亮這條棧橋。'],
        ['luoxi', '教團？'],
        ['zhushuo', '靜潮教團。他們相信只要燈全熄了，海就會安靜。'],
        ['xiuya', '哈！燈亮燈滅關我什麼事，金子可是真的！給我拿下！'],
        ['shidun', '長槍克劍，劍克斧，斧克長槍。看清楚對手再出手。']],
      outro: [
        ['xiuya', '別、別打了！教團的人往藏星林去了，領頭的叫緋纜！'],
        ['yanjiu', '船修好了，船資嘛……你們替港裡點了燈，算我欠的。'],
        ['luoxi', '那就上船，雁九。'],
        ['yanjiu', '我可沒說我要……唉，行吧。']]
    },
    {
      name: '藏星林的獵場', theme: 'forest', obj: 'reach', goal: '洛汐抵達東北方的燈塔門', gold: 700, crystal: 2,
      join: ['ling'], exit: [14, 1],
      map: [
        'ffhhf..fff##ffff',
        'fv..f...f.##..gf',
        'f....L..f..#..pf',
        'ff......hh....pf',
        '.f..ff..hh.L..ff',
        '....ff.....f...f',
        '.L......f..f..df',
        '......wwff......',
        'f....wwwwb..L.h.',
        'ff..fwwwwb...hhc',
        'ffffffwwwwffffff'],
      start: [[1, 7], [2, 8], [0, 6], [1, 8], [2, 7], [0, 7], [3, 8]],
      foes: [['fsword', 4, 6, 5, 'rush'], ['faxe', 4, 7, 3, 'rush'], ['fbow', 4, 8, 6, 'guard'], ['fspear', 4, 9, 8, 'guard'], ['crab', 4, 11, 7, 'guard'], ['monk', 5, 10, 5, 'guard'], ['fgull', 4, 12, 5, 'guard'], ['fbow', 5, 13, 4, 'guard'], ['fspear', 5, 12, 3, 'guard'], ['brope', 7, 14, 2, 'hold', { name: '緋纜', boss: 1, drop: 'crystal', look: 'feilan' }]],
      hero_foe: ['mosheng', 10, 3, 'guard'],
      waves: [[5, ['fsword', 5, 0, 4, 'rush'], ['fgull', 5, 2, 1, 'rush']]],
      loot: { '1,1': ['tonic', '「林子裡有個蒙面人，半夜偷偷替我們添過燈油。」'], '15,9': ['crystal', '樹根下藏著一枚潮晶。'] },
      intro: [
        [null, '藏星林終年不見星。相傳星星都躲進了樹冠，等霧散了才肯出來。'],
        ['ling', '收件人洛汐，對吧？林子太密，信天翁差點撞樹！信是一位老燈守寄的。'],
        ['luoxi', '師父還活著！信上說……「林中有個孩子，他熄過燈，卻留著火柴。請妳叫住他。」'],
        ['feilan', '小火苗，到此為止。墨笙，去把她的燈熄了。'],
        ['mosheng', '……是。'],
        ['hemian', '那個人的手在發抖呢。洛汐，去跟他說說話吧。讓洛汐站到他身旁，選「勸說」。']],
      outro: [
        [null, '塔門後的燈室積滿灰塵。洛汐擦亮鏡片，光穿過樹冠，像星星一顆顆亮起。'],
        ['ling', '哇，原來真的藏在這裡！'],
        ['luoxi', '師父的下一個記號，指向雙鐘廢寺。'],
        ['zhushuo', '另外，這些潮晶能讓我們更進一步。五級以上的人，紮營時可以轉職。']]
    },
    {
      name: '雙鐘廢寺', theme: 'temple', obj: 'lamps', goal: '同時點亮場上所有燈台', gold: 900, crystal: 3,
      map: [
        '##pppp####pppp##',
        '#LpprppppppprpL#',
        'pppp..rppr..pppp',
        'prp....pp....prp',
        'ppp.f..pp..f.ppp',
        '##pp..dppd..pp##',
        '##pp..pppp..pp##',
        'prp.f..pp..f.prp',
        'ppp....pp....ppc',
        '#Lpprrppppprrp##',
        '##ppppppppppppL#'],
      start: [[6, 10], [7, 9], [8, 10], [9, 10], [7, 10], [8, 9], [5, 10], [6, 8]],
      foes: [['fsword', 6, 3, 7, 'rush'], ['fspear', 6, 12, 7, 'rush'], ['faxe', 7, 7, 5, 'guard'], ['fbow', 6, 9, 5, 'guard'], ['monk', 7, 2, 6, 'guard'], ['monk', 7, 13, 6, 'guard'], ['fgull', 6, 4, 3, 'guard'], ['fgull', 6, 11, 3, 'guard'], ['fsword', 7, 2, 2, 'guard'], ['fspear', 7, 13, 2, 'guard'], ['crab', 7, 8, 3, 'guard'], ['bbell', 9, 7, 1, 'guard', { name: '沉鳴', boss: 1, drop: 'crystal', look: 'chenming' }]],
      waves: [[4, ['faxe', 7, 0, 3, 'rush'], ['fbow', 7, 15, 3, 'rush']], [7, ['fsword', 8, 0, 2, 'rush'], ['fgull', 7, 15, 2, 'rush']]],
      loot: { '15,8': ['tonic', '供桌下的箱子裡有一瓶靈藥。'] },
      intro: [
        [null, '廢寺有兩口鐘。一口報潮，一口報喪。如今兩口一起響著。'],
        ['chenming', '燈是傷口。海因為它而疼，因為疼而吼。熄了它，萬物就能安睡。'],
        ['luoxi', '睡著的島上，沒有一個人醒來過。'],
        ['zhushuo', '寺裡有四座燈台。全部同時點亮，鐘聲就會被光蓋過去。'],
        ['fengke', '靜潮僧會把燈再熄掉。先盯住他們！']],
      outro: [
        ['chenming', '光……原來是暖的。我都忘了。'],
        ['chenming', '去塔頂吧。教主歐嵐，正是妳師父的師兄。他熄掉的第一盞燈，是他自己的。'],
        ['luoxi', '師父一個人去見他了……'],
        ['shidun', '那就別讓老人家等。']]
    },
    {
      name: '無光塔', theme: 'tower', obj: 'boss', goal: '擊敗歐嵐，點亮無光塔', gold: 0,
      map: [
        '####pppppppp####',
        '#LppprppppprppL#',
        '#pppppp##pppppp#',
        'wwbwwpp##ppwwbww',
        'wwbwwpppppppwbww',
        'wwbwwwwbbwwwwbww',
        'pppprwwbbwwrpppp',
        'pdpppwwbbwwpppdp',
        'pppppppppppppppp',
        '#lpprppppppprpl#',
        '####pppppppp####'],
      start: [[7, 9], [8, 9], [6, 9], [9, 9], [6, 10], [9, 10], [7, 10], [8, 10]],
      foes: [['fspear', 8, 7, 6, 'rush'], ['fsword', 8, 2, 7, 'rush'], ['faxe', 8, 13, 7, 'rush'], ['fbow', 8, 6, 4, 'guard'], ['fbow', 8, 9, 4, 'guard'], ['monk', 9, 3, 2, 'guard'], ['monk', 9, 12, 2, 'guard'], ['fspear', 9, 2, 4, 'guard'], ['faxe', 9, 13, 4, 'guard'], ['fgull', 8, 5, 2, 'guard'], ['fgull', 8, 10, 2, 'guard'], ['crab', 9, 8, 4, 'guard'], ['bolan', 11, 7, 1, 'hold', { name: '歐嵐', boss: 1, look: 'oulan' }]],
      waves: [[5, ['fgull', 9, 0, 6, 'rush'], ['fgull', 9, 15, 6, 'rush']]],
      loot: {},
      intro: [
        [null, '塔底的海沒有波紋。一百年來，這裡是霧出生的地方。'],
        ['oulan', '妳就是他選的孩子。他在上面，睡得很安穩。'],
        ['luoxi', '把師父還給我。'],
        ['oulan', '我也曾守過燈。那一夜燈亮著，船還是沉了。我的妻子、孩子，都在光裡沉下去。'],
        ['oulan', '既然光救不了人，何必讓人盼著它？'],
        ['luoxi', '燈不能替船掌舵。可是有燈，就有人知道你在等他回來。'],
        ['luoxi', '大家，這是最後一盞了！']],
      phase: [
        ['oulan', '不夠……光還是不夠！海啊，把我也帶走吧！'],
        [null, '黑潮自塔底升起，吞沒了歐嵐的身影。'],
        ['luoxi', '那不是海。那是他一百個不敢點燈的夜晚！']],
      outro: [
        [null, '黑潮退去。洛汐捧著火種，走完最後十二級階梯。'],
        [null, '無光塔亮了。那道光越過藏星林、鏽錨港與漂燈灣，霧像晨露一樣散開。'],
        ['oulan', '啊……看得見岸了。'],
        ['hemian', '洛汐，樓上有人在打呼。是妳師父，他沒事，只是睡著了。'],
        ['mosheng', '七座燈，我還欠四座。', 'mosheng'],
        ['yanjiu', '船資照舊，欠著！'],
        ['luoxi', '那就出發吧。還有好多盞燈在等人回來。'],
        [null, '《霧海燈誓》　全劇終']]
    }
  ],
  RECRUIT: [
    ['luoxi', '你留著火柴，對不對？'],
    ['mosheng', '……熄了七座燈，每一座我都記得名字。'],
    ['luoxi', '那就一座一座點回來。我陪你。'],
    ['mosheng', '……借個火。']]
};
if (typeof module !== 'undefined') module.exports = DATA;
