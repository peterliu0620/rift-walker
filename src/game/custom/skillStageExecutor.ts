import Phaser from 'phaser';
import type { BulletConfig } from '../entities/Bullet';
import type { Player } from '../entities/Player';
import { skillColorNumber } from './skills';
import { resolveStageStats } from './skillResolver';
import type { ResolvedSkillSequence, ResolvedSkillStage, ResolvedSkillStats } from './types';
import type { SkillVfxEvent, SkillVfxSink } from './skillVfxCommands';

export interface SkillHitOptions {
  critChance: number;
  critOverride?: boolean;
  burn: boolean;
  freeze: boolean;
  knockback: number;
  energyOnHit: number;
  color: number;
  heavy?: boolean;
  shatter?: boolean;
  detonate?: boolean;
  slow?: boolean;
  element?: 'fire' | 'ice' | 'lightning' | 'slow' | 'ward' | null;
}

export interface SkillHost {
  player: Player;
  audio: {
    play(name: string, rate?: number): void;
  };
  skillAim(): { x: number; y: number };
  skillAreaDamage(x: number, y: number, radius: number, damage: number, opts: SkillHitOptions): number;
  skillChain(x: number, y: number, range: number, chains: number, damage: number, opts: SkillHitOptions): Array<{ x: number; y: number }>;
  skillBurst(x: number, y: number, color: number, count: number): void;
  skillFloat(x: number, y: number, text: string, color: string, big?: boolean): void;
  skillShake(intensity: number, duration: number): void;
  skillSpawnBullet(config: BulletConfig): void;
  skillPathBlocked(x: number, y: number): boolean;
  skillBounds(): { left: number; right: number; top: number; bottom: number };
  skillActiveVfxCount?(): number;
}

export interface SkillStageContext {
  aim: { x: number; y: number };
  stageIndex: number;
  random: () => number;
}

interface AttackSnapshot {
  x: number;
  y: number;
  angle: number;
  crit: boolean;
  stats: ResolvedSkillStats;
  modules: string[];
  projectiles: Array<{ offset: number; scale: number }>;
}

interface PendingMeteor {
  x: number;
  y: number;
  radius: number;
  damage: number;
  remaining: number;
  opts: SkillHitOptions;
  stageIndex: number;
}

const MIN_MOVE = 18;

export class SkillStageExecutor {
  private snapshot: AttackSnapshot | null = null;
  private pendingMeteor: PendingMeteor | null = null;

  constructor(
    private scene: Phaser.Scene,
    private host: SkillHost,
    private emit: SkillVfxSink,
  ) {}

  reset(): void {
    this.snapshot = null;
    this.pendingMeteor = null;
  }

  cancel(): void {
    this.pendingMeteor = null;
  }

  get hasPendingImpact(): boolean {
    return this.pendingMeteor !== null;
  }

  emitCancelled(reason: string): void {
    this.emit({
      type: 'sequence-cancel', x: this.host.player.x, y: this.host.player.y,
      stageIndex: 0, color: 0xffffff, count: reason === 'death' ? 0 : 1,
    });
  }

  complete(): void {
    this.host.audio.play('skill_end', 1);
    this.emit({
      type: 'sequence-end', x: this.host.player.x, y: this.host.player.y,
      stageIndex: 0, color: 0xffffff,
    });
  }

  update(dt: number): void {
    const meteor = this.pendingMeteor;
    if (!meteor) return;
    meteor.remaining -= dt;
    if (meteor.remaining > 0) return;
    this.pendingMeteor = null;
    if (this.host.player.dead) return;
    this.host.skillAreaDamage(meteor.x, meteor.y, meteor.radius, meteor.damage, meteor.opts);
    this.emit({
      type: 'meteor-impact', x: meteor.x, y: meteor.y, stageIndex: meteor.stageIndex,
      color: meteor.opts.color, radius: meteor.radius, damage: meteor.damage,
      crit: meteor.opts.critOverride, heavy: meteor.opts.heavy,
    });
    this.host.audio.play('explosion', meteor.opts.heavy ? 0.82 : 1);
    this.host.skillShake(meteor.opts.heavy ? 0.008 : 0.005, 150);
  }

