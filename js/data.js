/* 蒼嵐戰紀 — 原創世界觀資料 */
(function (root) {
  const D = {};
  D.W = 18; D.H = 37;

  D.TERRAIN = {
    '.': { name: '平原', cost: 1, def: 1.0, color: '#8fae62' },
    'f': { name: '森林', cost: 2, def: 0.85, color: '#4f7a46' },
    'h': { name: '丘陵', cost: 2, def: 0.8, color: '#b0975c' },
    'r': { name: '淺灘', cost: 3, def: 1.25, color: '#6fa8b8' },
    'w': { name: '大河', cost: 99, def: 1, color: '#3f6f93' },
    's': { name: '海', cost: 99, def: 1, color: '#2f6f8c' },
    'm': { name: '高山', cost: 99, def: 1, color: '#6d675f' },
  };

  D.FACTIONS = {
    chi: { name: '魏', color: '#c4483b', ruler: '曹操', motto: '坐鎮北疆，騎兵凌厲', perk: '騎兵傷害 +10%' },
    qing: { name: '吳', color: '#2f7fc1', ruler: '孫權', motto: '獨據東岸三城，商貿興盛', perk: '金收入 +15%' },
    xuan: { name: '蜀', color: '#7a58a8', ruler: '劉備', motto: '據台中盆地，山城為壘', perk: '受到傷害 -15%' },
    jin: { name: '袁', color: '#c99a1e', ruler: '袁紹', motto: '嘉南沃野，兵糧充足', perk: '糧收入 +15%' },
    n: { name: '群雄', color: '#8b8b8b', ruler: '', motto: '', perk: '' },
  };

  D.CITIES = [
    ['台北', 12, 3, 'chi'],
    ['花蓮', 13, 14, 'qing'],
    ['台中', 5, 12, 'xuan'],
    ['台南', 2, 24, 'jin'],
    ['新竹', 8, 5, 'chi'],
    ['玉里', 10, 21, 'qing'],
    ['埔里', 8, 14, 'xuan'],
    ['嘉義', 3, 19, 'n'],
    ['高雄', 3, 28, 'jin'],
    ['恆春', 6, 34, 'n'],
    ['宜蘭', 14, 6, 'n'],
    ['台東', 8, 27, 'qing'],
  ];

  D.WIN_CITIES = 9;
  // 各勢力開局資源：[主城兵力, 副城兵力, 每城金]，依電腦對戰勝率調整
  D.GARRISON = { 嘉義: 4500, 恆春: 4000, 宜蘭: 6000 }; // 中立城守軍
  D.SHU_GUARD = 0.15; // 蜀軍受到傷害的減免
  D.START = { chi: [7000, 4500, 1700], qing: [8500, 4500, 2100], xuan: [8500, 5500, 2200], jin: [7000, 4500, 1600] };
  // 台灣地形：每格約 12 公里。s 海、m 高山、h 丘陵／山道、f 森林、w 河、r 可涉水處
  D.MAP = [
    'ssssssssssssssssss',
    'sssssssssssshhssss',
    'ssssssssss...h..ss',
    'ssssssss..ff.h..ss',
    'ssssssss....fhh.ss',
    'sssssss....fhh.sss',
    'sssssss.fhhmmh.sss',
    'ssssss..hhmmm..sss',
    'ssssss..hhmmmm..ss',
    'sssssf.hhmmmmf.sss',
    'sssss...hmmmmf.sss',
    'ssss...hmmmmm.ssss',
    'ssss...h.m.hh.ssss',
    'sss...hhf.hmfsssss',
    'sss....h.fmm..ssss',
    'ss.......mm.fsssss',
    'sswwrwwrfmmfmsssss',
    's..f.h.mmmffmsssss',
    's....hfmmmm.msssss',
    's...hhfmmm.mssssss',
    's.f..h.mmm..msssss',
    's...h.mmm..mssssss',
    's..fhhhhh..mssssss',
    '....h.mmf.msssssss',
    's....r.mm.fsssssss',
    's...w.mm..ssssssss',
    'ss...wmmffssssssss',
    'ss..wrm..sssssssss',
    'ss..r.mm.sssssssss',
    'ss.wfmmhssssssssss',
    'ssss.fmhssssssssss',
    'ssss.hhsssssssssss',
    'sssssfhfssssssssss',
    'sssss.hsssssssssss',
    'ssssss..ssssssssss',
    'ssssss.sssssssssss',
    'ssssssssssssssssss',
  ];

  // 單挑絕招名（未列者用通用名）
  D.FINISHER = {
    關羽: '偃月破陣', 張飛: '長坂怒喝', 趙雲: '銀龍七進', 呂布: '畫戟裂空', 馬超: '西涼獅突', 黃忠: '老驥揚弓', 典韋: '雙戟惡來', 許褚: '虎癡裂石',
    夏侯惇: '拔矢奮戰', 張遼: '夜襲合肥', 太史慈: '酣戰神亭', 甘寧: '錦帆百騎', 顏良: '河北第一刀', 文醜: '紫電連刺', 張郃: '巧變連環', 孫尚香: '弓腰飛羽',
    曹操: '橫槊賦志', 劉備: '雌雄雙斬', 孫權: '射虎之勢', 袁紹: '四世威光', 孟獲: '南蠻蠻勁', 祝融: '火刃飛舞', 馬岱: '伏雪一刀', 公孫瓚: '白馬衝鋒', 周瑜: '赤壁劍舞',
  };
  D.SKILLS = {
    猛將: '戰法傷害 +25%', 火神: '火計傷害與成功率提升', 鐵壁: '受到傷害 -15%', 神射: '弓兵傷害 +20%',
    騎神: '騎兵傷害 +20%', 築城: '建設費用 -25%、修繕加倍', 商才: '駐城金收入 +15%', 農政: '駐城糧收入 +15%',
    仁德: '登用成功率大增', 鬼謀: '計略成功率 +20%', 練兵: '訓練效果加倍', 無: '—',
  };

  // [姓名, 統率, 武力, 智力, 政治, 特技, 所在(勢力代號=主城; 城名=群雄守將; 空=在野)]
  // 三國歷史人物；能力值與特技為本作自訂。順序即武將編號，存檔會依此對應
  D.OFFICERS = [
    ['曹操', 93, 74, 91, 92, '鬼謀', 'chi'], ['夏侯惇', 86, 90, 58, 62, '猛將', 'chi'], ['郭嘉', 52, 24, 96, 80, '鬼謀', 'chi'], ['典韋', 62, 94, 34, 28, '鐵壁', 'chi'], ['荀彧', 56, 20, 93, 96, '商才', 'chi'],
    ['孫權', 80, 66, 81, 89, '仁德', 'qing'], ['周瑜', 94, 72, 95, 82, '火神', 'qing'], ['太史慈', 82, 92, 64, 56, '神射', 'qing'], ['陸遜', 91, 62, 93, 84, '火神', 'qing'], ['魯肅', 76, 50, 90, 91, '商才', '台東'],
    ['劉備', 82, 73, 76, 83, '仁德', 'xuan'], ['關羽', 94, 96, 74, 63, '猛將', 'xuan'], ['諸葛亮', 92, 32, 98, 95, '鬼謀', 'xuan'], ['張飛', 84, 97, 36, 26, '猛將', 'xuan'], ['黃月英', 48, 30, 86, 78, '築城', 'xuan'],
    ['袁紹', 81, 70, 68, 74, '練兵', 'jin'], ['顏良', 80, 92, 42, 34, '猛將', 'jin'], ['田豐', 66, 28, 92, 86, '鬼謀', 'jin'], ['文醜', 78, 93, 30, 28, '騎神', 'jin'], ['沮授', 78, 34, 89, 88, '農政', 'jin'],
    ['張遼', 92, 91, 78, 60, '騎神', '新竹'], ['許褚', 64, 95, 34, 24, '鐵壁', '新竹'],
    ['甘寧', 84, 93, 70, 30, '神射', '玉里'], ['張昭', 38, 14, 82, 95, '農政', '玉里'],
    ['趙雲', 90, 95, 76, 66, '騎神', '埔里'], ['糜竺', 34, 32, 66, 86, '商才', '埔里'],
    ['呂布', 88, 99, 28, 18, '騎神', '嘉義'], ['陳宮', 74, 50, 88, 80, '練兵', '嘉義'],
    ['張郃', 89, 88, 72, 58, '鐵壁', '高雄'], ['審配', 72, 58, 74, 78, '築城', '高雄'],
    ['孟獲', 76, 86, 44, 46, '鐵壁', '恆春'], ['祝融', 70, 84, 40, 32, '猛將', '恆春'],
    ['馬超', 87, 96, 46, 28, '騎神', '宜蘭'], ['馬岱', 77, 82, 54, 46, '騎神', '宜蘭'],
    ['公孫瓚', 82, 84, 62, 48, '騎神', ''], ['田豫', 79, 68, 77, 72, '練兵', ''],
    ['黃忠', 85, 93, 60, 50, '神射', ''], ['龐統', 78, 34, 96, 84, '火神', ''], ['司馬懿', 95, 60, 96, 92, '鬼謀', ''], ['貂蟬', 30, 28, 80, 66, '仁德', ''], ['孫尚香', 68, 83, 66, 58, '神射', '台東'], ['華佗', 24, 36, 78, 70, '農政', ''],
  ];

  D.UNIT_TYPES = {
    spear: { name: '槍兵', mp: 5, atk: 1.0, range: 1, icon: '槍', tactic: { name: '突刺', cost: 25, mult: 1.55, desc: '重擊並可能逼退敵軍' } },
    bow: { name: '弓兵', mp: 5, atk: 0.85, range: 2, icon: '弓', tactic: { name: '亂射', cost: 30, mult: 1.25, desc: '波及目標周圍的敵軍' } },
    horse: { name: '騎兵', mp: 7, atk: 1.1, range: 1, icon: '騎', tactic: { name: '突擊', cost: 30, mult: 1.7, desc: '猛烈衝鋒，削減敵方氣力' } },
    siege: { name: '井闌', mp: 4, atk: 0.6, range: 2, icon: '械', tactic: { name: '投石', cost: 30, mult: 1.4, desc: '對城池傷害極高' } },
  };
  // 相剋: 槍 > 騎 > 弓 > 槍
  D.COUNTER = { spear: 'horse', horse: 'bow', bow: 'spear' };

  D.BUILDINGS = {
    farm: { name: '農田', icon: '農', cost: 300, desc: '每月糧 +900/級' },
    market: { name: '市集', icon: '市', cost: 350, desc: '每月金 +140/級' },
    barracks: { name: '兵舍', icon: '兵', cost: 400, desc: '徵兵量 +25%/級' },
    smith: { name: '冶坊', icon: '冶', cost: 600, desc: '出征部隊攻防 +5%/級' },
    academy: { name: '書院', icon: '書', cost: 500, desc: '搜索與計略加成' },
  };

  root.GameData = D;
  if (typeof module !== 'undefined') module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
