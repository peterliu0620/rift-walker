import Phaser from 'phaser';
import type { BossDef } from '../data/bosses';
import type { AudioSystem } from '../core/audio';
import type { RNG } from '../core/rng';
import type { Player } from './Player';
import type { BulletConfig } from './Bullet';

export interface BossHost {
  player: Player;
  audio: AudioSystem;
  rng: RNG;
  spawnBullet(config: BulletConfig): void;
  spawnMinion(kind: string, x: number, y: number): void;
  spawnPillar(x: number, y: number, radius: number, delay: number, damage: number): void;
  spawnSpore(x: number, y: number, radius: number, duration: number, tint?: number): void;
  spawnTotems(phase: number): void;
  totemsAlive(): number;
  countMinions(): number;
  clearEnemyBullets(): void;
  setVinePressure(level: number): void;
  burst(x: number, y: number, color: number, count?: number): void;
  floatText(x: number, y: number, text: string, color: string, big?: boolean): void;
  addShake(intensity: number, duration: number): void;
  onBossPhase(phase: number): void;
  onBossKilled(): void;
}

export interface TotemHost {
  player: Player;
  audio: AudioSystem;
  spawnBullet(config: BulletConfig): void;
  burst(x: number, y: number, color: number, count?: number): void;
  floatText(x: number, y: number, text: string, color: string, big?: boolean): void;
  onTotemDestroyed(totem: Totem): void;
}

type BossMode = 'intro' | 'idle' | 'transition' | 'burrow' | 'dead';

export class Boss extends Phaser.Physics.Arcade.Sprite {
  readonly host: BossHost;
  readonly def: BossDef;
  hp: number;
  maxHp: number;
  phase = 1;
  readonly phaseCount: number;
  dead = false;
  shielded = true;

  private contactDamage: number;
  private bulletDamage: number;
  private heavyDamage: number;

