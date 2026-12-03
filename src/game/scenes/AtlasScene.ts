import Phaser from 'phaser';
import { FONT_STACK, GAME_H, GAME_W, RARITY_COLORS } from '../constants';
import { ALL_ENEMIES } from '../data/bestiary';
import { BOSS_DEFS } from '../data/bosses';
import { TALENTS, TALENT_CATEGORIES, TALENT_RARITY_COLORS } from '../data/talents';
import { WEAPONS, STARTER_WEAPON } from '../data/p1';
import { UI, TXT, plate, cornerTicks } from '../uiTheme';
import type { EnemyData, TalentDef, WeaponData } from '../types';
import type { BossDef } from '../data/bosses';
import { MAP_STYLES, type MapStyle } from '../data/mapStyles';

type Tab = 'mob' | 'weapon' | 'talent' | 'boss' | 'map';

interface AtlasEntry {
  id: string;
  name: string;
  subtitle: string;
  meta: string;
  detail: string;
  color: number;
  texture?: string;
  filter: string;
}

const TAB_LABELS: Array<[Tab, string]> = [
  ['mob', '小怪'],
  ['weapon', '武器'],
  ['talent', '天赋'],
  ['map', '地图'],
  ['boss', 'BOSS'],
];

const BIOME_LABELS: Record<string, string> = { moss: '苔语密林', ruin: '寂骨墓园', forge: '赤烬火山' };
const SURFACE_LABELS: Record<string, string> = {
  moss: '苔地',
  stone: '石地',
  wood: '木地',
  ash: '灰地',
  metal: '铁地',
  water: '湿地',
};
const AMBIENCE_LABELS: Record<string, string> = {
  fireflies: '流萤低鸣',
  spores: '孢子潮雾',
  ritual: '傩鼓回响',
  canopy: '树海喧响',
  jadechoir: '玉苔圣咏',
  ashentrance: '灰烬落门',
  cryptdrip: '骨窖滴水',
  stelehum: '碑林低吟',
  ghostmarket: '鬼市叫卖',
  royaldrone: '王陵长鸣',
  embercrackle: '余烬爆裂',
  ashgust: '热风卷灰',
  forgeclang: '锻锤铿锵',
  blackmarket: '黑市铁语',
  corepulse: '熔心搏动',
};

const LAYER_NAMES: Record<number, string> = { 1: '苔语密林', 2: '寂骨墓园', 3: '赤烬火山' };
const BIOME_TO_LAYER: Record<string, number> = { '01': 1, '04': 2, '07': 3 };

const WEAPON_ICONS: Record<string, string> = {
  手枪: 'wicon-pistol',
  步枪: 'wicon-rifle',
  霰弹枪: 'wicon-shotgun',
  火炮: 'wicon-cannon',
  激光: 'wicon-laser',
  弓箭: 'wicon-bow',
  近战: 'wicon-melee',
  法杖: 'wicon-staff',
  投掷: 'wicon-thrown',
  杂项: 'wicon-misc',
};

const CARD_W = 142;
const CARD_H = 78;
const COLS = 6;
const ROWS = 4;
const PAGE_SIZE = COLS * ROWS;
const GRID_X = 30;
const GRID_Y = 112;

export class AtlasScene extends Phaser.Scene {
  private fromScene = 'LobbyScene';
  private tab: Tab = 'mob';
  private filter = '全部';
  private page = 0;
  private entries: AtlasEntry[] = [];
  private grid?: Phaser.GameObjects.Container;
  private filterRow?: Phaser.GameObjects.Container;
  private footer?: Phaser.GameObjects.Container;
  private tabRow?: Phaser.GameObjects.Container;
  private modal?: Phaser.GameObjects.Container;

  constructor() {
    super('AtlasScene');
  }

  init(data: { from?: string }): void {
    this.fromScene = data.from ?? 'LobbyScene';
    this.tab = 'mob';
    this.filter = '全部';
    this.page = 0;
    this.entries = [];
  }

  create(): void {
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, UI.void, 1).setInteractive();
    const glow = this.add
      .image(GAME_W / 2, 54, 'glow-green')
      .setTint(UI.violet)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(4.6, 1)
      .setAlpha(0.14);
    this.tweens.add({ targets: glow, alpha: 0.24, duration: 1800, yoyo: true, repeat: -1 });

