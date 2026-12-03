import type { SkillStageAction, SkillVisualConfig } from './types';

export type SkillVfxEventType =
  | 'stage-start'
  | 'cast-start'
  | 'projectile-fire'
  | 'impact'
  | 'move'
  | 'echo'
  | 'utility'
  | 'chain'
  | 'meteor-warning'
  | 'meteor-impact'
  | 'sequence-end'
  | 'sequence-cancel';

export interface SkillVfxEvent {
  type: SkillVfxEventType;
  x: number;
  y: number;
  stageIndex: number;
  action?: SkillStageAction;
  color: number;
  angle?: number;
  radius?: number;
  damage?: number;
  crit?: boolean;
  heavy?: boolean;
  element?: 'fire' | 'ice' | 'lightning' | 'slow' | 'ward' | null;
  points?: Array<{ x: number; y: number }>;
  count?: number;
  visual?: SkillVisualConfig;
}

export type SkillVfxSink = (event: SkillVfxEvent) => void;
