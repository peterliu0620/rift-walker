import type { RunStats } from '../types';

const RUN_KEY = 'five-realms-run-v2';
const META_KEY = 'five-realms-meta-v1';

export interface SavedWeapon {
  id: string;
  level: number;
  mods?: string[];
}

export interface RunSave {
  version: 3;
  seed: number;
  seedLabel: string;
  difficulty: 'normal' | 'dzt';
  threat?: number;
  roomId: number;
  hp: number;
  shield: number;
  energy: number;
  gold: number;
  keys?: number;
  level: number;
  xp: number;
  xpNext: number;
  weapons: SavedWeapon[];
  activeSlot: number;
  talents: Record<string, number>;
  cleared: number[];
  visited: number[];
  runVisited?: number[];
  openedChests: number[];
  soldShop: string[];
  mercenaries?: number;
  bonusMaxHp?: number;
  bonusMaxShield?: number;
  bonusMaxEnergy?: number;
  stats: RunStats;
  challengeIds: string[];
  avatarId?: string;
  skillId?: string;
  combatSkillId?: string;
  moveSkillId?: string;
  savedAt: number;
}

export interface MetaSave {
  totalRuns: number;
  victories: number;
  bestFloor: string;
  bestRooms: number;
  bestKills: number;
  bossKills: number;
  totalGold: number;
  challengeBest: number;
  lastSeed: string;
  updatedAt: number;
}

const DEFAULT_META: MetaSave = {
  totalRuns: 0,
  victories: 0,
  bestFloor: '1-1',
  bestRooms: 0,
  bestKills: 0,
  bossKills: 0,
  totalGold: 0,
  challengeBest: 0,
  lastSeed: '—',
  updatedAt: 0,
};

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage can be unavailable in private windows; the run keeps working in memory
  }
}

export function loadRunSave(): RunSave | null {
  const save = readJson<RunSave>(RUN_KEY);
  if (!save || save.version !== 3 || !Number.isFinite(save.seed) || !save.roomId) return null;
  return save;
}

export function saveRun(save: RunSave): void {
  writeJson(RUN_KEY, { ...save, savedAt: Date.now() });
}

export function clearRunSave(): void {
  try {
    localStorage.removeItem(RUN_KEY);
  } catch {
    // ignore
  }
}

export function loadMeta(): MetaSave {
  return { ...DEFAULT_META, ...(readJson<Partial<MetaSave>>(META_KEY) ?? {}) };
}

export function saveMeta(meta: MetaSave): void {
  writeJson(META_KEY, { ...meta, updatedAt: Date.now() });
}

export function recordRunResult(result: {
  victory: boolean;
  stats: RunStats;
  seed: string;
  challengeCount: number;
}): MetaSave {
  const meta = loadMeta();
  meta.totalRuns++;
  if (result.victory) meta.victories++;
  if (result.stats.bossKilled) meta.bossKills++;
  meta.totalGold += result.stats.goldEarned;
  meta.bestRooms = Math.max(meta.bestRooms, result.stats.rooms);
  meta.bestKills = Math.max(meta.bestKills, result.stats.kills);
  meta.challengeBest = Math.max(meta.challengeBest, result.challengeCount);
  meta.lastSeed = result.seed;
  const reached = result.stats.floorReached ?? '1-1';
  if (floorRank(reached) >= floorRank(meta.bestFloor)) meta.bestFloor = reached;
  saveMeta(meta);
  return meta;
}

function floorRank(key: string): number {
  const [layer, index] = key.split('-').map((v) => Number(v));
  if (!Number.isFinite(layer) || !Number.isFinite(index)) return 0;
  return layer * 100 + index;
}