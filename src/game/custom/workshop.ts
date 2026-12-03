import type Phaser from 'phaser';
import './workshop.css';
import type { LoadoutDef, LoadoutState, PixelAvatar, ResolvedLoadout, ResolvedSkillSequence, SkillDebugState, SkillDef, SkillDefV2, SkillStage, SkillStageAction, SkillVisualConfig, SkillVisualLayer } from './types';
import type { BulletConfig } from '../entities/Bullet';
import type { Player } from '../entities/Player';
import type { SkillHost } from './skillStageExecutor';
import { SkillRuntime } from './skillRuntime';
import type { SkillVfxEvent } from './skillVfxCommands';
import type { PixelSettings } from './avatarForge';
import { AVATAR_H, AVATAR_MASTER_HEIGHT, AVATAR_MASTER_WIDTH, AVATAR_W, autoCropRect, forgeAvatar } from './avatarForge';
import type { CharacterBlueprint, CharacterOverrides, FaceExpression } from './characterBlueprint';
import type { CharacterRecognition } from './landmarks';
import { recognizeLandmarks, warmupLandmarks } from './landmarks';
import { loadPhoto as loadPhotoFile, manualMask, segmentPhoto } from './segmenter';
import {
  MAX_AVATARS,
  MAX_SKILLS_PER_KIND,
  ensureAvatarTextures,
  loadAvatars,
  loadLoadoutState,
  loadSkills,
  newId,
  renderAvatarMasterToCanvas,
  renderAvatarToCanvas,
  saveAvatars,
  saveLoadoutState,
  saveSkills,
} from './customStore';
import {
  BUILTIN_SKILLS,
  COOLDOWN_TIERS,
  SKILL_CARRIERS,
  SKILL_MODULES,
  carrierDef,
  defaultSkillName,
  findSkillDef,
  moduleDef,
  skillBudget,
  skillCost,
  skillSummary,
} from './skills';
import { resolveSkill, resolveStageStats, validateSkill } from './skillResolver';

type WorkshopTab = 'avatar' | 'skill' | 'loadout';

let activeWorkshop: Workshop | null = null;

