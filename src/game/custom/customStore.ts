import type { LoadoutDef, LoadoutState, PixelAvatar, ResolvedLoadout, SkillDef, SkillDefV2, SkillStage, SkillVisualConfig } from './types';
import { downsampleIndexed, spriteToCanvas, type IndexedSprite } from './avatarRaster';
import { BUILTIN_SKILLS, findSkillDef } from './skills';
import { isLegacySkillDef, migrateSkillDef } from './skillMigration';
import { validateSkill } from './skillResolver';

const AVATAR_KEY = 'five-realms-avatars-v1';
const SKILL_KEY = 'five-realms-skills-v1';
export const SKILL_BACKUP_KEY = 'five-realms-skills-v1-pre-v2-backup';
const LOADOUT_KEY = 'five-realms-loadouts-v1';
export const MAX_AVATARS = 3;
export const MAX_SKILLS_PER_KIND = 12;

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function readJson<T>(key: string): T | null {
  const raw = readRaw(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  return writeRaw(key, JSON.stringify(value));
}

function ensureSkillBackup(raw: string): void {
  if (readRaw(SKILL_BACKUP_KEY) === null) writeRaw(SKILL_BACKUP_KEY, raw);
}

export function newId(prefix: string): string {
  const cryptoObj = globalThis.crypto as Crypto | undefined;
  if (cryptoObj?.randomUUID) return `${prefix}-${cryptoObj.randomUUID().slice(0, 8)}`;
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

function safeColor(value: unknown): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '#9a7dff';
}

function sanitizeSprite(value: unknown, width: number, height: number, maxColors: number): IndexedSprite | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<IndexedSprite>;
  if (raw.w !== width || raw.h !== height) return null;
  if (!Array.isArray(raw.palette) || raw.palette.length === 0 || raw.palette.length > maxColors) return null;
  if (!Array.isArray(raw.cells) || raw.cells.length !== width * height) return null;
  const palette = raw.palette.map(safeColor);
  const cells = raw.cells.map((cell) => {
    const index = Number(cell);
    return Number.isInteger(index) && index >= -1 && index < palette.length ? index : -1;
  });
  return { w: width, h: height, palette, cells };
}

function sanitizeAvatar(value: unknown): PixelAvatar | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<PixelAvatar> & { master?: unknown };
  const w = Math.round(Number(raw.w));
  const h = Math.round(Number(raw.h));
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 8 || h < 10 || w > 48 || h > 60) return null;
  const master = sanitizeSprite(raw.master, 96, 120, 128);
  const runtime = sanitizeSprite(raw, w, h, 128) ?? (master ? downsampleIndexed(master, w, h) : null);
  if (!runtime) return null;
  return {
    version: 1,
    id: typeof raw.id === 'string' ? raw.id : newId('avatar'),
    name: typeof raw.name === 'string' ? raw.name.slice(0, 12) : '无名旅者',
    w,
    h,
    palette: runtime.palette,
    cells: runtime.cells,
    createdAt: Number(raw.createdAt) || Date.now(),
    ...(master ? { master } : {}),
  };
}

function sanitizeVisual(value: unknown): SkillVisualConfig | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<SkillVisualConfig>;
  const layers = ['rift', 'element', 'wuxia'] as const;
  const visual = {} as SkillVisualConfig;
  for (const layer of layers) {
    const item = raw[layer];
    if (!item || typeof item.enabled !== 'boolean') return null;
    if (item.intensity !== 0 && item.intensity !== 1 && item.intensity !== 2) return null;
    visual[layer] = { enabled: item.enabled, intensity: item.intensity };
  }
  return visual;
}

function sanitizeStage(value: unknown, index: number): SkillStage | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<SkillStage>;
  if (raw.action !== 'attack' && raw.action !== 'move' && raw.action !== 'echo' && raw.action !== 'utility') return null;
  if (!Array.isArray(raw.modules) || raw.modules.some((module) => typeof module !== 'string')) return null;
  const delay = Number(raw.delay);
  if (!Number.isFinite(delay)) return null;
  const distanceBonus = raw.distanceBonus === undefined ? undefined : Number(raw.distanceBonus);
  if (distanceBonus !== undefined && (!Number.isFinite(distanceBonus) || distanceBonus < 0 || distanceBonus > 50)) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `stage-${index + 1}`,
    action: raw.action,
    delay,
    modules: [...raw.modules],
    ...(distanceBonus !== undefined ? { distanceBonus } : {}),
  };
}

