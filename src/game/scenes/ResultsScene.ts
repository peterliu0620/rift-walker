import Phaser from 'phaser';
import { FONT_STACK, GAME_H, GAME_W } from '../constants';
import { UI, TXT, plate, cornerTicks } from '../uiTheme';
import type { RunStats } from '../types';
import type { AudioSystem } from '../core/audio';

interface ResultsData {
  victory: boolean;
  stats: RunStats;
  level: number;
  difficulty: 'normal' | 'dzt';
  threat?: number;
  seed: string;
  challengeIds?: string[];
  talents?: number;
}

export class ResultsScene extends Phaser.Scene {
  private result!: ResultsData;
  private audio!: AudioSystem;
  private leaving = false;

  constructor() {
    super('ResultsScene');
  }

  init(data: Partial<ResultsData>): void {
    this.result = {
      victory: Boolean(data.victory),
      stats:
        data.stats ??
        ({ time: 0, kills: 0, goldEarned: 0, damageDealt: 0, damageTaken: 0, rooms: 0, bossKilled: false } as RunStats),
      level: data.level ?? 1,
      difficulty: data.difficulty === 'dzt' ? 'dzt' : 'normal',
      threat: Math.max(0, Math.min(3, Math.round(data.threat ?? 0))),
      seed: data.seed ?? '—',
      challengeIds: data.challengeIds ?? [],
      talents: data.talents ?? 0,
    };
  }

  create(): void {
    this.leaving = false;
    this.audio = this.registry.get('audio') as AudioSystem;
    this.audio.setPaused(false);
    this.audio.setFloor(1);
    this.audio.setTheme(this.result.victory ? 'victory' : 'defeat');
    this.audio.setLayer('base');

    this.cameras.main.setBackgroundColor('#04060a');
    this.cameras.main.fadeIn(380, 4, 5, 7);
    this.buildBackdrop();
    if (this.result.victory) this.buildConfetti();
    this.buildPanel();

    this.input.keyboard?.on('keydown-ENTER', () => this.retry());
    this.input.keyboard?.on('keydown-ESC', () => this.toLobby());
  }

  private buildBackdrop(): void {
    const floor = this.add.tileSprite(480, 270, GAME_W, GAME_H, 'floor-0').setTint(0x1a2232).setAlpha(0.5);
    void floor;
    const shade = this.add.graphics();
    shade.fillStyle(UI.void, 0.6);
    shade.fillRect(0, 0, GAME_W, GAME_H);

    const halo = this.add
      .image(480, 250, this.result.victory ? 'glow-gold' : 'glow-red')
      .setTint(this.result.victory ? UI.violet : UI.red)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(9, 5)
      .setAlpha(this.result.victory ? 0.18 : 0.1);
    this.tweens.add({ targets: halo, alpha: this.result.victory ? 0.28 : 0.16, duration: 1600, yoyo: true, repeat: -1 });

    for (let i = 0; i < 6; i++) {
      const x = Phaser.Math.Between(60, 900);
      const y = Phaser.Math.Between(80, 500);
      this.add
        .image(x, y, 'glow')
        .setTint(i % 2 === 0 ? UI.violet : UI.cyan)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(Phaser.Math.FloatBetween(0.08, 0.2))
        .setAlpha(0.3);
    }

    this.add.image(480, 270, 'vignette').setAlpha(0.7);
  }

  private buildPanel(): void {
    const x = 110;
    const y = 55;
    const w = 740;
    const h = 430;
    const accent = this.result.victory ? UI.cyan : UI.red;
    const g = this.add.graphics();
    plate(g, x, y, w, h, { cut: 14, fill: UI.panel, fillAlpha: 0.97, stroke: this.result.victory ? UI.line : UI.redDeep });
    cornerTicks(g, x + 3, y + 3, w - 6, h - 6, 13, accent, 0.7);
    g.fillStyle(accent, 0.9);
    g.fillRect(x + 24, y, 64, 2);
    g.fillStyle(UI.lineBright, 0.3);
    g.fillRect(x + 96, y, 20, 2);

    this.add
      .text(480, 98, this.result.victory ? '裂 隙 穿 越' : '行 走 终 止', {
        fontFamily: FONT_STACK,
        fontSize: '34px',
        color: this.result.victory ? TXT.cyan : TXT.red,
        stroke: '#05070c',
        strokeThickness: 7,
      })
      .setOrigin(0.5);
    this.add
      .text(
        480,
        132,
        `${this.result.victory ? '裂隙闭合，三境远征的尽头终于安静下来。' : '界壁仍在震颤。调整走位与火力，再次跨入裂隙。'}`,
        {
          fontFamily: FONT_STACK,
          fontSize: '12px',
          color: TXT.bone,
        },
      )
      .setOrigin(0.5);
    this.add
      .text(480, 152, `三境远征 · 1-1 → 3-5 · 到达 ${this.result.stats.floorReached ?? '1-1'} · ${this.result.difficulty === 'dzt' ? '吊炸天' : '普通'}${this.result.threat ? ` · 威胁 T${this.result.threat}` : ''}`, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
      })
      .setOrigin(0.5);