  private mode: BossMode = 'intro';
  private modeTimer = 1.4;
  private attackTimer = 1.6;
  private contactCd = 0;
  private floatTime = 0;
  private castIndex = 0;
  private shadow: Phaser.GameObjects.Image;
  private aura: Phaser.GameObjects.Image;
  private invulnFlash = 0;
  private facing = Math.PI / 2;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    host: BossHost,
    def: BossDef,
    hpMult = 1,
    damageMult = 1,
    public readonly speedMult = 1,
  ) {
    super(scene, x, y, def.texture);
    this.host = host;
    this.def = def;
    this.hp = Math.round(def.hp * hpMult);
    this.maxHp = this.hp;
    this.phaseCount = def.phases;
    this.contactDamage = def.contact * damageMult;
    this.bulletDamage = def.bullet * damageMult;
    this.heavyDamage = def.heavy * damageMult;
    this.setDepth(26).setOrigin(0.5, 0.5);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    const wyrm = def.style === 'wyrm';
    body.setSize(wyrm ? 84 : 64, wyrm ? 92 : 76);
    body.setOffset(wyrm ? 36 : 34, wyrm ? 58 : 58);
    body.setDrag(0, 0);

    this.shadow = scene.add.image(x, y + (wyrm ? 72 : 62), 'shadow').setDepth(7).setScale(wyrm ? 2.6 : 2.2, 1.05).setAlpha(0.7);
    this.aura = scene.add
      .image(x, y, def.style === 'king' ? 'glow-soft' : 'glow-red')
      .setDepth(18)
      .setTint(def.tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.5)
      .setAlpha(0.22);
    scene.tweens.add({ targets: this.aura, alpha: 0.36, scale: 1.68, duration: 1100, yoyo: true, repeat: -1 });

    this.setScale(1.3).setAlpha(0);
    scene.tweens.add({ targets: this, scale: 1, alpha: 1, duration: 650, ease: 'Back.easeOut' });
    this.host.audio.play('boss_roar');
    this.host.addShake(0.014, 900);
    this.host.floatText(this.x, this.y - 96, def.title, '#e05a5a', true);
  }

  update(dt: number): void {
    if (this.dead) return;
    const player = this.host.player;
    const body = this.body as Phaser.Physics.Arcade.Body;
    this.contactCd = Math.max(0, this.contactCd - dt);
    this.modeTimer -= dt;
    this.attackTimer -= dt;
    this.floatTime += dt;
    this.invulnFlash = Math.max(0, this.invulnFlash - dt);

    this.facing = Math.atan2(player.y - this.y, player.x - this.x);
    this.shielded =
      (this.def.totemHp > 0 && this.host.totemsAlive() > 0) ||
      this.mode === 'intro' ||
      this.mode === 'transition';

    if (this.mode === 'intro') {
      body.setVelocity(0, 0);
      if (this.modeTimer <= 0) {
        this.mode = 'idle';
        this.attackTimer = 1.1;
        if (this.def.totemHp > 0) this.host.spawnTotems(1);
        this.host.setVinePressure(0);
      }
    } else if (this.mode === 'transition') {
      body.setVelocity(0, 0);
      if (this.modeTimer <= 0) {
        this.mode = 'idle';
        this.attackTimer = 0.9;
        if (this.def.totemHp > 0) this.host.spawnTotems(this.phase);
        this.host.setVinePressure(this.def.style === 'wyrm' && this.phase >= 2 ? 0.4 : 0);
        this.setAlpha(1);
      }
    } else if (this.mode === 'burrow') {
      this.setAlpha(0.22);
      const angle = Math.atan2(player.y - this.y, player.x - this.x);
      body.setVelocity(Math.cos(angle) * 120, Math.sin(angle) * 120);
      if (this.modeTimer <= 0) this.erupt();
    } else if (this.mode === 'idle') {
      if (this.attackTimer <= 0) {
        this.cast();
        this.attackTimer = Math.max(1.15, 2.45 - this.phase * 0.28) + this.host.rng.range(-0.18, 0.18);
      }
      this.hover(player);
    }

    // gentle displacement toward the arena center line
    const targetX = 480 + Math.sin(this.floatTime * 0.55) * (this.phase >= 3 ? 190 : 120);
    const targetY = 190 + Math.cos(this.floatTime * 0.7) * 34;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, targetX, targetY);
    if (dist > 10 && this.mode !== 'transition' && this.mode !== 'burrow') {
      const angle = Math.atan2(targetY - this.y, targetX - this.x);
      const speed = this.phase >= 3 ? 66 : 46;
      body.velocity.x += Math.cos(angle) * speed;
      body.velocity.y += Math.sin(angle) * speed;
      body.velocity.x = Phaser.Math.Clamp(body.velocity.x, -150, 150);
      body.velocity.y = Phaser.Math.Clamp(body.velocity.y, -110, 110);
    } else {
      body.velocity.scale(0.9);
    }

    if (Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y) < 72 && this.contactCd <= 0 && this.mode === 'idle') {
      this.contactCd = 0.9;
      player.takeDamage(this.contactDamage, this.x, this.y, { contact: true });
      this.host.addShake(0.008, 140);
    }

    this.shadow.setPosition(this.x, this.y + 62);
    this.aura.setPosition(this.x, this.y + 10);
    this.setFlipX(false);
    if (this.mode === 'burrow') {
      this.setTint(0xff8a4a);
    } else if (this.shielded && this.mode === 'idle') {
      this.setTint(Math.floor(this.scene.time.now / 120) % 2 === 0 ? 0xd7c7ff : 0xffffff);
    } else if (this.mode === 'transition') {
      this.setTintFill(Math.floor(this.scene.time.now / 70) % 2 === 0 ? 0xffffff : 0xff9a9a);
    } else if (this.invulnFlash > 0) {
      this.setTintFill(0xffffff);
    } else {
      this.clearTint();
    }
  }

  private hover(player: Phaser.GameObjects.GameObject & { x: number; y: number }): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    if (dist < 170) {
      const angle = Math.atan2(this.y - player.y, this.x - player.x);
      body.velocity.x += Math.cos(angle) * 26;
      body.velocity.y += Math.sin(angle) * 26;
    }
  }

  private cast(): void {
    if (this.def.style === 'king') {
      this.castKing();
      return;
    }
    if (this.def.style === 'wyrm') {
      this.castWyrm();
      return;
    }
    const pick = this.castIndex++ % (this.phase >= 3 ? 6 : this.phase >= 2 ? 5 : 4);
    if (pick === 0) this.castRing();
    else if (pick === 1) this.castVolley();
    else if (pick === 2) this.castPillars();
    else if (pick === 3) this.castSummon();
    else if (pick === 4) this.castSpores();
    else this.castSpiral();
    if (this.phase >= 2 && this.castIndex % 4 === 0) {
      this.scene.time.delayedCall(700, () => {
        if (!this.dead && this.mode === 'idle') this.castVolley(1);
      });
    }
  }

  private castKing(): void {
    const pick = this.castIndex++ % (this.phase >= 3 ? 6 : this.phase >= 2 ? 5 : 4);
    if (pick === 0) this.castBoneRing();
    else if (pick === 1) this.castBoneVolley();
    else if (pick === 2) this.castBoneSummon();
    else if (pick === 3) this.castPillars();
    else if (pick === 4) this.castBoneCharge();
    else this.castBoneStorm();
  }

  private castWyrm(): void {
    const pick = this.castIndex++ % (this.phase >= 3 ? 7 : this.phase >= 2 ? 6 : 5);
    if (pick === 0) this.castFireRing();
    else if (pick === 1) this.castFireVolley();
    else if (pick === 2) this.castPillars();
    else if (pick === 3) this.castLavaPools();
    else if (pick === 4) this.castFireSummon();
    else if (pick === 5) this.burrow();
    else this.castFireSpiral();
  }

  private castBoneRing(): void {
    this.host.audio.play('magic');
    this.host.floatText(this.x, this.y - 88, '骸骨环', '#e8dfc4');
    const ring = this.scene.add
      .image(this.x, this.y + 6, 'telegraph-ring')
      .setDepth(9)
      .setTint(0xe8dfc4)
      .setScale(1.2)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 460, onComplete: () => ring.destroy() });
    this.scene.time.delayedCall(340, () => {
      if (this.dead) return;
      const count = 14 + this.phase * 4;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + this.host.rng.range(-0.05, 0.05);
        this.host.spawnBullet({
          x: this.x + Math.cos(angle) * 30,
          y: this.y + 4 + Math.sin(angle) * 30,
          angle,
          speed: this.speedMult * (132 + this.phase * 12),
          damage: this.bulletDamage,
          team: 'enemy',
          texture: 'bullet-bone',
          tint: 0xe8dfc4,
          scale: 1,
          life: 4.2,
          element: this.def.element,
          radius: 8,
        });
      }
      this.host.addShake(0.004, 140);
    });
  }

  private castBoneVolley(): void {
    const shots = 5 + this.phase;
    const base = Math.atan2(this.host.player.y - this.y, this.host.player.x - this.x);
    this.host.audio.play('boss_roar');
    this.host.floatText(this.x, this.y - 88, '王骸齐射', '#e8dfc4');
    for (let i = 0; i < shots; i++) {
      const off = (i - (shots - 1) / 2) * 0.14;
      this.host.spawnBullet({
        x: this.x + Math.cos(base + off) * 34,
        y: this.y + Math.sin(base + off) * 34,
        angle: base + off,
        speed: this.speedMult * (192 + this.phase * 14),
        damage: this.bulletDamage,
        team: 'enemy',
        texture: 'bullet-arrow',
        tint: 0xf0e6c8,
        scale: 1.5,
        life: 4,
        element: this.def.element,
        radius: 7,
      });
    }
  }

  private castBoneSummon(): void {
    if (this.host.countMinions() >= 8) {
      this.castBoneVolley();
      return;
    }
    this.host.audio.play('boss_roar');
    this.host.floatText(this.x, this.y - 88, '万墓听令', '#e8dfc4');
    this.host.addShake(0.005, 300);
    this.host.burst(this.x, this.y + 30, 0xd8cfb2, 18);
    const count = 1 + this.phase;
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(220 + i * 160, () => {
        if (this.dead) return;
        const kind = this.host.rng.chance(0.4) ? 'boneArcher' : 'skeleton';
        const angle = this.host.rng.range(0, Math.PI * 2);
        this.host.spawnMinion(kind, this.x + Math.cos(angle) * 90, this.y + Math.sin(angle) * 60);
        this.host.burst(this.x + Math.cos(angle) * 90, this.y + Math.sin(angle) * 60, 0xd8cfb2, 8);
      });
    }
  }

  private castBoneCharge(): void {
    const p = this.host.player;
    this.host.audio.play('melee');
    this.host.floatText(this.x, this.y - 88, '骸骨冲锋', '#ff8a6a');
    this.host.addShake(0.005, 200);
    const angle = Math.atan2(p.y - this.y, p.x - this.x);
    const tx = Phaser.Math.Clamp(p.x + Math.cos(angle) * 40, 110, 850);
    const ty = Phaser.Math.Clamp(p.y + Math.sin(angle) * 40, 120, 440);
    this.scene.tweens.add({
      targets: this,
      x: tx,
      y: ty,
      duration: 420,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (this.dead) return;
        this.host.addShake(0.012, 260);
        this.host.burst(this.x, this.y, 0xd8cfb2, 20);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.host.spawnBullet({
            x: this.x,
            y: this.y,
            angle: a,
            speed: this.speedMult * 150,
            damage: this.bulletDamage * 0.8,
            team: 'enemy',
            texture: 'bullet-bone',
            tint: 0xd8cfb2,
            scale: 0.9,
            life: 2.4,
            element: this.def.element,
            radius: 7,
          });
        }
      },
    });
  }

  private castBoneStorm(): void {
    this.host.floatText(this.x, this.y - 88, '万墓归王', '#ff9a8a');
    this.host.audio.play('phase');
    let step = 0;
    const timer = this.scene.time.addEvent({
      delay: 120,
      repeat: 17,
      callback: () => {
        if (this.dead) {
          timer.remove();
          return;
        }
        const base = step * 0.37 + this.floatTime;
        for (let a = 0; a < 3; a++) {
          const angle = base + (a / 3) * Math.PI * 2;
          this.host.spawnBullet({
            x: this.x + Math.cos(angle) * 26,
            y: this.y + Math.sin(angle) * 26,
            angle,
            speed: this.speedMult * 148,
            damage: this.bulletDamage * 0.9,
            team: 'enemy',
            texture: 'bullet-bone',
            tint: 0xffb47a,
            scale: 0.9,
            life: 5,
            element: this.def.element,
            radius: 7,
          });
        }
        step++;
      },
    });
  }

  private castFireRing(): void {
    this.host.audio.play('magic');
    this.host.floatText(this.x, this.y - 88, '熔火环', '#ff9a52');
    const ring = this.scene.add
      .image(this.x, this.y + 6, 'telegraph-ring')
      .setDepth(9)
      .setTint(0xff7b3d)
      .setScale(1.2)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 460, onComplete: () => ring.destroy() });
    this.scene.time.delayedCall(340, () => {
      if (this.dead) return;
      const count = 18 + this.phase * 4;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        this.host.spawnBullet({
          x: this.x + Math.cos(angle) * 30,
          y: this.y + 4 + Math.sin(angle) * 30,
          angle,
          speed: this.speedMult * (150 + this.phase * 12),
          damage: this.bulletDamage,
          team: 'enemy',
          texture: 'bullet-fire',
          tint: 0xff8a3d,
          scale: 1.05,
          life: 3.4,
          element: '火',
          radius: 8,
        });
      }
      this.host.addShake(0.006, 160);
    });
  }

  private castFireVolley(): void {
    const shots = 5 + this.phase;
    const base = Math.atan2(this.host.player.y - this.y, this.host.player.x - this.x);
    this.host.audio.play('boss_roar');
    this.host.floatText(this.x, this.y - 88, '熔心吐息', '#ff9a52');
    for (let i = 0; i < shots; i++) {
      const off = (i - (shots - 1) / 2) * 0.16;
      this.host.spawnBullet({
        x: this.x + Math.cos(base + off) * 34,
        y: this.y + Math.sin(base + off) * 34,
        angle: base + off,
        speed: this.speedMult * (205 + this.phase * 14),
        damage: this.bulletDamage,
        team: 'enemy',
        texture: 'bullet-fire',
        tint: 0xffa64a,
        scale: 1.3,
        life: 3.6,
        element: '火',
        radius: 8,
      });
    }
  }

  private castLavaPools(): void {
    this.host.floatText(this.x, this.y - 88, '岩浆翻涌', '#ff8a3d');
    this.host.audio.play('magic');
    for (let i = 0; i < 2 + this.phase; i++) {
      const x = this.host.player.x + this.host.rng.range(-190, 190);
      const y = this.host.player.y + this.host.rng.range(-130, 130);
      this.host.spawnSpore(Phaser.Math.Clamp(x, 110, 850), Phaser.Math.Clamp(y, 120, 450), 50, 6.5, 0xff7b3d);
    }
  }

  private castFireSummon(): void {
    if (this.host.countMinions() >= 8) {
      this.castFireVolley();
      return;
    }
    this.host.audio.play('boss_roar');
    this.host.floatText(this.x, this.y - 88, '熔心造物', '#ff9a52');
    this.host.burst(this.x, this.y + 30, 0xff7b3d, 18);
    const count = 1 + this.phase;
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(220 + i * 160, () => {
        if (this.dead) return;
        const kind = this.host.rng.chance(0.5) ? 'magmaSlime' : 'fireGoblin';
        const angle = this.host.rng.range(0, Math.PI * 2);
        this.host.spawnMinion(kind, this.x + Math.cos(angle) * 90, this.y + Math.sin(angle) * 60);
        this.host.burst(this.x + Math.cos(angle) * 90, this.y + Math.sin(angle) * 60, 0xff7b3d, 8);
      });
    }
  }

  private castFireSpiral(): void {
    this.host.floatText(this.x, this.y - 88, '熔核崩解', '#ffd06b');
    this.host.audio.play('phase');
    let step = 0;
    const timer = this.scene.time.addEvent({
      delay: 110,
      repeat: 16,
      callback: () => {
        if (this.dead) {
          timer.remove();
          return;
        }
        const base = step * 0.36 + this.floatTime;
        for (let a = 0; a < 4; a++) {
          const angle = base + (a / 4) * Math.PI * 2;
          this.host.spawnBullet({
            x: this.x + Math.cos(angle) * 26,
            y: this.y + Math.sin(angle) * 26,
            angle,
            speed: this.speedMult * 160,
            damage: this.bulletDamage * 0.9,
            team: 'enemy',
            texture: 'bullet-fire',
            tint: 0xffb066,
            scale: 0.95,
            life: 5,
            element: '火',
            radius: 7,
          });
        }
        step++;
      },
    });
  }

  private burrow(): void {
    if (this.mode !== 'idle' || this.dead) return;
    this.mode = 'burrow';
    this.modeTimer = 1.35;
    this.host.floatText(this.x, this.y - 88, '潜地', '#ffb066');
    this.host.audio.play('phase');
    this.host.burst(this.x, this.y + 26, 0xff7b3d, 24);
    this.host.addShake(0.01, 300);
  }

  private erupt(): void {
    this.setAlpha(1);
    this.mode = 'idle';
    this.attackTimer = 1.1;
    this.host.addShake(0.018, 420);
    this.host.audio.play('explosion');
    this.host.floatText(this.x, this.y - 96, '熔岩喷发', '#ffd06b', true);
    this.host.spawnPillar(this.x, this.y, 72, 0.18, this.heavyDamage);
    this.host.burst(this.x, this.y, 0xff8a3d, 36);
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      this.host.spawnBullet({
        x: this.x,
        y: this.y,
        angle,
        speed: this.speedMult * 172,
        damage: this.bulletDamage * 0.9,
        team: 'enemy',
        texture: 'bullet-fire',
        tint: 0xff9a52,
        scale: 1,
        life: 2.6,
        element: '火',
        radius: 7,
      });
    }
  }

  private castRing(): void {
    this.host.audio.play('magic');
    this.host.floatText(this.x, this.y - 88, '腐毒环', '#9ee06a');
    const ring = this.scene.add
      .image(this.x, this.y + 6, 'telegraph-ring')
      .setDepth(9)
      .setTint(0x8fe15b)
      .setScale(1.2)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 460, onComplete: () => ring.destroy() });
    this.scene.time.delayedCall(360, () => {
      if (this.dead) return;
      const count = 16 + this.phase * 4;
      const offset = this.host.rng.range(0, Math.PI * 2);
      for (let i = 0; i < count; i++) {
        const angle = offset + (i / count) * Math.PI * 2;
        this.host.spawnBullet({
          x: this.x + Math.cos(angle) * 30,
          y: this.y + 4 + Math.sin(angle) * 30,
          angle,
          speed: this.speedMult * (118 + this.phase * 10),
          damage: this.bulletDamage,
          team: 'enemy',
          texture: 'bullet-boss',
          tint: 0x8fe15b,
          scale: 1.05,
          life: 4.2,
          element: '毒',
          radius: 8,
        });
      }
      this.host.audio.play('explosion');
      this.host.addShake(0.004, 140);
    });
  }

  private castVolley(extra = 0): void {
    const shots = 5 + this.phase + extra;
    const base = Math.atan2(this.host.player.y - this.y, this.host.player.x - this.x);
    const spread = 0.16;
    this.host.audio.play('boss_roar');
    this.host.floatText(this.x, this.y - 88, extra ? '毒雨追猎' : '毒牙齐射', '#b6f07a');
    for (let i = 0; i < shots; i++) {
      const off = (i - (shots - 1) / 2) * spread;
      this.host.spawnBullet({
        x: this.x + Math.cos(base + off) * 34,
        y: this.y + Math.sin(base + off) * 34,
        angle: base + off,
        speed: this.speedMult * (185 + this.phase * 12),
        damage: this.bulletDamage,
        team: 'enemy',
        texture: 'bullet-seed',
        tint: 0xc6f28a,
        scale: 1.5,
        life: 4,
        element: '毒',
        radius: 7,
      });
    }
  }

  private castPillars(): void {
    const p = this.host.player;
    this.host.audio.play('phase');
    this.host.floatText(this.x, this.y - 88, '祭火落柱', '#ffb066');
    const spots = 3 + (this.phase >= 3 ? 2 : 0);
    for (let i = 0; i < spots; i++) {
      const x = i === 0 ? p.x : p.x + this.host.rng.range(-150, 150);
      const y = i === 0 ? p.y : p.y + this.host.rng.range(-110, 110);
      this.host.spawnPillar(
        Phaser.Math.Clamp(x, 100, 860),
        Phaser.Math.Clamp(y, 120, 440),
        46,
        0.72 + i * 0.14,
        this.heavyDamage,
      );
    }
  }

  private castSummon(): void {
    if (this.host.countMinions() >= 7) {
      this.castVolley();
      return;
    }
    this.host.audio.play('boss_roar');
    this.host.floatText(this.x, this.y - 88, '苔裔听令', '#9ee06a');
    this.host.addShake(0.005, 300);
    this.host.burst(this.x, this.y + 30, 0x8fe15b, 18);
    const count = 1 + this.phase;
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(240 + i * 160, () => {
        if (this.dead) return;
        const kind = this.host.rng.chance(0.35) ? 'archer' : 'goblin';
        const angle = this.host.rng.range(0, Math.PI * 2);
        this.host.spawnMinion(kind, this.x + Math.cos(angle) * 80, this.y + Math.sin(angle) * 56);
        this.host.burst(this.x + Math.cos(angle) * 80, this.y + Math.sin(angle) * 56, 0x8fe15b, 8);
      });
    }
  }

  private castSpores(): void {
    this.host.floatText(this.x, this.y - 88, '瘴孢弥散', '#c8a6ff');
    this.host.audio.play('magic');
    for (let i = 0; i < 2 + this.phase; i++) {
      const x = this.host.player.x + this.host.rng.range(-190, 190);
      const y = this.host.player.y + this.host.rng.range(-130, 130);
      this.host.spawnSpore(Phaser.Math.Clamp(x, 110, 850), Phaser.Math.Clamp(y, 120, 450), 52, 7);
    }
  }

  private castSpiral(): void {
    if (this.phase < 3) {
      this.castRing();
      return;
    }
    this.host.floatText(this.x, this.y - 88, '终焉孢潮', '#ff9ad2');
    this.host.audio.play('phase');
    const arms = 3;
    let step = 0;
    const timer = this.scene.time.addEvent({
      delay: 110,
      repeat: 15,
      callback: () => {
        if (this.dead) {
          timer.remove();
          return;
        }
        const base = step * 0.34 + this.floatTime;
        for (let a = 0; a < arms; a++) {
          const angle = base + (a / arms) * Math.PI * 2;
          this.host.spawnBullet({
            x: this.x + Math.cos(angle) * 26,
            y: this.y + Math.sin(angle) * 26,
            angle,
            speed: this.speedMult * 135,
            damage: this.bulletDamage * 0.9,
            team: 'enemy',
            texture: 'bullet-boss',
            tint: 0xff9ad2,
            scale: 0.95,
            life: 5,
            element: '毒',
            radius: 7,
          });
        }
        step++;
      },
    });
  }

  takeDamage(amount: number, crit: boolean, fromX: number, fromY: number): number {
    if (this.dead || this.mode === 'intro' || this.mode === 'transition' || this.mode === 'burrow') return 0;
    if (this.shielded) {
      this.host.floatText(this.x + this.host.rng.range(-24, 24), this.y - 76, '图腾庇护', '#c28bff');
      this.host.audio.play('hit');
      return 0;
    }
    this.hp -= amount;
    this.invulnFlash = 0.05;
    this.host.floatText(
      this.x + this.host.rng.range(-26, 26),
      this.y - 60,
      `${Math.max(1, Math.round(amount))}`,
      crit ? '#ffd36b' : '#fff1d0',
      crit,
    );
    if (crit) this.host.addShake(0.003, 70);
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
    } else {
      const ratio = this.hp / this.maxHp;
      const [high, low] = this.def.phaseCuts;
      const wanted = ratio > high ? 1 : ratio > low ? 2 : 3;
      if (wanted > this.phase) this.enterPhase(wanted);
    }
    return amount;
  }

  private enterPhase(next: number): void {
    this.phase = next;
    this.mode = 'transition';
    this.modeTimer = 1.35;
    this.host.audio.play('phase');
    this.host.audio.play('boss_roar');
    this.host.addShake(0.018, 600);
    this.host.clearEnemyBullets();
    const burstTint = this.def.style === 'king' ? 0xd8cfb2 : this.def.style === 'wyrm' ? 0xff7b3d : 0x8fe15b;
    this.host.burst(this.x, this.y, next === 3 ? 0xff5a8a : burstTint, 30);
    this.host.floatText(this.x, this.y - 100, `${next}阶段 · ${this.def.phaseNames[next - 1]}`, '#ff8a8a', true);
    this.host.onBossPhase(next);
  }

  private die(): void {
    if (this.dead) return;
    this.dead = true;
    this.mode = 'dead';
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = false;
    this.host.audio.play('boss_roar');
    this.host.addShake(0.03, 1400);
    this.host.clearEnemyBullets();
    this.host.burst(this.x, this.y, 0x8fe15b, 60);
    this.host.floatText(this.x, this.y - 110, `${this.def.name} 被击败`, '#ffd36b', true);
    this.host.onBossKilled();
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: 2.2,
      angle: 12,
      duration: 1500,
      ease: 'Quad.easeIn',
      onComplete: () => this.destroy(),
    });
    this.scene.tweens.add({ targets: [this.shadow, this.aura], alpha: 0, duration: 1200 });
  }

  dispose(): void {
    this.dead = true;
    if (this.scene) this.scene.tweens.killTweensOf(this);
    if (this.shadow.scene) this.shadow.destroy();
    if (this.aura.scene) this.aura.destroy();
    if (this.scene) this.destroy();
  }
}

