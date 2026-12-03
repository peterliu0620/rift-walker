import Phaser from 'phaser';
import { FONT_STACK, GAME_H, GAME_W, RARITY_COLORS, ROOM } from '../constants';
import { UI, TXT } from '../uiTheme';
import type { FloorDef, HudState, RoomDef, RunPlan, RunStats, TalentDef, WeaponData } from '../types';
import { STARTER_WEAPON, WEAPON_BY_ID, WEAPONS } from '../data/p1';
import { ALL_ENEMIES } from '../data/bestiary';
import { enemyScaleFor } from '../data/progression';
import { BOSS_DEFS } from '../data/bosses';
import { buildRun } from '../data/floors';
import { mapStyleFor } from '../data/mapStyles';
import { rollTalentChoices, talentPicksCount } from '../data/talents';
import { aggregateChallenges, CHALLENGE_BY_ID } from '../data/challenges';
import { pickSpecialEvent, type EventChoice, type SpecialEventDef } from '../data/events';
import { BOSS_TAUNTS, altarLine, merchantLine, mobLine } from '../data/dialogues';
import { pickChestWeapon, pickWeaponForLayer } from '../data/weapons.generated';
import { meleeProfile } from '../data/melee';
import { clearRunSave, recordRunResult, saveRun as persistRun, type RunSave } from '../core/save';
import { RNG, seededLabel } from '../core/rng';
import type { AudioSystem, Track } from '../core/audio';
import { consumeInteract, consumeSkill, consumeSwitch, resetTouchInput, touchInput, type InputFrame } from '../core/input';
import { loadSettings, saveSettings, type Settings } from '../core/settings';
import { Player, type PlayerHost } from '../entities/Player';
import { Enemy, type EnemyHost } from '../entities/Enemy';
import { Boss, Totem, type BossHost, type TotemHost } from '../entities/Boss';
import { Bullet, type BulletConfig, type BulletTrailSink } from '../entities/Bullet';
import { Ally, type AllyHost, type AllyKind } from '../entities/Ally';
import { Pickup, type PickupHost, type PickupKind } from '../entities/Pickup';
import { Pillar, Spore, type HazardHost } from '../entities/Hazard';
import {
  BonePile,
  CursedGround,
  DarknessVeil,
  ElementField,
  HealMoss,
  LavaFlood,
  LavaPool,
  LavaVent,
  VineSnare,
  type AmbientHazard,
  type AmbientHost,
} from '../entities/BiomeHazard';
import { RoomBuilder, type DoorRuntime } from '../rooms/RoomBuilder';
import { weaponTraits } from '../data/weaponSpecial';
import {
  modElements,
  modExplosion,
  modHoming,
  modSlotsFor,
  modSpreadMult,
  modSummary,
  rollModChoices,
  weaponMod,
  weaponMods as listWeaponMods,
  type WeaponModDef,
} from '../data/mods';
import { weaponIconKey, weaponSpriteKey } from '../art';
import { spawnMeleeFx, spawnMeleeImpact } from '../art/meleeFx';
import { ensureAvatarTextures, avatarTexturePrefix, resolveLoadoutForRun } from '../custom/customStore';
import type { ResolvedLoadout } from '../custom/types';
import { SkillRuntime, type SkillHitOptions, type SkillHost } from '../custom/skillRuntime';
import { SkillVfxDirector } from '../custom/skillVfxDirector';
import type { SkillVfxEvent } from '../custom/skillVfxCommands';
import { ensureSkillTextures } from '../custom/skillFx';

const RARITY_ORDER = ['白', '绿', '蓝', '紫', '橙', '红'];

interface Keys {
  w: Phaser.Input.Keyboard.Key;
  a: Phaser.Input.Keyboard.Key;
  s: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
  up: Phaser.Input.Keyboard.Key;
  down: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  one: Phaser.Input.Keyboard.Key;
  two: Phaser.Input.Keyboard.Key;
  q: Phaser.Input.Keyboard.Key;
  e: Phaser.Input.Keyboard.Key;
  esc: Phaser.Input.Keyboard.Key;
}

interface Interactable {
  x: number;
  y: number;
  radius: number;
  prompt: () => string;
  enabled: () => boolean;
  action: () => void;
}

interface GroundWeapon {
  weapon: WeaponData;
  x: number;
  y: number;
  pedestal: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  taken: boolean;
}

interface ShopState {
  sold: boolean;
}

interface ShopStock {
  kind: 'weapon' | 'heal' | 'energy' | 'ally' | 'key' | 'mod';
  id?: string;
  price: number;
}

export interface AimTargetInfo {
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  kind: 'enemy' | 'elite' | 'boss' | 'totem';
  x: number;
  y: number;
}

const DMG_COLORS = new Set(['#f2f2e4', '#ffd36b', '#fff1d0', '#d8c6ff']);

export class GameScene extends Phaser.Scene implements PlayerHost, EnemyHost, BossHost, TotemHost, PickupHost, HazardHost, AllyHost, SkillHost {
  audio!: AudioSystem;
  settings!: Settings;
  rng!: RNG;
  player!: Player;
  skillRuntime!: SkillRuntime;
  private skillVfx!: SkillVfxDirector;
  private readonly trailSink: BulletTrailSink = (x, y, texture, tint, scale, rotation) => {
    this.skillVfx?.trail(x, y, texture, tint, scale, rotation);
  };
  private runLoadout!: ResolvedLoadout;
  builder!: RoomBuilder;
  room!: RoomDef;
  floor!: FloorDef;
  runPlan!: RunPlan;
  difficulty: 'normal' | 'dzt' = 'normal';
  threat = 0;
  challengeIds: string[] = [];
  challengeMods = aggregateChallenges([]);

  private bulletGroup!: Phaser.Physics.Arcade.Group;
  private enemyGroup!: Phaser.Physics.Arcade.Group;
  private bossGroup!: Phaser.Physics.Arcade.Group;
  private totemGroup!: Phaser.Physics.Arcade.Group;
  private allyGroup!: Phaser.Physics.Arcade.Group;
  private bullets: Bullet[] = [];
  private enemies: Enemy[] = [];
  private hazards: (Pillar | Spore)[] = [];
  private ambient: AmbientHazard[] = [];
  private pickups: Pickup[] = [];
  private boss: Boss | null = null;
  private totems: Totem[] = [];
  private allies: Ally[] = [];
  private groundWeapons: GroundWeapon[] = [];
  private roomDrops = new Map<number, { weapon: WeaponData; x: number; y: number }[]>();
  private roomVisuals: Phaser.GameObjects.GameObject[] = [];
  private interactables: Interactable[] = [];
  private activeInteractable: Interactable | null = null;
  private roomColliders: Phaser.Physics.Arcade.Collider[] = [];

  private clearedRooms = new Set<number>();
  private visitedRooms = new Set<number>();
  private runVisited = new Set<number>();
  private openedChests = new Set<number>();
  private soldShop = new Set<string>();
  private shopStockByRoom = new Map<number, ShopStock[]>();
  private modOffers = new Map<number, WeaponModDef[]>();
  private vaultModsClaimed = new Set<number>();

  private roomCleared = false;
  private waveIndex = -1;
  private waveSpawning = 0;
  private waveGap = 0;
  private eliteSpawned = false;
  private roomToken = 0;
  private transitioning = false;
  private finishing = false;
  private runOver = false;
  private victory = false;
  private lastWallHitAt = -9999;
  private lastSpeakAt = -9999;
  private stepCd = 0;
  private doorLockMessageAt = 0;

  private message = '';
  private messageAt = -9999;
  private currentPrompt = '';
  private enemySeed = 0;
  private seedLabel = '';
  private vineLevel = 0;
  private vineTick = 0;
  private talentOffers = 0;
  private talentPickCount = 0;
  private talentActive = false;
  private pendingSave: RunSave | null = null;

  private keys!: Keys;
  private keyboardSkillQueued = false;
  private mouseDown = false;
  private prevFiring = false;
  private lastAim = { x: 1, y: 0 };
  private floatCount = 0;
  private hitStop = 0;
  private lastHitStopAt = -9999;

  stats: RunStats = {
    time: 0,
    kills: 0,
    goldEarned: 0,
    damageDealt: 0,
    damageTaken: 0,
    rooms: 0,
    bossKilled: false,
  };
  private healHitCount = 0;
  private energyHitCount = 0;
  private lastGroundFieldAt = -9999;
  private patternShots = new Map<string, number>();
  private guardReadyAt = 0;

  constructor() {
    super('GameScene');
  }

  init(data: {
    difficulty?: 'normal' | 'dzt';
    threat?: number;
    seed?: number;
    save?: RunSave;
    challengeIds?: string[];
  }): void {
    if (data.save) {
      this.difficulty = data.save.difficulty;
      this.threat = Math.max(0, Math.min(3, Math.round(data.save.threat ?? 0)));
      this.enemySeed = data.save.seed;
      this.challengeIds = [...(data.save.challengeIds ?? [])];
      this.pendingSave = data.save;
    } else {
      this.difficulty = data.difficulty === 'dzt' ? 'dzt' : 'normal';
      this.threat = Math.max(0, Math.min(3, Math.round(data.threat ?? 0)));
      this.enemySeed = data.seed ?? Math.floor(Math.random() * 0x7fffffff);
      this.challengeIds = [...(data.challengeIds ?? [])];
      this.pendingSave = null;
    }
    this.challengeMods = aggregateChallenges(this.challengeIds);
  }

  create(): void {
    this.audio = this.registry.get('audio') as AudioSystem;
    this.settings = (this.registry.get('settings') as Settings) ?? loadSettings();
    this.rng = new RNG(this.enemySeed);
    this.seedLabel = seededLabel(this.enemySeed);
    this.runPlan = buildRun(this.rng);
    this.floor = this.runPlan.floors[0];
    this.room = this.runPlan.roomById.get(this.floor.entryRoomId) ?? this.runPlan.rooms[0];
    this.resetRunState();
    if (this.pendingSave) {
      const savedRoom = this.runPlan.roomById.get(this.pendingSave.roomId);
      if (savedRoom) {
        this.room = savedRoom;
        this.floor = this.runPlan.floors.find((f) => f.key === savedRoom.floorKey) ?? this.floor;
      }
    }

    this.physics.world.setBounds(
      ROOM.left,
      ROOM.top,
      ROOM.right - ROOM.left,
      ROOM.bottom - ROOM.top,
    );
    this.cameras.main.setBackgroundColor('#070d0a');
    this.cameras.main.fadeIn(320, 4, 10, 7);

    ensureSkillTextures(this);
    this.runLoadout = resolveLoadoutForRun(this.pendingSave);
    if (this.runLoadout.avatar) ensureAvatarTextures(this, [this.runLoadout.avatar]);
    const avatarPrefix = this.runLoadout.avatar ? avatarTexturePrefix(this.runLoadout.avatar.id) : 'player';
    this.player = new Player(this, 480, 400, this, avatarPrefix);
    this.skillVfx = new SkillVfxDirector(this, this.settings.touch);
    this.skillRuntime = new SkillRuntime(this, this, this.runLoadout, (event) => this.skillVfx.handle(event));
    this.player.equipStarter(STARTER_WEAPON);
    this.player.applyChallenge(this.challengeMods);
    this.player.gold += this.challengeMods.startGold;
    this.player.refreshGoldShield();
    const savedMercs = this.pendingSave?.mercenaries ?? 0;
    if (this.pendingSave) this.restoreRun(this.pendingSave);

    this.bulletGroup = this.physics.add.group();
    this.enemyGroup = this.physics.add.group();
    this.bossGroup = this.physics.add.group();
    this.totemGroup = this.physics.add.group();
    this.allyGroup = this.physics.add.group();

    for (let i = 0; i < 90; i++) {
      const b = new Bullet(this);
      this.bulletGroup.add(b);
      this.bullets.push(b);
    }

    this.physics.add.overlap(this.bulletGroup, this.enemyGroup, (a, b) => {
      this.onBulletEnemy(a as unknown as Bullet, b as unknown as Enemy);
    });
    this.physics.add.overlap(this.bulletGroup, this.bossGroup, (a, b) => {
      this.onBulletBoss(a as unknown as Bullet, b as unknown as Boss);
    });
    this.physics.add.overlap(this.bulletGroup, this.totemGroup, (a, b) => {
      this.onBulletTotem(a as unknown as Bullet, b as unknown as Totem);
    });
    this.physics.add.overlap(this.bulletGroup, this.allyGroup, (a, b) => {
      this.onBulletAlly(a as unknown as Bullet, b as unknown as Ally);
    });
    this.physics.add.overlap(this.enemyGroup, this.allyGroup, (a, b) => {
      const ally = (a instanceof Ally ? a : b) as unknown as Ally;
      const enemy = (a instanceof Ally ? b : a) as unknown as Enemy;
      if (ally instanceof Ally && enemy instanceof Enemy) ally.takeDamage(enemy.info.contact * 0.5);
    });
    this.physics.add.overlap(this.player, this.bulletGroup, (a, b) => {
      const bullet = (a === this.player ? b : a) as unknown as Bullet;
      this.onBulletPlayer(bullet);
    });
    this.physics.add.collider(this.enemyGroup, this.enemyGroup);
    this.physics.add.collider(this.bossGroup, this.bossGroup);

    this.setupInput();
    this.audio.unlock();
    this.audio.setPaused(false);
    this.audio.setTheme('moss');
    this.audio.setFloor(1);
    this.audio.setLayer('base');

    this.scene.launch('UIScene', { game: this });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
    this.startRoom(this.room.id, -1);
    if (savedMercs > 0) this.restoreMercenaries(savedMercs);
    if (this.pendingSave) {
      this.showMessage(`继续远征 · ${this.floor.key} · ${this.room.name}`);
      this.pendingSave = null;
    }
  }

  private restoreRun(save: RunSave): void {
    this.clearedRooms = new Set(save.cleared);
    this.visitedRooms = new Set(save.visited);
    this.runVisited = new Set(save.runVisited ?? save.visited);
    this.openedChests = new Set(save.openedChests);
    this.soldShop = new Set(save.soldShop);
    this.stats = { ...save.stats };
    this.talentPickCount = talentPicksCount(save.talents);
    const weapons = save.weapons
      .map((sw): WeaponData | null => {
        const base = WEAPON_BY_ID[sw.id];
        return base ? { ...base, level: sw.level, mods: [...(sw.mods ?? [])] } : null;
      })
      .filter((w): w is WeaponData => w !== null);
    if (weapons.length > 0) this.player.equipStarter(weapons[0]);
    for (let i = 1; i < weapons.length; i++) this.player.takeWeapon(weapons[i]);
    this.player.activeSlot = Math.min(save.activeSlot, Math.max(0, weapons.length - 1));
    this.player.restoreTalentState(save.talents);
    this.player.restoreBonuses(save.bonusMaxHp ?? 0, save.bonusMaxShield ?? 0, save.bonusMaxEnergy ?? 0);
    this.player.level = save.level;
    this.player.xp = save.xp;
    this.player.xpNext = save.xpNext;
    this.player.gold = save.gold;
    this.player.keys = save.keys ?? 0;
    this.player.refreshGoldShield();
    this.player.hp = Math.max(1, Math.min(this.player.maxHp, save.hp));
    this.player.shield = Math.max(0, Math.min(this.player.maxShield, save.shield));
    this.player.energy = Math.max(0, Math.min(this.player.maxEnergy, save.energy));
    this.player.updateWeaponView();
  }

  private resetRunState(): void {
    this.bullets = [];
    this.enemies = [];
    this.hazards = [];
    this.ambient = [];
    this.pickups = [];
    this.boss = null;
    this.totems = [];
    this.groundWeapons = [];
    this.roomDrops.clear();
    this.roomVisuals = [];
    this.interactables = [];
    this.clearedRooms.clear();
    this.visitedRooms.clear();
    this.runVisited.clear();
    this.openedChests.clear();
    this.soldShop.clear();
    this.shopStockByRoom.clear();
    this.modOffers.clear();
    this.vaultModsClaimed.clear();
    this.roomCleared = false;
    this.waveIndex = -1;
    this.waveSpawning = 0;
    this.waveGap = 0;
    this.eliteSpawned = false;
    this.roomToken = 0;
    this.transitioning = false;
    this.finishing = false;
    this.runOver = false;
    this.victory = false;
    this.vineLevel = 0;
    this.vineTick = 0;
    this.message = '';
    this.messageAt = -9999;
    this.currentPrompt = '';
    this.activeInteractable = null;
    this.doorLockMessageAt = 0;
    this.mouseDown = false;
    this.prevFiring = false;
    this.floatCount = 0;
    this.hitStop = 0;
    this.lastHitStopAt = -9999;
    this.lastAim = { x: 1, y: 0 };
    this.healHitCount = 0;
    this.energyHitCount = 0;
    this.lastGroundFieldAt = -9999;
    this.stats = {
      time: 0,
      kills: 0,
      goldEarned: 0,
      damageDealt: 0,
      damageTaken: 0,
      rooms: 0,
      bossKilled: false,
    };
  }

