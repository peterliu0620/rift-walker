import Phaser from 'phaser';
import { ensureSkillTextures } from './skillFx';
import type { SkillVfxEvent } from './skillVfxCommands';
import type { SkillVisualConfig } from './types';

type ImageMode = 0 | 1 | 2 | 3;
type TelegraphState = 0 | 1 | 2;

interface ImageVfx {
  image: Phaser.GameObjects.Image;
  active: boolean;
  age: number;
  delay: number;
  duration: number;
  mode: ImageMode;
  ease: 0 | 1 | 2;
  fade: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  alpha: number;
  rotation: number;
  spin: number;
}

class ImagePool {
  readonly items: ImageVfx[] = [];
  private readonly free: ImageVfx[] = [];
  live = 0;

  constructor(scene: Phaser.Scene, capacity: number, texture: string, depth: number) {
    for (let i = 0; i < capacity; i++) {
      const image = scene.add.image(0, 0, texture).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
      image.setActive(false).setVisible(false).setAlpha(0);
      const item: ImageVfx = {
        image, active: false, age: 0, delay: 0, duration: 0, mode: 0, ease: 1, fade: 1,
        vx: 0, vy: 0, gravity: 0, drag: 0, sx: 1, sy: 1, ex: 1, ey: 1,
        alpha: 1, rotation: 0, spin: 0,
      };
      this.items.push(item);
      this.free.push(item);
    }
  }

  acquire(texture: string, x: number, y: number, color: number, duration: number,
    scale: number, depth: number, mode: ImageMode, alpha: number, delay: number): ImageVfx | null {
    const item = this.free.pop();
    if (!item) return null;
    item.active = true;
    item.age = 0;
    item.delay = delay;
    item.duration = Math.max(0.01, duration);
    item.mode = mode;
    item.ease = 1;
    item.fade = 1;
    item.vx = 0;
    item.vy = 0;
    item.gravity = 0;
    item.drag = 0;
    item.sx = scale;
    item.sy = scale;
    item.ex = scale;
    item.ey = scale;
    item.alpha = alpha;
    item.rotation = 0;
    item.spin = 0;
    item.image.setTexture(texture).setPosition(x, y).setTint(color).setDepth(depth)
      .setRotation(0).setScale(scale).setAlpha(delay > 0 ? 0 : alpha)
      .setActive(true).setVisible(delay <= 0);
    this.live++;
    return item;
  }

  release(item: ImageVfx): void {
    if (!item.active) return;
    item.active = false;
    item.image.setActive(false).setVisible(false).setAlpha(0);
    this.live--;
    this.free.push(item);
  }

  update(dt: number): void {
    for (const item of this.items) {
      if (!item.active) continue;
      item.age += dt;
      if (item.age < item.delay) continue;
      const t = Math.min(1, (item.age - item.delay) / item.duration);
      if (t >= 1) {
        this.release(item);
        continue;
      }
      const eased = item.ease === 1 ? 1 - (1 - t) * (1 - t) : item.ease === 2 ? t * t : t;
      if (item.mode !== 1) {
        const damping = Math.max(0, 1 - item.drag * dt);
        item.vx *= damping;
        item.vy = item.vy * damping + item.gravity * dt;
        item.image.x += item.vx * dt;
        item.image.y += item.vy * dt;
      }
      const sx = item.sx + (item.ex - item.sx) * eased;
      const sy = item.sy + (item.ey - item.sy) * eased;
      const alpha = item.alpha * Math.pow(1 - t, item.fade);
      item.image.setVisible(true).setPosition(item.image.x, item.image.y)
        .setScale(sx, sy).setRotation(item.rotation + item.spin * eased).setAlpha(alpha);
    }
  }

  clear(): void {
    for (const item of this.items) this.release(item);
  }

  releaseOldest(): boolean {
    let oldest: ImageVfx | null = null;
    for (const item of this.items) {
      if (item.active && (!oldest || item.age > oldest.age)) oldest = item;
    }
    if (!oldest) return false;
    this.release(oldest);
    return true;
  }

