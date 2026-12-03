import Phaser from 'phaser';
import { FONT_STACK, GAME_H, GAME_W } from '../constants';
import type { AudioSystem } from '../core/audio';
import { loadSettings, saveSettings, type Settings } from '../core/settings';
import { loadRunSave } from '../core/save';
import { activeLoadoutId, resolveLoadoutById } from '../custom/customStore';
import { CHALLENGE_BY_ID } from '../data/challenges';
import { UI, TXT, plate, cornerTicks, rivets, riftSeam } from '../uiTheme';

type Difficulty = 'normal' | 'dzt';
type ToggleKey = 'music' | 'sfx' | 'autoAim' | 'shake' | 'damageNumbers' | 'touch';

interface Chip {
  key: ToggleKey;
  label: string;
  x: number;
  bg: Phaser.GameObjects.Graphics;
  text: Phaser.GameObjects.Text;
}

const CHIP_LABELS: Record<ToggleKey, string> = {
  music: '音乐',
  sfx: '音效',
  autoAim: '自动瞄准',
  shake: '屏幕震动',
  damageNumbers: '伤害数字',
  touch: '触屏操作',
};

export class LobbyScene extends Phaser.Scene {
  audio!: AudioSystem;
  private settings!: Settings;
  private difficulty: Difficulty = 'normal';
  private threat = 0;
  private starting = false;
  private chips: Chip[] = [];
  private diffG!: Phaser.GameObjects.Graphics;
  private diffHelp!: Phaser.GameObjects.Text;
  private threatG!: Phaser.GameObjects.Graphics;
  private threatHelp!: Phaser.GameObjects.Text;
  private challengeLabel!: Phaser.GameObjects.Text;
  private continueLabel!: Phaser.GameObjects.Text;
  private loadoutLabel!: Phaser.GameObjects.Text;

  constructor() {
    super('LobbyScene');
  }

  create(): void {
    this.starting = false;
    this.chips = [];
    this.difficulty = (this.registry.get('difficulty') as Difficulty) ?? 'normal';
    this.threat = Math.max(0, Math.min(3, Math.round((this.registry.get('threat') as number) ?? 0)));
    this.audio = this.registry.get('audio') as AudioSystem;
    this.settings = (this.registry.get('settings') as Settings) ?? loadSettings();
    this.registry.set('settings', this.settings);

    this.cameras.main.setBackgroundColor('#0b0d08');
    this.cameras.main.fadeIn(420, 5, 7, 4);
    this.buildBackdrop();
    this.buildTitle();
    this.buildCards();
    this.buildChips();
    this.buildFooter();

    this.audio.setPaused(false);
    this.audio.setFloor(1);
    this.audio.setTheme('lobby');
    this.audio.setLayer('base');

    this.input.once('pointerdown', () => this.audio.unlock());
    this.input.keyboard?.on('keydown-ENTER', () => this.startRun());
    this.input.keyboard?.on('keydown-SPACE', () => this.startRun());
    this.input.keyboard?.on('keydown-TAB', () => this.openAtlas());
    this.input.keyboard?.on('keydown-ONE', () => this.setDifficulty('normal'));
    this.input.keyboard?.on('keydown-TWO', () => this.setDifficulty('dzt'));
  }

  // ---------------- backdrop ----------------

  private buildBackdrop(): void {
    const floor = this.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 'floor-0');
    floor.setTint(0x1a2232).setAlpha(0.5);
    const shade = this.add.graphics();
    shade.fillStyle(UI.void, 0.58);
    shade.fillRect(0, 0, GAME_W, GAME_H);
    shade.fillStyle(0x03050a, 0.64);
    shade.fillRect(0, 0, GAME_W, 148);
    shade.fillRect(0, 442, GAME_W, 98);

    const arch = this.add.graphics().setDepth(6);
    arch.lineStyle(2, UI.lineDark, 0.55);
    arch.lineBetween(112, 146, 112, 452);
    arch.lineBetween(848, 146, 848, 452);
    arch.lineBetween(112, 146, 848, 146);
    arch.lineStyle(1, UI.line, 0.2);
    arch.lineBetween(120, 154, 840, 154);
    for (const x of [112, 848]) {
      arch.fillStyle(UI.line, 0.42);
      arch.fillRect(x - 6, 142, 12, 5);
      arch.fillRect(x - 6, 448, 12, 5);
      arch.fillStyle(UI.lineBright, 0.28);
      arch.fillRect(x - 2, 158, 4, 288);
    }

