import { carrierDef, moduleDef, skillBudget, skillCost, validCooldown } from './skills';
import type {
  ResolvedSkillSequence,
  ResolvedSkillStage,
  ResolvedSkillStats,
  SkillDef,
  SkillDefV2,
  SkillStage,
  SkillStageAction,
  SkillValidationError,
  SkillValidationResult,
  SkillVisualConfig,
} from './types';

const STAGE_DURATION: Record<SkillStageAction, number> = {
  attack: 0.3,
  move: 0.2,
  echo: 0.24,
  utility: 0.18,
};

const VALID_ACTIONS: SkillStageAction[] = ['attack', 'move', 'echo', 'utility'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function visualConfig(value: unknown): SkillVisualConfig | null {
  if (!isRecord(value)) return null;
  const layers = ['rift', 'element', 'wuxia'] as const;
  const result = {} as SkillVisualConfig;
  for (const layer of layers) {
    const item = value[layer];
    if (!isRecord(item) || typeof item.enabled !== 'boolean') return null;
    if (item.intensity !== 0 && item.intensity !== 1 && item.intensity !== 2) return null;
    result[layer] = { enabled: item.enabled, intensity: item.intensity };
  }
  return result;
}

function cleanStage(value: unknown, index: number, errors: SkillValidationError[]): SkillStage | null {
  if (!isRecord(value)) {
    errors.push({ code: 'INVALID_STAGE', message: '阶段格式无效。', stageIndex: index });
    return null;
  }
  const action = value.action as SkillStageAction;
  const delay = Number(value.delay);
  const modules = Array.isArray(value.modules)
    ? value.modules.filter((module): module is string => typeof module === 'string')
    : [];
  if (!VALID_ACTIONS.includes(action)) {
    errors.push({ code: 'INVALID_STAGE', message: '阶段类型无效。', stageIndex: index });
  }
  if (!Number.isFinite(delay) || delay < 0 || delay > 0.6 || (index === 0 && delay !== 0)
    || (index > 0 && Math.abs(delay / 0.06 - Math.round(delay / 0.06)) > 0.000001)) {
    errors.push({ code: 'INVALID_DELAY', message: '延迟必须在 0–0.60 秒内、按 0.06 秒递增，且第一阶段为 0。', stageIndex: index });
  }
  if (!Array.isArray(value.modules) || value.modules.some((module) => typeof module !== 'string')) {
    errors.push({ code: 'INVALID_STAGE', message: '阶段模块列表无效。', stageIndex: index });
  }
  const distanceBonus = value.distanceBonus === undefined ? undefined : Number(value.distanceBonus);
  if (distanceBonus !== undefined && (!Number.isFinite(distanceBonus) || distanceBonus < 0 || distanceBonus > 50)) {
    errors.push({ code: 'INVALID_STAGE', message: '迁移距离加成无效。', stageIndex: index });
  }
  if (distanceBonus !== undefined && action !== 'move') {
    errors.push({ code: 'INVALID_STAGE', message: '距离加成只能用于位移阶段。', stageIndex: index });
  }
  return {
    id: typeof value.id === 'string' && value.id ? value.id : `stage-${index + 1}`,
    action,
    delay: Number.isFinite(delay) ? delay : 0,
    modules,
    ...(distanceBonus !== undefined && Number.isFinite(distanceBonus) ? { distanceBonus } : {}),
  };
}

export function resolveStageStats(
  stage: Pick<SkillStage, 'modules' | 'distanceBonus'>,
  carrier: ResolvedSkillSequence['carrier'],
): ResolvedSkillStats {
  const modules = new Set(stage.modules);
  const has = (id: string) => modules.has(id);
  const moveType = has('blink') ? 'blink' : has('step') ? 'step' : null;
  const baseDistance = moveType === 'blink' ? 140 : moveType === 'step' ? 96 : 0;
  const baseIframe = moveType === 'blink' ? 0.24 : moveType === 'step' ? 0.18 : 0;
  let damage = carrier.damage ?? 0;
  let radius = carrier.radius ?? 0;
  let width = carrier.width ?? 0;
  let range = carrier.range ?? 0;
  let knockback = carrier.knockback ?? 0;
  if (has('power')) damage += 6;
  if (has('wide')) {
    radius *= 1.32;
    width *= 1.32;
    range *= 1.32;
  }
  if (has('knock')) {
    radius *= 1.06;
    knockback += 140;
  }
  if (has('heavy')) {
    damage *= 1.2;
    knockback += 80;
  }
  if (has('wideNova')) radius *= 1.24;
  return {
    damage,
    radius,
    width,
    range,
    speed: carrier.speed ?? 420,
    pierce: (carrier.pierce ?? 0) + (has('pierce') ? 1 : 0),
    chains: (carrier.chains ?? 1) + (has('arcChain') ? 2 : 0),
    knockback,
    burn: has('burn'),
    freeze: has('freeze'),
    critChance: has('crit') ? 0.25 : 0,
    echo: has('echo'),
    energyOnHit: has('siphon') ? 2 : 0,
    moveType,
    distance: baseDistance > 0 ? baseDistance + (stage.distanceBonus ?? 0) : 0,
    iframe: baseIframe > 0 ? baseIframe + (has('iframe') ? 0.28 : 0) : 0,
    trail: has('trail'),
    shockDamage: has('phaseStrike') ? 7 : 0,
    shockRadius: has('phaseStrike') ? 72 : 0,
    haste: has('haste') ? 1.3 : 1,
    hasteDuration: has('haste') ? 2 : 0,
    heal: has('mend') ? 1 : 0,
    pathDamage: has('phaseStrike') ? 8 : 0,
    heavy: has('heavy'),
    scatter: has('scatter'),
    arcChain: has('arcChain'),
    wideNova: has('wideNova'),
    shatter: has('shatter'),
    detonate: has('detonate'),
    slow: has('slow'),
    ward: has('ward') ? 2 : 0,
  };
}

function resolveStats(def: SkillDefV2, carrier: ResolvedSkillSequence['carrier']): ResolvedSkillStats {
  return resolveStageStats({ modules: def.stages.flatMap((stage) => stage.modules), distanceBonus: def.stages.find((stage) => stage.action === 'move')?.distanceBonus }, carrier);
}

export function validateSkill(value: unknown): SkillValidationResult {
  const errors: SkillValidationError[] = [];
  if (!isRecord(value) || value.version !== 2 || value.kind !== 'combat') {
    return { ok: false, errors: [{ code: 'INVALID_SKILL', message: '仅支持 v2 战斗技能。' }], sequence: null };
  }
  if (typeof value.id !== 'string' || !value.id || typeof value.name !== 'string' || !value.name) {
    errors.push({ code: 'INVALID_SKILL', message: '技能 ID 和名称无效。' });
  }
  const carrier = typeof value.carrier === 'string' ? carrierDef(value.carrier) : null;
  if (!carrier) errors.push({ code: 'INVALID_CARRIER', message: '技能载体无效。' });
  const cooldown = Number(value.cooldown);
  if (!validCooldown(cooldown)) errors.push({ code: 'INVALID_COOLDOWN', message: '冷却档位无效。' });
  const visual = visualConfig(value.visual);
  if (!visual) errors.push({ code: 'INVALID_VISUAL', message: '视觉层配置无效。' });
  if (!Array.isArray(value.stages)) {
    errors.push({ code: 'INVALID_STAGE_COUNT', message: '技能必须包含 2–5 个阶段。' });
    return { ok: false, errors, sequence: null };
  }
  if (value.stages.length < 2 || value.stages.length > 5) {
    errors.push({ code: 'INVALID_STAGE_COUNT', message: '技能必须包含 2–5 个阶段。' });
  }
  const stages = value.stages.map((stage, index) => cleanStage(stage, index, errors)).filter((stage): stage is SkillStage => stage !== null);
  const seenModules = new Set<string>();
  let attackIndex = -1;
  let moveIndex = -1;
  for (let index = 0; index < stages.length; index++) {
    const stage = stages[index];
    if (stage.action === 'attack') {
      if (attackIndex !== -1) errors.push({ code: 'DUPLICATE_PRIMARY_ATTACK', message: '主攻击只能有一个。', stageIndex: index });
      else attackIndex = index;
    }
    if (stage.action === 'move') {
      if (moveIndex !== -1) errors.push({ code: 'INVALID_STAGE', message: '位移阶段最多一个。', stageIndex: index });
      else moveIndex = index;
      const hasStep = stage.modules.includes('step');
      const hasBlink = stage.modules.includes('blink');
      if (!hasStep && !hasBlink) errors.push({ code: 'MOVE_MODULE_REQUIRED', message: '位移阶段必须包含踏影或折跃。', stageIndex: index });
      if (hasStep && hasBlink) errors.push({ code: 'MOVE_TYPE_CONFLICT', message: '踏影与折跃互斥。', stageIndex: index });
    }
    if (stage.action === 'utility' && stage.modules.length === 0) {
      errors.push({ code: 'UTILITY_MODULE_REQUIRED', message: '续航阶段必须包含疾风、回春或护体。', stageIndex: index });
    }
    if (stage.action === 'echo') {
      if (attackIndex === -1 || index < attackIndex) errors.push({ code: 'ECHO_WITHOUT_ATTACK', message: '回响必须位于主攻击之后。', stageIndex: index });
      if (!stage.modules.includes('echo')) errors.push({ code: 'ECHO_MODULE_REQUIRED', message: '回响阶段必须包含回响模块。', stageIndex: index });
    }
    for (const moduleId of stage.modules) {
      const module = moduleDef(moduleId);
      if (!module) {
        errors.push({ code: 'MODULE_NOT_ALLOWED_IN_STAGE', message: `未知模块：${moduleId}。`, stageIndex: index, moduleId });
        continue;
      }
      if (!module.stages.includes(stage.action)) {
        errors.push({ code: 'MODULE_NOT_ALLOWED_IN_STAGE', message: `${module.name}不能用于${stage.action}阶段。`, stageIndex: index, moduleId });
      }
      if (module.carriers && carrier && !module.carriers.includes(carrier.id)) {
        errors.push({ code: 'CARRIER_INCOMPATIBLE', message: `${module.name}与${carrier.name}不兼容。`, stageIndex: index, moduleId });
      }
      if (module.incompatibleCarriers?.includes(carrier?.id ?? '')) {
        errors.push({ code: 'CARRIER_INCOMPATIBLE', message: `${module.name}与${carrier?.name ?? '当前载体'}不兼容。`, stageIndex: index, moduleId });
      }
      if (seenModules.has(moduleId)) {
        errors.push({ code: 'DUPLICATE_MODULE', message: `同一模块只能出现一次：${module.name}。`, stageIndex: index, moduleId });
      }
      seenModules.add(moduleId);
    }
  }
  if (attackIndex === -1) errors.push({ code: 'MISSING_PRIMARY_ATTACK', message: '技能必须包含一个主攻击。' });
  if (seenModules.has('echo') && !stages.some((stage) => stage.action === 'echo')) {
    errors.push({ code: 'ECHO_STAGE_REQUIRED', message: '回响模块需要对应回响阶段。' });
  }
  for (const moduleId of seenModules) {
    const module = moduleDef(moduleId);
    for (const required of module?.requires ?? []) {
      if (!seenModules.has(required)) {
        const stageIndex = stages.findIndex((stage) => stage.modules.includes(moduleId));
        errors.push({ code: 'MODULE_DEPENDENCY_REQUIRED', message: `${module?.name ?? moduleId}需要搭配${moduleDef(required)?.name ?? required}。`, stageIndex, moduleId });
      }
    }
  }
  if (errors.length || !carrier || !visual) return { ok: false, errors, sequence: null };
  const def: SkillDefV2 = {
    version: 2,
    id: value.id as string,
    kind: 'combat',
    name: value.name as string,
    carrier: carrier.id,
    stages,
    visual,
    cooldown,
    createdAt: Number(value.createdAt) || 0,
  };
  const cost = skillCost(def);
  const budget = skillBudget(cooldown);
  if (cost > budget) errors.push({ code: 'BUDGET_EXCEEDED', message: `技能点 ${cost}/${budget}，超出预算。` });
  if (errors.length) return { ok: false, errors, sequence: null };
  const resolvedStages: ResolvedSkillStage[] = stages.map((stage) => ({
    def: stage,
    action: stage.action,
    delay: stage.delay,
    duration: stage.action === 'attack' && carrier.id === 'meteor'
      ? Math.max(STAGE_DURATION[stage.action], (carrier.delay ?? 0.35) + 0.1)
      : STAGE_DURATION[stage.action],
    modules: [...stage.modules],
    stats: resolveStageStats(stage, carrier),
  }));
  return {
    ok: true,
    errors: [],
    sequence: {
      def, carrier, cooldown, budget, cost, stages: resolvedStages, visual,
      totalDuration: resolvedStages.reduce((sum, stage) => sum + stage.delay + stage.duration, 0),
      stats: resolveStats(def, carrier),
    },
  };
}

export function resolveSkill(def: SkillDef | null | undefined): ResolvedSkillSequence | null {
  return validateSkill(def).sequence;
}