    const rank = this.computeRank();
    const rankColor = rank === 'S' ? UI.gold : rank === 'A' ? UI.cyan : rank === 'B' ? UI.lineBright : UI.red;
    const ring = this.add.graphics();
    ring.fillStyle(UI.panelDeep, 0.96);
    ring.fillCircle(480, 198, 32);
    ring.lineStyle(2, rankColor, 0.85);
    ring.strokeCircle(480, 198, 32);
    ring.lineStyle(1, rankColor, 0.3);
    ring.strokeCircle(480, 198, 36);
    this.add
      .text(480, 198, rank, {
        fontFamily: FONT_STACK,
        fontSize: '30px',
        color: `#${rankColor.toString(16).padStart(6, '0')}`,
        stroke: '#05070c',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.add
      .text(480, 248, '本次远征评价', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.dim,
      })
      .setOrigin(0.5);

    const mins = Math.floor(this.result.stats.time / 60)
      .toString()
      .padStart(2, '0');
    const secs = Math.floor(this.result.stats.time % 60)
      .toString()
      .padStart(2, '0');
    const rows: Array<[string, string]> = [
      ['用时', `${mins}:${secs}`],
      ['击杀', `${this.result.stats.kills}`],
      ['造成伤害', `${Math.round(this.result.stats.damageDealt)}`],
      ['承受伤害', `${Math.round(this.result.stats.damageTaken)}`],
      ['获得金币', `${this.result.stats.goldEarned}`],
      ['清理房间', `${this.result.stats.rooms} / ${this.result.stats.roomsTotal ?? 93}`],
      ['最终等级', `Lv.${this.result.level}`],
      ['种子', this.result.seed],
      ['天赋', `${this.result.talents ?? 0}`],
      ['挑战因子', `${this.result.challengeIds?.length ?? 0}`],
    ];
    rows.forEach(([label, value], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = col === 0 ? 300 : 640;
      const cy = 276 + row * 30;
      this.add
        .text(cx - 72, cy, label, {
          fontFamily: FONT_STACK,
          fontSize: '10px',
          color: TXT.dim,
        })
        .setOrigin(0, 0.5);
      this.add
        .text(cx + 72, cy, value, {
          fontFamily: FONT_STACK,
          fontSize: '13px',
          color: TXT.bone,
          stroke: '#05070c',
          strokeThickness: 3,
        })
        .setOrigin(1, 0.5);
      const line = this.add.graphics();
      line.lineStyle(1, UI.lineDark, 0.55);
      line.lineBetween(cx - 110, cy + 15, cx + 110, cy + 15);
    });

    this.makeButton(390, 438, 210, 40, '再次跨入', 'primary', () => this.retry());
    this.makeButton(606, 438, 170, 40, '返回大厅', 'ghost', () => this.toLobby());

    this.add
      .text(480, 470, 'Enter 再来一局 · Esc 返回大厅 · 新的一局将生成新种子', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setOrigin(0.5);
  }

  private computeRank(): string {
    if (!this.result.victory) return 'D';
    const { damageTaken, time } = this.result.stats;
    if (damageTaken <= 5 && time <= 360) return 'S';
    if (damageTaken <= 10) return 'A';
    if (damageTaken <= 16) return 'B';
    return 'C';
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
        strokeAlpha: kind === 'primary' ? 0.95 : 0.7,
        line: kind === 'primary' ? 1.8 : 1.1,
      });
      if (kind === 'primary') {
        g.fillStyle(UI.cyan, 0.9);
        g.fillRect(cx - 24, y, 48, 2);
      }
    };
    draw(false);
    this.add
      .text(cx, cy, label, {
        fontFamily: FONT_STACK,
        fontSize: '13px',
        color: kind === 'primary' ? TXT.white : TXT.dim,
        stroke: '#05070c',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    const zone = this.add.zone(cx, cy, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerdown', () => {
      this.audio.play('ui');
      action();
    });
  }

  private buildConfetti(): void {
    const colors = [UI.gold, UI.cyan, UI.violet, UI.pale];
    for (let i = 0; i < 46; i++) {
      const x = Phaser.Math.Between(120, 840);
      const y = Phaser.Math.Between(-60, 80);
      const spark = this.add
        .image(x, y, 'spark')
        .setTint(colors[i % colors.length])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(Phaser.Math.FloatBetween(0.7, 1.5));
      this.tweens.add({
        targets: spark,
        y: y + Phaser.Math.Between(420, 620),
        x: x + Phaser.Math.Between(-70, 70),
        angle: Phaser.Math.Between(-220, 220),
        alpha: { from: 1, to: 0 },
        duration: Phaser.Math.Between(2200, 4200),
        delay: Phaser.Math.Between(0, 1200),
        ease: 'Sine.easeIn',
        repeat: -1,
      });
    }
  }

  private retry(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.audio.play('door');
    this.scene.start('GameScene', {
      difficulty: this.result.difficulty,
      threat: this.result.threat ?? 0,
      seed: Math.floor(Math.random() * 0x7fffffff),
      challengeIds: this.result.challengeIds ?? [],
    });
  }

  private toLobby(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.audio.play('door');
    this.scene.start('LobbyScene');
  }
}