    for (const [x, alpha, tint] of [
      [180, 0.13, UI.lineBright],
      [480, 0.2, UI.cyan],
      [790, 0.11, UI.lineBright],
    ]) {
      this.add
        .image(x, 300, 'light-shaft')
        .setTint(tint)
        .setScale(1.05, 0.9)
        .setAlpha(alpha)
        .setBlendMode(Phaser.BlendModes.ADD);
    }

    const props: Array<[number, number, string, number]> = [
      [78, 492, 'root', 2.2],
      [126, 462, 'mushroom', 2.2],
      [76, 424, 'fern', 1.9],
      [206, 486, 'bush', 2.1],
      [858, 486, 'root', 2.2],
      [900, 452, 'rock', 2.2],
      [830, 420, 'fern', 1.8],
      [762, 484, 'mushroom', 2],
      [944, 396, 'bush', 2],
      [36, 356, 'rock', 1.9],
      [926, 316, 'mushroom', 1.9],
    ];
    for (const [x, y, key, scale] of props) {
      this.add.image(x, y, key).setScale(scale).setDepth(2).setAlpha(0.78).setTint(0xaab4cf);
    }

    for (const x of [96, 864]) {
      this.add.image(x, 338, 'brazier').setDepth(3).setTint(0xb9a6ff);
      const light = this.add
        .image(x, 318, 'glow')
        .setDepth(2)
        .setTint(0x9a7dff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.9)
        .setAlpha(0.28);
      this.tweens.add({ targets: light, alpha: 0.44, scale: 1.05, duration: 760, yoyo: true, repeat: -1 });
    }

    for (let i = 0; i < 34; i++) {
      const x = Phaser.Math.Between(40, 920);
      const y = Phaser.Math.Between(60, 510);
      const mote = this.add
        .image(x, y, 'glow')
        .setDepth(4)
        .setTint(i % 3 === 0 ? 0x9a7dff : 0x7fe4d5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(Phaser.Math.FloatBetween(0.07, 0.16))
        .setAlpha(Phaser.Math.FloatBetween(0.2, 0.5));
      this.tweens.add({
        targets: mote,
        x: x + Phaser.Math.Between(-36, 36),
        y: y - Phaser.Math.Between(24, 90),
        alpha: 0.08,
        duration: Phaser.Math.Between(2400, 5200),
        yoyo: true,
        repeat: -1,
        delay: Phaser.Math.Between(0, 2400),
        ease: 'Sine.easeInOut',
      });
    }

    this.add.image(480, 270, 'vignette').setDepth(8).setAlpha(0.7);
  }

