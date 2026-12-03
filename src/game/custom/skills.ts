import type { ResolvedSkillSequence, SkillDef, SkillDefV1, SkillDefV2, SkillKind, SkillStage, SkillStageAction, SkillVisualConfig } from './types';

export type SkillCombatStyle = 'direct' | 'area' | 'explosive' | 'chain' | 'meteor' | 'fan';

export interface SkillCarrierDef {
  id: string;
  kind: SkillKind;
  name: string;
  desc: string;
  cost: number;
  color: string;
  glyph: string;
  style: SkillCombatStyle;
  keywords: string[];
  damage?: number;
  radius?: number;
  width?: number;
  range?: number;
  speed?: number;
  pierce?: number;
  chains?: number;
  knockback?: number;
  projectileCount?: number;
  delay?: number;
}

export interface SkillModuleDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  glyph: string;
  group: 'attack' | 'move' | 'utility';
  stages: SkillStageAction[];
  carriers?: string[];
  incompatibleCarriers?: string[];
  requires?: string[];
}

export const COOLDOWN_TIERS = [5, 10, 15, 20, 25, 30] as const;

const SKILL_BUDGET: Record<number, number> = { 5: 6, 10: 10, 15: 13, 20: 16, 25: 18, 30: 20 };

export const SKILL_CARRIERS: SkillCarrierDef[] = [
  {
    id: 'sword', kind: 'combat', name: '剑气', desc: '向瞄准方向斩出穿透剑波，基础伤害 10，射程约 200。',
    cost: 4, color: '#5fc8ff', glyph: '剑', style: 'direct', keywords: ['穿透', '直线'],
    damage: 10, range: 200, width: 52, speed: 430, pierce: 1,
  },
  {
    id: 'nova', kind: 'combat', name: '震环', desc: '以自身为中心释放冲击环，对周围敌人造成伤害并击退。',
    cost: 5, color: '#a8e8ff', glyph: '环', style: 'area', keywords: ['近身', '击退'],
    damage: 7, radius: 145, knockback: 60,
  },
  {
    id: 'blast', kind: 'combat', name: '爆裂', desc: '投出会爆炸的能量球，命中后造成范围伤害。',
    cost: 5, color: '#ff9a5a', glyph: '爆', style: 'explosive', keywords: ['投射', '爆炸'],
    damage: 9, range: 250, radius: 92, speed: 320,
  },
  {
    id: 'chain', kind: 'combat', name: '雷链', desc: '闪电在附近敌人之间连续跳跃，最多命中 3 个目标。',
    cost: 6, color: '#c9a8ff', glyph: '链', style: 'chain', keywords: ['连锁', '多目标'],
    damage: 8, range: 235, chains: 3,
  },
  {
    id: 'meteor', kind: 'combat', name: '陨星', desc: '在瞄准位置生成预警，0.35 秒后造成范围坠落伤害。',
    cost: 6, color: '#ffcf6e', glyph: '星', style: 'meteor', keywords: ['延迟', '重击'],
    damage: 14, radius: 112, range: 260, delay: 0.35, knockback: 45,
  },
  {
    id: 'mirror', kind: 'combat', name: '镜刃', desc: '同时射出三枚扇形镜刃，每枚可穿透 1 个敌人。',
    cost: 5, color: '#8ef0dc', glyph: '镜', style: 'fan', keywords: ['扇形', '多弹体'],
    damage: 6, range: 235, width: 28, speed: 480, pierce: 1, projectileCount: 3,
  },
];

