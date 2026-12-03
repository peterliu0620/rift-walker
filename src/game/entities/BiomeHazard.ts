import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../constants';
import type { HazardHost } from './Hazard';

export interface AmbientHost extends HazardHost {
  rng: { range(min: number, max: number): number };
  spawnMinion(kind: string, x: number, y: number): void;
  isRoomCleared(): boolean;
  floatText(x: number, y: number, text: string, color: string, big?: boolean): void;
  damageEnemies(x: number, y: number, radius: number, damage: number): void;
}

export interface AmbientHazard {
  readonly x: number;
  readonly y: number;
  readonly done: boolean;
  update(dt: number): void;
  dispose(): void;
  hit?(damage: number): void;
}

export class HealMoss implements AmbientHazard {
  private img: Phaser.GameObjects.Image;
  private ttl = Infinity;

  constructor(
    private scene: Phaser.Scene,
    private host: AmbientHost,
    public readonly x: number,
    public readonly y: number,
    public readonly radius = 46,
  ) {
    this.img = scene.add
      .image(x, y, 'glow-green')
      .setDepth(5)
      .setTint(0x7fe08a)
      .setScale((radius * 2.2) / 80)
      .setAlpha(0.3)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.img, alpha: 0.46, scale: (radius * 2.5) / 80, duration: 1100, yoyo: true, repeat: -1 });
  }

  update(dt: number): void {
    const p = this.host.player;
    if (p.dead) return;
    if (Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) > this.radius) return;
    p.heal(p.maxHp * 0.01 * dt, true);
    this.ttl -= dt;
    if (this.ttl <= 0) {
      this.ttl = 1.2;
      this.host.floatText(p.x, p.y - 34, '苔藓回复', '#8fe15b');
    }
  }

  get done(): boolean {
    return false;
  }

  dispose(): void {
    if (this.img.scene) this.img.destroy();
  }
}

export class VineSnare implements AmbientHazard {
  private ring: Phaser.GameObjects.Image;
  private vines: Phaser.GameObjects.Graphics;
  private armed = false;
  private dead = false;
  private timer: Phaser.Time.TimerEvent;

  constructor(
    private scene: Phaser.Scene,
    private host: AmbientHost,
    public readonly x: number,
    public readonly y: number,
    public readonly radius = 40,
    delay = 0.9,
  ) {
    this.ring = scene.add
      .image(x, y, 'telegraph-ring')
      .setDepth(7)
      .setTint(0x9be06a)
      .setScale((radius * 2) / 96)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.ring, scale: (radius * 2.15) / 96, alpha: 0.85, duration: delay * 1000, ease: 'Quad.easeIn' });
    this.vines = scene.add.graphics().setDepth(7).setAlpha(0);
    this.timer = scene.time.delayedCall(delay * 1000, () => this.spring());
  }

  private spring(): void {
    if (this.dead) return;
    this.armed = true;
    const p = this.host.player;
    this.vines.clear();
    this.vines.lineStyle(4, 0x7bc04f, 0.9);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.vines.lineBetween(this.x, this.y, this.x + Math.cos(a) * this.radius, this.y + Math.sin(a) * this.radius);
    }
    this.vines.setAlpha(1);
    this.scene.tweens.add({ targets: [this.vines, this.ring], alpha: 0, duration: 420, onComplete: () => this.cleanup() });
    if (!p.dead && Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) < this.radius + 8) {
      p.applyRoot(0.9);
      this.host.burst(this.x, this.y, 0x9be06a, 8);
      this.host.audio.play('door', 1.4);
    }
  }

  update(_dt: number): void {}

  get done(): boolean {
    return this.armed && this.dead;
  }

  private cleanup(): void {
    this.dead = true;
    this.timer.remove(false);
    if (this.ring.scene) this.ring.destroy();
    if (this.vines.scene) this.vines.destroy();
  }

  dispose(): void {
    this.dead = true;
    this.timer.remove(false);
    if (this.ring.scene) this.ring.destroy();
    if (this.vines.scene) this.vines.destroy();
  }
}

export class CursedGround implements AmbientHazard {
  private img: Phaser.GameObjects.Image;
  private hintTimer = 0;