  execute(skill: ResolvedSkillSequence, stage: ResolvedSkillStage, context: SkillStageContext): void {
    const color = skillColorNumber(skill.carrier.color);
    this.emit({ type: 'stage-start', x: this.host.player.x, y: this.host.player.y, stageIndex: context.stageIndex, action: stage.action, color });
    if (stage.action === 'attack') {
      this.snapshot = this.createSnapshot(skill, stage, context);
      this.executeAttack(skill, stage, this.snapshot, context.stageIndex, 1, false);
    } else if (stage.action === 'echo') {
      if (this.snapshot) this.executeAttack(skill, stage, this.snapshot, context.stageIndex, 0.55, true);
    } else if (stage.action === 'move') {
      this.move(skill, stage, context);
    } else {
      this.utility(skill, stage, context, color);
    }
  }

  private createSnapshot(skill: ResolvedSkillSequence, stage: ResolvedSkillStage, context: SkillStageContext): AttackSnapshot {
    const player = this.host.player;
    const projectiles: AttackSnapshot['projectiles'] = [{ offset: 0, scale: 1 }];
    if (skill.carrier.id === 'mirror') {
      projectiles.splice(0, 1, { offset: -0.2, scale: 1 }, { offset: 0, scale: 1 }, { offset: 0.2, scale: 1 });
    } else if (stage.stats.scatter) {
      projectiles.push({ offset: -0.24, scale: 0.7 }, { offset: 0.24, scale: 0.7 });
    }
    return {
      x: player.x,
      y: player.y,
      angle: Math.atan2(context.aim.y, context.aim.x),
      crit: context.random() < stage.stats.critChance,
      stats: { ...stage.stats },
      modules: [...stage.modules],
      projectiles,
    };
  }

  private executeAttack(
    skill: ResolvedSkillSequence,
    stage: ResolvedSkillStage,
    snapshot: AttackSnapshot,
    stageIndex: number,
    damageScale: number,
    echo: boolean,
  ): void {
    const color = skillColorNumber(skill.carrier.color);
    const x = echo ? this.host.player.x : snapshot.x;
    const y = echo ? this.host.player.y : snapshot.y;
    const stats = echo
      ? resolveStageStats({ modules: [...snapshot.modules, ...stage.modules.filter((module) => module !== 'echo')] }, skill.carrier)
      : snapshot.stats;
    const opts = this.hitOptions(stats, color, snapshot.crit);
    this.emit({
      type: echo ? 'echo' : 'cast-start', x, y, stageIndex,
      color, angle: snapshot.angle, damage: stats.damage * damageScale,
      crit: snapshot.crit, heavy: stats.heavy, element: this.element(stats),
    });
    if (skill.carrier.id === 'chain') {
      const points = this.host.skillChain(
        x + Math.cos(snapshot.angle) * 12,
        y - 6 + Math.sin(snapshot.angle) * 12,
        stats.range,
        stats.chains,
        stats.damage * damageScale,
        opts,
      );
      this.emit({
        type: 'chain', x, y: y - 6, stageIndex, color, points,
        count: points.length, crit: snapshot.crit, heavy: stats.heavy, element: this.element(stats),
      });
      if (points.length === 0) this.host.skillFloat(x, y - 38, '没有目标', '#8f9b98');
      this.host.audio.play('swing_arcane', echo ? 1.24 : 1.1);
      this.host.skillShake(stats.heavy ? 0.006 : 0.004, 110);
      return;
    }
    if (skill.carrier.id === 'nova') {
      this.host.skillAreaDamage(x, y, stats.radius, stats.damage * damageScale, opts);
      this.emit({
        type: 'projectile-fire', x, y, stageIndex, color, radius: stats.radius,
        heavy: stats.heavy, crit: snapshot.crit, element: this.element(stats),
      });
      this.host.audio.play('magic', echo ? 1.12 : 0.94);
      this.host.skillShake(stats.heavy ? 0.007 : 0.004, 120);
      return;
    }
    if (skill.carrier.id === 'meteor') {
      const impactX = Phaser.Math.Clamp(x + Math.cos(snapshot.angle) * Math.min(150, stats.range), 50, 910);
      const impactY = Phaser.Math.Clamp(y + Math.sin(snapshot.angle) * Math.min(150, stats.range), 70, 490);
      const delay = skill.carrier.delay ?? 0.35;
      this.pendingMeteor = {
        x: impactX, y: impactY, radius: stats.radius, damage: stats.damage * damageScale,
        remaining: delay, opts, stageIndex,
      };
      this.emit({
        type: 'meteor-warning', x: impactX, y: impactY, stageIndex, color, radius: stats.radius,
        damage: stats.damage * damageScale, heavy: stats.heavy, crit: snapshot.crit, element: this.element(stats),
      });
      this.host.audio.play('swing_arcane', echo ? 1.18 : 0.88);
      return;
    }
    for (const projectile of snapshot.projectiles) {
      const angle = snapshot.angle + projectile.offset;
      this.host.skillSpawnBullet(this.bulletConfig(skill, stats, snapshot, x, y, angle, projectile.scale * damageScale));
      this.emit({
        type: 'projectile-fire', x: x + Math.cos(angle) * 20, y: y - 4 + Math.sin(angle) * 20,
        stageIndex, color, angle, damage: stats.damage * projectile.scale * damageScale,
        crit: snapshot.crit, heavy: stats.heavy, element: this.element(stats),
      });
    }
    this.host.audio.play(skill.carrier.id === 'blast' ? 'swing_fire' : skill.carrier.id === 'mirror' ? 'swing_ice' : 'swing_ice', echo ? 1.2 : 1.08);
    this.host.skillShake(stats.heavy ? 0.006 : 0.0035, 100);
  }

