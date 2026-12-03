import Phaser from 'phaser';
import { FONT_STACK, GAME_H, GAME_W } from '../constants';
import { saveSettings } from '../core/settings';
import { UI, TXT, plate, cornerTicks } from '../uiTheme';
import type { GameScene } from './GameScene';

type ToggleKey = 'music' | 'sfx' | 'autoAim' | 'shake' | 'damageNumbers' | 'touch';

interface ToggleView {
  key: ToggleKey;
  label: string;
  x: number;
  y: number;
  bg: Phaser.GameObjects.Graphics;
  text: Phaser.GameObjects.Text;
}

const TOGGLE_LABELS: Record<ToggleKey, string> = {
  music: '音乐',
  sfx: '音效',
  autoAim: '自动瞄准',
  shake: '屏幕震动',
  damageNumbers: '伤害数字',
  touch: '触屏操作',
};

export class PauseScene extends Phaser.Scene {
  private gs!: GameScene;
  private toggles: ToggleView[] = [];
  private resuming = false;

  constructor() {
    super('PauseScene');
  }

  init(data: { game?: GameScene }): void {
    if (data.game) this.gs = data.game;
  }

  create(): void {
    this.resuming = false;
    this.toggles = [];
    if (!this.gs) this.gs = this.scene.get('GameScene') as GameScene;

    const blocker = this.add
      .rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, UI.void, 0.74)
      .setInteractive();
    blocker.on('pointerdown', () => undefined);

    const panelX = 210;
    const panelY = 62;
    const panelW = 540;
    const panelH = 416;
    const g = this.add.graphics();
    plate(g, panelX, panelY, panelW, panelH, { cut: 14, fill: UI.panel, fillAlpha: 0.98, stroke: UI.line });
    cornerTicks(g, panelX + 3, panelY + 3, panelW - 6, panelH - 6, 13, UI.cyan, 0.7);
    g.fillStyle(UI.cyan, 0.9);
    g.fillRect(panelX + 24, panelY, 58, 2);
    g.fillStyle(UI.lineBright, 0.32);
    g.fillRect(panelX + 88, panelY, 18, 2);

