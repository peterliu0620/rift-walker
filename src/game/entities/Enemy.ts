import Phaser from 'phaser';
import type { EnemyData } from '../types';
import type { AudioSystem } from '../core/audio';
import type { RNG } from '../core/rng';
import type { Player } from './Player';
import type { BulletConfig } from './Bullet';

export interface EnemyHost {
  player: Player;
  audio: AudioSystem;
  rng: RNG;
  threat: number;
  spawnBullet(config: BulletConfig): void;
  spawnMinion(kind: string, x: number, y: number): void;
  spawnSpore(x: number, y: number, radius: number, duration: number, tint?: number): void;
  healEnemiesNear(x: number, y: number, radius: number, amount: number): void;
  elementReaction(kind: string, x: number, y: number, power: number): void;
  chainShock(source: Enemy, power: number): void;
  burst(x: number, y: number, color: number, count?: number): void;
  floatText(x: number, y: number, text: string, color: string, big?: boolean): void;
  addShake(intensity: number, duration: number): void;
  onEnemyKilled(enemy: Enemy): void;
}

type EnemyState = 'spawn' | 'idle' | 'chase' | 'wind' | 'attack' | 'stun' | 'dead';
type ElementKey = 'fire' | 'chill' | 'shock' | 'poison';

const ELEMENT_KEY: Record<string, ElementKey> = {
  火: 'fire',
  冰: 'chill',
  雷: 'shock',
  毒: 'poison',
};

const ELEMENT_COLOR: Record<ElementKey, number> = {
  fire: 0xff7b3d,
  chill: 0x8fd0e8,
  shock: 0xffe36b,
  poison: 0x8fe15b,
};

