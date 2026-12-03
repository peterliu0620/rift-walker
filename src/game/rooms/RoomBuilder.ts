import Phaser from 'phaser';
import { GAME_H, GAME_W, ROOM } from '../constants';
import type { DoorSpec, RoomDef, Side } from '../types';
import type { RNG } from '../core/rng';
import { mapStyleFor, type MapStyle } from '../data/mapStyles';

export interface DoorRuntime {
  spec: DoorSpec;
  x: number;
  y: number;
  triggerX: number;
  triggerY: number;
  entryX: number;
  entryY: number;
  image: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  label?: Phaser.GameObjects.Text;
  blocker: Phaser.GameObjects.Rectangle;
}

export interface RoomObstacle {
  sprite: Phaser.GameObjects.Image;
  body: Phaser.GameObjects.Rectangle;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  dying: boolean;
}

const GAP_HALF = 88;
const WALL = ROOM.wall;
const INNER_LEFT = ROOM.left;
const INNER_RIGHT = ROOM.right;
const INNER_TOP = ROOM.top;
const INNER_BOTTOM = ROOM.bottom;

export class RoomBuilder {
  readonly walls: Phaser.Physics.Arcade.StaticGroup;
  readonly doorBlockers: Phaser.Physics.Arcade.StaticGroup;
  readonly obstacles: Phaser.Physics.Arcade.StaticGroup;
  readonly doors: DoorRuntime[] = [];
  readonly obstacleList: RoomObstacle[] = [];
  private objects: Phaser.GameObjects.GameObject[] = [];
  private doorOpen = false;
  private vines?: Phaser.GameObjects.Graphics;

  constructor(
    private scene: Phaser.Scene,
    readonly room: RoomDef,
    private rng: RNG,
  ) {
    this.walls = scene.physics.add.staticGroup();
    this.doorBlockers = scene.physics.add.staticGroup();
    this.obstacles = scene.physics.add.staticGroup();
    this.buildFloor();
    this.buildWalls();
    this.buildDoors();
    this.buildProps();
    this.buildObstacles();
    this.buildAtmosphere();
  }