export function openWorkshop(scene: Phaser.Scene, onChange: () => void): void {
  if (activeWorkshop) {
    activeWorkshop.focus();
    return;
  }
  activeWorkshop = new Workshop(scene, onChange);
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label: string, className = 'ww-btn'): HTMLButtonElement {
  const node = el('button', className, label);
  node.type = 'button';
  return node;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const ACTION_NAMES: Record<SkillStageAction, string> = {
  attack: '攻击',
  move: '位移',
  echo: '回响',
  utility: '续航',
};
const STYLE_NAMES: Record<string, string> = {
  direct: '直线穿透', area: '近身范围', explosive: '投射爆炸', chain: '连锁闪电', meteor: '延迟坠落', fan: '扇形多刃',
};
const VISUAL_NAMES: Array<{ id: keyof SkillVisualConfig; name: string; desc: string }> = [
  { id: 'rift', name: '裂隙层', desc: '空间法阵、锚点与折跃残响' },
  { id: 'element', name: '元素层', desc: '载体亮核、元素光焰与命中余波' },
  { id: 'wuxia', name: '武侠层', desc: '像素刀光、起手与位移残影' },
];

export function cloneSkillVisual(visual: SkillVisualConfig): SkillVisualConfig {
  return {
    rift: { ...visual.rift },
    element: { ...visual.element },
    wuxia: { ...visual.wuxia },
  };
}

export function cloneSkillStages(stages: SkillStage[], freshIds = false): SkillStage[] {
  const used = new Set<string>();
  return stages.map((stage, index) => {
    let id = freshIds ? `draft-stage-${newId('stage')}` : stage.id;
    while (used.has(id)) id = `stage-${index + 1}-${newId('copy')}`;
    used.add(id);
    return {
      id,
      action: stage.action,
      delay: index === 0 ? 0 : Number((Math.round(clamp(Number(stage.delay) || 0, 0, 0.6) / 0.06) * 0.06).toFixed(2)),
      modules: [...stage.modules],
      ...(stage.distanceBonus !== undefined ? { distanceBonus: clamp(Number(stage.distanceBonus) || 0, 0, 50) } : {}),
    };
  });
}

export function defaultSkillStages(): SkillStage[] {
  return cloneSkillStages([
    { id: 'draft-stage-1', action: 'utility', delay: 0, modules: ['haste'] },
    { id: 'draft-stage-2', action: 'move', delay: 0, modules: ['step'] },
    { id: 'draft-stage-3', action: 'attack', delay: 0, modules: [] },
  ]);
}

export function defaultSkillVisual(): SkillVisualConfig {
  return {
    rift: { enabled: true, intensity: 1 },
    element: { enabled: true, intensity: 1 },
    wuxia: { enabled: true, intensity: 1 },
  };
}

function rgba(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.replace('#', ''), 16) || 0x7fe4d5;
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

function canvasButton(label: string, title: string, className = 'ww-btn small'): HTMLButtonElement {
  const node = button(label, className);
  node.title = title;
  node.setAttribute('aria-label', title);
  return node;
}

function installWorkshopStyles(): void {
  if (document.getElementById('ww-skill-sequence-style')) return;
  const style = el('style');
  style.id = 'ww-skill-sequence-style';
  style.textContent = `
    .ww-skill-editor{display:grid;grid-template-columns:minmax(0,.88fr) minmax(0,1.12fr) minmax(0,1fr);gap:12px;align-items:start}
    .ww-skill-editor>.ww-card{min-width:0}
    .ww-skill-preview{order:0}
    .ww-skill-timeline{display:flex;flex-direction:column;gap:7px;margin-top:9px}
    .ww-skill-stage{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;padding:9px;background:#090c15;border:1px solid rgba(96,104,134,.42);cursor:pointer;touch-action:pan-y}
    .ww-skill-stage.is-on{border-color:#7fe4d5;box-shadow:inset 3px 0 #7fe4d5;background:#0d1820}
    .ww-skill-stage.is-dragging{opacity:.45}
    .ww-skill-stage.is-invalid{border-left-color:#ff8a7a}
    .ww-skill-stage-index{width:28px;height:28px;display:grid;place-items:center;background:#182237;color:#b9a6ff;font-size:12px}
    .ww-skill-stage.is-on .ww-skill-stage-index{background:#7fe4d5;color:#07110f}
    .ww-skill-stage-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:#eef2ff}
    .ww-skill-stage-head b{font-size:12px}
    .ww-skill-stage-head span{font-size:9px;color:#8d93ab}
    .ww-skill-stage-sub{margin-top:4px;font-size:9px;line-height:1.5;color:#7d849c;overflow-wrap:anywhere}
    .ww-skill-stage-tools{display:flex;gap:4px;flex-wrap:wrap;margin-top:7px}
    .ww-skill-stage-tools button{min-height:32px}
    .ww-skill-delay{display:flex;align-items:center;gap:6px;margin-top:7px;color:#8d93ab;font-size:10px}
    .ww-skill-delay input{min-width:45px;flex:1;accent-color:#7fe4d5}
    .ww-skill-delay output{min-width:48px;text-align:right;color:#dfe9ff;font-variant-numeric:tabular-nums}
    .ww-skill-preview-canvas{display:block;width:100%;height:auto;aspect-ratio:16/9;background:#0b1018;border:1px solid rgba(127,228,213,.28);image-rendering:auto}
    .ww-skill-preview-meta{display:flex;gap:5px;flex-wrap:wrap;margin-top:7px}
    .ww-skill-stat-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:8px}
    .ww-skill-stat{padding:6px;background:#090c15;border:1px solid rgba(96,104,134,.25);font-size:9px;color:#7d849c}
    .ww-skill-stat b{display:block;margin-top:2px;color:#dfe9ff;font-size:12px;font-weight:500}
    .ww-skill-errors{margin:8px 0 0;padding:0;list-style:none;font-size:10px;line-height:1.55;color:#ff8a7a}
    .ww-skill-errors li+li{margin-top:3px}
    .ww-skill-visual-layer{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px;padding:7px 0;border-bottom:1px solid rgba(96,104,134,.2)}
    .ww-skill-visual-layer:last-child{border-bottom:0}
    .ww-skill-visual-layer select{width:82px;padding:4px;background:#080a12;color:#dfe9ff;border:1px solid rgba(96,104,134,.45);font-size:10px}
    .ww-skill-filters{display:flex;gap:6px;flex-wrap:wrap;margin:9px 0}
    .ww-skill-filters select{flex:1;min-width:90px;padding:6px;background:#080a12;color:#dfe9ff;border:1px solid rgba(96,104,134,.45);font-size:10px}
    .ww-skill-catalog{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;max-height:330px;overflow:auto;margin-top:8px;padding-right:3px}
    .ww-skill-catalog .ww-saved{align-items:flex-start}
    .ww-skill-mini{display:flex;gap:3px;align-items:center;margin-top:5px;flex-wrap:wrap}
    .ww-skill-mini span{padding:2px 4px;background:#151c2b;border-left:2px solid var(--carrier,#7fe4d5);font-size:8px;color:#a8b2ca}
    .ww-skill-slots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}
    .ww-skill-slot{padding:7px;background:#090c15;border:1px dashed rgba(96,104,134,.35);font-size:10px;color:#6f7690}
    .ww-skill-slot.is-filled{border-style:solid;color:#dfe9ff}
    .ww-skill-footer-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
    .ww-skill-footer-actions button{min-height:38px}
    @media(max-width:1050px){.ww-skill-editor{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.ww-skill-preview{grid-column:1/-1;order:-1}.ww-skill-preview-canvas{max-height:330px}}
    @media(max-width:650px){.ww-skill-editor{grid-template-columns:1fr}.ww-skill-preview{grid-column:auto}.ww-skill-catalog,.ww-skill-slots{grid-template-columns:1fr}.ww-skill-stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.ww-skill-stage-tools button{min-height:44px}.ww-skill-editor .ww-btn,.ww-skill-editor .ww-module,.ww-skill-editor select{min-height:44px}.ww-skill-stage{cursor:default}}
  `;
  document.head.append(style);
}

type PreviewLayer = 'rift' | 'element' | 'wuxia' | 'neutral';
type PreviewEffectKind = 'ring' | 'flash' | 'particle' | 'slash' | 'wind' | 'afterimage' | 'bolt';

interface PreviewPoint { x: number; y: number }
interface PreviewTarget extends PreviewPoint {
  id: number;
  radius: number;
  flash: number;
  status: string;
  statusTime: number;
}
interface PreviewEffect {
  kind: PreviewEffectKind;
  layer: PreviewLayer;
  x: number; y: number;
  vx: number; vy: number;
  age: number; delay: number; duration: number;
  color: number; radius: number; size: number;
  angle: number; alpha: number; gravity: number;
  points?: PreviewPoint[];
}
interface PreviewProjectile {
  config: BulletConfig;
  x: number; y: number;
  life: number;
  pierce: number;
  trailTimer: number;
  stageIndex: number;
  hit: Set<number>;
}
interface PreviewMeteor extends PreviewPoint {
  radius: number;
  color: number;
  age: number;
  delay: number;
  heavy: boolean;
}
interface PreviewFloat extends PreviewPoint { text: string; color: string; age: number; big: boolean }

const PREVIEW_FIXED_STEP = 1 / 120;
const PREVIEW_ORIGIN = { x: 230, y: 350 };

function colorHex(color: number): string {
  return `#${(color >>> 0).toString(16).padStart(6, '0')}`;
}

class PreviewPlayer {
  x = PREVIEW_ORIGIN.x;
  y = PREVIEW_ORIGIN.y;
  dead = false;
  hp = 10;
  maxHp = 10;
  shield = 3;
  maxShield = 6;
  energy = 8;
  maxEnergy = 12;
  haste = 1;
  hasteRemaining = 0;
  invulnerable = 0;
  flipX = false;
  readonly body = { reset: (x: number, y: number) => { this.x = x; this.y = y; } };

  setPosition(x: number, y: number): void { this.x = x; this.y = y; }
  setFlipX(value: boolean): void { this.flipX = value; }
  applySkillHaste(multiplier: number, duration: number): void { this.haste = multiplier; this.hasteRemaining = duration; }
  heal(amount: number): void { this.hp = Math.min(this.maxHp, this.hp + amount); }
  grantInvuln(duration: number): void { this.invulnerable = Math.max(this.invulnerable, duration); }
  addEnergy(amount: number): void { this.energy = Math.min(this.maxEnergy, this.energy + amount); }
}

class PreviewSkillHost implements SkillHost {
  readonly player = new PreviewPlayer() as Player & PreviewPlayer;
  readonly audio = { play: (_name: string, _rate?: number) => undefined };
  readonly targets: PreviewTarget[] = [
    { id: 0, x: 390, y: 355, radius: 24, flash: 0, status: '', statusTime: 0 },
    { id: 1, x: 625, y: 285, radius: 24, flash: 0, status: '', statusTime: 0 },
    { id: 2, x: 790, y: 390, radius: 24, flash: 0, status: '', statusTime: 0 },
  ];
  readonly projectiles: PreviewProjectile[] = [];
  readonly effects: PreviewEffect[] = [];
  meteors: PreviewMeteor[] = [];
  readonly floats: PreviewFloat[] = [];
  time = 0;
  shake = 0;
  private shakeRemaining = 0;
  private stageIndex = 0;

  constructor(
    private readonly emit: (event: SkillVfxEvent) => void,
    private readonly sequence: () => ResolvedSkillSequence | null,
  ) {}

  get visual(): SkillVisualConfig {
    return this.sequence()?.visual ?? defaultSkillVisual();
  }

  get activeCount(): number {
    return this.projectiles.length + this.effects.length + this.meteors.length + this.floats.length;
  }

  reset(): void {
    Object.assign(this.player, { x: PREVIEW_ORIGIN.x, y: PREVIEW_ORIGIN.y, dead: false, hp: this.player.maxHp, shield: 3, energy: 8, haste: 1, hasteRemaining: 0, invulnerable: 0, flipX: false });
    this.targets.forEach((target) => { target.flash = 0; target.status = ''; target.statusTime = 0; });
    this.projectiles.length = 0;
    this.effects.length = 0;
    this.meteors = [];
    this.floats.length = 0;
    this.shake = 0;
    this.shakeRemaining = 0;
    this.stageIndex = 0;
  }

  skillAim(): PreviewPoint { return { x: 1, y: 0 }; }
  skillBounds(): { left: number; right: number; top: number; bottom: number } {
    return { left: 40, right: 920, top: 60, bottom: 500 };
  }
  skillPathBlocked(): boolean { return false; }
  skillActiveVfxCount(): number { return this.activeCount; }

  skillAreaDamage(x: number, y: number, radius: number, damage: number, opts: Parameters<SkillHost['skillAreaDamage']>[4], stageIndex = this.stageIndex): number {
    let hits = 0;
    for (const target of this.targets) {
      if (Math.hypot(target.x - x, target.y - y) <= radius + target.radius) {
        this.hitTarget(target, damage, opts, x, y, stageIndex);
        hits++;
      }
    }
    return hits;
  }

  skillChain(x: number, y: number, range: number, chains: number, damage: number, opts: Parameters<SkillHost['skillChain']>[5]): PreviewPoint[] {
    const points: PreviewPoint[] = [];
    let from = { x, y };
    const used = new Set<number>();
    for (let jump = 0; jump < chains; jump++) {
      const target = this.targets
        .filter((candidate) => !used.has(candidate.id) && Math.hypot(candidate.x - from.x, candidate.y - from.y) <= range)
        .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
      if (!target) break;
      used.add(target.id);
      this.hitTarget(target, damage, opts, from.x, from.y);
      points.push({ x: target.x, y: target.y });
      from = target;
    }
    return points;
  }

  skillBurst(x: number, y: number, color: number, count: number): void { this.burst(x, y, color, count, 105); }
  skillFloat(x: number, y: number, text: string, color: string, big = false): void {
    this.floats.push({ x, y, text, color, age: 0, big });
  }
  skillShake(intensity: number, duration: number): void {
    this.shake = Math.max(this.shake, intensity);
    this.shakeRemaining = Math.max(this.shakeRemaining, duration / 1000);
  }
  skillSpawnBullet(config: BulletConfig): void {
    this.projectiles.push({ config: { ...config }, x: config.x, y: config.y, life: config.life ?? 2, pierce: config.pierce ?? 0, trailTimer: 0, stageIndex: this.stageIndex, hit: new Set() });
  }

  update(dt: number): void {
    this.time += dt;
    this.player.hasteRemaining = Math.max(0, this.player.hasteRemaining - dt);
    if (this.player.hasteRemaining === 0) this.player.haste = 1;
    this.player.invulnerable = Math.max(0, this.player.invulnerable - dt);
    this.shakeRemaining = Math.max(0, this.shakeRemaining - dt);
    if (this.shakeRemaining === 0) this.shake = 0;
    for (const target of this.targets) {
      target.flash = Math.max(0, target.flash - dt);
      target.statusTime = Math.max(0, target.statusTime - dt);
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i];
      effect.age += dt;
      if (effect.age < effect.delay) continue;
      const age = effect.age - effect.delay;
      const step = Math.min(dt, age);
      effect.x += effect.vx * step;
      effect.y += effect.vy * step + 0.5 * effect.gravity * step * step;
      if (age >= effect.duration) this.effects.splice(i, 1);
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      this.meteors[i].age += dt;
      if (this.meteors[i].age > this.meteors[i].delay + 0.25) this.meteors.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].age += dt;
      this.floats[i].y -= dt * 24;
      if (this.floats[i].age > 0.85) this.floats.splice(i, 1);
    }
    this.updateProjectiles(dt);
  }

  handleEvent(event: SkillVfxEvent): void {
    this.stageIndex = event.stageIndex;
    if (event.type === 'sequence-cancel' && event.count === 0) {
      this.projectiles.length = 0;
      this.effects.length = 0;
      this.meteors = [];
      return;
    }
    if (event.type === 'sequence-cancel') this.meteors = [];
    switch (event.type) {
      case 'stage-start':
        this.addEffect({ kind: 'ring', layer: 'rift', x: event.x, y: event.y, color: event.color, radius: event.action === 'utility' ? 42 : 26, duration: 0.3 });
        if (event.action === 'utility') this.flash(event.x, event.y - 8, event.color, 30);
        break;
      case 'cast-start':
      case 'echo': {
        const angle = event.angle ?? 0;
        const color = event.crit ? 0xfff1a8 : event.color;
        this.slash(event.x, event.y, color, angle, event.heavy ? 100 : 74, event.heavy);
        this.wind(event.x - Math.cos(angle) * 22, event.y - Math.sin(angle) * 22, event.color, angle);
        this.ring(event.x, event.y, event.color, event.heavy ? 34 : 25);
        this.flash(event.x + Math.cos(angle) * 24, event.y + Math.sin(angle) * 24, color, 22);
        this.burst(event.x + Math.cos(angle) * 30, event.y + Math.sin(angle) * 30, color, event.heavy ? 11 : 6, 120, angle);
        if (event.type === 'echo') {
          const count = this.visual.wuxia.intensity + 1;
          for (let i = 1; i <= count; i++) this.afterimage(event.x - Math.cos(angle) * i * 13, event.y - Math.sin(angle) * i * 13, color, angle, i * 0.035);
        }
        break;
      }
      case 'projectile-fire': {
        const radius = event.radius ?? 0;
        if (radius > 0) {
          this.elementRing(event.x, event.y, event.color, radius * (event.heavy ? 1.15 : 1));
          this.ring(event.x, event.y, event.color, radius);
          this.flash(event.x, event.y, event.color, radius * 0.62);
          this.burst(event.x, event.y, event.color, event.heavy ? 26 : 14, radius * 2.6);
          const slashes = 2 + this.visual.wuxia.intensity;
          for (let i = 0; i < slashes; i++) this.slash(event.x, event.y, event.color, i * Math.PI * 2 / slashes, radius * 0.82, event.heavy);
        } else {
          this.flash(event.x, event.y, event.color, event.heavy ? 28 : 18);
          this.wind(event.x - Math.cos(event.angle ?? 0) * 12, event.y - Math.sin(event.angle ?? 0) * 12, event.color, event.angle ?? 0);
          this.burst(event.x, event.y, event.color, 4, 105, event.angle ?? 0);
        }
        break;
      }
      case 'impact': this.impact(event.x, event.y, event.color, event.radius ?? 30, event.crit === true, event.heavy === true, event.angle, event.element); break;
      case 'move': {
        const angle = event.angle ?? 0;
        const distance = event.radius ?? 96;
        const count = Math.min(8, Math.max(1, Math.round((event.count ?? 4) * (0.65 + this.visual.wuxia.intensity * 0.25))));
        for (let i = 0; i < count; i++) {
          const t = (i + 1) / (count + 1);
          this.afterimage(event.x + Math.cos(angle) * distance * t, event.y + Math.sin(angle) * distance * t, event.color, angle, i * 0.012);
        }
        this.ring(event.x + Math.cos(angle) * distance, event.y + Math.sin(angle) * distance, event.color, 22);
        this.burst(event.x + Math.cos(angle) * distance, event.y + Math.sin(angle) * distance, event.color, 5, 75, angle);
        break;
      }
      case 'utility':
        this.elementRing(event.x, event.y, event.element === 'ward' ? 0x72e3c2 : event.color, event.element === 'ward' ? 54 : 40);
        this.ring(event.x, event.y, event.color, 40);
        this.flash(event.x, event.y - 10, event.color, 32);
        this.burst(event.x, event.y, event.color, event.count ?? 4, 70, -Math.PI / 2);
        break;
      case 'chain': {
        const points = event.points ?? [];
        if (points.length) {
          this.addEffect({ kind: 'bolt', layer: 'element', x: event.x, y: event.y, color: event.crit ? 0xffffff : event.color, duration: event.crit ? 0.24 : 0.19, points: [{ x: event.x, y: event.y }, ...points] });
          for (const point of points) {
            this.elementRing(point.x, point.y, event.color, 16);
            this.burst(point.x, point.y, event.color, 2, 70);
          }
        } else this.elementRing(event.x, event.y, event.color, 20);
        break;
      }
      case 'meteor-warning':
        this.meteors.push({ x: event.x, y: event.y, radius: event.radius ?? 54, color: event.color, age: 0, delay: this.sequence()?.carrier.delay ?? 0.35, heavy: event.heavy === true });
        break;
      case 'meteor-impact':
        this.meteors = this.meteors.filter((meteor) => Math.hypot(meteor.x - event.x, meteor.y - event.y) > 24);
        this.impact(event.x, event.y, event.color, event.radius ?? 54, event.crit === true, event.heavy === true, undefined, event.element);
        break;
      case 'sequence-end':
        this.ring(event.x, event.y, event.color, 32);
        this.flash(event.x, event.y - 8, event.color, 26);
        this.burst(event.x, event.y - 12, event.color, 5, 70, -Math.PI / 2);
        break;
    }
  }

  private hitTarget(target: PreviewTarget, damage: number, opts: Parameters<SkillHost['skillAreaDamage']>[4], fromX: number, fromY: number, stageIndex = this.stageIndex): void {
    const actual = damage * (opts.critOverride ? 1.8 : 1);
    target.flash = 0.18;
    target.status = opts.freeze ? '冻结' : opts.burn ? '灼烧' : opts.slow ? '凝滞' : opts.heavy ? '重击' : '';
    target.statusTime = 0.65;
    this.player.addEnergy(opts.energyOnHit);
    this.emit({ type: 'impact', x: target.x, y: target.y, stageIndex, color: opts.color, angle: Math.atan2(target.y - fromY, target.x - fromX), radius: opts.heavy ? 44 : 30, damage: actual, crit: opts.critOverride, heavy: opts.heavy, element: opts.element });
    this.skillFloat(target.x, target.y - 52, `${Math.round(actual)}${opts.critOverride ? ' 暴击' : ''}`, opts.critOverride ? '#fff1a8' : colorHex(opts.color), opts.heavy || opts.critOverride === true);
  }

  private updateProjectiles(dt: number): void {
    for (let index = this.projectiles.length - 1; index >= 0; index--) {
      const projectile = this.projectiles[index];
      const config = projectile.config;
      projectile.life -= dt;
      const oldX = projectile.x;
      const oldY = projectile.y;
      projectile.x += Math.cos(config.angle) * config.speed * dt;
      projectile.y += Math.sin(config.angle) * config.speed * dt;
      if (config.trail && this.visual.wuxia.enabled) {
        projectile.trailTimer -= dt;
        if (projectile.trailTimer <= 0) {
          projectile.trailTimer = 0.08 - this.visual.wuxia.intensity * 0.02;
          this.addEffect({ kind: 'particle', layer: 'wuxia', x: projectile.x, y: projectile.y, color: config.tint ?? 0xffffff, size: 3, duration: 0.2, alpha: 0.45 });
        }
      }
      const collision = this.targets
        .filter((target) => !projectile.hit.has(target.id))
        .map((target) => ({ target, t: segmentPoint(oldX, oldY, projectile.x, projectile.y, target.x, target.y) }))
        .filter((entry) => entry.t !== null && entry.t >= 0 && entry.t <= 1)
        .sort((a, b) => (a.t ?? 0) - (b.t ?? 0))[0];
      if (collision) {
        const t = collision.t ?? 0;
        const x = oldX + (projectile.x - oldX) * t;
        const y = oldY + (projectile.y - oldY) * t;
        projectile.hit.add(collision.target.id);
        if ((config.explosion ?? 0) > 0) {
          this.skillAreaDamage(x, y, config.explosion ?? 0, config.damage, bulletHitOptions(config), projectile.stageIndex);
          this.projectiles.splice(index, 1);
        } else {
          this.hitTarget(collision.target, config.damage, bulletHitOptions(config), oldX, oldY, projectile.stageIndex);
          if (projectile.pierce <= 0) this.projectiles.splice(index, 1);
          else projectile.pierce--;
        }
      } else if (projectile.life <= 0 || projectile.x < 20 || projectile.x > 940 || projectile.y < 20 || projectile.y > 520) {
        if ((config.explosion ?? 0) > 0 && projectile.life <= 0) this.skillAreaDamage(projectile.x, projectile.y, config.explosion ?? 0, config.damage, bulletHitOptions(config), projectile.stageIndex);
        this.projectiles.splice(index, 1);
      }
    }
  }

  private addEffect(options: Partial<PreviewEffect> & Pick<PreviewEffect, 'kind' | 'layer' | 'x' | 'y' | 'color'>): void {
    const layer = this.visual[options.layer as keyof SkillVisualConfig];
    if (options.layer !== 'neutral' && !layer?.enabled) return;
    if (this.effects.length >= 80) return;
    this.effects.push({ kind: options.kind, layer: options.layer, x: options.x, y: options.y, vx: options.vx ?? 0, vy: options.vy ?? 0, age: 0, delay: options.delay ?? 0, duration: options.duration ?? 0.3, color: options.color, radius: options.radius ?? 24, size: options.size ?? 3, angle: options.angle ?? 0, alpha: options.alpha ?? 1, gravity: options.gravity ?? 0, points: options.points });
  }

  private ring(x: number, y: number, color: number, radius: number, delay = 0): void {
    this.addEffect({ kind: 'ring', layer: 'rift', x, y, color, radius, duration: 0.34, delay, alpha: 0.75 });
  }
  private elementRing(x: number, y: number, color: number, radius: number): void {
    this.addEffect({ kind: 'ring', layer: 'element', x, y, color, radius, duration: 0.32, alpha: 0.85 });
  }
  private flash(x: number, y: number, color: number, radius: number): void {
    this.addEffect({ kind: 'flash', layer: 'element', x, y, color, radius, duration: 0.22, alpha: 0.75 });
  }
  private slash(x: number, y: number, color: number, angle: number, radius: number, heavy = false, delay = 0): void {
    this.addEffect({ kind: 'slash', layer: 'wuxia', x, y, color, angle, radius, size: heavy ? 8 : 5, duration: heavy ? 0.3 : 0.22, delay, alpha: 0.9 });
  }
  private wind(x: number, y: number, color: number, angle: number, delay = 0): void {
    this.addEffect({ kind: 'wind', layer: 'wuxia', x, y, color, angle, radius: 30, duration: 0.28, delay, vx: Math.cos(angle) * 35, vy: Math.sin(angle) * 35, alpha: 0.7 });
  }
  private afterimage(x: number, y: number, color: number, angle: number, delay = 0): void {
    this.addEffect({ kind: 'afterimage', layer: 'wuxia', x, y, color, angle, duration: 0.3, delay, alpha: 0.34, vx: -Math.cos(angle) * 8, vy: -Math.sin(angle) * 8 });
  }
  private burst(x: number, y: number, color: number, count: number, speed: number, angle?: number, spread = Math.PI * 2): void {
    if (!this.visual.element.enabled) return;
    const total = Math.min(32, Math.round(count * (0.55 + this.visual.element.intensity * 0.28)));
    for (let i = 0; i < total; i++) {
      const a = (angle ?? 0) + (i / Math.max(1, total) - 0.5) * spread;
      this.addEffect({ kind: 'particle', layer: 'element', x, y, color: i % 5 === 0 ? 0xffffff : color, size: 2 + (i % 3), duration: 0.22 + (i % 4) * 0.04, alpha: 0.9, vx: Math.cos(a) * speed * (0.65 + (i % 3) * 0.15), vy: Math.sin(a) * speed * (0.65 + (i % 3) * 0.15), gravity: 120 });
    }
  }
  private impact(x: number, y: number, color: number, radius: number, crit: boolean, heavy: boolean, angle?: number, element?: SkillVfxEvent['element']): void {
    this.ring(x, y, color, radius);
    this.elementRing(x, y, crit ? 0xfff1a8 : color, radius * 0.72);
    this.flash(x, y, color, radius * 0.7);
    this.burst(x, y, color, heavy ? 18 : crit ? 15 : 10, radius * 3, angle, angle === undefined ? Math.PI * 2 : 1.8);
    if (angle !== undefined) this.slash(x, y, color, angle, radius * 1.2, heavy);
    if (heavy || crit || element === 'ice') this.ring(x, y, crit ? 0xffffff : color, radius * 0.65, 0.045);
  }
}

function segmentPoint(ax: number, ay: number, bx: number, by: number, x: number, y: number): number | null {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return null;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / lengthSquared, 0, 1);
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) <= 34 ? t : null;
}

function bulletHitOptions(config: BulletConfig): Parameters<SkillHost['skillAreaDamage']>[4] {
  return {
    critChance: 0, critOverride: config.crit === true,
    burn: config.element === '火', freeze: config.element === '冰',
    knockback: config.skillKnock ?? 0, energyOnHit: config.skillEnergy ?? 0,
    color: config.tint ?? 0xffffff, heavy: config.skillHeavy === true,
    shatter: config.skillShatter === true, detonate: config.skillDetonate === true,
    slow: config.skillSlow === true,
    element: config.element === '火' ? 'fire' : config.element === '冰' ? 'ice' : config.skillSlow ? 'slow' : null,
  };
}

export class SkillWorkshopPreview {
  private context: CanvasRenderingContext2D | null;
  private frame = 0;
  private lastTime = 0;
  private accumulator = 0;
  private playing = false;
  private started = false;
  private ending = false;
  private speed = 1;
  private background: 'moss' | 'ruin' | 'volcano' = 'moss';
  private draft: SkillDefV2 | null = null;
  private sequence: ResolvedSkillSequence | null = null;
  private draftKey = '';
  private selectedIndex = 0;
  private runtime: SkillRuntime | null = null;
  private host: PreviewSkillHost;
  private readonly clock = { time: { now: 0 } } as unknown as Phaser.Scene;
  private onFrame: (() => void) | null = null;
  private disposed = false;

  constructor(private canvas: HTMLCanvasElement) {
    canvas.width = 640;
    canvas.height = 360;
    this.context = canvas.getContext('2d');
    this.host = new PreviewSkillHost((event) => this.consumeEvent(event), () => this.sequence);
  }

