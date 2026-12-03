import Phaser from 'phaser';
import { FONT_STACK, GAME_H, GAME_W, RARITY_COLORS } from '../constants';
import type { HudState, WeaponData } from '../types';
import { avatarTextureKey } from '../custom/customStore';
import { weaponIconKey } from '../art';
import { weaponMod } from '../data/mods';
import { touchInput } from '../core/input';
import { UI, TXT, plate, cornerTicks, rivets } from '../uiTheme';
import type { GameScene } from './GameScene';

interface WeaponCardView {
  root: Phaser.GameObjects.Container;
  cd: Phaser.GameObjects.Rectangle;
  weapon: WeaponData | null;
}

interface SkillCardView {
  root: Phaser.GameObjects.Container;
  fill: Phaser.GameObjects.Rectangle;
  name: Phaser.GameObjects.Text;
  glyph: Phaser.GameObjects.Text;
  key: Phaser.GameObjects.Text;
  cdText: Phaser.GameObjects.Text;
  accent: Phaser.GameObjects.Rectangle;
  stageText: Phaser.GameObjects.Text;
  stageFill: Phaser.GameObjects.Rectangle;
  stagePips: Phaser.GameObjects.Graphics;
}

const TOP_H = 64;
const BAR_W = 430;
const TOUCH_L = { x: 112, y: 430 };
const TOUCH_R = { x: 848, y: 430 };

function hexColor(value: number): string {
  return `#${value.toString(16).padStart(6, '0')}`;
}

function shortSkillName(name: string, max = 6): string {
  return name.length > max ? `${name.slice(0, max)}…` : name;
}

function shortLabel(name: string, max: number): string {
  return name.length > max ? `${name.slice(0, max)}…` : name;
}

export class UIScene extends Phaser.Scene {
  private gs!: GameScene;
  private hud!: HudState;

  private hpFill!: Phaser.GameObjects.Rectangle;
  private hpBg!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private hpIcon!: Phaser.GameObjects.Image;
  private shieldFill!: Phaser.GameObjects.Rectangle;
  private shieldBg!: Phaser.GameObjects.Rectangle;
  private shieldText!: Phaser.GameObjects.Text;
  private shieldIcon!: Phaser.GameObjects.Image;
  private energyIcon!: Phaser.GameObjects.Image;
  private energyBg!: Phaser.GameObjects.Rectangle;

  private energyFill!: Phaser.GameObjects.Rectangle;
  private energyText!: Phaser.GameObjects.Text;
  private xpFill!: Phaser.GameObjects.Rectangle;
  private levelText!: Phaser.GameObjects.Text;
  private goldText!: Phaser.GameObjects.Text;
  private goldIcon!: Phaser.GameObjects.Image;
  private metaText!: Phaser.GameObjects.Text;
  private roomText!: Phaser.GameObjects.Text;
  private subText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private promptPlate!: Phaser.GameObjects.Graphics;
  private hintText!: Phaser.GameObjects.Text;

  private crosshair!: Phaser.GameObjects.Container;
  private crossG!: Phaser.GameObjects.Graphics;
  private lockRing!: Phaser.GameObjects.Graphics;
  private targetText!: Phaser.GameObjects.Text;
  private targetHpG!: Phaser.GameObjects.Graphics;
  private hitMarker!: Phaser.GameObjects.Graphics;
  private hitMarkerTween?: Phaser.Tweens.Tween;

  private mapG!: Phaser.GameObjects.Graphics;
  private mapTitleText!: Phaser.GameObjects.Text;
  private mapCountText!: Phaser.GameObjects.Text;
  private weaponCards: WeaponCardView[] = [];
  private skillCards: SkillCardView[] = [];
  private touchSkillBtns: Array<{ kind: 'combat' | 'move'; root: Phaser.GameObjects.Container; circle: Phaser.GameObjects.Arc; glyph: Phaser.GameObjects.Text; cdText: Phaser.GameObjects.Text }> = [];
  private avatarFace!: Phaser.GameObjects.Image;
  private avatarLabel!: Phaser.GameObjects.Text;
  private avatarSig = '';
  private skillSig = '';
  private weaponSig = '';

  private bossGroup!: Phaser.GameObjects.Container;
  private bossLabel!: Phaser.GameObjects.Text;
  private bossPhaseText!: Phaser.GameObjects.Text;
  private bossFill!: Phaser.GameObjects.Rectangle;
  private bossShieldText!: Phaser.GameObjects.Text;
  private bossPips!: Phaser.GameObjects.Graphics;
  private bossShownRatio = 1;
  private bossShown: boolean | null = null;

  private vignette!: Phaser.GameObjects.Image;
  private lowHp!: Phaser.GameObjects.Image;
  private hurtArc!: Phaser.GameObjects.Graphics;
  private hitFlash!: Phaser.GameObjects.Rectangle;
  private bannerText!: Phaser.GameObjects.Text;
  private bannerTween?: Phaser.Tweens.Tween;

  private touchBaseL!: Phaser.GameObjects.Image;
  private touchKnobL!: Phaser.GameObjects.Image;
  private touchBaseR!: Phaser.GameObjects.Image;
  private touchKnobR!: Phaser.GameObjects.Image;
  private interactBtn!: Phaser.GameObjects.Container;
  private switchBtn!: Phaser.GameObjects.Container;
  private touchHint!: Phaser.GameObjects.Text;
  private leftId: number | null = null;
  private rightId: number | null = null;

  constructor() {
    super('UIScene');
  }

  init(data: { game?: GameScene }): void {
    if (data.game) this.gs = data.game;
  }

