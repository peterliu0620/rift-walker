import Phaser from 'phaser';
import { FONT_STACK, GAME_H, GAME_W } from '../constants';
import { CHALLENGES, challengeRewardText } from '../data/challenges';
import { UI, TXT, plate, cornerTicks } from '../uiTheme';
import type { LobbyScene } from './LobbyScene';

interface CardView {
  id: string;
  g: Phaser.GameObjects.Graphics;
  border: Phaser.GameObjects.Text;
}

export class ChallengeScene extends Phaser.Scene {
  private lobby!: LobbyScene;
  private selected: string[] = [];
  private cards: CardView[] = [];
  private summary!: Phaser.GameObjects.Text;
  private closing = false;

  constructor() {
    super('ChallengeScene');
  }

  init(data: { lobby?: LobbyScene }): void {
    if (data.lobby) this.lobby = data.lobby;
    const saved = this.registry.get('challengeIds') as string[] | undefined;
    this.selected = [...(saved ?? [])].filter((id) => CHALLENGES.some((c) => c.id === id)).slice(0, 5);
  }

  create(): void {
    this.closing = false;
    this.cards = [];
    if (!this.lobby) this.lobby = this.scene.get('LobbyScene') as LobbyScene;

    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, UI.void, 0.84).setInteractive();
    const panel = this.add.graphics();
    plate(panel, 48, 28, 864, 484, { cut: 14, fill: UI.panel, fillAlpha: 0.99, stroke: UI.line });
    cornerTicks(panel, 51, 31, 858, 478, 13, UI.cyan, 0.7);
    panel.fillStyle(UI.cyan, 0.9);
    panel.fillRect(478, 28, 68, 2);

    this.add
      .text(480, 54, '挑 战 因 子', {
        fontFamily: FONT_STACK,
        fontSize: '24px',
        color: TXT.bone,
        stroke: '#05070c',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.add
      .text(480, 78, '自选难度与奖励 · 最多同时启用 5 项 · 点击切换', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
      })
      .setOrigin(0.5);

    const cardW = 196;
    const cardH = 58;
    const gapX = 12;
    const gapY = 9;
    const cols = 4;
    const startX = (GAME_W - (cols * cardW + (cols - 1) * gapX)) / 2;
    const startY = 94;
    CHALLENGES.forEach((def, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      this.buildCard(def.id, def.name, def.desc, startX + col * (cardW + gapX), startY + row * (cardH + gapY), cardW, cardH);
    });

    this.summary = this.add
      .text(480, 458, '', {
        fontFamily: FONT_STACK,
        fontSize: '10px',
        color: TXT.cyan,
        align: 'center',
      })
      .setOrigin(0.5);

    this.makeButton(354, 490, 150, 32, '清空', 'ghost', () => {
      this.selected = [];
      this.refresh();
    });
    this.makeButton(516, 490, 150, 32, '应用并返回', 'primary', () => this.close());
    this.makeButton(666, 490, 116, 32, '直接出征', 'ghost', () => {
      this.apply();
      this.scene.resume('LobbyScene');
      this.lobby.startFromChallenge();
      this.scene.stop();
    });

    this.input.keyboard?.on('keydown-ESC', () => this.close());
    this.refresh();
    this.cameras.main.fadeIn(120, 2, 6, 4);
  }

  private buildCard(id: string, name: string, desc: string, x: number, y: number, w: number, h: number): void {
    const g = this.add.graphics();
    this.add
      .text(x + 10, y + 7, `${id} · ${name}`, {
        fontFamily: FONT_STACK,
        fontSize: '11px',
        color: TXT.bone,
      })
      .setDepth(3);
    this.add
      .text(x + 10, y + 25, desc, {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.dim,
        wordWrap: { width: w - 20 },
      })
      .setDepth(3);
    const mark = this.add
      .text(x + w - 10, y + h - 10, '', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.cyan,
      })
      .setOrigin(1, 1)
      .setDepth(3);
    this.cards.push({ id, g, border: mark });
    const zone = this.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => this.toggle(id));
  }

  private toggle(id: string): void {
    const index = this.selected.indexOf(id);
    if (index >= 0) this.selected.splice(index, 1);
    else if (this.selected.length < 5) this.selected.push(id);
    else {
      this.lobby.audio.play('error');
      return;
    }
    this.lobby.audio.play('ui');
    this.refresh();
  }

  private refresh(): void {
    const cardW = 196;
    const cardH = 58;
    const gapX = 12;
    const gapY = 9;
    const cols = 4;
    const startX = (GAME_W - (cols * cardW + (cols - 1) * gapX)) / 2;
    const startY = 94;
    this.cards.forEach((card, i) => {
      const x = startX + (i % cols) * (cardW + gapX);
      const y = startY + Math.floor(i / cols) * (cardH + gapY);
      const on = this.selected.includes(card.id);
      card.g.clear();
      plate(card.g, x, y, cardW, cardH, {
        cut: 7,
        fill: on ? 0x241d3c : UI.panelDeep,
        fillAlpha: on ? 0.97 : 0.92,
        stroke: on ? UI.cyan : UI.lineDark,
        strokeAlpha: on ? 0.9 : 0.6,
        line: on ? 1.6 : 1,
        inner: false,
      });
      if (on) {
        card.g.fillStyle(UI.cyan, 0.9);
        card.g.fillRect(x + 4, y + 10, 2, cardH - 20);
      }
      card.border.setText(on ? `已启用 ${this.selected.indexOf(card.id) + 1}` : '');
    });
    const reward = challengeRewardText(this.selected);
    this.summary.setText(`已选 ${this.selected.length}/5 · 额外奖励：${reward}`);
  }

  private apply(): void {
    this.registry.set('challengeIds', [...this.selected]);
  }

  private close(): void {
    if (this.closing) return;
    this.closing = true;
    this.apply();
    this.lobby.onChallengesChanged();
    this.scene.resume('LobbyScene');
    this.scene.stop();
  }

  private makeButton(
    cx: number,
    cy: number,
    w: number,
    h: number,
    label: string,
    kind: 'primary' | 'ghost',
    action: () => void,
  ): void {
    const x = cx - w / 2;
    const y = cy - h / 2;
    const g = this.add.graphics();
    const draw = (hover: boolean): void => {
      g.clear();
      plate(g, x, y, w, h, {
        cut: 8,
        fill: kind === 'primary' ? (hover ? 0x37295c : 0x211a37) : hover ? 0x141726 : UI.panelDeep,
        fillAlpha: 0.97,
        stroke: kind === 'primary' ? (hover ? UI.cyan : UI.lineBright) : UI.lineDark,
        strokeAlpha: 0.9,
        line: kind === 'primary' ? 1.6 : 1.1,
      });
      if (kind === 'primary') {
        g.fillStyle(UI.cyan, 0.9);
        g.fillRect(cx - 20, y, 40, 2);
      }
    };
    draw(false);
    this.add
      .text(cx, cy, label, {
        fontFamily: FONT_STACK,
        fontSize: kind === 'primary' ? '12px' : '10px',
        color: kind === 'primary' ? TXT.white : TXT.dim,
      })
      .setOrigin(0.5);
    const zone = this.add.zone(cx, cy, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerdown', () => {
      this.lobby.audio.play('ui');
      action();
    });
  }
}