    this.add
      .text(480, 93, '裂隙暂歇', {
        fontFamily: FONT_STACK,
        fontSize: '24px',
        color: TXT.bone,
        stroke: '#05070c',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.add
      .text(480, 119, 'P A U S E D   ·   T H E   R I F T   H O L D S', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.riftSoft,
      })
      .setOrigin(0.5);

    const stats = this.gs.getStats();
    const mins = Math.floor(stats.time / 60)
      .toString()
      .padStart(2, '0');
    const secs = Math.floor(stats.time % 60)
      .toString()
      .padStart(2, '0');
    const diff = this.gs.getDifficulty() === 'dzt' ? '吊炸天' : '普通';
    this.add
      .text(
        480,
        146,
        `${this.gs.getFloorLabel()} · ${this.gs.room.name} · ${diff} · 种子 ${this.gs.getSeedLabel()}   |   击杀 ${stats.kills} · 用时 ${mins}:${secs} · 金币 ${this.gs.player.gold}`,
        {
          fontFamily: FONT_STACK,
          fontSize: '9px',
          color: TXT.dim,
          stroke: '#05070c',
          strokeThickness: 3,
        },
      )
      .setOrigin(0.5);

    this.add
      .text(250, 174, '舱 内 设 置', {
        fontFamily: FONT_STACK,
        fontSize: '10px',
        color: TXT.rift,
      });
    this.add
      .text(710, 174, '设置即时生效并自动保存', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setOrigin(1, 0);

    const keys: ToggleKey[] = ['music', 'sfx', 'autoAim', 'shake', 'damageNumbers', 'touch'];
    keys.forEach((key, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 350 + col * 130;
      const y = 212 + row * 42;
      this.buildToggle(key, x - 62, y - 14, 124, 28);
    });

    this.makeButton(480, 312, 420, 44, '继 续 行 走', 'primary', () => this.resumeGame());
    this.makeButton(365, 386, 210, 38, '重新开始', 'danger', () => this.restartRun());
    this.makeButton(595, 386, 210, 38, '返回大厅', 'ghost', () => this.quitRun());

    this.add
      .text(480, 438, 'Esc 继续 · 重开会生成新种子 · 设置已写入本地存档', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setOrigin(0.5);

    this.cameras.main.fadeIn(120, 4, 5, 7);
    this.input.keyboard?.on('keydown-ESC', () => this.resumeGame());
  }

  private buildToggle(key: ToggleKey, x: number, y: number, w: number, h: number): void {
    const bg = this.add.graphics();
    const text = this.add
      .text(x + w / 2, y + h / 2, '', {
        fontFamily: FONT_STACK,
        fontSize: '10px',
        color: TXT.bone,
      })
      .setOrigin(0.5);
    const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => this.toggle(key));
    const view: ToggleView = { key, label: TOGGLE_LABELS[key], x, y, bg, text };
    this.toggles.push(view);
    this.drawToggle(view);
  }

  private drawToggle(view: ToggleView): void {
    const on = this.isOn(view.key);
    view.bg.clear();
    plate(view.bg, view.x, view.y, 124, 28, {
      cut: 6,
      fill: on ? 0x241d3c : UI.panelDeep,
      fillAlpha: 0.96,
      stroke: on ? UI.lineBright : UI.lineDark,
      strokeAlpha: on ? 0.9 : 0.6,
      inner: false,
    });
    view.bg.fillStyle(on ? UI.cyan : UI.lineDark, on ? 0.95 : 0.6);
    view.bg.fillRect(view.x + 10, view.y + 13, 3, 8);
    view.bg.fillCircle(view.x + 22, view.y + 14, 3);
    view.text.setText(`${view.label}  ${on ? '开' : '关'}`);
    view.text.setColor(on ? TXT.bone : TXT.faint);
  }

  private isOn(key: ToggleKey): boolean {
    if (key === 'music') return this.gs.settings.music > 0;
    if (key === 'sfx') return this.gs.settings.sfx > 0;
    return this.gs.settings[key];
  }

  private toggle(key: ToggleKey): void {
    this.gs.audio.play('ui');
    switch (key) {
      case 'music':
        this.gs.settings.music = this.gs.settings.music > 0 ? 0 : 0.55;
        break;
      case 'sfx':
        this.gs.settings.sfx = this.gs.settings.sfx > 0 ? 0 : 0.7;
        break;
      case 'touch':
        this.gs.settings.touch = !this.gs.settings.touch;
        break;
      default:
        this.gs.settings[key] = !this.gs.settings[key];
        break;
    }
    saveSettings(this.gs.settings);
    this.gs.audio.setSettings(this.gs.settings);
    this.gs.applySettings();
    for (const view of this.toggles) this.drawToggle(view);
  }

  private makeButton(
    cx: number,
    cy: number,
    w: number,
    h: number,
    label: string,
    kind: 'primary' | 'danger' | 'ghost',
    action: () => void,
  ): void {
    const x = cx - w / 2;
    const y = cy - h / 2;
    const g = this.add.graphics();
    const palette = {
      primary: { fill: 0x211a37, line: UI.lineBright, hover: 0x37295c, text: TXT.white },
      danger: { fill: 0x261416, line: UI.red, hover: 0x351d1d, text: TXT.red },
      ghost: { fill: UI.panelDeep, line: UI.lineDark, hover: 0x141726, text: TXT.dim },
    }[kind];
    const draw = (hover: boolean): void => {
      g.clear();
      plate(g, x, y, w, h, {
        cut: 9,
        fill: hover ? palette.hover : palette.fill,
        fillAlpha: 0.97,
        stroke: kind === 'primary' ? (hover ? UI.cyan : palette.line) : palette.line,
        strokeAlpha: kind === 'primary' ? 0.95 : 0.7,
        line: kind === 'primary' ? 1.8 : 1.1,
      });
      if (kind === 'primary') {
        g.fillStyle(UI.cyan, 0.9);
        g.fillRect(cx - 26, y, 52, 2);
        g.fillStyle(UI.cyan, hover ? 0.16 : 0.08);
        g.fillTriangle(x + 14, cy - 5, x + 14, cy + 5, x + 22, cy);
      }
    };
    draw(false);
    this.add
      .text(cx, cy, label, {
        fontFamily: FONT_STACK,
        fontSize: kind === 'primary' ? '15px' : '12px',
        color: palette.text,
        stroke: '#05070c',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    const zone = this.add.zone(cx, cy, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerdown', () => {
      this.gs.audio.play('ui');
      action();
    });
  }

  private resumeGame(): void {
    if (this.resuming) return;
    this.resuming = true;
    this.gs.resumeFromPause();
    this.scene.resume('GameScene');
    this.scene.stop();
  }

  private restartRun(): void {
    if (this.resuming) return;
    this.resuming = true;
    this.gs.audio.play('door');
    this.gs.forceRestart();
  }

  private quitRun(): void {
    if (this.resuming) return;
    this.resuming = true;
    this.gs.audio.play('door');
    this.gs.quitToLobby();
  }
}