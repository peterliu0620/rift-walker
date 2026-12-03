import Phaser from 'phaser';

export type BulletTrailSink = (
  x: number,
  y: number,
  texture: string,
  tint: number,
  scale: number,
  rotation: number,
) => void;

export interface BulletConfig {
  x: number;
  y: number;
  angle: number;
  speed: number;
  damage: number;
  team: 'player' | 'enemy';
  texture: string;
  tint?: number;
  scale?: number;
  life?: number;
  pierce?: number;
  explosion?: number;
  homing?: boolean;
  bounce?: number;
  element?: string;
  knockback?: number;
  charged?: number;
  crit?: boolean;
  critMult?: number;
  radius?: number;
  splitChild?: boolean;
  split?: boolean;
  spin?: number;
  boomerang?: boolean;
  trail?: boolean;
  trailSink?: BulletTrailSink;
  freezeSeconds?: number;
  skillEnergy?: number;
  skillKnock?: number;
  skill?: boolean;
  skillHeavy?: boolean;
  skillShatter?: boolean;
  skillDetonate?: boolean;
  skillSlow?: boolean;
}

export class Bullet extends Phaser.Physics.Arcade.Image {
  damage = 0;
  team: 'player' | 'enemy' = 'player';
  pierce = 0;
  explosion = 0;
  bounce = 0;
  life = 2;
  homing = false;
  aliveTime = 0;
  element = '物理';
  knockback = 0;
  charged = 0;
  crit = false;
  critMult = 1.5;
  splitChild = false;
  split = false;
  spin = 0;
  boomerang = false;
  trail = false;
  private trailSink: BulletTrailSink | null = null;
  freezeSeconds = 0;
  skillEnergy = 0;
  skillKnock = 0;
  skill = false;
  skillHeavy = false;
  skillShatter = false;
  skillDetonate = false;
  skillSlow = false;
  private returning = false;
  private trailTimer = 0;
  private home: { x: number; y: number } | null = null;
  readonly hitTargets = new Set<Phaser.GameObjects.GameObject>();
  private speed = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0, 'bullet-pellet');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(24);
    this.setBlendMode(Phaser.BlendModes.ADD);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(6, 0, 0);
    body.onWorldBounds = false;
    this.deactivate();
  }

  fire(config: BulletConfig): void {
    this.setActive(true).setVisible(true);
    this.setPosition(config.x, config.y);
    this.setTexture(config.texture);
    this.setTint(config.tint ?? 0xffffff);
    this.setScale(config.scale ?? 1);
    this.setAngle(Phaser.Math.RadToDeg(config.angle));
    if (config.texture === 'bullet-arrow') this.setAngle(Phaser.Math.RadToDeg(config.angle));
    else this.setRotation(0);
    this.damage = config.damage;
    this.team = config.team;
    this.pierce = config.pierce ?? 0;
    this.explosion = config.explosion ?? 0;
    this.bounce = config.bounce ?? 0;
    this.baseScale = config.scale ?? 1;
    this.speed = config.speed;
    this.life = config.life ?? 2.2;
    this.homing = config.homing ?? false;
    this.aliveTime = 0;
    this.element = config.element ?? '物理';
    this.knockback = config.knockback ?? 0;
    this.charged = config.charged ?? 0;
    this.crit = config.crit ?? false;
    this.critMult = config.critMult ?? 1.5;
    this.splitChild = config.splitChild ?? false;
    this.split = config.split ?? false;
    this.spin = config.spin ?? 0;
    this.boomerang = config.boomerang ?? false;
    this.trail = config.trail ?? false;
    this.trailSink = config.trailSink ?? null;
    this.freezeSeconds = config.freezeSeconds ?? 0;
    this.skillEnergy = config.skillEnergy ?? 0;
    this.skillKnock = config.skillKnock ?? 0;
    this.skill = config.skill ?? false;
    this.skillHeavy = config.skillHeavy ?? false;
    this.skillShatter = config.skillShatter ?? false;
    this.skillDetonate = config.skillDetonate ?? false;
    this.skillSlow = config.skillSlow ?? false;
    this.returning = false;
    this.trailTimer = 0;
    this.home = null;
    this.hitTargets.clear();
    this.setAlpha(1).setScale(config.scale ?? 1);
    this.setBlendMode(config.team === 'player' ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    const radius = config.radius ?? 5;
    body.setCircle(
      radius,
      this.width / 2 - radius / this.scaleX,
      this.height / 2 - radius / this.scaleY,
    );
    body.setVelocity(Math.cos(config.angle) * this.speed, Math.sin(config.angle) * this.speed);
    if (config.texture === 'bullet-arrow') {
      this.setRotation(config.angle);
      this.setAngle(0);
    } else {
      this.setAngle(0);
      this.setRotation(0);
    }
  }

  private baseScale = 1;

  update(dt: number, target: { x: number; y: number } | null, home?: { x: number; y: number }): void {
    if (!this.active) return;
    this.aliveTime += dt;
    if (this.aliveTime > this.life) {
      this.deactivate();
      return;
    }
    if (this.spin !== 0) this.rotation += this.spin * dt;
    if (this.trail) this.spawnTrail(dt);
    if (this.boomerang && home) this.steerBoomerang(dt, home);
    if (this.homing && target) {
      const body = this.body as Phaser.Physics.Arcade.Body;
      const current = Math.atan2(body.velocity.y, body.velocity.x);
      const desired = Math.atan2(target.y - this.y, target.x - this.x);
      let diff = Phaser.Math.Angle.Wrap(desired - current);
      diff = Phaser.Math.Clamp(diff, -3.4 * dt, 3.4 * dt);
      const angle = current + diff;
      body.setVelocity(Math.cos(angle) * this.speed, Math.sin(angle) * this.speed);
      if (this.texture.key === 'bullet-fire' || this.texture.key === 'bullet-seed') {
        this.setRotation(angle);
      }
    }
    if (!this.returning && (this.x < 16 || this.x > 944 || this.y < 16 || this.y > 524)) {
      this.deactivate();
      return;
    }
    if (this.team === 'player' && this.spin === 0) {
      this.setScale((this.baseScale ?? 1) * (1 + Math.sin(this.aliveTime * 22) * 0.045));
    }
  }

  private steerBoomerang(dt: number, home: { x: number; y: number }): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    this.home = home;
    if (!this.returning && this.aliveTime >= this.life * 0.38) {
      this.returning = true;
      // 回程可再次命中，重置命中表
      this.hitTargets.clear();
    }
    if (!this.returning) return;
    const current = Math.atan2(body.velocity.y, body.velocity.x);
    const desired = Math.atan2(home.y - this.y, home.x - this.x);
    let diff = Phaser.Math.Angle.Wrap(desired - current);
    diff = Phaser.Math.Clamp(diff, -7.5 * dt, 7.5 * dt);
    const angle = current + diff;
    const speed = Math.min(this.speed * 1.45, body.velocity.length() + 1200 * dt);
    body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    if (Phaser.Math.Distance.Between(this.x, this.y, home.x, home.y) < 24 && this.aliveTime > 0.3) {
      this.deactivate();
    }
  }

  private spawnTrail(dt: number): void {
    this.trailTimer -= dt;
    if (this.trailTimer > 0) return;
    this.trailTimer = 0.028;
    if (this.trailSink) {
      this.trailSink(this.x, this.y, this.texture.key, this.tintTopLeft, this.scaleX, this.rotation);
      return;
    }
    const ghost = this.scene.add
      .image(this.x, this.y, this.texture.key)
      .setTint(this.tintTopLeft)
      .setAlpha(0.32)
      .setScale(this.scaleX * 0.72, this.scaleY * 0.72)
      .setRotation(this.rotation)
      .setDepth(23)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: ghost.scaleX * 0.4,
      scaleY: ghost.scaleY * 0.4,
      duration: 190,
      onComplete: () => ghost.destroy(),
    });
  }

  consumePierce(): boolean {
    if (this.pierce > 0) {
      this.pierce--;
      return false;
    }
    return true;
  }

  reflect(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(-body.velocity.x * 1.35, -body.velocity.y * 1.35);
    this.team = 'player';
    this.damage *= 1.5;
    this.homing = false;
    this.life = Math.max(this.life, this.aliveTime + 1.2);
    this.hitTargets.clear();
    this.setBlendMode(Phaser.BlendModes.ADD);
    this.setTint(0xfff0a0);
  }

  reflectOnWall(): boolean {
    if (this.bounce <= 0) return false;
    const body = this.body as Phaser.Physics.Arcade.Body;
    let vx = body.velocity.x;
    let vy = body.velocity.y;
    if (body.blocked.left || body.blocked.right || body.touching.left || body.touching.right) vx = -vx;
    if (body.blocked.up || body.blocked.down || body.touching.up || body.touching.down) vy = -vy;
    if (vx === body.velocity.x && vy === body.velocity.y) {
      vx = -vx;
      vy = -vy;
    }
    this.bounce--;
    this.damage *= 0.8;
    this.hitTargets.clear();
    body.setVelocity(vx * 0.94, vy * 0.94);
    this.y += Math.sign(vy) * 2;
    this.x += Math.sign(vx) * 2;
    return true;
  }

  deactivate(): void {
    this.setActive(false).setVisible(false);
    this.hitTargets.clear();
    this.home = null;
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    if (body) {
      body.stop();
      body.enable = false;
    }
  }
}