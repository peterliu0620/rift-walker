import Phaser from 'phaser';
import type { Player } from './Player';
import type { AudioSystem } from '../core/audio';

export type PickupKind = 'gold' | 'energy' | 'heart' | 'key';

export interface PickupHost {
  player: Player;
  audio: AudioSystem;
  floatText(x: number, y: number, text: string, color: string, big?: boolean): void;
}

export class Pickup extends Phaser.Physics.Arcade.Image {
  kind: PickupKind = 'gold';
  value = 1;
  readonly host: PickupHost;
  private t = 0;
  private ttl = 24;
  private collecting = false;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: PickupKind, value: number, host: PickupHost) {
    super(scene, x, y, kind === 'gold' ? 'icon-gold' : kind === 'energy' ? 'icon-energy' : kind === 'key' ? 'icon-key' : 'icon-heart');
    this.kind = kind;
    this.value = value;
    this.host = host;
    this.t += Math.random() * 6;
    this.setDepth(16);
    this.setScale(0.9);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(12, 2, 2);
    const angle = Math.random() * Math.PI * 2;
    body.setVelocity(Math.cos(angle) * 42, Math.sin(angle) * 42);
    scene.tweens.add({ targets: body.velocity, x: 0, y: 0, duration: 380, ease: 'Quad.easeOut' });
  }

  update(dt: number): void {
    if (this.collecting || !this.active) return;
    this.t += dt;
    this.ttl -= dt;
    this.setScale(0.9 + Math.sin(this.t * 3.4) * 0.06);
    this.setAlpha(this.ttl < 3 ? 0.4 + Math.abs(Math.sin(this.ttl * 6)) * 0.5 : 1);
    if (this.ttl <= 0) {
      this.destroy();
      return;
    }
    const p = this.host.player;
    if (p.dead) return;
    const d = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);
    const magnet = 92 * p.pickupRangeMult;
    if (d < magnet) {
      const angle = Math.atan2(p.y - this.y, p.x - this.x);
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(Math.cos(angle) * 250, Math.sin(angle) * 250);
    }
    if (d < 22) this.collect();
  }

  private collect(): void {
    if (this.collecting) return;
    this.collecting = true;
    const p = this.host.player;
    if (this.kind === 'gold') {
      p.addGold(this.value);
      this.host.audio.play('coin');
      this.host.floatText(this.x, this.y - 16, `+${this.value}`, '#f0c34d');
    } else if (this.kind === 'energy') {
      p.addEnergy(this.value);
      this.host.audio.play('pickup');
      this.host.floatText(this.x, this.y - 16, `+${this.value} 能量`, '#6cc9e8');
    } else if (this.kind === 'key') {
      p.addKey(this.value);
      this.host.audio.play('buy');
      this.host.floatText(this.x, this.y - 16, `+${this.value} 钥匙`, '#e8c46a');
    } else {
      p.heal(this.value);
    }
    this.destroy();
  }
}