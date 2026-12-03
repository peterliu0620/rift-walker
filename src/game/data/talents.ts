import type { TalentDef, TalentMods, TalentRarity } from '../types';
import raw from './talents.json';

export const TALENTS = raw as TalentDef[];
export const TALENT_BY_ID: Record<string, TalentDef> = Object.fromEntries(
  TALENTS.map((t) => [t.id, t]),
);

export const TALENT_RARITY_COLORS: Record<TalentRarity, number> = {
  普通: 0xb9c9b8,
  稀有: 0x69b7e6,
  史诗: 0xb07ee8,
  传说: 0xf0a13e,
};

export const TALENT_RARITY_WEIGHT: Record<TalentRarity, number> = {
  普通: 40,
  稀有: 32,
  史诗: 20,
  传说: 7,
};

export const TALENT_CATEGORIES = ['生存', '输出', '元素', '能量', '机动', '经济', '召唤', '特殊'];

export function emptyTalentMods(): TalentMods {
  return {
    maxHp: 0,
    maxShield: 0,
    goldShield: false,
    maxEnergy: 0,
    shieldRegen: 1,
    energyRegen: 0,
    moveSpeed: 1,
    fireRate: 1,
    damage: 1,
    crit: 0,
    critMult: 0,
    pierce: 0,
    pellets: 0,
    bounce: 0,
    energyCost: 1,
    iframes: 0,
    dodge: 0,
    damageTaken: 1,
    contactTaken: 1,
    lifesteal: 0,
    killEnergy: 0,
    pickupRange: 1,
    shopPrice: 1,
    goldGain: 1,
    dropRate: 1,
    chargeSpeed: 1,
    switchSpeed: 1,
    switchDamage: 0,
    laserDamage: 1,
    laserWidth: 1,
    shieldBreakShock: false,
    lowHpSave: false,
    nearEnemyDamage: 0,
    soloDamage: 0,
    lowHpDamage: 0,
    noHeal: false,
    critSelfDamage: 0,
    meleeReflect: false,
    backstab: 0,
    elementDamage: {},
    elementTaken: {},
    lootBoost: 0,
    bossKillHp: 0,
    bossHeal: 0,
    goldInterest: 0,
    slowStart: false,
    greed: false,
    glassCannon: false,
    curseBlade: false,
  };
}

function addElement(map: Record<string, number>, element: string, value: number): void {
  map[element] = (map[element] ?? 0) + value;
}