  destroy(): void {
    for (const item of this.items) item.image.destroy();
    this.items.length = 0;
    this.free.length = 0;
    this.live = 0;
  }
}

interface BoltVfx {
  graphics: Phaser.GameObjects.Graphics;
  active: boolean;
  age: number;
  duration: number;
}

interface TelegraphVfx {
  image: Phaser.GameObjects.Image;
  state: TelegraphState;
  age: number;
  cooldown: number;
  x: number;
  y: number;
  radius: number;
  color: number;
  heavy: boolean;
}

const finite = (value: number | undefined, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export class SkillVfxDirector {
  private readonly sparks: ImagePool;
  private readonly rings: ImagePool;
  private readonly slashes: ImagePool;
  private readonly trails: ImagePool;
  private readonly bolts: BoltVfx[] = [];
  private readonly telegraphs: TelegraphVfx[] = [];
  private boltLive = 0;
  private telegraphLive = 0;
  private disposed = false;
  private casting = false;
  private castBudgetRemaining = 0;
  private readonly globalBudget: number;
  private visual: SkillVisualConfig = {
    rift: { enabled: true, intensity: 1 },
    element: { enabled: true, intensity: 1 },
    wuxia: { enabled: true, intensity: 1 },
  };

  constructor(private readonly scene: Phaser.Scene, mobile = false) {
    ensureSkillTextures(scene);
    this.globalBudget = mobile ? 90 : 160;
    this.sparks = new ImagePool(scene, 160, this.safeTexture('spark'), 54);
    this.rings = new ImagePool(scene, 40, this.safeTexture('skill-rune'), 50);
    this.slashes = new ImagePool(scene, 56, this.safeTexture('skill-wave'), 56);
    this.trails = new ImagePool(scene, 48, this.safeTexture('glow-soft'), 46);
    for (let i = 0; i < 12; i++) {
      const graphics = scene.add.graphics().setDepth(58).setBlendMode(Phaser.BlendModes.ADD);
      graphics.setActive(false).setVisible(false);
      this.bolts.push({ graphics, active: false, age: 0, duration: 0.2 });
    }
    for (let i = 0; i < 10; i++) {
      const image = scene.add.image(0, 0, this.safeTexture('skill-rune')).setDepth(14)
        .setBlendMode(Phaser.BlendModes.ADD);
      image.setActive(false).setVisible(false);
      this.telegraphs.push({
        image, state: 0, age: 0, cooldown: 0, x: 0, y: 0, radius: 0, color: 0xffffff, heavy: false,
      });
    }
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.dispose, this);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.dispose, this);
  }

  get activeCount(): number {
    if (this.disposed) return 0;
    return this.sparks.live + this.rings.live + this.slashes.live + this.trails.live
      + this.boltLive + this.telegraphLive;
  }

  trail(x: number, y: number, texture: string, color: number, scale: number, rotation: number): void {
    const item = this.launch(this.trails, texture, x, y, color, 0.19, scale * 0.72, 47, 3, 0.32);
    if (!item) return;
    item.sx = scale * 0.72;
    item.sy = scale * 0.72;
    item.ex = item.sx * 0.4;
    item.ey = item.sy * 0.4;
    item.rotation = rotation;
    item.image.setScale(item.sx, item.sy).setRotation(rotation);
  }

  handle(event: SkillVfxEvent): void {
    if (this.disposed || !event) return;
    if (event.visual) this.visual = event.visual;
    if (event.type === 'cast-start') {
      this.casting = true;
      this.enforceBudget(48);
    }
    switch (event.type) {
      case 'cast-start': this.castStart(event); break;
      case 'stage-start': this.stageStart(event); break;
      case 'projectile-fire': this.projectileFire(event); break;
      case 'impact': this.impact(event); break;
      case 'move': this.move(event); break;
      case 'echo': this.echo(event); break;
      case 'utility': this.utility(event); break;
      case 'chain': this.chain(event); break;
      case 'meteor-warning': this.meteorWarning(event); break;
      case 'meteor-impact': this.meteorImpactEvent(event); break;
      case 'sequence-end': this.sequenceEnd(event); break;
      case 'sequence-cancel': this.sequenceCancel(event); break;
    }
    if (event.type === 'sequence-end' || event.type === 'sequence-cancel') {
      this.castBudgetRemaining = event.type === 'sequence-end' ? 0.65 : 0.35;
    }
  }

  update(dt: number): void {
    if (this.disposed || !Number.isFinite(dt) || dt <= 0) return;
    const step = Math.min(dt, 0.1);
    this.sparks.update(step);
    this.rings.update(step);
    this.slashes.update(step);
    this.trails.update(step);
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.age += step;
      const t = bolt.age / bolt.duration;
      if (t >= 1) {
        this.releaseBolt(bolt);
      } else {
        bolt.graphics.setAlpha((1 - t) * (0.72 + Math.sin(bolt.age * 95) * 0.28));
      }
    }
    this.updateTelegraphs(step);
    if (this.castBudgetRemaining > 0) {
      this.castBudgetRemaining = Math.max(0, this.castBudgetRemaining - step);
      this.casting = this.castBudgetRemaining > 0;
    }
  }

  clear(): void {
    if (this.disposed) return;
    this.casting = false;
    this.castBudgetRemaining = 0;
    this.sparks.clear();
    this.rings.clear();
    this.slashes.clear();
    this.trails.clear();
    for (const bolt of this.bolts) this.releaseBolt(bolt);
    this.clearTelegraphs();
  }

  destroy(): void {
    this.dispose();
  }

  private dispose(): void {
    if (this.disposed) return;
    this.clear();
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.dispose, this);
    this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.dispose, this);
    this.sparks.destroy();
    this.rings.destroy();
    this.slashes.destroy();
    this.trails.destroy();
    for (const bolt of this.bolts) bolt.graphics.destroy();
    for (const telegraph of this.telegraphs) telegraph.image.destroy();
    this.bolts.length = 0;
    this.telegraphs.length = 0;
    this.disposed = true;
  }

  private safeTexture(key: string): string {
    if (this.scene.textures.exists(key)) return key;
    if (this.scene.textures.exists('glow-soft')) return 'glow-soft';
    return 'spark';
  }

  private enforceBudget(limit: number): boolean {
    while (this.activeCount >= limit) {
      if (this.sparks.releaseOldest() || this.rings.releaseOldest()
        || this.slashes.releaseOldest() || this.trails.releaseOldest()) continue;
      const bolt = this.bolts.find((candidate) => candidate.active);
      if (bolt) {
        this.releaseBolt(bolt);
        continue;
      }
      const telegraph = this.telegraphs.find((candidate) => candidate.state === 2);
      if (telegraph) {
        telegraph.state = 0;
        continue;
      }
      return false;
    }
    return true;
  }

  private launch(pool: ImagePool, key: string, x: number, y: number, color: number,
    duration: number, scale: number, depth: number, mode: ImageMode, alpha = 1, delay = 0): ImageVfx | null {
    if (!this.enforceBudget(this.casting ? 48 : this.globalBudget)) return null;
    return pool.acquire(this.safeTexture(key), x, y, color, duration, scale, depth, mode, alpha, delay);
  }

  private spark(x: number, y: number, color: number, angle: number, speed: number,
    size: number, duration: number, gravity = 150, stretch = 1, delay = 0): void {
    if (!this.visual.element.enabled) return;
    const item = this.launch(this.sparks, 'spark', x, y, color, duration, size, 54, 0, 0.95, delay);
    if (!item) return;
    item.vx = Math.cos(angle) * speed;
    item.vy = Math.sin(angle) * speed;
    item.gravity = gravity;
    item.drag = 1.8;
    item.sx = size * 0.7;
    item.sy = size * stretch;
    item.ex = size * 0.18;
    item.ey = size * stretch * 0.35;
    item.rotation = angle;
    item.image.setScale(item.sx, item.sy).setRotation(angle);
  }

  private burst(x: number, y: number, color: number, count: number, speed: number,
    angle?: number, spread = Math.PI * 2, gravity = 150, stretch = 1): void {
    if (!this.visual.element.enabled) return;
    const density = 0.7 + this.visual.element.intensity * 0.2;
    const n = clamp(Math.round(finite(count, 6) * density), 0, 40);
    const base = angle ?? 0;
    for (let i = 0; i < n; i++) {
      const a = base + (Math.random() - 0.5) * spread;
      this.spark(x, y, i % 5 === 0 ? 0xffffff : color, a,
        speed * (0.55 + Math.random() * 0.65), 0.55 + Math.random() * 0.85,
        0.18 + Math.random() * 0.2, gravity, stretch);
    }
  }

  private ring(x: number, y: number, color: number, radius: number, duration = 0.3,
    alpha = 0.8, spin = 0, delay = 0, inward = false): void {
    if (!this.visual.rift.enabled) return;
    const scale = Math.max(0.03, radius / 46);
    const item = this.launch(this.rings, 'skill-rune', x, y, color, duration, scale, 50, 1,
      alpha * (0.7 + this.visual.rift.intensity * 0.15), delay);
    if (!item) return;
    item.sx = inward ? scale : scale * 0.22;
    item.sy = item.sx;
    item.ex = inward ? scale * 0.12 : scale;
    item.ey = item.ex;
    item.spin = spin;
    item.image.setScale(item.sx);
  }

  private slash(x: number, y: number, color: number, angle: number, radius: number,
    duration = 0.22, alpha = 0.9, delay = 0, heavy = false): void {
    if (!this.visual.wuxia.enabled) return;
    const scale = Math.max(0.2, radius / 17);
    const item = this.launch(this.slashes, 'skill-wave', x, y, color, duration, scale, 56, 2,
      alpha * (0.7 + this.visual.wuxia.intensity * 0.15), delay);
    if (!item) return;
    item.sx = scale * 0.7;
    item.sy = scale * (heavy ? 1.3 : 1);
    item.ex = scale * 1.08;
    item.ey = item.sy;
    item.vx = Math.cos(angle) * 28;
    item.vy = Math.sin(angle) * 28;
    item.rotation = angle;
    item.spin = heavy ? 0.08 : 0.03;
    item.image.setScale(item.sx, item.sy).setRotation(angle);
  }

  private wind(x: number, y: number, color: number, angle: number, scale = 1,
    duration = 0.28, delay = 0): void {
    if (!this.visual.wuxia.enabled) return;
    const item = this.launch(this.slashes, 'skill-wind', x, y, color, duration, scale, 55, 2, 0.72, delay);
    if (!item) return;
    item.sx = scale * 0.7;
    item.sy = scale;
    item.ex = scale * 1.18;
    item.ey = scale;
    item.vx = Math.cos(angle) * 210;
    item.vy = Math.sin(angle) * 210;
    item.rotation = angle;
    item.image.setScale(item.sx, item.sy).setRotation(angle);
  }

  private flash(x: number, y: number, color: number, radius: number, duration = 0.2, delay = 0): void {
    if (!this.visual.element.enabled) return;
    const scale = Math.max(0.02, radius / 48);
    const item = this.launch(this.slashes, 'glow-soft', x, y, color, duration, scale, 53, 1, 0.72, delay);
    if (!item) return;
    item.sx = scale * 0.25;
    item.sy = item.sx;
    item.ex = scale;
    item.ey = scale;
    item.fade = 2;
    item.image.setScale(item.sx);
  }

  private afterimage(x: number, y: number, color: number, angle: number,
    duration = 0.28, delay = 0, scale = 1): void {
    if (!this.visual.wuxia.enabled) return;
    const item = this.launch(this.trails, 'glow-soft', x, y, color, duration, 0.5 * scale, 44, 3, 0.34, delay);
    if (!item) return;
    item.sx = 0.42 * scale;
    item.sy = 0.72 * scale;
    item.ex = item.sx * 1.2;
    item.ey = item.sy * 0.7;
    item.vx = -Math.cos(angle) * 10;
    item.vy = -Math.sin(angle) * 10;
    item.fade = 1.5;
    item.image.setScale(item.sx, item.sy);
  }

  private eventAngle(event: SkillVfxEvent): number {
    return finite(event.angle, 0);
  }

  private accent(event: SkillVfxEvent): number {
    return event.crit ? 0xfff1a8 : event.color;
  }

  private stageStart(event: SkillVfxEvent): void {
    const utility = event.action === 'utility';
    const radius = utility ? 42 : event.action === 'echo' ? 34 : 26;
    this.ring(event.x, event.y, event.color, radius, utility ? 0.42 : 0.26, 0.62,
      event.action === 'echo' ? 2.4 : 1.2);
    if (utility) this.flash(event.x, event.y - 8, event.color, 30, 0.3);
  }

  private castStart(event: SkillVfxEvent): void {
    const angle = this.eventAngle(event);
    const heavy = event.heavy === true;
    const color = this.accent(event);
    const reach = heavy ? 100 : 74;
    this.slash(event.x, event.y, color, angle, reach, heavy ? 0.3 : 0.22, 0.92, 0, heavy);
    this.wind(event.x - Math.cos(angle) * 22, event.y - Math.sin(angle) * 22,
      event.color, angle, heavy ? 1.35 : 1, heavy ? 0.34 : 0.26);
    this.ring(event.x, event.y, event.color, heavy ? 34 : 25, 0.28, 0.66, 1.5);
    this.flash(event.x + Math.cos(angle) * 24, event.y + Math.sin(angle) * 24, color, 22, 0.18);
    this.burst(event.x + Math.cos(angle) * 30, event.y + Math.sin(angle) * 30,
      color, heavy ? 11 : event.crit ? 9 : 6, heavy ? 150 : 110, angle, 1.1);
    if (event.crit) this.slash(event.x, event.y, 0xffffff, angle, reach * 0.86, 0.2, 0.72, 0.045);
  }

  private projectileFire(event: SkillVfxEvent): void {
    const angle = this.eventAngle(event);
    const heavy = event.heavy === true;
    const color = this.accent(event);
    const radius = finite(event.radius, 0);
    if (radius > 0) {
      this.ring(event.x, event.y, color, radius * (heavy ? 1.15 : 1), heavy ? 0.42 : 0.32, 0.88, 1.8);
      this.flash(event.x, event.y, color, radius * 0.62, 0.24);
      this.burst(event.x, event.y, color, heavy ? 26 : event.crit ? 20 : 14, radius * 2.6);
      for (let i = 0; i < 4; i++) {
        this.slash(event.x, event.y, color, i * Math.PI / 2, radius * 0.82,
          0.3, 0.62, i * 0.025, heavy);
      }
      if (heavy || event.crit) this.ring(event.x, event.y, 0xffffff, radius * 0.72, 0.28, 0.6, -2, 0.05);
      return;
    }
    this.flash(event.x, event.y, color, heavy ? 28 : 18, 0.16);
    this.wind(event.x - Math.cos(angle) * 12, event.y - Math.sin(angle) * 12,
      event.color, angle, heavy ? 1.2 : 0.85, 0.2);
    if (this.visual.element.enabled) {
      const tracer = this.launch(this.trails, 'bullet-pellet', event.x, event.y, color,
        heavy ? 0.2 : 0.14, heavy ? 1.25 : 0.8, 52, 2, 0.9);
      if (tracer) {
        tracer.vx = Math.cos(angle) * (heavy ? 460 : 380);
        tracer.vy = Math.sin(angle) * (heavy ? 460 : 380);
        tracer.sy *= 2.2;
        tracer.ex = tracer.sx * 0.25;
        tracer.ey = tracer.sy * 0.25;
        tracer.image.setScale(tracer.sx, tracer.sy).setRotation(angle);
      }
    }
    this.burst(event.x, event.y, color, heavy ? 7 : 4, 105, angle, 0.85, 40);
    if (event.crit) this.ring(event.x, event.y, 0xffffff, 20, 0.2, 0.7, 2);
  }

  private impact(event: SkillVfxEvent): void {
    const heavy = event.heavy === true;
    const color = this.accent(event);
    const radius = finite(event.radius, heavy ? 44 : 30);
    const angle = event.angle === undefined ? undefined : this.eventAngle(event);
    this.ring(event.x, event.y, color, radius, heavy ? 0.4 : 0.3, 0.9, heavy ? 2.8 : 1.6);
    this.flash(event.x, event.y, color, radius * 0.72, heavy ? 0.26 : 0.2);
    const elementCount = event.element === 'fire' || event.element === 'lightning' ? 4 : 0;
    this.burst(event.x, event.y, color, (heavy ? 18 : event.crit ? 15 : 10) + elementCount,
      radius * 3.1, angle, angle === undefined ? Math.PI * 2 : 1.8,
      event.element === 'fire' ? -45 : 160, event.element === 'ice' ? 2.4 : 1);
    if (angle !== undefined) this.slash(event.x, event.y, color, angle, radius * 1.35, 0.24, 0.76, 0, heavy);
    if (heavy || event.crit || event.element === 'ice' || event.element === 'ward') {
      this.ring(event.x, event.y, event.crit ? 0xffffff : event.color,
        radius * 0.7, 0.32, 0.62, -2.2, 0.045);
    }
  }

  private move(event: SkillVfxEvent): void {
    const angle = this.eventAngle(event);
    const distance = clamp(finite(event.radius, 100), 24, 360);
    const count = clamp(Math.round(finite(event.count, 6)), 4, 8);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (let i = 0; i < count; i++) {
      const t = (i + 1) / (count + 1);
      this.afterimage(event.x + dx * distance * t, event.y + dy * distance * t,
        event.color, angle, 0.25 + i * 0.015, i * 0.012, 1 - i * 0.035);
    }
    for (let i = 0; i < 3; i++) {
      const t = i / 3;
      this.wind(event.x + dx * distance * t - dy * (i - 1) * 9,
        event.y + dy * distance * t + dx * (i - 1) * 9,
        event.color, angle, 1.05 - i * 0.12, 0.3, i * 0.025);
    }
    this.ring(event.x + dx * distance, event.y + dy * distance, event.color, 22, 0.26, 0.6, 1.8);
    this.burst(event.x + dx * distance, event.y + dy * distance, event.color, 5, 75, angle, 1.4, 40);
  }

  private echo(event: SkillVfxEvent): void {
    const angle = this.eventAngle(event);
    for (let i = 0; i < 3; i++) {
      this.slash(event.x, event.y, i === 2 ? this.accent(event) : event.color,
        angle + (i - 1) * 0.14, 70 - i * 5, 0.26, 0.82 - i * 0.16, i * 0.045);
      this.afterimage(event.x - Math.cos(angle) * i * 13, event.y - Math.sin(angle) * i * 13,
        event.color, angle, 0.3, i * 0.04, 0.9 - i * 0.1);
    }
    this.ring(event.x, event.y, event.color, 36, 0.34, 0.68, -2.4);
    this.burst(event.x, event.y, this.accent(event), event.crit ? 10 : 6, 105, angle, 1.7);
  }

  private utility(event: SkillVfxEvent): void {
    const ward = event.element === 'ward';
    this.ring(event.x, event.y, event.color, ward ? 54 : 40, 0.48, 0.78, ward ? 2.8 : 1.4);
    this.flash(event.x, event.y - 10, event.color, ward ? 42 : 30, 0.36);
    const count = clamp(Math.round(finite(event.count, 4)), 3, 10);
    for (let i = 0; i < count; i++) {
      this.spark(event.x + (Math.random() - 0.5) * 22, event.y + (Math.random() - 0.5) * 10,
        i % 3 === 0 ? 0xffffff : event.color, -Math.PI / 2 + (Math.random() - 0.5) * 0.9,
        45 + Math.random() * 65, 0.65 + Math.random() * 0.5, 0.35 + Math.random() * 0.18,
        -25, 1.5, i * 0.018);
    }
    if (ward) this.ring(event.x, event.y, 0xffffff, 42, 0.4, 0.52, -2, 0.08);
  }

  private chain(event: SkillVfxEvent): void {
    if (!this.visual.element.enabled) return;
    const points = event.points;
    if (!points || points.length === 0) {
      this.ring(event.x, event.y, event.color, 20, 0.24, 0.65, 2);
      return;
    }
    if (!this.enforceBudget(this.casting ? 48 : this.globalBudget)) return;
    const bolt = this.bolts.find((candidate) => !candidate.active);
    if (bolt) {
      bolt.active = true;
      bolt.age = 0;
      bolt.duration = event.crit ? 0.24 : 0.19;
      this.boltLive++;
      const graphics = bolt.graphics;
      const count = Math.min(points.length, 16);
      graphics.clear().setActive(true).setVisible(true).setAlpha(1);
      graphics.lineStyle(5, event.color, 0.32);
      this.drawBoltPath(graphics, event.x, event.y, points, count, 8);
      graphics.lineStyle(1.4, event.crit ? 0xffffff : event.color, 0.95);
      this.drawBoltPath(graphics, event.x, event.y, points, count, 3);
      for (let i = 0; i < count; i++) {
        const point = points[i];
        if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
        this.ring(point.x, point.y, this.accent(event), 13, 0.24, 0.72, 2.4);
        this.burst(point.x, point.y, event.color, event.crit ? 3 : 2, 70, undefined, Math.PI * 2, 90);
      }
    }
  }

  private drawBoltPath(graphics: Phaser.GameObjects.Graphics, x: number, y: number,
    points: NonNullable<SkillVfxEvent['points']>, count: number, jitterScale: number): void {
    graphics.beginPath();
    graphics.moveTo(x, y);
    for (let i = 0; i < count; i++) {
      const point = points[i];
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
      for (let j = 1; j <= 4; j++) {
        const t = j / 4;
        const jitter = j === 4 ? 0 : (Math.random() - 0.5) * jitterScale;
        const dx = point.x - x;
        const dy = point.y - y;
        const length = Math.max(1, Math.hypot(dx, dy));
        graphics.lineTo(x + dx * t - dy / length * jitter, y + dy * t + dx / length * jitter);
      }
      x = point.x;
      y = point.y;
    }
    graphics.strokePath();
  }

  private meteorWarning(event: SkillVfxEvent): void {
    if (!this.visual.rift.enabled) return;
    if (!this.enforceBudget(this.casting ? 48 : this.globalBudget)) return;
    const telegraph = this.telegraphs.find((candidate) => candidate.state === 0);
    if (!telegraph) return;
    const radius = clamp(finite(event.radius, 54), 16, 180);
    telegraph.state = 1;
    telegraph.age = 0;
    telegraph.cooldown = 0;
    telegraph.x = event.x;
    telegraph.y = event.y;
    telegraph.radius = radius;
    telegraph.color = event.color;
    telegraph.heavy = event.heavy === true;
    const scale = radius / 46;
    telegraph.image.setTexture(this.safeTexture('skill-rune')).setPosition(event.x, event.y)
      .setTint(event.color).setScale(scale, scale * 0.38).setRotation(0).setAlpha(0.72)
      .setActive(true).setVisible(true);
    this.telegraphLive++;
    if (this.visual.element.enabled) {
      const streak = this.launch(this.trails, 'glow-soft', event.x, event.y - 155,
        event.color, 0.33, 0.75, 45, 2, 0.8);
      if (streak) {
        streak.vy = 520;
        streak.sy = 1.5;
        streak.ey = 0.45;
        streak.ex = 0.35;
        streak.image.setScale(0.35, 1.5);
      }
      const core = this.launch(this.trails, 'bullet-pellet', event.x, event.y - 168,
        this.accent(event), 0.3, 1.25, 57, 2, 0.95);
      if (core) {
        core.vy = 610;
        core.ex = 0.55;
        core.ey = 0.55;
      }
    }
  }

  private meteorImpactEvent(event: SkillVfxEvent): void {
    const radius = finite(event.radius, 54);
    let match: TelegraphVfx | null = null;
    let nearest = Infinity;
    for (const telegraph of this.telegraphs) {
      if (telegraph.state !== 1) continue;
      const distance = Math.hypot(telegraph.x - event.x, telegraph.y - event.y);
      if (distance <= Math.max(24, radius * 0.3) && distance < nearest) {
        match = telegraph;
        nearest = distance;
      }
    }
    if (match) {
      match.state = 2;
      match.cooldown = 0.14;
      match.image.setActive(false).setVisible(false).setAlpha(0);
      this.telegraphLive--;
      this.meteorImpact(match.x, match.y, match.radius, match.color, match.heavy, event.crit === true);
      return;
    }
    for (const telegraph of this.telegraphs) {
      if (telegraph.state === 2 && telegraph.cooldown > 0
        && Math.hypot(telegraph.x - event.x, telegraph.y - event.y) <= Math.max(24, radius * 0.3)) return;
    }
    this.meteorImpact(event.x, event.y, radius, this.accent(event), event.heavy === true, event.crit === true);
  }

  private meteorImpact(x: number, y: number, radius: number, color: number, heavy: boolean, crit: boolean): void {
    const r = clamp(radius, 16, 180) * (heavy ? 1.15 : 1);
    this.ring(x, y, color, r, heavy ? 0.48 : 0.38, 0.95, 2.2);
    this.flash(x, y, color, r * 0.8, heavy ? 0.32 : 0.25);
    this.burst(x, y, color, heavy ? 30 : crit ? 26 : 20, r * 3.2, undefined, Math.PI * 2, 190);
    for (let i = 0; i < 4; i++) {
      this.slash(x, y, color, i * Math.PI / 2 + Math.PI / 4, r * 0.9, 0.32, 0.68, i * 0.02, heavy);
    }
    if (heavy || crit) this.ring(x, y, 0xffffff, r * 0.76, 0.36, 0.7, -2.6, 0.055);
  }

  private sequenceEnd(event: SkillVfxEvent): void {
    this.ring(event.x, event.y, event.color, 32, 0.4, 0.65, 1.8);
    this.flash(event.x, event.y - 8, event.color, 26, 0.28);
    this.burst(event.x, event.y - 12, event.color, 5, 70, -Math.PI / 2, 1.2, -20);
  }

  private sequenceCancel(event: SkillVfxEvent): void {
    if (event.count === 0) {
      this.clear();
      return;
    }
    this.clearTelegraphs();
    this.ring(event.x, event.y, event.color, 38, 0.24, 0.7, -2, 0, true);
    this.burst(event.x, event.y, event.color, 8, 105);
  }

  private releaseBolt(bolt: BoltVfx): void {
    if (!bolt.active) return;
    bolt.active = false;
    bolt.graphics.clear().setActive(false).setVisible(false).setAlpha(0);
    this.boltLive--;
  }

  private updateTelegraphs(dt: number): void {
    for (const telegraph of this.telegraphs) {
      if (telegraph.state === 1) {
        telegraph.age += dt;
        const progress = clamp(telegraph.age / 0.35, 0, 1);
        const pulse = 1 + Math.sin(telegraph.age * 38) * 0.055;
        const scale = telegraph.radius / 46 * pulse;
        telegraph.image.setScale(scale, scale * 0.38).setRotation(telegraph.age * 1.8)
          .setAlpha(0.58 + progress * 0.38);
        if (telegraph.age >= 0.35) {
          telegraph.state = 2;
          telegraph.cooldown = 0.14;
          telegraph.image.setActive(false).setVisible(false).setAlpha(0);
          this.telegraphLive--;
          this.meteorImpact(telegraph.x, telegraph.y, telegraph.radius,
            telegraph.color, telegraph.heavy, false);
        }
      } else if (telegraph.state === 2) {
        telegraph.cooldown -= dt;
        if (telegraph.cooldown <= 0) telegraph.state = 0;
      }
    }
  }

  private clearTelegraphs(): void {
    for (const telegraph of this.telegraphs) {
      telegraph.state = 0;
      telegraph.age = 0;
      telegraph.cooldown = 0;
      telegraph.image.setActive(false).setVisible(false).setAlpha(0);
    }
    this.telegraphLive = 0;
  }
}