  private setupInput(): void {
    this.input.mouse?.disableContextMenu();
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = {
        w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        one: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
        two: kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
        q: kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q),
        e: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        esc: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
      };
      kb.on('keydown-F', () => {
        this.keyboardSkillQueued = true;
      });
      kb.on('keydown-SHIFT', () => {
        this.keyboardSkillQueued = true;
      });
    }
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.audio.unlock();
      if (pointer.wasTouch) return;
      if (pointer.rightButtonDown()) {
        this.player?.switchWeapon();
        return;
      }
      this.mouseDown = true;
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch && pointer.leftButtonReleased()) this.mouseDown = false;
    });
    this.input.on('gameout', () => {
      this.mouseDown = false;
    });
    this.input.on(
      'wheel',
      (pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number) => {
        if (pointer.wasTouch || this.transitioning || !this.player || this.player.dead) return;
        if (Math.abs(dy) < 0.5) return;
        this.player.switchWeapon();
      },
    );
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    if (!this.player) return;
    if (this.transitioning || this.runOver || this.player.dead) this.keyboardSkillQueued = false;
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }
    this.stats.time += dt;

    if (!this.transitioning && !this.runOver && Phaser.Input.Keyboard.JustDown(this.keys.esc)) {
      this.pauseGame();
      return;
    }

    if (!this.transitioning) this.skillRuntime?.update(dt);
    const frame = this.buildFrame();
    if (!this.transitioning) {
      if (!this.player.dead && !this.runOver) {
        const skillPressed = consumeSkill() || this.keyboardSkillQueued;
        this.keyboardSkillQueued = false;
        if (skillPressed) this.skillRuntime.cast();
        if (this.skillRuntime.castLock > 0) {
          frame.firing = false;
          frame.firePressed = false;
        }
        if (Phaser.Input.Keyboard.JustDown(this.keys.one)) this.player.selectWeapon(0);
        if (Phaser.Input.Keyboard.JustDown(this.keys.two)) this.player.selectWeapon(1);
        this.player.update(dt, frame);
        if (frame.interact) this.doInteract();
        this.updateFootsteps(dt, frame);
      }
    }
    this.prevFiring = frame.firing;

    this.updateCombat(dt);
    this.skillVfx?.update(dt);
    this.updateRoomLogic(dt);
    this.updateVines(dt);
    this.updateInteractables();
    this.updateDoorTransitions();
    this.checkRunEnd();

    if (this.mouseDown && !this.transitioning) this.audio.unlock();
  }

  private updateFootsteps(dt: number, frame: InputFrame): void {
    this.stepCd = Math.max(0, this.stepCd - dt);
    const moving = Math.hypot(frame.moveX, frame.moveY) > 0.2;
    if (!moving || this.player.dead || this.stepCd > 0) return;
    this.audio.footstep();
    this.stepCd = 0.25 + this.rng.range(0, 0.06);
  }

  private buildFrame(): InputFrame {
    let mx = 0;
    let my = 0;
    if (this.keys) {
      if (this.keys.a.isDown || this.keys.left.isDown) mx -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) mx += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) my -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) my += 1;
    }
    if (this.settings.touch) {
      if (Math.abs(touchInput.moveX) > 0.08 || Math.abs(touchInput.moveY) > 0.08) {
        mx = touchInput.moveX;
        my = touchInput.moveY;
      }
    }
    if (this.settings.touch && Math.hypot(touchInput.aimX, touchInput.aimY) > 0.18) {
      const len = Math.hypot(touchInput.aimX, touchInput.aimY);
      this.lastAim = { x: touchInput.aimX / len, y: touchInput.aimY / len };
    } else {
      const pointer = this.input.activePointer;
      if (pointer && !pointer.wasTouch) {
        const dx = pointer.worldX - this.player.x;
        const dy = pointer.worldY - this.player.y;
        if (Math.hypot(dx, dy) > 6) {
          const len = Math.hypot(dx, dy);
          this.lastAim = { x: dx / len, y: dy / len };
        }
      }
    }
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    const firing = (this.settings.touch && touchInput.firing) || this.mouseDown;
    return {
      moveX: mx,
      moveY: my,
      aimX: this.lastAim.x,
      aimY: this.lastAim.y,
      firing,
      firePressed: firing && !this.prevFiring,
      fireReleased: !firing && this.prevFiring,
      switchWeapon:
        consumeSwitch() ||
        (this.keys ? Phaser.Input.Keyboard.JustDown(this.keys.q) : false),
      interact:
        consumeInteract() ||
        (this.keys ? Phaser.Input.Keyboard.JustDown(this.keys.e) : false),
      autoAim: this.settings.autoAim,
      touchAim: this.settings.touch,
    };
  }

  startRoom(id: number, sourceRoomId: number): void {
    const room = this.runPlan.roomById.get(id);
    if (!room) return;
    this.roomToken++;
    const token = this.roomToken;
    if (this.room && this.room.id !== id) {
      const drops = this.groundWeapons.filter((g) => !g.taken).map((g) => ({ weapon: g.weapon, x: g.x, y: g.y }));
      if (drops.length) this.roomDrops.set(this.room.id, drops);
    }
    this.room = room;
    this.floor = this.runPlan.floors.find((f) => f.key === room.floorKey) ?? this.floor;
    this.visitedRooms.add(id);
    this.runVisited.add(id);
    this.audio.setPaused(false);
    this.cleanupRoom();

    this.builder = new RoomBuilder(this, room, this.rng);
    this.roomColliders = [
      this.physics.add.collider(this.player, this.builder.walls),
      this.physics.add.collider(this.player, this.builder.doorBlockers),
      this.physics.add.collider(this.bulletGroup, this.builder.walls, (a) => this.onBulletWall(a as unknown as Bullet)),
      this.physics.add.collider(this.bulletGroup, this.builder.doorBlockers, (a) => this.onBulletWall(a as unknown as Bullet)),
      this.physics.add.collider(this.enemyGroup, this.builder.walls),
      this.physics.add.collider(this.enemyGroup, this.builder.doorBlockers),
      this.physics.add.collider(this.allyGroup, this.builder.walls),
      this.physics.add.collider(this.allyGroup, this.builder.doorBlockers),
      this.physics.add.collider(this.player, this.builder.obstacles),
      this.physics.add.collider(this.enemyGroup, this.builder.obstacles),
      this.physics.add.collider(this.allyGroup, this.builder.obstacles),
      this.physics.add.collider(this.bulletGroup, this.builder.obstacles, (a, b) =>
        this.onBulletObstacle(a as unknown as Bullet, b as unknown as Phaser.GameObjects.GameObject),
      ),
    ];

    const entry = this.builder.entryFor(sourceRoomId);
    this.player.setPosition(entry.x, entry.y);
    this.player.setAlpha(1);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.player.clearTint();
    for (const [index, ally] of this.allies.entries()) {
      if (ally.kind !== 'mercenary') continue;
      ally.setPosition(entry.x - 36 - index * 22, entry.y + 18);
      (ally.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }
    const drops = this.roomDrops.get(id);
    if (drops) {
      this.roomDrops.delete(id);
      for (const d of drops) this.spawnGroundWeapon(d.weapon, d.x, d.y);
    }

    this.roomCleared =
      this.clearedRooms.has(id) ||
      room.type === 'spawn' ||
      room.type === 'chest' ||
      room.type === 'shop' ||
      room.type === 'special' ||
      room.type === 'workshop' ||
      room.type === 'vault';
    this.waveIndex = -1;
    this.waveSpawning = 0;
    this.waveGap = 0;
    this.eliteSpawned = false;
    this.vineLevel = 0;
    this.builder.setDoorsOpen(
      this.roomCleared ||
        room.type === 'spawn' ||
        room.type === 'chest' ||
        room.type === 'shop' ||
        room.type === 'special' ||
        room.type === 'workshop' ||
        room.type === 'vault',
    );

    const style = mapStyleFor(room.theme, room.floorIndex);
    this.audio.setFloor(room.floorIndex ?? 1);
    this.audio.setAmbience(style.ambience, style.ambientInterval, style.surface);
    this.audio.setTheme(this.musicThemeFor(room, room.type === 'boss'));
    this.audio.setLayer(room.type === 'elite' || room.type === 'boss' ? 'elite' : this.roomCleared ? 'base' : 'combat');
    if (!this.roomCleared) this.spawnAmbientHazards(room);

    if (room.type === 'spawn') {
      this.clearedRooms.add(id);
      this.spawnExitGuides();
      this.showMessage(`${this.floor.key} · ${room.name} · 向东寻找出口`);
    } else if (room.type === 'combat' && !this.roomCleared) {
      this.spawnNextWave();
      this.showMessage(`${this.floor.key} · ${room.name}`);
      this.audio.play('door');
      if (this.challengeIds.includes('C08')) {
        this.time.delayedCall(900, () => {
          if (token !== this.roomToken || this.roomCleared) return;
          const spot = this.pickSpawnPoint();
          this.spawnPortal(spot.x, spot.y, () => this.spawnEnemy(room.elite ?? this.layerEliteKind(), spot.x, spot.y), 420);
          this.showMessage('精英猎场 · 额外精英出现');
          this.audio.play('boss_roar');
        });
      }
    } else if (room.type === 'elite' && !this.roomCleared) {
      const eliteKind = room.elite ?? 'maskElite';
      this.audio.play('boss_roar');
      this.showMessage(`精英出现 · ${ALL_ENEMIES[eliteKind]?.name ?? '未知精英'}`);
      this.waveGap = 0.6;
      this.time.delayedCall(720, () => {
        if (token !== this.roomToken) return;
        const spot = this.pickSpawnPoint();
        this.spawnPortal(spot.x, spot.y, () => {
          if (token !== this.roomToken) return;
          this.spawnEnemy(eliteKind, spot.x, spot.y);
          this.eliteSpawned = true;
          this.cameras.main.flash(180, 80, 60, 120);
        }, 520);
      });
    } else if (room.type === 'chest') {
      this.clearedRooms.add(id);
      this.spawnChest();
      this.showMessage(room.name);
    } else if (room.type === 'shop') {
      this.clearedRooms.add(id);
      this.spawnShop();
      this.showMessage(room.name);
    } else if (room.type === 'special') {
      this.clearedRooms.add(id);
      this.spawnSpecial();
      this.showMessage(`${room.name} · 抉择之地`);
    } else if (room.type === 'trial' && !this.roomCleared) {
      this.spawnNextWave();
      this.audio.play('door');
      this.showMessage(`${room.name} · 三波试炼`);
      this.time.delayedCall(1100, () => {
        if (token !== this.roomToken || this.roomCleared) return;
        const spot = this.pickSpawnPoint();
        this.spawnPortal(spot.x, spot.y, () => {
          if (token !== this.roomToken || this.roomCleared) return;
          this.spawnEnemy(room.elite ?? this.layerEliteKind(), spot.x, spot.y);
          this.eliteSpawned = true;
          this.cameras.main.flash(180, 120, 70, 60);
        }, 420);
      });
    } else if (room.type === 'trial') {
      if (!this.openedChests.has(id)) this.spawnTrialReward();
      this.showMessage(`${room.name} · 试炼馈赠`);
    } else if (room.type === 'workshop') {
      this.clearedRooms.add(id);
      this.spawnWorkshop();
      this.showMessage(room.name);
    } else if (room.type === 'vault') {
      this.clearedRooms.add(id);
      this.spawnVault();
      this.showMessage(room.name);
    } else if (room.type === 'boss' && !this.roomCleared) {
      this.time.delayedCall(1000, () => {
        if (token !== this.roomToken) return;
        this.spawnBoss();
      });
    } else {
      this.showMessage(room.name);
    }
    this.saveRun();
  }

  private cleanupRoom(): void {
    this.skillRuntime?.cancel('room-change');
    this.skillVfx?.clear();
    for (const collider of this.roomColliders) collider.destroy();
    this.roomColliders = [];
    for (const b of this.bullets) if (b.active) b.deactivate();
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
    for (const t of this.totems) t.dispose();
    this.totems = [];
    for (const ally of this.allies) if (ally.kind !== 'mercenary') ally.dispose();
    this.allies = this.allies.filter((ally) => ally.kind === 'mercenary' && ally.alive);
    if (this.boss) {
      this.boss.dispose();
      this.boss = null;
    }
    for (const h of this.hazards) h.dispose();
    this.hazards = [];
    for (const h of this.ambient) h.dispose();
    this.ambient = [];
    for (const p of this.pickups) if (p.active) p.destroy();
    this.pickups = [];
    for (const gw of this.groundWeapons) this.destroyGroundWeapon(gw);
    this.groundWeapons = [];
    for (const obj of this.roomVisuals) {
      this.tweens.killTweensOf(obj);
      if (obj.scene) obj.destroy();
    }
    this.roomVisuals = [];
    this.interactables = [];
    this.activeInteractable = null;
    this.currentPrompt = '';
    if (this.builder) this.builder.destroy();
    this.builder = undefined as unknown as RoomBuilder;
  }

  private onShutdown(): void {
    this.skillRuntime?.cancel('shutdown');
    this.cleanupRoom();
    resetTouchInput();
    this.audio?.setPaused(false);
    if (this.scene.isActive('UIScene')) this.scene.stop('UIScene');
    if (this.scene.isActive('TalentScene')) this.scene.stop('TalentScene');
    if (this.scene.isActive('PauseScene')) this.scene.stop('PauseScene');
  }

  // ---------------- input / interaction ----------------

  private updateInteractables(): void {
    let best: Interactable | null = null;
    let bestDist = Infinity;
    for (const it of this.interactables) {
      if (!it.enabled()) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, it.x, it.y);
      if (d <= it.radius && d < bestDist) {
        best = it;
        bestDist = d;
      }
    }
    this.activeInteractable = best;
    this.currentPrompt = best ? best.prompt() : '';
  }

  private doInteract(): void {
    const it = this.activeInteractable;
    if (!it || !it.enabled()) return;
    it.action();
    this.updateInteractables();
  }

  // ---------------- room flow ----------------

  private layerFodderKinds(): string[] {
    if (this.room?.theme === 'ruin') return ['skeleton', 'boneArcher', 'bigSkeleton', 'graveBat'];
    if (this.room?.theme === 'forge') return ['magmaSlime', 'fireGoblin', 'fireAnt', 'lavaTurtle'];
    return ['goblin', 'archer', 'boar', 'bee'];
  }

  private layerEliteKind(): string {
    if (this.room?.theme === 'ruin') return 'boneKnight';
    if (this.room?.theme === 'forge') return 'coreJuvenile';
    return 'maskElite';
  }

  private spawnExitGuides(): void {
    for (const door of this.builder.doors) {
      const dx = door.entryX - 480;
      const dy = door.entryY - 270;
      const len = Math.hypot(dx, dy) || 1;
      const arrow = this.add
        .image(door.entryX - (dx / len) * 46, door.entryY - (dy / len) * 46 + 10, 'guide-arrow')
        .setDepth(7)
        .setAlpha(0.8)
        .setScale(1.6)
        .setRotation(Math.atan2(dy, dx));
      this.tweens.add({
        targets: arrow,
        alpha: 0.32,
        scale: 1.85,
        duration: 620,
        yoyo: true,
        repeat: -1,
        delay: this.rng.int(0, 260),
      });
      this.roomVisuals.push(arrow);
    }
  }

  private spawnNextWave(): void {
    const waves = this.room.waves;
    if (!waves || waves.length === 0) return;
    if (this.waveIndex + 1 >= waves.length) {
      this.clearRoom();
      return;
    }
    this.waveIndex++;
    const list = [...waves[this.waveIndex]];
    if (this.difficulty === 'dzt' && this.rng.chance(0.7)) {
      list.push(this.rng.pick(this.layerFodderKinds()));
    } else if (
      (this.room.layerIndex ?? 1) >= 2 &&
      this.rng.chance(Math.min(0.85, 0.18 + 0.06 * (this.room.floorIndex ?? 1) + 0.12 * this.threat))
    ) {
      list.push(this.rng.pick(this.layerFodderKinds()));
    }
    this.waveSpawning = list.length;
    this.waveGap = 1.1;
    this.audio.setLayer(this.waveIndex > 0 ? 'elite' : 'combat');
    const token = this.roomToken;
    const taken: Array<{ x: number; y: number }> = [];
    list.forEach((kind, i) => {
      const spot = this.pickSpawnPoint(taken);
      taken.push(spot);
      this.spawnPortal(spot.x, spot.y, () => {
        if (token !== this.roomToken || this.roomCleared) return;
        this.waveSpawning = Math.max(0, this.waveSpawning - 1);
        this.spawnEnemy(kind, spot.x, spot.y);
      }, 240 + i * 170);
    });
    this.showMessage(`第 ${this.waveIndex + 1} / ${waves.length} 波`);
  }

  private spawnPortal(x: number, y: number, materialize: () => void, windup = 280): void {
    const tint = this.room.theme === 'ruin' ? 0x8fd0e8 : this.room.theme === 'forge' ? 0xff8a4a : 0x9fe86a;
    const ring = this.add
      .image(x, y + 18, 'telegraph-ring')
      .setDepth(9)
      .setTint(tint)
      .setScale(0.15)
      .setAlpha(0.85)
      .setBlendMode(Phaser.BlendModes.ADD);
    const glow = this.add
      .image(x, y + 8, 'glow')
      .setDepth(8)
      .setTint(tint)
      .setScale(0.5)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: ring, scale: 0.82, alpha: 0.35, duration: windup + 310, ease: 'Quad.easeIn' });
    this.tweens.add({ targets: glow, alpha: 0.7, scale: 1.15, duration: windup + 250, ease: 'Quad.easeIn' });
    this.time.delayedCall(windup, () => {
      if (!ring.scene) return;
      this.tweens.add({
        targets: [ring, glow],
        alpha: 0,
        scale: 1.45,
        duration: 220,
        ease: 'Quad.easeOut',
        onComplete: () => {
          ring.destroy();
          glow.destroy();
        },
      });
      this.burst(x, y + 12, tint, 6);
      materialize();
    });
  }

  private pickSpawnPoint(taken: Array<{ x: number; y: number }> = []): { x: number; y: number } {
    let best = { x: 480, y: 200 };
    let bestScore = -1;
    for (let i = 0; i < 24; i++) {
      const x = this.rng.range(ROOM.left + 96, ROOM.right - 96);
      const y = this.rng.range(ROOM.top + 84, ROOM.bottom - 84);
      if (this.builder.isBlocked(x, y, 24)) continue;
      if (this.builder.doors.some((door) => Phaser.Math.Distance.Between(x, y, door.entryX, door.entryY) < 110)) continue;
      if (taken.some((p) => Phaser.Math.Distance.Between(x, y, p.x, p.y) < 96)) continue;
      const d = Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y);
      const score = Math.min(d, 300) + this.rng.range(0, 40);
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
      if (d > 195 && bestScore > 230) break;
    }
    return best;
  }

  private updateRoomLogic(dt: number): void {
    if (this.player.dead || this.roomCleared || this.transitioning) return;
    if (this.room.type === 'combat' || this.room.type === 'trial') {
      if (this.waveIndex < 0) return;
      this.waveGap -= dt;
      if (this.waveSpawning > 0 || this.aliveEnemies() > 0 || this.waveGap > 0) return;
      if (this.waveIndex + 1 < (this.room.waves?.length ?? 0)) {
        this.spawnNextWave();
      } else {
        this.clearRoom();
      }
      return;
    }
    if (this.room.type === 'elite') {
      this.waveGap -= dt;
      if (!this.eliteSpawned || this.aliveEnemies() > 0 || this.waveGap > 0) return;
      this.clearRoom();
    }
  }

  private aliveEnemies(): number {
    return this.enemies.filter((e) => !e.dead && e.active).length;
  }

  private clearRoom(): void {
    if (this.roomCleared) return;
    this.roomCleared = true;
    this.clearedRooms.add(this.room.id);
    this.builder.setDoorsOpen(true);
    this.audio.play('door');
    this.audio.setLayer('base');
    this.cameras.main.flash(150, 20, 40, 26);
    this.cameras.main.zoomTo(1.04, 140, 'Sine.easeOut');
    this.time.delayedCall(190, () => {
      if (this.cameras.main) this.cameras.main.zoomTo(1, 240, 'Sine.easeInOut');
    });
    this.showMessage('区域肃清 · 门已开启');

    const cx = 480;
    const cy = 330;
    const goldCount = this.room.type === 'elite' ? 8 : 4;
    for (let i = 0; i < goldCount; i++) {
      this.spawnPickup('gold', this.rng.int(1, 2), cx + this.rng.range(-70, 70), cy + this.rng.range(-30, 30));
    }
    for (let i = 0; i < 2; i++) {
      this.spawnPickup('energy', this.rng.int(10, 18), cx + this.rng.range(-80, 80), cy + this.rng.range(-30, 30));
    }

    if (this.room.type === 'trial') {
      this.spawnPickup('key', 1, cx, cy + 40);
      for (let i = 0; i < 5; i++) {
        this.spawnPickup('gold', 3, cx + this.rng.range(-60, 60), cy + this.rng.range(-24, 24));
      }
      this.spawnTrialReward();
      this.showMessage('试炼通过 · 选择一项改装');
    } else if (this.room.type === 'elite') {
      this.rollLoot(3, 1.2).forEach((w, i) => {
        this.spawnGroundWeapon(w, 380 + i * 100, 300);
      });
      this.spawnPickup('heart', 1, cx, cy + 20);
      this.showMessage('傩面破碎 · 选择一件战利品');
    } else if (this.room.type === 'combat' && this.rng.chance(Math.min(0.95, 0.55 * this.challengeMods.dropRate * (1 + this.player.mods.lootBoost * 0.25)))) {
      const pool = WEAPONS.filter((w) => w.id !== STARTER_WEAPON.id);
      this.spawnGroundWeapon(this.rng.pick(pool), 480, 310);
    }
    this.saveRun();
  }

  private atDoorway(door: DoorRuntime): boolean {
    const p = this.player;
    switch (door.spec.side) {
      case 'W':
        return p.x <= door.triggerX + 8 && Math.abs(p.y - door.triggerY) <= 78;
      case 'E':
        return p.x >= door.triggerX - 8 && Math.abs(p.y - door.triggerY) <= 78;
      case 'N':
        return p.y <= door.triggerY + 8 && Math.abs(p.x - door.triggerX) <= 78;
      case 'S':
        return p.y >= door.triggerY - 8 && Math.abs(p.x - door.triggerX) <= 78;
    }
  }

  private updateDoorTransitions(): void {
    if (this.transitioning || this.player.dead || this.runOver || this.victory) return;
    if (!this.builder.isOpen) {
      if (this.room.type === 'combat' || this.room.type === 'elite' || this.room.type === 'trial' || this.room.type === 'boss') {
        for (const door of this.builder.doors) {
          if (this.atDoorway(door)) {
            if (this.time.now - this.doorLockMessageAt > 1200) {
              this.doorLockMessageAt = this.time.now;
              this.showMessage('苔藤封锁了房门 · 肃清敌人后开启');
              this.audio.play('error');
            }
            return;
          }
        }
      }
      return;
    }
    for (const door of this.builder.doors) {
      if (this.atDoorway(door)) {
        this.transitionTo(door);
        return;
      }
    }
  }

  private transitionTo(door: DoorRuntime): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.skillRuntime?.cancel('room-change');
    this.skillVfx?.clear();
    this.mouseDown = false;
    resetTouchInput();
    this.audio.play('door');
    this.currentPrompt = '';
    this.cameras.main.fadeOut(180, 4, 9, 6);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.startRoom(door.spec.to, this.room.id);
      this.cameras.main.fadeIn(220, 4, 9, 6);
      this.time.delayedCall(240, () => {
        this.transitioning = false;
      });
    });
  }

  // ---------------- combat update ----------------

  private updateCombat(dt: number): void {
    for (const b of this.bullets) {
      if (!b.active) continue;
      const target = b.homing ? this.nearestEnemy(b.x, b.y, 460) : null;
      b.update(dt, target, { x: this.player.x, y: this.player.y });
      if (!b.active || b.team !== 'player') continue;
      for (const h of this.ambient) {
        if (!h.hit) continue;
        if (Phaser.Math.Distance.Between(b.x, b.y, h.x, h.y) > 26) continue;
        h.hit(b.damage);
        b.deactivate();
        break;
      }
    }
    for (const e of this.enemies) {
      if (!e.active) continue;
      e.update(dt);
      e.x = Phaser.Math.Clamp(e.x, ROOM.left + 24, ROOM.right - 24);
      e.y = Phaser.Math.Clamp(e.y, ROOM.top + 30, ROOM.bottom - 18);
    }
    this.enemies = this.enemies.filter((e) => e.active && !e.dead);
    if (!this.player.dead && this.player.activeWeapon?.pattern === '格挡' && this.time.now >= this.guardReadyAt) {
      for (const b of this.bullets) {
        if (!b.active || b.team !== 'enemy') continue;
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, b.x, b.y) > 64) continue;
        this.burst(b.x, b.y, 0x9fe8ff, 6);
        b.deactivate();
        this.guardReadyAt = this.time.now + 620;
        this.floatText(this.player.x, this.player.y - 34, '格挡', '#9fe8ff');
        this.addShake(0.002, 45);
        break;
      }
    }
    for (const t of this.totems) if (t.active) t.update(dt);
    this.totems = this.totems.filter((t) => t.active && !t.dead);
    for (const ally of this.allies) if (ally.alive) ally.update(dt, this.player);
    this.allies = this.allies.filter((ally) => ally.alive);
    if (this.boss?.active) {
      this.boss.update(dt);
      this.boss.x = Phaser.Math.Clamp(this.boss.x, ROOM.left + 90, ROOM.right - 90);
      this.boss.y = Phaser.Math.Clamp(this.boss.y, ROOM.top + 54, ROOM.bottom - 80);
    }
    for (const h of this.hazards) h.update(dt);
    this.hazards = this.hazards.filter((h) => !h.done);
    if (!this.roomCleared) {
      for (const h of this.ambient) h.update(dt);
      this.ambient = this.ambient.filter((h) => !h.done);
    }
    for (const p of this.pickups) if (p.active) p.update(dt);
    this.pickups = this.pickups.filter((p) => p.active);
  }

  private updateVines(dt: number): void {
    if (this.vineLevel <= 0 || this.player.dead) return;
    const inset = this.builder.vineInset(this.vineLevel) + 18;
    const p = this.player;
    const inVine =
      p.x < ROOM.left + inset ||
      p.x > ROOM.right - inset ||
      p.y < ROOM.top + inset ||
      p.y > ROOM.bottom - inset;
    if (!inVine) {
      this.vineTick = 0;
      return;
    }
    p.applySlow(0.5, 0.2);
    this.vineTick -= dt;
    if (this.vineTick <= 0) {
      this.vineTick = 0.75;
      const inwardX = Phaser.Math.Clamp(p.x, ROOM.left + 160, ROOM.right - 160);
      const inwardY = Phaser.Math.Clamp(p.y, ROOM.top + 160, ROOM.bottom - 160);
      p.takeDamage(1.2, inwardX, inwardY, { hazard: true });
      this.burst(p.x, p.y, 0x5f8f45, 6);
    }
  }

  private checkRunEnd(): void {
    if (this.runOver) return;
    if (this.player.dead) {
      this.runOver = true;
      this.audio.stopMusic();
      this.showMessage('远征失败');
      this.cameras.main.flash(200, 90, 10, 10);
      this.time.delayedCall(1400, () => this.finishRun(false));
    }
  }

  // ---------------- enemies / boss ----------------

  spawnEnemy(kind: string, x: number, y: number): Enemy | null {
    const base = ALL_ENEMIES[kind];
    if (!base) return null;
    const data = { ...base };
    const floor = this.room?.floorIndex ?? 1;
    const layer = this.room?.layerIndex ?? 1;
    const scale = enemyScaleFor(base.id, layer, floor);
    data.hp = Math.round(data.hp * scale.hp);
    data.shield = Math.round(data.shield * scale.hp);
    data.contact *= scale.damage;
    data.ranged *= scale.damage;
    data.projSpeed *= scale.projSpeed;
    data.interval *= scale.interval;
    data.hp = Math.round(data.hp * this.challengeMods.enemyHp);
    data.shield = Math.round(data.shield * this.challengeMods.enemyHp);
    data.contact *= this.challengeMods.enemyDamage;
    data.ranged *= this.challengeMods.enemyDamage;
    data.speed *= this.challengeMods.enemySpeed;
    data.projSpeed *= this.challengeMods.projSpeed;
    if (this.difficulty === 'dzt') {
      data.hp = Math.round(data.hp * 1.5);
      data.shield = Math.round(data.shield * 1.5);
      data.contact = data.contact * 1.25;
      data.ranged = data.ranged * 1.25;
    }
    if (this.threat > 0) {
      const t = this.threat;
      data.hp = Math.round(data.hp * (1 + 0.16 * t));
      data.shield = Math.round(data.shield * (1 + 0.16 * t));
      data.contact *= 1 + 0.09 * t;
      data.ranged *= 1 + 0.09 * t;
      data.speed *= 1 + 0.025 * t;
      data.interval *= Math.max(0.62, 1 - 0.04 * t);
      data.xp = Math.round(data.xp * (1 + 0.18 * t));
      data.gold = Math.round(data.gold * (1 + 0.15 * t));
    }
    const enemy = new Enemy(this, x, y, data, this, floor);
    this.enemyGroup.add(enemy);
    this.enemies.push(enemy);
    const theme = this.room?.theme ?? 'moss';
    if (this.rng.chance(base.elite ? 1 : 0.14)) {
      this.time.delayedCall(420, () => {
        if (enemy.active && !enemy.dead) this.speak(enemy.x, enemy.y, mobLine(kind, theme));
      });
    }
    this.burst(x, y + 12, this.room?.theme === 'ruin' ? 0xd8cfb2 : this.room?.theme === 'forge' ? 0xff7b3d : 0x8fe15b, 8);
    return enemy;
  }

  spawnMinion(kind: string, x: number, y: number): void {
    this.spawnEnemy(kind, x, y);
  }

  countMinions(): number {
    return this.aliveEnemies();
  }

  onEnemyKilled(enemy: Enemy): void {
    this.enemies = this.enemies.filter((e) => e !== enemy);
    this.stats.kills++;
    this.triggerHitStop(0.065);
    if (!this.roomCleared && this.aliveEnemies() === 0) this.waveGap = Math.max(this.waveGap, 0.5);
    const info = enemy.info;
    this.player.onEnemyKilled(info.elite === true);
    if (weaponTraits(this.player.activeWeapon).killEnergy) {
      this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 1);
    }
    this.player.addXp(info.xp);
    const coins = Math.min(5, Math.max(1, Math.round(info.gold / 2) + this.rng.int(0, 1)));
    for (let i = 0; i < coins; i++) {
      this.spawnPickup('gold', 1, enemy.x + this.rng.range(-18, 18), enemy.y + this.rng.range(-10, 18));
    }
    if (info.elite || this.rng.chance(0.42)) {
      this.spawnPickup('energy', info.elite ? 24 : 7, enemy.x, enemy.y);
    }
    if (info.elite) {
      this.spawnPickup('heart', 1, enemy.x, enemy.y + 14);
      this.spawnPickup('gold', 4, enemy.x, enemy.y);
      if (this.rng.chance(0.6)) this.spawnPickup('key', 1, enemy.x + 16, enemy.y + 10);
      this.cameras.main.flash(180, 90, 60, 130);
    } else if (this.rng.chance(Math.min(0.4, 0.07 * this.challengeMods.dropRate))) {
      this.spawnPickup('heart', 1, enemy.x, enemy.y);
    }
  }

  private spawnBoss(): void {
    if (this.room.type !== 'boss' || this.boss) return;
    this.audio.setTheme(this.musicThemeFor(this.room, true));
    this.audio.setLayer('elite');
    const def = BOSS_DEFS[this.room.bossId ?? 'goblinPriest'] ?? BOSS_DEFS.goblinPriest;
    const slot = Phaser.Math.Clamp(this.room.layerIndex ?? 1, 1, 3);
    const targetHp = [680, 1100, 1700][slot - 1];
    const targetDmg = [3.3, 3.9, 4.4][slot - 1];
    const targetSpeed = [168, 176, 186][slot - 1];
    const homeHp = this.room.theme === 'ruin' ? 1100 : this.room.theme === 'forge' ? 1700 : 680;
    const homeDmg = this.room.theme === 'ruin' ? 3.9 : this.room.theme === 'forge' ? 4.4 : 3.3;
    const homeSpeed = this.room.theme === 'ruin' ? 176 : this.room.theme === 'forge' ? 184 : 168;
    const layerHp = targetHp / homeHp;
    const layerDmg = targetDmg / homeDmg;
    const layerSpeed = targetSpeed / homeSpeed;
    this.boss = new Boss(
      this,
      480,
      200,
      this,
      def,
      layerHp * (this.difficulty === 'dzt' ? 1.5 : 1) * (1 + 0.14 * this.threat) * this.challengeMods.enemyHp,
      layerDmg * (this.difficulty === 'dzt' ? 1.25 : 1) * (1 + 0.08 * this.threat) * this.challengeMods.enemyDamage,
      layerSpeed * (1 + 0.02 * this.threat),
    );
    this.bossGroup.add(this.boss);
    this.cameras.main.flash(260, 100, 40, 30);
    this.cameras.main.shake(420, 0.008);
    const taunt = BOSS_TAUNTS[this.room.bossId ?? ''] ?? '……';
    this.time.delayedCall(1400, () => {
      if (this.boss && !this.boss.dead) this.speak(this.boss.x, this.boss.y - 30, taunt, '#ffcf9a');
    });
  }

  spawnTotems(phase: number): void {
    for (const t of this.totems) t.dispose();
    this.totems = [];
    const spots: Array<[number, number]> =
      phase >= 2
        ? [
            [220, 230],
            [740, 230],
            [480, 320],
          ]
        : [
            [220, 230],
            [740, 230],
          ];
    const def = this.boss?.def ?? BOSS_DEFS.goblinPriest;
    for (const [x, y] of spots) {
      const totem = new Totem(
        this,
        x,
        y,
        this,
        def.totemHp * (this.difficulty === 'dzt' ? 1.5 : 1) * (1 + 0.12 * this.threat),
        def.bullet * (this.difficulty === 'dzt' ? 1.25 : 1) * (1 + 0.06 * this.threat),
      );
      this.totemGroup.add(totem);
      this.totems.push(totem);
    }
    if (this.totems.length > 0) this.showMessage('击碎图腾 · 破除祭司庇护');
  }

  totemsAlive(): number {
    return this.totems.filter((t) => !t.dead && t.active).length;
  }

  onTotemDestroyed(totem: Totem): void {
    this.totems = this.totems.filter((t) => t !== totem);
    this.audio.play('shield_break');
    if (this.totemsAlive() === 0 && this.boss && !this.boss.dead) {
      this.showMessage('图腾尽碎 · 输出窗口开启');
      this.cameras.main.flash(160, 80, 120, 70);
    }
  }

  onBossPhase(phase: number): void {
    this.audio.setLayer(phase >= 3 ? 'elite' : 'combat');
    this.audio.play('phase');
    this.cameras.main.shake(380, 0.012);
    this.spawnPickup('heart', 1, 480, 350);
    this.spawnPickup('energy', 30, 420, 360);
    this.spawnPickup('energy', 30, 540, 360);
    this.events.emit('boss-phase', phase);
  }

  onBossKilled(): void {
    if (this.victory) return;
    this.victory = true;
    this.stats.bossKilled = true;
    this.player.onEnemyKilled(true);
    const layer = this.room.layerIndex ?? 1;
    const def = this.boss?.def ?? BOSS_DEFS.goblinPriest;
    this.clearedRooms.add(this.room.id);
    this.roomCleared = true;
    this.builder.setDoorsOpen(true);
    this.audio.setLayer('base');
    this.audio.play('level_up');
    this.cameras.main.flash(400, 160, 130, 60);
    this.cameras.main.shake(900, 0.02);
    for (let i = 0; i < 14; i++) {
      this.spawnPickup('gold', 3, 480 + this.rng.range(-180, 180), 300 + this.rng.range(-90, 90));
    }
    for (let i = 0; i < 4; i++) {
      this.spawnPickup('energy', 25, 480 + this.rng.range(-140, 140), 300 + this.rng.range(-70, 70));
    }
    this.spawnPickup('key', 1, 480, 352);
    const bossMod = rollModChoices(this.rng, 1, this.player.getWeaponMods())[0];
    if (bossMod) {
      const hasRoom = this.player.getWeaponMods().length < this.player.getWeaponModSlots();
      if (hasRoom) this.player.installWeaponMod(bossMod.id);
      else this.player.replaceWeaponMod(bossMod.id, 0);
      this.floatText(this.player.x, this.player.y - 46, `首领改装 · ${bossMod.name}`, '#f5efd9', true);
    }
    if (layer < 3) {
      this.showMessage(`${def.name} 倒下 · 通往第 ${layer + 1} 层`);
      this.time.delayedCall(2800, () => this.advanceLayer(layer + 1));
    } else {
      this.showMessage('熔心熄灭 · 远征完成');
      this.time.delayedCall(2800, () => this.finishRun(true));
    }
  }

  private advanceLayer(layer: number): void {
    if (this.finishing) return;
    const next = this.runPlan.floors.find((f) => f.layer === layer);
    if (!next) {
      this.finishRun(true);
      return;
    }
    this.transitioning = true;
    this.mouseDown = false;
    resetTouchInput();
    this.cameras.main.fadeOut(480, 4, 9, 6);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (this.player.mods.goldInterest > 0) {
        const interest = Math.floor(this.player.gold * this.player.mods.goldInterest);
        if (interest > 0) {
          this.player.gold += interest;
          this.player.refreshGoldShield();
          this.showMessage(`利息 · 金币 +${interest}`);
        }
      }
      this.victory = false;
      this.runOver = false;
      this.clearedRooms.clear();
      this.visitedRooms.clear();
      this.startRoom(next.entryRoomId, -1);
      this.cameras.main.fadeIn(360, 4, 9, 6);
      this.showMessage(`${next.biome} · 第 ${layer} 层`);
      this.time.delayedCall(300, () => {
        this.transitioning = false;
      });
    });
  }

  private musicThemeFor(room: RoomDef, boss: boolean): Track {
    const theme = room.theme ?? 'moss';
    if (boss) return theme === 'ruin' ? 'tombBoss' : theme === 'forge' ? 'forgeBoss' : 'boss';
    if (room.type === 'shop' || room.type === 'special' || room.type === 'workshop' || room.type === 'vault') return 'shop';
    return theme === 'ruin' ? 'tomb' : theme === 'forge' ? 'forge' : 'moss';
  }

  saveRun(): void {
    if (this.finishing || !this.player || this.player.dead) return;
    const save: RunSave = {
      version: 3,
      seed: this.enemySeed,
      seedLabel: this.seedLabel,
      difficulty: this.difficulty,
      threat: this.threat,
      roomId: this.room.id,
      hp: this.player.hp,
      shield: this.player.shield,
      energy: this.player.energy,
      gold: this.player.gold,
      keys: this.player.keys,
      level: this.player.level,
      xp: this.player.xp,
      xpNext: this.player.xpNext,
      weapons: this.player.weapons.map((w) => ({ id: w.id, level: w.level ?? 1, mods: [...(w.mods ?? [])] })),
      activeSlot: this.player.activeSlot,
      talents: { ...this.player.talentState.picks },
      cleared: [...this.clearedRooms],
      visited: [...this.visitedRooms],
      runVisited: [...this.runVisited],
      openedChests: [...this.openedChests],
      soldShop: [...this.soldShop],
      mercenaries: this.allies.filter((ally) => ally.kind === 'mercenary' && ally.alive).length,
      bonusMaxHp: this.player.bonusStats.maxHp,
      bonusMaxShield: this.player.bonusStats.maxShield,
      bonusMaxEnergy: this.player.bonusStats.maxEnergy,
      stats: { ...this.stats },
      challengeIds: [...this.challengeIds],
      avatarId: this.runLoadout?.avatar?.id,
      skillId: this.skillRuntime?.skillId,
      savedAt: Date.now(),
    };
    persistRun(save);
  }

  private finishRun(victory: boolean): void {
    if (this.finishing) return;
    this.finishing = true;
    this.transitioning = true;
    this.stats.rooms = this.runVisited.size;
    this.stats.roomsTotal = this.runPlan.totalRooms;
    this.stats.floorReached = this.floor?.key;
    this.stats.goldEarned = Math.max(0, this.player.gold - 20);
    clearRunSave();
    recordRunResult({
      victory,
      stats: this.stats,
      seed: this.seedLabel,
      challengeCount: this.challengeIds.length,
    });
    this.audio.stopMusic();
    this.mouseDown = false;
    resetTouchInput();
    this.cameras.main.fadeOut(520, 3, 7, 5);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (this.scene.isActive('UIScene')) this.scene.stop('UIScene');
      this.scene.start('ResultsScene', {
        victory,
        stats: this.stats,
        level: this.player.level,
        difficulty: this.difficulty,
        threat: this.threat,
        seed: this.seedLabel,
        challengeIds: [...this.challengeIds],
        talents: this.getTalentPickCount(),
      });
    });
  }

  // ---------------- bullets ----------------

  spawnBullet(config: BulletConfig): void {
    let bullet = this.bullets.find((b) => !b.active);
    if (!bullet) {
      bullet = new Bullet(this);
      this.bulletGroup.add(bullet);
      this.bullets.push(bullet);
    }
    bullet.fire({ ...config, trailSink: config.trailSink ?? this.trailSink });
  }

  deployWeapon(weapon: WeaponData, angle: number): boolean {
    const kind: AllyKind | null = weapon.name.includes('图腾')
      ? 'totem'
      : /炮台|无人机/.test(weapon.name)
        ? 'turret'
        : null;
    if (!kind) return false;
    if (this.summonCount() >= this.player.summonCap()) {
      this.floatText(this.player.x, this.player.y - 40, '召唤上限', '#f0a13e');
      this.audio.play('error');
      return true;
    }
    const distance = 44;
    const x = Phaser.Math.Clamp(this.player.x + Math.cos(angle) * distance, ROOM.left + 40, ROOM.right - 40);
    const y = Phaser.Math.Clamp(this.player.y + Math.sin(angle) * distance, ROOM.top + 50, ROOM.bottom - 40);
    this.summonAlly(kind, x, y, weapon.damage);
    this.burst(x, y, kind === 'totem' ? 0x8fe15b : 0xffc96b, 10);
    return true;
  }

  private summonAlly(kind: AllyKind, x: number, y: number, weaponDamage = 0): void {
    const p = this.player;
    const baseDamage = kind === 'mercenary' ? 3.4 : Math.max(2, weaponDamage * 0.75 + 1.2);
    const stats = {
      hp: Math.round((kind === 'mercenary' ? 30 : 20) * p.summonHpMult(kind)),
      damage: baseDamage * p.summonDamageMult(kind) * (p.damageMultiplier(p.activeWeapon ?? STARTER_WEAPON) * 0.55 + 0.45),
      range: (kind === 'totem' ? 220 : 300) * p.summonRangeMult(kind),
      interval: kind === 'mercenary' ? 0.82 : kind === 'turret' ? 0.9 : 1.05,
      duration: kind === 'mercenary' ? 999 : 9 * p.summonDurationMult(kind),
      explode: kind !== 'mercenary' && p.summonsExplode(),
    };
    const ally = new Ally(this, x, y, kind, this, stats);
    this.allyGroup.add(ally);
    this.allies.push(ally);
  }

  private restoreMercenaries(count: number): void {
    const max = this.player.summonCap();
    for (let i = 0; i < Math.min(count, max); i++) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2;
      this.summonAlly('mercenary', this.player.x + Math.cos(angle) * 42, this.player.y + Math.sin(angle) * 42);
    }
  }

  fireWeapon(weapon: WeaponData, angle: number, charged: number): void {
    const muzzleX = this.player.x + Math.cos(angle) * 18;
    const muzzleY = this.player.y - 2 + Math.sin(angle) * 18;
    const chargedBonus = charged > 0 ? 1 + charged * 1.25 : 1;
    const pellets = this.player.pelletsFor(weapon);
    const traits = weaponTraits(weapon);
    let spread = Phaser.Math.DegToRad(weapon.spread) * modSpreadMult(weapon);
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    if (traits.movingSpread < 1 && Math.hypot(playerBody.velocity.x, playerBody.velocity.y) > 24) {
      spread *= traits.movingSpread;
    }
    const texture = this.bulletTexture(weapon);
    const nearTarget = this.nearestEnemy(this.player.x, this.player.y, 520);
    const targetX = nearTarget?.x ?? this.player.x + Math.cos(angle) * 320;
    const targetY = nearTarget?.y ?? this.player.y + Math.sin(angle) * 320;
    const damageMult = this.player.damageMultiplier(weapon, targetX, targetY);
    const critMult = this.player.critMultiplier(weapon);
    const isShot = weapon.kind === 'shotgun' || weapon.kind === 'spread';
    const pattern = weapon.pattern ?? '';
    const isDragon = pattern === '龙息';
    if (isDragon) spread *= 1.45;
    const trailCats = weapon.cat === '法杖' || weapon.cat === '投掷' || weapon.cat === '杂项';
    let anyCrit = false;

    for (let i = 0; i < pellets; i++) {
      let offset = 0;
      if (pellets > 1) {
        offset = -spread / 2 + (i / (pellets - 1)) * spread + this.rng.range(-0.012, 0.012);
      } else if (spread > 0) {
        offset = this.rng.range(-spread / 2, spread / 2);
      }
      const crit = this.rng.chance(this.player.critChance(weapon));
      if (crit) anyCrit = true;
      const damage = weapon.damage * chargedBonus * damageMult;
      const baseScale = texture === 'bullet-arrow' ? 1.15 + charged * 0.3 : weapon.kind === 'cannon' ? 1.35 : 1;
      const baseLife = Math.max(0.24, weapon.range / Math.max(80, weapon.speed || 300)) + 0.2;
      this.spawnBullet({
        x: muzzleX,
        y: muzzleY,
        angle: angle + offset,
        speed: Math.max(160, weapon.speed * (charged > 0 ? 1 + charged * 0.32 : 1) * (isDragon ? 0.82 : 1)),
        damage,
        team: 'player',
        texture,
        tint: weapon.color ?? 0xffffff,
        scale: baseScale * (isDragon ? 1.4 : 1),
        life: isDragon ? Math.min(0.48, baseLife) : baseLife,
        pierce:
          this.player.pierceFor(weapon) +
          (charged > 0.65 ? 1 : 0) +
          traits.bonusPierce +
          (charged >= 0.95 ? traits.chargePierce : 0) +
          (isDragon ? 2 : 0),
        bounce: this.player.bounceFor(weapon),
        explosion: (weapon.explosion ? weapon.explosion * (1 + ((weapon.level ?? 1) - 1) * 0.08) : 0) + modExplosion(weapon),
        homing: weapon.kind === 'homing' || weapon.homing === true || modHoming(weapon),
        element: weapon.element,
        crit,
        critMult,
        split: pattern === '分裂',
        trail: trailCats || weapon.element === '暗' || weapon.element === '光',
        spin: weapon.cat === '投掷' ? 14 : 0,
        radius: weapon.kind === 'cannon' ? 9 : texture === 'bullet-arrow' ? 6 : 5,
      });
    }

    this.muzzle(muzzleX, muzzleY, angle, weapon);
    if (weapon.kind === 'cannon') this.addShake(0.004, 90);
    if (weapon.kind === 'shotgun') this.addShake(0.003, 70);
    if (isDragon) {
      this.burst(muzzleX, muzzleY, 0xff8a4a, 10);
      this.cameras.main.flash(36, 80, 30, 0, false);
    } else if (isShot) {
      this.cameras.main.flash(28, 40, 60, 30, false);
    }

    const shots = (this.patternShots.get(weapon.id) ?? 0) + 1;
    this.patternShots.set(weapon.id, shots);
    if (pattern === '爆发') {
      this.time.delayedCall(95, () => {
        if (!this.scene.isActive() || this.player.dead) return;
        this.spawnBullet({
          x: this.player.x,
          y: this.player.y - 2,
          angle: angle + this.rng.range(-0.12, 0.12),
          speed: Math.max(180, weapon.speed),
          damage: weapon.damage * damageMult * 0.35,
          team: 'player',
          texture,
          tint: weapon.color ?? 0xffffff,
          scale: texture === 'bullet-arrow' ? 1.1 : 0.9,
          life: Math.max(0.22, weapon.range / Math.max(80, weapon.speed || 300)) + 0.1,
          element: weapon.element,
          trail: trailCats,
          radius: 4,
        });
        this.muzzle(this.player.x + Math.cos(angle) * 18, this.player.y - 2 + Math.sin(angle) * 18, angle, weapon);
      });
    }
    if (pattern === '部署' && shots % 4 === 0) this.deploySignatureTurret(weapon);
    if (pattern === '召唤' && shots % 6 === 0) this.summonSignatureSpirit(weapon);
    if (anyCrit && this.player.mods.critSelfDamage > 0) {
      const selfDamage = this.player.mods.critSelfDamage * (1 - traits.selfReduction);
      if (selfDamage > 0) {
        this.player.hp = Math.max(1, this.player.hp - selfDamage);
        this.player.host.floatText(this.player.x, this.player.y - 30, `诅咒 -${selfDamage.toFixed(1)}`, '#b37cff');
      }
    }
  }

  private deploySignatureTurret(weapon: WeaponData): void {
    if (this.summonCount() >= this.player.summonCap()) return;
    const x = Phaser.Math.Clamp(this.player.x + this.rng.range(-52, 52), ROOM.left + 40, ROOM.right - 40);
    const y = Phaser.Math.Clamp(this.player.y + this.rng.range(-38, 38), ROOM.top + 50, ROOM.bottom - 40);
    this.summonAlly('turret', x, y, weapon.damage * 0.85);
    this.floatText(x, y - 26, '部署炮台', '#ffc96b');
    this.burst(x, y, 0xffc96b, 12);
    this.audio.play('deploy');
  }

  private summonSignatureSpirit(weapon: WeaponData): void {
    if (this.summonCount() >= this.player.summonCap()) return;
    const x = Phaser.Math.Clamp(this.player.x + this.rng.range(-44, 44), ROOM.left + 40, ROOM.right - 40);
    const y = Phaser.Math.Clamp(this.player.y + this.rng.range(-34, 34), ROOM.top + 50, ROOM.bottom - 40);
    this.summonAlly('totem', x, y, weapon.damage * 0.75);
    this.floatText(x, y - 26, '召唤图腾', '#8fe15b');
    this.burst(x, y, 0x8fe15b, 12);
  }

  private bulletTexture(weapon: WeaponData): string {
    if (weapon.kind === 'bow') return 'bullet-arrow';
    if (weapon.pattern === '回旋') return 'bullet-dagger';
    if (weapon.pattern === '龙息') return 'bullet-ember';
    const byElement: Record<string, string> = {
      冰: 'bullet-shard',
      火: 'bullet-ember',
      毒: 'bullet-venom',
      雷: 'bullet-volt',
      光: 'bullet-holy',
      暗: 'bullet-void',
      时: 'bullet-rune',
    };
    if (weapon.element !== '物理' && byElement[weapon.element]) return byElement[weapon.element];
    switch (weapon.cat) {
      case '步枪':
        return 'bullet-bolt';
      case '霰弹枪':
        return 'bullet-shell';
      case '火炮':
        return 'bullet-orb';
      case '法杖':
        return 'bullet-rune';
      case '投掷':
        return 'bullet-dagger';
      case '杂项':
        return 'bullet-spark';
      case '弓箭':
        return 'bullet-arrow';
      default:
        return weapon.kind === 'homing' ? 'bullet-wisp' : 'bullet-slug';
    }
  }

  private muzzle(x: number, y: number, angle: number, weapon: WeaponData): void {
    const heavy = weapon.cat === '火炮' || weapon.cat === '霰弹枪';
    const tint = weapon.color ?? 0xffe0a0;
    const glow = this.add
      .image(x, y, 'glow-soft')
      .setDepth(33)
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(heavy ? 1.5 : 0.85)
      .setAlpha(0.5);
    this.tweens.add({ targets: glow, alpha: 0, scale: glow.scale * 1.4, duration: 110, onComplete: () => glow.destroy() });
    const flash = this.add
      .image(x, y, 'muzzle')
      .setDepth(34)
      .setRotation(angle)
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale((heavy ? 1.1 : 0.75) + this.rng.range(0, 0.15))
      .setAlpha(0.92);
    this.tweens.add({ targets: flash, alpha: 0, scale: flash.scale * 1.25, duration: 80, onComplete: () => flash.destroy() });
    if (heavy) {
      const smoke = this.add
        .image(x, y, 'smoke')
        .setDepth(30)
        .setAlpha(0.42)
        .setScale(0.55)
        .setRotation(angle);
      this.tweens.add({
        targets: smoke,
        x: x + Math.cos(angle) * 14,
        y: y + Math.sin(angle) * 14,
        scale: 1.5,
        alpha: 0,
        duration: 280,
        ease: 'Quad.easeOut',
        onComplete: () => smoke.destroy(),
      });
      this.burst(x + Math.cos(angle) * 6, y + Math.sin(angle) * 6, tint, 4);
    }
  }

  laserWeapon(weapon: WeaponData, angle: number): void {
    const traits = weaponTraits(weapon);
    const startX = this.player.x + Math.cos(angle) * 18;
    const startY = this.player.y - 2 + Math.sin(angle) * 18;
    let length = weapon.range;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    if (cos > 0.001) length = Math.min(length, (ROOM.right - 20 - startX) / cos);
    if (cos < -0.001) length = Math.min(length, (ROOM.left + 20 - startX) / cos);
    if (sin > 0.001) length = Math.min(length, (ROOM.bottom - 16 - startY) / sin);
    if (sin < -0.001) length = Math.min(length, (ROOM.top + 14 - startY) / sin);
    length = Math.max(40, length);
    const endX = startX + cos * length;
    const endY = startY + sin * length;

    const g = this.add.graphics().setDepth(36).setBlendMode(Phaser.BlendModes.ADD);
    const width = this.player.mods.laserWidth;
    g.lineStyle(9 * width, weapon.color ?? 0xff6b6b, 0.18);
    g.lineBetween(startX, startY, endX, endY);
    g.lineStyle(4 * width, weapon.color ?? 0xff6b6b, 0.65);
    g.lineBetween(startX, startY, endX, endY);
    g.lineStyle(1, 0xffffff, 0.95);
    g.lineBetween(startX, startY, endX, endY);
    this.tweens.add({ targets: g, alpha: 0, duration: 130, onComplete: () => g.destroy() });

    const targets: Array<{ x: number; y: number; hit: (dmg: number, crit: boolean) => void }> = [];
    for (const e of this.enemies) {
      if (!e.active || e.dead) continue;
      if (this.rayHitsCircle(startX, startY, cos, sin, length, e.x, e.y, 20)) {
        targets.push({ x: e.x, y: e.y, hit: (dmg, crit) => this.hitEnemy(e, dmg, crit, startX, startY, weapon.element) });
      }
    }
    for (const t of this.totems) {
      if (!t.active || t.dead) continue;
      if (this.rayHitsCircle(startX, startY, cos, sin, length, t.x, t.y, 24)) {
        targets.push({ x: t.x, y: t.y, hit: (dmg, crit) => this.hitTotem(t, dmg, crit) });
      }
    }
    if (this.boss?.active && !this.boss.dead && this.rayHitsCircle(startX, startY, cos, sin, length, this.boss.x, this.boss.y, 54)) {
      targets.push({ x: this.boss.x, y: this.boss.y, hit: (dmg, crit) => this.hitBoss(dmg, crit) });
    }
    for (const t of targets) {
      const crit = this.rng.chance(this.player.critChance(weapon));
      const dmg = weapon.damage * this.player.damageMultiplier(weapon, t.x, t.y) * (crit ? this.player.critMultiplier(weapon) : 1);
      t.hit(dmg, crit);
      this.burst(t.x, t.y, weapon.color ?? 0xff6b6b, 6);
    }
    if (weapon.pattern === '折射' && targets.length > 0) {
      const origin = targets[targets.length - 1];
      const extras = this.enemies
        .filter(
          (e) =>
            e.active &&
            !e.dead &&
            Phaser.Math.Distance.Between(origin.x, origin.y, e.x, e.y) <= 200 &&
            Phaser.Math.Distance.Between(origin.x, origin.y, e.x, e.y) > 30,
        )
        .slice(0, 2);
      for (const e of extras) {
        const beam = this.add.graphics().setDepth(35).setBlendMode(Phaser.BlendModes.ADD);
        beam.lineStyle(2, weapon.color ?? 0xff6b6b, 0.7);
        beam.lineBetween(origin.x, origin.y, e.x, e.y);
        this.tweens.add({ targets: beam, alpha: 0, duration: 110, onComplete: () => beam.destroy() });
        this.hitEnemy(
          e,
          weapon.damage * 0.6 * this.player.damageMultiplier(weapon, e.x, e.y),
          false,
          origin.x,
          origin.y,
          weapon.element,
        );
        this.burst(e.x, e.y, weapon.color ?? 0xff6b6b, 4);
      }
    }
    if (traits.laserEndExplosion) {
      this.explodeAt(endX, endY, 38, weapon.damage * 0.8, false);
      this.burst(endX, endY, weapon.color ?? 0xff6b6b, 8);
    }
    this.addShake(0.003, 50);
  }

  meleeWeapon(weapon: WeaponData, angle: number, combo = 0): void {
    const profile = meleeProfile(weapon);
    const third = combo >= 2;
    const range = weapon.range * profile.reach * (third ? 1.06 : 1);
    const arc = profile.arc * (third ? 1.1 : 1);
    let impactAt: { x: number; y: number } | null = null;

    spawnMeleeFx(this, profile, this.player.x, this.player.y, angle, range, combo);
    this.addShake(profile.shake * (third ? 1.25 : 1), 80);

    const strike = (x: number, y: number, hit: (dmg: number, crit: boolean) => void): void => {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, x, y);
      if (d > range + 22) return;
      const to = Math.atan2(y - this.player.y, x - this.player.x);
      if (Math.abs(Phaser.Math.Angle.Wrap(to - angle)) > arc / 2) return;
      const crit = this.rng.chance(this.player.critChance(weapon));
      hit(
        weapon.damage *
          this.player.damageMultiplier(weapon, x, y) *
          (crit ? this.player.critMultiplier(weapon) : 1),
        crit,
      );
      if (!impactAt) impactAt = { x, y };
    };
    for (const e of [...this.enemies]) if (e.active && !e.dead) strike(e.x, e.y, (dmg, crit) => this.hitEnemy(e, dmg, crit, this.player.x, this.player.y, weapon.element));
    for (const t of [...this.totems]) if (t.active && !t.dead) strike(t.x, t.y, (dmg, crit) => this.hitTotem(t, dmg, crit));
    if (this.boss?.active && !this.boss.dead) strike(this.boss.x, this.boss.y, (dmg, crit) => this.hitBoss(dmg, crit));
    for (const b of this.bullets) {
      if (!b.active || b.team !== 'enemy') continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, b.x, b.y) < range + 18) {
        const to = Math.atan2(b.y - this.player.y, b.x - this.player.x);
        if (Math.abs(Phaser.Math.Angle.Wrap(to - angle)) < arc / 2) {
          this.burst(b.x, b.y, profile.color2, 4);
          if (this.player.mods.meleeReflect) b.reflect();
          else b.deactivate();
          if (!impactAt) impactAt = { x: b.x, y: b.y };
        }
      }
    }

    if (impactAt) {
      spawnMeleeImpact(this, profile.impact, impactAt.x, impactAt.y, angle, profile, third ? 1.3 : 1);
      this.triggerHitStop(profile.hitStop * (third ? 1.15 : 1));
      if (weapon.explosion && weapon.explosion > 0) {
        const radius = Math.min(72, 22 + weapon.explosion * 0.45);
        this.explodeAt(
          impactAt.x,
          impactAt.y,
          radius,
          weapon.damage * 0.6 * this.player.damageMultiplier(weapon, impactAt.x, impactAt.y),
          false,
          profile.color,
        );
      }
    } else {
      const wx = this.player.x + Math.cos(angle) * range * 0.72;
      const wy = this.player.y + Math.sin(angle) * range * 0.72;
      spawnMeleeImpact(this, profile.impact, wx, wy, angle, profile, 0.5);
    }

    if (profile.shape === 'throw') {
      this.spawnBullet({
        x: this.player.x,
        y: this.player.y - 4,
        angle,
        speed: 440,
        damage: weapon.damage * 0.85 * this.player.damageMultiplier(weapon, this.player.x, this.player.y),
        team: 'player',
        texture: 'bullet-dagger',
        tint: profile.color,
        scale: 1.2,
        life: 0.92,
        pierce: 8,
        element: weapon.element,
        boomerang: true,
        spin: 24,
        trail: true,
        radius: 7,
      });
    }
    }

  private rayHitsCircle(
    sx: number,
    sy: number,
    dx: number,
    dy: number,
    length: number,
    cx: number,
    cy: number,
    radius: number,
  ): boolean {
    const px = cx - sx;
    const py = cy - sy;
    const proj = px * dx + py * dy;
    if (proj < 0 || proj > length) return false;
    const perp = Math.abs(px * -dy + py * dx);
    return perp <= radius;
  }

  private onBulletEnemy(bullet: Bullet, enemy: Enemy): void {
    if (!bullet.active || bullet.team !== 'player' || !enemy.active || enemy.dead) return;
    if (bullet.hitTargets.has(enemy)) return;
    let dmg = bullet.damage * (bullet.crit ? bullet.critMult : 1);
    if (bullet.skillShatter && enemy.isFrozen) dmg *= 1.45;
    if (bullet.skillDetonate && enemy.getStatusSnapshot().fire > 0) dmg *= 1.4;
    const skillElement = this.bulletSkillElement(bullet);
    this.hitEnemy(
      enemy, dmg, bullet.crit, bullet.x, bullet.y, bullet.element,
      bullet.skillHeavy, skillElement, bullet.tintTopLeft,
    );
    if (bullet.skill) {
      if (bullet.freezeSeconds > 0) enemy.stunFor(bullet.freezeSeconds);
      if (bullet.skillSlow) enemy.applySlow(0.7, 2);
    } else if (bullet.freezeSeconds > 0) {
      enemy.stunFor(bullet.freezeSeconds);
    }
    if (bullet.skill && bullet.element === '火' && enemy.active && !enemy.dead) {
      enemy.applyElement('火', Math.max(1.5, dmg * 0.35));
    }
    if (bullet.skillEnergy > 0) this.player.addEnergy(bullet.skillEnergy);
    if (bullet.skillKnock > 0) {
      const body = bullet.body as Phaser.Physics.Arcade.Body;
      enemy.applyKnockback(Math.atan2(body.velocity.y, body.velocity.x), bullet.skillKnock);
    }
    this.afterBulletHit(bullet, enemy);
  }

  private onBulletBoss(bullet: Bullet, boss: Boss): void {
    if (!bullet.active || bullet.team !== 'player' || boss.dead) return;
    if (bullet.hitTargets.has(boss)) return;
    const dmg = bullet.damage * (bullet.crit ? bullet.critMult : 1);
    this.hitBoss(dmg, bullet.crit, bullet.skillHeavy, this.bulletSkillElement(bullet), bullet.tintTopLeft);
    if (bullet.skillEnergy > 0) this.player.addEnergy(bullet.skillEnergy);
    this.afterBulletHit(bullet, boss);
  }

  private onBulletTotem(bullet: Bullet, totem: Totem): void {
    if (!bullet.active || bullet.team !== 'player' || totem.dead) return;
    if (bullet.hitTargets.has(totem)) return;
    const dmg = bullet.damage * (bullet.crit ? bullet.critMult : 1);
    this.hitTotem(totem, dmg, bullet.crit);
    this.afterBulletHit(bullet, totem);
  }

  private afterBulletHit(bullet: Bullet, target: Phaser.GameObjects.GameObject): void {
    if (bullet.split && !bullet.splitChild) {
      bullet.split = false;
      const body = bullet.body as Phaser.Physics.Arcade.Body;
      const base = Math.atan2(body.velocity.y, body.velocity.x);
      const speed = Math.max(180, Math.hypot(body.velocity.x, body.velocity.y) * 0.9);
      for (const offset of [-0.4, 0.4]) {
        this.spawnBullet({
          x: bullet.x,
          y: bullet.y,
          angle: base + offset,
          speed,
          damage: bullet.damage * 0.35,
          team: 'player',
          texture: bullet.texture.key,
          tint: bullet.tintTopLeft,
          scale: bullet.scaleX * 0.7,
          life: 0.7,
          element: bullet.element,
          splitChild: true,
          radius: 4,
        });
      }
      this.burst(bullet.x, bullet.y, bullet.tintTopLeft, 6);
    }
    if (bullet.explosion > 0) {
      this.explodeAt(bullet.x, bullet.y, bullet.explosion, bullet.damage * 0.85, bullet.crit, bullet.tintTopLeft, bullet.skill ? this.skillBulletOptions(bullet) : undefined);
    }
    if (weaponTraits(this.player.activeWeapon).groundOnHit && this.time.now - this.lastGroundFieldAt >= 480) {
      this.lastGroundFieldAt = this.time.now;
      const tints: Record<string, number> = {
        火: 0xff7b3d,
        冰: 0x8fd0e8,
        毒: 0x9be06a,
        雷: 0xffe36b,
        无: 0xffd36b,
      };
      const tint = tints[bullet.element] ?? 0xffd36b;
      this.ambient.push(new ElementField(this, this, bullet.x, bullet.y, 36, bullet.damage * 0.3, tint, 2.6));
    }
    if (bullet.consumePierce()) {
      bullet.deactivate();
    } else {
      bullet.hitTargets.add(target);
    }
  }

  private onBulletAlly(bullet: Bullet, ally: Ally): void {
    if (!bullet.active || bullet.team !== 'enemy' || !ally.alive) return;
    ally.takeDamage(bullet.damage);
    this.burst(bullet.x, bullet.y, bullet.tintTopLeft, 4);
    bullet.deactivate();
  }

  private onBulletPlayer(bullet: Bullet): void {
    if (!bullet.active || bullet.team !== 'enemy' || this.player.dead) return;
    if (this.player.invulnTime > 0) return;
    this.player.takeDamage(bullet.damage, bullet.x, bullet.y, { element: bullet.element });
    if (bullet.element === '减速') this.player.applySlow(0.7, 0.6);
    else if (bullet.element === '毒') this.player.applySlow(0.88, 0.5);
    if (bullet.explosion > 0) this.explodeAt(bullet.x, bullet.y, bullet.explosion, bullet.damage * 0.85, bullet.crit);
    if (bullet.team === 'enemy' && bullet.element === '火') {
      this.spawnSpore(bullet.x, bullet.y, 26, 2.4, 0xff8a4a);
    }
    this.burst(bullet.x, bullet.y, bullet.tintTopLeft, 6);
    bullet.deactivate();
  }

  private onBulletWall(bullet: Bullet): void {
    if (!bullet.active) return;
    if (bullet.boomerang) {
      const body = bullet.body as Phaser.Physics.Arcade.Body;
      let vx = body.velocity.x;
      let vy = body.velocity.y;
      if (body.blocked.left || body.blocked.right || body.touching.left || body.touching.right) vx = -vx;
      if (body.blocked.up || body.blocked.down || body.touching.up || body.touching.down) vy = -vy;
      if (vx === body.velocity.x && vy === body.velocity.y) { vx = -vx; vy = -vy; }
      body.setVelocity(vx * 0.92, vy * 0.92);
      bullet.x += Math.sign(vx) * 3;
      bullet.y += Math.sign(vy) * 3;
      this.burst(bullet.x, bullet.y, bullet.tintTopLeft, 2);
      return;
    }
    if (bullet.reflectOnWall()) {
      this.burst(bullet.x, bullet.y, bullet.tintTopLeft, 2);
      return;
    }
    if (bullet.explosion > 0) {
      this.explodeAt(bullet.x, bullet.y, bullet.explosion, bullet.damage * 0.9, bullet.crit, bullet.tintTopLeft, bullet.skill ? this.skillBulletOptions(bullet) : undefined);
    }
    if (bullet.team === 'enemy' && bullet.element === '火') {
      this.spawnSpore(bullet.x, bullet.y, 26, 2.4, 0xff8a4a);
    }
    this.burst(bullet.x, bullet.y, bullet.tintTopLeft, 3);
    if (bullet.team === 'player' && this.time.now - this.lastWallHitAt > 70) {
      this.lastWallHitAt = this.time.now;
      this.audio.wallHit(this.rng.range(0.66, 0.78));
    }
    bullet.deactivate();
  }

  private bulletSkillElement(bullet: Bullet): string | undefined {
    if (!bullet.skill) return undefined;
    if (bullet.element === '火') return 'fire';
    if (bullet.freezeSeconds > 0 || bullet.element === '冰') return 'ice';
    if (bullet.element === '雷') return 'lightning';
    if (bullet.skillSlow) return 'slow';
    return 'physical';
  }

  private skillBulletOptions(bullet: Bullet): SkillHitOptions {
    return {
      critChance: 0,
      critOverride: bullet.crit,
      burn: bullet.element === '火',
      freeze: bullet.freezeSeconds > 0,
      knockback: bullet.skillKnock,
      energyOnHit: bullet.skillEnergy,
      color: bullet.tintTopLeft,
      heavy: bullet.skillHeavy,
      shatter: bullet.skillShatter,
      detonate: bullet.skillDetonate,
      slow: bullet.skillSlow,
      element: bullet.element === '火' ? 'fire'
        : bullet.freezeSeconds > 0 || bullet.element === '冰' ? 'ice'
        : bullet.element === '雷' ? 'lightning'
        : bullet.skillSlow ? 'slow' : null,
    };
  }

  private onBulletObstacle(bullet: Bullet, bodyObject: Phaser.GameObjects.GameObject): void {
    if (!bullet.active) return;
    if (bullet.reflectOnWall()) {
      this.burst(bullet.x, bullet.y, bullet.tintTopLeft, 2);
      return;
    }
    const result = this.builder.damageObstacle(bodyObject, Math.max(4, bullet.damage));
    if (result) {
      this.burst(result.x, result.y + 4, bullet.tintTopLeft, 3);
      if (result.destroyed) {
        const themeTint =
          this.room.theme === 'ruin' ? 0x9aa6a0 : this.room.theme === 'forge' ? 0xff9a62 : 0xa8c46a;
        this.burst(result.x, result.y, themeTint, 14);
        this.burst(result.x, result.y, 0xfff0c0, 6);
        this.audio.play('explosion', 1.15);
        this.addShake(0.004, 110);
        this.triggerHitStop(0.04);
        if (bullet.team === 'player') {
          this.spawnPickup('gold', this.rng.int(1, 3), result.x + this.rng.range(-16, 16), result.y + 10);
          if (this.rng.chance(0.45)) this.spawnPickup('energy', 8, result.x, result.y + 18);
        }
      } else {
        this.audio.obstacleHit();
      }
    }
    if (bullet.explosion > 0) {
      this.explodeAt(bullet.x, bullet.y, bullet.explosion, bullet.damage * 0.9, bullet.crit, bullet.tintTopLeft, bullet.skill ? this.skillBulletOptions(bullet) : undefined);
    }
    bullet.deactivate();
  }

  private hitEnemy(
    enemy: Enemy,
    dmg: number,
    crit: boolean,
    sx: number,
    sy: number,
    element?: string,
    heavy = false,
    skillElement?: string,
    skillColor = 0xfff0c0,
  ): void {
    if (enemy.dead) return;
    const shielded = enemy.shield > 0;
    const traits = weaponTraits(this.player.activeWeapon);
    if (traits.shieldBonus > 0 && enemy.shield > 0) dmg *= 1 + traits.shieldBonus;
    const applied = enemy.takeDamage(dmg, crit, sx, sy);
    this.stats.damageDealt += applied;
    const heavyHit = crit || heavy;
    if (this.time.now - this.lastHitStopAt > 45) {
      this.lastHitStopAt = this.time.now;
      this.triggerHitStop(heavyHit ? this.rng.range(0.055, 0.075) : this.rng.range(0.03, 0.045));
    }
    const elementalSfx = skillElement === 'fire' ? 'skill_hit_fire' : skillElement === 'ice' ? 'skill_hit_ice' : skillElement === 'lightning' || skillElement === 'slow' ? 'skill_hit_lightning' : '';
    const sfx = crit ? 'crit' : heavy ? 'skill_hit_heavy' : elementalSfx || (shielded ? 'shield_hit' : this.hitSfxFor(enemy));
    this.audio.play(sfx, this.rng.range(0.92, 1.1));
    if (skillElement === undefined) this.hitSpark(enemy.x, enemy.y, heavyHit);
    else this.emitSkillImpact(enemy.x, enemy.y, skillElement, skillColor, crit, heavyHit, Math.atan2(enemy.y - sy, enemy.x - sx));
    if (heavyHit) this.addShake(crit ? 0.006 : 0.004, crit ? 120 : 90);
    if (applied > 0) this.events.emit('hit-confirm', crit);
    if (applied > 0) this.applyWeaponOnHit(traits);
    if (applied > 0 && this.player.activeWeapon?.pattern === '治疗') {
      this.healHitCount++;
      if (this.healHitCount >= 12) {
        this.healHitCount = 0;
        this.player.heal(1);
      }
    }
  if (applied > 0 && !enemy.dead) this.applyWeaponElement(enemy, applied, element);
  }

  private applyWeaponElement(enemy: Enemy, dmg: number, element?: string): void {
    const weapon = this.player.activeWeapon;
    const seen = new Set<string>();
    if (element && ['火', '冰', '雷', '毒'].includes(element)) {
      seen.add(element);
      if (this.rng.chance(0.3)) enemy.applyElement(element, dmg);
    }
    for (const el of modElements(weapon)) {
      if (seen.has(el)) continue;
      seen.add(el);
      if (this.rng.chance(0.42)) enemy.applyElement(el, dmg * 1.15);
    }
  }

  private hitSfxFor(enemy: Enemy): string {
    if (enemy.info.element === '火') return enemy.info.elite ? 'hit_metal' : 'hit_stone';
    if (this.room?.theme === 'ruin') return 'hit_bone';
    return 'hit_flesh';
  }

  private speak(x: number, y: number, text: string, color: string = TXT.bone): void {
    if (this.time.now - this.lastSpeakAt < 900) return;
    this.lastSpeakAt = this.time.now;
    const label = this.add
      .text(x, y - 30, text, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color,
        align: 'center',
        stroke: '#05070c',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(46)
      .setAlpha(0);
    const w = label.width + 10;
    const h = label.height + 8;
    const bg = this.add.graphics().setDepth(45).setAlpha(0);
    bg.fillStyle(UI.panelDeep, 0.9);
    bg.fillRoundedRect(x - w / 2, y - 30 - label.height - 6, w, h, 4);
    bg.lineStyle(1, UI.line, 0.6);
    bg.strokeRoundedRect(x - w / 2, y - 30 - label.height - 6, w, h, 4);
    this.roomVisuals.push(bg, label);
    this.tweens.add({ targets: [label, bg], alpha: 1, duration: 120 });
    this.tweens.add({
      targets: [label, bg],
      y: '-=8',
      alpha: 0,
      delay: 1560,
      duration: 340,
      onComplete: () => {
        if (bg.scene) bg.destroy();
        if (label.scene) label.destroy();
      },
    });
  }

  private applyWeaponOnHit(traits = weaponTraits(this.player.activeWeapon)): void {
    if (traits.onHitEnergy) {
      this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 1);
    }
    if (traits.hitEnergyEvery3) {
      this.energyHitCount++;
      if (this.energyHitCount >= 3) {
        this.energyHitCount = 0;
        this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 1);
      }
    }
  }

  private hitBoss(dmg: number, crit: boolean, heavy = false, skillElement?: string, skillColor = 0xfff0c0): void {
    if (!this.boss || this.boss.dead) return;
    const applied = this.boss.takeDamage(dmg, crit, this.player.x, this.player.y);
    if (applied > 0) {
      this.stats.damageDealt += applied;
      if (this.time.now - this.lastHitStopAt > 45) {
        this.lastHitStopAt = this.time.now;
        this.triggerHitStop(crit || heavy ? this.rng.range(0.055, 0.075) : this.rng.range(0.03, 0.045));
      }
      this.player.onBossDamaged(applied);
      const bossSfx = crit ? 'crit' : skillElement === 'fire' ? 'skill_hit_fire'
        : skillElement === 'ice' ? 'skill_hit_ice'
        : skillElement === 'lightning' || skillElement === 'slow' ? 'skill_hit_lightning'
        : heavy ? 'skill_hit_heavy'
        : this.room.theme === 'forge' ? 'hit_metal' : this.room.theme === 'ruin' ? 'hit_bone' : 'hit_flesh';
      this.audio.play(bossSfx, this.rng.range(0.9, 1.05));
      if (skillElement === undefined) this.hitSpark(this.boss.x, this.boss.y, crit || heavy);
      else this.emitSkillImpact(this.boss.x, this.boss.y, skillElement, skillColor, crit, crit || heavy);
      if (skillElement !== undefined && (crit || heavy)) this.addShake(crit ? 0.006 : 0.004, crit ? 120 : 90);
      this.applyWeaponOnHit();
    }
  }

  private hitTotem(
    totem: Totem,
    dmg: number,
    crit: boolean,
    heavy = false,
    skillElement?: string,
    skillColor = 0xfff0c0,
  ): void {
    if (totem.dead) return;
    const applied = totem.takeDamage(dmg, crit, this.player.x, this.player.y);
    this.stats.damageDealt += applied;
    if (applied > 0) {
      const heavyHit = crit || heavy;
      if (this.time.now - this.lastHitStopAt > 45) {
        this.lastHitStopAt = this.time.now;
        this.triggerHitStop(heavyHit ? this.rng.range(0.055, 0.075) : this.rng.range(0.03, 0.045));
      }
      const sfx = crit ? 'crit' : heavy ? 'skill_hit_heavy'
        : skillElement === 'fire' ? 'skill_hit_fire'
        : skillElement === 'ice' ? 'skill_hit_ice'
        : skillElement === 'lightning' || skillElement === 'slow' ? 'skill_hit_lightning'
        : 'hit_metal';
      this.audio.play(sfx, this.rng.range(0.92, 1.1));
      if (skillElement === undefined) {
        if (crit) this.hitSpark(totem.x, totem.y, true);
      } else {
        this.emitSkillImpact(totem.x, totem.y, skillElement, skillColor, crit, heavyHit);
      }
      if (heavyHit) this.addShake(crit ? 0.006 : 0.004, crit ? 120 : 90);
      this.applyWeaponOnHit();
    }
  }

  private hitSpark(x: number, y: number, heavy: boolean): void {
    this.burst(x, y, heavy ? 0xffd36b : 0xfff0c0, heavy ? 12 : 7);
    if (!heavy) return;
    const ring = this.add
      .image(x, y, 'telegraph-ring')
      .setDepth(33)
      .setTint(0xffd36b)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.22)
      .setAlpha(0.95);
    this.tweens.add({
      targets: ring,
      scale: 0.62,
      alpha: 0,
      duration: 190,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
    const shine = this.add
      .image(x, y, 'glow')
      .setDepth(32)
      .setTint(0xfff0b0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.35)
      .setAlpha(0.8);
    this.tweens.add({ targets: shine, scale: 0.9, alpha: 0, duration: 150, onComplete: () => shine.destroy() });
  }

  explodeAt(x: number, y: number, radius: number, damage: number, crit: boolean, color = 0xffa04a, skillOpts?: SkillHitOptions): void {
    const skillCrit = skillOpts?.critOverride ?? crit;
    for (const e of [...this.enemies]) {
      if (!e.active || e.dead) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      if (d <= radius + 16) {
        const falloff = Phaser.Math.Clamp(1 - d / (radius + 16), 0.45, 1);
        if (skillOpts) {
          let burnBase = damage * falloff;
          if (skillOpts.shatter && e.isFrozen) burnBase *= 1.45;
          if (skillOpts.detonate && e.getStatusSnapshot().fire > 0) burnBase *= 1.4;
          if (skillCrit) burnBase *= 1.8;
          // Apply the guaranteed skill burn here exactly once; hitEnemy still handles weapon on-hit effects.
          this.applySkillHit(e, damage * falloff, { ...skillOpts, burn: false, critOverride: skillCrit }, x, y);
          if (skillOpts.burn && e.active && !e.dead) {
            e.applyElement('火', Math.max(1.5, burnBase * 0.35));
          }
        } else {
          this.hitEnemy(e, damage * falloff, crit, x, y);
        }
      }
    }
    for (const t of [...this.totems]) {
      if (!t.active || t.dead) continue;
      if (Phaser.Math.Distance.Between(x, y, t.x, t.y) <= radius + 18) {
        if (skillOpts) {
          this.hitTotem(
            t, damage * 0.7 * (skillCrit ? 1.8 : 1), skillCrit,
            skillOpts.heavy, skillOpts.element ?? 'physical', skillOpts.color,
          );
          if (skillOpts.energyOnHit > 0) this.player.addEnergy(skillOpts.energyOnHit);
        } else {
          this.hitTotem(t, damage * 0.7, crit);
        }
      }
    }
    if (this.boss?.active && !this.boss.dead) {
      if (Phaser.Math.Distance.Between(x, y, this.boss.x, this.boss.y) <= radius + 40) {
        if (skillOpts) {
          this.hitBoss(
            damage * 0.8 * (skillCrit ? 1.8 : 1), skillCrit,
            skillOpts.heavy, skillOpts.element ?? 'physical', skillOpts.color,
          );
          if (skillOpts.energyOnHit > 0) this.player.addEnergy(skillOpts.energyOnHit);
          if (skillOpts.knockback > 0 && this.boss.active && !this.boss.dead) {
            const body = this.boss.body as Phaser.Physics.Arcade.Body | null;
            if (body) {
              const angle = Math.atan2(this.boss.y - y, this.boss.x - x);
              body.setVelocity(
                body.velocity.x + Math.cos(angle) * skillOpts.knockback,
                body.velocity.y + Math.sin(angle) * skillOpts.knockback,
              );
            }
          }
        } else {
          this.hitBoss(damage * 0.8, crit, false);
        }
      }
    }
    for (const b of this.bullets) {
      if (!b.active || b.team !== 'enemy') continue;
      if (Phaser.Math.Distance.Between(x, y, b.x, b.y) <= radius * 0.7) b.deactivate();
    }
    if (skillOpts) {
      this.skillVfx?.handle({
        type: 'impact', x, y, stageIndex: Math.max(0, this.skillRuntime?.hud().stageIndex ?? 0),
        radius, color: skillOpts.color, heavy: skillOpts.heavy, crit: skillCrit,
        element: skillOpts.element ?? null, visual: this.skillRuntime?.skill.visual,
      });
    } else {
      const blast = this.add
        .image(x, y, 'glow')
        .setDepth(38)
        .setTint(color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale((radius * 2) / 64)
        .setAlpha(0.85);
      this.tweens.add({ targets: blast, alpha: 0, scale: (radius * 3) / 64, duration: 320, onComplete: () => blast.destroy() });
      const ring = this.add
        .image(x, y, 'telegraph-ring')
        .setDepth(37)
        .setTint(color)
        .setScale((radius * 2) / 96)
        .setAlpha(0.7)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: ring, alpha: 0, scale: (radius * 2.6) / 96, duration: 300, onComplete: () => ring.destroy() });
      this.burst(x, y, color, 16);
    }
    this.audio.play('explosion');
    this.addShake(0.008, 180);
  }

  nearestEnemy(x: number, y: number, maxDist: number): { x: number; y: number } | null {
    let best: { x: number; y: number; d: number } | null = null;
    for (const e of this.enemies) {
      if (!e.active || e.dead) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      if (d < maxDist && (!best || d < best.d)) best = { x: e.x, y: e.y, d };
    }
    for (const t of this.totems) {
      if (!t.active || t.dead) continue;
      const d = Phaser.Math.Distance.Between(x, y, t.x, t.y) - 40;
      if (d < maxDist && (!best || d < best.d)) best = { x: t.x, y: t.y, d };
    }
    if (this.boss?.active && !this.boss.dead) {
      const d = Phaser.Math.Distance.Between(x, y, this.boss.x, this.boss.y) + (this.boss.shielded ? 180 : 70);
      if (d < maxDist && (!best || d < best.d)) best = { x: this.boss.x, y: this.boss.y, d };
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  aimTargetAt(px: number, py: number, radius = 76): AimTargetInfo | null {
    if (!this.player || this.player.dead) return null;
    const candidates: Array<{ target: AimTargetInfo; allowance: number }> = [];
    for (const e of this.enemies) {
      if (!e.active || e.dead) continue;
      candidates.push({
        target: {
          name: e.info.name,
          hp: Math.max(0, e.hp),
          maxHp: e.info.hp,
          shield: Math.max(0, e.shield),
          kind: e.isElite ? 'elite' : 'enemy',
          x: e.x,
          y: e.y,
        },
        allowance: e.isElite ? 34 : 24,
      });
    }
    for (const t of this.totems) {
      if (!t.active || t.dead) continue;
      candidates.push({
        target: { name: '献祭图腾', hp: Math.max(0, t.hp), maxHp: t.maxHp, shield: 0, kind: 'totem', x: t.x, y: t.y },
        allowance: 26,
      });
    }
    if (this.boss?.active && !this.boss.dead) {
      candidates.push({
        target: {
          name: this.boss.def.name,
          hp: Math.max(0, this.boss.hp),
          maxHp: this.boss.maxHp,
          shield: this.boss.shielded ? 1 : 0,
          kind: 'boss',
          x: this.boss.x,
          y: this.boss.y,
        },
        allowance: 56,
      });
    }
    let bestTarget: AimTargetInfo | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const { target, allowance } of candidates) {
      const d = Phaser.Math.Distance.Between(px, py, target.x, target.y);
      if (d > radius + allowance) continue;
      const score = d - allowance;
      if (score < bestScore) {
        bestScore = score;
        bestTarget = target;
      }
    }
    return bestTarget;
  }

  nearbyEnemyCount(x: number, y: number, radius: number): number {
    let count = 0;
    for (const e of this.enemies) {
      if (!e.active || e.dead) continue;
      if (Phaser.Math.Distance.Between(x, y, e.x, e.y) <= radius) count++;
    }
    if (this.boss?.active && !this.boss.dead) {
      if (Phaser.Math.Distance.Between(x, y, this.boss.x, this.boss.y) <= radius + 40) count++;
    }
    return count;
  }

  summonCount(): number {
    return this.allies.reduce((count, ally) => count + (ally.alive ? 1 : 0), 0);
  }

  damageArea(x: number, y: number, radius: number, damage: number): void {
    this.explodeAt(x, y, radius, damage, false);
  }

  onAllyRemoved(ally: Ally): void {
    this.allies = this.allies.filter((item) => item !== ally);
  }

  // ---------------- hazards ----------------

  spawnPillar(x: number, y: number, radius: number, delay: number, damage: number): void {
    this.hazards.push(new Pillar(this, this, x, y, radius, delay, damage));
  }

  spawnSpore(x: number, y: number, radius: number, duration: number, tint?: number): void {
    this.hazards.push(new Spore(this, this, x, y, radius, duration, tint));
  }

  isRoomCleared(): boolean {
    return this.roomCleared;
  }

  private ambientSpot(): { x: number; y: number } {
    const p = this.player;
    let best = { x: 480, y: 330 };
    let bestScore = -1;
    for (let i = 0; i < 24; i++) {
      const x = this.rng.range(ROOM.left + 96, ROOM.right - 96);
      const y = this.rng.range(ROOM.top + 86, ROOM.bottom - 86);
      const centerD = Phaser.Math.Distance.Between(x, y, 480, 330);
      const playerD = Phaser.Math.Distance.Between(x, y, p.x, p.y);
      let doorD = Infinity;
      for (const door of this.builder.doors) {
        doorD = Math.min(doorD, Phaser.Math.Distance.Between(x, y, door.triggerX, door.triggerY));
      }
      const score = Math.min(centerD, playerD * 0.7, doorD * 0.6);
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
      if (centerD > 120 && playerD > 120 && doorD > 110) break;
    }
    return best;
  }

  private spawnAmbientHazards(room: RoomDef): void {
    const add = (h: AmbientHazard): void => {
      this.ambient.push(h);
    };
    if (room.type === 'boss') {
      if (room.bossId === 'goblinPriest') {
        for (const [x, y] of [[210, 190], [750, 190], [210, 430], [750, 430]] as const) {
          add(new HealMoss(this, this, x, y, 40));
        }
      } else if (room.bossId === 'skeletonKing') {
        for (const [x, y] of [[250, 170], [480, 150], [710, 170]] as const) {
          add(new BonePile(this, this, x, y, 20));
        }
        add(new CursedGround(this, this, 480, 450, 66));
        add(new DarknessVeil(this, this, 0.24));
      } else if (room.bossId === 'volcanoWyrm') {
        add(new LavaVent(this, this, 210, 190, 52));
        add(new LavaPool(this, this, 330, 160, 40));
        add(new LavaVent(this, this, 750, 190, 52));
        add(new LavaPool(this, this, 630, 160, 40));
        add(new LavaPool(this, this, 480, 470, 46));
        add(new LavaFlood(this, this));
      }
      return;
    }
    if (room.type !== 'combat' && room.type !== 'elite') return;
    const layerIndex = room.layerIndex ?? 1;
    const hazardPower = layerIndex === 1 ? 0.7 : layerIndex === 2 ? 0.85 : 1;
    if (room.theme === 'moss') {
      const heal = this.ambientSpot();
      add(new HealMoss(this, this, heal.x, heal.y, 44));
      const vine = this.ambientSpot();
      add(new VineSnare(this, this, vine.x, vine.y, 38));
    } else if (room.theme === 'ruin') {
      const bones = this.ambientSpot();
      add(new BonePile(this, this, bones.x, bones.y, 20));
      const curse = this.ambientSpot();
      add(new CursedGround(this, this, curse.x, curse.y, 54));
      add(new DarknessVeil(this, this, 0.2));
    } else {
      const lava = this.ambientSpot();
      add(new LavaPool(this, this, lava.x, lava.y, 42, hazardPower));
      const vent = this.ambientSpot();
      add(new LavaVent(this, this, vent.x, vent.y, 50, hazardPower));
    }
  }

  damageEnemies(x: number, y: number, radius: number, damage: number): void {
    for (const e of [...this.enemies]) {
      if (!e.active || e.dead) continue;
      if (Phaser.Math.Distance.Between(x, y, e.x, e.y) > radius + 12) continue;
      this.hitEnemy(e, damage, false, x, y);
    }
  }

  private emitSkillImpact(
    x: number,
    y: number,
    element: string,
    color: number,
    crit: boolean,
    heavy: boolean,
    angle?: number,
  ): void {
    const visualElement: SkillVfxEvent['element'] =
      element === 'fire' || element === 'ice' || element === 'lightning'
        || element === 'slow' || element === 'ward' ? element : null;
    this.skillVfx?.handle({
      type: 'impact', x, y, stageIndex: Math.max(0, this.skillRuntime?.hud().stageIndex ?? 0),
      color, element: visualElement, crit, heavy, angle, visual: this.skillRuntime?.skill.visual,
    });
  }

  skillActiveVfxCount(): number {
    return this.skillVfx?.activeCount ?? 0;
  }

  skillAim(): { x: number; y: number } {
    return { ...this.lastAim };
  }

  skillBounds(): { left: number; right: number; top: number; bottom: number } {
    return { left: ROOM.left, right: ROOM.right, top: ROOM.top, bottom: ROOM.bottom };
  }

  skillPathBlocked(x: number, y: number): boolean {
    if (!this.builder) return true;
    const bodies = this.physics.overlapRect(x - 12, y - 20, 24, 40, false, true);
    return bodies.some((body) => {
      const object = body.gameObject;
      return this.builder.walls.contains(object)
        || this.builder.obstacles.contains(object)
        || this.builder.doorBlockers.contains(object);
    });
  }

  skillBurst(x: number, y: number, color: number, count: number): void {
    this.burst(x, y, color, count);
  }

  skillFloat(x: number, y: number, text: string, color: string, big = false): void {
    this.floatText(x, y, text, color, big);
  }

  skillShake(intensity: number, duration: number): void {
    this.addShake(intensity, duration);
  }

  skillSpawnBullet(config: BulletConfig): void {
    this.spawnBullet(config);
  }

  skillAreaDamage(x: number, y: number, radius: number, damage: number, opts: SkillHitOptions): number {
    let hits = 0;
    for (const enemy of [...this.enemies]) {
      if (!enemy.active || enemy.dead) continue;
      if (Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y) > radius + 12) continue;
      this.applySkillHit(enemy, damage, opts, x, y);
      hits++;
    }
    for (const totem of [...this.totems]) {
      if (!totem.active || totem.dead) continue;
      if (Phaser.Math.Distance.Between(x, y, totem.x, totem.y) > radius + 18) continue;
      const crit = opts.critOverride ?? (opts.critChance > 0 && this.rng.chance(opts.critChance));
      this.hitTotem(totem, damage * (crit ? 1.8 : 1), crit, opts.heavy, opts.element ?? 'physical', opts.color);
      if (opts.energyOnHit > 0) this.player.addEnergy(opts.energyOnHit);
      hits++;
    }
    if (this.boss?.active && !this.boss.dead && Phaser.Math.Distance.Between(x, y, this.boss.x, this.boss.y) <= radius + 40) {
      const crit = opts.critOverride ?? (opts.critChance > 0 && this.rng.chance(opts.critChance));
      this.hitBoss(damage * (crit ? 1.8 : 1), crit, opts.heavy, opts.element ?? 'physical', opts.color);
      if (opts.energyOnHit > 0) this.player.addEnergy(opts.energyOnHit);
      if (opts.knockback > 0 && this.boss.active && !this.boss.dead) {
        const body = this.boss.body as Phaser.Physics.Arcade.Body | null;
        if (body) {
          const angle = Math.atan2(this.boss.y - y, this.boss.x - x);
          body.setVelocity(
            body.velocity.x + Math.cos(angle) * opts.knockback,
            body.velocity.y + Math.sin(angle) * opts.knockback,
          );
        }
      }
      // Boss has no Enemy burn/freeze/slow APIs; do not simulate unsupported statuses.
      hits++;
    }
    return hits;
  }

  skillChain(
    x: number,
    y: number,
    range: number,
    chains: number,
    damage: number,
    opts: SkillHitOptions,
  ): Array<{ x: number; y: number }> {
    const candidates: Array<
      | { kind: 'enemy'; target: Enemy; x: number; y: number; allowance: number }
      | { kind: 'totem'; target: Totem; x: number; y: number; allowance: number }
      | { kind: 'boss'; target: Boss; x: number; y: number; allowance: number }
    > = [];
    for (const enemy of this.enemies) {
      if (enemy.active && !enemy.dead) candidates.push({ kind: 'enemy', target: enemy, x: enemy.x, y: enemy.y, allowance: 0 });
    }
    for (const totem of this.totems) {
      if (totem.active && !totem.dead) candidates.push({ kind: 'totem', target: totem, x: totem.x, y: totem.y, allowance: 18 });
    }
    if (this.boss?.active && !this.boss.dead) {
      candidates.push({ kind: 'boss', target: this.boss, x: this.boss.x, y: this.boss.y, allowance: 40 });
    }
    const used = new Set<Phaser.GameObjects.GameObject>();
    const points: Array<{ x: number; y: number }> = [];
    let sx = x;
    let sy = y;
    let power = 1;
    for (let i = 0; i < chains; i++) {
      let best: (typeof candidates)[number] | null = null;
      let bestDist = range;
      for (const candidate of candidates) {
        if (used.has(candidate.target)) continue;
        const dist = Math.max(
          0,
          Phaser.Math.Distance.Between(sx, sy, candidate.x, candidate.y) - candidate.allowance,
        );
        if (dist <= bestDist) {
          bestDist = dist;
          best = candidate;
        }
      }
      if (!best) break;
      used.add(best.target);
      const amount = damage * power;
      const crit = opts.critOverride ?? (opts.critChance > 0 && this.rng.chance(opts.critChance));
      if (best.kind === 'enemy') {
        this.applySkillHit(best.target, amount, opts, sx, sy);
      } else if (best.kind === 'boss') {
        this.hitBoss(amount * (crit ? 1.8 : 1), crit, opts.heavy, opts.element ?? 'physical', opts.color);
      } else {
        this.hitTotem(best.target, amount * (crit ? 1.8 : 1), crit, opts.heavy, opts.element ?? 'physical', opts.color);
      }
      if (opts.energyOnHit > 0 && best.kind !== 'enemy') this.player.addEnergy(opts.energyOnHit);
      points.push({ x: best.x, y: best.y });
      sx = best.x;
      sy = best.y;
      power *= 0.85;
    }
    return points;
  }

  private applySkillHit(enemy: Enemy, damage: number, opts: SkillHitOptions, sx: number, sy: number): void {
    let amount = damage;
    if (opts.shatter && enemy.isFrozen) amount *= 1.45;
    if (opts.detonate && enemy.getStatusSnapshot().fire > 0) amount *= 1.4;
    const crit = opts.critOverride ?? (opts.critChance > 0 && this.rng.chance(opts.critChance));
    const scaled = amount * (crit ? 1.8 : 1);
    this.hitEnemy(enemy, scaled, crit, sx, sy, opts.burn ? '火' : undefined, opts.heavy, opts.element ?? 'physical', opts.color);
    if (!enemy.active || enemy.dead) return;
    if (opts.burn) enemy.applyElement('火', Math.max(1.5, scaled * 0.35));
    if (opts.freeze) enemy.stunFor(0.7);
    if (opts.slow) enemy.applySlow(0.7, 2);
    if (opts.knockback > 0) enemy.applyKnockback(Math.atan2(enemy.y - sy, enemy.x - sx), opts.knockback);
    if (opts.energyOnHit > 0) this.player.addEnergy(opts.energyOnHit);
  }

  healEnemiesNear(x: number, y: number, radius: number, amount: number): void {
    for (const e of this.enemies) {
      if (!e.active || e.dead) continue;
      if (Phaser.Math.Distance.Between(x, y, e.x, e.y) > radius) continue;
      const before = e.hp;
      e.hp = Math.min(e.info.hp, e.hp + amount);
      if (e.hp > before) {
        this.floatText(e.x, e.y - 34, `+${Math.round(e.hp - before)}`, '#9fffc0');
      }
    }
  }

  elementReaction(kind: string, x: number, y: number, power: number): void {
    const near = (radius: number): Enemy[] =>
      this.enemies.filter((e) => e.active && !e.dead && Phaser.Math.Distance.Between(x, y, e.x, e.y) <= radius + 12);
    switch (kind) {
      case 'melt': {
        this.burst(x, y, 0x8fd0e8, 16);
        this.burst(x, y, 0xff7b3d, 10);
        this.floatText(x, y - 26, '融化', '#ffd0a0', true);
        for (const e of near(64)) e.takeDamage(power * 1.5, false, x, y);
        this.audio.play('crit', 1.05);
        this.addShake(0.004, 90);
        break;
      }
      case 'superconduct': {
        this.burst(x, y, 0xffe36b, 18);
        this.floatText(x, y - 26, '超导', '#ffe36b', true);
        for (const e of near(104)) {
          e.markConductive(4);
          e.takeDamage(power * 0.35, false, x, y);
        }
        this.audio.play('shield_hit', 1.1);
        break;
      }
      case 'detonate': {
        this.burst(x, y, 0xff8a4a, 22);
        this.floatText(x, y - 26, '爆燃', '#ffb066', true);
        for (const e of near(82)) e.takeDamage(power * 1.15, false, x, y);
        this.spawnSpore(x, y, 40, 2.2, 0xff7b3d);
        this.audio.play('explosion', 0.9);
        this.addShake(0.01, 180);
        break;
      }
      case 'spread': {
        this.burst(x, y, 0x9be06a, 20);
        this.floatText(x, y - 26, '扩散', '#b6f08a', true);
        const targets = near(150).slice(0, 3);
        for (const e of targets) e.applyElement('毒', Math.max(2, power * 0.8));
        this.audio.play('magic', 1.1);
        break;
      }
      case 'overload': {
        this.burst(x, y, 0xffe36b, 24);
        this.floatText(x, y - 26, '过载', '#fff2b0', true);
        for (const e of near(96)) {
          e.stunFor(1);
          e.takeDamage(power * 0.7, false, x, y);
        }
        this.audio.play('phase', 1.05);
        this.addShake(0.006, 140);
        break;
      }
      default:
        break;
    }
  }

  chainShock(source: Enemy, power: number): void {
    let best: Enemy | null = null;
    let bestDist = 170;
    for (const e of this.enemies) {
      if (!e.active || e.dead || e === source) continue;
      const d = Phaser.Math.Distance.Between(source.x, source.y, e.x, e.y);
      if (d < bestDist) {
        best = e;
        bestDist = d;
      }
    }
    if (!best) return;
    const line = this.add.graphics().setDepth(38).setBlendMode(Phaser.BlendModes.ADD);
    line.lineStyle(2, 0xffe36b, 0.9);
    line.beginPath();
    line.moveTo(source.x, source.y - 8);
    const midX = (source.x + best.x) / 2 + this.rng.range(-10, 10);
    const midY = (source.y + best.y) / 2 + this.rng.range(-10, 10);
    line.lineTo(midX, midY);
    line.lineTo(best.x, best.y - 8);
    line.strokePath();
    this.tweens.add({ targets: line, alpha: 0, duration: 160, onComplete: () => line.destroy() });
    best.takeDamage(power, false, source.x, source.y);
    this.burst(best.x, best.y - 8, 0xffe36b, 8);
  }

  clearEnemyBullets(): void {
    for (const b of this.bullets) {
      if (b.active && b.team === 'enemy') b.deactivate();
    }
    for (const h of this.hazards) h.dispose();
    this.hazards = [];
  }

  setVinePressure(level: number): void {
    this.vineLevel = level;
    this.builder.setVinePressure(level);
  }

  // ---------------- pickups & drops ----------------

  spawnPickup(kind: PickupKind, value: number, x: number, y: number): void {
    const px = Phaser.Math.Clamp(x, ROOM.left + 30, ROOM.right - 30);
    const py = Phaser.Math.Clamp(y, ROOM.top + 34, ROOM.bottom - 24);
    this.pickups.push(new Pickup(this, px, py, kind, value, this));
  }

  private spawnGroundWeapon(weapon: WeaponData, x: number, y: number): GroundWeapon {
    const px = Phaser.Math.Clamp(x, ROOM.left + 70, ROOM.right - 70);
    const py = Phaser.Math.Clamp(y, ROOM.top + 80, ROOM.bottom - 70);
    const color = RARITY_COLORS[weapon.rarity] ?? 0xffffff;
    const pedestal = this.add.image(px, py + 14, 'pedestal').setDepth(15).setScale(1.2);
    const glow = this.add
      .image(px, py, 'glow-soft')
      .setDepth(14)
      .setTint(color)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.55)
      .setAlpha(0.3);
    this.tweens.add({ targets: glow, alpha: 0.48, scale: 0.64, duration: 1000, yoyo: true, repeat: -1 });
    const icon = this.add.image(px, py - 10, weaponSpriteKey(weapon.cat, weapon)).setDepth(16).setRotation(-Math.PI / 2).setScale(0.9);
    const label = this.add
      .text(px, py + 34, weapon.name, {
        fontFamily: FONT_STACK,
        fontSize: '12px',
        color: `#${color.toString(16).padStart(6, '0')}`,
        stroke: '#05070c',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(34);
    const gw: GroundWeapon = { weapon, x: px, y: py, pedestal, glow, icon, label, taken: false };
    this.groundWeapons.push(gw);
    this.interactables.push({
      x: px,
      y: py,
      radius: 62,
      prompt: () => (this.player.weapons.length >= 2 ? `交换 ${gw.weapon.name}` : `拾取 ${gw.weapon.name}`),
      enabled: () => !gw.taken,
      action: () => this.pickupGroundWeapon(gw),
    });
    this.burst(px, py, color, 8);
    return gw;
  }

  private pickupGroundWeapon(gw: GroundWeapon): void {
    if (gw.taken) return;
    const replaced = this.player.takeWeapon(gw.weapon);
    this.audio.play('pickup');
    if (replaced) {
      gw.weapon = replaced;
      this.refreshGroundWeapon(gw);
      this.showMessage(`换下 ${replaced.name}`);
    } else {
      this.destroyGroundWeapon(gw);
      this.showMessage(`获得 ${gw.weapon.name}`);
    }
    this.groundWeapons = this.groundWeapons.filter((g) => !g.taken);
    this.updateInteractables();
    this.saveRun();
  }

  private refreshGroundWeapon(gw: GroundWeapon): void {
    const color = RARITY_COLORS[gw.weapon.rarity] ?? 0xffffff;
    gw.icon.setTexture(weaponSpriteKey(gw.weapon.cat, gw.weapon));
    gw.label.setText(gw.weapon.name).setColor(`#${color.toString(16).padStart(6, '0')}`);
    gw.glow.setTint(color);
    this.burst(gw.x, gw.y, color, 6);
  }

  private destroyGroundWeapon(gw: GroundWeapon): void {
    if (gw.taken) return;
    gw.taken = true;
    for (const obj of [gw.pedestal, gw.glow, gw.icon, gw.label]) {
      this.tweens.killTweensOf(obj);
      if (obj.scene) obj.destroy();
    }
  }

  // ---------------- chest / shop ----------------

  private rollLoot(count: number, rarityBoost = 0): WeaponData[] {
    const layer = this.room.layerIndex ?? 1;
    const exclude = new Set<string>([STARTER_WEAPON.id, ...this.player.weapons.map((w) => w.id)]);
    const picks: WeaponData[] = [];
    const cats = new Set<string>();
    for (let guard = 0; picks.length < count && guard < 48; guard++) {
      const weapon = pickWeaponForLayer(layer, () => this.rng.next(), { exclude, rarityBoost });
      if (picks.length > 0 && cats.has(weapon.cat) && guard < 24) continue;
      exclude.add(weapon.id);
      cats.add(weapon.cat);
      picks.push(weapon);
    }
    if (picks.length > 0 && picks.every((w) => w.rarity === '白')) {
      const better = pickWeaponForLayer(layer, () => this.rng.next(), {
        exclude,
        rarityBoost: rarityBoost + 1.4,
        nonWhiteOnly: true,
        excludeCats: new Set(picks.slice(0, -1).map((w) => w.cat)),
      });
      picks[picks.length - 1] = better;
    }
    return picks;
  }

  private rollChestLoot(): WeaponData[] {
    const layer = this.room.layerIndex ?? 1;
    const floor = this.room.floorIndex ?? 1;
    const exclude = new Set<string>([STARTER_WEAPON.id, ...this.player.weapons.map((w) => w.id)]);
    const cats = new Set<string>();
    const picks: WeaponData[] = [];
    for (let i = 0; i < 3; i++) {
      const weapon = pickChestWeapon(layer, floor, () => this.rng.next(), {
        exclude,
        excludeCats: cats,
      });
      if (picks.some((w) => w.id === weapon.id)) break;
      exclude.add(weapon.id);
      cats.add(weapon.cat);
      picks.push(weapon);
    }
    return picks;
  }

  private spawnChest(): void {
    const x = 480;
    const y = 255;
    const state = { opened: this.openedChests.has(this.room.id) };
    const chest = this.add.image(x, y, state.opened ? 'chest-open' : 'chest-closed').setDepth(16).setScale(1.6);
    const glow = this.add
      .image(x, y - 4, 'glow-gold')
      .setDepth(15)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1)
      .setAlpha(0.35);
    const shadow = this.add.image(x, y + 24, 'shadow').setDepth(14).setScale(1.6, 0.8).setAlpha(0.7);
    this.roomVisuals.push(chest, glow, shadow);
    this.tweens.add({ targets: glow, alpha: 0.55, scale: 1.15, duration: 1000, yoyo: true, repeat: -1 });
    if (!state.opened) this.burst(x, y, 0xe0b85a, 10);

    this.interactables.push({
      x,
      y,
      radius: 76,
      prompt: () => (state.opened ? '宝箱已开启' : '打开宝箱'),
      enabled: () => !state.opened,
      action: () => {
        if (state.opened) return;
        state.opened = true;
        this.openedChests.add(this.room.id);
        chest.setTexture('chest-open');
        this.audio.play('chest');
        this.cameras.main.flash(160, 120, 90, 40);
        this.tweens.add({ targets: chest, y: y - 6, scale: 1.75, duration: 140, yoyo: true });
        this.burst(x, y, 0xe0b85a, 24);
        for (let i = 0; i < 6; i++) {
          this.spawnPickup('gold', 3, x + this.rng.range(-70, 70), y + this.rng.range(-10, 50));
        }
        this.spawnPickup('energy', 25, x - 40, y + 30);
        this.spawnPickup('energy', 25, x + 40, y + 30);
        this.spawnPickup('heart', 1, x, y + 46);
        const loot = this.rollChestLoot();
        const top = loot.reduce<WeaponData | undefined>(
          (best, weapon) =>
            !best || RARITY_ORDER.indexOf(weapon.rarity) > RARITY_ORDER.indexOf(best.rarity)
              ? weapon
              : best,
          undefined,
        );
        const topColor = RARITY_COLORS[top?.rarity ?? '绿'] ?? 0xe0b85a;
        glow.setTint(topColor);
        this.burst(x, y, topColor, 12);
        loot.forEach((w, i) => {
          this.spawnGroundWeapon(w, x - 110 + i * 110, y + 86);
        });
        this.showMessage(`宝箱开启 · 本次最高 ${top?.rarity ?? '绿'}品 · 选择一件战利品`);
        this.updateInteractables();
        this.saveRun();
      },
    });
  }

  private spawnShop(): void {
    const mx = 480;
    const my = 205;
    const merchant = this.add.image(mx, my, 'merchant').setDepth(16).setScale(1.7);
    const glow = this.add
      .image(mx, my, 'glow-gold')
      .setDepth(15)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1)
      .setAlpha(0.22);
    const sign = this.add
      .text(mx, my - 52, '苔 商', {
        fontFamily: FONT_STACK,
        fontSize: '16px',
        color: TXT.gold,
        stroke: '#05070c',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(17);
    this.roomVisuals.push(merchant, glow, sign);
    this.tweens.add({ targets: merchant, y: my - 5, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: glow, alpha: 0.36, duration: 1200, yoyo: true, repeat: -1 });
    const shopRoomId = this.room.id;
    this.time.delayedCall(700, () => {
      if (this.room?.id === shopRoomId) this.speak(mx, my - 34, merchantLine(), TXT.gold);
    });

    this.rollShopStock().forEach((stock, i) => {
      const key = `${this.room.id}:${i}`;
      if (this.soldShop.has(key)) return;
      const x = 290 + i * 78;
      const y = 325;
      const state: ShopState = { sold: false };
      const price = Math.max(1, Math.round(stock.price * this.player.mods.shopPrice));
      const stockMod = stock.kind === 'mod' ? weaponMod(stock.id ?? '') : undefined;
      const color =
        stock.kind === 'weapon'
          ? RARITY_COLORS[WEAPON_BY_ID[stock.id ?? '']?.rarity ?? '白']
          : stock.kind === 'mod'
            ? (stockMod?.color ?? 0x9fe86a)
            : 0xe0b85a;
      const pedestal = this.add.image(x, y + 12, 'pedestal').setDepth(15).setScale(0.92);
      const glow = this.add
        .image(x, y, 'glow-soft')
        .setDepth(14)
        .setTint(color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.42)
        .setAlpha(0.28);
      let icon: Phaser.GameObjects.Image | null = null;
      let chip: Phaser.GameObjects.Rectangle | null = null;
      let glyph: Phaser.GameObjects.Text | null = null;
      let name: string;
      if (stock.kind === 'weapon') {
        const w = WEAPON_BY_ID[stock.id ?? ''];
        name = w?.name ?? stock.id ?? '武器';
        icon = this.add.image(x, y - 14, weaponIconKey(w?.cat ?? '杂类')).setDepth(16).setScale(1.25);
      } else if (stock.kind === 'heal') {
        name = '苔露药剂';
        icon = this.add.image(x, y - 10, 'icon-heart').setDepth(16).setScale(1.4);
      } else if (stock.kind === 'ally') {
        name = '佣兵契约';
        icon = this.add.image(x, y - 8, 'player-0').setDepth(16).setScale(1.35).setTint(0x8fd7ff);
      } else if (stock.kind === 'key') {
        name = '秘库钥匙';
        icon = this.add.image(x, y - 8, 'icon-key').setDepth(16).setScale(1.4);
      } else if (stock.kind === 'mod') {
        name = `符文·${stockMod?.name ?? '未知'}`;
        chip = this.add
          .rectangle(x, y - 10, 22, 22, stockMod?.color ?? 0x9fe86a, 0.92)
          .setStrokeStyle(1, 0x0a130d, 0.9)
          .setDepth(16);
        glyph = this.add
          .text(x, y - 10, stockMod?.glyph ?? '?', {
            fontFamily: FONT_STACK,
            fontSize: '12px',
            color: '#10140c',
          })
          .setOrigin(0.5)
          .setDepth(17);
      } else {
        name = '晶能罐';
        icon = this.add.image(x, y - 10, 'icon-energy').setDepth(16).setScale(1.4);
      }
      const label = this.add
        .text(x, y + 28, `${name}\n${price} 金币`, {
          fontFamily: FONT_STACK,
          fontSize: '10px',
          color: '#e8dfc4',
          align: 'center',
          stroke: '#05070c',
          strokeThickness: 3,
        })
        .setOrigin(0.5, 0)
        .setDepth(34);
      const visuals: Phaser.GameObjects.GameObject[] = [pedestal, glow, label];
      if (icon) visuals.push(icon);
      if (chip) visuals.push(chip);
      if (glyph) visuals.push(glyph);
      this.roomVisuals.push(...visuals);
      this.tweens.add({ targets: glow, alpha: 0.42, duration: 1100, yoyo: true, repeat: -1 });

      this.interactables.push({
        x,
        y,
        radius: 58,
        prompt: () => `${name} · ${price} 金币`,
        enabled: () => !state.sold,
        action: () => {
          if (state.sold) return;
          if (this.player.gold < price) {
            this.audio.play('error');
            this.showMessage('金币不足');
            return;
          }
          if (stock.kind === 'weapon' && this.player.weapons.some((w) => w.id === stock.id)) {
            this.audio.play('error');
            this.showMessage('已持有该武器');
            return;
          }
          if (stock.kind === 'mod' && this.player.getWeaponMods().includes(stock.id ?? '')) {
            this.audio.play('error');
            this.showMessage('该武器已嵌入此符文');
            return;
          }
          if (stock.kind === 'key' && this.player.keys >= 3) {
            this.audio.play('error');
            this.showMessage('钥匙已足够');
            return;
          }
          if (stock.kind === 'heal' && this.player.hp >= this.player.maxHp) {
            this.audio.play('error');
            this.showMessage('生命已满');
            return;
          }
          if (stock.kind === 'energy' && this.player.energy >= this.player.maxEnergy - 1) {
            this.audio.play('error');
            this.showMessage('能量已满');
            return;
          }
          if (stock.kind === 'ally' && this.summonCount() >= this.player.summonCap()) {
            this.audio.play('error');
            this.showMessage('召唤物已达上限');
            return;
          }
          this.player.gold -= price;
          this.player.refreshGoldShield();
          state.sold = true;
          this.soldShop.add(key);
          this.audio.play('buy');
          if (stock.kind === 'weapon') {
            const w = WEAPON_BY_ID[stock.id ?? ''];
            if (w) {
              const replaced = this.player.takeWeapon(w);
              this.showMessage(`购入 ${w.name}`);
              if (replaced) {
                for (const obj of visuals) if (obj.scene) obj.destroy();
                this.spawnGroundWeapon(replaced, x, y + 46);
              }
            }
          } else if (stock.kind === 'mod') {
            const modId = stock.id ?? '';
            const hasRoom = this.player.getWeaponMods().length < this.player.getWeaponModSlots();
            if (hasRoom) this.player.installWeaponMod(modId);
            else this.player.replaceWeaponMod(modId, 0);
            this.showMessage(`购入符文 · ${weaponMod(modId)?.name ?? modId}`);
          } else if (stock.kind === 'key') {
            this.player.addKey(1);
            this.showMessage('购入秘库钥匙');
          } else if (stock.kind === 'heal') {
            this.player.heal(4);
            this.showMessage('饮下苔露 · 生命恢复');
          } else if (stock.kind === 'ally') {
            this.summonAlly('mercenary', 420, 300);
            this.showMessage('佣兵加入 · 随你远征');
          } else {
            this.player.addEnergy(80);
            this.audio.play('pickup');
            this.showMessage('注入晶能 · 能量恢复');
          }
          for (const obj of visuals) {
            this.tweens.killTweensOf(obj);
            if (obj.scene) obj.destroy();
          }
          this.updateInteractables();
          this.saveRun();
        },
      });
    });

    this.buildForgeInteractables();
  }

  private rollShopStock(): ShopStock[] {
    const cached = this.shopStockByRoom.get(this.room.id);
    if (cached) return cached;
    const layer = this.room.layerIndex ?? 1;
    const floor = this.room.floorIndex ?? 1;
    const boost = floor >= 3 ? 1 : 0;
    const rand = (): number => this.rng.next();
    const wA = pickWeaponForLayer(layer, rand, { rarityBoost: boost });
    let wB = pickWeaponForLayer(layer, rand, { rarityBoost: boost });
    for (let tries = 0; tries < 6 && wB.id === wA.id; tries++) {
      wB = pickWeaponForLayer(layer, rand, { rarityBoost: boost });
    }
    const priceFor = (rarity: string): number => {
      const base: Record<string, number> = { 白: 26, 绿: 32, 蓝: 40, 紫: 50, 橙: 64, 红: 78 };
      return base[rarity] ?? 34;
    };
    const mod = rollModChoices(this.rng, 1, [])[0];
    const stock: ShopStock[] = [
      { kind: 'weapon', id: wA.id, price: priceFor(wA.rarity) },
      { kind: 'weapon', id: wB.id, price: priceFor(wB.rarity) },
      { kind: 'heal', price: 20 },
      { kind: 'mod', id: mod?.id, price: 30 + layer * 6 },
      { kind: 'key', price: 16 + layer * 5 },
      this.rng.chance(0.5) ? { kind: 'ally', price: 44 } : { kind: 'energy', price: 14 },
    ];
    this.shopStockByRoom.set(this.room.id, stock);
    return stock;
  }

  private buildForgeInteractables(): void {
    const forgeX = 700;
    const forgeY = 250;
    const forgeGlow = this.add
      .image(forgeX, forgeY, 'glow')
      .setDepth(14)
      .setTint(0xffb56b)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.55)
      .setAlpha(0.24);
    const forgeLabel = this.add
      .text(forgeX, forgeY - 26, '锻 炉', {
        fontFamily: FONT_STACK,
        fontSize: '11px',
        color: '#ffcf8f',
        stroke: '#05070c',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(16);
    const forgeHint = this.add
      .text(forgeX, forgeY + 24, '强化当前武器', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: '#c9b492',
      })
      .setOrigin(0.5)
      .setDepth(16);
    this.roomVisuals.push(forgeGlow, forgeLabel, forgeHint);
    this.tweens.add({ targets: forgeGlow, alpha: 0.4, scale: 0.7, duration: 900, yoyo: true, repeat: -1 });
    this.interactables.push({
      x: forgeX,
      y: forgeY,
      radius: 62,
      prompt: () => {
        const lv = this.player.getWeaponLevel();
        return `锻造 ${this.player.activeWeapon?.name ?? '武器'} +${lv} → +${Math.min(12, lv + 1)} · ${35 + lv * 20} 金币`;
      },
      enabled: () => (this.player.activeWeapon?.level ?? 1) < 12,
      action: () => {
        const lv = this.player.getWeaponLevel();
        const cost = 35 + lv * 20;
        if (this.player.gold < cost) {
          this.audio.play('error');
          this.showMessage('金币不足');
          return;
        }
        this.player.gold -= cost;
        this.player.refreshGoldShield();
        this.player.upgradeWeapon();
        this.audio.play('level_up');
        this.cameras.main.flash(120, 100, 70, 30);
        this.showMessage(`${this.player.activeWeapon?.name ?? '武器'} 强化至 +${this.player.getWeaponLevel()}`);
        this.saveRun();
      },
    });

    const fuseX = 260;
    const fuseY = 250;
    const fuseGlow = this.add
      .image(fuseX, fuseY, 'glow-soft')
      .setDepth(14)
      .setTint(0xb07ee8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.55)
      .setAlpha(0.22);
    const fuseLabel = this.add
      .text(fuseX, fuseY - 26, '融 合', {
        fontFamily: FONT_STACK,
        fontSize: '11px',
        color: '#d8c6ff',
        stroke: '#05070c',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(16);
    const fuseHint = this.add
      .text(fuseX, fuseY + 24, '副武器 → 主武器 +2', {
        fontFamily: FONT_STACK,
        fontSize: '8px',
        color: '#b9a8d0',
      })
      .setOrigin(0.5)
      .setDepth(16);
    this.roomVisuals.push(fuseGlow, fuseLabel, fuseHint);
    this.tweens.add({ targets: fuseGlow, alpha: 0.38, scale: 0.7, duration: 1100, yoyo: true, repeat: -1 });
    this.interactables.push({
      x: fuseX,
      y: fuseY,
      radius: 62,
      prompt: () =>
        this.player.weapons.length < 2
          ? '融合需要两把武器'
          : '融合副武器 · 主武器 +2 · 60 金币',
      enabled: () => this.player.weapons.length >= 2,
      action: () => {
        if (this.player.gold < 60) {
          this.audio.play('error');
          this.showMessage('金币不足');
          return;
        }
        this.player.gold -= 60;
        this.player.refreshGoldShield();
        const result = this.player.fuseOffhand();
        if (!result) {
          this.player.gold += 60;
          this.player.refreshGoldShield();
          return;
        }
        this.audio.play('level_up');
        this.burst(fuseX, fuseY, 0xb07ee8, 22);
        this.cameras.main.flash(140, 90, 60, 130);
        this.showMessage(`${result.from} 融入 ${result.to} · +${result.level}`);
        this.saveRun();
      },
    });
  }

  // ---------------- special event ----------------

  private spawnModChoices(opts: {
    choices: WeaponModDef[];
    xs: number[];
    y: number;
    price: number;
    label: string;
    onDone?: () => void;
  }): void {
    if (opts.choices.length === 0) return;
    const p = this.player;
    const slots = p.getWeaponModSlots();
    const current = p.getWeaponMods();
    const full = slots > 0 && current.length >= slots;
    const replacedName = current[0] ? (weaponMod(current[0])?.name ?? current[0]) : '';
    const priceLabel = opts.price > 0 ? `${opts.price} 金` : '馈赠';
    let done = false;
    const visuals: Phaser.GameObjects.GameObject[] = [];
    const entries: Interactable[] = [];
    const cleanup = (): void => {
      for (const v of visuals) {
        this.tweens.killTweensOf(v);
        if (v.scene) v.destroy();
      }
      this.roomVisuals = this.roomVisuals.filter((v) => !visuals.includes(v));
      this.interactables = this.interactables.filter((i) => !entries.includes(i));
      this.updateInteractables();
    };

    opts.choices.forEach((mod, i) => {
      const x = opts.xs[i] ?? 480;
      const y = opts.y;
      const pedestal = this.add.image(x, y + 18, 'pedestal').setDepth(15).setScale(1.15);
      const glow = this.add
        .image(x, y, 'glow-soft')
        .setDepth(14)
        .setTint(mod.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.55)
        .setAlpha(0.3);
      const chip = this.add
        .rectangle(x, y - 10, 24, 24, mod.color, 0.92)
        .setStrokeStyle(2, 0x0a130d, 0.9)
        .setDepth(16);
      const glyph = this.add
        .text(x, y - 10, mod.glyph, {
          fontFamily: FONT_STACK,
          fontSize: '14px',
          color: '#10140c',
        })
        .setOrigin(0.5)
        .setDepth(17);
      const label = this.add
        .text(x, y + 36, `${mod.name} · ${priceLabel}\n${mod.desc}`, {
          fontFamily: FONT_STACK,
          fontSize: '9px',
          color: TXT.bone,
          align: 'center',
          stroke: '#05070c',
          strokeThickness: 3,
          lineSpacing: 3,
          wordWrap: { width: 190 },
        })
        .setOrigin(0.5, 0)
        .setDepth(34);
      visuals.push(pedestal, glow, chip, glyph, label);
      this.roomVisuals.push(pedestal, glow, chip, glyph, label);
      this.tweens.add({ targets: glow, alpha: 0.46, duration: 900, yoyo: true, repeat: -1, delay: i * 160 });

      const entry: Interactable = {
        x,
        y,
        radius: 62,
        prompt: () =>
          done
            ? ''
            : `${mod.name} · ${mod.desc}${full ? `（覆盖 ${replacedName}）` : ''} [${priceLabel}]`,
        enabled: () => !done,
        action: () => {
          if (done) return;
          if (p.getWeaponMods().includes(mod.id)) {
            this.audio.play('error');
            this.showMessage('该武器已嵌入此改装');
            return;
          }
          if (opts.price > 0 && p.gold < opts.price) {
            this.audio.play('error');
            this.showMessage('金币不足');
            return;
          }
          if (opts.price > 0) {
            p.gold -= opts.price;
            p.refreshGoldShield();
          }
          const hasRoom = p.getWeaponMods().length < p.getWeaponModSlots();
          let msg = `改装完成 · ${mod.name}`;
          if (hasRoom) {
            p.installWeaponMod(mod.id);
          } else {
            const removed = p.replaceWeaponMod(mod.id, 0);
            if (removed) msg = `改装覆盖 · ${weaponMod(removed)?.name ?? removed} → ${mod.name}`;
          }
          done = true;
          this.audio.play('chest');
          this.cameras.main.flash(140, 90, 120, 140);
          this.burst(x, y - 10, mod.color, 20);
          this.showMessage(msg);
          cleanup();
          opts.onDone?.();
          this.saveRun();
        },
      };
      entries.push(entry);
      this.interactables.push(entry);
    });
    this.updateInteractables();
  }

  private modOffersFor(count: number): WeaponModDef[] {
    const cached = this.modOffers.get(this.room.id);
    if (cached) return cached;
    const choices = rollModChoices(this.rng, count, this.player.getWeaponMods());
    this.modOffers.set(this.room.id, choices);
    return choices;
  }

  private spawnTrialReward(): void {
    if (this.openedChests.has(this.room.id)) return;
    const choices = this.modOffersFor(3);
    this.spawnModChoices({
      choices,
      xs: [370, 480, 590],
      y: 360,
      price: 0,
      label: '试炼馈赠',
      onDone: () => {
        this.openedChests.add(this.room.id);
      },
    });
  }

  private spawnWorkshop(): void {
    if (this.openedChests.has(this.room.id)) {
      this.showMessage('工坊已使用 · 改装已嵌入');
      return;
    }
    const title = this.add
      .text(480, 236, '附 魔 工 坊', {
        fontFamily: FONT_STACK,
        fontSize: '18px',
        color: '#bcd8ee',
        stroke: '#05070c',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(16);
    const sub = this.add
      .text(480, 258, '为当前武器嵌入一项改装 · 满槽将覆盖第一项', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: '#8fa8b8',
      })
      .setOrigin(0.5)
      .setDepth(16);
    const flame = this.add
      .image(480, 196, 'glow-soft')
      .setDepth(14)
      .setTint(this.room.theme === 'forge' ? 0xff8a4a : this.room.theme === 'ruin' ? 0x8fd0e8 : 0x9fe86a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.1)
      .setAlpha(0.32);
    this.roomVisuals.push(title, sub, flame);
    this.tweens.add({ targets: flame, alpha: 0.5, scale: 1.3, duration: 1100, yoyo: true, repeat: -1 });
    const price = 24 + (this.room.layerIndex ?? 1) * 8 + (this.room.floorIndex ?? 1) * 2;
    const choices = this.modOffersFor(3);
    this.spawnModChoices({
      choices,
      xs: [370, 480, 590],
      y: 360,
      price,
      label: '附魔工坊',
      onDone: () => {
        this.openedChests.add(this.room.id);
        this.showMessage('工坊冷却 · 本房间改装已完成');
      },
    });
  }

  private spawnVault(): void {
    if (this.openedChests.has(this.room.id)) {
      if (!this.vaultModsClaimed.has(this.room.id)) {
        const gate = this.add.image(480, 250, 'chest-open').setDepth(16).setScale(2);
        this.roomVisuals.push(gate);
        this.spawnVaultMods();
      } else {
        this.showMessage('秘藏库已开启');
      }
      return;
    }
    const gate = this.add.image(480, 250, 'chest-closed').setDepth(16).setScale(2).setTint(0xd9c48f);
    const glow = this.add
      .image(480, 242, 'glow-gold')
      .setDepth(15)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.2)
      .setAlpha(0.34);
    const title = this.add
      .text(480, 300, '秘 藏 库', {
        fontFamily: FONT_STACK,
        fontSize: '18px',
        color: '#e8d9a0',
        stroke: '#05070c',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(16);
    const sub = this.add
      .text(480, 322, '消耗 1 把钥匙 · 精英、试炼与首领可掉落钥匙', {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: '#b5a878',
      })
      .setOrigin(0.5)
      .setDepth(16);
    this.roomVisuals.push(gate, glow, title, sub);
    this.tweens.add({ targets: glow, alpha: 0.5, scale: 1.35, duration: 1000, yoyo: true, repeat: -1 });
    this.interactables.push({
      x: 480,
      y: 250,
      radius: 84,
      prompt: () => (this.player.keys > 0 ? '开启秘藏库 · 消耗 1 把钥匙' : '秘藏库封锁 · 需要 1 把钥匙'),
      enabled: () => true,
      action: () => {
        if (this.player.keys <= 0) {
          this.audio.play('error');
          this.showMessage('缺少钥匙 · 精英、试炼与首领可掉落');
          return;
        }
        this.player.addKey(-1);
        this.openedChests.add(this.room.id);
        gate.setTexture('chest-open').clearTint();
        glow.destroy();
        this.audio.play('chest');
        this.cameras.main.flash(180, 140, 110, 50);
        this.burst(480, 250, 0xf0c34d, 26);
        this.spawnVaultLoot();
        this.updateInteractables();
        this.saveRun();
      },
    });
  }

  private spawnVaultLoot(): void {
    for (let i = 0; i < 5; i++) {
      this.spawnPickup('gold', 4, 480 + this.rng.range(-90, 90), 340 + this.rng.range(-20, 20));
    }
    this.spawnPickup('heart', 2, 420, 330);
    this.spawnPickup('key', 1, 540, 330);
    this.rollLoot(3, 1.6).forEach((w, i) => {
      this.spawnGroundWeapon(w, 370 + i * 110, 330);
    });
    this.spawnVaultMods();
    this.showMessage('秘藏开启 · 武器与改装自选');
  }

  private spawnVaultMods(): void {
    this.spawnModChoices({
      choices: this.modOffersFor(3),
      xs: [370, 480, 590],
      y: 424,
      price: 0,
      label: '秘藏馈赠',
      onDone: () => {
        this.vaultModsClaimed.add(this.room.id);
      },
    });
  }

  private spawnSpecial(): void {
    const used = this.openedChests.has(this.room.id);
    const def = pickSpecialEvent(this.room.id);
    const altar = this.add.image(480, 215, this.room.theme === 'ruin' ? 'altar-tomb' : this.room.theme === 'forge' ? 'altar-forge' : 'altar');
    altar.setDepth(15).setScale(1.35);
    const glow = this.add
      .image(480, 205, this.room.theme === 'ruin' ? 'glow-soft' : 'glow-green')
      .setDepth(14)
      .setTint(this.room.theme === 'ruin' ? 0x8fd0e8 : this.room.theme === 'forge' ? 0xff8a4a : 0xc8ff9a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.1)
      .setAlpha(0.3);
    const title = this.add
      .text(480, 262, def.name, {
        fontFamily: FONT_STACK,
        fontSize: '18px',
        color: TXT.bone,
        stroke: '#05070c',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(16);
    const desc = this.add
      .text(480, 285, def.desc, {
        fontFamily: FONT_STACK,
        fontSize: '9px',
        color: TXT.dim,
        align: 'center',
        wordWrap: { width: 440 },
      })
      .setOrigin(0.5)
      .setDepth(16);
    this.roomVisuals.push(altar, glow, title, desc);
    this.tweens.add({ targets: glow, alpha: 0.46, scale: 1.25, duration: 1100, yoyo: true, repeat: -1 });
    const altarRoomId = this.room.id;
    this.time.delayedCall(520, () => {
      if (this.room?.id === altarRoomId) this.speak(480, 198, altarLine(this.room.theme ?? 'moss'), TXT.cyan);
    });

    if (used) {
      this.showMessage(`${def.name} · 已领取`);
      return;
    }

    def.choices.forEach((choice, i) => {
      const x = 365 + i * 230;
      const y = 355;
      const pedestal = this.add.image(x, y + 18, 'pedestal').setDepth(15).setScale(1.15);
      const cGlow = this.add
        .image(x, y, 'glow-soft')
        .setDepth(14)
        .setTint(i === 0 ? UI.gold : UI.cyan)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.55)
        .setAlpha(0.3);
      const cost =
        choice.gold !== undefined ? `${choice.gold} 金` : choice.hp !== undefined ? `${choice.hp} 生命` : '无代价';
      const label = this.add
        .text(x, y + 34, `${choice.label}\n${choice.desc}\n[${cost}]`, {
          fontFamily: FONT_STACK,
          fontSize: '9px',
          color: TXT.bone,
          align: 'center',
          stroke: '#05070c',
          strokeThickness: 3,
          lineSpacing: 3,
        })
        .setOrigin(0.5, 0)
        .setDepth(34);
      const icon = this.add
        .text(x, y - 6, i === 0 ? '◆' : '◇', {
          fontFamily: FONT_STACK,
          fontSize: '24px',
          color: i === 0 ? TXT.gold : TXT.cyan,
        })
        .setOrigin(0.5)
        .setDepth(16);
      this.roomVisuals.push(pedestal, cGlow, label, icon);
      this.tweens.add({ targets: cGlow, alpha: 0.46, duration: 900, yoyo: true, repeat: -1, delay: i * 180 });
      this.interactables.push({
        x,
        y,
        radius: 62,
        prompt: () => `${choice.label} · ${choice.desc} [${cost}]`,
        enabled: () => !this.openedChests.has(this.room.id),
        action: () => this.applySpecialChoice(def, choice, i),
      });
    });
  }

  private applySpecialChoice(def: SpecialEventDef, choice: EventChoice, index: number): void {
    if (this.openedChests.has(this.room.id)) return;
    const p = this.player;
    if (choice.gold !== undefined && p.gold < choice.gold) {
      this.audio.play('error');
      this.showMessage('金币不足');
      return;
    }
    if (choice.hp !== undefined && p.hp <= choice.hp) {
      this.audio.play('error');
      this.showMessage('生命不足，无法支付');
      return;
    }
    if (choice.effect === 'curse' && p.maxHp <= 1) {
      this.audio.play('error');
      this.showMessage('生命上限无法再降低');
      return;
    }
    if (choice.gold !== undefined) {
      p.gold -= choice.gold;
      p.refreshGoldShield();
    }
    if (choice.hp !== undefined) p.hp = Math.max(1, p.hp - choice.hp);

    switch (choice.effect) {
      case 'heal':
        p.heal(choice.value);
        this.showMessage(`恢复 ${choice.value} 生命`);
        break;
      case 'maxHp':
        p.gainMaxHp(choice.value);
        this.showMessage(`生命上限 +${choice.value}`);
        break;
      case 'maxShield':
        p.gainMaxShield(choice.value);
        this.showMessage(`护盾上限 +${choice.value}`);
        break;
      case 'shieldNow':
        p.gainMaxShield(choice.value);
        p.shield = p.maxShield;
        this.showMessage('护盾已补满');
        break;
      case 'gold':
        p.addGold(choice.value);
        this.showMessage(`金币 +${choice.value}`);
        break;
      case 'upgrade': {
        const levels = Math.max(1, Math.round(choice.value));
        for (let i = 0; i < levels; i++) p.upgradeWeapon();
        this.showMessage(`${p.activeWeapon?.name ?? '武器'} 强化至 +${p.getWeaponLevel()}`);
        break;
      }
      case 'talent': {
        const choices = rollTalentChoices(p.talentState.picks, this.room.layerIndex ?? 1, () => this.rng.next(), 1, (talent) => this.talentPrereqMet(talent.id), (talent) => this.talentWeightFor(talent));
        const talent = choices[0];
        if (talent) {
          p.addTalent(talent.id);
          this.showMessage(`获得天赋 · ${talent.name}`);
        } else {
          p.addGold(40);
          this.showMessage('天赋已满 · 转化为 40 金币');
        }
        break;
      }
      case 'energy':
        if (choice.value >= 999) {
          p.energy = p.maxEnergy;
          this.showMessage('能量完全恢复');
        } else {
          p.gainMaxEnergy(choice.value);
          p.energy = p.maxEnergy;
          this.showMessage(`能量上限 +${choice.value}`);
        }
        break;
      case 'weapon': {
        const boost = choice.value >= 2 ? 2 : this.challengeMods.lootBoost + (this.player.mods.lootBoost > 0 ? 1 : 0);
        const weapon = pickWeaponForLayer(this.room.layerIndex ?? 1, () => this.rng.next(), { rarityBoost: boost });
        const replaced = p.takeWeapon(weapon);
        this.showMessage(`获得 ${weapon.name}`);
        if (replaced) this.spawnGroundWeapon(replaced, 480, 330);
        break;
      }
      case 'curse':
        p.loseMaxHp(1);
        p.addGold(choice.value);
        this.showMessage(`生命上限 -1 · 金币 +${choice.value}`);
        break;
      case 'elite': {
        const eliteKind =
          this.room.theme === 'ruin' ? 'graveAbom' : this.room.theme === 'forge' ? 'magmaBeast' : 'maskElite';
        this.spawnEnemy(eliteKind, 480, 200);
        this.showMessage('试炼开始 · 精英出现');
        this.audio.play('boss_roar');
        break;
      }
    }

    this.openedChests.add(this.room.id);
    this.audio.play('chest');
    this.burst(365 + index * 230, 345, 0xf0c34d, 18);
    this.cameras.main.flash(150, 100, 80, 40);
    this.updateInteractables();
    this.saveRun();
  }

  // ---------------- hud ----------------

  getHudState(): HudState {
    const waves = this.room.waves?.length ?? 1;
    return {
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      shield: this.player.shield,
      maxShield: this.player.maxShield,
      energy: this.player.energy,
      maxEnergy: this.player.maxEnergy,
      level: this.player.level,
      xp: this.player.xp,
      xpNext: this.player.xpNext,
      gold: this.player.gold,
      keys: this.player.keys,
      weapons: this.player.weapons,
      activeSlot: this.player.activeSlot,
      cooldown: this.player.cooldown,
      roomName: this.room.name,
      roomType: this.room.type,
      cleared: this.roomCleared,
      visited: [...this.visitedRooms],
      currentRoom: this.room.id,
      floorKey: this.floor.key,
      floorLabel: this.floor.label,
      floorIndex: this.floor.index,
      floorRoomCount: this.floor.rooms.length,
      doorsOpen: this.builder?.isOpen ?? false,
      enemiesLeft: this.aliveEnemies() + this.waveSpawning,
      wave: Math.max(1, this.waveIndex + 1),
      waveTotal: waves,
      prompt: this.currentPrompt,
      boss:
        this.boss && !this.boss.dead
          ? {
              name: `${this.boss.def.title} · ${this.boss.def.name}`,
              hp: this.boss.hp,
              maxHp: this.boss.maxHp,
              phase: this.boss.phase,
              phaseCount: this.boss.phaseCount,
              shielded: this.boss.shielded,
            }
          : null,
      message: this.message,
      messageAge: (this.time.now - this.messageAt) / 1000,
      autoAim: this.settings.autoAim,
      touch: this.settings.touch,
      skills: {
        active: this.skillRuntime.hud(),
      },
      avatarName: this.runLoadout?.avatar?.name ?? '默认行者',
      avatarId: this.runLoadout?.avatar?.id ?? null,
    };
  }

  getSeedLabel(): string {
    return this.seedLabel;
  }

  getFloorRooms(): RoomDef[] {
    return this.floor?.rooms ?? [];
  }

  getFloorLabel(): string {
    return this.floor?.label ?? '';
  }

  getRunPlan(): RunPlan {
    return this.runPlan;
  }

  getDifficulty(): 'normal' | 'dzt' {
    return this.difficulty;
  }

  getThreat(): number {
    return this.threat;
  }

  getStats(): RunStats {
    return this.stats;
  }

  getPlayer(): Player {
    return this.player;
  }

  // ---------------- host callbacks ----------------

  onPlayerDamaged(amount: number, shieldDamage: number, hpDamage: number, from?: { x: number; y: number }): void {
    this.stats.damageTaken += amount;
    this.events.emit('player-hit', shieldDamage, hpDamage, from ?? null);
  }

  onShieldBroken(): void {
    this.cameras.main.flash(140, 70, 140, 200);
    this.events.emit('shield-broken');
    if (this.player?.mods.shieldBreakShock) {
      this.explodeAt(this.player.x, this.player.y, 120, 20, false);
    }
  }

  onLevelUp(level: number): void {
    this.showMessage(`等级提升 · Lv${level}`);
    this.burst(this.player.x, this.player.y, 0xf0c34d, 18);
    this.events.emit('level-up', level);
    if (level % 2 === 0) this.queueTalentOffer();
  }

  private talentPrereqMet(id: string): boolean {
    const names = this.player.weapons.map((weapon) => weapon.name).join('|');
    const hasMerc = this.allies.some((ally) => ally.kind === 'mercenary' && ally.alive);
    const hasTurret = /炮台|无人机/.test(names);
    const hasTotem = names.includes('图腾');
    switch (id) {
      case 'T21':
        return this.player.weapons.some((weapon) => weapon.cat === '近战');
      case 'T51':
        return hasMerc;
      case 'T52':
        return hasTurret;
      case 'T53':
        return hasMerc || hasTurret || hasTotem;
      case 'T54':
        return hasMerc || hasTurret || hasTotem;
      case 'T55':
        return hasTotem;
      default:
        return true;
    }
  }

  private talentWeightFor(t: TalentDef): number {
    const weapons = this.player.weapons;
    const kinds = new Set(weapons.map((w) => w.kind));
    const elements = new Set(weapons.map((w) => w.element));
    const hasBullet = weapons.some((w) => w.kind !== 'melee' && w.kind !== 'laser');
    const hasLaser = kinds.has('laser');
    const hasMelee = kinds.has('melee');
    const hasCharge = weapons.some((w) => w.chargeable);
    const hasSummon =
      this.summonCount() > 0 ||
      weapons.some((w) => w.pattern === '召唤' || w.pattern === '部署' || /图腾|炮台|无人机/.test(w.name));
    const multi = weapons.length > 1;
    const avgCost = weapons.reduce((sum, w) => sum + w.cost, 0) / Math.max(1, weapons.length);
    const elementCount = [...elements].filter((e) => e !== '物理').length;
    const pick = (cond: boolean, on: number, off: number): number => (cond ? on : off);

    switch (t.id) {
      case 'T12':
      case 'T19':
        return pick(hasBullet || hasLaser, 2.2, 0.25);
      case 'T13':
        return pick(hasBullet, 2, hasLaser ? 0.8 : 0.2);
      case 'T14':
        return pick(hasBullet, 2.4, 0.15);
      case 'T15':
        return pick(hasLaser, 3.5, 0.1);
      case 'T16':
        return pick(hasCharge, 3, 0.15);
      case 'T21':
        return pick(hasMelee, 2.5, 0.1);
      case 'T22':
        return pick(hasMelee, 1.8, 0.9);
      case 'T23':
        return pick(elements.has('火'), 3.2, 0.18);
      case 'T24':
        return pick(elements.has('冰'), 3.2, 0.18);
      case 'T25':
        return pick(elements.has('毒'), 3.2, 0.18);
      case 'T26':
        return pick(elements.has('雷'), 3.2, 0.18);
      case 'T27':
        return pick(elements.has('光'), 3.2, 0.18);
      case 'T28':
        return pick(elements.has('暗'), 3.2, 0.18);
      case 'T29':
        return pick(elements.has('时'), 3.2, 0.18);
      case 'T31':
        return pick(elements.has('火'), 2.4, 0.15);
      case 'T32':
        return pick(elements.has('冰'), 2.4, 0.15);
      case 'T30':
        return pick(elementCount >= 2, 2.6, elementCount === 1 ? 1.6 : 0.35);
      case 'T40':
      case 'T41':
      case 'T62':
        return pick(multi, 2.4, 0.12);
      case 'T33':
      case 'T34':
      case 'T35':
      case 'T36':
      case 'T37':
        return pick(avgCost >= 3.2, 1.9, 0.6);
      case 'T51':
      case 'T52':
      case 'T54':
      case 'T55':
        return pick(hasSummon, 2.6, 0.35);
      case 'T53':
        return pick(hasSummon, 2.2, 0.3);
      case 'T09':
      case 'T10':
      case 'T56':
      case 'T61':
        return pick(this.player.maxHp >= 6, 1.2, 0.9);
      default:
        return 1;
    }
  }

  private queueTalentOffer(): void {
    if (this.player.dead || this.runOver || this.finishing) return;
    if (this.talentPickCount + this.talentOffers >= this.challengeMods.talentLimit) return;
    this.talentOffers++;
    if (!this.talentActive) this.openTalentChoice();
  }

  private openTalentChoice(): void {
    if (this.talentActive || this.talentOffers <= 0 || this.player.dead || this.runOver) return;
    const choices = rollTalentChoices(
      this.player.talentState.picks,
      this.room?.layerIndex ?? 1,
      () => this.rng.next(),
      3,
      (talent) => this.talentPrereqMet(talent.id),
      (talent) => this.talentWeightFor(talent),
    );
    if (choices.length === 0) {
      this.talentOffers = 0;
      return;
    }
    this.talentActive = true;
    this.talentOffers--;
    this.mouseDown = false;
    resetTouchInput();
    this.audio.play('level_up');
    this.scene.pause();
    this.scene.launch('TalentScene', { game: this, choices });
  }

  applyTalentChoice(id: string | null): void {
    if (id) {
      this.player.addTalent(id);
      this.talentPickCount++;
      this.saveRun();
      if (this.scene.isActive('UIScene')) {
        this.events.emit('talent-changed', this.talentPickCount);
      }
    }
    this.talentActive = false;
    if (this.scene.isPaused()) this.scene.resume();
    if (this.talentOffers > 0) {
      this.time.delayedCall(280, () => this.openTalentChoice());
    }
  }

  getTalentPicks(): Record<string, number> {
    return this.player?.talentState.picks ?? {};
  }

  getTalentPickCount(): number {
    return talentPicksCount(this.player?.talentState.picks ?? {});
  }

  getTalentLimit(): number {
    return this.challengeMods.talentLimit;
  }

  getChallengeCount(): number {
    return this.challengeIds.length;
  }

  onWeaponChanged(): void {
    this.events.emit('weapon-changed');
  }

  floatText(x: number, y: number, text: string, color: string, big = false): void {
    if (!this.settings.damageNumbers && DMG_COLORS.has(color)) return;
    if (this.floatCount > 48 && !big) return;
    this.floatCount++;
    const t = this.add
      .text(x, y, text, {
        fontFamily: FONT_STACK,
        fontSize: big ? '20px' : '14px',
        color,
        stroke: '#05070c',
        strokeThickness: 4,
        fontStyle: big ? 'bold' : 'normal',
      })
      .setOrigin(0.5)
      .setDepth(72)
      .setResolution(2)
      .setScale(big ? 1.18 : 0.72);
    this.tweens.add({
      targets: t,
      scaleX: big ? 1 : 1.05,
      scaleY: big ? 1 : 1.05,
      duration: 110,
      ease: 'Back.easeOut',
    });
    this.tweens.add({
      targets: t,
      y: y - (big ? 42 : 26),
      alpha: 0,
      duration: big ? 900 : 650,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.floatCount = Math.max(0, this.floatCount - 1);
        t.destroy();
      },
    });
  }

  burst(x: number, y: number, color: number, count = 8): void {
    const n = Math.min(36, count);
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const dist = this.rng.range(10, count > 16 ? 54 : 30);
      const size = this.rng.range(0.5, 1.25);
      const spark = this.add
        .image(x, y, 'spark')
        .setDepth(60)
        .setTint(color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(size)
        .setAlpha(0.95);
      this.tweens.add({
        targets: spark,
        x: x + Math.cos(a) * dist,
        y: y + Math.sin(a) * dist,
        alpha: 0,
        scale: size * 0.4,
        duration: this.rng.range(240, 520),
        ease: 'Quad.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  addShake(intensity: number, duration: number): void {
    if (!this.settings.shake) return;
    this.cameras.main.shake(duration, intensity);
  }

  triggerHitStop(seconds: number): void {
    this.hitStop = Math.max(this.hitStop, seconds);
  }

  showMessage(text: string): void {
    this.message = text;
    this.messageAt = this.time.now;
  }

  // ---------------- pause / settings ----------------

  pauseGame(): void {
    if (this.finishing) return;
    this.saveRun();
    this.audio.setPaused(true);
    this.mouseDown = false;
    resetTouchInput();
    this.scene.pause();
    this.scene.launch('PauseScene', { game: this });
  }

  resumeFromPause(): void {
    this.audio.setPaused(false);
    this.settings = (this.registry.get('settings') as Settings) ?? this.settings;
    saveSettings(this.settings);
    this.audio.setSettings(this.settings);
    this.mouseDown = false;
    resetTouchInput();
  }

  applySettings(): void {
    saveSettings(this.settings);
    this.audio.setSettings(this.settings);
  }

  forceRestart(): void {
    const difficulty = this.difficulty;
    const threat = this.threat;
    clearRunSave();
    if (this.scene.isActive('UIScene')) this.scene.stop('UIScene');
    this.audio.stopMusic();
    this.scene.stop('PauseScene');
    if (this.scene.isPaused()) this.scene.resume();
    this.scene.restart({ difficulty, threat, seed: Math.floor(Math.random() * 0x7fffffff), challengeIds: this.challengeIds });
  }

  quitToLobby(): void {
    this.saveRun();
    if (this.scene.isActive('UIScene')) this.scene.stop('UIScene');
    this.scene.stop('PauseScene');
    this.audio.stopMusic();
    if (this.scene.isPaused()) this.scene.resume();
    this.scene.start('LobbyScene');
  }
}