export interface TierConfig {
  tier: number;
  name: string;
  enName: string;
  radius: number;
  score: number;
  spawnWeight: number;
  primaryColor: string;
  accentColor: string;
  glowColor: string;
  title: string;
  blessing: string;
}

export const BOARD_WIDTH = 360;
export const BOARD_HEIGHT = 500;
export const DROP_Y = 46;
export const DANGER_Y = 94;
export const DANGER_HOLD_SECONDS = 3.5;

export const TIERS: TierConfig[] = [
  {
    tier: 0,
    name: '金色小铃铛',
    enName: 'Jingle Bell',
    radius: 15,
    score: 2,
    spawnWeight: 34,
    primaryColor: '#f6c445',
    accentColor: '#d9383a',
    glowColor: 'rgba(255, 214, 102, 0.55)',
    title: '初雪摇铃人',
    blessing: '叮叮当，好运正顺着铃声向你靠近！',
  },
  {
    tier: 1,
    name: '红宝石彩球',
    enName: 'Ruby Bauble',
    radius: 20,
    score: 4,
    spawnWeight: 28,
    primaryColor: '#d93848',
    accentColor: '#ffd977',
    glowColor: 'rgba(240, 84, 102, 0.55)',
    title: '彩灯点亮官',
    blessing: '愿你的每一天都像圣诞彩球一样闪闪发亮！',
  },
  {
    tier: 2,
    name: '薄荷拐杖糖',
    enName: 'Peppermint',
    radius: 25,
    score: 8,
    spawnWeight: 21,
    primaryColor: '#fff5f5',
    accentColor: '#e23b4b',
    glowColor: 'rgba(255, 148, 162, 0.5)',
    title: '甜蜜糖果匠',
    blessing: '生活有点苦时，记得尝一口圣诞薄荷糖。',
  },
  {
    tier: 3,
    name: '姜饼小人',
    enName: 'Gingerbread',
    radius: 31,
    score: 16,
    spawnWeight: 12,
    primaryColor: '#c97a3e',
    accentColor: '#fff6e8',
    glowColor: 'rgba(232, 159, 92, 0.5)',
    title: '暖炉烘焙师',
    blessing: '刚出炉的姜饼香气，祝你整个冬天暖呼呼！',
  },
  {
    tier: 4,
    name: '圣诞布丁',
    enName: 'Yule Pudding',
    radius: 37,
    score: 32,
    spawnWeight: 5,
    primaryColor: '#6d3c27',
    accentColor: '#fff9ef',
    glowColor: 'rgba(255, 224, 178, 0.5)',
    title: '平安夜甜点主厨',
    blessing: '把所有烦恼都融进香甜奶油和热可可里吧！',
  },
  {
    tier: 5,
    name: '胖雪人',
    enName: 'Snowman',
    radius: 44,
    score: 64,
    spawnWeight: 0,
    primaryColor: '#eef8ff',
    accentColor: '#ef5350',
    glowColor: 'rgba(173, 224, 255, 0.55)',
    title: '初雪堆雪大师',
    blessing: '愿这个冬天的每一场雪，都落成你的好消息！',
  },
  {
    tier: 6,
    name: '红鼻驯鹿',
    enName: 'Rudolph',
    radius: 52,
    score: 128,
    spawnWeight: 0,
    primaryColor: '#b97b4c',
    accentColor: '#ff4252',
    glowColor: 'rgba(255, 108, 108, 0.55)',
    title: '极光驯鹿领航员',
    blessing: '红鼻子驯鹿已经认准你的坐标，礼盒正在派送！',
  },
  {
    tier: 7,
    name: '冬青花环',
    enName: 'Holly Wreath',
    radius: 61,
    score: 256,
    spawnWeight: 0,
    primaryColor: '#1f7a4c',
    accentColor: '#e53945',
    glowColor: 'rgba(84, 214, 142, 0.55)',
    title: '圣诞门环守护者',
    blessing: '挂上常青花环，迎接一整年的平安喜乐！',
  },
  {
    tier: 8,
    name: '圣诞老人',
    enName: 'Santa Claus',
    radius: 71,
    score: 512,
    spawnWeight: 0,
    primaryColor: '#d92f3d',
    accentColor: '#fff8ec',
    glowColor: 'rgba(255, 118, 126, 0.6)',
    title: '圣诞老人亲传弟子',
    blessing: 'Ho Ho Ho！你的圣诞愿望清单已被优先置顶！',
  },
  {
    tier: 9,
    name: '星光水晶球',
    enName: 'Snow Globe',
    radius: 82,
    score: 1024,
    spawnWeight: 0,
    primaryColor: '#56a8e8',
    accentColor: '#ffe082',
    glowColor: 'rgba(130, 206, 255, 0.65)',
    title: '冬夜造梦星辰师',
    blessing: '把漫天星光和初雪装进水晶球，统统送给你！',
  },
  {
    tier: 10,
    name: '璀璨大圣诞树',
    enName: 'Grand Tree',
    radius: 95,
    score: 2048,
    spawnWeight: 0,
    primaryColor: '#1d8a55',
    accentColor: '#ffd54f',
    glowColor: 'rgba(255, 223, 107, 0.85)',
    title: '璀璨圣诞树大师',
    blessing: '你亲手点亮了圣诞奇迹之树，愿来年万事胜意！',
  },
];

export const MAX_TIER = TIERS.length - 1;

export function pickRandomSpawnTier(): number {
  const total = TIERS.reduce((sum, item) => sum + item.spawnWeight, 0);
  let r = Math.random() * total;
  for (const item of TIERS) {
    if (item.spawnWeight <= 0) continue;
    r -= item.spawnWeight;
    if (r <= 0) return item.tier;
  }
  return 0;
}

export function getPlayerHonor(maxTier: number, score: number): { title: string; blessing: string } {
  const clamped = Math.max(0, Math.min(MAX_TIER, maxTier));
  const tierInfo = TIERS[clamped];
  if (clamped >= MAX_TIER && score >= 6000) {
    return {
      title: '极光圣诞传说',
      blessing: '连圣诞老人都惊叹的超高分，愿你新年一路开挂、星光满途！',
    };
  }
  return {
    title: tierInfo.title,
    blessing: tierInfo.blessing,
  };
}