  setFrameCallback(callback: (() => void) | null): void { this.onFrame = callback; }

  update(draft: SkillDefV2, sequence: ResolvedSkillSequence | null, selectedIndex: number): void {
    if (this.disposed) return;
    const key = JSON.stringify({ carrier: draft.carrier, cooldown: draft.cooldown, stages: draft.stages, visual: draft.visual });
    const changed = key !== this.draftKey || Boolean(sequence) !== Boolean(this.sequence);
    const selectionChanged = selectedIndex !== this.selectedIndex;
    this.draft = draft;
    this.sequence = sequence;
    this.selectedIndex = clamp(selectedIndex, 0, Math.max(0, draft.stages.length - 1));
    if (changed) {
      this.pause();
      this.resetRuntime();
      this.draftKey = key;
      if (sequence) this.seekStage(this.selectedIndex);
    } else if (selectionChanged && !this.playing && sequence) {
      this.resetRuntime();
      this.runStage(this.selectedIndex);
    }
    if (!this.playing) this.draw();
  }

  setBackground(value: 'moss' | 'ruin' | 'volcano'): void {
    this.background = value;
    if (!this.playing) this.draw();
  }
  setSpeed(value: number): void { this.speed = clamp(value, 0.5, 1.5); }

  play(): void {
    if (!this.sequence || !this.draft?.stages.length || this.disposed) return;
    if (!this.started || !this.runtime?.casting || this.ending) {
      this.resetRuntime();
      this.runtime!.cast();
    }
    this.started = true;
    this.ending = false;
    this.accumulator = 0;
    this.playing = true;
    this.lastTime = performance.now();
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
    this.onFrame?.();
  }

  pause(): void {
    this.playing = false;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.onFrame?.();
  }
  isPlaying(): boolean { return this.playing; }
  get currentStageId(): string | null {
    const debug = this.debugState();
    const index = this.playing && debug?.state === 'casting' ? debug.stageIndex : this.selectedIndex;
    return this.draft?.stages[index]?.id ?? null;
  }

  stepStage(direction: 1 | -1 = 1): void {
    if (!this.sequence || !this.draft?.stages.length) return;
    this.pause();
    const count = this.draft.stages.length;
    this.selectedIndex = (this.selectedIndex + direction + count) % count;
    this.resetRuntime();
    this.runStage(this.selectedIndex);
    this.started = false;
    this.draw();
    this.onFrame?.();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.pause();
    this.runtime?.cancel('debug');
    this.runtime = null;
    this.onFrame = null;
    this.draft = null;
    this.sequence = null;
    this.host.reset();
  }

  private debugState(): SkillDebugState | null { return this.runtime?.debug() ?? null; }
  private resetRuntime(): void {
    this.host.reset();
    this.runtime = null;
    this.started = false;
    this.ending = false;
    this.accumulator = 0;
    this.clock.time.now = 0;
    if (!this.sequence) return;
    const loadout: ResolvedLoadout = {
      loadout: { version: 1, id: 'workshop-preview', name: '工坊预览', avatarId: null, skillId: this.sequence.def.id },
      avatar: null,
      skill: this.sequence.def,
    };
    this.runtime = new SkillRuntime(this.clock, this.host, loadout, (event) => this.consumeEvent(event));
  }
  private seekStage(index: number): void {
    if (!this.runtime) return;
    this.runtime.cast();
    for (let tick = 0; tick < 1200 && this.runtime.casting; tick++) {
      this.advance(PREVIEW_FIXED_STEP);
      const debug = this.runtime.debug();
      if (debug.stageIndex === index && debug.stageElapsed > 0) break;
    }
  }
  private runStage(index: number): void {
    if (!this.runtime) return;
    this.runtime.cast();
    let targetStarted = false;
    for (let tick = 0; tick < 1200 && this.runtime.casting; tick++) {
      this.advance(PREVIEW_FIXED_STEP);
      const debug = this.runtime.debug();
      if (debug.stageIndex === index && debug.stageElapsed > 0) targetStarted = true;
      if (targetStarted && (debug.stageIndex !== index || debug.state !== 'casting')) break;
    }
    for (let tick = 0; tick < 360 && this.host.activeCount > 0; tick++) this.host.update(PREVIEW_FIXED_STEP);
  }
  private advance(dt: number): void {
    this.clock.time.now += dt * 1000;
    this.runtime?.update(dt);
    this.host.update(dt);
  }
  private consumeEvent(event: SkillVfxEvent): void {
    if (this.disposed) return;
    this.host.handleEvent(event);
    if (event.type === 'sequence-end') this.ending = true;
  }
  private tick = (now: number): void => {
    if (!this.playing || !this.runtime || this.disposed) return;
    this.accumulator += Math.min(0.05, (now - this.lastTime) / 1000) * this.speed;
    this.lastTime = now;
    while (this.accumulator >= PREVIEW_FIXED_STEP) {
      this.advance(PREVIEW_FIXED_STEP);
      this.accumulator -= PREVIEW_FIXED_STEP;
    }
    this.draw();
    if (this.ending && this.host.activeCount === 0) {
      this.pause();
      return;
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  private draw(): void {
    const ctx = this.context;
    const draft = this.draft;
    if (!ctx || !draft || this.disposed) return;
    const carrier = this.runtime?.skill.carrier ?? carrierDef(draft.carrier) ?? SKILL_CARRIERS[0];
    const color = carrier.color;
    const debug = this.debugState();
    const hud = this.runtime?.hud();
    const stageIndex = this.playing && debug?.state === 'casting' ? debug.stageIndex : this.selectedIndex;
    const stage = draft.stages[stageIndex];
    ctx.clearRect(0, 0, 640, 360);
    this.drawBackground(ctx);
    ctx.save();
    if (this.host.shake > 0) ctx.translate(Math.sin(this.host.time * 93) * this.host.shake * 260, Math.cos(this.host.time * 79) * this.host.shake * 180);
    ctx.scale(2 / 3, 2 / 3);
    this.drawGround(ctx, this.host.player);
    this.drawWarnings(ctx);
    this.drawEffects(ctx);
    for (const target of this.host.targets) this.drawTarget(ctx, target, color);
    this.drawCharacter(ctx);
    this.drawProjectiles(ctx);
    this.drawFloats(ctx);
    ctx.restore();
    this.drawHud(ctx, carrier.name, color, stage, stageIndex, debug, hud ?? null);
    this.canvas.setAttribute('aria-label', `战技实时预览：${debug?.state ?? 'invalid'}，阶段 ${stage ? stageIndex + 1 : 0}/${draft.stages.length}，特效 ${debug?.activeVfxCount ?? 0}`);
  }

  private drawBackground(ctx: CanvasRenderingContext2D): void {
    const palettes = {
      moss: ['#0d1b19', '#193026', '#274536'],
      ruin: ['#111522', '#20283b', '#343b50'],
      volcano: ['#21100e', '#3d1813', '#59281a'],
    } as const;
    const palette = palettes[this.background];
    const gradient = ctx.createLinearGradient(0, 0, 0, 360);
    gradient.addColorStop(0, palette[0]);
    gradient.addColorStop(1, '#080b12');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 640, 360);
    ctx.fillStyle = palette[1];
    for (let i = 0; i < 9; i++) {
      const height = 24 + ((i * 37) % 62);
      ctx.fillRect(i * 82 - 15, 248 - height, 58, height + 70);
    }
    ctx.fillStyle = palette[2];
    ctx.fillRect(0, 278, 640, 82);
    ctx.strokeStyle = 'rgba(255,255,255,.045)';
    ctx.lineWidth = 1;
    for (let y = 286; y < 360; y += 17) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(640, y); ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = 'rgba(255,255,255,.035)';
      ctx.fillRect((i * 83) % 640, 70 + ((i * 47) % 170), 2, 2);
    }
  }