  private buildTitle(): void {
    const halo = this.add
      .image(480, 70, 'glow')
      .setTint(UI.lineBright)
      .setDepth(9)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(4.2, 1.4)
      .setAlpha(0.18);
    this.tweens.add({ targets: halo, alpha: 0.3, scaleX: 4.7, duration: 1800, yoyo: true, repeat: -1 });

    const plaque = this.add.graphics().setDepth(9);
    plate(plaque, 296, 16, 368, 112, {
      cut: 14,
      fill: UI.panelDeep,
      fillAlpha: 0.62,
      stroke: UI.line,
      strokeAlpha: 0.4,
      inner: false,
    });
    riftSeam(plaque, 330, 24, 300, 96, 0.2);
    cornerTicks(plaque, 296, 16, 368, 112, 13, UI.lineBright, 0.55);
    rivets(plaque, 296, 16, 368, 112, 9, UI.lineBright, 0.65);
    plaque.fillStyle(UI.cyan, 0.9);
    plaque.fillTriangle(480, 6, 486, 14, 474, 14);

    this.add
      .text(478, 60, '裂隙', {
        fontFamily: FONT_STACK,
        fontSize: '48px',
        color: TXT.bone,
        stroke: '#07080c',
        strokeThickness: 9,
        shadow: { offsetX: 0, offsetY: 4, color: '#04050a', blur: 12, fill: true },
      })
      .setOrigin(1, 0.5)
      .setDepth(10);
    this.add
      .text(482, 60, '行者', {
        fontFamily: FONT_STACK,
        fontSize: '48px',
        color: TXT.rift,
        stroke: '#07080c',
        strokeThickness: 9,
        shadow: { offsetX: 0, offsetY: 4, color: '#04050a', blur: 12, fill: true },
      })
      .setOrigin(0, 0.5)
      .setDepth(10);
    const seam = this.add.graphics().setDepth(10);
    seam.lineStyle(5, UI.cyan, 0.1);
    seam.lineBetween(480, 35, 480, 85);
    seam.lineStyle(1, UI.cyan, 0.7);
    seam.lineBetween(480, 35, 480, 85);

    const rule = this.add.graphics().setDepth(10);
    rule.lineStyle(1, UI.lineBright, 0.55);
    rule.lineBetween(352, 88, 440, 88);
    rule.lineBetween(520, 88, 608, 88);
    rule.fillStyle(UI.cyan, 0.9);
    rule.fillTriangle(480, 83, 486, 88, 480, 93);
    rule.fillTriangle(480, 83, 474, 88, 480, 93);

    this.add
      .text(480, 100, 'R I F T   W A L K E R', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.rift,
      })
      .setOrigin(0.5)
      .setDepth(10);
    this.add
      .text(480, 115, '三 境 远 征 · 完 整 版', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.add
      .text(22, 18, '裂隙行者 · 完整版', {
        fontFamily: FONT_STACK,
        fontSize: '10px',
        color: TXT.rift,
        stroke: '#05060a',
        strokeThickness: 3,
      })
      .setDepth(10);
    this.add
      .text(22, 33, 'RIFT WALKER · 3 REALMS · 93 ROOMS', {
        fontFamily: FONT_STACK,
        fontSize: '7px',
        color: TXT.faint,
      })
      .setDepth(10);
    this.add
      .text(938, 18, 'BUILD 1.2 · 自创角色 · 自创战技', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.faint,
      })
      .setOrigin(1, 0)
      .setDepth(10);
    this.makeSmallButton(768, 34, 80, 22, '工 坊', () => this.openWorkshop());
    this.makeSmallButton(858, 34, 80, 22, '图 鉴', () => this.openAtlas());
  }

  private panel(x: number, y: number, w: number, h: number): void {
    const g = this.add.graphics().setDepth(12);
    plate(g, x, y, w, h, {
      cut: 12,
      fill: UI.panel,
      fillAlpha: 0.9,
      stroke: UI.line,
      strokeAlpha: 0.55,
    });
    cornerTicks(g, x, y, w, h, 10, UI.lineBright, 0.5);
    rivets(g, x, y, w, h, 8, UI.lineBright, 0.45);
    g.fillStyle(UI.lineBright, 0.8);
    g.fillRect(x + 18, y - 1, 42, 2);
    g.lineStyle(1, UI.lineBright, 0.18);
    g.lineBetween(x + 18, y + 50, x + w - 18, y + 50);
  }

  // ---------------- content ----------------

  private buildCards(): void {
    this.panel(150, 190, 320, 242);
    this.panel(490, 190, 320, 242);

    this.add
      .text(172, 208, '三境远征 · 1-1 → 3-5', {
        fontFamily: FONT_STACK,
        fontSize: '14px',
        color: TXT.bone,
      })
      .setDepth(13);
    this.add
      .text(172, 230, 'M O S S · T O M B · F O R G E', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.riftSoft,
      })
      .setDepth(13);

    const bullets: Array<[string, string]> = [
      ['icon-skull', '108 个房间 · 42 种小怪 · 7 名区域精英'],
      ['icon-heart', '大祭司 / 骷髅王 / 熔岩古龙 · 三阶段'],
      ['wicon-misc', '260 把武器 · 12 种改装 · 64 项天赋'],
      ['icon-energy', '元素反应 · 试炼 / 附魔 / 秘藏房 · 威胁等级'],
      ['icon-gold', '商店、宝箱、锻造与 20 种挑战因子'],
    ];
    bullets.forEach(([icon, text], i) => {
      const y = 252 + i * 27;
      this.add.image(178, y, icon).setScale(1.15).setDepth(13).setAlpha(0.9);
      this.add
        .text(196, y, text, {
          fontFamily: FONT_STACK,
          fontSize: '10px',
          color: TXT.dim,
        })
        .setOrigin(0, 0.5)
        .setDepth(13);
    });

    this.add
      .text(172, 388, '1-1 → 1-5 → 2-5 → 3-5，BOSS 坐镇每层终关', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.rift,
      })
      .setDepth(13);
    this.add
      .text(172, 415, '威 胁', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.riftSoft,
      })
      .setOrigin(0, 0.5)
      .setDepth(13);
    this.threatG = this.add.graphics().setDepth(13);
    const threatLabels = ['0', 'I', 'II', 'III'];
    threatLabels.forEach((label, i) => {
      const x = 222 + i * 48;
      this.add
        .text(x + 21, 415, label, {
          fontFamily: FONT_STACK,
          fontSize: '10px',
          color: TXT.bone,
        })
        .setOrigin(0.5)
        .setDepth(14);
      const zone = this.add.zone(x, 406, 42, 18).setOrigin(0, 0).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.setThreat(i));
    });
    this.drawThreat();

    this.add
      .text(514, 208, '出征准备', {
        fontFamily: FONT_STACK,
        fontSize: '14px',
        color: TXT.bone,
      })
      .setDepth(13);
    this.add
      .text(514, 230, 'E X P E D I T I O N   S E T U P', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.riftSoft,
      })
      .setDepth(13);
    this.add
      .text(514, 247, '难度', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
      })
      .setDepth(13);

    this.diffG = this.add.graphics().setDepth(13);
    this.diffHelp = this.add
      .text(514, 303, '', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
        wordWrap: { width: 264 },
      })
      .setDepth(13);
    this.drawDifficulty();

    this.makeStartButton(514, 329, 264, 40);
    this.challengeLabel = this.makeSmallButton(514, 374, 126, 28, '', () => this.openChallenges());
    this.continueLabel = this.makeSmallButton(652, 374, 126, 28, '', () => this.continueRun());

    this.loadoutLabel = this.add
      .text(514, 411, '', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.rift,
      })
      .setDepth(13);
    this.add
      .text(514, 421, 'WASD 移动 · 左键射击 · E 交互 · F/Shift 战技 · Esc 暂停', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setDepth(13);
    this.refreshRunButtons();
    this.refreshLoadoutSummary();

    this.buildDiffZones();
  }

  private buildDiffZones(): void {
    const zones: Array<{ x: number; y: number; w: number; h: number; value: Difficulty; label: string }> = [
      { x: 514, y: 262, w: 126, h: 34, value: 'normal', label: '普通' },
      { x: 652, y: 262, w: 126, h: 34, value: 'dzt', label: '吊炸天' },
    ];
    for (const z of zones) {
      this.add
        .text(z.x + z.w / 2, z.y + z.h / 2, z.label, {
          fontFamily: FONT_STACK,
          fontSize: '12px',
          color: TXT.bone,
        })
        .setOrigin(0.5)
        .setDepth(14);
      const zone = this.add
        .zone(z.x, z.y + z.h / 2, z.w, z.h)
        .setOrigin(0, 0.5)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.setDifficulty(z.value));
    }
  }

  private drawDifficulty(): void {
    const g = this.diffG;
    g.clear();
    const items: Array<{ x: number; y: number; w: number; h: number; value: Difficulty }> = [
      { x: 514, y: 262, w: 126, h: 34, value: 'normal' },
      { x: 652, y: 262, w: 126, h: 34, value: 'dzt' },
    ];
    for (const item of items) {
      const active = this.difficulty === item.value;
      plate(g, item.x, item.y, item.w, item.h, {
        cut: 6,
        fill: active ? 0x211a37 : 0x0b0e15,
        fillAlpha: active ? 0.96 : 0.86,
        stroke: active ? UI.lineBright : UI.lineDark,
        strokeAlpha: active ? 0.95 : 0.65,
        line: active ? 2 : 1,
        inner: false,
      });
      if (active) {
        g.fillStyle(UI.cyan, 0.9);
        g.fillRect(item.x + 6, item.y + 10, 2, 14);
      }
    }
    this.diffHelp.setText(
      `${this.difficulty === 'dzt' ? '吊炸天：敌人生命 ×1.5，伤害 ×1.25。' : '普通：按设计曲线体验，适合首次远征。'}\n${
        this.threat > 0
          ? `威胁 T${this.threat}：敌血 +${16 * this.threat}% · 伤害 +${9 * this.threat}% · 奖励提升`
          : '威胁 0：标准强度 · 调高可提升奖励'
      }`,
    );
  }

  private drawThreat(): void {
    const g = this.threatG;
    if (!g) return;
    g.clear();
    for (let i = 0; i < 4; i++) {
      const x = 222 + i * 48;
      const active = this.threat === i;
      plate(g, x, 406, 42, 18, {
        cut: 4,
        fill: active ? 0x241d3c : 0x0b0e14,
        fillAlpha: active ? 0.96 : 0.86,
        stroke: active ? UI.cyan : UI.lineDark,
        strokeAlpha: active ? 0.9 : 0.6,
        line: 1,
        inner: false,
      });
    }
  }

  private setThreat(value: number): void {
    const next = Math.max(0, Math.min(3, value));
    if (next === this.threat) return;
    this.threat = next;
    this.audio.play('ui');
    this.drawThreat();
    this.drawDifficulty();
    this.registry.set('threat', next);
  }

  private setDifficulty(value: Difficulty): void {
    if (this.difficulty === value) return;
    this.difficulty = value;
    this.audio.play('ui');
    this.drawDifficulty();
    this.registry.set('difficulty', value);
  }

  private makeStartButton(x: number, y: number, w: number, h: number): void {
    const g = this.add.graphics().setDepth(14);
    const draw = (hover: boolean): void => {
      g.clear();
      plate(g, x, y, w, h, {
        cut: 9,
        fill: hover ? 0x37295c : 0x211a37,
        fillAlpha: 0.98,
        stroke: hover ? UI.cyan : UI.lineBright,
        strokeAlpha: hover ? 1 : 0.85,
        line: 2,
        inner: false,
      });
      g.lineStyle(1, UI.cyan, hover ? 0.55 : 0.28);
      g.lineBetween(x + 20, y + 6, x + w - 20, y + 6);
      g.fillStyle(UI.cyan, hover ? 0.95 : 0.6);
      g.fillTriangle(x + 14, y + h / 2, x + 19, y + h / 2 - 4, x + 19, y + h / 2 + 4);
    };
    draw(false);
    const label = this.add
      .text(x + w / 2 + 3, y + h / 2 - 5, '跨 入 裂 隙', {
        fontFamily: FONT_STACK,
        fontSize: '16px',
        color: TXT.bone,
        stroke: '#06070b',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(15);
    const sub = this.add
      .text(x + w / 2 + 3, y + h / 2 + 10, 'E N T E R   T H E   R I F T', {
        fontFamily: FONT_STACK,
        fontSize: '7px',
        color: TXT.cyan,
      })
      .setOrigin(0.5)
      .setDepth(15)
      .setAlpha(0.7);
    void sub;
    const zone = this.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => {
      draw(true);
      this.tweens.add({ targets: label, scale: 1.04, duration: 120 });
    });
    zone.on('pointerout', () => {
      draw(false);
      this.tweens.add({ targets: label, scale: 1, duration: 120 });
    });
    zone.on('pointerdown', () => this.startRun());
  }

  // ---------------- challenge factors / save ----------------

  private makeSmallButton(x: number, y: number, w: number, h: number, label: string, action: () => void): Phaser.GameObjects.Text {
    const g = this.add.graphics().setDepth(14);
    const draw = (hover: boolean): void => {
      g.clear();
      plate(g, x, y, w, h, {
        cut: 6,
        fill: hover ? 0x1e1832 : 0x0c0f16,
        fillAlpha: 0.95,
        stroke: hover ? UI.cyan : UI.lineDark,
        strokeAlpha: hover ? 0.9 : 0.7,
        line: 1,
        inner: false,
      });
    };
    draw(false);
    const text = this.add
      .text(x + w / 2, y + h / 2, label, {
        fontFamily: FONT_STACK,
        fontSize: '10px',
        color: TXT.dim,
      })
      .setOrigin(0.5)
      .setDepth(15);
    const zone = this.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => {
      draw(true);
      text.setColor(TXT.bone);
    });
    zone.on('pointerout', () => {
      draw(false);
      text.setColor(TXT.dim);
    });
    zone.on('pointerdown', () => {
      this.audio.play('ui');
      action();
    });
    return text;
  }

  private refreshRunButtons(): void {
    if (!this.scene.isActive() && !this.scene.isPaused()) return;
    const ids = (this.registry.get('challengeIds') as string[]) ?? [];
    const names = ids.map((id) => CHALLENGE_BY_ID[id]?.name).filter(Boolean);
    this.challengeLabel?.setText(`挑战因子 ${ids.length}/5${names.length ? ` · ${names[0]}${names.length > 1 ? '…' : ''}` : ''}`);
    const save = loadRunSave();
    this.continueLabel?.setText(save ? `继续远征 · ${save.seedLabel}` : '继续远征 · 无存档');
    this.continueLabel?.setAlpha(save ? 1 : 0.45);
  }

  onChallengesChanged(): void {
    this.refreshRunButtons();
  }

  startFromChallenge(): void {
    this.startRun();
  }

  private openChallenges(): void {
    if (this.starting) return;
    this.scene.pause();
    this.scene.launch('ChallengeScene', { lobby: this });
  }

  private openAtlas(): void {
    if (this.starting) return;
    this.audio.play('ui');
    this.scene.pause();
    this.scene.launch('AtlasScene', { from: 'LobbyScene' });
  }

  private workshopLoading = false;

  private async openWorkshop(): Promise<void> {
    if (this.starting || this.workshopLoading) return;
    this.workshopLoading = true;
    this.audio.play('ui');
    if (this.input.keyboard) this.input.keyboard.enabled = false;
    this.loadoutLabel?.setText('正在打开工坊…');
    try {
      const { openWorkshop } = await import('../custom/workshop');
      if (!this.scene.isActive()) return;
      openWorkshop(this, () => {
        this.refreshLoadoutSummary();
        this.refreshRunButtons();
      });
    } catch {
      if (!this.scene.isActive() && !this.scene.isPaused()) return;
      if (this.input.keyboard) this.input.keyboard.enabled = true;
      this.refreshLoadoutSummary();
      this.loadoutLabel?.setText('工坊加载失败，请刷新页面重试');
    } finally {
      this.workshopLoading = false;
    }
  }

  private refreshLoadoutSummary(): void {
    if (!this.scene.isActive() && !this.scene.isPaused()) return;
    const resolved = resolveLoadoutById(activeLoadoutId());
    const avatarName = resolved.avatar?.name ?? '默认行者';
    const summary = `${resolved.loadout.name} · ${avatarName} / ${resolved.skill.name} · ${resolved.skill.cooldown}s`;
    this.loadoutLabel?.setText(summary);
  }

  private continueRun(): void {
    if (this.starting) return;
    const save = loadRunSave();
    if (!save) {
      this.audio.play('error');
      const flash = this.add
        .text(480, 300, '没有可继续的远征', {
          fontFamily: FONT_STACK,
          fontSize: '18px',
          color: TXT.red,
          stroke: '#06070b',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(40);
      this.tweens.add({ targets: flash, alpha: 0, y: 280, duration: 1200, onComplete: () => flash.destroy() });
      return;
    }
    this.beginRun({ save });
  }

  // ---------------- settings chips ----------------

  private buildChips(): void {
    const g = this.add.graphics().setDepth(12);
    plate(g, 136, 444, 688, 38, {
      cut: 8,
      fill: UI.panelDeep,
      fillAlpha: 0.82,
      stroke: UI.lineDark,
      strokeAlpha: 0.65,
      inner: false,
    });

    const keys: ToggleKey[] = ['music', 'sfx', 'autoAim', 'shake', 'damageNumbers', 'touch'];
    keys.forEach((key, i) => {
      const x = 200 + i * 112;
      const bg = this.add.graphics().setDepth(13);
      const text = this.add
        .text(x, 463, '', {
          fontFamily: FONT_STACK,
          fontSize: '9px',
          color: TXT.dim,
        })
        .setOrigin(0.5)
        .setDepth(14);
      const zone = this.add.zone(x, 463, 104, 28).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.toggleChip(key));
      this.chips.push({ key, label: CHIP_LABELS[key], x, bg, text });
    });
    this.refreshChips();
  }

  private toggleChip(key: ToggleKey): void {
    this.audio.unlock();
    this.audio.play('ui');
    switch (key) {
      case 'music':
        this.settings.music = this.settings.music > 0 ? 0 : 0.55;
        break;
      case 'sfx':
        this.settings.sfx = this.settings.sfx > 0 ? 0 : 0.7;
        break;
      case 'touch':
        this.settings.touch = !this.settings.touch;
        break;
      default:
        this.settings[key] = !this.settings[key];
        break;
    }
    saveSettings(this.settings);
    this.audio.setSettings(this.settings);
    this.audio.setPaused(false);
    this.refreshChips();
  }

  private chipOn(key: ToggleKey): boolean {
    if (key === 'music') return this.settings.music > 0;
    if (key === 'sfx') return this.settings.sfx > 0;
    return this.settings[key];
  }

  private refreshChips(): void {
    for (const chip of this.chips) {
      const on = this.chipOn(chip.key);
      chip.bg.clear();
      plate(chip.bg, chip.x - 52, 449, 104, 28, {
        cut: 6,
        fill: on ? 0x241d3c : 0x0b0e14,
        fillAlpha: 0.94,
        stroke: on ? UI.lineBright : UI.lineDark,
        strokeAlpha: on ? 0.8 : 0.55,
        line: 1,
        inner: false,
      });
      if (on) {
        chip.bg.fillStyle(UI.cyan, 0.9);
        chip.bg.fillRect(chip.x - 45, 461, 2, 4);
      }
      chip.text.setText(`${chip.label} ${on ? '开' : '关'}`);
      chip.text.setColor(on ? TXT.bone : TXT.faint);
    }
  }

  private buildFooter(): void {
    this.add
      .text(480, 518, '玩法结构致敬经典像素 Roguelike · 美术 / 音乐 / 代码均为本项目原创 · 未使用第三方游戏素材', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(13);
    this.add
      .text(938, 526, 'RIFT WALKER · 点击任意处启用音频', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setOrigin(1, 0.5)
      .setDepth(13);
  }

  private startRun(): void {
    if (this.starting) return;
    const challengeIds = (this.registry.get('challengeIds') as string[]) ?? [];
    this.beginRun({ difficulty: this.difficulty, threat: this.threat, challengeIds });
  }

  private beginRun(data: {
    difficulty?: Difficulty;
    threat?: number;
    challengeIds?: string[];
    save?: ReturnType<typeof loadRunSave>;
  }): void {
    if (this.starting) return;
    this.starting = true;
    this.audio.unlock();
    this.audio.setPaused(false);
    this.audio.setFloor(1);
    this.audio.setTheme('lobby');
    this.audio.setLayer('base');
    this.audio.play('door');
    this.registry.set('difficulty', data.save?.difficulty ?? this.difficulty);
    const threat = Math.max(0, Math.min(3, Math.round(data.save?.threat ?? data.threat ?? this.threat)));
    this.threat = threat;
    this.registry.set('threat', threat);
    if (data.challengeIds) this.registry.set('challengeIds', [...data.challengeIds]);
    saveSettings(this.settings);
    this.cameras.main.fadeOut(320, 5, 7, 4);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('GameScene', data.save ? { save: data.save } : data);
    });
  }
}