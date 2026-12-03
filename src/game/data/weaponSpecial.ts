import type { WeaponData } from '../types';

export interface WeaponTraits {
  onHitEnergy: boolean;
  hitEnergyEvery3: boolean;
  killEnergy: boolean;
  closeDamage: number;
  movingSpread: number;
  highEnergyDamage: number;
  shieldActiveDamage: number;
  chargeDamage: number;
  chargePierce: number;
  laserEndExplosion: boolean;
  lowHpSpeed: number;
  selfReduction: number;
  healOverflowShield: boolean;
  groundOnHit: boolean;
  shieldBonus: number;
  bonusPierce: number;
  movingLaserDamage: number;
}

const EMPTY: WeaponTraits = {
  onHitEnergy: false,
  hitEnergyEvery3: false,
  killEnergy: false,
  closeDamage: 0,
  movingSpread: 1,
  highEnergyDamage: 0,
  shieldActiveDamage: 0,
  chargeDamage: 0,
  chargePierce: 0,
  laserEndExplosion: false,
  lowHpSpeed: 0,
  selfReduction: 0,
  healOverflowShield: false,
  groundOnHit: false,
  shieldBonus: 0,
  bonusPierce: 0,
  movingLaserDamage: 0,
};

const CACHE = new Map<string, WeaponTraits>();

export function weaponTraits(weapon: WeaponData | undefined | null): WeaponTraits {
  if (!weapon) return EMPTY;
  const cached = CACHE.get(weapon.id);
  if (cached) return cached;
  const text = weapon.special ?? '';
  const has = (needle: string): boolean => text.includes(needle);
  const traits: WeaponTraits = {
    onHitEnergy: has('命中回复1点能量'),
    hitEnergyEvery3: has('每命中3颗弹丸回复1点能量'),
    killEnergy: has('击杀回复1点能量'),
    closeDamage: has('近距离伤害+25%') ? 0.25 : 0,
    movingSpread: has('移动射击散布-30%') ? 0.7 : 1,
    highEnergyDamage: has('蓝量高于80%时伤害+15%') ? 0.15 : 0,
    shieldActiveDamage: has('护盾持续期间伤害+10%') ? 0.1 : 0,
    chargeDamage: has('蓄力时移速-20%，伤害+30%') ? 0.3 : 0,
    chargePierce: has('蓄力满穿透+2') ? 2 : 0,
    laserEndExplosion: has('激光末端爆炸'),
    lowHpSpeed: has('低血时攻速+20%') ? 0.2 : 0,
    selfReduction: has('自伤减免50%') ? 0.5 : 0,
    healOverflowShield: has('治疗溢出转为护盾'),
    groundOnHit: has('爆炸留下元素地面') || has('元素弹命中留下地面') || has('箭矢留下元素轨迹'),
    shieldBonus: has('对护盾造成额外30%伤害') ? 0.3 : 0,
    bonusPierce: has('穿透+1') ? 1 : 0,
    movingLaserDamage: has('移动时激光变细但伤害+15%') ? 0.15 : 0,
  };
  CACHE.set(weapon.id, traits);
  return traits;
}

export function specialMechanicsText(weapon: WeaponData): string {
  const t = weaponTraits(weapon);
  const parts: string[] = [];
  if (t.onHitEnergy) parts.push('命中回能 1');
  if (t.hitEnergyEvery3) parts.push('每命中 3 次回能 1');
  if (t.killEnergy) parts.push('击杀回能 1');
  if (t.closeDamage) parts.push(`近距离伤害 +${Math.round(t.closeDamage * 100)}%`);
  if (t.movingSpread < 1) parts.push('移动射击散布 -30%');
  if (t.highEnergyDamage) parts.push(`高能量伤害 +${Math.round(t.highEnergyDamage * 100)}%`);
  if (t.shieldActiveDamage) parts.push(`有护盾伤害 +${Math.round(t.shieldActiveDamage * 100)}%`);
  if (t.chargeDamage) parts.push(`蓄力伤害 +${Math.round(t.chargeDamage * 100)}%`);
  if (t.chargePierce) parts.push(`满蓄力穿透 +${t.chargePierce}`);
  if (t.laserEndExplosion) parts.push('激光末端爆炸');
  if (t.lowHpSpeed) parts.push(`低血射速 +${Math.round(t.lowHpSpeed * 100)}%`);
  if (t.selfReduction) parts.push('自伤减半');
  if (t.healOverflowShield) parts.push('治疗溢出转护盾');
  if (t.groundOnHit) parts.push('命中留下元素地面');
  if (t.shieldBonus) parts.push(`破盾伤害 +${Math.round(t.shieldBonus * 100)}%`);
  if (t.bonusPierce) parts.push(`额外穿透 +${t.bonusPierce}`);
  if (t.movingLaserDamage) parts.push(`移动激光伤害 +${Math.round(t.movingLaserDamage * 100)}%`);
  return parts.join(' · ');
}