  private drawGround(ctx: CanvasRenderingContext2D, player: PreviewPoint): void {
    ctx.save(); ctx.strokeStyle = 'rgba(127,228,213,.16)'; ctx.setLineDash([4, 8]);
    ctx.beginPath(); ctx.ellipse(player.x, player.y + 31, 62, 15, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  private drawCharacter(ctx: CanvasRenderingContext2D): void {
    const player = this.host.player;
    this.pixelHero(ctx, player.x, player.y, 1, player.flipX);
    if (player.shield > 0 && this.host.visual.element.enabled) {
      ctx.save(); ctx.strokeStyle = `rgba(95,200,255,${0.3 + this.host.visual.element.intensity * 0.15})`; ctx.lineWidth = 1 + this.host.visual.element.intensity;
      ctx.beginPath(); ctx.ellipse(player.x, player.y - 10, 29, 43, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
  }
  private pixelHero(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, flip = false, alpha = 1): void {
    ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -scale : scale, scale); ctx.globalAlpha *= alpha;
    ctx.fillStyle = '#070a10'; ctx.fillRect(-15, -47, 30, 42);
    ctx.fillStyle = '#d8b795'; ctx.fillRect(-10, -42, 20, 18);
    ctx.fillStyle = '#b8d9ef'; ctx.fillRect(-8, -36, 5, 4); ctx.fillRect(4, -36, 5, 4);
    ctx.fillStyle = '#314963'; ctx.fillRect(-13, -23, 26, 28);
    ctx.fillStyle = '#7fe4d5'; ctx.fillRect(-10, -18, 20, 5);
    ctx.fillStyle = '#1a2639'; ctx.fillRect(-11, 5, 8, 22); ctx.fillRect(3, 5, 8, 22);
    ctx.fillStyle = '#c8e8ff'; ctx.fillRect(13, -17, 4, 35);
    ctx.restore();
  }
  private drawTarget(ctx: CanvasRenderingContext2D, target: PreviewTarget, color: string): void {
    ctx.save(); ctx.translate(target.x, target.y);
    ctx.fillStyle = target.flash > 0 ? '#f4fbff' : '#334052'; ctx.fillRect(-17, -44, 34, 39);
    ctx.fillStyle = target.flash > 0 ? rgba(color, 0.75) : '#1b2637'; ctx.fillRect(-13, -39, 26, 28);
    ctx.fillStyle = target.flash > 0 ? '#ffffff' : '#ff7c70'; ctx.fillRect(-8, -31, 5, 4); ctx.fillRect(4, -31, 5, 4);
    ctx.fillStyle = '#273248'; ctx.fillRect(-15, -4, 30, 35);
    ctx.fillStyle = '#172132'; ctx.fillRect(-12, 31, 9, 18); ctx.fillRect(4, 31, 9, 18);
    if (target.statusTime > 0 && target.status) {
      ctx.font = 'bold 13px Microsoft YaHei, sans-serif'; ctx.fillStyle = '#d6f7ee'; ctx.fillText(target.status, -18, -56);
    }
    ctx.restore();
  }

  private drawWarnings(ctx: CanvasRenderingContext2D): void {
    const visual = this.host.visual;
    for (const meteor of this.host.meteors) {
      if (!visual.rift.enabled && !visual.element.enabled) continue;
      const progress = clamp(meteor.age / meteor.delay, 0, 1);
      const pulse = 1 + Math.sin(meteor.age * 38) * 0.055;
      ctx.save();
      if (visual.rift.enabled) {
        ctx.strokeStyle = `rgba(154,125,255,${0.35 + visual.rift.intensity * 0.18})`;
        ctx.lineWidth = 1 + visual.rift.intensity;
        ctx.beginPath(); ctx.ellipse(meteor.x, meteor.y, (meteor.radius + 8) * pulse, meteor.radius * 0.34 * pulse, meteor.age, 0, Math.PI * 2); ctx.stroke();
      }
      if (visual.element.enabled) {
        ctx.strokeStyle = rgba(colorHex(meteor.color), 0.45 + progress * 0.45); ctx.fillStyle = rgba(colorHex(meteor.color), 0.08 + progress * 0.08); ctx.lineWidth = 2 + visual.element.intensity;
        ctx.beginPath(); ctx.ellipse(meteor.x, meteor.y, meteor.radius * pulse * (0.35 + progress * 0.65), meteor.radius * 0.3 * pulse, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const y = meteor.y - 170 * (1 - clamp(progress * 1.25, 0, 1));
        ctx.fillStyle = rgba(colorHex(meteor.color), 0.5); ctx.fillRect(meteor.x - 3, y - 36, 6, 36);
        ctx.fillStyle = '#fff4cf'; ctx.fillRect(meteor.x - (meteor.heavy ? 7 : 5), y - (meteor.heavy ? 10 : 8), meteor.heavy ? 14 : 10, meteor.heavy ? 10 : 8);
      }
      ctx.restore();
    }
  }

  private drawEffects(ctx: CanvasRenderingContext2D): void {
    for (const effect of this.host.effects) {
      if (effect.age < effect.delay) continue;
      const progress = clamp((effect.age - effect.delay) / effect.duration, 0, 1);
      const fade = 1 - progress;
      const layer = effect.layer === 'neutral' ? null : this.host.visual[effect.layer];
      if (layer && !layer.enabled) continue;
      const alpha = effect.alpha * fade * (layer ? 0.5 + layer.intensity * 0.22 : 1);
      const color = colorHex(effect.color);
      ctx.save(); ctx.globalAlpha = alpha;
      if (effect.kind === 'ring') {
        ctx.strokeStyle = effect.layer === 'rift' ? `rgba(154,125,255,${alpha})` : color;
        ctx.lineWidth = 1.5 + (layer?.intensity ?? 0);
        const radius = effect.radius * (0.25 + progress * 0.75);
        ctx.beginPath();
        if (effect.layer === 'rift') {
          for (let i = 0; i < 6; i++) {
            const angle = i * Math.PI / 3 + progress * 0.7;
            const x = effect.x + Math.cos(angle) * radius;
            const y = effect.y + Math.sin(angle) * radius;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.closePath();
        } else ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (effect.kind === 'flash') {
        const gradient = ctx.createRadialGradient(effect.x, effect.y, 0, effect.x, effect.y, effect.radius * (0.4 + progress * 0.6));
        gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(0.25, color); gradient.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = gradient; ctx.fillRect(effect.x - effect.radius * 2, effect.y - effect.radius * 2, effect.radius * 4, effect.radius * 4);
      } else if (effect.kind === 'particle') {
        ctx.fillStyle = color; ctx.fillRect(effect.x, effect.y, effect.size, effect.size * (effect.layer === 'element' ? 1.6 : 1));
      } else if (effect.kind === 'slash') {
        ctx.translate(effect.x, effect.y); ctx.rotate(effect.angle); ctx.fillStyle = color;
        ctx.fillRect(-effect.radius * 0.4, -effect.size / 2, effect.radius * (0.7 + progress * 0.4), effect.size);
        ctx.fillStyle = '#f4fbff'; ctx.fillRect(0, -1, effect.radius * 0.55, 2);
      } else if (effect.kind === 'wind') {
        ctx.translate(effect.x, effect.y); ctx.rotate(effect.angle); ctx.strokeStyle = color; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-20 + i * 7, (i - 1) * 7); ctx.lineTo(24 + progress * 18, (i - 1) * 7); ctx.stroke(); }
      } else if (effect.kind === 'afterimage') {
        this.pixelHero(ctx, effect.x, effect.y, 0.88, false, alpha);
      } else if (effect.kind === 'bolt' && effect.points) {
        ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath();
        effect.points.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x + Math.sin(index * 9 + progress * 8) * 5, point.y + Math.cos(index * 7 + progress * 9) * 5);
        });
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    const visual = this.host.visual;
    for (const projectile of this.host.projectiles) {
      const config = projectile.config;
      ctx.save(); ctx.translate(projectile.x, projectile.y); ctx.rotate(config.angle);
      if (visual.wuxia.enabled && (config.texture === 'skill-wave' || config.trail)) {
        ctx.fillStyle = `rgba(215,247,238,${0.25 + visual.wuxia.intensity * 0.16})`; ctx.fillRect(-30, -2, 48 + visual.wuxia.intensity * 8, 4);
      }
      if (visual.element.enabled) {
        ctx.fillStyle = rgba(colorHex(config.tint ?? 0xffffff), 0.28); ctx.fillRect(-18, -7, 36, 14);
        ctx.fillStyle = colorHex(config.tint ?? 0xffffff);
        const size = (config.scale ?? 1) * (config.texture === 'skill-orb' ? 10 : 6);
        ctx.fillRect(-size, -size / 2, size * 2, size); ctx.fillStyle = '#ffffff'; ctx.fillRect(-3, -2, 9, 4);
      }
      ctx.restore();
    }
  }
  private drawFloats(ctx: CanvasRenderingContext2D): void {
    for (const float of this.host.floats) {
      ctx.save(); ctx.globalAlpha = clamp(1 - float.age / 0.85, 0, 1);
      ctx.font = `${float.big ? 'bold 18px' : 'bold 14px'} Microsoft YaHei, sans-serif`;
      ctx.textAlign = 'center'; ctx.fillStyle = float.color; ctx.fillText(float.text, float.x, float.y); ctx.restore();
    }
  }
  private drawHud(ctx: CanvasRenderingContext2D, carrierName: string, color: string, stage: SkillStage | undefined, stageIndex: number, debug: SkillDebugState | null, hud: ReturnType<SkillRuntime['hud']> | null): void {
    ctx.save(); ctx.font = '12px Microsoft YaHei, sans-serif';
    ctx.fillStyle = 'rgba(223,233,255,.82)'; ctx.fillText(carrierName, 18, 25);
    ctx.fillStyle = color; ctx.fillText(stage ? `${stageIndex + 1} · ${ACTION_NAMES[stage.action]}` : '序列就绪', 18, 45);
    ctx.fillStyle = 'rgba(141,147,171,.86)';
    const runtimeText = debug ? `${debug.state} · VFX ${debug.activeVfxCount} · 事件 ${Object.values(debug.lastEventCounts).reduce((sum, count) => sum + count, 0)}` : '草稿无效 · 等待修复';
    ctx.fillText(runtimeText, 18, 320);
    const cooldown = hud?.remaining ?? this.sequence?.cooldown ?? this.draft?.cooldown ?? 0;
    ctx.fillText(`冷却 ${cooldown.toFixed(1)}s · ${this.sequence?.cost ?? skillCost(this.draft!)} 技能点 · ${this.host.player.energy.toFixed(0)} 能量`, 18, 340);
    if (hud && hud.cooldown > 0) {
      ctx.fillStyle = 'rgba(8,10,18,.8)'; ctx.fillRect(420, 330, 200, 5);
      ctx.fillStyle = color; ctx.fillRect(420, 330, 200 * clamp(1 - cooldown / hud.cooldown, 0, 1), 5);
    }
    ctx.restore();
  }
}

export class Workshop {
  private root: HTMLDivElement;
  private body!: HTMLDivElement;
  private statusEl!: HTMLDivElement;
  private tab: WorkshopTab = 'avatar';
  private closed = false;

  private avatars: PixelAvatar[];
  private skills: SkillDef[];
  private loadouts: LoadoutState;

  private avatarName = '';
  private sourceCanvas: HTMLCanvasElement | null = null;
  private sourceImage: HTMLImageElement | null = null;
  private mask: Uint8Array | null = null;
  private maskOverlay: HTMLCanvasElement | null = null;
  private editorCanvas: HTMLCanvasElement | null = null;
  private settings: PixelSettings = { colors: 64, alphaThreshold: 0.35, outline: true };
  private recognition: CharacterRecognition | null = null;
  private recognitionBusy = false;
  private previewBlueprint: CharacterBlueprint | null = null;
  private overrides: CharacterOverrides = { expression: 'auto', headRatio: null, showAccessories: true };
  private showLandmarks = true;
  private autoCrop = true;
  private brushMode: 'erase' | 'restore' = 'erase';
  private brushSize = 28;
  private previewAvatar: PixelAvatar | null = null;
  private previewError = '';
  private previewWrap: HTMLDivElement | null = null;
  private previewTimer: number | null = null;
  private photoBusy = false;
  private segmenting = false;

  private draftId: string | null = null;
  private draftSourceBuiltin = false;
  private draftCarrier = 'sword';
  private draftCooldown = 10;
  private draftStages: SkillStage[] = defaultSkillStages();
  private selectedStageIndex = 0;
  private draftVisual: SkillVisualConfig = defaultSkillVisual();
  private draftName = '';
  private skillPreview: SkillWorkshopPreview | null = null;
  private previewCanvas: HTMLCanvasElement | null = null;
  private previewPlaying = false;
  private previewSpeed = 1;
  private previewBackground: 'moss' | 'ruin' | 'volcano' = 'moss';
  private presetCarrier = 'all';
  private presetStyle = 'all';
  private presetCooldown = 'all';
  private draggedStageIndex: number | null = null;

  constructor(
    private scene: Phaser.Scene,
    private onChange: () => void,
  ) {
    this.avatars = loadAvatars();
    this.skills = loadSkills();
    this.loadouts = loadLoadoutState();
    ensureAvatarTextures(scene, this.avatars);
    if (scene.input.keyboard) scene.input.keyboard.enabled = false;
    this.root = el('div', 'ww-overlay');
    installWorkshopStyles();
    this.build();
    window.addEventListener('keydown', this.onKeyDown, true);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.render();
  }

  focus(): void {
    this.root.focus?.();
  }

  private onVisibilityChange = (): void => {
    if (document.hidden) this.stopSkillPreview();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.close();
    }
  };

  private build(): void {
    this.root.innerHTML = `
      <div class="ww-panel" role="dialog" aria-modal="true" aria-label="裂隙工坊">
        <div class="ww-header">
          <div>
            <div class="ww-title">裂隙<em>工坊</em></div>
            <div class="ww-sub">浏览器本地识别人脸、表情与姿态，重建 96×120 高清像素角色 · 游戏内以 48×60 呈现 · 图片不会上传</div>
          </div>
          <button type="button" class="ww-close" aria-label="关闭工坊">×</button>
        </div>
        <nav class="ww-tabs">
          <button type="button" class="ww-tab" data-tab="avatar">角色<small>人物分割 · Q版重塑</small></button>
          <button type="button" class="ww-tab" data-tab="skill">战技<small>特效粒子 · 技能点</small></button>
          <button type="button" class="ww-tab" data-tab="loadout">配装<small>自由混搭 · 出征</small></button>
        </nav>
        <div class="ww-body"></div>
        <div class="ww-footer">
          <span>本地存档 · 最多 3 名角色 / 12 个自定义战技 · 12 套内置战技 · 单一主动技能槽</span>
          <span class="grow"></span>
          <span class="ww-status"></span>
          <button type="button" class="ww-btn is-primary" data-close>完成</button>
        </div>
      </div>`;
    document.body.appendChild(this.root);
    this.body = this.root.querySelector('.ww-body') as HTMLDivElement;
    this.statusEl = this.root.querySelector('.ww-status') as HTMLDivElement;
    this.root.querySelector('.ww-close')?.addEventListener('click', () => this.close());
    this.root.querySelector('[data-close]')?.addEventListener('click', () => this.close());
    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((tabButton) => {
      tabButton.addEventListener('click', () => {
        this.tab = (tabButton.dataset.tab as WorkshopTab) ?? 'avatar';
        this.render();
      });
    });
  }

  private close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.previewTimer !== null) window.clearTimeout(this.previewTimer);
    this.stopSkillPreview();
    window.removeEventListener('keydown', this.onKeyDown, true);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.scene.input.keyboard) this.scene.input.keyboard.enabled = true;
    this.root.remove();
    activeWorkshop = null;
    this.onChange();
  }

  private setStatus(text: string, kind: 'info' | 'ok' | 'warn' | 'error' = 'info'): void {
    if (!this.statusEl) return;
    this.statusEl.textContent = text;
    this.statusEl.className = `ww-status ww-${kind}`;
  }

  private activeLoadout(): LoadoutDef {
    return this.loadouts.loadouts.find((l) => l.id === this.loadouts.activeId) ?? this.loadouts.loadouts[0];
  }

  private skillForId(id: string | null): SkillDef {
    return findSkillDef(id, this.skills) ?? BUILTIN_SKILLS[0];
  }

  private saveLoadouts(): void {
    saveLoadoutState(this.loadouts);
    this.onChange();
  }

  private render(): void {
    if (this.closed) return;
    this.stopSkillPreview();
    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((tabButton) => {
      tabButton.classList.toggle('is-active', tabButton.dataset.tab === this.tab);
    });
    if (this.tab === 'avatar') this.renderAvatarTab();
    else if (this.tab === 'skill') this.renderSkillTab();
    else this.renderLoadoutTab();
  }

  // ---------------- avatar tab ----------------

  private renderAvatarTab(): void {
    const grid = el('div', 'ww-grid');
    const left = el('div', 'ww-card');
    left.append(el('h3', undefined, '1 · 识别人物'));
    left.append(
      el(
        'div',
        'ww-hint',
        '上传一张人物图。干净背景会直接抠图，复杂背景用本地模型识别；抠图后提取人物轮廓、发型与衣装配色，重塑为迷你Q版小人，而不是直接压缩整张抠图。',
      ),
    );

    const uploadRow = el('div', 'ww-row');
    const fileInput = el('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/png,image/jpeg,image/webp';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (file) void this.loadPhoto(file);
    });
    const uploadButton = button(`上传图片 · ${this.avatars.length}/${MAX_AVATARS} 角色`);
    uploadButton.disabled = this.avatars.length >= MAX_AVATARS || this.photoBusy;
    uploadButton.addEventListener('click', () => fileInput.click());
    const autoButton = button('自动识别人物');
    autoButton.disabled = !this.sourceImage || this.segmenting || this.photoBusy;
    autoButton.addEventListener('click', () => void this.autoSegment());
    uploadRow.append(uploadButton, autoButton, fileInput);
    left.append(uploadRow);

    const photoWrap = el('div', 'ww-photo-wrap');
    photoWrap.style.marginTop = '10px';
    if (this.sourceCanvas && this.mask) {
      const canvas = el('canvas', 'ww-photo');
      canvas.width = this.sourceCanvas.width;
      canvas.height = this.sourceCanvas.height;
      this.editorCanvas = canvas;
      this.bindPaint(canvas);
      photoWrap.append(canvas);
      this.drawEditor();
    } else {
      const empty = el('div', 'ww-photo-empty');
      empty.append(el('b', undefined, '把回忆铸成像素'));
      empty.append(
        el(
          'span',
          undefined,
          this.photoBusy ? '正在读取图片…' : '支持 PNG / JPG / WebP。人物尽量完整、背景尽量干净。图片只在本地处理，不会上传。',
        ),
      );
      photoWrap.append(empty);
    }
    left.append(photoWrap);

    const recognitionRow = el('div', 'ww-row');
    recognitionRow.style.marginTop = '8px';
    const recognizeButton = button('识别人脸与姿态', 'ww-btn small');
    recognizeButton.disabled = !this.sourceCanvas || this.recognitionBusy || this.photoBusy || this.segmenting;
    recognizeButton.addEventListener('click', () => void this.runRecognition());
    const landmarkLabel = el('label', 'ww-check');
    const landmarkInput = el('input');
    landmarkInput.type = 'checkbox';
    landmarkInput.checked = this.showLandmarks;
    landmarkInput.addEventListener('change', () => {
      this.showLandmarks = landmarkInput.checked;
      this.drawEditor();
    });
    landmarkLabel.append(landmarkInput, document.createTextNode('显示关键点'));
    recognitionRow.append(recognizeButton, landmarkLabel);
    left.append(recognitionRow);
    left.append(this.recognitionSummary());

    const brushRow = el('div', 'ww-row');
    brushRow.append(el('span', 'ww-label', '修正笔刷'));
    const eraseBtn = button('擦除', 'ww-btn small');
    eraseBtn.classList.toggle('is-on', this.brushMode === 'erase');
    eraseBtn.disabled = !this.mask;
    eraseBtn.addEventListener('click', () => {
      this.brushMode = 'erase';
      this.render();
    });
    const restoreBtn = button('恢复', 'ww-btn small');
    restoreBtn.classList.toggle('is-on', this.brushMode === 'restore');
    restoreBtn.disabled = !this.mask;
    restoreBtn.addEventListener('click', () => {
      this.brushMode = 'restore';
      this.render();
    });
    const brushLabel = el('span', 'ww-label', `${this.brushSize}px`);
    const brushRange = el('input', 'ww-range');
    brushRange.type = 'range';
    brushRange.min = '8';
    brushRange.max = '64';
    brushRange.value = String(this.brushSize);
    brushRange.disabled = !this.mask;
    brushRange.addEventListener('input', () => {
      this.brushSize = Number(brushRange.value) || 28;
      brushLabel.textContent = `${this.brushSize}px`;
    });
    brushRow.append(eraseBtn, restoreBtn, brushRange, brushLabel);
    left.append(brushRow);

    const resetRow = el('div', 'ww-row');
    const resetMaskBtn = button('手动椭圆选区', 'ww-btn small');
    resetMaskBtn.disabled = !this.sourceCanvas;
    resetMaskBtn.addEventListener('click', () => {
      if (!this.sourceCanvas) return;
      this.mask = manualMask(this.sourceCanvas.width, this.sourceCanvas.height);
      this.maskOverlay = null;
      this.drawEditor();
      this.schedulePreview();
      this.setStatus('已重置为椭圆选区，可用恢复笔刷补全人物。', 'warn');
    });
    const resetPhotoBtn = button('清除图片', 'ww-btn small');
    resetPhotoBtn.disabled = !this.sourceCanvas || this.photoBusy;
    resetPhotoBtn.addEventListener('click', () => {
      this.sourceCanvas = null;
      this.sourceImage = null;
      this.mask = null;
      this.maskOverlay = null;
      this.editorCanvas = null;
      this.previewAvatar = null;
      this.previewBlueprint = null;
      this.previewError = '';
      this.recognition = null;
      this.render();
      this.setStatus('已清除当前图片。');
    });
    resetRow.append(resetMaskBtn, resetPhotoBtn);
    left.append(resetRow);

    const right = el('div', 'ww-card');
    right.append(el('h3', undefined, '2 · 重塑为Q版'));
    right.append(
      el(
        'div',
        'ww-hint',
        `先在浏览器识别人脸、表情与身体姿态，再按发型、服装和配件语义重建为 ${AVATAR_MASTER_WIDTH}×${AVATAR_MASTER_HEIGHT} 主图，并生成 ${AVATAR_W}×${AVATAR_H} 游戏像素。`,
      ),
    );

    const previewWrap = el('div', 'ww-preview-wrap');
    this.previewWrap = previewWrap;
    right.append(previewWrap);

    const colorRow = el('div', 'ww-row');
    colorRow.append(el('span', 'ww-label', '颜色'));
    const colorRange = el('input', 'ww-range');
    colorRange.type = 'range';
    colorRange.min = '32';
    colorRange.max = '128';
    colorRange.step = '4';
    colorRange.value = String(this.settings.colors);
    const colorLabel = el('span', 'ww-label', `${this.settings.colors} 色`);
    colorRange.addEventListener('input', () => {
      this.settings.colors = Number(colorRange.value) || 64;
      colorLabel.textContent = `${this.settings.colors} 色`;
      this.schedulePreview();
    });
    colorRow.append(colorRange, colorLabel);
    right.append(colorRow);

    const alphaRow = el('div', 'ww-row');
    alphaRow.append(el('span', 'ww-label', '透明阈值'));
    const alphaRange = el('input', 'ww-range');
    alphaRange.type = 'range';
    alphaRange.min = '10';
    alphaRange.max = '85';
    alphaRange.step = '5';
    alphaRange.value = String(Math.round(this.settings.alphaThreshold * 100));
    const alphaLabel = el('span', 'ww-label', `${Math.round(this.settings.alphaThreshold * 100)}%`);
    alphaRange.addEventListener('input', () => {
      this.settings.alphaThreshold = clamp(Number(alphaRange.value) / 100, 0.1, 0.85);
      alphaLabel.textContent = `${Math.round(this.settings.alphaThreshold * 100)}%`;
      this.schedulePreview();
    });
    alphaRow.append(alphaRange, alphaLabel);
    right.append(alphaRow);

    const optionRow = el('div', 'ww-row');
    const outlineLabel = el('label', 'ww-check');
    const outlineInput = el('input');
    outlineInput.type = 'checkbox';
    outlineInput.checked = this.settings.outline;
    outlineInput.addEventListener('change', () => {
      this.settings.outline = outlineInput.checked;
      this.schedulePreview();
    });
    outlineLabel.append(outlineInput, document.createTextNode('自适应描边'));
    const cropLabel = el('label', 'ww-check');
    const cropInput = el('input');
    cropInput.type = 'checkbox';
    cropInput.checked = this.autoCrop;
    cropInput.addEventListener('change', () => {
      this.autoCrop = cropInput.checked;
      this.schedulePreview();
    });
    cropLabel.append(cropInput, document.createTextNode('自动裁边'));
    optionRow.append(outlineLabel, cropLabel);
    right.append(optionRow);

    const semanticRow = el('div', 'ww-row');
    semanticRow.append(el('span', 'ww-label', '表情'));
    const expressionSelect = el('select', 'ww-select');
    const expressions: Array<[FaceExpression, string]> = [
      ['auto', '跟随原图'],
      ['neutral', '自然'],
      ['smile', '微笑'],
      ['open', '开口'],
      ['wink', '眨眼'],
      ['serious', '严肃'],
    ];
    for (const [value, label] of expressions) {
      const option = el('option', undefined, label);
      option.value = value;
      expressionSelect.append(option);
    }
    expressionSelect.value = this.overrides.expression;
    expressionSelect.addEventListener('change', () => {
      this.overrides.expression = expressionSelect.value as FaceExpression;
      this.refreshPreview();
    });
    const accessoryLabel = el('label', 'ww-check');
    const accessoryInput = el('input');
    accessoryInput.type = 'checkbox';
    accessoryInput.checked = this.overrides.showAccessories;
    accessoryInput.addEventListener('change', () => {
      this.overrides.showAccessories = accessoryInput.checked;
      this.refreshPreview();
    });
    accessoryLabel.append(accessoryInput, document.createTextNode('保留配件'));
    semanticRow.append(expressionSelect, accessoryLabel);
    right.append(semanticRow);

    const ratioRow = el('div', 'ww-row');
    ratioRow.append(el('span', 'ww-label', '头部比例'));
    const ratioRange = el('input', 'ww-range');
    ratioRange.type = 'range';
    ratioRange.min = '36';
    ratioRange.max = '46';
    ratioRange.value = String(Math.round((this.overrides.headRatio ?? 0.42) * 100));
    const ratioLabel = el('span', 'ww-label', this.overrides.headRatio ? `${Math.round(this.overrides.headRatio * 100)}%` : '自动');
    ratioRange.addEventListener('input', () => {
      this.overrides.headRatio = Number(ratioRange.value) / 100;
      ratioLabel.textContent = `${ratioRange.value}%`;
      this.schedulePreview();
    });
    ratioRow.append(ratioRange, ratioLabel);
    right.append(ratioRow);

    const nameRow = el('div', 'ww-row');
    nameRow.append(el('span', 'ww-label', '角色名'));
    const nameInput = el('input', 'ww-input');
    nameInput.placeholder = '给这位行者起个名字';
    nameInput.maxLength = 12;
    nameInput.value = this.avatarName;
    nameInput.addEventListener('input', () => {
      this.avatarName = nameInput.value;
    });
    nameRow.append(nameInput);
    right.append(nameRow);

    const saveRow = el('div', 'ww-row');
    const saveButton = button('保存并启用', 'ww-btn is-primary');
    saveButton.dataset.saveAvatar = '';
    saveButton.disabled = !this.previewAvatar || this.avatars.length >= MAX_AVATARS;
    saveButton.addEventListener('click', () => this.saveAvatar());
    const previewButton = button('立即预览', 'ww-btn small');
    previewButton.disabled = !this.sourceCanvas || !this.mask;
    previewButton.addEventListener('click', () => this.refreshPreview());
    saveRow.append(saveButton, previewButton);
    right.append(saveRow);
    if (this.previewError) right.append(el('div', 'ww-hint ww-error', this.previewError));

    grid.append(left, right);
    this.body.replaceChildren(grid);

    const slotsCard = el('div', 'ww-card');
    slotsCard.style.marginTop = '12px';
    slotsCard.append(el('h3', undefined, `3 · 角色槽 ${this.avatars.length}/${MAX_AVATARS}`));
    const slots = el('div', 'ww-slots');
    const equippedId = this.activeLoadout().avatarId;
    for (let i = 0; i < MAX_AVATARS; i++) {
      const avatar = this.avatars[i];
      if (!avatar) {
        const empty = el('div', 'ww-slot ww-slot-empty', '空角色槽');
        slots.append(empty);
        continue;
      }
      const slot = el('div', 'ww-slot');
      slot.classList.toggle('is-active', avatar.id === equippedId);
      const face = renderAvatarToCanvas(avatar, 4);
      slot.append(face);
      slot.append(el('div', 'ww-slot-name', avatar.name));
      if (avatar.id === equippedId) slot.append(el('div', 'ww-badge', '出战中'));
      const actions = el('div', 'ww-slot-actions');
      const equip = button('启用', 'ww-btn small');
      equip.disabled = avatar.id === equippedId;
      equip.addEventListener('click', () => {
        this.activeLoadout().avatarId = avatar.id;
        this.saveLoadouts();
        this.render();
        this.setStatus(`${avatar.name} 已设为出征角色。`, 'ok');
      });
      const remove = button('删除', 'ww-btn small is-danger');
      remove.addEventListener('click', () => {
        if (!window.confirm(`删除角色「${avatar.name}」？此操作不可撤销。`)) return;
        this.avatars = this.avatars.filter((a) => a.id !== avatar.id);
        saveAvatars(this.avatars);
        this.loadouts.loadouts.forEach((loadout) => {
          if (loadout.avatarId === avatar.id) loadout.avatarId = null;
        });
        saveLoadoutState(this.loadouts);
        this.onChange();
        this.render();
        this.setStatus('角色已删除。', 'warn');
      });
      actions.append(equip, remove);
      slot.append(actions);
      slots.append(slot);
    }
    slotsCard.append(slots);
    this.body.append(slotsCard);

    this.refreshPreview(false);
  }

  private recognitionSummary(): HTMLDivElement {
    const summary = el('div', 'ww-recognition');
    if (this.recognitionBusy) {
      summary.append(el('div', 'ww-hint', '正在本地加载并运行 Face / Pose 模型…'));
      return summary;
    }
    if (!this.recognition) {
      summary.append(el('div', 'ww-hint', this.sourceCanvas ? '尚未进行人脸与姿态识别；可先抠图，也可直接运行识别。' : '等待图片。'));
      return summary;
    }
    const stats = el('div', 'ww-row');
    stats.append(el('span', 'ww-chip', `人脸 ${this.recognition.face ? `${Math.round(this.recognition.face.confidence * 100)}%` : '未检出'}`));
    stats.append(el('span', 'ww-chip', `姿态 ${this.recognition.pose ? `${Math.round(this.recognition.pose.confidence * 100)}%` : '未检出'}`));
    summary.append(stats);
    for (const note of this.recognition.notes) summary.append(el('div', 'ww-hint ww-warn', note));
    return summary;
  }

  private bindPaint(canvas: HTMLCanvasElement): void {
    let painting = false;
    const paint = (event: PointerEvent): void => {
      this.paintAt(canvas, event);
    };
    canvas.addEventListener('pointerdown', (event) => {
      painting = true;
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      paint(event);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!painting) return;
      event.preventDefault();
      paint(event);
    });
    const stop = (event: PointerEvent): void => {
      if (!painting) return;
      painting = false;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('pointerleave', stop);
  }

  private paintAt(canvas: HTMLCanvasElement, event: PointerEvent): void {
    if (!this.mask) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const radius = Math.max(1.5, (this.brushSize / rect.width) * canvas.width);
    const r2 = radius * radius;
    const minX = Math.max(0, Math.floor(x - radius));
    const maxX = Math.min(canvas.width - 1, Math.ceil(x + radius));
    const minY = Math.max(0, Math.floor(y - radius));
    const maxY = Math.min(canvas.height - 1, Math.ceil(y + radius));
    const value = this.brushMode === 'erase' ? 0 : 255;
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = px + 0.5 - x;
        const dy = py + 0.5 - y;
        if (dx * dx + dy * dy <= r2) this.mask[py * canvas.width + px] = value;
      }
    }
    this.maskOverlay = null;
    this.drawEditor();
    this.schedulePreview();
  }

  private drawEditor(): void {
    const canvas = this.editorCanvas;
    const source = this.sourceCanvas;
    if (!canvas || !source || !this.mask) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (!this.maskOverlay) {
      const overlay = document.createElement('canvas');
      overlay.width = canvas.width;
      overlay.height = canvas.height;
      const octx = overlay.getContext('2d');
      if (!octx) return;
      const data = octx.createImageData(canvas.width, canvas.height);
      for (let i = 0; i < this.mask.length; i++) {
        if (this.mask[i] >= 110) continue;
        data.data[i * 4] = 4;
        data.data[i * 4 + 1] = 7;
        data.data[i * 4 + 2] = 12;
        data.data[i * 4 + 3] = 190;
      }
      octx.putImageData(data, 0, 0);
      this.maskOverlay = overlay;
    }
    ctx.drawImage(this.maskOverlay, 0, 0);
    this.drawLandmarkOverlay(ctx, canvas.width, canvas.height);
  }

  private drawLandmarkOverlay(context: CanvasRenderingContext2D, width: number, height: number): void {
    const recognition = this.recognition;
    if (!this.showLandmarks || !recognition) return;
    const scale = Math.max(1, width / 480);
    context.save();
    context.lineWidth = scale;
    if (recognition.face) {
      const bounds = recognition.face.bounds;
      context.strokeStyle = 'rgba(127, 228, 213, 0.95)';
      context.strokeRect(bounds.x * width, bounds.y * height, bounds.w * width, bounds.h * height);
      context.fillStyle = '#ffd479';
      for (const index of [33, 263, 1, 13, 14, 61, 291, 70, 300]) {
        const point = recognition.face.landmarks[index];
        if (!point) continue;
        context.beginPath();
        context.arc(point.x * width, point.y * height, 1.6 * scale, 0, Math.PI * 2);
        context.fill();
      }
    }
    if (recognition.pose) {
      const links = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
      context.strokeStyle = 'rgba(154, 125, 255, 0.9)';
      context.beginPath();
      for (const [from, to] of links) {
        const a = recognition.pose.landmarks[from];
        const b = recognition.pose.landmarks[to];
        if (!a || !b || a.visibility < 0.3 || b.visibility < 0.3) continue;
        context.moveTo(a.x * width, a.y * height);
        context.lineTo(b.x * width, b.y * height);
      }
      context.stroke();
      context.fillStyle = '#9a7dff';
      for (const point of recognition.pose.landmarks) {
        if (point.visibility < 0.45) continue;
        context.fillRect(point.x * width - scale, point.y * height - scale, 2 * scale, 2 * scale);
      }
    }
    context.restore();
  }

  private async loadPhoto(file: File): Promise<void> {
    this.photoBusy = true;
    this.setStatus('正在读取图片…');
    try {
      const image = await loadPhotoFile(file);
      const maxSide = 900;
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      const width = Math.max(48, Math.round(image.naturalWidth * scale));
      const height = Math.max(48, Math.round(image.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('浏览器无法创建画布');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, width, height);
      this.sourceCanvas = canvas;
      this.sourceImage = image;
      this.mask = manualMask(width, height);
      this.maskOverlay = null;
      this.previewAvatar = null;
      this.previewBlueprint = null;
      this.previewError = '';
      this.recognition = null;
      warmupLandmarks();
      if (!this.avatarName) this.avatarName = '像素行者';
      this.photoBusy = false;
      this.render();
      this.setStatus('图片已载入，正在识别人物…');
      await this.autoSegment();
    } catch (error) {
      this.photoBusy = false;
      this.render();
      this.setStatus(`图片读取失败：${this.errorMessage(error)}`, 'error');
    }
  }

  private async runRecognition(): Promise<void> {
    const source = this.sourceCanvas;
    if (!source || this.recognitionBusy) return;
    this.recognitionBusy = true;
    this.setStatus('正在本地加载人脸与姿态模型，首次运行可能需要几秒…');
    this.render();
    try {
      const recognition = await recognizeLandmarks(source, (stage) => {
        if (this.closed || this.sourceCanvas !== source) return;
        this.setStatus(stage === 'face' ? '正在识别面部表情与五官…' : stage === 'pose' ? '正在识别身体姿态与四肢…' : '语义识别完成，正在重建角色…');
      }, this.mask ?? undefined);
      if (this.closed || this.sourceCanvas !== source) return;
      this.recognition = recognition;
      this.maskOverlay = null;
      this.drawEditor();
      const count = [recognition.face, recognition.pose].filter(Boolean).length;
      this.setStatus(`语义识别完成：${count}/2 模型有效。${recognition.notes[0] ?? '已提取面部、姿态与源图特征。'}`, count ? 'ok' : 'warn');
    } catch (error) {
      if (!this.closed && this.sourceCanvas === source) this.setStatus(`语义识别失败：${this.errorMessage(error)}。仍可使用轮廓重建。`, 'warn');
    } finally {
      this.recognitionBusy = false;
      if (!this.closed && this.sourceCanvas === source) {
        this.render();
        this.refreshPreview();
      }
    }
  }

  private async autoSegment(): Promise<void> {
    if (!this.sourceImage || !this.sourceCanvas) {
      this.setStatus('请先上传一张人物图片。', 'warn');
      return;
    }
    if (this.segmenting) return;
    this.segmenting = true;
    this.setStatus('正在识别人物轮廓：简洁背景会直接抠图，复杂背景会加载本地模型…');
    this.render();
    try {
      const segmented = await segmentPhoto(this.sourceImage);
      if (this.closed) return;
      this.sourceCanvas = segmented.canvas;
      this.mask = segmented.mask;
      this.maskOverlay = null;
      this.previewAvatar = null;
      this.previewBlueprint = null;
      this.previewError = '';
      this.recognition = null;
      const methodText =
        segmented.method === 'alpha'
          ? '已读取原图透明通道'
          : segmented.method === 'background'
            ? '已按背景抠出完整人物，深色衣甲也会保留'
            : '本地模型已分割人物';
      this.setStatus(`识别完成：${methodText}。已沿原图轮廓重塑Q版，保留角/发梢/衣装特征，可用笔刷修正发梢与衣角。`, 'ok');
    } catch (error) {
      if (this.closed) return;
      this.mask = manualMask(this.sourceCanvas.width, this.sourceCanvas.height);
      this.maskOverlay = null;
      this.previewAvatar = null;
      this.previewBlueprint = null;
      this.previewError = '';
      this.recognition = null;
      this.setStatus(`自动识别失败：${this.errorMessage(error)}。已切换为椭圆选区，请手动擦除背景。`, 'warn');
    } finally {
      if (!this.closed) {
        this.segmenting = false;
        this.render();
        await this.runRecognition();
      }
    }
  }

  private schedulePreview(): void {
    if (this.previewTimer !== null) window.clearTimeout(this.previewTimer);
    this.previewTimer = window.setTimeout(() => {
      this.previewTimer = null;
      this.refreshPreview();
    }, 120);
  }

  private refreshPreview(render = true): void {
    if (!this.sourceCanvas || !this.mask) {
      if (this.previewWrap) this.renderPreviewInto(this.previewWrap);
      return;
    }
    try {
      const crop = this.autoCrop
        ? autoCropRect(this.mask, this.sourceCanvas.width, this.sourceCanvas.height)
        : { x: 0, y: 0, w: this.sourceCanvas.width, h: this.sourceCanvas.height };
      const result = forgeAvatar(
        this.sourceCanvas,
        this.mask,
        crop,
        this.settings,
        this.avatarName.trim() || '预览行者',
        this.recognition ?? undefined,
        this.overrides,
      );
      this.previewAvatar = result.avatar;
      this.previewBlueprint = result.blueprint;
      this.previewError = '';
    } catch (error) {
      this.previewAvatar = null;
      this.previewBlueprint = null;
      this.previewError = this.errorMessage(error);
    }
    if (this.previewWrap) this.renderPreviewInto(this.previewWrap);
    if (render) {
      const saveButton = this.root.querySelector<HTMLButtonElement>('[data-save-avatar]');
      if (saveButton) {
        saveButton.disabled = !this.previewAvatar || this.avatars.length >= MAX_AVATARS;
      }
    }
  }

  private renderPreviewInto(container: HTMLDivElement): void {
    container.replaceChildren();
    if (!this.previewAvatar) {
      container.append(el('div', 'ww-photo-empty', this.previewError || '等待人物分割…'));
      return;
    }
    const big = this.previewAvatar.master ? renderAvatarMasterToCanvas(this.previewAvatar, 1) : renderAvatarToCanvas(this.previewAvatar, 3);
    big.className = 'ww-preview ww-preview-big';
    const small = renderAvatarToCanvas(this.previewAvatar, 2);
    small.className = 'ww-preview ww-preview-small';
    const bigStage = el('div', 'ww-preview-stage is-light');
    bigStage.append(big);
    const smallStage = el('div', 'ww-preview-stage is-dark');
    smallStage.append(small);
    const left = el('div');
    left.append(bigStage);
    left.append(
      el(
        'div',
        'ww-preview-caption',
        `高清主图 · ${AVATAR_MASTER_WIDTH}×${AVATAR_MASTER_HEIGHT} · ${this.previewAvatar.master?.palette.length ?? this.previewAvatar.palette.length} 色`,
      ),
    );
    const right = el('div');
    right.append(smallStage);
    right.append(el('div', 'ww-preview-caption', `暗底 · 游戏内 ${AVATAR_W}×${AVATAR_H}`));
    if (this.previewBlueprint) {
      const features = el('div', 'ww-recognition');
      const hairNames = { short: '短发', medium: '中长发', long: '长发' };
      const expressionNames = { neutral: '自然', smile: '微笑', open: '开口', wink: '眨眼', serious: '严肃', tongue: '吐舌笑' };
      const clothes = [
        this.previewBlueprint.clothing.hasCoat ? '外套' : '',
        this.previewBlueprint.clothing.hasSkirt ? '裙装' : '',
        this.previewBlueprint.clothing.hasPants ? '长裤' : '',
        this.previewBlueprint.clothing.hasBoots ? '靴子' : '',
      ].filter(Boolean);
      const accessoryNames = { horns: '双角', ears: '兽耳', helmet: '头盔', goggles: '护目镜', weapon: '武器', cape: '披风', effect: '特效', ornament: '装饰' };
      const accessories = this.previewBlueprint.accessories.map((accessory) => accessoryNames[accessory.kind]);
      const tags = [
        hairNames[this.previewBlueprint.hair.style],
        expressionNames[this.previewBlueprint.face.expression],
        ...clothes,
        ...accessories,
      ].slice(0, 7);
      const chips = el('div', 'ww-row');
      for (const tag of tags) chips.append(el('span', 'ww-chip', tag));
      features.append(chips);
      right.append(features);
    }
    container.append(left, right);
  }

  private saveAvatar(): void {
    if (!this.previewAvatar) {
      this.setStatus(this.previewError || '还没有可保存的像素角色。', 'error');
      return;
    }
    if (this.avatars.length >= MAX_AVATARS) {
      this.setStatus(`最多保存 ${MAX_AVATARS} 名角色，请先删除一个旧角色。`, 'warn');
      return;
    }
    const avatar: PixelAvatar = {
      ...this.previewAvatar,
      id: newId('avatar'),
      name: this.avatarName.trim().slice(0, 12) || '像素行者',
      createdAt: Date.now(),
      palette: [...this.previewAvatar.palette],
      cells: [...this.previewAvatar.cells],
    };
    this.avatars.push(avatar);
    saveAvatars(this.avatars);
    ensureAvatarTextures(this.scene, [avatar]);
    this.activeLoadout().avatarId = avatar.id;
    this.saveLoadouts();
    this.render();
    this.setStatus(`角色「${avatar.name}」已保存并启用。`, 'ok');
  }

  // ---------------- skill tab ----------------

  private draftSkillDef(name = this.draftName, id = this.draftId ?? 'draft'): SkillDefV2 {
    return {
      version: 2,
      id,
      kind: 'combat',
      name: name.trim() || defaultSkillName(this.draftCarrier),
      carrier: this.draftCarrier,
      stages: cloneSkillStages(this.draftStages),
      visual: cloneSkillVisual(this.draftVisual),
      cooldown: this.draftCooldown,
      createdAt: 0,
    };
  }

  private selectedStage(): SkillStage | null {
    return this.draftStages[this.selectedStageIndex] ?? null;
  }

  private moduleBlockReason(module: (typeof SKILL_MODULES)[number], stageIndex = this.selectedStageIndex): string | null {
    const stage = this.draftStages[stageIndex];
    if (!stage) return '请先选择阶段。';
    if (!module.stages.includes(stage.action)) return `仅用于${module.stages.map((action) => ACTION_NAMES[action]).join(' / ')}阶段。`;
    if (module.carriers && !module.carriers.includes(this.draftCarrier)) return `不适用于${carrierDef(this.draftCarrier)?.name ?? '当前载体'}。`;
    if (module.incompatibleCarriers?.includes(this.draftCarrier)) return `与${carrierDef(this.draftCarrier)?.name ?? '当前载体'}互斥。`;
    const owner = this.draftStages.findIndex((item) => item.modules.includes(module.id));
    if (owner !== -1 && owner !== stageIndex) return `已装配在第 ${owner + 1} 阶段，同一模块只能出现一次。`;
    if (module.group === 'move' && module.id !== 'step' && module.id !== 'blink'
      && !stage.modules.includes('step') && !stage.modules.includes('blink')) return '需要先选择踏影或折跃。';
    if (module.group === 'move' && (module.id === 'step' || module.id === 'blink')) {
      const other = module.id === 'step' ? 'blink' : 'step';
      if (stage.modules.includes(other)) return `踏影与折跃互斥，请先移除${moduleDef(other)?.name ?? '另一种位移'}。`;
    }
    for (const required of module.requires ?? []) {
      if (!this.draftStages.some((item) => item.modules.includes(required))) return `需要搭配${moduleDef(required)?.name ?? required}。`;
    }
    return null;
  }

  private toggleModule(id: string, stageIndex = this.selectedStageIndex): void {
    const stage = this.draftStages[stageIndex];
    const module = moduleDef(id);
    if (!stage || !module) return;
    if (stage.modules.includes(id)) {
      const dependents = SKILL_MODULES.filter((item) => item.requires?.includes(id)).map((item) => item.id);
      this.draftStages.forEach((item) => {
        item.modules = item.modules.filter((moduleId) => moduleId !== id && !dependents.includes(moduleId));
      });
      if (stage.action === 'move' && (id === 'step' || id === 'blink')) {
        stage.modules = stage.modules.filter((moduleId) => !['iframe', 'trail', 'phaseStrike'].includes(moduleId));
      }
      return;
    }
    if (this.moduleBlockReason(module, stageIndex)) return;
    stage.modules.push(id);
  }

  private addStage(action: SkillStageAction): void {
    if (this.draftStages.length >= 5) return;
    if ((action === 'move' || action === 'echo') && this.draftStages.some((stage) => stage.action === action)) return;
    const index = this.draftStages.length;
    if (action === 'echo') {
      this.draftStages.forEach((item) => { item.modules = item.modules.filter((id) => id !== 'echo'); });
    }
    const stage: SkillStage = {
      id: `draft-stage-${newId('stage')}`,
      action,
      delay: 0,
      modules: action === 'echo' ? ['echo'] : [],
      ...(action === 'move' ? { distanceBonus: 0 } : {}),
    };
    this.draftStages.push(stage);
    this.draftStages[0].delay = 0;
    this.selectedStageIndex = index;
    this.setStatus(action === 'move' ? '已添加位移阶段，请选择踏影或折跃。' : action === 'echo' ? '已添加回响阶段并自动装配回响模块。' : '已添加续航阶段。', 'info');
  }

  private removeStage(index: number): void {
    if (this.draftStages.length <= 2 || this.draftStages[index]?.action === 'attack') return;
    this.draftStages.splice(index, 1);
    this.selectedStageIndex = clamp(this.selectedStageIndex, 0, this.draftStages.length - 1);
    this.draftStages[0].delay = 0;
  }

  private moveStage(from: number, to: number): void {
    if (from === to || from < 0 || to < 0 || from >= this.draftStages.length || to >= this.draftStages.length) return;
    const [stage] = this.draftStages.splice(from, 1);
    this.draftStages.splice(to, 0, stage);
    this.draftStages[0].delay = 0;
    this.selectedStageIndex = to;
    this.draggedStageIndex = null;
  }

  private setStageDelay(index: number, value: number): void {
    const stage = this.draftStages[index];
    if (!stage || index === 0) return;
    stage.delay = Math.round(clamp(value, 0, 0.6) / 0.06) * 0.06;
  }

  private stopSkillPreview(): void {
    this.skillPreview?.dispose();
    this.skillPreview = null;
    this.previewCanvas = null;
    this.previewPlaying = false;
  }

  private syncPreview(draft: SkillDefV2, sequence: ResolvedSkillSequence | null): void {
    if (!this.previewCanvas || !this.skillPreview) return;
    this.skillPreview.setSpeed(this.previewSpeed);
    this.skillPreview.setBackground(this.previewBackground);
    this.skillPreview.update(draft, sequence, this.selectedStageIndex);
    const play = this.root.querySelector<HTMLButtonElement>('[data-skill-play]');
    const step = this.root.querySelector<HTMLButtonElement>('[data-skill-step]');
    if (play) play.textContent = this.previewPlaying ? '暂停预览' : '播放序列';
    if (step) step.disabled = this.previewPlaying;
  }

  private renderSkillTab(): void {
    const draft = this.draftSkillDef();
    const validation = validateSkill(draft);
    const sequence = validation.sequence;
    const resolved = resolveSkill(draft);
    const cost = skillCost(draft);
    const budget = skillBudget(this.draftCooldown);
    const carrier = carrierDef(this.draftCarrier) ?? SKILL_CARRIERS[0];
    const selected = this.selectedStage();
    const selectedStats = selected
      ? resolveStageStats(selected, carrier)
      : null;
    const editor = el('div', 'ww-skill-editor');

    const config = el('div', 'ww-card');
    config.append(el('h3', undefined, '1 · 载体与视觉'));
    config.append(el('div', 'ww-hint', '载体决定攻击形态；阶段顺序决定节奏。每个角色始终只装配一个主动战技。'));
    const carriers = el('div', 'ww-carriers');
    for (const item of SKILL_CARRIERS) {
      const card = el('button', 'ww-carrier');
      card.type = 'button';
      card.dataset.carrier = item.id;
      card.style.setProperty('--carrier', item.color);
      card.classList.toggle('is-on', this.draftCarrier === item.id);
      card.append(el('span', 'ww-glyph', item.glyph));
      const info = el('span');
      const name = el('span', 'ww-carrier-name');
      name.append(document.createTextNode(item.name));
      name.append(el('em', undefined, `${item.cost} 点`));
      info.append(name, el('span', 'ww-carrier-desc', item.desc));
      card.append(info);
      card.addEventListener('click', () => {
        this.draftCarrier = item.id;
        this.draftStages.forEach((stage) => {
          stage.modules = stage.modules.filter((id) => {
            const module = moduleDef(id);
            if (!module) return false;
            if (module.carriers && !module.carriers.includes(item.id)) return false;
            return !module.incompatibleCarriers?.includes(item.id);
          });
        });
        if (!this.draftName.trim() || this.draftName === defaultSkillName(this.draftCarrier)) this.draftName = defaultSkillName(item.id);
        this.previewPlaying = false;
        this.render();
      });
      carriers.append(card);
    }
    config.append(carriers);
    config.append(el('div', 'ww-section-label', '冷却与技能点预算'));
    const cooldowns = el('div', 'ww-cooldowns');
    for (const tier of COOLDOWN_TIERS) {
      const cd = el('button', 'ww-cd');
      cd.type = 'button';
      cd.dataset.cooldown = String(tier);
      cd.classList.toggle('is-on', this.draftCooldown === tier);
      cd.append(el('strong', undefined, `${tier}s`), el('small', undefined, `预算 ${skillBudget(tier)}`));
      cd.addEventListener('click', () => {
        this.draftCooldown = tier;
        this.previewPlaying = false;
        this.render();
      });
      cooldowns.append(cd);
    }
    config.append(cooldowns);
    const budgetWrap = el('div', 'ww-budget');
    const overBudget = cost > budget;
    budgetWrap.append(el('div', 'ww-row', `技能点 ${cost} / ${budget} · 载体 ${carrier.cost} · 阶段税 ${Math.max(0, this.draftStages.length - 2)}`));
    budgetWrap.firstElementChild?.classList.add('ww-label');
    const bar = el('div', 'ww-budget-bar');
    const fill = el('div', `ww-budget-fill${overBudget ? ' is-over' : ''}`);
    fill.style.width = `${Math.min(100, budget ? (cost / budget) * 100 : 0)}%`;
    bar.append(fill);
    budgetWrap.append(bar);
    config.append(budgetWrap);

    const nameRow = el('div', 'ww-row');
    nameRow.style.marginTop = '12px';
    nameRow.append(el('span', 'ww-label', '战技名'));
    const nameInput = el('input', 'ww-input');
    nameInput.maxLength = 12;
    nameInput.value = this.draftName;
    nameInput.placeholder = defaultSkillName(this.draftCarrier);
    nameInput.dataset.skillName = '';
    nameInput.addEventListener('input', () => {
      this.draftName = nameInput.value;
      this.previewPlaying = false;
      this.syncPreview(this.draftSkillDef(), validateSkill(this.draftSkillDef()).sequence);
    });
    const autoName = button('自动命名', 'ww-btn small');
    autoName.addEventListener('click', () => {
      this.draftName = defaultSkillName(this.draftCarrier);
      this.render();
    });
    nameRow.append(nameInput, autoName);
    config.append(nameRow);

    config.append(el('div', 'ww-section-label', '三层视觉编辑'));
    for (const layer of VISUAL_NAMES) {
      const row = el('div', 'ww-skill-visual-layer');
      const label = el('label', 'ww-check');
      const checkbox = el('input');
      checkbox.type = 'checkbox';
      checkbox.checked = this.draftVisual[layer.id].enabled;
      checkbox.dataset.visualLayer = layer.id;
      checkbox.addEventListener('change', () => {
        this.draftVisual[layer.id].enabled = checkbox.checked;
        this.previewPlaying = false;
        this.render();
      });
      label.append(checkbox, document.createTextNode(`${layer.name} · ${layer.desc}`));
      const select = el('select');
      select.setAttribute('aria-label', `${layer.name}强度`);
      select.dataset.visualIntensity = layer.id;
      for (const [value, text] of [['0', '轻量'], ['1', '普通'], ['2', '强烈']] as const) {
        const option = el('option', undefined, text);
        option.value = value;
        select.append(option);
      }
      select.value = String(this.draftVisual[layer.id].intensity);
      select.addEventListener('change', () => {
        this.draftVisual[layer.id] = { enabled: checkbox.checked, intensity: Number(select.value) as SkillVisualLayer['intensity'] };
        this.previewPlaying = false;
        this.render();
      });
      row.append(label, select);
      config.append(row);
    }
    config.append(el('div', 'ww-hint', '强度只改变视觉密度，不影响伤害、技能点或冷却。'));

    const timeline = el('div', 'ww-card');
    timeline.append(el('h3', undefined, `2 · 受控时间线 ${this.draftStages.length}/5`));
    timeline.append(el('div', 'ww-hint', '按数组顺序施放；段间延迟 0–0.60 秒，步进 0.06 秒。拖拽或使用方向按钮排序，第一阶段延迟固定为 0。'));
    const stageList = el('div', 'ww-skill-timeline');
    stageList.dataset.skillTimeline = '';
    this.draftStages.forEach((stage, index) => {
      const stageErrors = validation.errors.filter((error) => error.stageIndex === index);
      const card = el('div', `ww-skill-stage${index === this.selectedStageIndex ? ' is-on' : ''}${stageErrors.length ? ' is-invalid' : ''}${this.draggedStageIndex === index ? ' is-dragging' : ''}`);
      card.tabIndex = 0;
      card.dataset.stageIndex = String(index);
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `选择第 ${index + 1} 阶段：${ACTION_NAMES[stage.action]}`);
      card.setAttribute('aria-pressed', String(index === this.selectedStageIndex));
      card.addEventListener('click', (event) => {
        if (event.target !== card && (event.target as HTMLElement).closest('button, input, select, textarea, a')) return;
        this.selectedStageIndex = index;
        this.previewPlaying = false;
        this.render();
      });
      card.addEventListener('keydown', (event) => {
        if (event.target !== card) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.selectedStageIndex = index;
          this.previewPlaying = false;
          this.render();
          this.root.querySelector<HTMLElement>(`[data-stage-index="${index}"]`)?.focus();
        }
        if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
          event.preventDefault();
          this.moveStage(index, index + (event.key === 'ArrowLeft' ? -1 : 1));
          this.render();
          this.root.querySelector<HTMLElement>(`[data-stage-index="${this.selectedStageIndex}"]`)?.focus();
        }
      });
      const number = el('span', 'ww-skill-stage-index', String(index + 1));
      const content = el('div');
      const head = el('div', 'ww-skill-stage-head');
      head.append(el('b', undefined, ACTION_NAMES[stage.action]));
      const duration = sequence?.stages[index]?.duration ?? ({ attack: 0.3, move: 0.2, echo: 0.24, utility: 0.18 }[stage.action]);
      head.append(el('span', undefined, `激活 ${duration.toFixed(2)}s`));
      if (stage.action === 'attack') head.append(el('span', 'ww-badge violet', '唯一主攻'));
      content.append(head);
      const modules = stage.modules.map((id) => moduleDef(id)?.name ?? id).join(' · ');
      content.append(el('div', 'ww-skill-stage-sub', modules || (stage.action === 'move' ? '尚未选择位移方式' : stage.action === 'utility' ? '尚未选择续航模块' : '基础载体攻击')));
      if (stageErrors.length) content.append(el('div', 'ww-skill-stage-sub ww-error', stageErrors.map((error) => error.message).join('；')));
      const tools = el('div', 'ww-skill-stage-tools');
      const drag = canvasButton('⠿ 拖拽', `拖拽排序第 ${index + 1} 阶段`);
      drag.dataset.stageDrag = String(index);
      drag.style.cursor = 'grab';
      drag.addEventListener('pointerdown', (event) => {
        this.draggedStageIndex = index;
        drag.setPointerCapture(event.pointerId);
        card.classList.add('is-dragging');
        event.preventDefault();
      });
      drag.addEventListener('pointermove', (event) => {
        if (this.draggedStageIndex !== index) return;
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-stage-index]');
        if (target && Number(target.dataset.stageIndex) !== index) card.classList.remove('is-dragging');
      });
      drag.addEventListener('pointerup', (event) => {
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-stage-index]');
        const to = target ? Number(target.dataset.stageIndex) : index;
        if (drag.hasPointerCapture(event.pointerId)) drag.releasePointerCapture(event.pointerId);
        this.moveStage(index, Number.isFinite(to) ? to : index);
        this.render();
      });
      drag.addEventListener('pointercancel', () => {
        this.draggedStageIndex = null;
        this.render();
      });
      const left = canvasButton('← 前移', `第 ${index + 1} 阶段前移`);
      left.disabled = index === 0;
      left.addEventListener('click', () => { this.moveStage(index, index - 1); this.render(); });
      const right = canvasButton('后移 →', `第 ${index + 1} 阶段后移`);
      right.disabled = index === this.draftStages.length - 1;
      right.addEventListener('click', () => { this.moveStage(index, index + 1); this.render(); });
      const remove = canvasButton('删除', stage.action === 'attack' ? '唯一主攻击不可删除' : `删除第 ${index + 1} 阶段`, 'ww-btn small is-danger');
      remove.disabled = stage.action === 'attack' || this.draftStages.length <= 2;
      remove.addEventListener('click', () => { this.removeStage(index); this.render(); });
      tools.append(drag, left, right, remove);
      content.append(tools);
      const delay = el('div', 'ww-skill-delay');
      delay.append(el('span', undefined, '段间延迟'));
      const range = el('input');
      range.type = 'range';
      range.min = '0';
      range.max = '0.6';
      range.step = '0.06';
      range.value = String(stage.delay);
      range.disabled = index === 0;
      range.dataset.stageDelay = String(index);
      range.setAttribute('aria-label', `第 ${index + 1} 阶段延迟`);
      const minus = canvasButton('−', `减少第 ${index + 1} 阶段延迟`);
      minus.disabled = index === 0 || stage.delay <= 0;
      minus.addEventListener('click', () => { this.setStageDelay(index, stage.delay - 0.06); this.render(); });
      const plus = canvasButton('+', `增加第 ${index + 1} 阶段延迟`);
      plus.disabled = index === 0 || stage.delay >= 0.6;
      plus.addEventListener('click', () => { this.setStageDelay(index, stage.delay + 0.06); this.render(); });
      const output = el('output', undefined, index === 0 ? '0.00s · 固定' : `${stage.delay.toFixed(2)}s`);
      range.addEventListener('input', () => {
        this.setStageDelay(index, Number(range.value));
        output.textContent = index === 0 ? '0.00s · 固定' : `${this.draftStages[index].delay.toFixed(2)}s`;
        this.previewPlaying = false;
        this.syncPreview(this.draftSkillDef(), validateSkill(this.draftSkillDef()).sequence);
      });
      delay.append(minus, range, plus, output);
      content.append(delay);
      card.append(number, content);
      stageList.append(card);
    });
    timeline.append(stageList);

    const addRow = el('div', 'ww-row');
    addRow.style.marginTop = '9px';
    for (const action of ['move', 'echo', 'utility'] as const) {
      const exists = action !== 'utility' && this.draftStages.some((stage) => stage.action === action);
      const add = button(`+ ${ACTION_NAMES[action]}`, 'ww-btn small');
      add.dataset.addStage = action;
      add.disabled = this.draftStages.length >= 5 || exists;
      add.title = exists ? `每个战技最多一个${ACTION_NAMES[action]}阶段` : this.draftStages.length >= 5 ? '最多五个阶段' : `添加${ACTION_NAMES[action]}阶段`;
      add.addEventListener('click', () => { this.addStage(action); this.render(); });
      addRow.append(add);
    }
    timeline.append(addRow);
    if (this.draftStages.length >= 5) timeline.append(el('div', 'ww-hint', '已达到五阶段上限。主攻击唯一且不可删除。'));

    timeline.append(el('div', 'ww-section-label', `当前第 ${this.selectedStageIndex + 1} 阶段 · ${selected ? ACTION_NAMES[selected.action] : '未选择'}模块`));
    timeline.append(el('div', 'ww-hint', '仅显示允许用于当前阶段与载体的模块。依赖、互斥和跨阶段重复会实时禁用。'));
    const modules = el('div', 'ww-modules');
    for (const module of SKILL_MODULES.filter((item) => selected && item.stages.includes(selected.action))) {
      const checked = selected?.modules.includes(module.id) ?? false;
      const blocked = selected ? this.moduleBlockReason(module) : null;
      const item = el('button', 'ww-module');
      item.type = 'button';
      item.dataset.skillModule = module.id;
      item.classList.toggle('is-on', checked);
      item.disabled = Boolean(blocked) && !checked;
      item.title = blocked ?? (checked ? '点击移除此模块' : module.desc);
      const head = el('div', 'ww-module-head');
      head.append(el('strong', undefined, `${module.glyph} ${module.name}`), el('span', 'tag', `${module.cost} 点`));
      item.append(head, el('div', 'ww-module-desc', blocked ? blocked : module.desc));
      item.addEventListener('click', () => {
        this.toggleModule(module.id);
        this.previewPlaying = false;
        this.render();
      });
      modules.append(item);
    }
    timeline.append(modules);
    if (selected?.action === 'move') {
      const distanceRow = el('div', 'ww-row');
      distanceRow.append(el('span', 'ww-label', '距离加成'));
      const distance = el('input', 'ww-range');
      distance.type = 'range'; distance.min = '0'; distance.max = '50'; distance.step = '1';
      distance.value = String(selected.distanceBonus ?? 0);
      distance.dataset.moveDistance = '';
      const label = el('span', 'ww-label', `+${selected.distanceBonus ?? 0}`);
      distance.addEventListener('input', () => {
        if (!selected) return;
        selected.distanceBonus = clamp(Number(distance.value) || 0, 0, 50);
        label.textContent = `+${selected.distanceBonus}`;
        this.previewPlaying = false;
        this.syncPreview(this.draftSkillDef(), validateSkill(this.draftSkillDef()).sequence);
      });
      distanceRow.append(distance, label);
      timeline.append(distanceRow);
    }

    const preview = el('div', 'ww-card ww-skill-preview');
    preview.append(el('h3', undefined, '3 · 实时预览与统计'));
    preview.append(el('div', 'ww-hint', sequence ? '按解析后的阶段顺序播放；暂停时展示当前选中阶段的载体效果。' : '草稿尚未通过完整验证；预览仍展示选中阶段，修复错误后方可保存。'));
    const canvas = el('canvas', 'ww-skill-preview-canvas');
    canvas.dataset.skillPreview = '';
    canvas.setAttribute('aria-label', '战技 Canvas2D 实时预览');
    this.previewCanvas = canvas;
    this.skillPreview = new SkillWorkshopPreview(canvas);
    this.skillPreview.setFrameCallback(() => {
      this.previewPlaying = this.skillPreview?.isPlaying() ?? false;
      const play = this.root.querySelector<HTMLButtonElement>('[data-skill-play]');
      const step = this.root.querySelector<HTMLButtonElement>('[data-skill-step]');
      if (play) play.textContent = this.previewPlaying ? '暂停预览' : '播放序列';
      if (step) step.disabled = this.previewPlaying;
    });
    preview.append(canvas);
    const controls = el('div', 'ww-row');
    controls.style.marginTop = '8px';
    const play = button(this.previewPlaying ? '暂停预览' : '播放序列', 'ww-btn small is-primary');
    play.dataset.skillPlay = '';
    play.addEventListener('click', () => {
      if (!this.skillPreview) return;
      if (this.skillPreview.isPlaying()) this.skillPreview.pause();
      else this.skillPreview.play();
    });
    const step = canvasButton('单段推进', '暂停并推进到下一个阶段');
    step.dataset.skillStep = '';
    step.disabled = this.previewPlaying;
    step.addEventListener('click', () => {
      if (!this.skillPreview) return;
      this.skillPreview.stepStage();
      this.selectedStageIndex = this.draftStages.findIndex((stage) => stage.id === this.skillPreview?.currentStageId);
      this.render();
    });
    const speed = el('select', 'ww-select');
    speed.dataset.skillSpeed = '';
    speed.setAttribute('aria-label', '预览速度');
    speed.style.maxWidth = '90px';
    for (const value of [0.5, 1, 1.5]) {
      const option = el('option', undefined, `${value}× 速度`);
      option.value = String(value);
      speed.append(option);
    }
    speed.value = String(this.previewSpeed);
    speed.addEventListener('change', () => {
      this.previewSpeed = Number(speed.value) || 1;
      this.skillPreview?.setSpeed(this.previewSpeed);
    });
    const background = el('select', 'ww-select');
    background.dataset.skillBackground = '';
    background.setAttribute('aria-label', '预览背景');
    background.style.maxWidth = '100px';
    for (const [value, label] of [['moss', '苔境'], ['ruin', '墓园'], ['volcano', '火山']] as const) {
      const option = el('option', undefined, label);
      option.value = value;
      background.append(option);
    }
    background.value = this.previewBackground;
    background.addEventListener('change', () => {
      this.previewBackground = background.value as typeof this.previewBackground;
      this.skillPreview?.setBackground(this.previewBackground);
    });
    controls.append(play, step, speed, background);
    preview.append(controls);

    const stats = el('div', 'ww-skill-stat-grid');
    const statItems: Array<[string, string]> = [
      ['总时长', sequence ? `${sequence.totalDuration.toFixed(2)}s` : '待修复'],
      ['理论伤害', sequence ? sequence.stages.reduce((sum, item) => sum + item.stats.damage * (item.action === 'echo' ? 0.55 : 1), 0).toFixed(1) : '—'],
      ['冷却', `${this.draftCooldown}s`],
      ['技能点', `${cost}/${budget}`],
      ['阶段数', `${this.draftStages.length}/5`],
      ['暴击率', `${Math.round((selectedStats?.critChance ?? 0) * 100)}%`],
      ['本段伤害', selectedStats ? selectedStats.damage.toFixed(1) : '—'],
      ['本段范围', selectedStats && selectedStats.radius > 0 ? selectedStats.radius.toFixed(0) : selectedStats && selectedStats.width > 0 ? selectedStats.width.toFixed(0) : '—'],
      ['位移距离', selectedStats?.distance ? selectedStats.distance.toFixed(0) : '—'],
    ];
    for (const [label, value] of statItems) {
      const item = el('div', 'ww-skill-stat');
      item.append(document.createTextNode(label), el('b', undefined, value));
      stats.append(item);
    }
    preview.append(stats);
    if (!validation.ok) {
      const errors = el('ul', 'ww-skill-errors');
      for (const error of validation.errors) errors.append(el('li', undefined, `${error.stageIndex !== undefined ? `第 ${error.stageIndex + 1} 阶段：` : ''}${error.message}`));
      preview.append(errors);
    } else {
      preview.append(el('div', 'ww-hint ww-ok', sequence ? skillSummary(sequence) : '配置有效。'));
    }
    if (selectedStats) {
      const traits = [
        selectedStats.burn ? '灼烧' : '', selectedStats.freeze ? '冻结' : '', selectedStats.slow ? '凝滞' : '',
        selectedStats.heavy ? '重击' : '', selectedStats.trail ? '残影' : '', selectedStats.ward ? '护盾' : '',
      ].filter(Boolean);
      if (traits.length) preview.append(el('div', 'ww-hint', `本段效果：${traits.join(' · ')}`));
    }

    editor.append(config, timeline, preview);
    this.body.replaceChildren(editor);
    this.syncPreview(draft, sequence);
    this.renderSkillLibrary();
  }

  private loadSkillDraft(skill: SkillDef, saveAs: boolean): void {
    const stages = skill.version === 2 ? skill.stages : defaultSkillStages();
    this.draftId = saveAs || skill.version !== 2 ? null : skill.id;
    this.draftSourceBuiltin = BUILTIN_SKILLS.some((item) => item.id === skill.id);
    this.draftCarrier = skill.carrier;
    this.draftCooldown = skill.cooldown;
    this.draftStages = cloneSkillStages(stages, saveAs || this.draftSourceBuiltin);
    this.selectedStageIndex = 0;
    this.draftVisual = skill.version === 2 ? cloneSkillVisual(skill.visual) : defaultSkillVisual();
    this.draftName = saveAs ? `${skill.name}副本`.slice(0, 12) : skill.name;
    this.previewPlaying = false;
    this.render();
    this.body.scrollTop = 0;
    this.setStatus(saveAs ? `已载入「${skill.name}」的完整阶段，保存为新的 v2 战技。` : this.draftSourceBuiltin ? `正在编辑内置战技「${skill.name}」；保存时会另存为，不修改内置配置。` : `正在编辑「${skill.name}」，阶段顺序、延迟与视觉层已完整保留。`, 'info');
  }

  private resetSkillDraft(): void {
    this.draftId = null;
    this.draftSourceBuiltin = false;
    this.draftCarrier = 'sword';
    this.draftCooldown = 10;
    this.draftStages = defaultSkillStages();
    this.selectedStageIndex = 0;
    this.draftVisual = defaultSkillVisual();
    this.draftName = '';
    this.previewPlaying = false;
    this.render();
    this.setStatus('已新建三段战技草稿。');
  }

  private renderSkillLibrary(): void {
    const actions = el('div', 'ww-card');
    actions.style.marginTop = '12px';
    const full = this.skills.length >= MAX_SKILLS_PER_KIND;
    actions.append(el('h3', undefined, `保存草稿 · 自定义槽 ${this.skills.length}/${MAX_SKILLS_PER_KIND}`));
    actions.append(el('div', 'ww-hint', this.draftId ? '正在编辑已有自定义战技；保存会覆盖原配置，并自动装配到当前配装。' : this.draftSourceBuiltin ? '正在编辑内置战技；保存会创建新的 v2 副本，不覆盖内置配置。' : '保存会创建新的 v2 战技，并自动装配到当前配装。每个角色只有一个主动技能槽。'));
    if (full && !this.draftId) actions.append(el('div', 'ww-hint ww-error', `自定义战技槽已满（${MAX_SKILLS_PER_KIND}/${MAX_SKILLS_PER_KIND}）。请先删除一个旧战技；系统不会自动覆盖。`));
    const row = el('div', 'ww-skill-footer-actions');
    const saveLabel = this.draftId ? '保存修改并启用' : this.draftSourceBuiltin ? '另存为并启用' : '保存并启用';
    const save = button(saveLabel, 'ww-btn is-primary');
    save.dataset.saveSkill = '';
    save.disabled = !validateSkill(this.draftSkillDef()).ok;
    save.title = full && !this.draftId ? '自定义槽已满，请先删除旧战技' : '通过真实验证后保存并启用';
    save.addEventListener('click', () => this.saveSkill());
    const saveAs = button('另存为副本', 'ww-btn');
    saveAs.dataset.saveSkillAs = '';
    saveAs.disabled = !validateSkill(this.draftSkillDef()).ok;
    saveAs.addEventListener('click', () => this.saveSkill(true));
    const reset = button('新建战技', 'ww-btn small');
    reset.addEventListener('click', () => this.resetSkillDraft());
    row.append(save, saveAs, reset);
    actions.append(row);
    this.body.append(actions);

    const customCard = el('div', 'ww-card');
    customCard.style.marginTop = '12px';
    customCard.append(el('h3', undefined, `自定义战技 · ${this.skills.length}/${MAX_SKILLS_PER_KIND}`));
    const customList = el('div', 'ww-saved-list');
    const activeSkillId = this.activeLoadout().skillId;
    for (const skill of this.skills) customList.append(this.buildSkillRow(skill, false, activeSkillId === skill.id));
    if (!this.skills.length) customList.append(el('div', 'ww-empty', '还没有自定义战技。编辑上方草稿并保存第一套。'));
    customCard.append(customList);
    const slots = el('div', 'ww-skill-slots');
    for (let index = 0; index < MAX_SKILLS_PER_KIND; index++) {
      const skill = this.skills[index];
      const slot = el('div', `ww-skill-slot${skill ? ' is-filled' : ''}`, skill ? `${index + 1} · ${skill.name}` : `${index + 1} · 空自定义槽`);
      slots.append(slot);
    }
    customCard.append(slots);
    this.body.append(customCard);

    const presetCard = el('div', 'ww-card');
    presetCard.style.marginTop = '12px';
    presetCard.append(el('h3', undefined, `内置战技图鉴 · ${BUILTIN_SKILLS.length} 套`));
    presetCard.append(el('div', 'ww-hint', '全部内置序列均可启用、编辑或另存为。筛选只影响图鉴显示，不会改变当前草稿。'));
    const filters = el('div', 'ww-skill-filters');
    const carrierSelect = el('select');
    carrierSelect.dataset.filterCarrier = '';
    carrierSelect.setAttribute('aria-label', '按载体筛选内置战技');
    carrierSelect.append(new Option('全部载体', 'all'));
    for (const carrier of SKILL_CARRIERS) carrierSelect.append(new Option(carrier.name, carrier.id));
    carrierSelect.value = this.presetCarrier;
    carrierSelect.addEventListener('change', () => { this.presetCarrier = carrierSelect.value; this.render(); });
    const styleSelect = el('select');
    styleSelect.dataset.filterStyle = '';
    styleSelect.setAttribute('aria-label', '按战斗风格筛选内置战技');
    styleSelect.append(new Option('全部风格', 'all'));
    for (const carrier of SKILL_CARRIERS) styleSelect.append(new Option(STYLE_NAMES[carrier.style] ?? carrier.style, carrier.style));
    styleSelect.value = this.presetStyle;
    styleSelect.addEventListener('change', () => { this.presetStyle = styleSelect.value; this.render(); });
    const cooldownSelect = el('select');
    cooldownSelect.dataset.filterCooldown = '';
    cooldownSelect.setAttribute('aria-label', '按冷却筛选内置战技');
    cooldownSelect.append(new Option('全部冷却', 'all'));
    for (const cooldown of COOLDOWN_TIERS) cooldownSelect.append(new Option(`${cooldown} 秒`, String(cooldown)));
    cooldownSelect.value = this.presetCooldown;
    cooldownSelect.addEventListener('change', () => { this.presetCooldown = cooldownSelect.value; this.render(); });
    filters.append(carrierSelect, styleSelect, cooldownSelect);
    presetCard.append(filters);
    const presets = el('div', 'ww-skill-catalog');
    presets.dataset.builtinSkills = '';
    const filtered = BUILTIN_SKILLS.filter((skill) => {
      const def = carrierDef(skill.carrier);
      return (this.presetCarrier === 'all' || skill.carrier === this.presetCarrier)
        && (this.presetStyle === 'all' || def?.style === this.presetStyle)
        && (this.presetCooldown === 'all' || skill.cooldown === Number(this.presetCooldown));
    });
    for (const skill of filtered) presets.append(this.buildSkillRow(skill, true, activeSkillId === skill.id));
    if (!filtered.length) presets.append(el('div', 'ww-empty', '没有符合筛选条件的内置战技。'));
    presetCard.append(presets);
    this.body.append(presetCard);
  }

  private miniTimeline(skill: SkillDef, color: string): HTMLDivElement {
    const row = el('div', 'ww-skill-mini');
    row.style.setProperty('--carrier', color);
    const stages = skill.version === 2 ? skill.stages : [];
    for (const stage of stages) {
      const item = el('span', undefined, `${ACTION_NAMES[stage.action]}${stage.delay ? ` +${stage.delay.toFixed(2)}s` : ''}`);
      item.title = stage.modules.map((id) => moduleDef(id)?.name ?? id).join(' · ') || '基础效果';
      row.append(item);
    }
    return row;
  }

  private buildSkillRow(skill: SkillDef, builtin: boolean, active: boolean): HTMLDivElement {
    const row = el('div', 'ww-saved');
    row.dataset.skillId = skill.id;
    row.dataset.builtin = String(builtin);
    row.classList.toggle('is-on', active);
    const carrier = carrierDef(skill.carrier);
    const glyph = el('div', 'ww-saved-glyph', carrier?.glyph ?? '技');
    glyph.style.setProperty('--carrier', carrier?.color ?? '#7fe4d5');
    const main = el('div', 'ww-saved-main');
    const name = el('div', 'ww-saved-name', `${skill.name}${builtin ? ' · 内置' : ''}`);
    const resolved = resolveSkill(skill);
    const sequence = skill.version === 2 ? skill.stages : [];
    main.append(name, this.miniTimeline(skill, carrier?.color ?? '#7fe4d5'));
    main.append(el('div', 'ww-saved-sub', resolved ? `${skill.cooldown}s 冷却 · ${sequence.length} 段 · ${skillSummary(resolved)} · ${carrier?.keywords.join(' / ') ?? ''}` : '配置已失效，请编辑修复'));
    const actions = el('div', 'ww-slot-actions');
    const equip = button(active ? '已启用' : '启用', 'ww-btn small');
    equip.dataset.equipSkill = skill.id;
    equip.disabled = active;
    equip.addEventListener('click', () => {
      this.activeLoadout().skillId = skill.id;
      this.saveLoadouts();
      this.render();
      this.setStatus(`战技「${skill.name}」已装配。当前角色仍只有一个主动技能槽。`, 'ok');
    });
    actions.append(equip);
    const edit = button(builtin ? '编辑副本' : '编辑', 'ww-btn small');
    edit.dataset.editSkill = skill.id;
    edit.addEventListener('click', () => this.loadSkillDraft(skill, false));
    actions.append(edit);
    if (builtin) {
      const copy = button('另存为', 'ww-btn small');
      copy.dataset.copySkill = skill.id;
      copy.addEventListener('click', () => this.loadSkillDraft(skill, true));
      actions.append(copy);
    } else {
      const remove = button('删除', 'ww-btn small is-danger');
      remove.dataset.deleteSkill = skill.id;
      remove.addEventListener('click', () => {
        if (!window.confirm(`删除战技「${skill.name}」？引用它的配装将回退到默认战技。`)) return;
        const next = this.skills.filter((item) => item.id !== skill.id);
        if (!saveSkills(next)) {
          this.setStatus('删除未能写入本地存档，请检查浏览器存储权限。', 'error');
          return;
        }
        this.skills = next;
        this.loadouts.loadouts.forEach((loadout) => {
          if (loadout.skillId === skill.id) loadout.skillId = BUILTIN_SKILLS[0].id;
        });
        saveLoadoutState(this.loadouts);
        this.onChange();
        if (this.draftId === skill.id) this.resetSkillDraft();
        else this.render();
        this.setStatus('战技已删除，引用它的配装已回退到默认战技。', 'warn');
      });
      actions.append(remove);
    }
    row.append(glyph, main, actions);
    return row;
  }

  private saveSkill(saveAs = false): void {
    const editing = !saveAs && !this.draftSourceBuiltin && this.draftId ? this.skills.find((skill) => skill.id === this.draftId) : null;
    const id = editing?.id ?? newId('skill');
    const name = (this.draftName.trim() || defaultSkillName(this.draftCarrier)).slice(0, 12);
    const candidate: SkillDefV2 = {
      ...this.draftSkillDef(name, id),
      createdAt: editing?.createdAt ?? Date.now(),
    };
    const validation = validateSkill(candidate);
    const resolved = resolveSkill(candidate);
    if (!validation.ok || !resolved) {
      this.setStatus(`无法保存：${validation.errors.map((error) => error.message).join('；') || '战技配置无效。'}`, 'error');
      return;
    }
    if (!editing && this.skills.length >= MAX_SKILLS_PER_KIND) {
      this.setStatus(`无法保存：自定义战技槽已满（${MAX_SKILLS_PER_KIND}/${MAX_SKILLS_PER_KIND}）。请先删除一个旧战技，未覆盖任何配置。`, 'error');
      return;
    }
    const next = editing ? this.skills.map((skill) => skill.id === id ? candidate : skill) : [...this.skills, candidate];
    if (!saveSkills(next)) {
      this.setStatus(`无法保存：自定义战技槽已满（最多 ${MAX_SKILLS_PER_KIND} 个）。请先删除一个旧战技；当前草稿与旧存档均未改变。`, 'error');
      return;
    }
    this.skills = next;
    this.draftId = candidate.id;
    this.draftSourceBuiltin = false;
    this.draftName = candidate.name;
    this.activeLoadout().skillId = candidate.id;
    this.saveLoadouts();
    this.render();
    this.setStatus(`战技「${candidate.name}」已${editing ? '更新' : saveAs ? '另存为 v2 战技并' : '保存'}启用。`, 'ok');
  }

  // ---------------- loadout tab ----------------

  private renderLoadoutTab(): void {
    const wrap = el('div', 'ww-card');
    wrap.append(el('h3', undefined, '出征配装'));
    wrap.append(
      el(
        'div',
        'ww-hint',
        '角色和战技完全自由混搭。点击“设为出征”切换当前配装；关闭工坊后从大厅出征即可生效。',
      ),
    );
    const list = el('div', 'ww-loadouts');
    list.style.marginTop = '10px';
    for (const loadout of this.loadouts.loadouts) {
      list.append(this.buildLoadoutCard(loadout));
    }
    wrap.append(list);
    this.body.replaceChildren(wrap);
  }

  private buildLoadoutCard(loadout: LoadoutDef): HTMLDivElement {
    const card = el('div', 'ww-loadout');
    const isActive = loadout.id === this.loadouts.activeId;
    card.classList.toggle('is-on', isActive);

    const face = el('div', 'ww-loadout-face');
    const avatar = this.avatars.find((a) => a.id === loadout.avatarId);
    face.append(avatar ? renderAvatarToCanvas(avatar, 4) : this.placeholderAvatar());
    card.append(face);

    const fields = el('div', 'ww-loadout-fields');
    const nameRow = el('div', 'ww-row');
    const nameInput = el('input', 'ww-input');
    nameInput.maxLength = 10;
    nameInput.value = loadout.name;
    nameInput.style.fontSize = '12px';
    nameInput.addEventListener('change', () => {
      loadout.name = nameInput.value.trim().slice(0, 10) || `配装 ${this.loadouts.loadouts.indexOf(loadout) + 1}`;
      saveLoadoutState(this.loadouts);
      this.onChange();
      this.render();
    });
    nameRow.append(nameInput);
    if (isActive) nameRow.append(el('span', 'ww-badge', '当前'));
    fields.append(nameRow);

    const avatarRow = el('div', 'ww-row');
    avatarRow.append(el('span', 'ww-label', '角色'));
    const avatarSelect = el('select', 'ww-select');
    const defaultOption = el('option', undefined, '默认行者');
    defaultOption.value = '';
    avatarSelect.append(defaultOption);
    for (const avatar of this.avatars) {
      const option = el('option', undefined, avatar.name);
      option.value = avatar.id;
      avatarSelect.append(option);
    }
    avatarSelect.value = loadout.avatarId ?? '';
    avatarSelect.addEventListener('change', () => {
      loadout.avatarId = avatarSelect.value || null;
      saveLoadoutState(this.loadouts);
      this.onChange();
      this.render();
    });
    avatarRow.append(avatarSelect);
    fields.append(avatarRow);

    const skillRow = el('div', 'ww-row');
    skillRow.append(el('span', 'ww-label', '战技'));
    const skillSelect = el('select', 'ww-select');
    for (const skill of [...BUILTIN_SKILLS, ...this.skills]) {
      const option = el('option', undefined, `${skill.name} · ${skill.cooldown}s`);
      option.value = skill.id;
      skillSelect.append(option);
    }
    skillSelect.value = this.skillForId(loadout.skillId).id;
    skillSelect.addEventListener('change', () => {
      loadout.skillId = skillSelect.value;
      saveLoadoutState(this.loadouts);
      this.onChange();
      this.render();
    });
    skillRow.append(skillSelect);
    fields.append(skillRow);

    const currentSkill = resolveSkill(this.skillForId(loadout.skillId));
    fields.append(
      el('div', 'ww-hint', currentSkill ? skillSummary(currentSkill) : '该战技配置已失效，请重新选择。'),
    );
    card.append(fields);

    const setActive = button(isActive ? '已出征' : '设为出征', isActive ? 'ww-btn small' : 'ww-btn is-primary small');
    setActive.disabled = isActive;
    setActive.addEventListener('click', () => {
      this.loadouts.activeId = loadout.id;
      saveLoadoutState(this.loadouts);
      this.onChange();
      this.render();
      this.setStatus(`当前配装：${loadout.name}。`, 'ok');
    });
    card.append(setActive);
    return card;
  }

  private placeholderAvatar(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1c2233';
      ctx.fillRect(12, 10, 24, 22);
      ctx.fillStyle = '#2b3550';
      ctx.fillRect(10, 34, 28, 22);
      ctx.fillStyle = '#7fe4d5';
      ctx.fillRect(18, 18, 4, 4);
      ctx.fillRect(28, 18, 4, 4);
    }
    return canvas;
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}