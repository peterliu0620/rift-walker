import type { SkillHud } from './custom/types';

export type Side = 'N' | 'S' | 'E' | 'W';
export type FireKind =
  | 'single'
  | 'burst'
  | 'shotgun'
  | 'cannon'
  | 'laser'
  | 'bow'
  | 'melee'
  | 'spread'
  | 'homing';

export interface WeaponData {
  id: string;
  name: string;
  cat: string;
  rarity: string;
  damage: number;
  cost: number;
  crit: number;
  spread: number;
  rate: number;
  pellets: number;
  speed: number;
  range: number;
  kind: FireKind;
  element: string;
  desc: string;
  special?: string;
  burst?: number;
  burstGap?: number;
  explosion?: number;
  pierce?: number;
  bounce?: number;
  homing?: boolean;
  pattern?: string;
  dropLayer?: number;
  level?: number;
  color?: number;
  chargeable?: boolean;
  mods?: string[];
}

export interface EnemyData {
  id: string;
  name: string;
  kind: string;
  role: string;
  hp: number;
  shield: number;
  contact: number;
  ranged: number;
  speed: number;
  interval: number;
  projSpeed: number;
  xp: number;
  gold: number;
  element: string;
  behavior: string;
  elite?: boolean;
}

export interface DoorSpec {
  id: string;
  side: Side;
  to: number;
  offset?: number;
  label?: string;
}

export type RoomType = 'spawn' | 'combat' | 'elite' | 'chest' | 'shop' | 'special' | 'boss' | 'trial' | 'workshop' | 'vault';

export interface RoomDef {
  id: number;
  type: RoomType;
  name: string;
  subtitle: string;
  mapX: number;
  mapY: number;
  doors: DoorSpec[];
  layout: string;
  waves?: string[][];
  elite?: string;
  loot?: string[];
  floorKey?: string;
  floorIndex?: number;
  layerIndex?: number;
  theme?: string;
  bossId?: string;
}

export interface FloorDef {
  key: string;
  label: string;
  layer: number;
  index: number;
  rooms: RoomDef[];
  entryRoomId: number;
  theme: string;
  biome: string;
}

export interface RunPlan {
  floors: FloorDef[];
  rooms: RoomDef[];
  roomById: Map<number, RoomDef>;
  totalRooms: number;
}

export interface HudState {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  energy: number;
  maxEnergy: number;
  level: number;
  xp: number;
  xpNext: number;
  gold: number;
  keys: number;
  weapons: WeaponData[];
  activeSlot: number;
  cooldown: number;
  roomName: string;
  roomType: RoomType;
  cleared: boolean;
  visited: number[];
  currentRoom: number;
  floorKey: string;
  floorLabel: string;
  floorIndex: number;
  floorRoomCount: number;
  doorsOpen: boolean;
  enemiesLeft: number;
  wave: number;
  waveTotal: number;
  prompt: string;
  boss: null | { name: string; hp: number; maxHp: number; phase: number; phaseCount: number; shielded: boolean };
  message: string;
  messageAge: number;
  autoAim: boolean;
  touch: boolean;
  skills: { active: SkillHud };
  avatarName: string;
  avatarId: string | null;
}

export interface RunStats {
  time: number;
  kills: number;
  goldEarned: number;
  damageDealt: number;
  damageTaken: number;
  rooms: number;
  bossKilled: boolean;
  roomsTotal?: number;
  floorReached?: string;
}

export type TalentRarity = '普通' | '稀有' | '史诗' | '传说';

export interface TalentDef {
  id: string;
  name: string;
  cat: string;
  rarity: TalentRarity;
  max: number;
  effect: string;
  values: string;
  synergy: string;
  note: string;
}

export interface TalentMods {
  maxHp: number;
  maxShield: number;
  goldShield: boolean;
  maxEnergy: number;
  shieldRegen: number;
  energyRegen: number;
  moveSpeed: number;
  fireRate: number;
  damage: number;
  crit: number;
  critMult: number;
  pierce: number;
  pellets: number;
  bounce: number;
  energyCost: number;
  iframes: number;
  dodge: number;
  damageTaken: number;
  contactTaken: number;
  lifesteal: number;
  killEnergy: number;
  pickupRange: number;
  shopPrice: number;
  goldGain: number;
  dropRate: number;
  chargeSpeed: number;
  switchSpeed: number;
  switchDamage: number;
  laserDamage: number;
  laserWidth: number;
  shieldBreakShock: boolean;
  lowHpSave: boolean;
  nearEnemyDamage: number;
  soloDamage: number;
  lowHpDamage: number;
  noHeal: boolean;
  critSelfDamage: number;
  meleeReflect: boolean;
  backstab: number;
  elementDamage: Record<string, number>;
  elementTaken: Record<string, number>;
  lootBoost: number;
  bossKillHp: number;
  bossHeal: number;
  goldInterest: number;
  slowStart: boolean;
  greed: boolean;
  glassCannon: boolean;
  curseBlade: boolean;
}

export interface TalentState {
  picks: Record<string, number>;
  mods: TalentMods;
}