import type { RNG } from '../core/rng';
import type { WeaponData } from '../types';

export interface WeaponModDef {
  id: string;
  name: string;
  glyph: string;
  color: number;
  desc: string;
}

export const WEAPON_MODS: WeaponModDef[] = [
  { id: 'split', name: '裂变', glyph: '裂', color: 0xffb45a, desc: '弹丸 +1，单发伤害 -8%' },
  { id: 'pierce', name: '穿甲', glyph: '穿', color: 0xe8e2c8, desc: '穿透 +1' },
  { id: 'bounce', name: '跳弹', glyph: '弹', color: 0x9fe86a, desc: '弹射 +1' },
  { id: 'homing', name: '追猎', glyph: '追', color: 0x72e3c2, desc: '弹道自动追踪敌人' },
  { id: 'blast', name: '爆裂', glyph: '爆', color: 0xff7b3d, desc: '命中引发小范围爆炸' },
  { id: 'frost', name: '霜印', glyph: '霜', color: 0x8fd0e8, desc: '命中附加冰缓，叠满冻结' },
  { id: 'flame', name: '灼印', glyph: '灼', color: 0xffa25a, desc: '命中附加灼烧持续伤害' },
  { id: 'storm', name: '雷印', glyph: '雷', color: 0xffe36b, desc: '命中附加感电，周期连锁' },
  { id: 'venom', name: '毒印', glyph: '毒', color: 0x8fe15b, desc: '命中附加中毒，可叠加' },
  { id: 'leech', name: '嗜血', glyph: '血', color: 0xd94b4b, desc: '击杀回复 0.4 生命' },
  { id: 'swift', name: '疾风', glyph: '疾', color: 0xa8f0ff, desc: '射速 +15%' },
  { id: 'heavy', name: '重击', glyph: '重', color: 0xf0a13e, desc: '伤害 +18%，散布 +10%' },
];

const BY_ID = new Map(WEAPON_MODS.map((m) => [m.id, m]));

export function weaponMod(id: string): WeaponModDef | undefined {
  return BY_ID.get(id);
}

export function modSlotsFor(weapon: WeaponData | undefined | null): number {
  if (!weapon) return 0;
  switch (weapon.rarity) {
    case '红':
    case '橙':
      return 3;
    case '紫':
    case '蓝':
      return 2;
    default:
      return 1;
  }
}

export function weaponMods(weapon: WeaponData | undefined | null): string[] {
  return weapon?.mods ? weapon.mods.filter((id) => BY_ID.has(id)) : [];
}

export function hasMod(weapon: WeaponData | undefined | null, id: string): boolean {
  return weaponMods(weapon).includes(id);
}

export function installMod(weapon: WeaponData, id: string): boolean {
  if (!BY_ID.has(id)) return false;
  const mods = weaponMods(weapon);
  if (mods.includes(id) || mods.length >= modSlotsFor(weapon)) return false;
  weapon.mods = [...mods, id];
  return true;
}

export function replaceMod(weapon: WeaponData, id: string, slotIndex: number): string | null {
  if (!BY_ID.has(id)) return null;
  const mods = weaponMods(weapon);
  if (mods.includes(id) || mods.length === 0) return null;
  const at = Math.max(0, Math.min(mods.length - 1, slotIndex));
  const removed = mods[at];
  mods[at] = id;
  weapon.mods = mods;
  return removed;
}

export function mergeMods(target: WeaponData, source: WeaponData): void {
  const slots = modSlotsFor(target);
  const merged = [...weaponMods(target)];
  for (const id of weaponMods(source)) {
    if (merged.length >= slots) break;
    if (!merged.includes(id)) merged.push(id);
  }
  target.mods = merged;
}

export function rollModChoices(rng: RNG, count: number, exclude: string[] = []): WeaponModDef[] {
  const pool = WEAPON_MODS.filter((m) => !exclude.includes(m.id));
  return rng.shuffle(pool).slice(0, count);
}

export function modElements(weapon: WeaponData | undefined | null): string[] {
  const out: string[] = [];
  for (const id of weaponMods(weapon)) {
    const map: Record<string, string> = { frost: '冰', flame: '火', storm: '雷', venom: '毒' };
    const el = map[id];
    if (el && !out.includes(el)) out.push(el);
  }
  return out;
}

export function modFireRateMult(weapon: WeaponData | undefined | null): number {
  return hasMod(weapon, 'swift') ? 1.15 : 1;
}

export function modDamageMult(weapon: WeaponData | undefined | null): number {
  let mult = hasMod(weapon, 'heavy') ? 1.18 : 1;
  if (hasMod(weapon, 'split')) mult *= 0.92;
  return mult;
}

export function modSpreadMult(weapon: WeaponData | undefined | null): number {
  if (hasMod(weapon, 'heavy')) return 1.1;
  return 1;
}

export function modPellets(weapon: WeaponData | undefined | null): number {
  return hasMod(weapon, 'split') ? 1 : 0;
}

export function modPierce(weapon: WeaponData | undefined | null): number {
  return hasMod(weapon, 'pierce') ? 1 : 0;
}

export function modBounce(weapon: WeaponData | undefined | null): number {
  return hasMod(weapon, 'bounce') ? 1 : 0;
}

export function modHoming(weapon: WeaponData | undefined | null): boolean {
  return hasMod(weapon, 'homing');
}

export function modExplosion(weapon: WeaponData | undefined | null): number {
  return hasMod(weapon, 'blast') ? 26 : 0;
}

export function modSummary(weapon: WeaponData | undefined | null): string {
  const mods = weaponMods(weapon);
  if (mods.length === 0) return `改装槽 ${0}/${modSlotsFor(weapon)}`;
  return mods.map((id) => BY_ID.get(id)?.name ?? id).join(' · ');
}