export const SKILL_MODULES: SkillModuleDef[] = [
  { id: 'power', name: '锐化', desc: '伤害 +6。', cost: 3, glyph: '锐', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'wide', name: '扩散', desc: '范围与射程 +32%。', cost: 2, glyph: '广', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'pierce', name: '穿透', desc: '额外穿透 1 个敌人（剑气/爆裂）。', cost: 2, glyph: '穿', group: 'attack', stages: ['attack', 'echo'], carriers: ['sword', 'blast'] },
  { id: 'burn', name: '燃烬', desc: '命中附加持续灼烧。', cost: 2, glyph: '焰', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'freeze', name: '霜缚', desc: '命中短暂冻结目标。', cost: 2, glyph: '霜', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'knock', name: '震退', desc: '大幅击退命中的敌人。', cost: 2, glyph: '震', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'echo', name: '回响', desc: '允许创建回响阶段，重复攻击造成 55% 伤害。', cost: 3, glyph: '响', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'crit', name: '会心', desc: '25% 概率造成 1.8 倍伤害。', cost: 3, glyph: '会', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'siphon', name: '汲取', desc: '每次命中回复 2 点能量。', cost: 2, glyph: '汲', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'heavy', name: '重击', desc: '伤害 +20%，击退 +80，命中使用重型停帧与震屏。', cost: 3, glyph: '重', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'scatter', name: '分光', desc: '主攻击额外发射两枚 70% 伤害弹体（剑气/爆裂）。', cost: 3, glyph: '分', group: 'attack', stages: ['attack'], carriers: ['sword', 'blast'], incompatibleCarriers: ['mirror'] },
  { id: 'arcChain', name: '雷增', desc: '雷链额外跳跃 2 个目标。', cost: 3, glyph: '增', group: 'attack', stages: ['attack', 'echo'], carriers: ['chain'] },
  { id: 'wideNova', name: '爆震', desc: '震环/爆裂范围 +24%。', cost: 2, glyph: '震', group: 'attack', stages: ['attack', 'echo'], carriers: ['nova', 'blast'] },
  { id: 'shatter', name: '碎冰', desc: '对冻结目标伤害 +45%，必须搭配霜缚。', cost: 3, glyph: '碎', group: 'attack', stages: ['attack', 'echo'], requires: ['freeze'] },
  { id: 'detonate', name: '引爆', desc: '灼烧伤害 +40%，必须搭配燃烬。', cost: 3, glyph: '燃', group: 'attack', stages: ['attack', 'echo'], requires: ['burn'] },
  { id: 'slow', name: '凝滞', desc: '命中使目标移速 -30%，持续 2 秒。', cost: 2, glyph: '凝', group: 'attack', stages: ['attack', 'echo'] },
  { id: 'step', name: '踏影', desc: '向前突进 96，无敌 0.18 秒。', cost: 3, glyph: '踏', group: 'move', stages: ['move'] },
  { id: 'blink', name: '折跃', desc: '向前折跃 140，无敌 0.24 秒。', cost: 4, glyph: '跃', group: 'move', stages: ['move'] },
  { id: 'iframe', name: '虚化', desc: '位移无敌 +0.28 秒。', cost: 2, glyph: '虚', group: 'move', stages: ['move'] },
  { id: 'trail', name: '残影', desc: '位移留下角色残影。', cost: 1, glyph: '影', group: 'move', stages: ['move'] },
  { id: 'phaseStrike', name: '踏斩', desc: '位移路径 8 点伤害，终点 7 点范围伤害。', cost: 4, glyph: '斩', group: 'move', stages: ['move'] },
  { id: 'haste', name: '疾风', desc: '施放后 2 秒移速 +30%。', cost: 2, glyph: '风', group: 'utility', stages: ['utility'] },
  { id: 'mend', name: '回春', desc: '施放后回复 1 点生命。', cost: 2, glyph: '愈', group: 'utility', stages: ['utility'] },
  { id: 'ward', name: '护体', desc: '获得 2 点护盾，不超过护盾上限。', cost: 3, glyph: '护', group: 'utility', stages: ['utility'] },
];

function defaultVisual(): SkillVisualConfig {
  return {
    rift: { enabled: true, intensity: 1 },
    element: { enabled: true, intensity: 1 },
    wuxia: { enabled: true, intensity: 1 },
  };
}

function stage(id: string, action: SkillStageAction, modules: string[] = [], delay = 0): SkillStage {
  return { id, action, modules, delay };
}

function builtin(id: string, name: string, carrier: string, cooldown: number, stages: SkillStage[]): SkillDefV2 {
  return { version: 2, id: `builtin-${id}`, kind: 'combat', name, carrier, stages, visual: defaultVisual(), cooldown, createdAt: 0 };
}