    this.add
      .text(30, 20, '远征图鉴', {
        fontFamily: FONT_STACK,
        fontSize: '24px',
        color: TXT.bone,
        stroke: '#05070c',
        strokeThickness: 5,
      })
      .setOrigin(0, 0.5);
    this.add
      .text(30, 42, `${Object.keys(ALL_ENEMIES).length} 小怪 · ${WEAPONS.length} 武器 · ${TALENTS.length} 天赋 · ${MAP_STYLES.length} 地图 · ${Object.keys(BOSS_DEFS).length} BOSS`, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.rift,
      })
      .setOrigin(0, 0.5);

    this.makeButton(838, 18, 74, 24, '关 闭', () => this.close());
    this.add
      .text(930, 30, 'E S C', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setOrigin(1, 0.5);

    this.tabRow = this.add.container(0, 0);
    this.filterRow = this.add.container(0, 0);
    this.buildTabs();
    this.buildFilters();
    this.renderPage();

    this.input.keyboard?.on('keydown-ESC', () => this.handleEsc());
    this.input.keyboard?.on('keydown-LEFT', () => this.turnPage(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.turnPage(1));
    this.cameras.main.fadeIn(120, 4, 5, 7);
  }

  private entriesForTab(): AtlasEntry[] {
    if (this.tab === 'mob') {
      return Object.values(ALL_ENEMIES).map((enemy) => this.mobEntry(enemy));
    }
    if (this.tab === 'weapon') {
      return WEAPONS.map((weapon) => this.weaponEntry(weapon));
    }
    if (this.tab === 'talent') {
      return TALENTS.map((talent) => this.talentEntry(talent));
    }
    if (this.tab === 'map') {
      return MAP_STYLES.map((style) => this.mapEntry(style));
    }
    return Object.values(BOSS_DEFS).map((boss) => this.bossEntry(boss));
  }

  private mobEntry(enemy: EnemyData): AtlasEntry {
    const group = String(enemy.id).split('-')[0]?.replace('M', '') ?? '01';
    const layer = BIOME_TO_LAYER[group] ?? 1;
    const rarityColor = enemy.elite ? UI.violet : UI.paleDim;
    return {
      id: enemy.id,
      name: enemy.name,
      subtitle: `${LAYER_NAMES[layer] ?? '未知'} · ${enemy.role}${enemy.elite ? ' · 精英' : ''}`,
      meta: `HP ${enemy.hp} · 盾 ${enemy.shield} · 接触 ${enemy.contact} · 远程 ${enemy.ranged}`,
      detail: [
        `生命 ${enemy.hp}　护盾 ${enemy.shield}　移速 ${enemy.speed}`,
        `接触伤害 ${enemy.contact}　远程伤害 ${enemy.ranged}　攻击间隔 ${enemy.interval}s`,
        `行为：${enemy.behavior}`,
        `经验 ${enemy.xp}　金币 ${enemy.gold}　元素 ${enemy.element}`,
        ...(enemy.elite ? ['精英随机 1 个主词缀：分裂、护盾、狂暴、亡语爆炸、召唤、瞬移、吸血、元素强化；第 4-5 层可再带 1 个。'] : []),
      ].join('\n'),
      color: rarityColor,
      texture: this.textures.exists(`${enemy.kind}-0`) ? `${enemy.kind}-0` : undefined,
      filter: LAYER_NAMES[layer] ?? '未知',
    };
  }

  private weaponEntry(weapon: WeaponData): AtlasEntry {
    const rarityColor = RARITY_COLORS[weapon.rarity] ?? 0xb9c9b8;
    return {
      id: weapon.id,
      name: weapon.name,
      subtitle: `${weapon.cat} · ${weapon.rarity}`,
      meta: weapon.desc,
      detail: [
        `伤害 ${weapon.damage}　射速 ${weapon.rate}/s　弹丸 ${weapon.pellets}　耗能 ${weapon.cost}`,
        `暴击 ${weapon.crit}%　散布 ${weapon.spread}　射程 ${weapon.range}`,
        weapon.desc,
        weapon.id === STARTER_WEAPON.id ? '骑士团配发的初始武器，不进入掉落池。' : `掉落层 ${weapon.dropLayer ?? 1} 起。`,
      ].join('\n'),
      color: rarityColor,
      texture: WEAPON_ICONS[weapon.cat] ?? 'wicon-misc',
      filter: weapon.cat,
    };
  }

  private talentEntry(talent: TalentDef): AtlasEntry {
    return {
      id: talent.id,
      name: talent.name,
      subtitle: `${talent.cat} · ${talent.rarity} · 上限 ${talent.max}`,
      meta: talent.effect,
      detail: [
        `类别 ${talent.cat}　品质 ${talent.rarity}　叠加上限 ${talent.max}`,
        `效果：${talent.effect}`,
        `数值：${talent.values}`,
        `联动：${talent.synergy}`,
        talent.note,
      ].join('\n'),
      color: TALENT_RARITY_COLORS[talent.rarity] ?? 0xb9c9b8,
      filter: talent.cat,
    };
  }

  private mapEntry(style: MapStyle): AtlasEntry {
    const biome = BIOME_LABELS[style.biome] ?? style.biome;
    return {
      id: style.id.toUpperCase(),
      name: style.name,
      subtitle: `${biome} · 第 ${style.floor}/5 层 · ${SURFACE_LABELS[style.surface] ?? style.surface}`,
      meta: style.tagline,
      detail: [
        `所属区域：${biome}　层数：${style.floor}/5`,
        `地表：${SURFACE_LABELS[style.surface] ?? style.surface}　环境音：${AMBIENCE_LABELS[style.ambience] ?? style.ambience}`,
        `地貌特征：${style.feature}`,
        style.tagline,
        `宝箱与精英会随小层深度提高掉落品质。`,
      ].join('\n'),
      color: style.accent,
      texture: `map-${style.id}-sigil`,
      filter: biome,
    };
  }

  private bossEntry(boss: BossDef): AtlasEntry {
    return {
      id: boss.id,
      name: boss.name,
      subtitle: `${boss.title} · ${boss.phases} 阶段`,
      meta: `HP ${boss.hp} · 接触 ${boss.contact} · 弹幕 ${boss.bullet} · 重击 ${boss.heavy}`,
      detail: [
        `生命 ${boss.hp}　阶段 ${boss.phases}　元素 ${boss.element}`,
        `接触 ${boss.contact}　弹幕 ${boss.bullet}　重击 ${boss.heavy}`,
        `阶段名：${boss.phaseNames.join(' → ')}`,
        `召唤：${boss.summonKinds.join('、') || '无'}`,
      ].join('\n'),
      color: 0xf0a13e,
      texture: this.textures.exists(boss.texture) ? boss.texture : undefined,
      filter: '全部',
    };
  }

  private filtersForTab(): string[] {
    if (this.tab === 'mob') return ['全部', ...Object.values(LAYER_NAMES)];
    if (this.tab === 'weapon') return ['全部', ...Object.keys(WEAPON_ICONS)];
    if (this.tab === 'talent') return ['全部', ...TALENT_CATEGORIES];
    if (this.tab === 'map') return ['全部', ...Object.values(BIOME_LABELS)];
    return ['全部'];
  }

  private buildTabs(): void {
    this.tabRow?.removeAll(true);
    if (!this.tabRow) return;
    TAB_LABELS.forEach(([tab, label], index) => {
      const x = 30 + index * 106;
      const active = this.tab === tab;
      const g = this.add.graphics();
      plate(g, x, 56, 96, 24, {
        cut: 6,
        fill: active ? 0x241d3c : UI.panelDeep,
        fillAlpha: 1,
        stroke: active ? UI.cyan : UI.lineDark,
        strokeAlpha: active ? 0.9 : 0.7,
        line: active ? 1.6 : 1,
        inner: false,
      });
      if (active) {
        g.fillStyle(UI.cyan, 0.9);
        g.fillRect(x + 34, 56, 28, 2);
      }
      const text = this.add
        .text(x + 48, 68, label, {
          fontFamily: FONT_STACK,
          fontSize: '11px',
          color: active ? TXT.bone : TXT.dim,
        })
        .setOrigin(0.5);
      const zone = this.add.zone(x, 56, 96, 24).setOrigin(0, 0).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.switchTab(tab));
      this.tabRow?.add([g, text, zone]);
    });
  }

  private buildFilters(): void {
    this.filterRow?.removeAll(true);
    if (!this.filterRow) return;
    const filters = this.filtersForTab();
    filters.forEach((label, index) => {
      const width = Math.max(48, Math.min(96, label.length * 11 + 20));
      let x = 30;
      for (let i = 0; i < index; i++) x += Math.max(48, Math.min(96, filters[i].length * 11 + 20)) + 4;
      const active = this.filter === label;
      const g = this.add.graphics();
      plate(g, x, 86, width, 18, {
        cut: 4,
        fill: active ? 0x241d3c : UI.panelDeep,
        fillAlpha: active ? 1 : 0.9,
        stroke: active ? UI.lineBright : UI.lineDark,
        strokeAlpha: active ? 0.9 : 0.6,
        inner: false,
      });
      const text = this.add
        .text(x + width / 2, 95, label, {
          fontFamily: FONT_STACK,
          fontSize: '8px',
          color: active ? TXT.bone : TXT.faint,
        })
        .setOrigin(0.5);
      const zone = this.add.zone(x, 86, width, 18).setOrigin(0, 0).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.switchFilter(label));
      this.filterRow?.add([g, text, zone]);
    });
  }

  private switchTab(tab: Tab): void {
    if (this.tab === tab) return;
    this.tab = tab;
    this.filter = '全部';
    this.page = 0;
    this.buildTabs();
    this.buildFilters();
    this.renderPage();
  }

  private switchFilter(filter: string): void {
    if (this.filter === filter) return;
    this.filter = filter;
    this.page = 0;
    this.buildFilters();
    this.renderPage();
  }

  private visibleEntries(): AtlasEntry[] {
    return this.entriesForTab().filter((entry) => this.filter === '全部' || entry.filter === this.filter);
  }

  private renderPage(): void {
    this.grid?.destroy(true);
    this.footer?.destroy(true);
    this.grid = this.add.container(0, 0);
    this.footer = this.add.container(0, 0);
    const all = this.visibleEntries();
    this.entries = all;
    const maxPage = Math.max(0, Math.ceil(all.length / PAGE_SIZE) - 1);
    this.page = Math.max(0, Math.min(this.page, maxPage));
    const pageItems = all.slice(this.page * PAGE_SIZE, this.page * PAGE_SIZE + PAGE_SIZE);

    pageItems.forEach((entry, index) => {
      const col = index % COLS;
      const row = Math.floor(index / COLS);
      const x = GRID_X + col * (CARD_W + 8);
      const y = GRID_Y + row * (CARD_H + 8);
      const g = this.add.graphics();
      const drawCard = (hover: boolean): void => {
        g.clear();
        plate(g, x, y, CARD_W, CARD_H, {
          cut: 6,
          fill: hover ? 0x171a2a : UI.panelDeep,
          fillAlpha: hover ? 0.98 : 0.94,
          stroke: entry.color,
          strokeAlpha: hover ? 0.95 : 0.55,
          line: hover ? 1.5 : 1,
          inner: false,
        });
        g.fillStyle(entry.color, hover ? 1 : 0.85);
        g.fillRect(x + 6, y + 7, 3, 16);
      };
      drawCard(false);
      const name = this.add
        .text(x + 14, y + 6, entry.name, {
          fontFamily: FONT_STACK,
          fontSize: '11px',
          color: TXT.bone,
        })
        .setOrigin(0, 0);
      const subtitle = this.add
        .text(x + 14, y + 22, entry.subtitle, {
          fontFamily: FONT_STACK,
          fontSize: '7px',
          color: TXT.faint,
        })
        .setOrigin(0, 0);
      const meta = this.add
        .text(x + 8, y + 36, entry.meta, {
          fontFamily: FONT_STACK,
          fontSize: '7px',
          color: entry.color === UI.violet ? TXT.rift : TXT.dim,
          wordWrap: { width: CARD_W - 16, useAdvancedWrap: true },
          lineSpacing: 1,
        })
        .setOrigin(0, 0);
      const idText = this.add
        .text(x + CARD_W - 7, y + CARD_H - 7, entry.id, {
          fontFamily: FONT_STACK,
          fontSize: '6px',
          color: TXT.faint,
        })
        .setOrigin(1, 1);
      const zone = this.add.zone(x, y, CARD_W, CARD_H).setOrigin(0, 0).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.openDetail(entry));
      zone.on('pointerover', () => drawCard(true));
      zone.on('pointerout', () => drawCard(false));
      this.grid?.add([g, name, subtitle, meta, idText, zone]);
    });

    if (pageItems.length === 0) {
      this.grid.add(
        this.add
          .text(GAME_W / 2, 250, '该分类暂无条目', {
            fontFamily: FONT_STACK,
            fontSize: '13px',
            color: TXT.faint,
          })
          .setOrigin(0.5),
      );
    }

    this.buildFooter(maxPage);
  }

  private buildFooter(maxPage: number): void {
    if (!this.footer) return;
    const bar = this.add.graphics();
    bar.lineStyle(1, UI.lineDark, 0.75);
    bar.lineBetween(30, 454, 930, 454);
    const label = this.add
      .text(30, 480, `共 ${this.entries.length} 条 · 第 ${this.page + 1}/${maxPage + 1} 页`, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.rift,
      })
      .setOrigin(0, 0.5);
    const hint = this.add
      .text(480, 480, '点击卡片查看完整词条 · ← → 翻页 · ESC 返回', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: TXT.faint,
      })
      .setOrigin(0.5);
    this.footer.add([bar, label, hint]);
    this.footer.add(this.makeFooterButton(838, 468, 40, 24, '‹', () => this.turnPage(-1)));
    this.footer.add(this.makeFooterButton(886, 468, 40, 24, '›', () => this.turnPage(1)));
  }

  private makeFooterButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    action: () => void,
  ): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    plate(g, x, y, w, h, { cut: 5, fill: UI.panelDeep, fillAlpha: 0.96, stroke: UI.lineDark, strokeAlpha: 0.8, inner: false });
    const text = this.add
      .text(x + w / 2, y + h / 2, label, {
        fontFamily: FONT_STACK,
        fontSize: '14px',
        color: TXT.dim,
      })
      .setOrigin(0.5);
    const zone = this.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', action);
    return this.add.container(0, 0, [g, text, zone]);
  }

  private makeButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    action: () => void,
  ): void {
    const g = this.add.graphics();
    plate(g, x, y, w, h, { cut: 5, fill: UI.panelDeep, fillAlpha: 0.96, stroke: UI.lineDark, strokeAlpha: 0.8, inner: false });
    this.add
      .text(x + w / 2, y + h / 2, label, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
      })
      .setOrigin(0.5);
    const zone = this.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', action);
  }

  private turnPage(delta: number): void {
    if (this.modal) return;
    const maxPage = Math.max(0, Math.ceil(this.entries.length / PAGE_SIZE) - 1);
    const next = Math.max(0, Math.min(maxPage, this.page + delta));
    if (next === this.page) return;
    this.page = next;
    this.renderPage();
  }

  private openDetail(entry: AtlasEntry): void {
    this.closeDetail();
    const container = this.add.container(0, 0).setDepth(100);
    const shade = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, UI.void, 0.84).setInteractive();
    shade.on('pointerdown', () => this.closeDetail());
    const x = 160;
    const y = 96;
    const w = 640;
    const h = 348;
    const g = this.add.graphics();
    plate(g, x, y, w, h, { cut: 14, fill: UI.panel, fillAlpha: 0.99, stroke: entry.color, strokeAlpha: 0.8, line: 1.5 });
    cornerTicks(g, x + 3, y + 3, w - 6, h - 6, 13, UI.cyan, 0.65);
    g.fillStyle(entry.color, 0.16);
    g.fillRoundedRect(x + 16, y + 16, w - 32, 58, 6);
    g.fillStyle(entry.color, 0.9);
    g.fillRect(x + 16, y + 16, 42, 2);
    const name = this.add
      .text(x + 30, y + 30, entry.name, {
        fontFamily: FONT_STACK,
        fontSize: '22px',
        color: TXT.bone,
        stroke: '#05070c',
        strokeThickness: 4,
      })
      .setOrigin(0, 0.5);
    const subtitle = this.add
      .text(x + 30, y + 52, entry.subtitle, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
      })
      .setOrigin(0, 0.5);
    const idText = this.add
      .text(x + w - 26, y + 30, entry.id, {
        fontFamily: FONT_STACK,
        fontSize: '10px',
        color: TXT.faint,
      })
      .setOrigin(1, 0.5);
    const detail = this.add
      .text(x + 30, y + 92, entry.detail, {
        fontFamily: FONT_STACK,
        fontSize: '11px',
        color: TXT.bone,
        wordWrap: { width: w - 60, useAdvancedWrap: true },
        lineSpacing: 7,
      })
      .setOrigin(0, 0);
    const close = this.add
      .text(x + w - 26, y + h - 24, '关闭  ESC', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.cyan,
      })
      .setOrigin(1, 0.5);
    const closeZone = this.add.zone(x + w - 126, y + h - 40, 126, 32).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    closeZone.on('pointerdown', () => this.closeDetail());
    container.add([shade, g, name, subtitle, idText, detail, close, closeZone]);
    if (entry.texture) {
      const key = entry.texture;
      const icon = this.add
        .image(x + w - 74, y + 44, key)
        .setScale(key.startsWith('wicon') ? 1.5 : key.startsWith('boss') ? 0.3 : 1.2);
      container.add(icon);
    }
    this.modal = container;
  }

  private closeDetail(): void {
    this.modal?.destroy(true);
    this.modal = undefined;
  }

  private handleEsc(): void {
    if (this.modal) {
      this.closeDetail();
      return;
    }
    this.close();
  }

  private close(): void {
    this.closeDetail();
    this.scene.stop();
    this.scene.resume(this.fromScene);
  }
}