function sanitizeV2Skill(value: unknown): SkillDefV2 | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<SkillDefV2>;
  if (raw.version !== 2 || raw.kind !== 'combat' || typeof raw.carrier !== 'string' || !Array.isArray(raw.stages)) return null;
  const stages = raw.stages.map(sanitizeStage);
  if (stages.some((stage) => stage === null)) return null;
  const visual = sanitizeVisual(raw.visual);
  if (!visual) return null;
  const def: SkillDefV2 = {
    version: 2,
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId('skill'),
    kind: 'combat',
    name: typeof raw.name === 'string' && raw.name ? raw.name.slice(0, 12) : '自创技能',
    carrier: raw.carrier,
    stages: stages as SkillStage[],
    visual,
    cooldown: Number(raw.cooldown),
    createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
  };
  return validateSkill(def).ok ? def : null;
}

function sanitizeSkill(value: unknown): SkillDef | null {
  if (isLegacySkillDef(value)) return migrateSkillDef(value).skill;
  return sanitizeV2Skill(value);
}

export function loadAvatars(): PixelAvatar[] {
  const raw = readJson<unknown[]>(AVATAR_KEY);
  if (!Array.isArray(raw)) return [];
  return raw
    .map(sanitizeAvatar)
    .filter((a): a is PixelAvatar => a !== null)
    .slice(0, MAX_AVATARS);
}

export function saveAvatars(avatars: PixelAvatar[]): void {
  writeJson(AVATAR_KEY, avatars.slice(0, MAX_AVATARS));
}

export function loadSkills(): SkillDef[] {
  const rawText = readRaw(SKILL_KEY);
  if (!rawText) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(rawText);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  if (raw.some(isLegacySkillDef)) ensureSkillBackup(rawText);
  const valid = raw.map(sanitizeSkill).filter((skill): skill is SkillDef => skill !== null);
  return valid.filter((skill) => skill.kind === 'combat').slice(0, MAX_SKILLS_PER_KIND);
}

export function saveSkills(skills: SkillDef[]): boolean {
  const combatSkills = skills.filter((skill) => skill.kind === 'combat');
  if (combatSkills.length > MAX_SKILLS_PER_KIND) return false;
  const current = readRaw(SKILL_KEY);
  if (current && combatSkills.some(isLegacySkillDef)) ensureSkillBackup(current);
  const valid = combatSkills.map(sanitizeSkill).filter((skill): skill is SkillDef => skill !== null);
  return writeRaw(SKILL_KEY, JSON.stringify(valid));
}

function defaultLoadout(index: number): LoadoutDef {
  return {
    version: 1,
    id: `loadout-${index + 1}`,
    name: `配装 ${index + 1}`,
    avatarId: null,
    skillId: BUILTIN_SKILLS[0].id,
  };
}

function sanitizeLoadout(value: unknown, index: number): LoadoutDef {
  const fallback = defaultLoadout(index);
  if (!value || typeof value !== 'object') return fallback;
  const raw = value as Partial<LoadoutDef> & { combatSkillId?: string };
  const avatarId = typeof raw.avatarId === 'string' ? raw.avatarId : null;
  const skillSource = raw.skillId ?? raw.combatSkillId;
  const skillId = typeof skillSource === 'string' ? skillSource : fallback.skillId;
  return {
    version: 1,
    id: typeof raw.id === 'string' ? raw.id : fallback.id,
    name: typeof raw.name === 'string' ? raw.name.slice(0, 10) : fallback.name,
    avatarId,
    skillId,
  };
}

export function loadLoadoutState(): LoadoutState {
  const raw = readJson<Partial<LoadoutState>>(LOADOUT_KEY);
  const incoming = Array.isArray(raw?.loadouts) ? raw.loadouts : [];
  const loadouts = [0, 1, 2].map((index) => sanitizeLoadout(incoming[index], index));
  const ids = new Set(loadouts.map((l) => l.id));
  const activeId = typeof raw?.activeId === 'string' && ids.has(raw.activeId) ? raw.activeId : loadouts[0].id;
  return { version: 1, activeId, loadouts };
}

export function saveLoadoutState(state: LoadoutState): void {
  writeJson(LOADOUT_KEY, state);
}

export function activeLoadoutId(): string {
  return loadLoadoutState().activeId;
}