  private bulletConfig(
    skill: ResolvedSkillSequence,
    stats: ResolvedSkillStats,
    snapshot: AttackSnapshot,
    x: number,
    y: number,
    angle: number,
    damageScale: number,
  ): BulletConfig {
    const color = skillColorNumber(skill.carrier.color);
    const blast = skill.carrier.id === 'blast';
    const mirror = skill.carrier.id === 'mirror';
    return {
      x: x + Math.cos(angle) * 20,
      y: y - 4 + Math.sin(angle) * 20,
      angle,
      speed: stats.speed,
      damage: stats.damage * damageScale,
      team: 'player',
      texture: blast ? 'skill-orb' : mirror ? 'skill-wave' : 'skill-wave',
      tint: color,
      scale: blast ? 1.35 : mirror ? 0.82 : 1 + Math.max(0, stats.width - 52) / 90,
      life: stats.range / stats.speed,
      pierce: stats.pierce,
      explosion: blast ? stats.radius : 0,
      element: stats.burn ? '火' : stats.freeze ? '冰' : undefined,
      freezeSeconds: stats.freeze ? 0.7 : 0,
      skillEnergy: stats.energyOnHit,
      skillKnock: stats.knockback,
      skillHeavy: stats.heavy,
      skillShatter: stats.shatter,
      skillDetonate: stats.detonate,
      skillSlow: stats.slow,
      skill: true,
      crit: snapshot.crit,
      critMult: 1.8,
      radius: blast ? 10 : mirror ? 9 : 15,
      trail: skill.visual.wuxia.enabled,
      spin: mirror ? 0.8 : 0,
    };
  }

  private hitOptions(stats: ResolvedSkillStats, color: number, crit: boolean): SkillHitOptions {
    return {
      critChance: stats.critChance,
      critOverride: crit,
      burn: stats.burn,
      freeze: stats.freeze,
      knockback: stats.knockback,
      energyOnHit: stats.energyOnHit,
      color,
      heavy: stats.heavy,
      shatter: stats.shatter,
      detonate: stats.detonate,
      slow: stats.slow,
      element: this.element(stats),
    };
  }