  constructor(
    private scene: Phaser.Scene,
    private host: AmbientHost,
    public readonly x: number,
    public readonly y: number,
    public readonly radius = 58,
  ) {
    this.img = scene.add
      .image(x, y, 'glow')
      .setDepth(5)
      .setTint(0x6a4fa0)
      .setScale((radius * 2.3) / 64)
      .setAlpha(0.22)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.img, alpha: 0.34, duration: 1400, yoyo: true, repeat: -1 });
  }

  update(dt: number): void {
    const p = this.host.player;
    if (p.dead) return;
    if (Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) > this.radius) return;
    p.applyShieldCurse(0.25);
    this.hintTimer -= dt;
    if (this.hintTimer <= 0) {
      this.hintTimer = 2.6;
      this.host.floatText(p.x, p.y - 34, '诅咒之地 · 护盾恢复降低', '#b095e0');
    }
  }

  get done(): boolean {
    return false;
  }

  dispose(): void {
    if (this.img.scene) this.img.destroy();
  }
}

export class BonePile implements AmbientHazard {
  private img: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private hp = 14;
  private maxHp = 14;
  private spawns = 0;
  private timer = 7;
  private dead = false;
  private flash = 0;

  constructor(
    private scene: Phaser.Scene,
    private host: AmbientHost,
    public readonly x: number,
    public readonly y: number,
    public readonly radius = 22,
  ) {
    this.glow = scene.add
      .image(x, y + 4, 'glow')
      .setDepth(4)
      .setTint(0x9d94c8)
      .setScale(1.2)
      .setAlpha(0.18)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.img = scene.add.image(x, y, 'prop-bones').setDepth(6).setScale(1.25);
  }

  update(dt: number): void {
    if (this.dead) return;
    this.flash = Math.max(0, this.flash - dt);
    if (this.flash <= 0) this.img.clearTint();
    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.spawns >= 2 || this.host.isRoomCleared()) return;
    this.timer = 9;
    this.spawns++;
    this.host.spawnMinion('skeleton', this.x + this.host.rng.range(-24, 24), this.y + 18);
    this.host.burst(this.x, this.y, 0xd8cfb2, 10);
    this.host.floatText(this.x, this.y - 30, '骨堆复苏', '#d8cfb2');
  }

  hit(damage: number): void {
    if (this.dead) return;
    this.hp -= damage;
    this.flash = 0.1;
    this.img.setTintFill(0xffffff);
    if (this.hp <= 0) {
      this.dead = true;
      this.host.burst(this.x, this.y, 0xd8cfb2, 16);
      this.host.audio.play('enemy_die', 1.2);
      if (this.img.scene) this.img.destroy();
      if (this.glow.scene) this.glow.destroy();
      return;
    }
    this.host.burst(this.x, this.y, 0xd8cfb2, 3);
  }

  get done(): boolean {
    return this.dead;
  }

  dispose(): void {
    this.dead = true;
    if (this.img.scene) this.img.destroy();
    if (this.glow.scene) this.glow.destroy();
  }
}

export class LavaPool implements AmbientHazard {
  private img: Phaser.GameObjects.Image;
  private tick = 0;

  constructor(
    private scene: Phaser.Scene,
    private host: AmbientHost,
    public readonly x: number,
    public readonly y: number,
    public readonly radius = 44,
    private readonly power = 1,
  ) {
    this.img = scene.add
      .image(x, y, 'glow')
      .setDepth(5)
      .setTint(0xff5a2a)
      .setScale((radius * 2.2) / 64)
      .setAlpha(0.4)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.img, alpha: 0.55, scale: (radius * 2.45) / 64, duration: 900, yoyo: true, repeat: -1 });
  }

  update(dt: number): void {
    const p = this.host.player;
    if (p.dead) return;
    if (Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) > this.radius) return;
    p.applySlow(0.82, 0.2);
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick = 0.9;
      p.takeDamage(0.7 * this.power, this.x, this.y, { element: '火', hazard: true });
      this.host.burst(p.x, p.y + 10, 0xff7b3d, 3);
    }
  }

  get done(): boolean {
    return false;
  }

  dispose(): void {
    if (this.img.scene) this.img.destroy();
  }
}