export class Totem extends Phaser.Physics.Arcade.Image {
  hp: number;
  readonly maxHp: number;
  readonly host: TotemHost;
  dead = false;

  private bar: Phaser.GameObjects.Graphics;
  private glow: Phaser.GameObjects.Image;
  private fireTimer = 1.4;
  private bulletDamage: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    host: TotemHost,
    maxHp = 38,
    bulletDamage = 3.3,
  ) {
    super(scene, x, y, 'totem');
    this.host = host;
    this.hp = Math.max(1, Math.round(maxHp));
    this.maxHp = this.hp;
    this.bulletDamage = bulletDamage;
    this.setDepth(23);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    body.setSize(34, 62);
    body.setOffset(7, 20);

    this.glow = scene.add
      .image(x, y, 'glow-green')
      .setDepth(19)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.7)
      .setAlpha(0.3);
    this.bar = scene.add.graphics().setDepth(44);
    this.drawBar();
    this.setScale(0.2).setAlpha(0);
    scene.tweens.add({ targets: this, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' });
    host.burst(x, y, 0x8fe15b, 12);
    host.audio.play('phase');
  }

  update(dt: number): void {
    if (this.dead) return;
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      this.fireTimer = 2.5;
      const p = this.host.player;
      const base = Math.atan2(p.y - this.y, p.x - this.x);
      for (let i = -1; i <= 1; i++) {
        this.host.spawnBullet({
          x: this.x,
          y: this.y - 32,
          angle: base + i * 0.24,
          speed: 148,
          damage: this.bulletDamage * 0.75,
          team: 'enemy',
          texture: 'bullet-seed',
          tint: 0x9ee06a,
          scale: 1.15,
          life: 4,
          element: '毒',
          radius: 6,
        });
      }
      this.host.audio.play('magic');
    }
    this.glow.setPosition(this.x, this.y - 6).setAlpha(0.24 + Math.sin(this.scene.time.now / 260) * 0.08);
  }

  private drawBar(): void {
    const w = 38;
    const x = this.x - w / 2;
    const y = this.y - 66;
    this.bar.clear();
    this.bar.fillStyle(0x05090c, 0.8);
    this.bar.fillRect(x - 1, y - 1, w + 2, 6);
    this.bar.fillStyle(0x4a2a5e, 1);
    this.bar.fillRect(x, y, w, 4);
    this.bar.fillStyle(0xc28bff, 1);
    this.bar.fillRect(x, y, (w * Math.max(0, this.hp)) / this.maxHp, 4);
  }

  takeDamage(amount: number, crit: boolean, fromX: number, fromY: number): number {
    if (this.dead) return 0;
    this.hp -= amount;
    this.drawBar();
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(60, () => {
      if (this.active && !this.dead) this.clearTint();
    });
    this.host.floatText(this.x, this.y - 46, `${Math.round(amount)}`, crit ? '#ffd36b' : '#d8c6ff');
    void fromX;
    void fromY;
    if (this.hp <= 0) this.die();
    return amount;
  }

  private die(): void {
    this.dead = true;
    this.hp = 0;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = false;
    this.bar.destroy();
    this.glow.destroy();
    this.host.audio.play('explosion');
    this.host.burst(this.x, this.y, 0xc28bff, 26);
    this.host.floatText(this.x, this.y - 40, '图腾破碎', '#c28bff', true);
    this.host.onTotemDestroyed(this);
    this.host.player.addEnergy(12);
    this.scene.tweens.add({ targets: this, alpha: 0, scale: 1.5, duration: 320, onComplete: () => this.destroy() });
  }

  dispose(): void {
    this.dead = true;
    if (this.bar.scene) this.bar.destroy();
    if (this.glow.scene) this.glow.destroy();
    if (this.scene) this.destroy();
  }
}