export function applyTalentStack(mods: TalentMods, id: string): void {
  switch (id) {
    case 'T01':
      mods.maxShield += 1;
      mods.shieldRegen *= 1.2;
      break;
    case 'T02':
      addElement(mods.elementTaken, '火', -0.5);
      break;
    case 'T03':
      addElement(mods.elementTaken, '毒', -0.5);
      break;
    case 'T04':
      mods.contactTaken *= 0.7;
      break;
    case 'T05':
      mods.maxHp += 2;
      break;
    case 'T06':
      mods.goldShield = true;
      break;
    case 'T07':
      mods.shieldBreakShock = true;
      break;
    case 'T08':
      mods.iframes += 0.3;
      break;
    case 'T09':
      mods.lowHpSave = true;
      break;
    case 'T10':
      mods.lifesteal += 0.5;
      mods.bossHeal += 0.005;
      break;
    case 'T11':
      mods.crit += 0.08;
      break;
    case 'T12':
      mods.pierce += 1;
      break;
    case 'T13':
      mods.bounce += 1;
      break;
    case 'T14':
      mods.pellets += 2;
      break;
    case 'T15':
      mods.laserWidth += 0.3;
      mods.laserDamage += 0.1;
      break;
    case 'T16':
      mods.chargeSpeed += 0.2;
      break;
    case 'T17':
      mods.fireRate += 0.1;
      break;
    case 'T18':
      mods.damage += 0.08;
      break;
    case 'T19':
      mods.pierce += 1;
      break;
    case 'T20':
      mods.critMult += 0.25;
      break;
    case 'T21':
      mods.meleeReflect = true;
      break;
    case 'T22':
      mods.backstab += 0.3;
      break;
    case 'T23':
      addElement(mods.elementDamage, '火', 0.25);
      break;
    case 'T24':
      addElement(mods.elementDamage, '冰', 0.2);
      break;
    case 'T25':
      addElement(mods.elementDamage, '毒', 0.25);
      break;
    case 'T26':
      addElement(mods.elementDamage, '雷', 0.2);
      break;
    case 'T27':
      addElement(mods.elementDamage, '光', 0.25);
      break;
    case 'T28':
      addElement(mods.elementDamage, '暗', 0.25);
      break;
    case 'T29':
      addElement(mods.elementDamage, '时', 0.2);
      break;
    case 'T30':
      mods.damage += 0.15;
      break;
    case 'T31':
      addElement(mods.elementDamage, '火', 0.15);
      break;
    case 'T32':
      addElement(mods.elementDamage, '冰', 0.15);
      break;
    case 'T33':
      mods.maxEnergy += 40;
      break;
    case 'T34':
      mods.energyRegen += 0.5;
      break;
    case 'T35':
      mods.killEnergy += 3;
      break;
    case 'T36':
      mods.killEnergy += 0.5;
      break;
    case 'T37':
      mods.energyCost *= 0.93;
      break;
    case 'T38':
      mods.damageTaken *= 0.95;
      break;
    case 'T39':
      mods.moveSpeed += 0.08;
      break;
    case 'T40':
      mods.switchSpeed *= 0.7;
      break;
    case 'T41':
      mods.switchDamage += 0.2;
      break;
    case 'T42':
    case 'T43':
      break;
    case 'T44':
      mods.dodge += 0.08;
      break;
    case 'T45':
      mods.shopPrice *= 0.5;
      break;
    case 'T46':
      mods.pickupRange += 0.5;
      break;
    case 'T47':
      mods.dropRate += 0.15;
      break;
    case 'T48':
      mods.lootBoost += 1;
      break;
    case 'T49':
      mods.goldGain += 0.05;
      break;
    case 'T50':
      mods.goldInterest += 0.1;
      break;
    case 'T51':
    case 'T52':
    case 'T53':
    case 'T54':
    case 'T55':
      break;
    case 'T56':
      mods.nearEnemyDamage += 0.15;
      break;
    case 'T57':
      mods.soloDamage += 0.2;
      break;
    case 'T58':
      mods.glassCannon = true;
      mods.damage += 0.25;
      mods.maxHp -= 2;
      break;
    case 'T59':
      mods.greed = true;
      mods.goldGain *= 1.3;
      mods.damageTaken *= 1.1;
      break;
    case 'T60':
      mods.slowStart = true;
      break;
    case 'T61':
      mods.lowHpDamage += 0.3;
      break;
    case 'T62':
      mods.switchSpeed *= 0.8;
      mods.energyCost *= 1.15;
      break;
    case 'T63':
      mods.crit += 0.15;
      mods.critSelfDamage += 1;
      mods.curseBlade = true;
      break;
    case 'T64':
      mods.bossKillHp += 1;
      mods.noHeal = true;
      break;
    default:
      break;
  }
}

export function aggregateTalents(picks: Record<string, number>): TalentMods {
  const mods = emptyTalentMods();
  for (const [id, stacks] of Object.entries(picks)) {
    for (let i = 0; i < stacks; i++) applyTalentStack(mods, id);
  }
  mods.elementDamage['物理'] = mods.elementDamage['物理'] ?? 0;
  return mods;
}

export function talentPicksCount(picks: Record<string, number>): number {
  return Object.values(picks).reduce((a, b) => a + b, 0);
}

export function rollTalentChoices(
  picks: Record<string, number>,
  layer: number,
  roll: () => number,
  count = 3,
  available?: (talent: TalentDef) => boolean,
  weightFor?: (talent: TalentDef) => number,
): TalentDef[] {
  const pool = TALENTS.filter((t) => (picks[t.id] ?? 0) < t.max && (!available || available(t)));
  const chosen: TalentDef[] = [];
  const remaining = pool.slice();
  while (chosen.length < count && remaining.length > 0) {
    const weights = remaining.map((t) => {
      const rarity = TALENT_RARITY_WEIGHT[t.rarity] ?? 20;
      return rarity * (t.rarity === '传说' ? 1 + (layer - 1) * 0.35 : 1) * (weightFor ? weightFor(t) : 1);
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = roll() * total;
    let index = remaining.length - 1;
    for (let i = 0; i < remaining.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        index = i;
        break;
      }
    }
    chosen.push(remaining[index]);
    remaining.splice(index, 1);
  }
  return chosen;
}