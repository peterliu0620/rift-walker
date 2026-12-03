import Phaser from 'phaser';
import type { BulletConfig } from './Bullet';

export type AllyKind = 'mercenary' | 'turret' | 'totem';

export interface AllyHost {
  nearestEnemy(x: number, y: number, maxDist: number): { x: number; y: number } | null;
  spawnBullet(config: BulletConfig): void;
  damageArea(x: number, y: number, radius: number, damage: number, tint?: number): void;
  floatText(x: number, y: number, text: string, color: string, big?: boolean): void;
  onAllyRemoved(ally: Ally): void;
}

const TEXTURE: Record<AllyKind, string> = {
  mercenary: 'player-0',
  turret: 'totem',
  totem: 'totem',
};

const TINT: Record<AllyKind, number> = {
  mercenary: 0x8fd7ff,
  turret: 0xffc96b,
  totem: 0x8fe15b,
};

export class Ally extends Phaser.Physics.Arcade.Sprite {
  readonly kind: AllyKind;
  readonly host: AllyHost;
  maxHp: number;
  hp: number;
  damage: number;
  private range: number;
  private interval: number;
  private cooldown = 0;
  private duration: number;
  private invuln = 0;
  private dead = false;
  private readonly explodeOnDeath: boolean;
  private readonly follow: boolean;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    kind: AllyKind,
    host: AllyHost,
    stats: { hp: number; damage: number; range: number; interval: number; duration: number; explode: boolean },
  ) {
    super(scene, x, y, TEXTURE[kind]);
    this.kind = kind;
    this.host = host;
    this.maxHp = stats.hp;
    this.hp = stats.hp;
    this.damage = stats.damage;
    this.range = stats.range;
    this.interval = stats.interval;
    this.duration = stats.duration;
    this.explodeOnDeath = stats.explode;
    this.follow = kind === 'mercenary';
    this.setTint(TINT[kind]);
    this.setDepth(28);
    this.setScale(kind === 'mercenary' ? 0.84 : 0.72);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(kind === 'mercenary' ? 11 : 14, 0, 0);
    body.setCollideWorldBounds(true);
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 180 });
    host.floatText(x, y - 34, kind === 'mercenary' ? '佣兵加入' : kind === 'turret' ? '炮台部署' : '图腾展开', '#9fe8c8');
  }

  get alive(): boolean {
    return !this.dead && this.active;
  }

  update(dt: number, player: { x: number; y: number }): void {
    if (!this.alive) return;
    this.invuln = Math.max(0, this.invuln - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (!this.follow) {
      this.duration -= dt;
      if (this.duration <= 0) {
        this.die();
        return;
      }
    }
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.follow) {
      const d = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
      if (d > 110) {
        const angle = Math.atan2(player.y - this.y, player.x - this.x);
        body.setVelocity(Math.cos(angle) * 96, Math.sin(angle) * 96);
      } else {
        body.setVelocity(0, 0);
      }
    }
    const target = this.host.nearestEnemy(this.x, this.y, this.range);
    if (target && this.cooldown <= 0) {
      const angle = Math.atan2(target.y - this.y, target.x - this.x);
      this.host.spawnBullet({
        x: this.x + Math.cos(angle) * 14,
        y: this.y - 4 + Math.sin(angle) * 14,
        angle,
        speed: 380,
        damage: this.damage,
        team: 'player',
        texture: 'bullet-pellet',
        tint: TINT[this.kind],
        scale: 0.9,
        life: 0.9,
        radius: 4,
      });
      this.cooldown = this.interval;
      this.setScale(this.kind === 'mercenary' ? 0.88 : 0.76);
      this.scene.tweens.add({ targets: this, scale: this.kind === 'mercenary' ? 0.84 : 0.72, duration: 90 });
    }
  }

  takeDamage(amount: number): void {
    if (!this.alive || this.invuln > 0 || amount <= 0) return;
    this.invuln = 0.25;
    this.hp -= amount;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => {
      if (this.active) this.setTint(TINT[this.kind]);
    });
    if (this.hp <= 0) this.die(true);
  }

  die(byDamage = false): void {
    if (this.dead) return;
    this.dead = true;
    if (this.explodeOnDeath) {
      this.host.damageArea(this.x, this.y, 100, 30 * (byDamage ? 1 : 0.6), TINT[this.kind]);
      this.scene.cameras.main?.shake(90, 0.004);
    }
    this.host.onAllyRemoved(this);
    this.destroy();
  }

  dispose(): void {
    this.dead = true;
    this.destroy();
  }
}