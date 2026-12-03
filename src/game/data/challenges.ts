import { PLAYER_BASE } from '../constants';

export interface ChallengeMods {
  enemyHp: number;
  enemyDamage: number;
  enemySpeed: number;
  projSpeed: number;
  playerDamage: number;
  playerFireRate: number;
  playerMove: number;
  playerMaxHp: number;
  playerShield: number;
  playerEnergyRegen: number;
  playerShieldRegen: number;
  playerPickupRange: number;
  playerCrit: number;
  gold: number;
  xp: number;
  dropRate: number;
  startGold: number;
  healMult: number;
  talentLimit: number;
  lootBoost: number;
}

export interface ChallengeDef {
  id: string;
  name: string;
  desc: string;
  risk: string;
  reward: string;
  mods: Partial<ChallengeMods>;
}

export const CHALLENGES: ChallengeDef[] = [
  { id: 'C01', name: '群魔乱舞', desc: '敌人生命 +20%', risk: '敌人更耐打', reward: '金币 +25%', mods: { enemyHp: 1.2, gold: 1.25 } },
  { id: 'C02', name: '狂暴之血', desc: '敌人伤害 +25%', risk: '容错更低', reward: '经验 +20%', mods: { enemyDamage: 1.25, xp: 1.2 } },
  { id: 'C03', name: '疾风步', desc: '敌人移速 +20%', risk: '难以拉开距离', reward: '掉落率 +10%', mods: { enemySpeed: 1.2, dropRate: 1.1 } },
  { id: 'C04', name: '弹幕加速', desc: '敌方弹速 +15%', risk: '更难躲避', reward: '金币 +15%', mods: { projSpeed: 1.15, gold: 1.15 } },
  { id: 'C05', name: '玻璃之躯', desc: '生命上限 -2', risk: '两击致命', reward: '伤害 +15%', mods: { playerMaxHp: -2, playerDamage: 1.15 } },
  { id: 'C06', name: '贫瘠矿脉', desc: '金币获取 -30%', risk: '经济紧张', reward: '装备品质 +1 档', mods: { gold: 0.7, lootBoost: 1 } },
  { id: 'C07', name: '能量枯竭', desc: '能量恢复 -30%', risk: '高耗蓝受限', reward: '伤害 +20%', mods: { playerEnergyRegen: 0.7, playerDamage: 1.2 } },
  { id: 'C08', name: '精英猎场', desc: '战斗房额外出现精英', risk: '多线压力', reward: '金币 +30%', mods: { gold: 1.3 } },
  { id: 'C09', name: '无盾远征', desc: '初始护盾 0，恢复 -50%', risk: '不能依赖护盾', reward: '金币 +40%', mods: { playerShield: 0, playerShieldRegen: 0.5, gold: 1.4 } },
  { id: 'C10', name: '时间压力', desc: '敌人移速 +30%', risk: '持续追击', reward: '金币 +30%', mods: { enemySpeed: 1.3, gold: 1.3 } },
  { id: 'C11', name: '钢铁壁垒', desc: '敌人生命 +35%', risk: '战斗更长', reward: '掉落率 +20%', mods: { enemyHp: 1.35, dropRate: 1.2 } },
  { id: 'C12', name: '元素狂潮', desc: '敌人伤害 +20%', risk: '正面战斗压力上升', reward: '经验 +25%', mods: { enemyDamage: 1.2, xp: 1.25 } },
  { id: 'C13', name: '金币雨', desc: '金币获取 +50%', risk: '敌人伤害 +15%', reward: '更多强化机会', mods: { gold: 1.5, enemyDamage: 1.15 } },
  { id: 'C14', name: '天赋枯竭', desc: '天赋三选一最多 8 次', risk: '成长受限', reward: '伤害 +20%', mods: { talentLimit: 8, playerDamage: 1.2 } },
  { id: 'C15', name: '药水稀缺', desc: '治疗效果 -50%', risk: '续航下降', reward: '护盾上限 +2', mods: { healMult: 0.5, playerShield: 2 } },
  { id: 'C16', name: '一命悬丝', desc: '生命上限 -1，暴击 +10%', risk: '极低容错', reward: '暴击 +10%', mods: { playerMaxHp: -1, playerCrit: 0.1 } },
  { id: 'C17', name: '火线穿梭', desc: '敌方弹速 +25%', risk: '弹幕更密', reward: '射速 +15%', mods: { projSpeed: 1.25, playerFireRate: 1.15 } },
  { id: 'C18', name: '迷雾行囊', desc: '拾取范围 -30%', risk: '漏捡资源', reward: '金币 +20%', mods: { gold: 1.2, dropRate: 1.05, playerPickupRange: 0.7 } },
  { id: 'C19', name: '狂怒对决', desc: '敌人伤害 +35%', risk: '近身致命', reward: '伤害 +20%', mods: { enemyDamage: 1.35, playerDamage: 1.2 } },
  { id: 'C20', name: '终局回响', desc: '敌人生命 +45%', risk: '漫长苦战', reward: '金币 +60%，掉落 +25%', mods: { enemyHp: 1.45, gold: 1.6, dropRate: 1.25 } },
];

export const CHALLENGE_BY_ID: Record<string, ChallengeDef> = Object.fromEntries(
  CHALLENGES.map((c) => [c.id, c]),
);

export function aggregateChallenges(ids: string[]): ChallengeMods {
  const mods: ChallengeMods = {
    enemyHp: 1,
    enemyDamage: 1,
    enemySpeed: 1,
    projSpeed: 1,
    playerDamage: 1,
    playerFireRate: 1,
    playerMove: 1,
    playerMaxHp: 0,
    playerShield: 0,
    playerEnergyRegen: 1,
    playerShieldRegen: 1,
    playerPickupRange: 1,
    playerCrit: 0,
    gold: 1,
    xp: 1,
    dropRate: 1,
    startGold: 0,
    healMult: 1,
    talentLimit: 12,
    lootBoost: 0,
  };
  for (const id of ids) {
    const def = CHALLENGE_BY_ID[id];
    if (!def) continue;
    for (const [key, value] of Object.entries(def.mods) as Array<[keyof ChallengeMods, number]>) {
      if (key === 'talentLimit') {
        mods.talentLimit = Math.min(mods.talentLimit, value);
      } else if (key === 'playerShield') {
        // 0 表示“护盾清零”，按相对基础值的全额扣减处理
        mods.playerShield += value === 0 ? -PLAYER_BASE.maxShield : value;
      } else if (key === 'lootBoost' || key === 'playerMaxHp' || key === 'playerCrit' || key === 'startGold') {
        (mods[key] as number) += value;
      } else {
        (mods[key] as number) *= value;
      }
    }
  }
  mods.talentLimit = Math.max(4, Math.min(12, mods.talentLimit));
  return mods;
}

export function challengeRewardText(ids: string[]): string {
  const mods = aggregateChallenges(ids);
  const parts: string[] = [];
  if (mods.gold !== 1) parts.push(`金币 ×${mods.gold.toFixed(2)}`);
  if (mods.dropRate !== 1) parts.push(`掉落 ×${mods.dropRate.toFixed(2)}`);
  if (mods.xp !== 1) parts.push(`经验 ×${mods.xp.toFixed(2)}`);
  if (mods.startGold) parts.push(`初始金币 +${mods.startGold}`);
  return parts.join(' · ') || '无额外奖励';
}