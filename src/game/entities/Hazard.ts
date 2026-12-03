import Phaser from 'phaser';
import type { Player } from './Player';
import type { AudioSystem } from '../core/audio';

export interface HazardHost {
  player: Player;
  audio: AudioSystem;
  addShake(intensity: number, duration: number): void;
  burst(x: number, y: number, color: number, count?: number): void;
}

export class Pillar {
  private ring: Phaser.GameObjects.Image;
  private exploded = false;

  constructor(
    private scene: Phaser.Scene,
    private host: HazardHost,
    public x: number,
    public y: number,
    public radius: number,
    delay: number,
    private damage: number,
  ) {
    this.ring = scene.add
      .image(x, y, 'telegraph-ring')
      .setDepth(7)
      .setTint(0xff7a3d)
      .setScale((radius * 2) / 96)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.ring, alpha: 0.85, scale: (radius * 2.2) / 96, duration: delay * 1000, ease: 'Quad.easeIn' });
    scene.time.delayedCall(delay * 1000, () => this.explode());
  }

  private explode(): void {
    if (this.exploded) return;
    this.exploded = true;
    this.ring.destroy();
    const p = this.host.player;
    if (!p.dead && Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) < this.radius + 12) {
      p.takeDamage(this.damage, this.x, this.y, { element: '火', hazard: true });
    }
    this.host.audio.play('explosion');
    this.host.addShake(0.01, 220);
    this.host.burst(this.x, this.y, 0xff7a3d, 18);
    const blast = this.scene.add
      .image(this.x, this.y, 'glow')
      .setDepth(38)
      .setTint(0xff8a4a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale((this.radius * 2) / 64)
      .setAlpha(0.9);
    this.scene.tweens.add({ targets: blast, alpha: 0, scale: (this.radius * 3.2) / 64, duration: 420, onComplete: () => blast.destroy() });
    const wave = this.scene.add
      .image(this.x, this.y, 'telegraph-ring')
      .setDepth(37)
      .setTint(0xffb066)
      .setScale((this.radius * 2) / 96)
      .setAlpha(0.8)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: wave, alpha: 0, scale: (this.radius * 2.8) / 96, duration: 380, onComplete: () => wave.destroy() });
  }

  update(_dt: number): void {
    /* telegraph is driven by tweens and a delayed call */
  }

  get done(): boolean {
    return this.exploded;
  }

  dispose(): void {
    if (this.exploded) return;
    this.exploded = true;
    this.ring.destroy();
  }
}

export class Spore {
  private img: Phaser.GameObjects.Image;
  private ttl: number;
  private tick = 0;
  private dead = false;

  constructor(
    private scene: Phaser.Scene,
    private host: HazardHost,
    public x: number,
    public y: number,
    public radius: number,
    duration: number,
    tint = 0x8fe15b,
  ) {
    this.ttl = duration;
    this.img = scene.add
      .image(x, y, 'glow-green')
      .setDepth(6)
      .setTint(tint)
      .setScale((radius * 2) / 80)
      .setAlpha(0.28)
      .setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.img, alpha: 0.4, scale: (radius * 2.25) / 80, duration: 900, yoyo: true, repeat: -1 });
    scene.time.delayedCall(duration * 1000, () => this.cleanup());
  }

  update(dt: number): void {
    if (this.dead) return;
    this.ttl -= dt;
    if (this.ttl <= 0) {
      this.cleanup();
      return;
    }
    const p = this.host.player;
    if (p.dead) return;
    if (Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) < this.radius) {
      p.applySlow(0.62, 0.28);
      this.tick -= dt;
      if (this.tick <= 0) {
        this.tick = 0.9;
        p.takeDamage(0.8, this.x, this.y, { element: '毒', hazard: true });
      }
    }
  }

  get done(): boolean {
    return this.dead;
  }

  private cleanup(): void {
    if (this.dead) return;
    this.dead = true;
    if (this.img.scene) this.img.destroy();
  }

  dispose(): void {
    this.cleanup();
  }
}