export function activeLoadout(): LoadoutDef {
  const state = loadLoadoutState();
  return state.loadouts.find((l) => l.id === state.activeId) ?? state.loadouts[0];
}

export function resolveLoadoutById(id: string | null | undefined): ResolvedLoadout {
  const state = loadLoadoutState();
  const loadout = state.loadouts.find((l) => l.id === id) ?? state.loadouts.find((l) => l.id === state.activeId) ?? state.loadouts[0];
  const avatars = loadAvatars();
  const skills = loadSkills();
  const avatar = avatars.find((a) => a.id === loadout.avatarId) ?? null;
  const skill = findSkillDef(loadout.skillId, skills) ?? BUILTIN_SKILLS[0];
  return { loadout, avatar, skill };
}

export function resolveLoadoutForRun(save: {
  avatarId?: string;
  skillId?: string;
  combatSkillId?: string;
  moveSkillId?: string;
} | null): ResolvedLoadout {
  if (!save) return resolveLoadoutById(activeLoadoutId());
  const state = loadLoadoutState();
  const base = state.loadouts.find((l) => l.id === state.activeId) ?? state.loadouts[0];
  const loadout: LoadoutDef = {
    ...base,
    avatarId: save.avatarId === undefined ? base.avatarId : save.avatarId || null,
    skillId: save.skillId ?? save.combatSkillId ?? base.skillId,
  };
  const avatars = loadAvatars();
  const skills = loadSkills();
  return {
    loadout,
    avatar: avatars.find((a) => a.id === loadout.avatarId) ?? null,
    skill: findSkillDef(loadout.skillId, skills) ?? BUILTIN_SKILLS[0],
  };
}

export function avatarTexturePrefix(id: string): string {
  return `custom-avatar-${id}`;
}

export function avatarTextureKey(id: string, frame: 0 | 1): string {
  return `${avatarTexturePrefix(id)}-${frame}`;
}

export function avatarFrameSourceRow(avatar: PixelAvatar, x: number, y: number, frame: 0 | 1): number {
  if (frame === 0 || y < 2) return y;
  return y - 1;
}

export function avatarMasterSprite(avatar: PixelAvatar): IndexedSprite | null {
  return avatar.master
    ? { w: avatar.master.w, h: avatar.master.h, palette: avatar.master.palette, cells: avatar.master.cells }
    : null;
}

export function avatarRuntimeSprite(avatar: PixelAvatar): IndexedSprite {
  const master = avatarMasterSprite(avatar);
  if (master) return downsampleIndexed(master, avatar.w, avatar.h);
  return { w: avatar.w, h: avatar.h, palette: avatar.palette, cells: avatar.cells };
}

export function renderAvatarToCanvas(avatar: PixelAvatar, cell = 6, frame: 0 | 1 = 0): HTMLCanvasElement {
  return spriteToCanvas(avatarRuntimeSprite(avatar), cell, (y) => avatarFrameSourceRow(avatar, 0, y, frame));
}

export function renderAvatarMasterToCanvas(avatar: PixelAvatar, cell = 2): HTMLCanvasElement {
  const master = avatarMasterSprite(avatar) ?? avatarRuntimeSprite(avatar);
  return spriteToCanvas(master, cell);
}

export function ensureAvatarTextures(
  scene: { textures: { exists: (key: string) => boolean; createCanvas: (key: string, w: number, h: number) => { getContext: () => CanvasRenderingContext2D; refresh: () => void } | null } },
  avatars: PixelAvatar[],
): void {
  for (const avatar of avatars) {
    const runtime = avatarRuntimeSprite(avatar);
    for (const frame of [0, 1] as const) {
      const key = avatarTextureKey(avatar.id, frame);
      if (scene.textures.exists(key)) continue;
      const texture = scene.textures.createCanvas(key, runtime.w, runtime.h);
      if (!texture) continue;
      const ctx = texture.getContext();
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, runtime.w, runtime.h);
      for (let y = 0; y < runtime.h; y++) {
        const sourceY = avatarFrameSourceRow(avatar, 0, y, frame);
        if (sourceY < 0 || sourceY >= runtime.h) continue;
        for (let x = 0; x < runtime.w; x++) {
          const index = runtime.cells[sourceY * runtime.w + x];
          if (index < 0) continue;
          ctx.fillStyle = runtime.palette[index] ?? '#9a7dff';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      texture.refresh();
    }
  }
}