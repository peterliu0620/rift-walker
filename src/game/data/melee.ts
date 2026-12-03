import type { WeaponData } from '../types';

export type MeleeShape =
  | 'crescent'
  | 'cross'
  | 'thrust'
  | 'chain'
  | 'slam'
  | 'cleave'
  | 'shield'
  | 'throw'
  | 'wave'
  | 'echo'
  | 'rift'
  | 'judge'
  | 'star'
  | 'fang'
  | 'gear'
  | 'twin'
  | 'doom'
  | 'skyfall'
  | 'bloom';

export type MeleeImpact =
  | 'spark'
  | 'fire'
  | 'ice'
  | 'poison'
  | 'shock'
  | 'holy'
  | 'void'
  | 'time'
  | 'star'
  | 'tide';

export interface MeleeProfile {
  shape: MeleeShape;
  color: number;
  color2: number;
  /** 命中锥角（弧度）。 */
  arc: number;
  /** 攻击距离倍率，长柄类更远。 */
  reach: number;
  /** 特效主笔画宽度。 */
  width: number;
  /** 武器挥动扫过的角度。 */
  swing: number;
  /** 突进/前刺的视觉位移。 */
  lunge: number;
  duration: number;
  shake: number;
  hitStop: number;
  sfx: string;
  impact: MeleeImpact;
  echoes?: number;
  /** 同形状武器的二次变化，避免复用同一套笔触。 */
  variant?: number;
}