  private element(stats: ResolvedSkillStats): SkillVfxEvent['element'] {
    if (stats.burn) return 'fire';
    if (stats.freeze) return 'ice';
    if (stats.arcChain) return 'lightning';
    if (stats.slow) return 'slow';
    return null;
  }

  private move(skill: ResolvedSkillSequence, stage: ResolvedSkillStage, context: SkillStageContext): void {
    const player = this.host.player;
    const bounds = this.host.skillBounds();
    const startX = player.x;
    const startY = player.y;
    const distance = stage.stats.distance;
    const step = 7;
    let travelled = 0;
    let blocked = false;
    for (let d = step; d <= distance; d += step) {
      const x = startX + context.aim.x * d;
      const y = startY + context.aim.y * d;
      if (x < bounds.left + 20 || x > bounds.right - 20 || y < bounds.top + 26 || y > bounds.bottom - 18) {
        blocked = true;
        break;
      }
      if (this.host.skillPathBlocked(x, y)) {
        blocked = true;
        break;
      }
      travelled = d;
    }
    if (travelled < MIN_MOVE) {
      this.host.skillFloat(player.x, player.y - 38, '前方受阻', '#f0a13e');
      return;
    }
    const endX = startX + context.aim.x * travelled;
    const endY = startY + context.aim.y * travelled;
    const body = player.body as Phaser.Physics.Arcade.Body;
    body.reset(endX, endY);
    player.setPosition(endX, endY);
    player.setFlipX(context.aim.x < 0);
    const color = skillColorNumber(skill.carrier.color);
    this.emit({
      type: 'move', x: startX, y: startY, stageIndex: context.stageIndex, color,
      angle: Math.atan2(context.aim.y, context.aim.x), radius: travelled,
      count: stage.stats.trail && skill.visual.wuxia.enabled ? 8 : 4,
    });
    const opts = this.hitOptions(stage.stats, color, false);
    if (stage.stats.pathDamage > 0) {
      const steps = Math.max(1, Math.ceil(travelled / 60));
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 1);
        this.host.skillAreaDamage(startX + (endX - startX) * t, startY + (endY - startY) * t, 40, stage.stats.pathDamage, opts);
      }
    }
    if (stage.stats.shockDamage > 0) {
      this.host.skillAreaDamage(endX, endY, stage.stats.shockRadius, stage.stats.shockDamage, opts);
      this.emit({
        type: 'projectile-fire', x: endX, y: endY, stageIndex: context.stageIndex, color,
        radius: stage.stats.shockRadius, heavy: true, element: this.element(stage.stats),
      });
    }
    if (stage.stats.iframe > 0) player.grantInvuln(stage.stats.iframe);
    this.host.audio.play(stage.stats.moveType === 'blink' ? 'skill_blink' : 'dash', stage.stats.moveType === 'blink' ? 1.12 : 1.08);
    this.host.skillShake(0.003, 90);
    if (blocked) this.host.skillFloat(endX, endY - 40, '边界止步', '#9a8f7f');
  }

  private utility(skill: ResolvedSkillSequence, stage: ResolvedSkillStage, context: SkillStageContext, color: number): void {
    const player = this.host.player;
    if (stage.stats.haste > 1) player.applySkillHaste(stage.stats.haste, stage.stats.hasteDuration);
    if (stage.stats.heal > 0) player.heal(stage.stats.heal, true);
    if (stage.stats.ward > 0) {
      const before = player.shield;
      player.shield = Math.min(player.maxShield, player.shield + stage.stats.ward);
      const gain = player.shield - before;
      if (gain > 0) {
        this.host.skillFloat(player.x, player.y - 42, `护盾 +${Math.round(gain)}`, '#72e3c2');
        this.host.audio.play('heal', 1.12);
      }
    }
    this.emit({ type: 'utility', x: player.x, y: player.y, stageIndex: context.stageIndex, color, element: stage.stats.ward > 0 ? 'ward' : null, count: stage.modules.length });
  }
}
