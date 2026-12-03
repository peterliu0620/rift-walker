import Phaser from 'phaser';
import { FONT_STACK, GAME_H, GAME_W } from '../constants';
import { TALENT_RARITY_COLORS } from '../data/talents';
import { UI, TXT, plate } from '../uiTheme';
import type { TalentDef } from '../types';
import type { GameScene } from './GameScene';

export class TalentScene extends Phaser.Scene {
  private gs!: GameScene;
  private choices: TalentDef[] = [];
  private done = false;

  constructor() {
    super('TalentScene');
  }

  init(data: { game?: GameScene; choices?: TalentDef[] }): void {
    if (data.game) this.gs = data.game;
    this.choices = data.choices ?? [];
  }

  create(): void {
    this.done = false;
    if (!this.gs) this.gs = this.scene.get('GameScene') as GameScene;
    const blocker = this.add
      .rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, UI.void, 0.8)
      .setInteractive();
    blocker.on('pointerdown', () => undefined);

    this.add
      .text(480, 74, '天赋抉择', {
        fontFamily: FONT_STACK,
        fontSize: '26px',
        color: TXT.bone,
        stroke: '#05070c',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.add
      .text(480, 101, 'T A L E N T   ·   C H O O S E   O N E', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.riftSoft,
      })
      .setOrigin(0.5);
    this.add
      .text(480, 120, `已选天赋 ${this.gs.getTalentPickCount()}/${this.gs.getTalentLimit()} · 按 1 / 2 / 3 或点击卡牌`, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
      })
      .setOrigin(0.5);

    const gap = 24;
    const cardW = 250;
    const total = this.choices.length * cardW + (this.choices.length - 1) * gap;
    const startX = (GAME_W - total) / 2;
    this.choices.forEach((def, i) => {
      const x = startX + i * (cardW + gap);
      this.buildCard(def, x, 158, cardW, 290, i + 1);
    });

    this.add
      .text(480, 486, '天赋在本次远征内持续生效 · 重复选取可叠加', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setOrigin(0.5);

    const kb = this.input.keyboard;
    kb?.on('keydown-ONE', () => this.pick(0));
    kb?.on('keydown-TWO', () => this.pick(1));
    kb?.on('keydown-THREE', () => this.pick(2));
    this.cameras.main.fadeIn(120, 4, 5, 7);
  }

  private buildCard(def: TalentDef, x: number, y: number, w: number, h: number, hotkey: number): void {
    const rarityColor = TALENT_RARITY_COLORS[def.rarity] ?? 0xffffff;
    const picked = this.gs.getTalentPicks()[def.id] ?? 0;
    const g = this.add.graphics();
    const draw = (hover: boolean): void => {
      g.clear();
      plate(g, x, y, w, h, {
        cut: 11,
        fill: hover ? 0x1a1628 : UI.panelDeep,
        fillAlpha: 0.98,
        stroke: rarityColor,
        strokeAlpha: hover ? 1 : 0.7,
        line: hover ? 2 : 1.2,
        inner: false,
      });
      g.fillStyle(rarityColor, hover ? 0.16 : 0.08);
      g.fillRoundedRect(x + 6, y + 6, w - 12, 42, 7);
      g.fillStyle(rarityColor, 0.9);
      g.fillRect(x + 16, y + 6, 34, 2);
    };
    draw(false);

    this.add
      .text(x + w / 2, y + 27, def.cat, {
        fontFamily: FONT_STACK,
        fontSize: '11px',
        color: `#${rarityColor.toString(16).padStart(6, '0')}`,
      })
      .setOrigin(0.5);
    this.add
      .text(x + w / 2, y + 78, def.name, {
        fontFamily: FONT_STACK,
        fontSize: '20px',
        color: TXT.bone,
        stroke: '#05070c',
        strokeThickness: 4,
        align: 'center',
        wordWrap: { width: w - 28 },
      })
      .setOrigin(0.5);
    this.add
      .text(x + w / 2, y + 115, `${def.rarity} · ${def.cat}`, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: `#${rarityColor.toString(16).padStart(6, '0')}`,
      })
      .setOrigin(0.5);
    this.add
      .text(x + w / 2, y + 160, def.effect, {
        fontFamily: FONT_STACK,
        fontSize: '11px',
        color: TXT.dim,
        align: 'center',
        wordWrap: { width: w - 32 },
        lineSpacing: 5,
      })
      .setOrigin(0.5, 0);
    this.add
      .text(x + w / 2, y + 228, def.values, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.faint,
        align: 'center',
        wordWrap: { width: w - 34 },
      })
      .setOrigin(0.5, 0);
    this.add
      .text(x + w / 2, y + h - 42, `持有 ${picked}/${def.max}`, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: picked > 0 ? TXT.cyan : TXT.faint,
      })
      .setOrigin(0.5);
    this.add
      .text(x + w / 2, y + h - 20, `[ ${hotkey} ] 选择`, {
        fontFamily: FONT_STACK,
        fontSize: '10px',
        color: TXT.dim,
      })
      .setOrigin(0.5);

    const zone = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerdown', () => this.pick(hotkey - 1));
  }

  private pick(index: number): void {
    if (this.done) return;
    const def = this.choices[index];
    if (!def) return;
    this.done = true;
    this.gs.audio.play('level_up');
    this.gs.applyTalentChoice(def.id);
    this.gs.showMessage(`天赋 · ${def.name}`);
    this.scene.stop();
  }
}