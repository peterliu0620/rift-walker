export const GAME_W = 960;
export const GAME_H = 540;

export const FONT_STACK =
  '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif';

export const SAVE_KEY = 'five-realms-save-v1';

export const PLAYER_BASE = {
  maxHp: 7,
  maxShield: 6,
  maxEnergy: 200,
  crit: 0.05,
  critMult: 1.5,
  speed: 206,
  radius: 13,
  iframes: 0.9,
  shieldDelay: 2.6,
  shieldRegen: 2.8,
  energyRegen: 4.2,
  pickupRange: 74,
};

export const ROOM = {
  left: 48,
  right: GAME_W - 48,
  top: 76,
  bottom: GAME_H - 60,
  wall: 48,
  doorHalf: 42,
};

export const COMBAT = {
  bulletLimit: 420,
  enemyLimit: 36,
  hitStop: 0.028,
};

export const COLORS = {
  ink: 0x07110c,
  deep: 0x0b1e15,
  floor: 0x1a3827,
  floorLight: 0x245038,
  floorDark: 0x122a1d,
  moss: 0x4f7f3d,
  mossLight: 0x8fbe58,
  gold: 0xe0b85a,
  goldDeep: 0xa8762d,
  cream: 0xf2ead2,
  cyan: 0x72e3c2,
  shield: 0x6cc9e8,
  energy: 0x4fa8ff,
  xp: 0xf0c34d,
  red: 0xd94b4b,
  redDeep: 0x7d2020,
  purple: 0x9a6bd6,
  orange: 0xff9b45,
  white: 0xffffff,
  black: 0x000000,
};

export const RARITY_COLORS: Record<string, number> = {
  白: 0xd8d8c8,
  绿: 0x69c46b,
  蓝: 0x5aa9e6,
  紫: 0xb07ee8,
  橙: 0xf0a13e,
  红: 0xf15353,
};

export const ELEMENT_COLORS: Record<string, number> = {
  物理: 0xf2ead2,
  火: 0xff7b3d,
  冰: 0x7bdcff,
  毒: 0x8fe15b,
  雷: 0xffe36b,
  光: 0xfff2b0,
  暗: 0xb37cff,
  时: 0x72e3c2,
};