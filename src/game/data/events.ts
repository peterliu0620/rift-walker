export type SpecialEffect =
  | 'heal'
  | 'maxHp'
  | 'maxShield'
  | 'gold'
  | 'upgrade'
  | 'talent'
  | 'energy'
  | 'weapon'
  | 'curse'
  | 'elite'
  | 'shieldNow';

export interface EventChoice {
  label: string;
  desc: string;
  gold?: number;
  hp?: number;
  effect: SpecialEffect;
  value: number;
}

export interface SpecialEventDef {
  id: string;
  name: string;
  desc: string;
  choices: [EventChoice, EventChoice];
}

export const SPECIAL_EVENTS: SpecialEventDef[] = [
  {
    id: 'E01',
    name: '血契祭坛',
    desc: '石槽渴望着温度，献上鲜血可换取力量。',
    choices: [
      { label: '割血立契', desc: '失去 2 生命，生命上限 +2', hp: 2, effect: 'maxHp', value: 2 },
      { label: '奉上金币', desc: '支付 40 金币，获得随机天赋', gold: 40, effect: 'talent', value: 1 },
    ],
  },
  {
    id: 'E02',
    name: '赌徒宝箱',
    desc: '箱盖上刻着歪斜的笑脸，它只认金币。',
    choices: [
      { label: '押注 45 金', desc: '获得一把本层武器', gold: 45, effect: 'weapon', value: 1 },
      { label: '只取护盾', desc: '护盾上限 +2', effect: 'maxShield', value: 2 },
    ],
  },
  {
    id: 'E03',
    name: '晶能泉眼',
    desc: '幽蓝的泉流从裂隙中涌出，能量在空气中鸣响。',
    choices: [
      { label: '畅饮泉心', desc: '恢复全部能量', effect: 'energy', value: 999 },
      { label: '刻印泉纹', desc: '支付 30 金，能量上限 +20', gold: 30, effect: 'energy', value: 20 },
    ],
  },
  {
    id: 'E04',
    name: '荒废锻炉',
    desc: '炉火未熄，铁砧上还留着上一任主人的锤痕。',
    choices: [
      { label: '淬火锻造', desc: '支付 55 金，当前武器 +1', gold: 55, effect: 'upgrade', value: 1 },
      { label: '熔铁换金', desc: '拆解废铁，获得 35 金币', effect: 'gold', value: 35 },
    ],
  },
  {
    id: 'E05',
    name: '古树赐福',
    desc: '树冠低垂，细碎的光点落在你的伤口上。',
    choices: [
      { label: '接受祝福', desc: '恢复 4 生命', effect: 'heal', value: 4 },
      { label: '摘取树心', desc: '失去 1 生命，生命上限 +3', hp: 1, effect: 'maxHp', value: 3 },
    ],
  },
  {
    id: 'E06',
    name: '低语石碑',
    desc: '碑文在你脑中改写，像一场无法醒来的梦。',
    choices: [
      { label: '献祭生命', desc: '失去 1 生命，获得随机天赋', hp: 1, effect: 'talent', value: 1 },
      { label: '抄录符文', desc: '护盾上限 +1，立刻补满护盾', effect: 'shieldNow', value: 1 },
    ],
  },
  {
    id: 'E07',
    name: '流浪商队',
    desc: '蒙面商人压低嗓音：只卖一件，不问来路。',
    choices: [
      { label: '买下兵刃', desc: '支付 50 金，获得随机武器', gold: 50, effect: 'weapon', value: 1 },
      { label: '购买护符', desc: '支付 25 金，护盾上限 +2', gold: 25, effect: 'maxShield', value: 2 },
    ],
  },
  {
    id: 'E08',
    name: '灵魂天平',
    desc: '一端是黄金，另一端是你仍然温热的心跳。',
    choices: [
      { label: '称量生命', desc: '生命上限 -1，获得 90 金币', effect: 'curse', value: 90 },
      { label: '拒绝交易', desc: '恢复 2 生命', effect: 'heal', value: 2 },
    ],
  },
  {
    id: 'E09',
    name: '秘境武器架',
    desc: '三柄武器被藤蔓悬挂，等待新的主人。',
    choices: [
      { label: '抽取武器', desc: '获得一把高稀有度武器', effect: 'weapon', value: 2 },
      { label: '拆下配重', desc: '获得 30 金币', effect: 'gold', value: 30 },
    ],
  },
  {
    id: 'E10',
    name: '元素图腾',
    desc: '四色火苗绕着图腾旋转，等待一次触碰。',
    choices: [
      { label: '承受元素', desc: '失去 1 生命，获得随机天赋', hp: 1, effect: 'talent', value: 1 },
      { label: '汲取余烬', desc: '恢复全部能量', effect: 'energy', value: 999 },
    ],
  },
  {
    id: 'E11',
    name: '试炼之门',
    desc: '门后传来沉重的呼吸声，地面随着它起伏。',
    choices: [
      { label: '踏入试炼', desc: '召唤区域精英，胜利后掉落丰厚', effect: 'elite', value: 1 },
      { label: '绕行离开', desc: '恢复 2 生命', effect: 'heal', value: 2 },
    ],
  },
  {
    id: 'E12',
    name: '守夜人篝火',
    desc: '有人在这里守了很久，只为给后来者留一簇火。',
    choices: [
      { label: '烘暖伤口', desc: '恢复 3 生命，恢复 40 能量', effect: 'heal', value: 3 },
      { label: '添柴守夜', desc: '支付 20 金，生命上限 +2', gold: 20, effect: 'maxHp', value: 2 },
    ],
  },
  {
    id: 'E13',
    name: '赌命骰盅',
    desc: '骰子在骨盅里滚动，声音像细小的牙齿。',
    choices: [
      { label: '押上生命', desc: '失去 2 生命，获得 70 金币', hp: 2, effect: 'gold', value: 70 },
      { label: '押上金币', desc: '支付 30 金，获得随机天赋', gold: 30, effect: 'talent', value: 1 },
    ],
  },
  {
    id: 'E14',
    name: '星屑泉池',
    desc: '水面倒映着不属于这里的星空。',
    choices: [
      { label: '掬水洗伤', desc: '恢复 5 生命', effect: 'heal', value: 5 },
      { label: '沉入星影', desc: '护盾上限 +3', effect: 'maxShield', value: 3 },
    ],
  },
  {
    id: 'E15',
    name: '远古军械库',
    desc: '锈蚀的武器仍保持着临战的角度。',
    choices: [
      { label: '带走藏品', desc: '获得随机武器', effect: 'weapon', value: 1 },
      { label: '就地重铸', desc: '支付 40 金，当前武器 +2', gold: 40, effect: 'upgrade', value: 2 },
    ],
  },
];

export const SPECIAL_EVENT_BY_ID: Record<string, SpecialEventDef> = Object.fromEntries(
  SPECIAL_EVENTS.map((e) => [e.id, e]),
);

export function pickSpecialEvent(roomId: number): SpecialEventDef {
  return SPECIAL_EVENTS[Math.abs(Math.floor(roomId * 7919 + 17)) % SPECIAL_EVENTS.length];
}