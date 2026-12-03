import raw from './weapons.json';
import type { WeaponData } from '../types';
import { specialMechanicsText } from './weaponSpecial';

const GENERATED_RAW = raw as WeaponData[];

export const GENERATED_WEAPONS: WeaponData[] = GENERATED_RAW.map((weapon) => {
  const withSpecial: WeaponData = { ...weapon, special: weapon.desc };
  return { ...withSpecial, desc: mechanicsText(withSpecial) };
});

export function mechanicsText(weapon: WeaponData): string {
  const kindLabel: Record<string, string> = {
    single: '单发',
    burst: '连发',
    shotgun: '霰弹',
    spread: '散射',
    laser: '激光',
    cannon: '炮击',
    bow: '弓箭',
    melee: '近战',
    homing: '追踪',
  };
  const parts: string[] = [kindLabel[weapon.kind] ?? '单发', weapon.element];
  if (weapon.pellets > 1) parts.push(`${weapon.pellets} 弹丸`);
  if (weapon.burst && weapon.burst > 1) parts.push(`${weapon.burst} 连发`);
  if (weapon.pierce) parts.push(`穿透 ${weapon.pierce}`);
  if (weapon.bounce) parts.push(`弹射 ${weapon.bounce}`);
  if (weapon.explosion) parts.push(`爆炸 ${weapon.explosion}`);
  if (weapon.homing || weapon.kind === 'homing') parts.push('追踪');
  if (weapon.chargeable) parts.push('可蓄力');
  const patternText: Record<string, string> = {
    爆发: '主弹命中后追加一枚延时弹片',
    龙息: '近距离扇形烈焰，穿透 2',
    回旋: '挥砍同时掷出回旋飞刃',
    部署: '每 4 次炮击部署一座炮台',
    格挡: '被动格挡近身弹幕',
    召唤: '每 6 次施法召唤图腾',
    蓄力: '按住蓄力，提升伤害与弹速',
    分裂: '命中分裂 2 枚 35% 弹丸',
    折射: '命中后折射 2 道 60% 光束',
    治疗: '每 12 次命中回复 1 生命',
    光环: '持有时伤害 +8%、移速 +5%',
    持续: '连续射击最高 +15% 射速',
  };
  if (weapon.pattern && patternText[weapon.pattern]) parts.push(patternText[weapon.pattern]);
  const special = specialMechanicsText(weapon);
  if (special) parts.push(special);
  parts.push(`伤害 ${weapon.damage}`, `射速 ${weapon.rate}/s`);
  return parts.join(' · ');
}

export const GENERATED_BY_ID: Record<string, WeaponData> = Object.fromEntries(
  GENERATED_WEAPONS.map((w) => [w.id, w]),
);

const RARITY_WEIGHT: Record<string, number> = {
  白: 50,
  绿: 42,
  蓝: 30,
  紫: 16,
  橙: 8,
  红: 3,
};

const CHEST_RARITY_ORDER = ['绿', '蓝', '紫', '橙', '红'] as const;
type ChestRarity = (typeof CHEST_RARITY_ORDER)[number];

export function chestDepth(layer: number, floor: number): number {
  return (Math.max(1, Math.floor(layer)) - 1) * 5 + Math.max(1, Math.min(5, Math.floor(floor)));
}

export function chestRarityWeights(layer: number, floor: number): Record<ChestRarity, number> {
  const depth = chestDepth(layer, floor);
  return {
    绿: Math.max(0, 56 - depth * 3.5),
    蓝: 30 + depth * 0.3,
    紫: 4 + depth * 2.2,
    橙: Math.max(0, (depth - 4) * 3.2),
    红: Math.max(0, (depth - 6) * 4.2),
  };
}

export function pickChestWeapon(
  layer: number,
  floor: number,
  roll: () => number,
  options: { exclude?: Set<string>; excludeCats?: Set<string> } = {},
): WeaponData {
  const weights = chestRarityWeights(layer, floor);
  const pools = new Map<ChestRarity, WeaponData[]>();
  for (const rarity of CHEST_RARITY_ORDER) {
    if (weights[rarity] <= 0) continue;
    const pool = GENERATED_WEAPONS.filter(
      (w) =>
        w.rarity === rarity &&
        !options.exclude?.has(w.id) &&
        !options.excludeCats?.has(w.cat),
    );
    if (pool.length > 0) pools.set(rarity, pool);
  }
  const available = CHEST_RARITY_ORDER.filter((rarity) => pools.has(rarity));
  if (available.length === 0) {
    const fallback = GENERATED_WEAPONS.filter((w) => !options.exclude?.has(w.id));
    return fallback[Math.floor(roll() * fallback.length)] ?? GENERATED_WEAPONS[0];
  }
  const total = available.reduce((sum, rarity) => sum + weights[rarity], 0);
  let r = roll() * total;
  let picked = available[available.length - 1];
  for (const rarity of available) {
    r -= weights[rarity];
    if (r <= 0) {
      picked = rarity;
      break;
    }
  }
  const pool = pools.get(picked) ?? [];
  return pool[Math.min(pool.length - 1, Math.floor(roll() * pool.length))];
}

export function weaponWeightForLayer(weapon: WeaponData, layer: number, rarityBoost = 0): number {
  const dropLayer = weapon.dropLayer ?? 1;
  const ahead = dropLayer - layer;
  if (ahead > 1) return 0;
  if (ahead === 1 && rarityBoost <= 0) return 0;
  const weight = RARITY_WEIGHT[weapon.rarity] ?? 20;
  const lateBonus = 1 + (dropLayer >= layer ? rarityBoost * 0.5 : 0);
  const earlyPenalty = ahead > 0 ? 0.28 : 1;
  return weight * lateBonus * earlyPenalty;
}

export function pickWeaponForLayer(
  layer: number,
  roll: () => number,
  options: { exclude?: Set<string>; rarityBoost?: number; nonWhiteOnly?: boolean; excludeCats?: Set<string> } = {},
): WeaponData {
  const eligible = GENERATED_WEAPONS.filter(
    (w) =>
      !options.exclude?.has(w.id) &&
      !options.excludeCats?.has(w.cat) &&
      weaponWeightForLayer(w, layer, options.rarityBoost),
  );
  let pool = options.nonWhiteOnly ? eligible.filter((w) => w.rarity !== '白') : eligible;
  if (pool.length === 0) pool = eligible;
  const weights = pool.map((w) => weaponWeightForLayer(w, layer, options.rarityBoost));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = roll() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1] ?? GENERATED_WEAPONS[0];
}

export function weaponsForLayer(layer: number, rarityBoost = 0): WeaponData[] {
  return GENERATED_WEAPONS.filter((w) => weaponWeightForLayer(w, layer, rarityBoost) > 0);
}