  create(): void {
    if (!this.gs) {
      this.gs = this.scene.get('GameScene') as GameScene;
    }
    this.weaponSig = '';
    this.avatarSig = '';
    this.skillSig = '';
    this.skillCards = [];
    this.touchSkillBtns = [];
    this.bossShown = null;
    this.bossShownRatio = 1;
    this.leftId = null;
    this.rightId = null;

    this.drawChrome();
    this.buildVitals();
    this.buildTopCenter();
    this.buildMinimap();
    this.buildWeaponCards(this.gs.getHudState());
    this.buildSkillCards(this.gs.getHudState());
    this.buildBossBar();
    this.buildVignettes();
    this.buildBanner();
    this.buildCombatFeedback();
    this.buildTouchControls();
    this.buildButtons();

    const gs = this.gs;
    gs.events.on('player-hit', this.onPlayerHit, this);
    gs.events.on('shield-broken', this.onShieldBroken, this);
    gs.events.on('level-up', this.onLevelUp, this);
    gs.events.on('boss-phase', this.onBossPhase, this);
    gs.events.on('hit-confirm', this.onHitConfirm, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
    this.refresh(this.gs.getHudState());
  }

  private cleanup(): void {
    const gs = this.gs;
    if (!gs) return;
    gs.events.off('player-hit', this.onPlayerHit, this);
    gs.events.off('shield-broken', this.onShieldBroken, this);
    gs.events.off('level-up', this.onLevelUp, this);
    gs.events.off('boss-phase', this.onBossPhase, this);
    gs.events.off('hit-confirm', this.onHitConfirm, this);
    this.game.canvas.style.cursor = '';
    this.input.removeAllListeners();
    this.leftId = null;
    this.rightId = null;
    touchInput.firing = false;
    touchInput.moveX = 0;
    touchInput.moveY = 0;
    touchInput.skillQueued = false;
  }

  // ---------------- static chrome ----------------

  private drawChrome(): void {
    const g = this.add.graphics().setDepth(100);
    g.fillStyle(UI.ink, 0.9);
    g.fillRect(0, 0, GAME_W, TOP_H);
    g.fillStyle(UI.line, 0.42);
    g.fillRect(0, 0, GAME_W, 2);
    g.fillStyle(UI.lineBright, 0.16);
    g.fillRect(0, TOP_H - 2, GAME_W, 2);
    g.fillStyle(UI.cyan, 0.6);
    g.fillRect(16, TOP_H - 2, 96, 2);
    g.fillRect(GAME_W - 112, TOP_H - 2, 96, 2);
    g.fillStyle(UI.lineBright, 0.32);
    g.fillRect(466, TOP_H - 4, 28, 4);

    g.fillStyle(UI.void, 0.62);
    g.fillRect(0, 464, GAME_W, GAME_H - 464);
    g.lineStyle(1, UI.line, 0.26);
    g.lineBetween(0, 464, GAME_W, 464);
    g.lineStyle(1, UI.cyan, 0.12);
    g.lineBetween(0, 466, GAME_W, 466);

    g.lineStyle(1, UI.line, 0.18);
    g.lineBetween(274, 10, 274, 54);
    g.lineBetween(852, 10, 852, 54);

    const avatarFrame = this.add.graphics().setDepth(101);
    plate(avatarFrame, 12, 9, 46, 46, {
      cut: 6,
      fill: UI.panel,
      fillAlpha: 0.96,
      stroke: UI.line,
      strokeAlpha: 0.65,
      inner: false,
    });
    cornerTicks(avatarFrame, 12, 9, 46, 46, 7, UI.cyan, 0.5);
    const face = this.add.image(35, 32, 'player-0').setScale(0.86).setDepth(102);
    face.setOrigin(0.5, 0.5);
    this.avatarFace = face;
    this.avatarLabel = this.add
      .text(62, 55, '见习行者', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.dim,
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(103);
  }

  private buildVitals(): void {
    const barX = 108;
    const barW = 162;

    this.hpIcon = this.add.image(92, 17, 'icon-heart').setScale(1.25).setDepth(103);
    this.hpBg = this.add
      .rectangle(barX - 2, 17, barW + 4, 12, 0x160a0d, 0.92)
      .setOrigin(0, 0.5)
      .setDepth(102)
      .setStrokeStyle(1, UI.red, 0.45);
    this.hpFill = this.add.rectangle(barX, 17, barW, 8, UI.red, 0.98).setOrigin(0, 0.5).setDepth(103);
    this.hpText = this.add
      .text(barX + barW - 3, 17, '', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: '#ffe9e4',
        stroke: '#1a0709',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setDepth(104);

    this.shieldIcon = this.add.image(92, 33, 'icon-shield').setScale(1.05).setDepth(103);
    this.shieldBg = this.add
      .rectangle(barX - 2, 33, barW + 4, 9, 0x071116, 0.92)
      .setOrigin(0, 0.5)
      .setDepth(102)
      .setStrokeStyle(1, UI.shield, 0.4);
    this.shieldFill = this.add.rectangle(barX, 33, barW, 5, UI.shield, 0.95).setOrigin(0, 0.5).setDepth(103);
    this.shieldText = this.add
      .text(barX + barW - 3, 33, '', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: '#cdefff',
        stroke: '#04121a',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setDepth(104);

    this.energyIcon = this.add.image(92, 49, 'icon-energy').setScale(0.95).setDepth(103);
    this.energyBg = this.add
      .rectangle(barX - 2, 49, barW + 4, 8, 0x0c0a16, 0.92)
      .setOrigin(0, 0.5)
      .setDepth(102)
      .setStrokeStyle(1, UI.energy, 0.32);
    this.energyFill = this.add.rectangle(barX, 49, barW, 4, UI.energy, 0.95).setOrigin(0, 0.5).setDepth(103);
    this.energyText = this.add
      .text(barX + barW - 3, 49, '', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: '#d8c8ff',
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setDepth(104);

    this.levelText = this.add
      .text(286, 16, 'Lv.1', {
        fontFamily: FONT_STACK,
        fontSize: '12px',
        color: TXT.cyan,
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(104);

    const xpBg = this.add
      .rectangle(286, 35, 78, 5, 0x0b1116, 0.95)
      .setOrigin(0, 0.5)
      .setDepth(102)
      .setStrokeStyle(1, UI.cyan, 0.25);
    void xpBg;
    this.xpFill = this.add.rectangle(287, 35, 76, 3, UI.cyan, 0.95).setOrigin(0, 0.5).setDepth(103);

    const ticks = this.add.graphics().setDepth(103.5);
    ticks.lineStyle(1, UI.void, 0.55);
    for (const [y, h] of [
      [17, 8],
      [33, 5],
      [49, 4],
    ]) {
      for (let i = 1; i < 6; i++) {
        const x = barX + (barW * i) / 6;
        ticks.lineBetween(x, y - h / 2 - 1, x, y + h / 2 + 1);
      }
    }

    this.goldText = this.add
      .text(936, 20, '20', {
        fontFamily: FONT_STACK,
        fontSize: '14px',
        color: TXT.gold,
        stroke: '#05060a',
        strokeThickness: 4,
      })
      .setOrigin(1, 0.5)
      .setDepth(104);
    this.goldIcon = this.add.image(930, 20, 'icon-gold').setScale(1.5).setDepth(103);
    this.metaText = this.add
      .text(936, 41, '', {
        fontFamily: FONT_STACK,
        fontSize: '10px',
        color: TXT.dim,
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setDepth(104);
  }

  private buildCombatFeedback(): void {
    this.crossG = this.add.graphics();
    this.crossG.lineStyle(1.5, UI.pale, 0.92);
    this.crossG.strokeCircle(0, 0, 9);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      this.crossG.lineBetween(
        Math.cos(a) * 12,
        Math.sin(a) * 12,
        Math.cos(a) * 17,
        Math.sin(a) * 17,
      );
    }
    this.crossG.lineStyle(1, UI.violet, 0.35);
    this.crossG.strokeCircle(0, 0, 12.5);
    this.crossG.fillStyle(UI.cyan, 0.95);
    this.crossG.fillCircle(0, 0, 1.6);
    this.lockRing = this.add.graphics();
    this.crosshair = this.add.container(0, 0, [this.crossG, this.lockRing]).setDepth(130).setVisible(false);

    this.targetText = this.add
      .text(0, 0, '', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.bone,
        stroke: '#05060a',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0)
      .setDepth(131)
      .setVisible(false);
    this.targetHpG = this.add.graphics().setDepth(131).setVisible(false);

    this.hitMarker = this.add.graphics().setDepth(132).setVisible(false);
    this.hitMarker.lineStyle(2, UI.pale, 0.95);
    this.hitMarker.lineBetween(-7, -7, -3, -3);
    this.hitMarker.lineBetween(7, -7, 3, -3);
    this.hitMarker.lineBetween(-7, 7, -3, 3);
    this.hitMarker.lineBetween(7, 7, 3, 3);
    this.hurtArc = this.add.graphics().setDepth(125).setAlpha(0);
  }

  private buildTopCenter(): void {
    this.roomText = this.add
      .text(480, 15, '', {
        fontFamily: FONT_STACK,
        fontSize: '17px',
        color: TXT.bone,
        stroke: '#05060a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(104);
    this.subText = this.add
      .text(480, 37, '', {
        fontFamily: FONT_STACK,
        fontSize: '10px',
        color: TXT.dim,
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(104);
    this.messageText = this.add
      .text(480, 88, '', {
        fontFamily: FONT_STACK,
        fontSize: '15px',
        color: TXT.bone,
        stroke: '#05060a',
        strokeThickness: 5,
        align: 'center',
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5)
      .setDepth(106);
    this.promptPlate = this.add.graphics().setDepth(105);
    this.promptText = this.add
      .text(480, 449, '', {
        fontFamily: FONT_STACK,
        fontSize: '13px',
        color: TXT.cyan,
        stroke: '#05060a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(106);
    this.hintText = this.add
      .text(14, 511, 'WASD 移动 · 左键射击 · 滚轮/Q 换枪\nE 交互 · F 战技 · Shift 位移 · Esc 暂停', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.faint,
        stroke: '#04050a',
        strokeThickness: 3,
        lineSpacing: 4,
      })
      .setOrigin(0, 0)
      .setDepth(104)
      .setAlpha(0.7);
  }

  private buildMinimap(): void {
    const px = 746;
    const py = 70;
    const pw = 188;
    const ph = 110;
    const g = this.add.graphics().setDepth(101);
    plate(g, px, py, pw, ph, {
      cut: 8,
      fill: UI.panel,
      fillAlpha: 0.9,
      stroke: UI.line,
      strokeAlpha: 0.5,
    });
    cornerTicks(g, px, py, pw, ph, 7, UI.cyan, 0.3);
    g.lineStyle(1, UI.line, 0.25);
    g.lineBetween(px + 10, py + 24, px + pw - 10, py + 24);
    this.mapTitleText = this.add
      .text(px + 12, py + 9, '', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
      })
      .setOrigin(0, 0.5)
      .setDepth(102);
    this.mapCountText = this.add
      .text(px + pw - 12, py + 9, '', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setOrigin(1, 0.5)
      .setDepth(102);
    this.mapG = this.add.graphics().setDepth(102);
  }

  private buildWeaponCards(hud: HudState): void {
    for (const card of this.weaponCards) card.root.destroy(true);
    this.weaponCards = [];
    this.weaponSig = `${hud.weapons.map((w) => `${w.id}:${w.level ?? 1}:${(w.mods ?? []).join('+')}`).join(',')}@${hud.activeSlot}`;
    for (let i = 0; i < 2; i++) {
      const x = 275 + i * 210;
      const y = 473;
      const root = this.add.container(x, y).setDepth(105);
      const panel = this.add.graphics();
      const weapon = hud.weapons[i] ?? null;
      const active = hud.activeSlot === i;
      const rarityColor = weapon ? RARITY_COLORS[weapon.rarity] ?? 0xd8d8c8 : UI.lineDark;
      plate(panel, 0, 0, 200, 58, {
        cut: 7,
        fill: active ? 0x1b1830 : 0x0b0e15,
        fillAlpha: active ? 0.95 : 0.82,
        stroke: active ? UI.lineBright : UI.lineDark,
        strokeAlpha: active ? 0.95 : 0.65,
        line: active ? 2 : 1,
        inner: false,
      });
      if (active) {
        panel.lineStyle(1, UI.cyan, 0.3);
        panel.lineBetween(18, 52, 186, 52);
      }
      panel.fillStyle(rarityColor, active ? 0.95 : 0.55);
      panel.fillRect(1, 8, 3, 42);
      root.add(panel);

      const key = this.add
        .text(188, 8, `${i + 1}`, {
          fontFamily: FONT_STACK,
          fontSize: '10px',
          color: active ? TXT.cyan : TXT.faint,
        })
        .setOrigin(1, 0);
      root.add(key);

      if (weapon) {
        const icon = this.add.image(29, 29, weaponIconKey(weapon.cat)).setScale(1.25);
        root.add(icon);
        const name = this.add.text(50, 7, `${weapon.name}${(weapon.level ?? 1) > 1 ? ` +${weapon.level}` : ''}`, {
          fontFamily: FONT_STACK,
          fontSize: '12px',
          color: active ? TXT.bone : TXT.dim,
          stroke: '#05060a',
          strokeThickness: 2,
        });
        root.add(name);
        const stats = this.add.text(50, 27, `能耗 ${weapon.cost} · ${weapon.rate.toFixed(1)}/s`, {
          fontFamily: FONT_STACK,
          fontSize: '8px',
          color: TXT.faint,
        });
        root.add(stats);
        const modIds = (weapon.mods ?? []).filter((id) => weaponMod(id));
        const barW = modIds.length > 0 ? 92 : 138;
        const cdBg = this.add.rectangle(50, 46, barW, 3, 0x0b1116, 0.9).setOrigin(0, 0.5);
        root.add(cdBg);
        const cd = this.add.rectangle(50, 46, barW, 3, UI.cyan, 0.9).setOrigin(0, 0.5);
        root.add(cd);
        modIds.slice(0, 3).forEach((id, j) => {
          const def = weaponMod(id)!;
          const cx = 155 + j * 15;
          const chip = this.add.rectangle(cx, 44, 13, 14, def.color, 0.92).setStrokeStyle(1, 0x050b08, 0.9);
          const glyph = this.add
            .text(cx, 44, def.glyph, {
              fontFamily: FONT_STACK,
              fontSize: '8px',
              color: '#10140c',
            })
            .setOrigin(0.5);
          root.add([chip, glyph]);
        });
        this.weaponCards.push({ root, cd, weapon });
      } else {
        const empty = this.add.text(100, 29, '空槽位 · 靠近武器按 E 拾取', {
          fontFamily: FONT_STACK,
          fontSize: '10px',
          color: TXT.faint,
        });
        empty.setOrigin(0.5);
        root.add(empty);
        const cd = this.add.rectangle(0, 0, 1, 1, 0x000000, 0);
        root.add(cd);
        this.weaponCards.push({ root, cd, weapon: null });
      }
    }
  }

  private buildSkillCards(hud: HudState): void {
    for (const card of this.skillCards) card.root.destroy(true);
    this.skillCards = [];
    this.skillSig = this.skillSignature(hud);
    const skill = hud.skills.active;
    const colorCss = hexColor(skill.color);
    const root = this.add.container(700, 472).setDepth(105);
    const panel = this.add.graphics();
    plate(panel, 0, 0, 228, 58, {
      cut: 7,
      fill: 0x0b0e15,
      fillAlpha: 0.9,
      stroke: skill.color,
      strokeAlpha: 0.42,
      inner: false,
    });
    root.add(panel);
    const fill = this.add.rectangle(4, 54, 220, 50, skill.color, 0.16).setOrigin(0, 1);
    root.add(fill);
    const accent = this.add.rectangle(2, 8, 3, 42, skill.color, 0.95);
    root.add(accent);
    const glyph = this.add
      .text(24, 29, skill.glyph, {
        fontFamily: FONT_STACK,
        fontSize: '20px',
        color: colorCss,
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    root.add(glyph);
    const name = this.add.text(47, 6, shortSkillName(skill.name, 10), {
      fontFamily: FONT_STACK,
      fontSize: '12px',
      color: TXT.bone,
      stroke: '#05060a',
      strokeThickness: 2,
    });
    root.add(name);
    const key = this.add
      .text(218, 8, `${skill.key} · 战技`, {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setOrigin(1, 0);
    root.add(key);
    const detail = this.add.text(47, 26, shortSkillName(skill.detail, 22), {
      fontFamily: FONT_STACK,
      fontSize: '8px',
      color: TXT.faint,
    });
    root.add(detail);
    const cdText = this.add
      .text(218, 43, '就绪', {
        fontFamily: FONT_STACK,
        fontSize: '11px',
        color: colorCss,
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5);
    root.add(cdText);
    const stageText = this.add.text(47, 43, '', {
      fontFamily: FONT_STACK,
      fontSize: '9px',
      color: TXT.faint,
    }).setOrigin(0, 0.5);
    root.add(stageText);
    const stageTrack = this.add.rectangle(47, 53, 164, 2, 0xffffff, 0.1).setOrigin(0, 0.5);
    const stageFill = this.add.rectangle(47, 53, 164, 2, skill.color, 0.95).setOrigin(0, 0.5).setVisible(false);
    const stagePips = this.add.graphics();
    root.add([stageTrack, stageFill, stagePips]);
    this.skillCards.push({ root, fill, name, glyph, key, cdText, accent, stageText, stageFill, stagePips });
  }

  private skillSignature(hud: HudState): string {
    const s = hud.skills.active;
    return `${s.name}:${s.glyph}:${s.key}:${s.color}:${s.detail}:${s.stageCount}`;
  }

  private buildTouchSkillButtons(hud: HudState): void {
    for (const btn of this.touchSkillBtns) btn.root.destroy(true);
    this.touchSkillBtns = [];
    const skill = hud.skills.active;
    const x = 770;
    const y = 355;
    const root = this.add.container(x, y).setDepth(111).setVisible(false);
    const circle = this.add
      .circle(0, 0, 27, 0x0c0f16, 0.86)
      .setStrokeStyle(1.5, skill.color, 0.85)
      .setInteractive({ useHandCursor: true });
    const glyph = this.add
      .text(0, -5, skill.glyph, {
        fontFamily: FONT_STACK,
        fontSize: '18px',
        color: hexColor(skill.color),
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    const cdText = this.add
      .text(0, 14, '', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.bone,
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    root.add([circle, glyph, cdText]);
    circle.on('pointerdown', (p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      this.gs.audio.unlock();
      this.gs.audio.play('ui');
      touchInput.skillQueued = true;
      this.tweens.add({ targets: root, scale: 0.9, duration: 60, yoyo: true });
      void p;
    });
    circle.on('pointerover', () => circle.setFillStyle(0x231b3b, 0.94));
    circle.on('pointerout', () => circle.setFillStyle(0x0c0f16, 0.86));
    this.touchSkillBtns.push({ kind: 'combat', root, circle, glyph, cdText });
  }

  private refreshSkills(hud: HudState): void {
    if (this.skillSignature(hud) !== this.skillSig) this.buildSkillCards(hud);
    const skill = hud.skills.active;
    const card = this.skillCards[0];
    if (card) {
      card.root.setVisible(!hud.touch);
      const remaining = Math.max(0, skill.remaining);
      const ratio = skill.cooldown > 0 ? Phaser.Math.Clamp(remaining / skill.cooldown, 0, 1) : 0;
      card.fill.scaleY = Math.max(0.001, ratio);
      card.fill.setVisible(ratio > 0.004);
      card.glyph.setAlpha(skill.ready ? 1 : 0.45);
      card.accent.setAlpha(skill.ready ? 0.65 + Math.sin(this.time.now / 260) * 0.3 : 0.3);
      card.cdText
        .setText(skill.ready ? '就绪' : skill.stageAction ? '施放' : `${remaining.toFixed(1)}s`)
        .setColor(skill.ready ? hexColor(skill.color) : TXT.faint);
      const actionName = skill.stageAction === 'attack' ? '攻击' : skill.stageAction === 'move' ? '位移' : skill.stageAction === 'echo' ? '回响' : skill.stageAction === 'utility' ? '辅助' : '';
      card.stageText.setText(skill.stageAction ? `${skill.stageIndex + 1}/${skill.stageCount} ${actionName}` : `${skill.stageCount} 段序列`);
      card.stageFill.setVisible(Boolean(skill.stageAction));
      card.stageFill.scaleX = Math.max(0.001, skill.stageAction ? skill.stageProgress : 0);
      card.stagePips.clear();
      for (let i = 0; i < skill.stageCount; i++) {
        const active = skill.stageAction !== null && i === skill.stageIndex;
        const done = skill.stageAction !== null && i < skill.stageIndex;
        card.stagePips.fillStyle(skill.color, active ? 1 : done ? 0.65 : 0.18);
        card.stagePips.fillRoundedRect(151 + i * 13, 40, 9, 6, 2);
      }
    }
    const btn = this.touchSkillBtns[0];
    if (btn) {
      btn.root.setVisible(hud.touch);
      const input = btn.circle.input;
      if (input) input.enabled = hud.touch;
      const remaining = Math.max(0, skill.remaining);
      btn.glyph.setAlpha(skill.ready ? 1 : 0.4);
      btn.cdText
        .setText(skill.stageAction ? `${skill.stageIndex + 1}/${skill.stageCount}` : skill.ready ? '' : remaining.toFixed(1))
        .setColor(skill.stageAction ? hexColor(skill.color) : skill.ready ? TXT.bone : TXT.faint);
      btn.circle.setStrokeStyle(1.5, skill.color, skill.stageAction ? 1 : 0.85);
    }
  }

  private refreshAvatar(hud: HudState): void {
    const sig = hud.avatarId ?? 'default';
    if (sig === this.avatarSig) return;
    if (hud.avatarId) {
      const key = avatarTextureKey(hud.avatarId, 0);
      if (!this.textures.exists(key)) return;
      this.avatarSig = sig;
      this.avatarFace.setTexture(key);
    } else {
      this.avatarSig = sig;
      this.avatarFace.setTexture('player-0');
    }
    const frame = this.avatarFace.frame;
    const scale = Math.min(38 / Math.max(1, frame.width), 42 / Math.max(1, frame.height));
    this.avatarFace.setScale(scale).setPosition(35, 32);
    this.avatarLabel.setText(shortLabel(hud.avatarName, 6));
  }

  private buildBossBar(): void {
    this.bossGroup = this.add.container(480, 100).setDepth(106).setVisible(false);
    const namePlate = this.add.graphics();
    plate(namePlate, -BAR_W / 2, -40, BAR_W, 26, {
      cut: 6,
      fill: UI.panelDeep,
      fillAlpha: 0.92,
      stroke: UI.line,
      strokeAlpha: 0.5,
      inner: false,
    });
    cornerTicks(namePlate, -BAR_W / 2, -40, BAR_W, 26, 6, UI.cyan, 0.3);
    this.bossLabel = this.add
      .text(0, -27, '', {
        fontFamily: FONT_STACK,
        fontSize: '13px',
        color: TXT.bone,
        stroke: '#05060a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.bossPhaseText = this.add
      .text(208, -27, '', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5);
    const bg = this.add.rectangle(-BAR_W / 2, 0, BAR_W, 14, 0x080a10, 0.94).setOrigin(0, 0.5);
    const border = this.add.graphics();
    border.lineStyle(1, UI.red, 0.45);
    border.strokeRect(-BAR_W / 2, -7, BAR_W, 14);
    this.bossFill = this.add.rectangle(-BAR_W / 2 + 1, 0, BAR_W - 2, 10, UI.violet, 0.95).setOrigin(0, 0.5);
    this.bossShieldText = this.add
      .text(0, 18, '', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.rift,
        stroke: '#08060d',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.bossPips = this.add.graphics();
    this.bossGroup.add([
      namePlate,
      this.bossLabel,
      this.bossPhaseText,
      bg,
      this.bossFill,
      border,
      this.bossShieldText,
      this.bossPips,
    ]);
  }

  private buildVignettes(): void {
    this.vignette = this.add.image(480, 270, 'vignette').setDepth(118).setAlpha(0.55);
    this.lowHp = this.add.image(480, 270, 'vignette-red').setDepth(119).setAlpha(0);
    this.hitFlash = this.add
      .rectangle(480, 270, GAME_W, GAME_H, UI.red, 0.24)
      .setDepth(130)
      .setAlpha(0);
  }

  private buildBanner(): void {
    this.bannerText = this.add
      .text(480, 228, '', {
        fontFamily: FONT_STACK,
        fontSize: '24px',
        color: TXT.cyan,
        stroke: '#05060a',
        strokeThickness: 7,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(126)
      .setAlpha(0);
  }

  private buildButtons(): void {
    const pause = this.add
      .circle(941, 86, 13, UI.panelDeep, 0.85)
      .setStrokeStyle(1, UI.line, 0.65)
      .setDepth(107)
      .setInteractive({ useHandCursor: true });
    const bars = this.add.graphics().setDepth(108);
    bars.fillStyle(UI.pale, 0.9);
    bars.fillRect(936, 81, 3, 10);
    bars.fillRect(943, 81, 3, 10);
    pause.on('pointerover', () => pause.setFillStyle(0x231b3b, 0.95));
    pause.on('pointerout', () => pause.setFillStyle(UI.panelDeep, 0.85));
    pause.on('pointerdown', () => {
      this.gs.audio.play('ui');
      this.gs.pauseGame();
    });
  }

  // ---------------- touch ----------------

  private buildTouchControls(): void {
    this.touchBaseL = this.add.image(TOUCH_L.x, TOUCH_L.y, 'touch-base').setDepth(109).setAlpha(0.32).setTint(0xb9a6ff);
    this.touchKnobL = this.add.image(TOUCH_L.x, TOUCH_L.y, 'touch-knob').setDepth(110).setAlpha(0.6).setTint(0xd8ccff);
    this.touchBaseR = this.add.image(TOUCH_R.x, TOUCH_R.y, 'touch-base').setDepth(109).setAlpha(0.32).setTint(0x9fe0d8);
    this.touchKnobR = this.add.image(TOUCH_R.x, TOUCH_R.y, 'touch-knob').setDepth(110).setAlpha(0.6).setTint(0xb9f0e8);
    this.touchHint = this.add
      .text(480, 531, '左摇杆移动 · 右摇杆瞄准开火 · 技能键释放', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.faint,
        stroke: '#04050a',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(110);

    const hit = new Phaser.Geom.Circle(56, 56, 58);
    this.touchBaseL.setInteractive(hit, Phaser.Geom.Circle.Contains);
    this.touchBaseR.setInteractive(hit, Phaser.Geom.Circle.Contains);
    this.touchBaseL.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.gs.audio.unlock();
      this.leftId = p.id;
      this.updateLeftStick(p);
    });
    this.touchBaseR.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.gs.audio.unlock();
      this.rightId = p.id;
      this.updateRightStick(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.leftId) this.updateLeftStick(p);
      if (p.id === this.rightId) this.updateRightStick(p);
    });
    const release = (p: Phaser.Input.Pointer): void => {
      if (p.id === this.leftId) {
        this.leftId = null;
        touchInput.moveX = 0;
        touchInput.moveY = 0;
        this.touchKnobL.setPosition(TOUCH_L.x, TOUCH_L.y);
      }
      if (p.id === this.rightId) {
        this.rightId = null;
        touchInput.firing = false;
        touchInput.aimX = 0;
        touchInput.aimY = 0;
        this.touchKnobR.setPosition(TOUCH_R.x, TOUCH_R.y);
      }
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);

    this.interactBtn = this.makeTouchButton(704, 420, 27, '拾取', () => {
      touchInput.interactQueued = true;
    });
    this.switchBtn = this.makeTouchButton(770, 420, 27, '换枪', () => {
      touchInput.switchQueued = true;
    });
    this.interactBtn.setVisible(false);
    this.switchBtn.setVisible(false);
    this.buildTouchSkillButtons(this.gs.getHudState());
  }

  private makeTouchButton(x: number, y: number, r: number, label: string, action: () => void): Phaser.GameObjects.Container {
    const root = this.add.container(x, y).setDepth(111);
    const circle = this.add
      .circle(0, 0, r, 0x0c0f16, 0.86)
      .setStrokeStyle(1.5, UI.line, 0.85)
      .setInteractive({ useHandCursor: true });
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_STACK,
        fontSize: '11px',
        color: TXT.bone,
      })
      .setOrigin(0.5);
    root.add([circle, text]);
    circle.on('pointerdown', (p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      this.gs.audio.unlock();
      this.gs.audio.play('ui');
      action();
      this.tweens.add({ targets: root, scale: 0.9, duration: 60, yoyo: true });
      void p;
    });
    circle.on('pointerover', () => circle.setFillStyle(0x231b3b, 0.94));
    circle.on('pointerout', () => circle.setFillStyle(0x0c0f16, 0.86));
    return root;
  }

  private updateLeftStick(p: Phaser.Input.Pointer): void {
    let dx = p.x - TOUCH_L.x;
    let dy = p.y - TOUCH_L.y;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      const scaled = Math.min(1, len / 48);
      dx = (dx / len) * scaled;
      dy = (dy / len) * scaled;
    } else {
      dx = 0;
      dy = 0;
    }
    touchInput.active = true;
    touchInput.moveX = dx;
    touchInput.moveY = dy;
    this.touchKnobL.setPosition(TOUCH_L.x + dx * 34, TOUCH_L.y + dy * 34);
  }

  private updateRightStick(p: Phaser.Input.Pointer): void {
    const dx = p.x - TOUCH_R.x;
    const dy = p.y - TOUCH_R.y;
    const len = Math.hypot(dx, dy);
    if (len > 9) {
      touchInput.aimX = dx / len;
      touchInput.aimY = dy / len;
      const v = Math.min(1, len / 48);
      this.touchKnobR.setPosition(TOUCH_R.x + (dx / len) * v * 34, TOUCH_R.y + (dy / len) * v * 34);
    }
    touchInput.firing = true;
  }

  // ---------------- events ----------------

  private onPlayerHit(
    shieldDamage: number,
    hpDamage: number,
    from: { x: number; y: number } | null,
  ): void {
    this.hitFlash.setAlpha(hpDamage > 0 ? 0.28 : 0.14);
    this.tweens.add({ targets: this.hitFlash, alpha: 0, duration: 240, ease: 'Quad.easeOut' });
    const player = this.gs.player;
    if (from && player && !player.dead) {
      const angle = Math.atan2(from.y - player.y, from.x - player.x);
      this.hurtArc.clear();
      this.hurtArc.lineStyle(5, hpDamage > 0 ? 0xff5a4a : UI.shield, 0.85);
      this.hurtArc.beginPath();
      this.hurtArc.arc(player.x, player.y, 34, angle - 0.45, angle + 0.45);
      this.hurtArc.strokePath();
      this.hurtArc.lineStyle(2, UI.pale, 0.6);
      this.hurtArc.beginPath();
      this.hurtArc.arc(player.x, player.y, 40, angle - 0.3, angle + 0.3);
      this.hurtArc.strokePath();
      this.hurtArc.setAlpha(0.95);
      this.tweens.add({ targets: this.hurtArc, alpha: 0, duration: 320, ease: 'Quad.easeOut' });
    }
    void shieldDamage;
  }

  private onShieldBroken(): void {
    this.hitFlash.setFillStyle(0x6cc9e8, 0.22);
    this.hitFlash.setAlpha(0.22);
    this.tweens.add({
      targets: this.hitFlash,
      alpha: 0,
      duration: 320,
      onComplete: () => this.hitFlash.setFillStyle(UI.red, 0.24),
    });
  }

  private onLevelUp(level: number): void {
    this.showBanner(`LEVEL UP · Lv.${level}`, TXT.cyan);
  }

  private onBossPhase(phase: number): void {
    this.showBanner(phase >= 3 ? '第三阶段 · 苔冠怒放' : '第二阶段 · 傩舞', TXT.red);
  }

  private showBanner(text: string, color: string): void {
    this.bannerTween?.stop();
    this.bannerText.setText(text).setColor(color).setAlpha(0).setScale(0.86).setY(228);
    this.bannerTween = this.tweens.add({
      targets: this.bannerText,
      alpha: 1,
      scale: 1,
      y: 216,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.bannerTween = this.tweens.add({
          targets: this.bannerText,
          alpha: 0,
          y: 196,
          delay: 700,
          duration: 520,
          ease: 'Quad.easeIn',
        });
      },
    });
  }

  // ---------------- update ----------------

  update(): void {
    if (!this.gs || !this.gs.player) return;
    const hud = this.gs.getHudState();
    this.hud = hud;
    this.refresh(hud);
    this.updateAimFeedback(hud);
  }

  private updateAimFeedback(hud: HudState): void {
    const pointer = this.input.activePointer;
    const playing = this.scene.isActive('GameScene') && !this.scene.isPaused('GameScene');
    const inField = playing && !hud.touch && pointer.y > 66 && pointer.y < 460;
    const showCross = inField && !this.gs.player.dead;

    this.crosshair.setVisible(showCross);
    this.game.canvas.style.cursor = showCross ? 'none' : '';
    if (!showCross) {
      this.targetText.setVisible(false);
      this.targetHpG.setVisible(false);
      return;
    }

    this.crosshair.setPosition(pointer.x, pointer.y);
    this.crossG.setRotation(this.time.now / 1700);
    this.crossG.setAlpha(pointer.isDown ? 1 : 0.82);

    const world = this.gs.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const target = this.gs.aimTargetAt(world.x, world.y, 74);
    if (!target) {
      this.lockRing.clear();
      this.lockRing.setVisible(false);
      this.targetText.setVisible(false);
      this.targetHpG.setVisible(false);
      return;
    }

    const color = target.kind === 'boss' ? 0xff8a4a : target.kind === 'elite' ? UI.violet : UI.cyan;
    this.lockRing.clear();
    this.lockRing.setVisible(true);
    this.lockRing.lineStyle(1.5, color, 0.9);
    this.lockRing.strokeCircle(0, 0, 20);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      this.lockRing.lineBetween(Math.cos(a) * 22, Math.sin(a) * 22, Math.cos(a) * 27, Math.sin(a) * 27);
    }
    this.lockRing.setRotation(-this.time.now / 1300);

    const label = target.kind === 'boss'
      ? `${target.name} · ${Math.ceil(target.hp)}/${target.maxHp}${target.shield ? ' · 护盾' : ''}`
      : `${target.name}  ${Math.ceil(target.hp)}/${target.maxHp}`;
    this.targetText
      .setText(label)
      .setColor(target.kind === 'boss' ? '#ffc9a6' : target.kind === 'elite' ? '#dbc8ff' : TXT.cyan)
      .setVisible(true);
    const labelX = Phaser.Math.Clamp(pointer.x + 26, 70, 890);
    const labelY = Phaser.Math.Clamp(pointer.y + 24, 78, 430);
    this.targetText.setPosition(labelX, labelY).setOrigin(0.5, 0);
    this.targetHpG.clear();
    this.targetHpG.setVisible(true);
    const barW = 46;
    const ratio = Phaser.Math.Clamp(target.hp / Math.max(1, target.maxHp), 0, 1);
    this.targetHpG.fillStyle(0x07080c, 0.85);
    this.targetHpG.fillRect(labelX - barW / 2 - 1, labelY + 12, barW + 2, 5);
    this.targetHpG.fillStyle(target.kind === 'boss' ? 0xff8a4a : target.kind === 'elite' ? UI.violet : UI.cyan, 1);
    this.targetHpG.fillRect(labelX - barW / 2, labelY + 13, barW * ratio, 3);
  }

  private onHitConfirm(crit: boolean): void {
    if (!this.crosshair.visible) return;
    const pointer = this.input.activePointer;
    this.hitMarkerTween?.stop();
    this.hitMarker
      .setPosition(pointer.x, pointer.y)
      .setVisible(true)
      .setAlpha(crit ? 1 : 0.85)
      .setScale(crit ? 1.35 : 1);
    this.hitMarkerTween = this.tweens.add({
      targets: this.hitMarker,
      alpha: 0,
      scale: 0.85,
      duration: crit ? 200 : 140,
      ease: 'Quad.easeOut',
      onComplete: () => this.hitMarker.setVisible(false),
    });
  }

  private refresh(hud: HudState): void {
    this.refreshVitals(hud);
    this.refreshHeader(hud);
    this.refreshAvatar(hud);
    this.refreshWeapons(hud);
    this.refreshSkills(hud);
    this.refreshPrompt(hud);
    this.refreshMinimap(hud);
    this.refreshBoss(hud);
    this.refreshTouch(hud);
    this.refreshMessage(hud);
    this.refreshOverlays(hud);
  }

  private refreshVitals(hud: HudState): void {
    const hpRatio = Phaser.Math.Clamp(hud.hp / Math.max(1, hud.maxHp), 0, 1);
    this.hpFill.scaleX = Math.max(0.001, hpRatio);
    this.hpFill.setFillStyle(hpRatio <= 0.3 ? 0xff6a4a : UI.red, 0.98);
    this.hpIcon.setTint(hpRatio <= 0.3 ? 0xff8a6a : UI.red);
    this.hpIcon.setAlpha(hpRatio <= 0.3 ? 0.7 + Math.sin(this.time.now / 90) * 0.3 : 1);
    this.hpIcon.y = hpRatio <= 0.3 ? 17 + Math.sin(this.time.now / 70) * 0.8 : 17;
    this.hpText.setText(`${Math.max(0, Math.ceil(hud.hp))} / ${hud.maxHp}`);

    const hasShield = hud.maxShield > 0;
    for (const obj of [this.shieldBg, this.shieldFill, this.shieldText, this.shieldIcon]) obj.setVisible(hasShield);
    if (hasShield) {
      const sRatio = Phaser.Math.Clamp(hud.shield / hud.maxShield, 0, 1);
      this.shieldFill.scaleX = Math.max(0.001, sRatio);
      this.shieldText.setText(`${Math.max(0, Math.floor(hud.shield))} / ${hud.maxShield}`);
    }

    const eRatio = Phaser.Math.Clamp(hud.energy / hud.maxEnergy, 0, 1);
    this.energyFill.scaleX = Math.max(0.001, eRatio);
    this.energyText.setText(`${Math.round(hud.energy)}`);
    const xpRatio = Phaser.Math.Clamp(hud.xp / hud.xpNext, 0, 1);
    this.xpFill.scaleX = xpRatio;
    this.levelText.setText(`Lv.${hud.level}`);

    this.goldText.setText(`${hud.gold}`);
    this.goldIcon.setX(this.goldText.x - this.goldText.width - 10);
    const meta = `${this.gs.getDifficulty() === 'dzt' ? '吊炸天' : '普通'}${this.gs.getThreat() > 0 ? ` T${this.gs.getThreat()}` : ''} · 种子 ${this.gs.getSeedLabel()} · 天赋 ${this.gs.getTalentPickCount()}/${this.gs.getTalentLimit()}${hud.keys > 0 ? ` · 钥匙 ${hud.keys}` : ''}${this.gs.getChallengeCount() > 0 ? ` · 挑战 ${this.gs.getChallengeCount()}` : ''}`;
    if (this.metaText.text !== meta) this.metaText.setText(meta);
  }

  private refreshHeader(hud: HudState): void {
    if (this.roomText.text !== hud.roomName) this.roomText.setText(hud.roomName);
    let sub = hud.doorsOpen ? '门已开启' : '房门封锁';
    if (hud.roomType === 'combat' && !hud.cleared) {
      sub = `第 ${hud.wave}/${hud.waveTotal} 波 · 剩余 ${hud.enemiesLeft}`;
    } else if (hud.roomType === 'elite' && !hud.cleared) {
      sub = `精英战 · 剩余 ${hud.enemiesLeft}`;
    } else if (hud.roomType === 'boss') {
      sub = hud.boss ? `BOSS · 阶段 ${hud.boss.phase}/${hud.boss.phaseCount}` : hud.cleared ? '祭场已净化' : '祭场';
    } else if (hud.roomType === 'trial' && !hud.cleared) {
      sub = `试炼场 · 第 ${hud.wave}/${hud.waveTotal} 波 · 剩余 ${hud.enemiesLeft}`;
    } else if (hud.roomType === 'workshop') {
      sub = '附魔工坊 · 改造当前武器';
    } else if (hud.roomType === 'vault') {
      sub = '秘藏库 · 消耗钥匙开启';
    } else if (hud.roomType === 'shop') {
      sub = '苔商营地 · 补充物资';
    } else if (hud.roomType === 'chest') {
      sub = '树屋宝库 · 免费战利品';
    } else if (hud.roomType === 'special') {
      sub = '秘境事件 · 选择一项代价与馈赠';
    } else if (hud.roomType === 'spawn') {
      sub = '向东寻找出口';
    } else if (hud.cleared) {
      sub = '区域肃清';
    }
    if (this.subText.text !== sub) this.subText.setText(sub);
  }

  private refreshWeapons(hud: HudState): void {
    const sig = `${hud.weapons.map((w) => `${w.id}:${w.level ?? 1}:${(w.mods ?? []).join('+')}`).join(',')}@${hud.activeSlot}`;
    if (sig !== this.weaponSig) this.buildWeaponCards(hud);
    for (let i = 0; i < this.weaponCards.length; i++) {
      const card = this.weaponCards[i];
      const w = hud.weapons[i];
      if (!w) continue;
      const rate = Math.max(0.1, w.rate);
      const ready = Phaser.Math.Clamp(1 - hud.cooldown * rate, 0, 1);
      card.cd.scaleX = Math.max(0.02, ready);
      card.cd.setVisible(hud.activeSlot === i);
    }
  }

  private refreshPrompt(hud: HudState): void {
    this.promptPlate.clear();
    if (hud.touch) {
      this.promptText.setText(hud.prompt ? hud.prompt : '');
      this.interactBtn.setVisible(Boolean(hud.prompt));
    } else {
      this.promptText.setText(hud.prompt ? `[E] ${hud.prompt}` : '');
    }
    if (hud.prompt) {
      const w = Math.min(460, this.promptText.width + 44);
      plate(this.promptPlate, 480 - w / 2, 438, w, 22, {
        cut: 6,
        fill: UI.panelDeep,
        fillAlpha: 0.8,
        stroke: UI.line,
        strokeAlpha: 0.42,
        inner: false,
      });
      this.promptPlate.fillStyle(UI.cyan, 0.8);
      this.promptPlate.fillRect(480 - w / 2 + 7, 443, 2, 12);
    }
    this.promptText.setAlpha(hud.prompt ? 0.95 + Math.sin(this.time.now / 260) * 0.05 : 0);
  }

  private refreshMinimap(hud: HudState): void {
    const g = this.mapG;
    g.clear();
    const rooms = this.gs.getFloorRooms();
    if (rooms.length === 0) return;

    const label = this.gs.getFloorLabel();
    if (this.mapTitleText.text !== label) this.mapTitleText.setText(label);
    const countLabel = `${rooms.length} 房间`;
    if (this.mapCountText.text !== countLabel) this.mapCountText.setText(countLabel);

    const ids = new Set(rooms.map((r) => r.id));
    const byId = new Map(rooms.map((r) => [r.id, r]));
    let maxX = 0;
    let maxY = 0;
    for (const room of rooms) {
      maxX = Math.max(maxX, room.mapX);
      maxY = Math.max(maxY, room.mapY);
    }
    const areaX = 760;
    const areaY = 98;
    const areaW = 158;
    const areaH = 68;
    const stepX = maxX > 0 ? Math.min(36, areaW / maxX) : 0;
    const stepY = maxY > 0 ? Math.min(26, areaH / maxY) : 0;
    const offX = areaX + (areaW - stepX * maxX) / 2;
    const offY = areaY + (areaH - stepY * maxY) / 2;
    const pos = (id: number): { x: number; y: number } => {
      const room = byId.get(id);
      return { x: offX + (room?.mapX ?? 0) * stepX, y: offY + (room?.mapY ?? 0) * stepY };
    };

    const visited = new Set(hud.visited);
    const drawn = new Set<string>();
    for (const room of rooms) {
      for (const door of room.doors) {
        if (!ids.has(door.to)) continue;
        const key = room.id < door.to ? `${room.id}-${door.to}` : `${door.to}-${room.id}`;
        if (drawn.has(key)) continue;
        drawn.add(key);
        const a = pos(room.id);
        const b = pos(door.to);
        const hot = visited.has(room.id) && visited.has(door.to);
        g.lineStyle(hot ? 2 : 1, hot ? UI.lineBright : UI.lineDark, hot ? 0.8 : 0.6);
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    for (const room of rooms) {
      const p = pos(room.id);
      const isCurrent = room.id === hud.currentRoom;
      const isVisited = visited.has(room.id);
      let color = 0x3b3d4d;
      if (isVisited) color = 0x827c9e;
      if (isCurrent) color = UI.cyan;
      if (room.type === 'boss') color = isCurrent ? 0xff9a6a : isVisited ? UI.red : 0x4a2228;
      else if (room.type === 'shop') color = isCurrent ? UI.cyan : isVisited ? 0x92cfc8 : 0x27403f;
      else if (room.type === 'chest') color = isCurrent ? UI.cyan : isVisited ? 0x8fa6b5 : 0x2a3c48;
      else if (room.type === 'elite') color = isCurrent ? UI.cyan : isVisited ? UI.violet : 0x342a4c;
      else if (room.type === 'special') color = isCurrent ? UI.cyan : isVisited ? 0x72c9b3 : 0x2c4a46;
      else if (room.type === 'trial') color = isCurrent ? UI.cyan : isVisited ? 0xd98a5a : 0x4a2f24;
      else if (room.type === 'workshop') color = isCurrent ? UI.cyan : isVisited ? 0x8fa8d9 : 0x2c3a4a;
      else if (room.type === 'vault') color = isCurrent ? UI.cyan : isVisited ? 0xd9c48f : 0x4a422c;
      if (room.type === 'boss') {
        g.fillStyle(color, isVisited ? 0.95 : 0.4);
        g.fillTriangle(p.x, p.y - 5.5, p.x + 5.5, p.y, p.x, p.y + 5.5);
        g.fillTriangle(p.x, p.y - 5.5, p.x - 5.5, p.y, p.x, p.y + 5.5);
      } else {
        g.fillStyle(color, isVisited || isCurrent ? 0.95 : 0.68);
        g.fillCircle(p.x, p.y, isCurrent ? 5 : 3.6);
      }
      if (isCurrent) {
        g.lineStyle(1, UI.cyan, 0.5);
        g.strokeCircle(p.x, p.y, 8 + Math.sin(this.time.now / 220) * 1.8);
      }
    }
    const diff = this.gs.getDifficulty() === 'dzt' ? UI.red : UI.cyan;
    g.fillStyle(diff, 0.8);
    g.fillCircle(922, 160, 2.6);
  }

  private refreshBoss(hud: HudState): void {
    const boss = hud.boss;
    if (!boss) {
      if (this.bossShown !== false) {
        this.bossGroup.setVisible(false);
        this.bossShown = false;
      }
      return;
    }
    if (this.bossShown !== true) {
      this.bossShown = true;
      this.bossGroup.setVisible(true).setAlpha(0);
      this.tweens.add({ targets: this.bossGroup, alpha: 1, duration: 260 });
      this.bossShownRatio = boss.hp / boss.maxHp;
    }
    const ratio = Phaser.Math.Clamp(boss.hp / boss.maxHp, 0, 1);
    this.bossShownRatio = Phaser.Math.Linear(this.bossShownRatio, ratio, 0.12);
    this.bossFill.scaleX = Math.max(0.001, this.bossShownRatio);
    const color = boss.phase >= 3 ? UI.red : boss.phase >= 2 ? UI.ember : UI.violet;
    this.bossFill.setFillStyle(color, 0.95);
    if (this.bossLabel.text !== boss.name) this.bossLabel.setText(boss.name);
    this.bossPhaseText.setText(`阶段 ${boss.phase}/${boss.phaseCount} · ${Math.ceil(boss.hp)} / ${boss.maxHp}`);
    this.bossShieldText.setText(boss.shielded ? '图腾庇护 · 击碎图腾以破防' : '');
    this.bossShieldText.setAlpha(0.7 + Math.sin(this.time.now / 200) * 0.18);
    this.bossPips.clear();
    for (let i = 0; i < boss.phaseCount; i++) {
      this.bossPips.fillStyle(i < boss.phase ? UI.cyan : UI.lineDark, i < boss.phase ? 0.95 : 0.5);
      this.bossPips.fillRect(-BAR_W / 2 + i * 12, 17, 8, 3);
    }
  }

  private refreshTouch(hud: HudState): void {
    const show = hud.touch;
    for (const obj of [this.touchBaseL, this.touchKnobL, this.touchBaseR, this.touchKnobR]) {
      obj.setVisible(show);
      const input = obj.input;
      if (input) input.enabled = show;
    }
    this.touchHint.setVisible(show);
    const showSwitch = show && hud.weapons.length > 1;
    const showInteract = show && Boolean(hud.prompt);
    this.setButtonEnabled(this.switchBtn, showSwitch);
    this.setButtonEnabled(this.interactBtn, showInteract);
    this.hintText.setVisible(!show);
    if (!show && (this.leftId !== null || this.rightId !== null)) {
      this.leftId = null;
      this.rightId = null;
      touchInput.moveX = 0;
      touchInput.moveY = 0;
      touchInput.firing = false;
      this.touchKnobL.setPosition(TOUCH_L.x, TOUCH_L.y);
      this.touchKnobR.setPosition(TOUCH_R.x, TOUCH_R.y);
    }
  }

  private setButtonEnabled(root: Phaser.GameObjects.Container, enabled: boolean): void {
    root.setVisible(enabled);
    for (const child of root.list) {
      const obj = child as Phaser.GameObjects.GameObject & { input?: Phaser.Types.Input.InteractiveObject | null };
      if (obj.input) obj.input.enabled = enabled;
    }
  }

  private refreshMessage(hud: HudState): void {
    if (!hud.message) {
      this.messageText.setText('');
      return;
    }
    const age = hud.messageAge;
    if (age > 4.2) {
      if (this.messageText.text !== '') this.messageText.setText('');
      return;
    }
    if (this.messageText.text !== hud.message) this.messageText.setText(hud.message);
    this.messageText.setAlpha(age < 3.2 ? 1 : Phaser.Math.Clamp((4.2 - age) / 1, 0, 1));
  }

  private refreshOverlays(hud: HudState): void {
    const low = hud.hp <= 2 && hud.hp > 0;
    const target = low ? 0.34 + Math.sin(this.time.now / 300) * 0.1 : 0;
    this.lowHp.setAlpha(Phaser.Math.Linear(this.lowHp.alpha, target, 0.08));
  }
}