export class LavaVent implements AmbientHazard {
  private base: Phaser.GameObjects.Image;
  private ring: Phaser.GameObjects.Image | null = null;
  private cycle = 1.8;
  private warned = false;
  private dead = false;

  constructor(
    private scene: Phaser.Scene,
    private host: AmbientHost,
    public readonly x: number,
    public readonly y: number,
    public readonly radius = 54,
    private readonly power = 1,
  ) {
    this.base = scene.add.image(x, y, 'prop-magmavent').setDepth(6).setScale(1.05);
  }

  update(dt: number): void {
    if (this.dead) return;
    this.cycle -= dt;
    if (!this.warned && this.cycle <= 1.0) {
      this.warned = true;
      this.ring = this.scene.add
        .image(this.x, this.y, 'telegraph-ring')
        .setDepth(7)
        .setTint(0xff8a4a)
        .setScale((this.radius * 2) / 96)
        .setAlpha(0.6)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({ targets: this.ring, alpha: 0.9, scale: (this.radius * 2.2) / 96, duration: 950, ease: 'Quad.easeIn' });
    }
    if (this.cycle > 0) return;
    this.cycle = 3.4;
    this.warned = false;
    this.ring?.destroy();
    this.ring = null;
    this.host.audio.play('explosion');
    this.host.addShake(0.008, 160);
    this.host.burst(this.x, this.y, 0xff7b3d, 14);
    const p = this.host.player;
    if (!p.dead && Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) < this.radius + 10) {
      p.takeDamage(2.2 * this.power, this.x, this.y, { element: '火', hazard: true });
    }
    const blast = this.scene.add
      .image(this.x, this.y, 'glow')
      .setDepth(8)
      .setTint(0xff8a4a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale((this.radius * 2) / 64)
      .setAlpha(0.8);
    this.scene.tweens.add({ targets: blast, alpha: 0, scale: (this.radius * 3) / 64, duration: 380, onComplete: () => blast.destroy() });
  }

  get done(): boolean {
    return this.dead;
  }

  dispose(): void {
    this.dead = true;
    if (this.base.scene) this.base.destroy();
    if (this.ring?.scene) this.ring.destroy();
    this.ring = null;
  }
}
export class DarknessVeil implements AmbientHazard {
  readonly x = GAME_W / 2;
  readonly y = GAME_H / 2;
  private veil: Phaser.GameObjects.Rectangle;
  private light: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    private host: AmbientHost,
    alpha = 0.34,
  ) {
    this.veil = scene.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x01040a, alpha).setDepth(21);
    this.light = scene.add
      .image(host.player.x, host.player.y, 'glow')
      .setDepth(22)
      .setTint(0x9fd8ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(4.4)
      .setAlpha(0.14);
  }

  update(_dt: number): void {
    const p = this.host.player;
    this.light.setPosition(p.x, p.y);
    this.veil.setPosition(GAME_W / 2, GAME_H / 2);
  }

  get done(): boolean {
    return false;
  }

  dispose(): void {
    if (this.veil.scene) this.veil.destroy();
    if (this.light.scene) this.light.destroy();
  }
}

type Slab = { x: number; y: number; w: number; h: number };

export class LavaFlood implements AmbientHazard {
  readonly x = GAME_W / 2;
  readonly y = GAME_H / 2;
  private slabs: Slab[] = [
    { x: 480, y: 300, w: 128, h: 66 },
    { x: 238, y: 432, w: 88, h: 56 },
    { x: 722, y: 432, w: 88, h: 56 },
  ];
  private slabArt: Phaser.GameObjects.Graphics;
  private overlay: Phaser.GameObjects.Rectangle;
  private state: 'calm' | 'warn' | 'flood' = 'calm';
  private timer = 5;
  private tick = 0;
  private dead = false;

