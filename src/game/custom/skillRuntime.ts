import Phaser from 'phaser';
import { BUILTIN_SKILLS, skillColorNumber, skillSummary } from './skills';
import { resolveSkill } from './skillResolver';
import { SkillStageExecutor, type SkillHitOptions, type SkillHost } from './skillStageExecutor';
import type { ResolvedLoadout, ResolvedSkillSequence, SkillDebugState, SkillHud } from './types';
import type { SkillVfxEvent, SkillVfxSink } from './skillVfxCommands';

export type { SkillHitOptions, SkillHost } from './skillStageExecutor';
export type SkillCancelReason = 'death' | 'room-change' | 'shutdown' | 'debug';

export class SkillRuntime {
  readonly skill: ResolvedSkillSequence;
  private left = 0;
  private lock = 0;
  private lastDeniedAt = 0;
  private state: 'idle' | 'casting' | 'cooldown' = 'idle';
  private stageIndex = 0;
  private stageElapsed = 0;
  private delayRemaining = 0;
  private stageStarted = false;
  private executor: SkillStageExecutor;
  private eventCounts: Record<string, number> = {};
  private cancelReason: SkillCancelReason | null = null;
  private castAim: { x: number; y: number } = { x: 1, y: 0 };

  constructor(
    private scene: Phaser.Scene,
    private host: SkillHost,
    loadout: ResolvedLoadout,
    emit?: SkillVfxSink,
  ) {
    this.skill = resolveSkill(loadout.skill) ?? resolveSkill(BUILTIN_SKILLS[0])!;
    this.executor = new SkillStageExecutor(scene, host, (event) => {
      this.eventCounts[event.type] = (this.eventCounts[event.type] ?? 0) + 1;
      emit?.({ ...event, visual: this.skill.visual });
    });
  }

  get castLock(): number {
    return this.lock;
  }

  get skillId(): string {
    return this.skill.def.id;
  }

  get casting(): boolean {
    return this.state === 'casting';
  }

  update(dt: number): void {
    if (this.lock > 0) this.lock = Math.max(0, this.lock - dt);
    if (this.state === 'casting') {
      if (this.host.player.dead) {
        this.cancel('death');
        return;
      }
      this.executor.update(dt);
      if (!this.stageStarted) {
        if (this.delayRemaining > 0) {
          this.delayRemaining = Math.max(0, this.delayRemaining - dt);
          return;
        }
        this.stageStarted = true;
        this.executor.execute(this.skill, this.skill.stages[this.stageIndex], {
          aim: this.castAim, stageIndex: this.stageIndex, random: Math.random,
        });
        if (this.skill.stages[this.stageIndex].action !== 'utility') this.lock = 0.18;
      }
      this.stageElapsed += dt;
      if (this.executor.hasPendingImpact) return;
      if (this.stageElapsed >= this.skill.stages[this.stageIndex].duration) {
        this.advance();
      }
      return;
    }
    if (this.left > 0) {
      this.left = Math.max(0, this.left - dt);
      if (this.left === 0) this.state = 'idle';
    } else if (this.state === 'cooldown') {
      this.state = 'idle';
    }
  }

  hud(): SkillHud {
    const stage = this.skill.stages[this.stageIndex];
    const duration = stage.duration;
    return {
      kind: this.skill.def.kind,
      name: this.skill.def.name,
      glyph: this.skill.carrier.glyph,
      color: skillColorNumber(this.skill.carrier.color),
      cooldown: this.skill.cooldown,
      remaining: this.left,
      ready: this.state === 'idle' && this.left <= 0.01,
      key: 'F',
      detail: skillSummary(this.skill),
      stageIndex: this.state === 'casting' ? this.stageIndex : -1,
      stageCount: this.skill.stages.length,
      stageAction: this.state === 'casting' ? stage.action : null,
      stageProgress: this.state === 'casting' ? Phaser.Math.Clamp(this.stageElapsed / duration, 0, 1) : 0,
    };
  }

  debug(): SkillDebugState {
    const stage = this.skill.stages[this.stageIndex];
    return {
      state: this.state,
      stageIndex: this.stageIndex,
      stageAction: this.state === 'casting' ? stage.action : null,
      stageElapsed: this.stageElapsed,
      stageRemaining: Math.max(0, stage.duration - this.stageElapsed),
      cooldownRemaining: this.left,
      inputLocked: this.lock > 0,
      cancelReason: this.cancelReason,
      activeVfxCount: this.host.skillActiveVfxCount?.() ?? 0,
      lastEventCounts: { ...this.eventCounts },
    };
  }

  cast(): boolean {
    if (this.state !== 'idle' || this.left > 0 || this.lock > 0) {
      this.denied();
      return false;
    }
    if (this.host.player.dead) return false;
    this.executor.reset();
    this.eventCounts = {};
    this.cancelReason = null;
    this.castAim = { ...this.host.skillAim() };
    this.stageIndex = 0;
    this.stageElapsed = 0;
    this.delayRemaining = this.skill.stages[0].delay;
    this.stageStarted = false;
    this.state = 'casting';
    return true;
  }

  cancel(reason: SkillCancelReason): void {
    if (this.state !== 'casting') return;
    this.executor.cancel();
    this.state = 'cooldown';
    this.left = 0;
    this.cancelReason = reason;
    this.stageIndex = 0;
    this.stageElapsed = 0;
    this.delayRemaining = 0;
    this.lock = 0;
    this.executor.emitCancelled(reason);
  }

  private advance(): void {
    const nextIndex = this.stageIndex + 1;
    if (nextIndex >= this.skill.stages.length) {
      this.executor.complete();
      this.left = this.skill.cooldown;
      this.state = 'cooldown';
      this.stageIndex = 0;
      this.stageElapsed = 0;
      this.delayRemaining = 0;
      this.lock = 0;
      this.host.skillFloat(this.host.player.x, this.host.player.y - 46, this.skill.def.name, this.skill.carrier.color, true);
      return;
    }
    this.stageIndex = nextIndex;
    this.stageElapsed = 0;
    const next = this.skill.stages[nextIndex];
    this.delayRemaining = next.delay;
    this.stageStarted = false;
  }

  private denied(): void {
    const now = this.scene.time.now;
    if (now - this.lastDeniedAt < 260) return;
    this.lastDeniedAt = now;
    this.host.audio.play('error');
  }
}