export const MELEE_PROFILES: Record<string, MeleeProfile> = {
  'W07-001': {
    shape: 'crescent', color: 0xe8eee6, color2: 0x9fc8d8, arc: 1.75, reach: 1.0, width: 3,
    swing: 1.9, lunge: 2, duration: 180, shake: 0.0035, hitStop: 0.028, sfx: 'swing_light', impact: 'spark',
  },
  'W07-002': {
    shape: 'cross', color: 0xc8f0ff, color2: 0xffffff, arc: 1.3, reach: 0.96, width: 2.4,
    swing: 2.2, lunge: 3, duration: 135, shake: 0.0028, hitStop: 0.02, sfx: 'swing_dagger', impact: 'spark',
  },
  'W07-003': {
    shape: 'thrust', color: 0xf0c46a, color2: 0xfff3c4, arc: 0.58, reach: 1.42, width: 2.6,
    swing: 0.16, lunge: 14, duration: 175, shake: 0.0045, hitStop: 0.03, sfx: 'swing_thrust', impact: 'spark',
  },
  'W07-004': {
    shape: 'chain', color: 0xd8a05a, color2: 0xffe0a0, arc: 2.05, reach: 1.08, width: 4,
    swing: 2.6, lunge: 3, duration: 235, shake: 0.0045, hitStop: 0.03, sfx: 'swing_chain', impact: 'spark',
  },
  'W07-005': {
    shape: 'cleave', color: 0xcfd8e0, color2: 0x7f98a8, arc: 1.95, reach: 1.12, width: 6,
    swing: 2.1, lunge: 5, duration: 265, shake: 0.011, hitStop: 0.05, sfx: 'swing_heavy', impact: 'spark',
  },
  'W07-006': {
    shape: 'crescent', color: 0xff7a3a, color2: 0xffd06a, arc: 1.8, reach: 1.08, width: 5,
    swing: 2.0, lunge: 4, duration: 225, shake: 0.008, hitStop: 0.04, sfx: 'swing_fire', impact: 'fire', variant: 1,
  },
  'W07-007': {
    shape: 'crescent', color: 0x9fe8ff, color2: 0xffffff, arc: 1.72, reach: 1.06, width: 4,
    swing: 1.92, lunge: 3, duration: 205, shake: 0.006, hitStop: 0.032, sfx: 'swing_ice', impact: 'ice', variant: 2,
  },
  'W07-008': {
    shape: 'fang', color: 0x9be06a, color2: 0xd7ff9a, arc: 1.32, reach: 1.0, width: 2.2,
    swing: 1.5, lunge: 5, duration: 145, shake: 0.0028, hitStop: 0.02, sfx: 'swing_dagger', impact: 'poison', variant: 1,
  },
  'W07-009': {
    shape: 'slam', color: 0xffe36b, color2: 0x8fd0ff, arc: 2.5, reach: 1.0, width: 7,
    swing: 2.3, lunge: 4, duration: 265, shake: 0.014, hitStop: 0.05, sfx: 'swing_slam', impact: 'shock',
  },
  'W07-010': {
    shape: 'throw', color: 0x72e3c2, color2: 0xd8fff4, arc: 1.45, reach: 1.05, width: 3,
    swing: 4.4, lunge: 2, duration: 185, shake: 0.004, hitStop: 0.02, sfx: 'swing_throw', impact: 'spark',
  },
  'W07-011': {
    shape: 'shield', color: 0xd8c07a, color2: 0xfff0b0, arc: 1.55, reach: 1.0, width: 9,
    swing: 0.5, lunge: 9, duration: 235, shake: 0.008, hitStop: 0.038, sfx: 'swing_shield', impact: 'spark',
  },
  'W07-012': {
    shape: 'cleave', color: 0xd8a05a, color2: 0xffcf8a, arc: 2.2, reach: 1.15, width: 8,
    swing: 2.5, lunge: 6, duration: 285, shake: 0.014, hitStop: 0.05, sfx: 'swing_heavy', impact: 'spark', variant: 1,
  },
  'W07-013': {
    shape: 'twin', color: 0xc8e8ff, color2: 0xffffff, arc: 1.5, reach: 1.02, width: 2.6,
    swing: 2.4, lunge: 4, duration: 155, shake: 0.004, hitStop: 0.022, sfx: 'swing_dagger', impact: 'spark',
  },
  'W07-014': {
    shape: 'slam', color: 0xb8b8c8, color2: 0xffe36b, arc: 2.7, reach: 1.1, width: 8,
    swing: 2.7, lunge: 5, duration: 305, shake: 0.018, hitStop: 0.06, sfx: 'swing_slam', impact: 'spark', variant: 1,
  },
  'W07-015': {
    shape: 'star', color: 0xc9a8ff, color2: 0xffffff, arc: 1.82, reach: 1.04, width: 3.5,
    swing: 2.1, lunge: 3, duration: 225, shake: 0.007, hitStop: 0.035, sfx: 'swing_arcane', impact: 'star',
  },
  'W07-016': {
    shape: 'wave', color: 0xff6a3a, color2: 0xffd36a, arc: 1.95, reach: 1.22, width: 6,
    swing: 2.0, lunge: 3, duration: 305, shake: 0.011, hitStop: 0.045, sfx: 'swing_fire', impact: 'fire',
  },
  'W07-017': {
    shape: 'rift', color: 0x8a5cff, color2: 0x1a0b2e, arc: 1.55, reach: 1.22, width: 4,
    swing: 1.8, lunge: 4, duration: 225, shake: 0.009, hitStop: 0.04, sfx: 'swing_void', impact: 'void',
  },
  'W07-018': {
    shape: 'judge', color: 0xffe8a0, color2: 0xffffff, arc: 1.95, reach: 1.12, width: 5,
    swing: 2.2, lunge: 4, duration: 265, shake: 0.01, hitStop: 0.045, sfx: 'swing_holy', impact: 'holy',
  },
  'W07-019': {
    shape: 'cross', color: 0xfff0c0, color2: 0xffc84d, arc: 1.62, reach: 1.06, width: 3.4,
    swing: 2.5, lunge: 4, duration: 175, shake: 0.005, hitStop: 0.028, sfx: 'swing_holy', impact: 'holy', variant: 1,
  },
  'W07-020': {
    shape: 'gear', color: 0xd8b060, color2: 0xffe8a0, arc: 2.3, reach: 1.06, width: 6,
    swing: 3.2, lunge: 4, duration: 265, shake: 0.012, hitStop: 0.045, sfx: 'swing_chain', impact: 'spark',
  },
  'W07-021': {
    shape: 'wave', color: 0x6ac8ff, color2: 0xc8f4ff, arc: 2.0, reach: 1.16, width: 5,
    swing: 2.2, lunge: 3, duration: 285, shake: 0.01, hitStop: 0.04, sfx: 'swing_tide', impact: 'tide', variant: 1,
  },
  'W07-022': {
    shape: 'fang', color: 0xf0d060, color2: 0x8fe15b, arc: 1.52, reach: 1.06, width: 2,
    swing: 1.35, lunge: 6, duration: 125, shake: 0.0028, hitStop: 0.016, sfx: 'swing_dagger', impact: 'poison', variant: 1,
  },
  'W07-023': {
    shape: 'echo', color: 0x72e3c2, color2: 0xffffff, arc: 1.72, reach: 1.12, width: 3.2,
    swing: 2.0, lunge: 3, duration: 225, shake: 0.007, hitStop: 0.04, sfx: 'swing_time', impact: 'time', echoes: 3,
  },
  'W07-024': {
    shape: 'skyfall', color: 0xfff4c8, color2: 0x9fe8ff, arc: 2.25, reach: 1.12, width: 7,
    swing: 2.4, lunge: 4, duration: 325, shake: 0.015, hitStop: 0.06, sfx: 'swing_holy', impact: 'holy',
  },
  'W07-025': {
    shape: 'doom', color: 0xc06aff, color2: 0x160020, arc: 1.92, reach: 1.2, width: 6,
    swing: 2.1, lunge: 4, duration: 285, shake: 0.014, hitStop: 0.055, sfx: 'swing_void', impact: 'void',
  },
  'W07-026': {
    shape: 'bloom', color: 0xe8fff0, color2: 0x8fe15b, arc: 2.02, reach: 1.12, width: 4.2,
    swing: 2.4, lunge: 3, duration: 265, shake: 0.01, hitStop: 0.045, sfx: 'swing_arcane', impact: 'star',
  },
};

const ELEMENT_FALLBACK: Record<string, MeleeProfile> = {
  火: MELEE_PROFILES['W07-006'],
  冰: MELEE_PROFILES['W07-007'],
  毒: MELEE_PROFILES['W07-008'],
  雷: MELEE_PROFILES['W07-009'],
  光: MELEE_PROFILES['W07-018'],
  暗: MELEE_PROFILES['W07-017'],
  时: MELEE_PROFILES['W07-023'],
};

export function meleeProfile(weapon: WeaponData): MeleeProfile {
  return MELEE_PROFILES[weapon.id] ?? ELEMENT_FALLBACK[weapon.element] ?? MELEE_PROFILES['W07-001'];
}