  constructor(
    private scene: Phaser.Scene,
    private host: AmbientHost,
  ) {
    this.slabArt = scene.add.graphics().setDepth(9);
    for (const slab of this.slabs) {
      const x = slab.x - slab.w / 2;
      const y = slab.y - slab.h / 2;
      this.slabArt.fillStyle(0x46413c, 0.97);
      this.slabArt.fillRoundedRect(x, y, slab.w, slab.h, 6);
      this.slabArt.fillStyle(0x2d2926, 0.9);
      this.slabArt.fillRoundedRect(x + 6, y + 6, slab.w - 12, slab.h - 12, 4);
      this.slabArt.lineStyle(2, 0xffc98a, 0.75);
      this.slabArt.strokeRoundedRect(x, y, slab.w, slab.h, 6);
      this.slabArt.lineStyle(1, 0x8a6a4a, 0.7);
      this.slabArt.lineBetween(x + 12, y + slab.h / 2, x + slab.w - 12, y + slab.h / 2);
      this.slabArt.fillStyle(0xffb066, 0.4);
      this.slabArt.fillTriangle(slab.x, slab.y - 8, slab.x - 7, slab.y + 2, slab.x + 7, slab.y + 2);
    }
    this.overlay = scene.add
      .rectangle(GAME_W / 2, GAME_H / 2, GAME_W - 96, GAME_H - 136, 0xff4a1a, 0)
      .setDepth(8);
  }

  private onSlab(p: { x: number; y: number }): boolean {
    return this.slabs.some(
      (s) => Math.abs(p.x - s.x) <= s.w / 2 && Math.abs(p.y - s.y) <= s.h / 2,
    );
  }

  update(dt: number): void {
    if (this.dead) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      if (this.state === 'calm') {
        this.state = 'warn';
        this.timer = 2.2;
        this.overlay.setAlpha(0.1);
        this.host.floatText(GAME_W / 2, 116, '熔岩上涨 · 寻找安全石台', '#ffb07a', true);
        this.host.audio.play('door', 0.7);
      } else if (this.state === 'warn') {
        this.state = 'flood';
        this.timer = 3.2;
        this.overlay.setAlpha(0.24);
        this.host.addShake(0.01, 260);
        this.host.audio.play('explosion');
      } else {
        this.state = 'calm';
        this.timer = 6;
        this.overlay.setAlpha(0);
        this.host.floatText(GAME_W / 2, 116, '岩浆退去', '#ffd9a8');
      }
      return;
    }
    if (this.state === 'warn') {
      this.overlay.setAlpha(0.07 + (1 - Math.max(0, this.timer) / 2.2) * 0.12);
      return;
    }
    if (this.state !== 'flood') return;
    this.overlay.setAlpha(0.2 + Math.sin(this.scene.time.now / 120) * 0.04);
    const p = this.host.player;
    if (p.dead || this.onSlab(p)) return;
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick = 0.9;
      p.takeDamage(1.1, p.x, p.y + 30, { element: '火', hazard: true });
      this.host.burst(p.x, p.y + 12, 0xff7b3d, 4);
    }
  }

  get done(): boolean {
    return this.dead;
  }

  dispose(): void {
    this.dead = true;
    if (this.overlay.scene) this.overlay.destroy();
    if (this.slabArt.scene) this.slabArt.destroy();
  }
}

export class ElementField implements AmbientHazard {
  private img: Phaser.GameObjects.Image;
  private ttl: number;
  private tick = 0.15;
  private dead = false;

  constructor(
    private scene: Phaser.Scene,
    private host: AmbientHost,
    public readonly x: number,
    public readonly y: number,
    public readonly radius: number,
    private damage: number,
    tint: number,
    duration = 2.6,
  ) {
    this.ttl = duration;
    this.img = scene.add
      .image(x, y, 'glow')
      .setDepth(5)
      .setTint(tint)
      .setScale((radius * 2.2) / 64)
      .setAlpha(0.3)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.img, alpha: 0.5, duration: 420, yoyo: true, repeat: -1 });
  }

  update(dt: number): void {
    if (this.dead) return;
    this.ttl -= dt;
    if (this.ttl <= 0) {
      this.dead = true;
      if (this.img.scene) this.img.destroy();
      return;
    }
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick = 0.7;
      this.host.damageEnemies(this.x, this.y, this.radius, this.damage);
    }
  }

  get done(): boolean {
    return this.dead;
  }

  dispose(): void {
    this.dead = true;
    if (this.img.scene) this.img.destroy();
  }
}