const ELITE_AFFIXES = ['分裂', '护盾', '狂暴', '亡语爆炸', '召唤', '瞬移', '吸血', '元素强化'] as const;
type EliteAffix = (typeof ELITE_AFFIXES)[number];

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  readonly info: EnemyData;
  hp: number;
  shield: number;
  readonly host: EnemyHost;
  readonly affix: EliteAffix | null;
  readonly affixes: EliteAffix[];
  dead = false;

  private aiState: EnemyState = 'spawn';
  private stateTimer = 0.42;
  private attackTimer = 0;
  private contactCd = 0;
  private animTimer = 0;
  private facing = 0;
  private knockX = 0;
  private knockY = 0;
  private shadow: Phaser.GameObjects.Image;
  private outline: Phaser.GameObjects.Image;
  private warn: Phaser.GameObjects.Image;
  private hpBar: Phaser.GameObjects.Graphics;
  private hpVisible = false;
  private blockCd = 0;
  private summonFlags = [false, false];
  private orbitAngle: number;
  private chargeAngle = 0;
  private thornCd = 0;
  private submerged = false;
  private volley = 0;
  private affixTimer = 2.4;
  private summonTimer = 9;
  private affixSummons = 0;
  private rageApplied = false;
  private hurtTimer = 0;
  private spawnTweenDone = false;
  private breathSeed = Math.random() * Math.PI * 2;
  private elemStacks: Record<ElementKey, number> = { fire: 0, chill: 0, shock: 0, poison: 0 };
  private elemTimers: Record<ElementKey, number> = { fire: 0, chill: 0, shock: 0, poison: 0 };
  private elemPower: Record<ElementKey, number> = { fire: 0, chill: 0, shock: 0, poison: 0 };
  private freezeTimer = 0;
  private skillSlowTimer = 0;
  private skillSlowFactor = 1;
  private conductTimer = 0;
  private reactionCd = 0;
  private dotTimer = 0.5;
  private shockTimer = 1.1;

  constructor(scene: Phaser.Scene, x: number, y: number, data: EnemyData, host: EnemyHost, floor = 1) {
    super(scene, x, y, `${data.kind}-0`);
    this.info = data;
    this.host = host;
    this.hp = data.hp;
    this.shield = data.shield;
    this.orbitAngle = host.rng.range(0, Math.PI * 2);
    this.affixes = data.elite ? [host.rng.pick(ELITE_AFFIXES)] : [];
    if (this.affixes.length > 0) {
      const extraChance = Math.max(floor >= 4 ? 0.5 : 0, host.threat * 0.32);
      if (host.rng.chance(extraChance)) {
        const remaining = ELITE_AFFIXES.filter((affix) => affix !== this.affixes[0]);
        this.affixes.push(host.rng.pick(remaining));
      }
      if (host.threat >= 2 && this.affixes.length > 1 && host.rng.chance(0.5)) {
        const remaining = ELITE_AFFIXES.filter((affix) => !this.affixes.includes(affix));
        if (remaining.length > 0) this.affixes.push(host.rng.pick(remaining));
      }
    }
    this.affix = this.affixes[0] ?? null;
    if (this.hasAffix('护盾')) this.shield += Math.round(data.hp * 0.35);
    if (this.hasAffix('元素强化')) {
      data.contact *= 1.25;
      data.ranged *= 1.25;
    }
    this.setDepth(22);
    this.setOrigin(0.5, 0.5);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setupBody();

    this.shadow = scene.add
      .image(x, y + this.shadowOffset(), 'shadow')
      .setDepth(6)
      .setScale(this.shadowScale(), 0.7)
      .setAlpha(0.62);
    this.outline = scene.add
      .image(x, y, `${data.kind}-0`)
      .setDepth(21)
      .setTint(0x040807)
      .setAlpha(0.72)
      .setScale(0.995);
    this.warn = scene.add.image(x, y - 42, 'warn-mark').setDepth(46).setAlpha(0).setScale(0.9);
    this.hpBar = scene.add.graphics().setDepth(44);

    if (data.elite) {
      const glow = scene.add
        .image(x, y, 'glow-soft')
        .setDepth(20)
        .setTint(0xc28bff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.9)
        .setAlpha(0.2);
      scene.tweens.add({ targets: glow, alpha: 0.35, scale: 1.02, duration: 900, yoyo: true, repeat: -1 });
      this.once(Phaser.GameObjects.Events.DESTROY, () => glow.destroy());
    }
    if (this.affixes.length > 0) {
      scene.time.delayedCall(420, () => {
        if (this.active && !this.dead) {
          this.host.floatText(this.x, this.y - 46, `词缀 · ${this.affixes.join(' / ')}`, '#c28bff', true);
        }
      });
    }

    this.setScale(0.2).setAlpha(0);
    scene.tweens.add({
      targets: this,
      scale: 0.88,
      alpha: 1,
      duration: 260,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.spawnTweenDone = true;
      },
    });
    this.setFlipX(true);
  }

  private baseScale = 0.88;

  hasAffix(affix: EliteAffix): boolean {
    return this.affixes.includes(affix);
  }

  applyElement(element: string, power: number): void {
    if (this.dead) return;
    const key = ELEMENT_KEY[element];
    if (!key) return;
    if (this.reactionCd <= 0) {
      const s = this.elemStacks;
      if ((key === 'fire' && s.chill > 0) || (key === 'chill' && s.fire > 0)) {
        this.triggerReaction('melt', ['fire', 'chill'], power);
        return;
      }
      if ((key === 'chill' && s.shock > 0) || (key === 'shock' && s.chill > 0)) {
        this.triggerReaction('superconduct', ['chill', 'shock'], power);
        return;
      }
      if ((key === 'fire' && s.poison > 0) || (key === 'poison' && s.fire > 0)) {
        this.triggerReaction('detonate', ['fire', 'poison'], power);
        return;
      }
      if ((key === 'shock' && s.poison > 0) || (key === 'poison' && s.shock > 0)) {
        this.triggerReaction('spread', ['shock', 'poison'], power);
        return;
      }
      if ((key === 'fire' && s.shock > 0) || (key === 'shock' && s.fire > 0)) {
        this.triggerReaction('overload', ['fire', 'shock'], power);
        return;
      }
    }
    const stacks = Math.min(5, this.elemStacks[key] + 1);
    this.elemStacks[key] = stacks;
    this.elemTimers[key] = 4;
    this.elemPower[key] = Math.max(this.elemPower[key], power);
    if (key === 'chill' && stacks >= 4 && this.freezeTimer <= 0) {
      this.elemStacks.chill = 0;
      this.elemTimers.chill = 0;
      this.freezeTimer = 1.1;
      this.host.floatText(this.x, this.y - 38, '冻结', '#b8ecff', true);
      this.host.burst(this.x, this.y, 0x8fd0e8, 14);
      this.host.audio.play('shield_break', 0.9);
    }
  }

  markConductive(seconds: number): void {
    if (this.dead) return;
    this.conductTimer = Math.max(this.conductTimer, seconds);
  }

  applyKnockback(angle: number, force: number): void {
    this.knockX += Math.cos(angle) * force;
    this.knockY += Math.sin(angle) * force;
  }

  stunFor(seconds: number): void {
    if (this.dead) return;
    this.aiState = 'stun';
    this.stateTimer = Math.max(this.stateTimer, seconds);
  }

  get isFrozen(): boolean {
    return this.freezeTimer > 0 || this.aiState === 'stun';
  }

  applySlow(factor: number, duration: number): void {
    if (this.dead) return;
    this.skillSlowFactor = Math.min(this.skillSlowFactor, Phaser.Math.Clamp(factor, 0.25, 1));
    this.skillSlowTimer = Math.max(this.skillSlowTimer, duration);
  }

  getStatusSnapshot(): Record<string, number> {
    return {
      ...this.elemStacks,
      freeze: this.freezeTimer,
      conduct: this.conductTimer,
    };
  }

  private triggerReaction(kind: string, keys: ElementKey[], power: number): void {
    this.reactionCd = 0.65;
    for (const key of keys) {
      this.elemStacks[key] = 0;
      this.elemTimers[key] = 0;
    }
    this.host.elementReaction(kind, this.x, this.y, power);
  }

  private tickStatuses(dt: number): void {
    this.reactionCd = Math.max(0, this.reactionCd - dt);
    this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    this.skillSlowTimer = Math.max(0, this.skillSlowTimer - dt);
    if (this.skillSlowTimer === 0) this.skillSlowFactor = 1;
    this.conductTimer = Math.max(0, this.conductTimer - dt);
    for (const key of Object.keys(this.elemStacks) as ElementKey[]) {
      if (this.elemStacks[key] <= 0) continue;
      this.elemTimers[key] -= dt;
      if (this.elemTimers[key] <= 0) {
        this.elemStacks[key] -= 1;
        this.elemTimers[key] = this.elemStacks[key] > 0 ? 1.4 : 0;
      }
    }
    this.dotTimer -= dt;
    if (this.dotTimer <= 0) {
      this.dotTimer = 0.5;
      if (this.elemStacks.fire > 0) {
        this.dotDamage(Math.max(0.22, this.elemPower.fire * 0.07 * this.elemStacks.fire), '#ff9b62');
      }
      if (this.elemStacks.poison > 0) {
        this.dotDamage(Math.max(0.18, this.elemPower.poison * 0.05 * this.elemStacks.poison), '#9be06a');
      }
    }
    this.shockTimer -= dt;
    if (this.shockTimer <= 0 && this.elemStacks.shock > 0) {
      this.shockTimer = 1.15;
      this.host.chainShock(this, Math.max(1, this.elemPower.shock * 0.35 * this.elemStacks.shock));
    }
  }

  private dotDamage(amount: number, color: string): void {
    if (this.dead) return;
    this.hp -= amount;
    this.hpVisible = true;
    this.host.floatText(this.x + this.host.rng.range(-4, 4), this.y - 20, `${Math.max(1, Math.round(amount))}`, color);
    if (this.hp <= 0) this.die(0);
  }

  private setupBody(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setDrag(0, 0);
    switch (this.info.kind) {
      case 'boar':
      case 'boarRage':
        body.setSize(44, 26);
        body.setOffset(14, 14);
        break;
      case 'bee':
        body.setCircle(8, 6, 7);
        break;
      case 'maskElite':
        body.setSize(34, 44);
        body.setOffset(25, 20);
        break;
      case 'persimmon':
        body.setSize(28, 30);
        body.setOffset(13, 18);
        break;
      case 'shaman':
        body.setSize(26, 32);
        body.setOffset(14, 22);
        break;
      case 'algae':
        body.setSize(30, 34);
        body.setOffset(15, 24);
        break;
      case 'lurker':
        body.setSize(34, 20);
        body.setOffset(16, 16);
        break;
      case 'sapling':
        body.setSize(34, 36);
        body.setOffset(13, 26);
        break;
      case 'dart':
        body.setSize(22, 28);
        body.setOffset(13, 20);
        break;
      case 'graveBat':
      case 'volcanoBat':
        body.setSize(24, 18);
        body.setOffset(15, 14);
        break;
      case 'boneSpider':
        body.setSize(30, 20);
        body.setOffset(15, 14);
        break;
      case 'fireAnt':
        body.setSize(26, 14);
        body.setOffset(11, 14);
        break;
      case 'ashHound':
        body.setSize(36, 18);
        body.setOffset(18, 18);
        break;
      case 'tombstone':
        body.setSize(34, 50);
        body.setOffset(10, 16);
        break;
      case 'boneWorm':
      case 'magmaLurker':
        body.setSize(40, 22);
        body.setOffset(16, 18);
        break;
      case 'boneDragon':
        body.setSize(44, 30);
        body.setOffset(23, 24);
        break;
      case 'ghost':
      case 'fireElemental':
        body.setSize(30, 42);
        body.setOffset(15, 22);
        break;
      case 'bigSkeleton':
        body.setSize(40, 52);
        body.setOffset(16, 20);
        break;
      case 'obsidianGolem':
      case 'magmaBeast':
        body.setSize(48, 56);
        body.setOffset(18, 20);
        break;
      case 'graveAbom':
        body.setSize(42, 58);
        body.setOffset(21, 22);
        break;
      case 'magmaSlime':
        body.setSize(34, 26);
        body.setOffset(13, 16);
        break;
      case 'lavaTurtle':
        body.setSize(40, 26);
        body.setOffset(16, 20);
        break;
      case 'coreJuvenile':
      case 'forgePriest':
      case 'coreGuard':
      case 'boneKnight':
      case 'boneArcher':
      case 'skeleton':
      case 'skeletonMage':
      case 'skeletonShaman':
      case 'gravedigger':
      case 'fireGoblin':
      case 'fireShaman':
      case 'ashMage':
      case 'lavaThrower':
        body.setSize(34, 46);
        body.setOffset(19, 24);
        break;
      default:
        body.setSize(22, 26);
        body.setOffset(13, 12);
        break;
    }
  }

  private shadowOffset(): number {
    switch (this.info.kind) {
      case 'goblin':
      case 'archer':
        return 19;
      case 'bee':
        return 14;
      case 'maskElite':
        return 30;
      case 'persimmon':
        return 18;
      case 'shaman':
        return 22;
      case 'algae':
        return 20;
      case 'lurker':
        return 12;
      case 'sapling':
        return 26;
      case 'dart':
        return 20;
      case 'boar':
      case 'boarRage':
        return 18;
      case 'graveBat':
      case 'volcanoBat':
      case 'fireAnt':
        return 16;
      case 'boneSpider':
        return 18;
      case 'ashHound':
        return 20;
      case 'tombstone':
        return 32;
      case 'boneWorm':
      case 'magmaLurker':
        return 18;
      case 'boneDragon':
        return 28;
      case 'ghost':
      case 'fireElemental':
        return 30;
      case 'bigSkeleton':
        return 32;
      case 'obsidianGolem':
      case 'magmaBeast':
        return 34;
      case 'graveAbom':
        return 36;
      case 'magmaSlime':
        return 18;
      case 'lavaTurtle':
        return 22;
      default:
        return 30;
    }
  }

  private shadowScale(): number {
    switch (this.info.kind) {
      case 'goblin':
      case 'archer':
        return 0.9;
      case 'boar':
      case 'boarRage':
        return 1.55;
      case 'maskElite':
        return 1.2;
      case 'bee':
        return 0.6;
      case 'persimmon':
        return 0.95;
      case 'shaman':
        return 1;
      case 'algae':
        return 0.9;
      case 'lurker':
        return 1.2;
      case 'sapling':
        return 1.45;
      case 'dart':
        return 0.9;
      case 'graveBat':
      case 'volcanoBat':
      case 'fireAnt':
        return 0.55;
      case 'boneSpider':
        return 0.7;
      case 'ashHound':
        return 0.9;
      case 'tombstone':
        return 1.15;
      case 'boneWorm':
      case 'magmaLurker':
        return 1;
      case 'boneDragon':
        return 1.3;
      case 'ghost':
      case 'fireElemental':
        return 0.8;
      case 'bigSkeleton':
      case 'obsidianGolem':
      case 'magmaBeast':
        return 1.6;
      case 'graveAbom':
        return 1.5;
      case 'magmaSlime':
        return 0.8;
      case 'lavaTurtle':
        return 1.2;
      default:
        return 1.1;
    }
  }

  get isElite(): boolean {
    return Boolean(this.info.elite);
  }

  update(dt: number): void {
    if (this.dead) return;
    const body = this.body as Phaser.Physics.Arcade.Body;
    this.stateTimer -= dt;
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.contactCd = Math.max(0, this.contactCd - dt);
    this.blockCd = Math.max(0, this.blockCd - dt);
    this.thornCd = Math.max(0, this.thornCd - dt);
    this.affixTimer = Math.max(0, this.affixTimer - dt);
    this.summonTimer = Math.max(0, this.summonTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.animTimer += dt;
    this.tickStatuses(dt);
    if (this.dead) return;

    const player = this.host.player;
    if (player.dead) {
      body.setVelocity(0, 0);
      this.syncVisuals();
      return;
    }
    if (this.freezeTimer > 0) {
      body.setVelocity(0, 0);
      this.syncVisuals();
      return;
    }

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    this.facing = Math.atan2(dy, dx);

    if (this.hasAffix('狂暴') && !this.rageApplied && this.hp < this.info.hp * 0.5) {
      this.rageApplied = true;
      this.info.speed *= 1.3;
      this.info.contact *= 1.25;
      this.info.ranged *= 1.25;
      this.host.burst(this.x, this.y, 0xff5a3d, 18);
      this.host.floatText(this.x, this.y - 40, '狂暴', '#ff7b5a', true);
    }
    if (this.hasAffix('瞬移') && this.affixTimer <= 0 && dist > 90) {
      this.affixTimer = 6;
      const angle = this.host.rng.angle();
      const radius = this.host.rng.range(130, 180);
      this.host.burst(this.x, this.y, 0xc28bff, 10);
      this.setPosition(player.x + Math.cos(angle) * radius, player.y + Math.sin(angle) * radius);
      this.host.burst(this.x, this.y, 0xc28bff, 10);
      this.host.floatText(this.x, this.y - 34, '瞬移', '#c28bff');
    }
    if (this.hasAffix('召唤') && this.summonTimer <= 0 && this.affixSummons < 3) {
      this.summonTimer = 9;
      this.affixSummons++;
      this.host.spawnMinion(this.fodderKind(), this.x + this.host.rng.range(-26, 26), this.y + 24);
      this.host.floatText(this.x, this.y - 40, '召唤', '#c28bff');
    }

    if (this.aiState === 'spawn') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'chase';
        this.stateTimer = 0.5;
      }
    } else if (this.aiState === 'stun') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) this.aiState = 'chase';
    } else {
      switch (this.info.kind) {
        case 'archer':
          this.updateArcher(dt, dx, dy, dist);
          break;
        case 'boar':
        case 'boarRage':
          this.updateBoar(dt, dist);
          break;
        case 'bee':
          this.updateBee(dt, dist);
          break;
        case 'maskElite':
          this.updateElite(dt, dist);
          break;
        case 'persimmon':
          this.updatePersimmon(dist);
          break;
        case 'shaman':
          this.updateShaman(dist);
          break;
        case 'algae':
          this.updateAlgae(dist);
          break;
        case 'lurker':
          this.updateLurker(dist);
          break;
        case 'sapling':
          this.updateSapling(dist);
          break;
        case 'dart':
          this.updateDart(dx, dy, dist);
          break;
        // ---- 寂骨墓园 ----
        case 'skeleton':
        case 'fireGoblin':
          this.updateGoblin(dt, dist);
          break;
        case 'boneArcher':
          this.updateArcher(dt, dx, dy, dist);
          break;
        case 'skeletonMage':
        case 'ashMage':
          this.updateCaster(dist, this.info.kind === 'ashMage' ? 'ash' : 'bone');
          break;
        case 'bigSkeleton':
        case 'obsidianGolem':
        case 'magmaBeast':
          this.updateBrute(dist);
          break;
        case 'graveBat':
        case 'volcanoBat':
        case 'boneSpider':
        case 'fireAnt':
          this.updateBee(dt, dist);
          break;
        case 'tombstone':
          this.updateAlgae(dist);
          break;
        case 'ghost':
          this.updateGhost(dt, dist);
          break;
        case 'gravedigger':
        case 'ashHound':
          this.updateBoar(dt, dist);
          break;
        case 'boneWorm':
        case 'magmaLurker':
          this.updateLurker(dist);
          break;
        case 'boneKnight':
          this.updateBoar(dt, dist);
          break;
        case 'boneDragon':
        case 'lavaThrower':
          this.updatePersimmon(dist);
          break;
        case 'skeletonShaman':
        case 'fireShaman':
          this.updateNecro(dist, this.info.kind === 'fireShaman' ? 'fire' : 'bone');
          break;
        case 'graveAbom':
        case 'coreJuvenile':
        case 'forgePriest':
          this.updateCaster(dist, this.info.kind === 'forgePriest' ? 'forge' : 'abom');
          break;
        case 'magmaSlime':
          this.updateSlime(dist);
          break;
        case 'lavaTurtle':
          this.updateTurtle(dist);
          break;
        case 'fireElemental':
          this.updateElemental(dist);
          break;
        case 'coreGuard':
          this.updateBoar(dt, dist);
          break;
        default:
          this.updateGoblin(dt, dist);
          break;
      }
    }

    let movementSlow = this.skillSlowFactor;
    if (this.elemStacks.chill > 0) {
      movementSlow *= 1 - Math.min(0.36, this.elemStacks.chill * 0.09);
    }
    if (movementSlow < 1) {
      body.velocity.x *= movementSlow;
      body.velocity.y *= movementSlow;
    }

    // knockback
    this.knockX *= Math.pow(0.0015, dt);
    this.knockY *= Math.pow(0.0015, dt);
    body.velocity.x += this.knockX;
    body.velocity.y += this.knockY;

    // contact damage
    if (
      dist < 34 + this.shadowOffset() * 0.35 &&
      this.contactCd <= 0 &&
      this.aiState !== 'spawn' &&
      this.aiState !== 'stun' &&
      !(this.info.kind === 'lurker' && this.submerged)
    ) {
      this.contactCd = 0.8;
      player.takeDamage(this.info.contact, this.x, this.y, { contact: true });
      if (this.hasAffix('吸血')) {
        const heal = Math.min(12, Math.round(this.info.hp * 0.06));
        this.hp = Math.min(this.info.hp, this.hp + heal);
        this.host.floatText(this.x, this.y - 30, `+${heal}`, '#8fe15b');
      }
      this.host.audio.play('hit');
      this.host.addShake(0.006, 110);
    }

    this.syncVisuals();
  }

  private updateGoblin(_dt: number, dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.22;
        this.tryMelee(44, Math.PI * 0.9, this.info.contact * 1.35);
        this.host.audio.play('melee');
        this.slashFlash(44);
      }
      return;
    }
    if (dist < 46 && this.attackTimer <= 0) {
      this.aiState = 'wind';
      this.stateTimer = 0.28;
      this.attackTimer = this.info.interval;
      return;
    }
    if (dist > 42) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
      this.setTexture(`${this.info.kind}-${this.animFrame(7)}`);
    } else {
      body.setVelocity(0, 0);
      this.setTexture(`${this.info.kind}-0`);
    }
  }

  private updateArcher(_dt: number, dx: number, dy: number, dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.chargeAngle = Math.atan2(dy, dx);
        this.fireArrow();
        this.attackTimer = this.info.interval;
        this.stateTimer = 0.2;
      }
      return;
    }
    if (this.aiState === 'attack') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) this.aiState = 'chase';
      return;
    }
    if (this.attackTimer <= 0 && dist < 430) {
      this.aiState = 'wind';
      this.stateTimer = 0.4;
      this.telegraph(this.x, this.y, 28, 0xffa766);
      this.attackTimer = this.info.interval + 0.4;
      return;
    }
    const ideal = 210;
    if (dist > ideal + 50) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    } else if (dist < ideal - 40) {
      this.moveToward(this.x * 2 - this.host.player.x, this.y * 2 - this.host.player.y, this.info.speed * 0.8);
    } else {
      const strafe = this.facing + Math.PI / 2;
      body.setVelocity(Math.cos(strafe) * this.info.speed * 0.9, Math.sin(strafe) * this.info.speed * 0.9);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(8)}`);
  }

  private fireArrow(): void {
    const p = this.host.player;
    const lead = Phaser.Math.Clamp(Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) / 420, 0, 0.4);
    const body = p.body as Phaser.Physics.Arcade.Body;
    const tx = p.x + body.velocity.x * lead;
    const ty = p.y + body.velocity.y * lead;
    const angle = Math.atan2(ty - this.y, tx - this.x);
    this.host.spawnBullet({
      x: this.x + Math.cos(angle) * 16,
      y: this.y + Math.sin(angle) * 16,
      angle,
      speed: 205,
      damage: this.info.ranged,
      team: 'enemy',
      texture: 'bullet-arrow',
      tint: 0xa8e06a,
      scale: 1.15,
      life: 3,
      element: '减速',
      radius: 6,
    });
    this.host.audio.play('shoot_bow');
    this.setTexture(`${this.info.kind}-1`);
  }

  private updateBoar(_dt: number, dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const rage = this.info.kind === 'boarRage';
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'attack';
        this.stateTimer = 0.85;
        const angle = Math.atan2(this.host.player.y - this.y, this.host.player.x - this.x);
        this.chargeAngle = angle;
        body.setVelocity(Math.cos(angle) * this.info.speed * 4.3, Math.sin(angle) * this.info.speed * 4.3);
        this.host.audio.play('melee');
      }
      return;
    }
    if (this.aiState === 'attack') {
      if (
        body.blocked.left ||
        body.blocked.right ||
        body.blocked.up ||
        body.blocked.down ||
        body.touching.left ||
        body.touching.right ||
        body.touching.up ||
        body.touching.down
      ) {
        this.aiState = 'stun';
        this.stateTimer = 0.9;
        body.setVelocity(0, 0);
        this.host.addShake(0.01, 160);
        this.host.burst(this.x, this.y + 10, 0xa8825a, 8);
        this.attackTimer = this.info.interval;
        return;
      }
      if (this.stateTimer <= 0) {
        this.aiState = 'chase';
        this.stateTimer = rage && this.hp < this.info.hp * 0.5 ? 0.1 : 0.45;
        if (rage && this.hp < this.info.hp * 0.5) this.aiState = 'wind';
        body.setVelocity(0, 0);
      } else {
        body.setVelocity(Math.cos(this.chargeAngle) * this.info.speed * 4.3, Math.sin(this.chargeAngle) * this.info.speed * 4.3);
      }
      return;
    }
    if (dist < 290 && this.attackTimer <= 0) {
      this.aiState = 'wind';
      this.stateTimer = 0.42;
      const angle = Math.atan2(this.host.player.y - this.y, this.host.player.x - this.x);
      this.chargeAngle = angle;
      this.telegraph(this.x + Math.cos(angle) * 46, this.y + Math.sin(angle) * 46, 34, 0xff6b4a);
      return;
    }
    if (dist > 42) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed * 0.9);
    } else {
      body.setVelocity(0, 0);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(6)}`);
  }

  private updateBee(dt: number, dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    this.orbitAngle += dt * 2.2;
    if (this.aiState === 'attack') {
      if (this.stateTimer <= 0) {
        this.aiState = 'chase';
        this.stateTimer = 1.4;
        this.attackTimer = this.info.interval;
      }
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed * 2.15);
      this.setTexture(`${this.info.kind}-${this.animFrame(18)}`);
      return;
    }
    if (this.aiState === 'chase' && this.stateTimer <= 0) {
      this.aiState = 'attack';
      this.stateTimer = 0.34;
      this.host.audio.play('ui');
      return;
    }
    if (this.attackTimer <= 0 && dist < 300) {
      this.aiState = 'attack';
      this.stateTimer = 0.34;
      this.attackTimer = this.info.interval;
      return;
    }
    if (this.stateTimer <= 0) this.aiState = 'idle';
    if (this.aiState === 'chase') {
      this.setTexture(`${this.info.kind}-${this.animFrame(18)}`);
      return;
    }
    const orbitX = this.host.player.x + Math.cos(this.orbitAngle) * 96;
    const orbitY = this.host.player.y + Math.sin(this.orbitAngle) * 76 - 14;
    if (Phaser.Math.Distance.Between(this.x, this.y, orbitX, orbitY) > 8) {
      this.moveToward(orbitX, orbitY, this.info.speed);
    } else {
      body.setVelocity(0, 0);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(18)}`);
  }

  private updateElite(_dt: number, dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.25;
        const base = Math.atan2(this.host.player.y - this.y, this.host.player.x - this.x);
        for (let i = -1; i <= 1; i++) {
          this.host.spawnBullet({
            x: this.x + Math.cos(base + i * 0.2) * 26,
            y: this.y + Math.sin(base + i * 0.2) * 26,
            angle: base + i * 0.2,
            speed: 168,
            damage: this.info.ranged,
            team: 'enemy',
            texture: 'bullet-orb',
            tint: 0xc28bff,
            scale: 1.25,
            life: 3.4,
            element: '暗',
            radius: 7,
          });
        }
        this.host.audio.play('magic');
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.attackTimer <= 0 && dist < 380) {
      this.aiState = 'wind';
      this.stateTimer = 0.46;
      this.telegraph(this.host.player.x, this.host.player.y, 48, 0xc28bff);
      return;
    }
    if (!this.summonFlags[0] && this.hp < this.info.hp * 0.72) {
      this.summonFlags[0] = true;
      this.summonGoblins();
    }
    if (!this.summonFlags[1] && this.hp < this.info.hp * 0.38) {
      this.summonFlags[1] = true;
      this.summonGoblins();
    }
    if (dist > 250) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    } else if (dist < 150) {
      this.moveToward(this.x * 2 - this.host.player.x, this.y * 2 - this.host.player.y, this.info.speed);
    } else {
      const strafe = this.facing + Math.PI / 2;
      body.setVelocity(Math.cos(strafe) * this.info.speed * 0.6, Math.sin(strafe) * this.info.speed * 0.6);
    }
    this.setTexture(`maskElite-${this.animFrame(4)}`);
  }

  private summonGoblins(): void {
    const x = this.x;
    const y = this.y;
    this.host.audio.play('boss_roar');
    this.host.addShake(0.006, 240);
    this.host.burst(x, y, 0xc28bff, 16);
    this.scene.time.delayedCall(180, () => {
      if (this.dead) return;
      this.host.spawnMinion('goblin', x - 34, y + 12);
      this.host.spawnMinion('goblin', x + 34, y + 12);
    });
    this.host.floatText(this.x, this.y - 40, '傩影召来', '#c28bff');
  }

  private updatePersimmon(dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.2;
        this.lobFruit();
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.attackTimer <= 0 && dist < 430) {
      this.aiState = 'wind';
      this.stateTimer = 0.5;
      this.telegraph(this.host.player.x, this.host.player.y, 32, 0xff8a4a);
      return;
    }
    if (dist > 250) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    } else if (dist < 150) {
      this.moveToward(this.x * 2 - this.host.player.x, this.y * 2 - this.host.player.y, this.info.speed * 0.8);
    } else {
      const strafe = this.facing + Math.PI / 2;
      body.setVelocity(Math.cos(strafe) * this.info.speed * 0.7, Math.sin(strafe) * this.info.speed * 0.7);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(6)}`);
  }

  private lobFruit(): void {
    const p = this.host.player;
    const lead = Phaser.Math.Clamp(Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) / 500, 0, 0.35);
    const body = p.body as Phaser.Physics.Arcade.Body;
    const angle = Math.atan2(p.y + body.velocity.y * lead - this.y, p.x + body.velocity.x * lead - this.x);
    this.host.spawnBullet({
      x: this.x + Math.cos(angle) * 18,
      y: this.y + Math.sin(angle) * 18,
      angle,
      speed: this.info.projSpeed,
      damage: this.info.ranged,
      team: 'enemy',
      texture: 'bullet-fire',
      tint: 0xff9a52,
      scale: 1.35,
      life: 3.2,
      element: '火',
      radius: 7,
      explosion: 14,
    });
    this.host.audio.play('shoot_cannon', 1.2);
    this.setTexture(`${this.info.kind}-1`);
    this.host.floatText(this.x, this.y - 30, '爆裂果', '#f0a060');
  }

  private updateShaman(dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.25;
        this.castSpores();
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.attackTimer <= 0 && dist < 430) {
      this.aiState = 'wind';
      this.stateTimer = 0.62;
      this.telegraph(this.host.player.x, this.host.player.y, 46, 0x8a6bb0);
      return;
    }
    if (dist > 270) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    } else if (dist < 180) {
      this.moveToward(this.x * 2 - this.host.player.x, this.y * 2 - this.host.player.y, this.info.speed);
    } else {
      const strafe = this.facing + Math.PI / 2;
      body.setVelocity(Math.cos(strafe) * this.info.speed * 0.6, Math.sin(strafe) * this.info.speed * 0.6);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(4)}`);
  }

  private castSpores(): void {
    const p = this.host.player;
    for (let i = 0; i < 3; i++) {
      const x = Phaser.Math.Clamp(p.x + this.host.rng.range(-66, 66), 60, 900);
      const y = Phaser.Math.Clamp(p.y + this.host.rng.range(-56, 56), 80, 460);
      this.host.spawnSpore(x, y, 30, 4.2, 0x8a6bb0);
    }
    this.host.healEnemiesNear(this.x, this.y, 150, 3);
    this.host.audio.play('magic');
    this.host.burst(this.x, this.y, 0x8a6bb0, 10);
    this.host.floatText(this.x, this.y - 34, '孢子云', '#b38fd1');
  }

  private updateAlgae(dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    if (this.aiState === 'wind') {
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.3;
        this.volley++;
        const base = Math.atan2(this.host.player.y - this.y, this.host.player.x - this.x) + (this.volley % 2 === 0 ? 0.3 : -0.3);
        for (let i = -1; i <= 1; i++) {
          this.host.spawnBullet({
            x: this.x + Math.cos(base + i * 0.22) * 20,
            y: this.y + Math.sin(base + i * 0.22) * 20,
            angle: base + i * 0.22,
            speed: this.info.projSpeed,
            damage: this.info.ranged,
            team: 'enemy',
            texture: 'bullet-seed',
            tint: 0x79c2df,
            scale: 1.45,
            life: 3,
            element: '无',
            radius: 6,
          });
        }
        this.host.audio.play('shoot_bow', 1.35);
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.attackTimer <= 0 && dist < 460) {
      this.aiState = 'wind';
      this.stateTimer = 0.42;
      this.telegraph(this.host.player.x, this.host.player.y, 30, 0x79c2df);
      return;
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(3)}`);
  }

  private updateLurker(dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'attack') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.submerged = true;
        this.setAlpha(0.38);
        this.aiState = 'chase';
        this.stateTimer = 0.8;
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.submerged = false;
        this.setAlpha(1);
        this.host.audio.play('melee');
        this.host.addShake(0.006, 160);
        this.host.burst(this.x, this.y, 0x6f9450, 12);
        if (dist < 104) {
          this.host.player.takeDamage(this.info.contact * 1.2, this.x, this.y, { contact: true });
          this.host.player.applySlow(0.45, 1.0);
          this.host.floatText(this.host.player.x, this.host.player.y - 38, '藤缚', '#9fffc0');
        }
        this.aiState = 'attack';
        this.stateTimer = 0.6;
      }
      return;
    }
    this.submerged = true;
    this.setAlpha(0.38);
    if (this.attackTimer <= 0 && dist < 120) {
      this.aiState = 'wind';
      this.stateTimer = 0.32;
      this.telegraph(this.host.player.x, this.host.player.y, 52, 0x6f9450);
      this.host.audio.play('ui');
      return;
    }
    this.moveToward(this.host.player.x, this.host.player.y, this.info.speed * 1.55);
    this.setTexture(`${this.info.kind}-${this.animFrame(10)}`);
  }

  private updateSapling(dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.thornCd <= 0 && dist < 330) {
      this.thornRing();
    }
    if (dist > 40) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    } else {
      body.setVelocity(0, 0);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(3)}`);
  }

  private updateDart(dx: number, dy: number, dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'attack';
        this.stateTimer = 0.45;
        this.chargeAngle = Math.atan2(dy, dx);
        for (let i = 0; i < 3; i++) {
          this.scene.time.delayedCall(i * 150, () => {
            if (this.dead || !this.active) return;
            this.fireDart();
          });
        }
        this.attackTimer = this.info.interval + 0.2;
        this.host.audio.play('shoot_bow', 1.1);
      }
      return;
    }
    if (this.aiState === 'attack') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) this.aiState = 'chase';
      return;
    }
    if (this.attackTimer <= 0 && dist < 440) {
      this.aiState = 'wind';
      this.stateTimer = 0.35;
      this.telegraph(this.host.player.x, this.host.player.y, 24, 0x9fffc0);
      return;
    }
    if (dist > 270) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    } else if (dist < 170) {
      this.moveToward(this.x * 2 - this.host.player.x, this.y * 2 - this.host.player.y, this.info.speed);
    } else {
      const strafe = this.facing + Math.PI / 2;
      body.setVelocity(Math.cos(strafe) * this.info.speed * 0.8, Math.sin(strafe) * this.info.speed * 0.8);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(8)}`);
  }

  private fireDart(): void {
    const p = this.host.player;
    const body = p.body as Phaser.Physics.Arcade.Body;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);
    const lead = Phaser.Math.Clamp(dist / 520, 0, 0.42);
    const angle = Math.atan2(p.y + body.velocity.y * lead - this.y, p.x + body.velocity.x * lead - this.x);
    this.host.spawnBullet({
      x: this.x + Math.cos(angle) * 16,
      y: this.y + Math.sin(angle) * 16,
      angle,
      speed: this.info.projSpeed,
      damage: this.info.ranged,
      team: 'enemy',
      texture: 'bullet-arrow',
      tint: 0x8fe15b,
      scale: 0.95,
      life: 2.6,
      element: '毒',
      radius: 5,
    });
    this.setTexture(`${this.info.kind}-1`);
  }

  private thornRing(): void {
    this.thornCd = 3.2;
    this.host.audio.play('magic');
    this.host.burst(this.x, this.y, 0x9b6b48, 12);
    this.host.floatText(this.x, this.y - 42, '荆棘环', '#d0a878');
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + this.host.rng.range(-0.08, 0.08);
      this.host.spawnBullet({
        x: this.x + Math.cos(angle) * 20,
        y: this.y + Math.sin(angle) * 20,
        angle,
        speed: 128,
        damage: 1.4,
        team: 'enemy',
        texture: 'bullet-seed',
        tint: 0x9b6b48,
        scale: 1.1,
        life: 2.2,
        element: '物理',
        radius: 5,
      });
    }
  }

  private moveToward(tx: number, ty: number, speed: number): void {
    const angle = Math.atan2(ty - this.y, tx - this.x);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.setFlipX(Math.cos(angle) < 0);
  }

  private animFrame(fps: number): number {
    return Math.floor(this.animTimer * fps) % 2;
  }

  private syncVisuals(): void {
    if (!this.scene || !this.shadow.scene || !this.outline.scene || !this.warn.scene) return;
    this.shadow.setPosition(this.x, this.y + this.shadowOffset());
    this.setFlipX(this.facing < Math.PI / 2 && this.facing > -Math.PI / 2 ? false : true);
    if (this.spawnTweenDone) {
      const now = this.scene.time.now;
      const breath = Math.sin(now / 480 + this.breathSeed) * (this.isElite ? 0.008 : 0.016);
      const hurt = this.hurtTimer > 0 ? this.hurtTimer / 0.14 : 0;
      const wind = this.aiState === 'wind' ? 1 : 0;
      this.setScale(
        this.baseScale * (1 + hurt * 0.14 + wind * 0.04 - breath * 0.4),
        this.baseScale * (1 - hurt * 0.16 + breath - wind * 0.06),
      );
      const drift = this.info.kind === 'ghost' || this.info.kind === 'fireElemental' ? 3 : 1.1;
      this.setAngle(
        Math.sin(now / 620 + this.breathSeed) * drift +
          hurt * (this.facing > -Math.PI / 2 && this.facing < Math.PI / 2 ? 4 : -4),
      );
    }
    this.outline.setPosition(this.x, this.y);
    this.outline.setTexture(this.texture.key);
    this.outline.setFlipX(this.flipX);
    this.outline.setRotation(this.rotation);
    this.outline.setScale(this.scaleX * 1.13, this.scaleY * 1.13);
    this.outline.setAlpha(this.alpha * (this.submerged ? 0.2 : 0.72));
    this.outline.setVisible(this.visible);
    const winding = this.aiState === 'wind' && !this.dead;
    if (winding) {
      const pulse = 0.72 + Math.sin(this.scene.time.now / 60) * 0.28;
      this.warn.setPosition(this.x, this.y - (this.isElite ? 52 : 40));
      this.warn.setAlpha(pulse);
      this.warn.setScale(0.8 + pulse * 0.25);
    } else {
      this.warn.setAlpha(0);
    }
    if (this.info.kind === 'boarRage' && this.hp < this.info.hp * 0.5) {
      if (Math.floor(this.scene.time.now / 90) % 2 === 0) this.setTint(0xffb07a);
      else this.clearTint();
    }
    if (this.hpVisible || this.isElite) this.drawHpBar();
  }

  private drawHpBar(): void {
    const w = this.isElite ? 52 : 26;
    const h = this.isElite ? 6 : 4;
    const x = this.x - w / 2;
    const y = this.y - (this.isElite ? 42 : 25);
    const total = this.info.hp + this.info.shield;
    const now = Math.max(0, this.hp + this.shield);
    this.hpBar.clear();
    this.hpBar.fillStyle(0x05090c, 0.78);
    this.hpBar.fillRect(x - 1, y - 1, w + 2, h + 2);
    this.hpBar.fillStyle(0x611f1f, 1);
    this.hpBar.fillRect(x, y, w, h);
    const ratio = Phaser.Math.Clamp(now / total, 0, 1);
    this.hpBar.fillStyle(this.shield > 0 ? 0x6cc9e8 : this.isElite ? 0xc28bff : 0xd94b4b, 1);
    this.hpBar.fillRect(x, y, w * ratio, h);
    if (this.isElite) {
      this.hpBar.fillStyle(0xffffff, 0.55);
      this.hpBar.fillRect(x, y, w * ratio, 1);
    }
    let pipX = x;
    for (const key of Object.keys(this.elemStacks) as ElementKey[]) {
      const stacks = this.elemStacks[key];
      if (stacks <= 0) continue;
      this.hpBar.fillStyle(ELEMENT_COLOR[key], 0.92);
      this.hpBar.fillRect(pipX, y + h + 2, 2 + Math.min(3, stacks), 2);
      pipX += 7;
    }
    if (this.conductTimer > 0) {
      this.hpBar.fillStyle(0xffe36b, 0.85);
      this.hpBar.fillRect(x, y - 3, w, 1);
    }
    if (this.freezeTimer > 0) {
      this.hpBar.fillStyle(0xb8ecff, 0.9);
      this.hpBar.fillRect(x, y - 3, w, 2);
    }
  }

  private tryMelee(range: number, arc: number, damage: number): void {
    const p = this.host.player;
    if (p.dead) return;
    const d = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);
    if (d > range + 14) return;
    const toP = Math.atan2(p.y - this.y, p.x - this.x);
    if (Math.abs(Phaser.Math.Angle.Wrap(toP - this.facing)) <= arc / 2) {
      p.takeDamage(damage, this.x, this.y, { contact: true });
    }
  }

  private slashFlash(range: number): void {
    const slash = this.scene.add
      .image(this.x + Math.cos(this.facing) * range * 0.5, this.y + Math.sin(this.facing) * range * 0.5, 'slash')
      .setDepth(40)
      .setRotation(this.facing + Math.PI / 2)
      .setScale(0.65)
      .setAlpha(0.85)
      .setTint(0xffd0a0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: slash, alpha: 0, scale: 0.9, duration: 150, onComplete: () => slash.destroy() });
  }

  private telegraph(x: number, y: number, radius: number, color: number): void {
    const img = this.scene.add
      .image(x, y, 'telegraph-ring')
      .setDepth(5)
      .setTint(color)
      .setScale((radius * 2) / 96)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: img, alpha: 0, scale: (radius * 2.35) / 96, duration: 360, onComplete: () => img.destroy() });
  }


  // ---------------- 第二/三层 behaviors ----------------

  private castFan(style: string, count: number, spread: number, speed: number, tint: number, element: string): void {
    const base = Math.atan2(this.host.player.y - this.y, this.host.player.x - this.x);
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) / 2) * spread;
      this.host.spawnBullet({
        x: this.x + Math.cos(base + off) * 24,
        y: this.y + Math.sin(base + off) * 24,
        angle: base + off,
        speed,
        damage: this.info.ranged,
        team: 'enemy',
        texture: style === 'bone' ? 'bullet-seed' : 'bullet-fire',
        tint,
        scale: 1.2,
        life: 3.2,
        element,
        radius: 6,
      });
    }
    this.host.audio.play(style === 'bone' ? 'shoot_bow' : 'magic', style === 'bone' ? 1.1 : 0.95);
    this.setTexture(`${this.info.kind}-1`);
  }

  private updateCaster(dist: number, style: 'bone' | 'ash' | 'abom' | 'forge'): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const elite = style === 'abom' || style === 'forge';
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.25;
        const bone = style === 'bone' || style === 'abom';
        this.castFan(style, elite ? 5 : 3, 0.19, elite ? 190 : 168, bone ? 0xcfe8ff : 0xff9a52, bone ? '无' : '火');
        if (elite) {
          const ringCount = 8;
          const offset = this.host.rng.range(0, Math.PI * 2);
          for (let i = 0; i < ringCount; i++) {
            const a = offset + (i / ringCount) * Math.PI * 2;
            this.host.spawnBullet({
              x: this.x + Math.cos(a) * 22,
              y: this.y + Math.sin(a) * 22,
              angle: a,
              speed: 132,
              damage: this.info.ranged * 0.8,
              team: 'enemy',
              texture: bone ? 'bullet-bone' : 'bullet-fire',
              tint: bone ? 0xd8c6ff : 0xff7b3d,
              scale: 0.95,
              life: 3.6,
              element: bone ? '无' : '火',
              radius: 7,
            });
          }
        }
        if (style === 'ash') {
          this.host.spawnSpore(
            Phaser.Math.Clamp(this.host.player.x, 80, 880),
            Phaser.Math.Clamp(this.host.player.y, 100, 450),
            34,
            3.2,
            0xff8a4a,
          );
        }
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.attackTimer <= 0 && dist < 430) {
      this.aiState = 'wind';
      this.stateTimer = style === 'abom' || style === 'forge' ? 0.58 : 0.46;
      this.telegraph(this.host.player.x, this.host.player.y, elite ? 48 : 32, style === 'bone' || style === 'abom' ? 0xcfe8ff : 0xff8a4a);
      return;
    }
    if (style === 'abom' && !this.summonFlags[0] && this.hp < this.info.hp * 0.5) {
      this.summonFlags[0] = true;
      this.raiseMinions(['skeleton', 'skeleton'], '骨仆听令', 0xd8c6ff);
    }
    if (style === 'forge' && !this.summonFlags[0] && this.hp < this.info.hp * 0.55) {
      this.summonFlags[0] = true;
      this.raiseMinions(['obsidianGolem'], '熔岩铸仆', 0xff7b3d);
    }
    if (style === 'bone' && !this.summonFlags[0] && this.hp < this.info.hp * 0.6) {
      this.summonFlags[0] = true;
      this.raiseMinions(['boneWorm'], '骸骨破土', 0xcfe8ff);
    }
    if (style === 'ash' && !this.summonFlags[0] && this.hp < this.info.hp * 0.6) {
      this.summonFlags[0] = true;
      this.raiseMinions(['fireElemental'], '灰烬聚合', 0xff9a52);
    }
    if (dist > 260) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    } else if (dist < 165) {
      this.moveToward(this.x * 2 - this.host.player.x, this.y * 2 - this.host.player.y, this.info.speed);
    } else {
      const strafe = this.facing + Math.PI / 2;
      body.setVelocity(Math.cos(strafe) * this.info.speed * 0.6, Math.sin(strafe) * this.info.speed * 0.6);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(4)}`);
  }

  private updateNecro(dist: number, flavor: 'bone' | 'fire'): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.25;
        this.host.healEnemiesNear(this.x, this.y, 170, 4);
        const kind = flavor === 'fire' ? 'fireElemental' : 'skeleton';
        this.raiseMinions([kind], flavor === 'fire' ? '火灵听令' : '亡骨听令', flavor === 'fire' ? 0xff9a52 : 0x9fff9a);
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.attackTimer <= 0 && dist < 440) {
      this.aiState = 'wind';
      this.stateTimer = 0.62;
      this.telegraph(this.host.player.x, this.host.player.y, 44, flavor === 'fire' ? 0xff7b3d : 0x8fe15b);
      return;
    }
    if (!this.summonFlags[0] && this.hp < this.info.hp * 0.5) {
      this.summonFlags[0] = true;
      this.raiseMinions([flavor === 'fire' ? 'fireGoblin' : 'boneArcher'], flavor === 'fire' ? '火焰从者' : '骨弓手', flavor === 'fire' ? 0xff9a52 : 0x9fff9a);
    }
    if (dist > 270) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    } else if (dist < 185) {
      this.moveToward(this.x * 2 - this.host.player.x, this.y * 2 - this.host.player.y, this.info.speed);
    } else {
      const strafe = this.facing + Math.PI / 2;
      body.setVelocity(Math.cos(strafe) * this.info.speed * 0.55, Math.sin(strafe) * this.info.speed * 0.55);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(4)}`);
  }

  private raiseMinions(kinds: string[], text: string, tint: number): void {
    this.host.audio.play('boss_roar');
    this.host.addShake(0.005, 220);
    this.host.burst(this.x, this.y, tint, 14);
    this.host.floatText(this.x, this.y - 42, text, '#ffd9a0');
    kinds.forEach((kind, i) => {
      this.scene.time.delayedCall(160 + i * 130, () => {
        if (this.dead || !this.active) return;
        this.host.spawnMinion(kind, this.x + (i === 0 ? -34 : 34), this.y + 14);
      });
    });
  }

  private updateBrute(dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.3;
        this.host.addShake(0.012, 220);
        this.host.burst(this.x, this.y + 18, this.info.element === '火' ? 0xff7b3d : 0xb8ab8a, 18);
        this.telegraph(this.x, this.y, 96, this.info.element === '火' ? 0xff5a2a : 0xd8cfb2);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + this.host.rng.range(-0.06, 0.06);
          this.host.spawnBullet({
            x: this.x + Math.cos(a) * 26,
            y: this.y + Math.sin(a) * 26,
            angle: a,
            speed: 120,
            damage: this.info.ranged * 0.9,
            team: 'enemy',
            texture: this.info.element === '火' ? 'bullet-fire' : 'bullet-seed',
            tint: this.info.element === '火' ? 0xff7b3d : 0xcfc5a6,
            scale: 1.1,
            life: 2.4,
            element: this.info.element === '火' ? '火' : '无',
            radius: 6,
          });
        }
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (dist < 112 && this.attackTimer <= 0) {
      this.aiState = 'wind';
      this.stateTimer = 0.5;
      this.telegraph(this.x, this.y, 84, 0xff8a4a);
      return;
    }
    if (dist > 54) {
      this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    } else {
      body.setVelocity(0, 0);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(3)}`);
  }

  private updateGhost(_dt: number, dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    this.setAlpha(0.62 + Math.sin(this.animTimer * 4) * 0.12);
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.4;
        this.castFan('bone', 2, 0.24, 150, 0xa8e8ff, '无');
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.attackTimer <= 0) {
      if (dist > 260) {
        this.host.burst(this.x, this.y, 0xa8e8ff, 12);
        const a = this.host.rng.range(0, Math.PI * 2);
        const d = this.host.rng.range(120, 190);
        this.setPosition(
          Phaser.Math.Clamp(this.host.player.x + Math.cos(a) * d, 80, 880),
          Phaser.Math.Clamp(this.host.player.y + Math.sin(a) * d, 100, 450),
        );
        this.host.burst(this.x, this.y, 0xa8e8ff, 12);
        this.aiState = 'wind';
        this.stateTimer = 0.35;
        return;
      }
      this.aiState = 'wind';
      this.stateTimer = 0.42;
      this.telegraph(this.host.player.x, this.host.player.y, 30, 0xa8e8ff);
      return;
    }
    const angle = this.facing + Math.PI / 2;
    body.setVelocity(
      Math.cos(this.facing) * this.info.speed * 0.6 + Math.cos(angle) * 26,
      Math.sin(this.facing) * this.info.speed * 0.6 + Math.sin(angle) * 26,
    );
    this.setTexture(`${this.info.kind}-${this.animFrame(5)}`);
  }

  private updateSlime(dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.25;
        const a = Math.atan2(this.host.player.y - this.y, this.host.player.x - this.x);
        body.setVelocity(Math.cos(a) * this.info.speed * 2.4, Math.sin(a) * this.info.speed * 2.4);
        this.host.burst(this.x, this.y + 10, 0xff7b3d, 8);
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.attackTimer <= 0 && dist < 300) {
      this.aiState = 'wind';
      this.stateTimer = 0.34;
      this.telegraph(this.host.player.x, this.host.player.y, 32, 0xff5a2a);
      return;
    }
    if (dist > 44) this.moveToward(this.host.player.x, this.host.player.y, this.info.speed * 0.8);
    else body.setVelocity(0, 0);
    this.setTexture(`${this.info.kind}-${this.animFrame(4)}`);
  }

  private updateTurtle(dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (!this.summonFlags[0]) {
      this.summonFlags[0] = true;
      this.host.floatText(this.x, this.y - 34, '熔岩甲壳', '#ffb066');
    }
    if (this.attackTimer <= 0 && dist < 250) {
      this.attackTimer = this.info.interval;
      this.host.spawnSpore(this.x, this.y + 12, 30, 3.4, 0xff7b3d);
      this.host.burst(this.x, this.y + 10, 0xff7b3d, 8);
    }
    if (dist > 46) this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    else body.setVelocity(0, 0);
    this.setTexture(`${this.info.kind}-${this.animFrame(2)}`);
  }

  private updateElemental(dist: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    this.setAlpha(0.8 + Math.sin(this.animTimer * 6) * 0.16);
    if (this.aiState === 'wind') {
      body.setVelocity(0, 0);
      if (this.stateTimer <= 0) {
        this.aiState = 'idle';
        this.stateTimer = 0.2;
        this.castFan('ash', 3, 0.2, 158, 0xffb066, '火');
        this.attackTimer = this.info.interval;
      }
      return;
    }
    if (this.attackTimer <= 0 && dist < 420) {
      this.aiState = 'wind';
      this.stateTimer = 0.4;
      this.telegraph(this.host.player.x, this.host.player.y, 34, 0xff8a4a);
      return;
    }
    if (dist > 230) this.moveToward(this.host.player.x, this.host.player.y, this.info.speed);
    else if (dist < 150) this.moveToward(this.x * 2 - this.host.player.x, this.y * 2 - this.host.player.y, this.info.speed);
    else {
      const strafe = this.facing + Math.PI / 2;
      body.setVelocity(Math.cos(strafe) * this.info.speed * 0.7, Math.sin(strafe) * this.info.speed * 0.7);
    }
    this.setTexture(`${this.info.kind}-${this.animFrame(7)}`);
  }

  takeDamage(amount: number, crit: boolean, fromX: number, fromY: number): number {
    if (this.dead) return 0;
    let dmg = amount;
    if (this.conductTimer > 0) dmg *= 1.22;
    if (this.info.kind === 'lavaTurtle') dmg *= 0.62;
    const fromAngle = Math.atan2(this.y - fromY, this.x - fromX);
    if (this.isElite && this.shield > 0) {
      const diff = Math.abs(Phaser.Math.Angle.Wrap(fromAngle - this.facing));
      if (diff < 1.15) {
        dmg *= 0.35;
        if (this.blockCd <= 0) {
          this.blockCd = 0.5;
          this.host.floatText(this.x, this.y - 36, '格挡', '#c28bff');
          this.host.audio.play('hit');
        }
      }
    }
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, dmg);
      this.shield -= absorbed;
      dmg -= absorbed;
      if (this.shield <= 0) {
        this.shield = 0;
        this.host.burst(this.x, this.y, 0x6cc9e8, 10);
      }
    }
    this.hp -= dmg;
    this.hpVisible = true;
    this.hurtTimer = 0.14;
    this.knockX += Math.cos(fromAngle) * 22;
    this.knockY += Math.sin(fromAngle) * 22;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(34, () => {
      if (this.active && !this.dead) this.clearTint();
    });
    this.host.floatText(
      this.x + this.host.rng.range(-5, 5),
      this.y - 26,
      `${Math.max(1, Math.round(dmg + (amount - dmg)))}`,
      crit ? '#ffd36b' : '#f2f2e4',
      crit,
    );
    if (crit) this.host.addShake(0.004, 80);
    if (this.hp <= 0) this.die(fromAngle);
    return amount;
  }

  private fodderKind(): string {
    if (this.info.id.startsWith('M04')) return 'skeleton';
    if (this.info.id.startsWith('M07')) return 'fireGoblin';
    return 'goblin';
  }

  private die(fromAngle: number): void {
    if (this.dead) return;
    this.dead = true;
    this.aiState = 'dead';
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = false;
    this.hpBar.destroy();
    this.shadow.destroy();
    this.outline.destroy();
    this.warn.destroy();
    this.host.audio.play('enemy_die', (this.isElite ? 0.8 : 0.9) + Math.random() * 0.3);
    this.host.burst(this.x, this.y, this.isElite ? 0xc28bff : 0x8fe15b, this.isElite ? 24 : 8);
    if (this.info.kind === 'fireAnt' || this.info.kind === 'magmaSlime') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.host.spawnBullet({
          x: this.x + Math.cos(a) * 14,
          y: this.y + Math.sin(a) * 14,
          angle: a,
          speed: 118,
          damage: this.info.contact * 0.35,
          team: 'enemy',
          texture: 'bullet-fire',
          tint: 0xff7b3d,
          scale: 0.85,
          life: 1.6,
          element: '火',
          radius: 5,
        });
      }
      this.host.spawnSpore(this.x, this.y, 26, 2, 0xff7b3d);
    }
    if (this.info.kind === 'ashHound' || this.info.kind === 'volcanoBat') {
      this.host.spawnSpore(this.x, this.y, 24, 1.8, 0xff8a4a);
    }
    if (this.hasAffix('分裂')) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        this.host.spawnMinion(this.fodderKind(), this.x + Math.cos(a) * 30, this.y + Math.sin(a) * 30);
      }
    }
    if (this.hasAffix('亡语爆炸')) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        this.host.spawnBullet({
          x: this.x,
          y: this.y,
          angle: a,
          speed: 150,
          damage: this.info.contact * 0.8,
          team: 'enemy',
          texture: 'bullet-fire',
          tint: 0xff7b5a,
          scale: 0.9,
          life: 1.2,
          element: this.info.element,
          radius: 5,
        });
      }
      this.host.spawnSpore(this.x, this.y, 40, 1.4, 0xff7b5a);
    }
    this.host.addShake(this.isElite ? 0.012 : 0.003, this.isElite ? 260 : 90);
    this.host.onEnemyKilled(this);
    this.setTintFill(0xffffff);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: this.baseScale * (this.isElite ? 1.45 : 0.65),
      angle: fromAngle > 0 ? 50 : -50,
      duration: this.isElite ? 420 : 260,
      ease: 'Quad.easeIn',
      onComplete: () => this.destroy(),
    });
  }

  destroy(fromScene?: boolean): void {
    if (this.hpBar && this.hpBar.scene) this.hpBar.destroy();
    if (this.shadow && this.shadow.scene) this.shadow.destroy();
    if (this.outline && this.outline.scene) this.outline.destroy();
    if (this.warn && this.warn.scene) this.warn.destroy();
    super.destroy(fromScene);
  }

  dispose(): void {
    this.dead = true;
    if (this.scene) this.scene.tweens.killTweensOf(this);
    if (this.scene) this.destroy();
  }
}