export const BUILTIN_SKILLS: SkillDefV2[] = [
  builtin('sword', '青锋踏风', 'sword', 10, [
    stage('builtin-sword-1', 'utility', ['haste']), stage('builtin-sword-2', 'move', ['step']), stage('builtin-sword-3', 'attack'),
  ]),
  builtin('frostfire', '霜火新星', 'blast', 30, [
    stage('builtin-frostfire-1', 'move', ['blink']), stage('builtin-frostfire-2', 'attack', ['burn']),
    stage('builtin-frostfire-3', 'echo', ['echo']), stage('builtin-frostfire-4', 'utility', ['mend']),
  ]),
  builtin('thunderchain', '雷链断空', 'chain', 30, [
    stage('builtin-thunderchain-1', 'move', ['step']), stage('builtin-thunderchain-2', 'attack', ['crit']),
    stage('builtin-thunderchain-3', 'echo', ['echo']), stage('builtin-thunderchain-4', 'utility', ['haste']),
  ]),
  builtin('stone-ring', '玄环镇岳', 'nova', 20, [
    stage('builtin-stone-ring-1', 'attack', ['freeze', 'knock']), stage('builtin-stone-ring-2', 'echo', ['echo']),
    stage('builtin-stone-ring-3', 'utility', ['mend']),
  ]),
  builtin('ember-shadow', '烬影回春', 'sword', 30, [
    stage('builtin-ember-shadow-1', 'utility', ['haste']), stage('builtin-ember-shadow-2', 'move', ['step', 'phaseStrike']),
    stage('builtin-ember-shadow-3', 'attack', ['burn']), stage('builtin-ember-shadow-4', 'echo', ['echo']),
  ]),
  builtin('meteor-guard', '陨星镇岳', 'meteor', 30, [
    stage('builtin-meteor-guard-1', 'utility', ['mend']), stage('builtin-meteor-guard-2', 'move', ['step']),
    stage('builtin-meteor-guard-3', 'attack', ['heavy']), stage('builtin-meteor-guard-4', 'echo', ['echo']),
  ]),
  builtin('mirror-choir', '镜刃千鸣', 'mirror', 25, [
    stage('builtin-mirror-choir-1', 'attack', ['power', 'slow']), stage('builtin-mirror-choir-2', 'echo', ['echo']),
    stage('builtin-mirror-choir-3', 'utility', ['haste']),
  ]),
  builtin('frost-mirror', '霜爆镜域', 'mirror', 30, [
    stage('builtin-frost-mirror-1', 'move', ['blink']), stage('builtin-frost-mirror-2', 'attack', ['power', 'freeze']),
    stage('builtin-frost-mirror-3', 'echo', ['echo']),
  ]),
  builtin('storm-cascade', '雷瀑断空', 'chain', 25, [
    stage('builtin-storm-cascade-1', 'attack', ['arcChain']), stage('builtin-storm-cascade-2', 'echo', ['echo']),
    stage('builtin-storm-cascade-3', 'utility', ['ward']),
  ]),
  builtin('blast-inferno', '爆震焚天', 'blast', 30, [
    stage('builtin-blast-inferno-1', 'move', ['step']),
    stage('builtin-blast-inferno-2', 'attack', ['wideNova', 'burn', 'detonate']),
    stage('builtin-blast-inferno-3', 'echo', ['echo']),
  ]),
  builtin('frost-meteor', '玄冰碎星', 'meteor', 30, [
    stage('builtin-frost-meteor-1', 'attack', ['freeze', 'shatter', 'heavy']),
    stage('builtin-frost-meteor-2', 'echo', ['echo']),
  ]),
  builtin('ward-blade', '护体疾锋', 'nova', 25, [
    stage('builtin-ward-blade-1', 'utility', ['ward', 'haste']), stage('builtin-ward-blade-2', 'move', ['blink']),
    stage('builtin-ward-blade-3', 'attack', ['power']),
  ]),
];

export function carrierDef(id: string): SkillCarrierDef | null {
  return SKILL_CARRIERS.find((carrier) => carrier.id === id) ?? null;
}

export function moduleDef(id: string): SkillModuleDef | null {
  return SKILL_MODULES.find((module) => module.id === id) ?? null;
}

export function skillBudget(cooldown: number): number {
  return SKILL_BUDGET[cooldown] ?? 0;
}

export function skillCost(def: Pick<SkillDefV1, 'carrier' | 'modules'> | Pick<SkillDefV2, 'carrier' | 'stages'>): number {
  const carrier = carrierDef(def.carrier);
  if (!carrier) return 0;
  const isSequence = 'stages' in def;
  const modules = isSequence ? def.stages.flatMap((item) => item.modules) : def.modules;
  const moduleCost = modules.reduce((sum, id) => sum + (moduleDef(id)?.cost ?? 0), 0);
  const stageTax = isSequence ? Math.max(0, def.stages.length - 2) : 0;
  return carrier.cost + moduleCost + stageTax;
}

export function validCooldown(value: number): boolean {
  return (COOLDOWN_TIERS as readonly number[]).includes(value);
}

const ACTION_LABELS: Record<SkillStageAction, string> = {
  attack: '攻击', move: '位移', echo: '回响', utility: '续航',
};

export function skillSummary(skill: ResolvedSkillSequence): string {
  const order = skill.stages.map((item) => ACTION_LABELS[item.action]).join(' → ');
  return `${order} · ${skill.cost}/${skill.budget} · ${skill.totalDuration.toFixed(2)}s`;
}

export function skillColorNumber(hex: string): number {
  return Number.parseInt(hex.replace('#', ''), 16) || 0x7fe4d5;
}

export function findSkillDef(id: string | null | undefined, custom: SkillDef[]): SkillDef | null {
  if (!id) return null;
  return BUILTIN_SKILLS.find((skill) => skill.id === id) ?? custom.find((skill) => skill.id === id) ?? null;
}

export function defaultSkillName(carrier: string, kind: SkillKind = 'combat'): string {
  const def = carrierDef(carrier);
  if (!def || def.kind !== kind) return '新战技';
  const prefixes = ['青', '赤', '苍', '幽', '流', '星'];
  const prefix = prefixes[Math.abs(carrier.charCodeAt(0) * 7 + carrier.length * 13) % prefixes.length];
  return `${prefix}${def.name}`;
}