  private add<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.objects.push(obj);
    return obj;
  }

  private get theme(): string {
    return this.room.theme === 'ruin' || this.room.theme === 'forge' ? this.room.theme : 'moss';
  }

  private get mapStyle(): MapStyle {
    return mapStyleFor(this.room.theme, this.room.floorIndex);
  }

  private get accent(): number {
    return this.mapStyle.accent;
  }

  private buildFloor(): void {
    const style = this.mapStyle;
    const floor = this.add(
      this.scene.add.tileSprite(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, `map-${style.id}-floor-0`),
    );
    floor.setDepth(0);
    floor.setTint(style.floorTint);

    for (let i = 0; i < 54; i++) {
      const v = this.rng.int(0, 3);
      if (v === 0) continue;
      const x = this.rng.range(INNER_LEFT + 12, INNER_RIGHT - 12);
      const y = this.rng.range(INNER_TOP + 12, INNER_BOTTOM - 12);
      const tile = this.add(
        this.scene.add.image(x, y, `map-${style.id}-floor-${v}`).setDepth(1).setAlpha(0.85).setTint(style.floorTint),
      );
      tile.setScale(2);
    }

    const sigil = this.add(
      this.scene.add
        .image(GAME_W / 2, GAME_H / 2, `map-${style.id}-sigil`)
        .setDepth(1.4)
        .setScale(this.room.type === 'boss' ? 3.2 : 2.2)
        .setAlpha(this.room.type === 'boss' ? 0.3 : 0.13)
        .setBlendMode(Phaser.BlendModes.ADD),
    );
    this.scene.tweens.add({
      targets: sigil,
      alpha: sigil.alpha * 1.6,
      scale: sigil.scale * 1.04,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // inner wall shadow
    const shadowColor = style.shadow;
    const shadow = this.add(this.scene.add.graphics().setDepth(2));
    shadow.fillStyle(shadowColor, 0.38);
    shadow.fillRect(INNER_LEFT, INNER_TOP, INNER_RIGHT - INNER_LEFT, 10);
    shadow.fillRect(INNER_LEFT, INNER_TOP, 10, INNER_BOTTOM - INNER_TOP);
    shadow.fillRect(INNER_RIGHT - 10, INNER_TOP, 10, INNER_BOTTOM - INNER_TOP);
    shadow.fillRect(INNER_LEFT, INNER_BOTTOM - 12, INNER_RIGHT - INNER_LEFT, 12);

    const border = this.add(this.scene.add.graphics().setDepth(3));
    border.lineStyle(1, this.accent, 0.22);
    border.strokeRect(INNER_LEFT + 1, INNER_TOP + 1, INNER_RIGHT - INNER_LEFT - 2, INNER_BOTTOM - INNER_TOP - 2);
  }

  private buildWalls(): void {
    const topGaps = this.gapsFor('N');
    const bottomGaps = this.gapsFor('S');
    const leftGaps = this.gapsFor('W');
    const rightGaps = this.gapsFor('E');

    this.wallBand('h', 0, GAME_W, 52, topGaps, true);
    this.wallBand('h', 0, GAME_W, INNER_BOTTOM + WALL / 2, bottomGaps, false);
    this.wallBand('v', INNER_TOP, INNER_BOTTOM, 24, leftGaps, false);
    this.wallBand('v', INNER_TOP, INNER_BOTTOM, GAME_W - 24, rightGaps, false);
  }

  private gapsFor(side: Side): Array<[number, number]> {
    return this.room.doors
      .filter((d) => d.side === side)
      .map((d) => {
        const c = this.doorCenter(side, d);
        const center = side === 'N' || side === 'S' ? c.x : c.y;
        return [center, GAP_HALF] as [number, number];
      });
  }

  private wallBand(
    orientation: 'h' | 'v',
    start: number,
    end: number,
    fixed: number,
    gaps: Array<[number, number]>,
    isTop: boolean,
  ): void {
    const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
    const segments: Array<[number, number]> = [];
    let cursor = start;
    for (const [center, half] of sorted) {
      const gapStart = center - half;
      const gapEnd = center + half;
      if (gapStart > cursor) segments.push([cursor, gapStart]);
      cursor = Math.max(cursor, gapEnd);
    }
    if (cursor < end) segments.push([cursor, end]);

    for (const [a, b] of segments) {
      const length = b - a;
      if (length <= 2) continue;
      const cx = orientation === 'h' ? (a + b) / 2 : fixed;
      const cy = orientation === 'h' ? fixed : (a + b) / 2;
      const w = orientation === 'h' ? length : WALL;
      const h = orientation === 'h' ? WALL : length;
      const style = this.mapStyle;
      const visual = this.add(
        this.scene.add.tileSprite(cx, cy, w, h, `map-${style.id}-wall`).setDepth(4),
      );
      visual.setAlpha(0.98);
      visual.setTint(style.wallTint);
      if (orientation === 'h' && isTop) {
        const lip = this.add(
          this.scene.add.tileSprite(cx, INNER_TOP - 4, w, 16, `map-${style.id}-wall-top`).setDepth(5),
        );
        lip.setAlpha(0.95);
        lip.setTint(style.wallTint);
      }
      const body = this.scene.add.rectangle(cx, cy, w, h, 0xff0000, 0);
      this.scene.physics.add.existing(body, true);
      this.walls.add(body);
    }
  }

  private doorCenter(side: Side, spec: DoorSpec): { x: number; y: number } {
    const off = spec.offset ?? 0;
    switch (side) {
      case 'N':
        return { x: 480 + off, y: 52 };
      case 'S':
        return { x: 480 + off, y: INNER_BOTTOM + WALL / 2 };
      case 'W':
        return { x: 24, y: 270 + off };
      case 'E':
        return { x: GAME_W - 24, y: 270 + off };
    }
  }

  private buildDoors(): void {
    for (const spec of this.room.doors) {
      const { x, y } = this.doorCenter(spec.side, spec);
      const vertical = spec.side === 'W' || spec.side === 'E';
      const glow = this.add(
        this.scene.add
          .image(x, y, 'glow-soft')
          .setDepth(3)
          .setTint(this.accent)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(vertical ? 0.8 : 1.2, vertical ? 1.2 : 0.8)
          .setAlpha(0.22),
      );
      this.scene.tweens.add({ targets: glow, alpha: 0.36, duration: 900, yoyo: true, repeat: -1 });

      const doorKey =
        this.theme === 'ruin'
          ? vertical ? 'door-bone-v' : 'door-bone-h'
          : this.theme === 'forge'
            ? vertical ? 'door-iron-v' : 'door-iron-h'
            : vertical ? 'door-thorn-v' : 'door-thorn-h';
      const image = this.add(
        this.scene.add.image(x, y, doorKey).setDepth(6).setAlpha(1).setTint(this.mapStyle.propTint),
      );
      const blocker = this.scene.add.rectangle(x, y, vertical ? 30 : 180, vertical ? 180 : 30, 0xff0000, 0);
      this.scene.physics.add.existing(blocker, true);
      this.doorBlockers.add(blocker);

      let triggerX = x;
      let triggerY = y;
      let entryX = x;
      let entryY = y;
      if (spec.side === 'N') {
        triggerY = INNER_TOP + 18;
        entryY = INNER_TOP + 78;
      } else if (spec.side === 'S') {
        triggerY = INNER_BOTTOM - 18;
        entryY = INNER_BOTTOM - 78;
      } else if (spec.side === 'W') {
        triggerX = INNER_LEFT + 18;
        entryX = INNER_LEFT + 82;
      } else {
        triggerX = INNER_RIGHT - 18;
        entryX = INNER_RIGHT - 82;
      }

      const labelText = spec.label ?? (this.room.type === 'spawn' ? '出口' : undefined);
      let label: Phaser.GameObjects.Text | undefined;
      if (labelText) {
        const lx = spec.side === 'N' ? x : spec.side === 'S' ? x : spec.side === 'W' ? INNER_LEFT + 58 : INNER_RIGHT - 58;
        const ly = spec.side === 'N' ? INNER_TOP + 44 : spec.side === 'S' ? INNER_BOTTOM - 40 : y;
        label = this.scene.add
          .text(lx, ly, labelText, {
            fontFamily: 'Consolas, "Microsoft YaHei", monospace',
            fontSize: '11px',
            color: labelText === 'BOSS' ? '#ff8a8a' : '#d9d2b8',
            stroke: '#0a1410',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(12)
          .setAlpha(0.9);
        this.objects.push(label);
      }

      this.doors.push({ spec, x, y, triggerX, triggerY, entryX, entryY, image, glow, label, blocker });
    }
  }

  private buildProps(): void {
    const layout = this.room.layout;
    const corner = [
      [152, 150],
      [808, 150],
      [152, 410],
      [808, 410],
      [300, 132],
      [660, 132],
      [300, 428],
      [660, 428],
    ];
    const theme = this.theme;
    const openProps = theme === 'ruin'
      ? ['prop-grave', 'prop-urn', 'prop-deadtree', 'prop-bones', 'prop-candle']
      : theme === 'forge'
        ? ['prop-lavarock', 'prop-anvil', 'prop-chain', 'prop-magmavent']
        : ['mushroom', 'bush', 'root', 'fern', 'rock'];
    const propKeys =
      layout === 'treasure'
        ? theme === 'ruin'
          ? ['prop-grave', 'prop-urn', 'prop-candle']
          : theme === 'forge'
            ? ['prop-anvil', 'prop-lavarock', 'prop-chain']
            : ['root', 'bush', 'rock', 'fern']
        : layout === 'altar'
          ? theme === 'ruin'
            ? ['prop-candle', 'prop-urn']
            : theme === 'forge'
              ? ['prop-candle', 'prop-anvil']
              : ['root', 'mushroom', 'fern']
          : layout === 'boss'
            ? theme === 'ruin'
              ? ['prop-grave', 'prop-deadtree', 'brazier']
              : theme === 'forge'
                ? ['prop-lavarock', 'prop-anvil', 'brazier']
                : ['root', 'rock', 'brazier']
            : openProps;

    for (let i = 0; i < corner.length; i++) {
      if (this.rng.chance(0.28)) continue;
      const [x, y] = corner[i];
      const key = this.rng.pick(propKeys);
      const img = this.scene.add.image(x + this.rng.range(-16, 16), y + this.rng.range(-10, 10), key).setDepth(12);
      img.setScale(0.9 + this.rng.range(0, 0.2));
      img.setTint(key === 'brazier' ? this.mapStyle.accent : this.mapStyle.propTint);
      this.objects.push(img);
    }

    if (layout === 'altar' || layout === 'boss') {
      const altarKey = theme === 'ruin' ? 'altar-tomb' : theme === 'forge' ? 'altar-forge' : 'altar';
      const altar = this.scene.add
        .image(480, layout === 'boss' ? 148 : 152, altarKey)
        .setDepth(12)
        .setScale(1.1)
        .setTint(this.mapStyle.propTint);
      this.objects.push(altar);
      const glow = this.scene.add
        .image(480, layout === 'boss' ? 140 : 144, theme === 'moss' ? 'glow-green' : 'glow')
        .setDepth(11)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(this.mapStyle.accent)
        .setScale(0.9)
        .setAlpha(0.25);
      this.objects.push(glow);
      this.scene.tweens.add({ targets: glow, alpha: 0.4, scale: 1.05, duration: 1200, yoyo: true, repeat: -1 });
    }

    if (layout === 'boss') {
      for (const [x, y] of [
        [260, 152],
        [700, 152],
      ]) {
        const br = this.scene.add.image(x, y, theme === 'forge' ? 'brazier' : theme === 'ruin' ? 'prop-candle' : 'brazier').setDepth(13);
        this.objects.push(br);
        const light = this.scene.add
          .image(x, y - 16, 'glow')
          .setDepth(11)
          .setTint(this.mapStyle.accent)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(theme === 'ruin' ? 0.45 : 0.7)
          .setAlpha(0.32);
        this.objects.push(light);
        this.scene.tweens.add({ targets: light, alpha: 0.5, scale: theme === 'ruin' ? 0.55 : 0.85, duration: 620, yoyo: true, repeat: -1 });
      }
    }

    this.vines = this.scene.add.graphics().setDepth(14).setAlpha(0);
    this.objects.push(this.vines);
  }

  private buildObstacles(): void {
    const layout = this.room.layout;
    if (layout === 'boss' || layout === 'altar') return;
    const count =
      layout === 'entry' ? 1 : layout === 'treasure' || layout === 'shop' || layout === 'elite' ? 2 : 3;
    const candidates = [
      [248, 208],
      [712, 208],
      [248, 392],
      [712, 392],
      [480, 190],
      [480, 424],
      [330, 300],
      [630, 300],
    ];
    const chosen: Array<[number, number]> = [];
    for (const [baseX, baseY] of candidates) {
      if (chosen.length >= count) break;
      const x = baseX + this.rng.range(-16, 16);
      const y = baseY + this.rng.range(-12, 12);
      if (this.doors.some((door) => Phaser.Math.Distance.Between(x, y, door.entryX, door.entryY) < 128)) continue;
      if (this.doors.some((door) => Phaser.Math.Distance.Between(x, y, door.x, door.y) < 88)) continue;
      if (chosen.some(([cx, cy]) => Phaser.Math.Distance.Between(x, y, cx, cy) < 150)) continue;
      chosen.push([x, y]);
    }

    const key =
      this.theme === 'ruin' ? 'crate-tomb' : this.theme === 'forge' ? 'crate-forge' : 'crate-moss';
    const floor = this.room.floorIndex ?? 1;
    for (const [x, y] of chosen) {
      const sprite = this.scene.add.image(x, y, key).setDepth(13).setScale(0.9);
      sprite.setTint(this.mapStyle.propTint);
      const body = this.scene.add.rectangle(x, y + 8, 44, 31, 0xff0000, 0);
      this.scene.physics.add.existing(body, true);
      this.obstacles.add(body);
      const maxHp = 26 + floor * 9;
      const runtime: RoomObstacle = { sprite, body, x, y, hp: maxHp, maxHp, dying: false };
      this.obstacleList.push(runtime);
      this.objects.push(sprite);
      this.scene.tweens.add({
        targets: sprite,
        y: y - 2,
        duration: 1200 + this.rng.range(0, 600),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  isBlocked(x: number, y: number, pad = 34): boolean {
    return this.obstacleList.some(
      (obstacle) => !obstacle.dying && Math.abs(x - obstacle.x) < 22 + pad && Math.abs(y - obstacle.y) < 18 + pad,
    );
  }

  damageObstacle(
    bodyObject: Phaser.GameObjects.GameObject,
    damage: number,
  ): { x: number; y: number; destroyed: boolean } | null {
    const obstacle = this.obstacleList.find((item) => item.body === bodyObject && !item.dying);
    if (!obstacle) return null;
    obstacle.hp -= Math.max(1, damage);
    obstacle.sprite.setTintFill(0xfff4d8);
    this.scene.time.delayedCall(60, () => {
      if (obstacle.sprite.scene && !obstacle.dying) {
        obstacle.sprite.setTint(this.mapStyle.propTint);
      }
    });
    if (obstacle.hp > 0) return { x: obstacle.x, y: obstacle.y, destroyed: false };

    obstacle.dying = true;
    const body = obstacle.body.body as Phaser.Physics.Arcade.StaticBody;
    body.enable = false;
    this.scene.tweens.add({
      targets: obstacle.sprite,
      alpha: 0,
      scale: 0.55,
      angle: this.rng.chance(0.5) ? 22 : -22,
      y: obstacle.y + 12,
      duration: 220,
      ease: 'Quad.easeIn',
      onComplete: () => obstacle.sprite.destroy(),
    });
    return { x: obstacle.x, y: obstacle.y, destroyed: true };
  }

  private buildAtmosphere(): void {
    const theme = this.theme;
    const style = this.mapStyle;
    for (const [x, y] of [
      [300, 80],
      [680, 80],
    ]) {
      const shaft = this.scene.add
        .image(x, y + 210, `map-${style.id}-shaft`)
        .setDepth(4)
        .setAlpha(0.42)
        .setBlendMode(Phaser.BlendModes.ADD);
      shaft.setScale(0.9, 0.72);
      this.objects.push(shaft);
    }

    const moteTints = style.motes;
    for (let i = 0; i < 10; i++) {
      const x = this.rng.range(INNER_LEFT + 40, INNER_RIGHT - 40);
      const y = this.rng.range(INNER_TOP + 40, INNER_BOTTOM - 40);
      const mote = this.scene.add
        .image(x, y, 'glow')
        .setDepth(15)
        .setTint(this.rng.chance(0.5) ? moteTints[0] : moteTints[1])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(theme === 'forge' ? 0.1 : 0.09)
        .setAlpha(0.4);
      this.objects.push(mote);
      this.scene.tweens.add({
        targets: mote,
        x: x + this.rng.range(-30, 30),
        y: y - this.rng.range(20, 60),
        alpha: 0.08,
        duration: this.rng.range(2200, 3800),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const decalKeys = style.decals;
    for (let i = 0; i < 12; i++) {
      const x = this.rng.range(INNER_LEFT + 26, INNER_RIGHT - 26);
      const y = this.rng.range(INNER_TOP + 30, INNER_BOTTOM - 22);
      const decal = this.scene.add
        .image(x, y, this.rng.pick(decalKeys))
        .setDepth(1.5)
        .setRotation(this.rng.range(0, Math.PI * 2))
        .setScale(this.rng.range(1.2, 2.6))
        .setAlpha(theme === 'forge' ? 0.55 : 0.4)
        .setFlipX(this.rng.chance(0.5));
      this.objects.push(decal);
    }

    for (let i = 0; i < 9; i++) {
      const x = this.rng.range(INNER_LEFT + 30, INNER_RIGHT - 30);
      if (style.surface === 'moss' || style.surface === 'wood') {
        const leaf = this.scene.add
          .image(x, this.rng.range(INNER_TOP + 10, INNER_TOP + 70), 'leaf')
          .setDepth(16)
          .setAlpha(this.rng.range(0.3, 0.6))
          .setScale(this.rng.range(0.8, 1.4))
          .setRotation(this.rng.range(0, Math.PI * 2));
        this.objects.push(leaf);
        this.scene.tweens.add({
          targets: leaf,
          y: leaf.y + this.rng.range(120, 200),
          x: leaf.x + this.rng.range(-48, 48),
          rotation: leaf.rotation + this.rng.range(-1.5, 1.5),
          duration: this.rng.range(5200, 9000),
          repeat: -1,
          delay: this.rng.range(0, 4000),
          ease: 'Sine.easeInOut',
        });
      } else if (style.surface === 'ash' || style.surface === 'metal') {
        const ember = this.scene.add
          .image(x, this.rng.range(INNER_TOP + 30, INNER_BOTTOM - 10), 'pixel')
          .setDepth(16)
          .setTint(this.rng.chance(0.5) ? style.motes[0] : style.motes[1])
          .setScale(this.rng.range(1.2, 2.2))
          .setAlpha(0.7)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.objects.push(ember);
        this.scene.tweens.add({
          targets: ember,
          y: ember.y - this.rng.range(70, 130),
          x: ember.x + this.rng.range(-22, 22),
          alpha: 0,
          duration: this.rng.range(1800, 3200),
          repeat: -1,
          delay: this.rng.range(0, 2600),
          ease: 'Sine.easeOut',
        });
      } else if (style.surface === 'water') {
        const mist = this.scene.add
          .image(x, this.rng.range(INNER_TOP + 20, INNER_BOTTOM - 20), 'glow')
          .setDepth(16)
          .setTint(this.rng.chance(0.5) ? style.motes[0] : style.motes[1])
          .setScale(this.rng.range(0.08, 0.16))
          .setAlpha(0.5)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.objects.push(mist);
        this.scene.tweens.add({
          targets: mist,
          y: mist.y - this.rng.range(20, 50),
          alpha: 0.12,
          duration: this.rng.range(2600, 4600),
          yoyo: true,
          repeat: -1,
          delay: this.rng.range(0, 2400),
          ease: 'Sine.easeInOut',
        });
      } else {
        const dust = this.scene.add
          .image(x, this.rng.range(INNER_TOP + 20, INNER_BOTTOM - 20), 'ash')
          .setDepth(16)
          .setAlpha(this.rng.range(0.15, 0.35))
          .setScale(this.rng.range(0.6, 1.1));
        this.objects.push(dust);
        this.scene.tweens.add({
          targets: dust,
          y: dust.y + this.rng.range(50, 90),
          x: dust.x + this.rng.range(-26, 26),
          alpha: 0.05,
          duration: this.rng.range(4200, 7000),
          repeat: -1,
          delay: this.rng.range(0, 3200),
          ease: 'Sine.easeInOut',
        });
      }
    }

    const torchTint = style.accent;
    for (const tx of [INNER_LEFT + 120, GAME_W / 2, INNER_RIGHT - 120]) {
      const glow = this.scene.add
        .image(tx, INNER_TOP + 10, theme === 'ruin' ? 'glow-soft' : theme === 'forge' ? 'glow-red' : 'glow-green')
        .setDepth(5)
        .setTint(torchTint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(theme === 'forge' ? 0.9 : 0.7)
        .setAlpha(0.35);
      this.objects.push(glow);
      this.scene.tweens.add({
        targets: glow,
        alpha: this.rng.range(0.18, 0.32),
        scale: glow.scale * this.rng.range(0.9, 1.08),
        duration: this.rng.range(900, 1600),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  setDoorsOpen(open: boolean): void {
    if (this.doorOpen === open) return;
    this.doorOpen = open;
    for (const door of this.doors) {
      door.image.setAlpha(open ? 0.16 : 1);
      door.glow.setAlpha(open ? 0.5 : 0.22);
      const openTint = this.mapStyle.accent;
      door.glow.setTint(open ? openTint : this.accent);
      const body = door.blocker.body as Phaser.Physics.Arcade.StaticBody;
      body.enable = !open;
    }
  }

  get isOpen(): boolean {
    return this.doorOpen;
  }

  setVinePressure(level: number): void {
    if (!this.vines) return;
    this.vines.clear();
    if (level <= 0) {
      this.vines.setAlpha(0);
      return;
    }
    const inset = Math.round(64 * level);
    const theme = this.theme;
    const fill = theme === 'ruin' ? 0x14161c : theme === 'forge' ? 0x170c08 : 0x14301e;
    const edge = theme === 'ruin' ? 0xc9c2a6 : theme === 'forge' ? 0xff7a3a : 0x5f8f45;
    this.vines.setAlpha(1);
    this.vines.fillStyle(fill, 0.85);
    this.vines.fillRect(INNER_LEFT, INNER_TOP, INNER_RIGHT - INNER_LEFT, inset);
    this.vines.fillRect(INNER_LEFT, INNER_BOTTOM - inset, INNER_RIGHT - INNER_LEFT, inset);
    this.vines.fillRect(INNER_LEFT, INNER_TOP, inset, INNER_BOTTOM - INNER_TOP);
    this.vines.fillRect(INNER_RIGHT - inset, INNER_TOP, inset, INNER_BOTTOM - INNER_TOP);
    this.vines.lineStyle(3, edge, theme === 'forge' ? 0.6 : 0.7);
    for (let i = 0; i < 10; i++) {
      const x = INNER_LEFT + (i / 9) * (INNER_RIGHT - INNER_LEFT);
      if (theme === 'forge') {
        this.vines.lineBetween(x, INNER_TOP, x + (i % 2 === 0 ? 10 : -8), INNER_TOP + inset);
        this.vines.lineBetween(x, INNER_BOTTOM, x + (i % 2 === 0 ? -10 : 8), INNER_BOTTOM - inset);
      } else {
        this.vines.lineBetween(x, INNER_TOP, x + 12, INNER_TOP + inset);
        this.vines.lineBetween(x, INNER_BOTTOM, x - 12, INNER_BOTTOM - inset);
      }
    }
    for (let i = 0; i < 7; i++) {
      const y = INNER_TOP + (i / 6) * (INNER_BOTTOM - INNER_TOP);
      this.vines.lineBetween(INNER_LEFT, y, INNER_LEFT + inset, y + 10);
      this.vines.lineBetween(INNER_RIGHT, y, INNER_RIGHT - inset, y - 10);
    }
    if (theme === 'ruin') {
      this.vines.lineStyle(2, 0x8fd0e8, 0.25);
      for (let i = 0; i < 6; i++) {
        const x = INNER_LEFT + 30 + i * 140;
        this.vines.lineBetween(x, INNER_TOP + inset - 14, x, INNER_TOP + inset);
        this.vines.lineBetween(INNER_LEFT + inset - 14, INNER_TOP + 40 + i * 60, INNER_LEFT + inset, INNER_TOP + 40 + i * 60);
      }
    }
  }

  vineInset(level: number): number {
    return Math.round(64 * level);
  }

  entryFor(sourceRoomId: number): { x: number; y: number } {
    const door = this.doors.find((d) => d.spec.to === sourceRoomId);
    if (door) return { x: door.entryX, y: door.entryY };
    return { x: 480, y: 400 };
  }

  destroy(): void {
    for (const obj of this.objects) {
      this.scene.tweens.killTweensOf(obj);
      obj.destroy();
    }
    this.objects = [];
    this.walls.destroy(true);
    this.doorBlockers.destroy(true);
    this.obstacles.destroy(true);
    this.obstacleList.length = 0;
    this.doors.length = 0;
  }
}