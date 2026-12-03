export type SkillKind = 'combat';

export type SkillStageAction = 'attack' | 'move' | 'echo' | 'utility';

export interface SkillStage {
  id: string;
  action: SkillStageAction;
  delay: number;
  modules: string[];
  distanceBonus?: number;
}

export interface SkillVisualLayer {
  enabled: boolean;
  intensity: 0 | 1 | 2;
}

export interface SkillVisualConfig {
  rift: SkillVisualLayer;
  element: SkillVisualLayer;
  wuxia: SkillVisualLayer;
}

export interface SkillDefV1 {
  version: 1;
  id: string;
  kind: 'combat';
  name: string;
  carrier: string;
  modules: string[];
  cooldown: number;
  createdAt: number;
}

export interface SkillDefV2 {
  version: 2;
  id: string;
  kind: 'combat';
  name: string;
  carrier: string;
  stages: SkillStage[];
  visual: SkillVisualConfig;
  cooldown: number;
  createdAt: number;
}

export type SkillDef = SkillDefV1 | SkillDefV2;

export interface PixelAvatar {
  version: 1;
  id: string;
  name: string;
  w: number;
  h: number;
  palette: string[];
  cells: number[];
  createdAt: number;
  master?: {
    w: number;
    h: number;
    palette: string[];
    cells: number[];
  };
}

export interface LoadoutDef {
  version: 1;
  id: string;
  name: string;
  avatarId: string | null;
  skillId: string | null;
}

export interface LoadoutState {
  version: 1;
  activeId: string;
  loadouts: LoadoutDef[];
}

export interface ResolvedSkillStage {
  def: SkillStage;
  action: SkillStageAction;
  delay: number;
  duration: number;
  modules: string[];
  stats: ResolvedSkillStats;
}

export interface ResolvedSkillStats {
  damage: number;
  radius: number;
  width: number;
  range: number;
  speed: number;
  pierce: number;
  chains: number;
  knockback: number;
  burn: boolean;
  freeze: boolean;
  critChance: number;
  echo: boolean;
  energyOnHit: number;
  moveType: 'step' | 'blink' | null;
  distance: number;
  iframe: number;
  trail: boolean;
  shockDamage: number;
  shockRadius: number;
  haste: number;
  hasteDuration: number;
  heal: number;
  pathDamage: number;
  heavy: boolean;
  scatter: boolean;
  arcChain: boolean;
  wideNova: boolean;
  shatter: boolean;
  detonate: boolean;
  slow: boolean;
  ward: number;
}

export interface ResolvedSkillSequence {
  def: SkillDefV2;
  carrier: import('./skills').SkillCarrierDef;
  cooldown: number;
  budget: number;
  cost: number;
  stages: ResolvedSkillStage[];
  visual: SkillVisualConfig;
  totalDuration: number;
  stats: ResolvedSkillStats;
}

export type SkillValidationErrorCode =
  | 'INVALID_SKILL'
  | 'INVALID_CARRIER'
  | 'INVALID_COOLDOWN'
  | 'INVALID_STAGE_COUNT'
  | 'INVALID_STAGE'
  | 'MISSING_PRIMARY_ATTACK'
  | 'DUPLICATE_PRIMARY_ATTACK'
  | 'ECHO_WITHOUT_ATTACK'
  | 'ECHO_MODULE_REQUIRED'
  | 'ECHO_STAGE_REQUIRED'
  | 'INVALID_DELAY'
  | 'MODULE_NOT_ALLOWED_IN_STAGE'
  | 'MODULE_DEPENDENCY_REQUIRED'
  | 'MOVE_MODULE_REQUIRED'
  | 'MOVE_TYPE_CONFLICT'
  | 'UTILITY_MODULE_REQUIRED'
  | 'DUPLICATE_MODULE'
  | 'CARRIER_INCOMPATIBLE'
  | 'BUDGET_EXCEEDED'
  | 'INVALID_VISUAL';

export interface SkillValidationError {
  code: SkillValidationErrorCode;
  message: string;
  stageIndex?: number;
  moduleId?: string;
}

export interface SkillValidationResult {
  ok: boolean;
  errors: SkillValidationError[];
  sequence: ResolvedSkillSequence | null;
}

export interface SkillDebugState {
  state: 'idle' | 'casting' | 'cooldown';
  stageIndex: number;
  stageAction: SkillStageAction | null;
  stageElapsed: number;
  stageRemaining: number;
  cooldownRemaining: number;
  inputLocked: boolean;
  cancelReason: string | null;
  activeVfxCount: number;
  lastEventCounts: Record<string, number>;
}

export interface ResolvedLoadout {
  loadout: LoadoutDef;
  avatar: PixelAvatar | null;
  skill: SkillDef;
}

export interface SkillHud {
  kind: SkillKind;
  name: string;
  glyph: string;
  color: number;
  cooldown: number;
  remaining: number;
  ready: boolean;
  key: string;
  detail: string;
  stageIndex: number;
  stageCount: number;
  stageAction: SkillStageAction | null;
  stageProgress: number;
}

export interface AvatarSaveInput {
  name: string;
  w: number;
  h: number;
  palette: string[];
  cells: number[];
}