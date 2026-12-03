import { validateSkill } from './skillResolver';
import { carrierDef, skillBudget, validCooldown } from './skills';
import type { SkillDefV1, SkillDefV2, SkillStage, SkillStageAction, SkillValidationError, SkillVisualConfig } from './types';

const LEGACY_MODULE_COST: Record<string, number> = {
  power: 3,
  wide: 2,
  pierce: 2,
  burn: 3,
  freeze: 2,
  knock: 2,
  echo: 4,
  crit: 3,
  siphon: 2,
  step: 3,
  blink: 4,
  distance: 2,
  iframe: 2,
  trail: 1,
  shock: 2,
  phase: 3,
  haste: 2,
  mend: 3,
};

const ATTACK_MODULES = ['power', 'wide', 'pierce', 'burn', 'freeze', 'knock', 'crit', 'siphon'];
const MOVE_FOLLOWUPS = ['distance', 'iframe', 'trail', 'shock', 'phase'];

export interface SkillMigrationResult {
  skill: SkillDefV2 | null;
  errors: SkillValidationError[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function defaultVisual(): SkillVisualConfig {
  return {
    rift: { enabled: true, intensity: 1 },
    element: { enabled: true, intensity: 1 },
    wuxia: { enabled: true, intensity: 1 },
  };
}

function invalid(message: string): SkillMigrationResult {
  return { skill: null, errors: [{ code: 'INVALID_SKILL', message }] };
}

function legacyCost(carrier: string, modules: string[]): number {
  const carrierCost = carrierDef(carrier)?.cost ?? 0;
  return carrierCost + modules.reduce((sum, id) => sum + (LEGACY_MODULE_COST[id] ?? 0), 0);
}

function makeStage(id: string, action: SkillStageAction, modules: string[], distanceBonus?: number): SkillStage {
  return {
    id: `${id}-${action}`,
    action,
    delay: 0,
    modules,
    ...(distanceBonus ? { distanceBonus } : {}),
  };
}

export function migrateSkillDef(value: unknown): SkillMigrationResult {
  if (!isRecord(value) || value.version !== 1 || value.kind !== 'combat') return invalid('不是有效的 v1 战斗技能。');
  if (typeof value.id !== 'string' || !value.id || typeof value.name !== 'string' || !value.name) return invalid('技能 ID 或名称无效。');
  if (typeof value.carrier !== 'string' || !carrierDef(value.carrier)) return invalid('技能载体无效。');
  const cooldown = Number(value.cooldown);
  if (!validCooldown(cooldown)) return invalid('冷却档位无效。');
  if (!Array.isArray(value.modules) || value.modules.some((module) => typeof module !== 'string')) return invalid('模块列表无效。');
  const modules = value.modules as string[];
  if (new Set(modules).size !== modules.length) return invalid('模块不能重复。');
  if (modules.some((module) => !(module in LEGACY_MODULE_COST))) return invalid('包含未知模块。');
  if (modules.includes('pierce') && !['sword', 'blast'].includes(value.carrier)) return invalid('穿透模块与载体不兼容。');
  if (modules.includes('echo') && value.carrier === 'chain') return invalid('旧版回响模块与雷链不兼容。');
  if (modules.includes('step') && modules.includes('blink')) return invalid('踏影与折跃互斥。');
  if (!modules.includes('step') && !modules.includes('blink') && modules.some((module) => MOVE_FOLLOWUPS.includes(module))) {
    return invalid('位移强化模块缺少踏影或折跃。');
  }
  if (legacyCost(value.carrier, modules) > skillBudget(cooldown)) return invalid('旧版技能超出预算。');

  const id = value.id;
  const stages: SkillStage[] = [];
  const utility = ['haste', 'mend'].filter((module) => modules.includes(module));
  if (utility.length) stages.push(makeStage(id, 'utility', utility));
  const moveType = modules.includes('blink') ? 'blink' : modules.includes('step') ? 'step' : null;
  if (moveType) {
    const moveModules = [moveType, ...['iframe', 'trail'].filter((module) => modules.includes(module))];
    if (modules.includes('shock') || modules.includes('phase')) moveModules.push('phaseStrike');
    stages.push(makeStage(id, 'move', moveModules, modules.includes('distance') ? 50 : undefined));
  }
  stages.push(makeStage(id, 'attack', ATTACK_MODULES.filter((module) => modules.includes(module))));
  if (modules.includes('echo')) stages.push(makeStage(id, 'echo', ['echo']));

  const migrated: SkillDefV2 = {
    version: 2,
    id,
    kind: 'combat',
    name: value.name,
    carrier: value.carrier,
    stages,
    visual: defaultVisual(),
    cooldown,
    createdAt: typeof value.createdAt === 'number' && Number.isFinite(value.createdAt) ? value.createdAt : 0,
  };
  const validation = validateSkill(migrated);
  if (!validation.ok || !validation.sequence) {
    return { skill: null, errors: validation.errors.length ? validation.errors : invalid('迁移结果无法解析。').errors };
  }
  return { skill: validation.sequence.def, errors: [] };
}

export function isLegacySkillDef(value: unknown): value is SkillDefV1 {
  return isRecord(value) && value.version === 1;
}
