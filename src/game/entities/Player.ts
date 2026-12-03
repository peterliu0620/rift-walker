import Phaser from 'phaser';
import { PLAYER_BASE } from '../constants';
import type { TalentMods, TalentState, WeaponData } from '../types';
import type { InputFrame } from '../core/input';
import type { AudioSystem } from '../core/audio';
import type { Settings } from '../core/settings';
import { weaponSpriteKey } from '../art';
import { meleeProfile } from '../data/melee';
import { aggregateTalents, emptyTalentMods, TALENT_BY_ID } from '../data/talents';
import type { ChallengeMods } from '../data/challenges';
import { weaponTraits } from '../data/weaponSpecial';
import {
  installMod,
  mergeMods,
  modBounce,
  modDamageMult,
  modFireRateMult,
  modPellets,
  modPierce,
  modSlotsFor,
  replaceMod,
  weaponMods,
} from '../data/mods';

export interface PlayerHost {
  audio: AudioSystem;
  settings: Settings;
  fireWeapon(weapon: WeaponData, angle: number, charged: number): void;
  meleeWeapon(weapon: WeaponData, angle: number, combo: number): void;
  laserWeapon(weapon: WeaponData, angle: number): void;
  deployWeapon(weapon: WeaponData, angle: number): boolean;
  nearestEnemy(x: number, y: number, maxDist: number): { x: number; y: number } | null;
  nearbyEnemyCount(x: number, y: number, radius: number): number;
  summonCount(): number;
  onPlayerDamaged(amount: number, shieldDamage: number, hpDamage: number, from?: { x: number; y: number }): void;
  onShieldBroken(): void;
  onLevelUp(level: number): void;
  onWeaponChanged(): void;
  floatText(x: number, y: number, text: string, color: string, big?: boolean): void;
  addShake(intensity: number, duration: number): void;
  showMessage(text: string): void;
}

interface BurstState {
  remaining: number;
  timer: number;
  angle: number;
  melee?: boolean;
  step?: number;
}

const XP_BASE = 100;

const MELEE_TINT: Record<string, number> = {
  'W07-002': 0xc8f0ff,
  'W07-003': 0xf0c46a,
  'W07-004': 0xd8a05a,
  'W07-013': 0xc8e8ff,
  'W07-015': 0xc9a8ff,
  'W07-019': 0xfff0c0,
  'W07-021': 0x6ac8ff,
  'W07-022': 0xf0d060,
  'W07-026': 0xe8fff0,
};

export class Player extends Phaser.Physics.Arcade.Sprite {
  hp = PLAYER_BASE.maxHp;
  maxHp = PLAYER_BASE.maxHp;
  shield = PLAYER_BASE.maxShield;
  maxShield = PLAYER_BASE.maxShield;
  energy = PLAYER_BASE.maxEnergy;
  maxEnergy = PLAYER_BASE.maxEnergy;
  gold = 20;
  keys = 0;
  level = 1;
  xp = 0;
  xpNext = XP_BASE;
  weapons: WeaponData[] = [];
  activeSlot = 0;
  cooldown = 0;
  charge = 0;
  dead = false;
  readonly host: PlayerHost;
  talentState: TalentState = { picks: {}, mods: emptyTalentMods() };
  roomsClearedThisLayer = 0;

  private weaponSprite: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private outline: Phaser.GameObjects.Image;
  private shieldGlow: Phaser.GameObjects.Image;
  private chargeBar: Phaser.GameObjects.Graphics;
  private aimAngle = 0;
  private invuln = 0;
  private shieldDelay = 0;
  private walkTime = 0;
  private firingWasDown = false;
  private burst: BurstState | null = null;
  private swingT = 0;
  private swingDur = 0.16;
  private swingArc = 1.9;
  private swingDir = 1;
  private swingLunge = 2;
  private energyDeniedAt = 0;
  private knockX = 0;
  private knockY = 0;
  private chargeGlow: Phaser.GameObjects.Image;
  private switchBuff = 0;
  private lowHpSaveUsed = false;
  private shotCounter = 0;
  private challenge: Partial<ChallengeMods> = {};
  private goldShieldBonus = 0;
  private bonusMaxHp = 0;
  private bonusMaxShield = 0;
  private bonusMaxEnergy = 0;
  private killHasteTimer = 0;
  private hurtHasteTimer = 0;
  private weaponHold = 0;
  private rootTimer = 0;
  private shieldCurseTimer = 0;
  private hurtTimer = 0;
  private recoilTimer = 0;
  private dustTimer = 0;
  private baseTexture = 'player';
  private hasteTimer = 0;
  private hasteMult = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, host: PlayerHost, baseTexture = 'player') {
    super(scene, x, y, `${baseTexture}-0`);
    this.baseTexture = baseTexture;
    this.host = host;
    this.setDepth(30);
    this.setOrigin(0.5, 0.5);
    this.setScale(0.8);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(12, 12, 18);
    body.setCollideWorldBounds(true);
    body.setDrag(0, 0);

    this.shadow = scene.add.image(x, y + 20, 'shadow').setDepth(8).setScale(0.9, 0.72).setAlpha(0.8);
    this.outline = scene.add.image(x, y, `${baseTexture}-0`).setDepth(29).setTint(0x03110d).setAlpha(0.7).setScale(0.912);
    this.shieldGlow = scene.add
      .image(x, y, 'glow-soft')
      .setDepth(9)
      .setTint(0x6cc9e8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.62)
      .setAlpha(0);
    this.chargeGlow = scene.add
      .image(x, y - 8, 'glow')
      .setDepth(29)
      .setTint(0x8fe15b)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.3)
      .setAlpha(0);
    this.weaponSprite = scene.add.image(x + 13, y, 'wp-pistol').setDepth(32).setOrigin(0.18, 0.5);
    this.chargeBar = scene.add.graphics().setDepth(120);
  }

  get activeWeapon(): WeaponData {
    return this.weapons[this.activeSlot];
  }

  get mods(): TalentMods {
    return this.talentState.mods;
  }

  get pickupRangeMult(): number {
    return (this.mods.pickupRange ?? 1) * (this.challenge.playerPickupRange ?? 1);
  }

  talentStacks(id: string): number {
    return this.talentState.picks[id] ?? 0;
  }

  summonCap(): number {
    return 2 + this.talentStacks('T53');
  }

  summonDamageMult(kind: 'mercenary' | 'turret' | 'totem'): number {
    if (kind === 'mercenary') return 1 + this.talentStacks('T51') * 0.3;
    if (kind === 'turret') return 1 + this.talentStacks('T52') * 0.3;
    return 1 + this.talentStacks('T55') * 0.2;
  }

  summonHpMult(kind: 'mercenary' | 'turret' | 'totem'): number {
    return kind === 'mercenary' ? 1 + this.talentStacks('T51') * 0.3 : 1;
  }

  summonDurationMult(kind: 'mercenary' | 'turret' | 'totem'): number {
    if (kind === 'turret') return 1 + this.talentStacks('T52') * 0.2;
    if (kind === 'totem') return 1 + this.talentStacks('T55') * 0.2;
    return 1;
  }

  summonRangeMult(kind: 'mercenary' | 'turret' | 'totem'): number {
    return kind === 'totem' ? 1 + this.talentStacks('T55') * 0.3 : 1;
  }

  summonsExplode(): boolean {
    return this.talentStacks('T54') > 0;
  }

  addTalent(id: string): void {
    const def = TALENT_BY_ID[id];
    if (!def) return;
    const current = this.talentState.picks[id] ?? 0;
    if (current >= def.max) return;
    this.talentState.picks[id] = current + 1;
    this.refreshTalents();
    this.host.floatText(this.x, this.y - 52, `天赋 · ${def.name}`, '#b07ee8', true);
    this.host.audio.play('level_up');
  }

  applyChallenge(mods: ChallengeMods): void {
    this.challenge = mods;
    this.refreshTalents();
    this.shield = Math.min(this.shield, this.maxShield);
  }

  private baseMaxHp(): number {
    return Math.max(1, PLAYER_BASE.maxHp + (this.challenge.playerMaxHp ?? 0));
  }

  private baseMaxShield(): number {
    return Math.max(0, PLAYER_BASE.maxShield + (this.challenge.playerShield ?? 0));
  }

  refreshTalents(): void {
    const oldMaxHp = this.maxHp;
    const oldMaxShield = this.maxShield;
    const oldMaxEnergy = this.maxEnergy;
    this.talentState.mods = aggregateTalents(this.talentState.picks);
    this.maxHp = Math.max(1, this.baseMaxHp() + this.mods.maxHp + this.bonusMaxHp);
    this.maxShield = Math.max(
      0,
      this.baseMaxShield() + this.mods.maxShield + this.goldShieldBonus + this.bonusMaxShield,
    );
    this.refreshGoldShield();
    this.maxEnergy = Math.max(60, PLAYER_BASE.maxEnergy + this.mods.maxEnergy + this.bonusMaxEnergy);
    this.hp = Phaser.Math.Clamp(this.hp + (this.maxHp - oldMaxHp), 1, this.maxHp);
    this.shield = Phaser.Math.Clamp(this.shield + (this.maxShield - oldMaxShield), 0, this.maxShield);
    this.energy = Phaser.Math.Clamp(this.energy + (this.maxEnergy - oldMaxEnergy), 0, this.maxEnergy);
  }

  restoreTalentState(picks: Record<string, number>): void {
    this.talentState.picks = { ...picks };
    this.maxHp = this.baseMaxHp();
    this.maxShield = this.baseMaxShield();
    this.maxEnergy = PLAYER_BASE.maxEnergy;
    this.hp = this.maxHp;
    this.shield = this.maxShield;
    this.energy = this.maxEnergy;
    this.refreshTalents();
  }

  restoreBonuses(hp: number, shield: number, energy: number): void {
    this.bonusMaxHp = hp;
    this.bonusMaxShield = shield;
    this.bonusMaxEnergy = energy;
    this.refreshTalents();
  }

  get bonusStats(): { maxHp: number; maxShield: number; maxEnergy: number } {
    return { maxHp: this.bonusMaxHp, maxShield: this.bonusMaxShield, maxEnergy: this.bonusMaxEnergy };
  }

  gainMaxHp(amount: number): void {
    if (amount <= 0) return;
    this.bonusMaxHp += amount;
    this.maxHp = Math.max(1, this.maxHp + amount);
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  gainMaxShield(amount: number): void {
    if (amount <= 0) return;
    this.bonusMaxShield += amount;
    this.maxShield = Math.max(0, this.maxShield + amount);
    this.shield = Math.min(this.maxShield, this.shield + amount);
  }

  gainMaxEnergy(amount: number): void {
    if (amount <= 0) return;
    this.bonusMaxEnergy += amount;
    this.maxEnergy = Math.max(60, this.maxEnergy + amount);
    this.energy = Math.min(this.maxEnergy, this.energy + amount);
  }

  loseMaxHp(amount: number): number {
    const lost = Math.min(Math.max(0, amount), Math.max(0, this.maxHp - 1));
    if (lost <= 0) return 0;
    this.bonusMaxHp -= lost;
    this.maxHp -= lost;
    this.hp = Math.min(this.hp, this.maxHp);
    return lost;
  }

  onLayerStarted(): void {
    this.roomsClearedThisLayer = 0;
    this.lowHpSaveUsed = false;
  }

  onRoomCleared(): void {
    this.roomsClearedThisLayer++;
  }

  canHeal(): boolean {
    return !this.mods.noHeal;
  }

  getWeaponLevel(weapon = this.activeWeapon): number {
    return weapon?.level ?? 1;
  }

  getWeaponModSlots(weapon = this.activeWeapon): number {
    return modSlotsFor(weapon);
  }

  getWeaponMods(weapon = this.activeWeapon): string[] {
    return weaponMods(weapon);
  }

  installWeaponMod(id: string, weapon = this.activeWeapon): boolean {
    if (!weapon) return false;
    const ok = installMod(weapon, id);
    if (ok) {
      this.host.onWeaponChanged();
      this.host.audio.play('buy');
    }
    return ok;
  }

  replaceWeaponMod(id: string, slotIndex: number, weapon = this.activeWeapon): string | null {
    if (!weapon) return null;
    const removed = replaceMod(weapon, id, slotIndex);
    if (removed) {
      this.host.onWeaponChanged();
      this.host.audio.play('buy');
    }
    return removed;
  }

  upgradeWeapon(weapon = this.activeWeapon): number {
    if (!weapon) return 0;
    weapon.level = Math.min(12, (weapon.level ?? 1) + 1);
    this.updateWeaponSprite();
    this.host.onWeaponChanged();
    return weapon.level;
  }

  fuseOffhand(): { from: string; to: string; level: number } | null {
    if (this.weapons.length < 2) return null;
    const index = (this.activeSlot + 1) % this.weapons.length;
    const off = this.weapons[index];
    const active = this.activeWeapon;
    if (!off || !active) return null;
    const result = { from: off.name, to: active.name, level: Math.min(12, (active.level ?? 1) + 2) };
    active.level = result.level;
    mergeMods(active, off);
    this.weapons.splice(index, 1);
    this.activeSlot = Math.max(0, this.weapons.indexOf(active));
    this.updateWeaponSprite();
    this.host.onWeaponChanged();
    return result;
  }

  critChance(weapon: WeaponData): number {
    return Math.min(0.75, (weapon.crit + 5) / 100 + this.mods.crit + (this.challenge.playerCrit ?? 0));
  }

  critMultiplier(weapon: WeaponData): number {
    return PLAYER_BASE.critMult + this.mods.critMult + (weapon.rarity === '红' ? 0.15 : 0);
  }

  fireInterval(weapon: WeaponData): number {
    const holdBonus = weapon.pattern === '持续' ? 1 + Math.min(0.15, this.weaponHold * 0.03) : 1;
    const traits = weaponTraits(weapon);
    const lowHpBonus = traits.lowHpSpeed > 0 && this.hp / this.maxHp < 0.35 ? 1 + traits.lowHpSpeed : 1;
    return 1 / Math.max(0.2, weapon.rate * this.mods.fireRate * holdBonus * lowHpBonus * modFireRateMult(weapon) * (this.challenge.playerFireRate ?? 1));
  }

  pelletsFor(weapon: WeaponData): number {
    return Math.max(1, weapon.pellets + this.mods.pellets + modPellets(weapon));
  }

  pierceFor(weapon: WeaponData): number {
    const pierce = (weapon.pierce ?? 0) + this.mods.pierce + modPierce(weapon);
    return pierce + ((weapon.level ?? 1) >= 4 ? 1 : 0);
  }

  bounceFor(weapon: WeaponData): number {
    return (weapon.bounce ?? 0) + this.mods.bounce + modBounce(weapon);
  }

  energyCostFor(weapon: WeaponData): number {
    return weapon.cost * this.mods.energyCost;
  }

  damageMultiplier(weapon: WeaponData, targetX?: number, targetY?: number): number {
    let mult = this.mods.damage * modDamageMult(weapon);
    const level = weapon.level ?? 1;
    mult *= 1 + (level - 1) * 0.12;
    if (this.switchBuff > 0) mult *= 1 + this.mods.switchDamage;
    if (this.mods.nearEnemyDamage > 0 && this.host.nearbyEnemyCount(this.x, this.y, 180) >= 2) {
      mult *= 1 + this.mods.nearEnemyDamage;
    }
    if (this.mods.soloDamage > 0 && this.host.summonCount() === 0) mult *= 1 + this.mods.soloDamage;
    if (this.mods.lowHpDamage > 0 && this.hp / this.maxHp < 0.3) mult *= 1 + this.mods.lowHpDamage;
    if (weapon.pattern === '光环') mult *= 1.08;
    if (this.mods.slowStart) {
      const bonus = Math.min(0.2, Math.max(-0.1, -0.1 + this.roomsClearedThisLayer * 0.02));
      mult *= 1 + bonus;
    }
    if (this.mods.backstab > 0 && targetX !== undefined && targetY !== undefined) {
      const facing = Math.atan2(targetY - this.y, targetX - this.x);
      if (Math.abs(Phaser.Math.Angle.Wrap(facing - this.aimAngle)) > Math.PI * 0.6) {
        mult *= 1 + this.mods.backstab;
      }
    }
    const traits = weaponTraits(weapon);
    if (traits.closeDamage > 0 && targetX !== undefined && targetY !== undefined) {
      if (Phaser.Math.Distance.Between(this.x, this.y, targetX, targetY) <= 170) mult *= 1 + traits.closeDamage;
    }
    if (traits.highEnergyDamage > 0 && this.energy >= this.maxEnergy * 0.8) mult *= 1 + traits.highEnergyDamage;
    if (traits.shieldActiveDamage > 0 && this.shield > 0.5) mult *= 1 + traits.shieldActiveDamage;
    if (traits.chargeDamage > 0 && this.charge > 0.2) mult *= 1 + traits.chargeDamage;
    if (traits.movingLaserDamage > 0 && weapon.kind === 'laser') {
      const body = this.body as Phaser.Physics.Arcade.Body;
      if (Math.hypot(body.velocity.x, body.velocity.y) > 24) mult *= 1 + traits.movingLaserDamage;
    }
    mult *= 1 + (this.mods.elementDamage[weapon.element] ?? 0);
    if (weapon.kind === 'laser') mult *= this.mods.laserDamage;
    mult *= this.challenge.playerDamage ?? 1;
    return mult;
  }

  getSwitchBuffTime(): number {
    return this.switchBuff;
  }

  equipStarter(weapon: WeaponData): void {
    this.weapons = [{ ...weapon, level: weapon.level ?? 1, mods: [...(weapon.mods ?? [])] }];
    this.activeSlot = 0;
    this.updateWeaponSprite();
  }

  takeWeapon(weapon: WeaponData): WeaponData | null {
    const incoming = { ...weapon, level: weapon.level ?? 1, mods: [...(weapon.mods ?? [])] };
    if (this.weapons.length < 2) {
      this.weapons.push(incoming);
      this.activeSlot = this.weapons.length - 1;
      this.updateWeaponSprite();
      this.host.onWeaponChanged();
      return null;
    }
    const old = this.weapons[this.activeSlot];
    this.weapons[this.activeSlot] = incoming;
    this.updateWeaponSprite();
    this.host.onWeaponChanged();
    return old;
  }

  switchWeapon(): void {
    if (this.weapons.length < 2) return;
    this.activeSlot = (this.activeSlot + 1) % this.weapons.length;
    this.cooldown = Math.max(this.cooldown, Math.max(0.1, 0.16 * this.mods.switchSpeed));
    this.charge = 0;
    this.weaponHold = 0;
    this.switchBuff = this.mods.switchDamage > 0 ? 3 : 0;
    this.updateWeaponSprite();
    this.host.audio.play('ui');
    this.host.onWeaponChanged();
  }

  selectWeapon(index: number): void {
    if (index < 0 || index >= this.weapons.length || index === this.activeSlot) return;
    this.activeSlot = index;
    this.cooldown = Math.max(this.cooldown, Math.max(0.1, 0.16 * this.mods.switchSpeed));
    this.charge = 0;
    this.weaponHold = 0;
    this.switchBuff = this.mods.switchDamage > 0 ? 3 : 0;
    this.updateWeaponSprite();
    this.host.audio.play('ui');
    this.host.onWeaponChanged();
  }

  getAimAngle(): number {
    return this.aimAngle;
  }

  get isCharging(): boolean {
    return this.charge > 0.03;
  }

  get chargeRatio(): number {
    return Math.min(1, this.charge);
  }

  get invulnTime(): number {
    return this.invuln;
  }

  update(dt: number, frame: InputFrame): void {
    if (this.dead) return;

    this.cooldown = Math.max(0, this.cooldown - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.shieldDelay = Math.max(0, this.shieldDelay - dt);
    this.switchBuff = Math.max(0, this.switchBuff - dt);
    this.killHasteTimer = Math.max(0, this.killHasteTimer - dt);
    this.hurtHasteTimer = Math.max(0, this.hurtHasteTimer - dt);
    this.rootTimer = Math.max(0, this.rootTimer - dt);
    this.shieldCurseTimer = Math.max(0, this.shieldCurseTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.recoilTimer = Math.max(0, this.recoilTimer - dt);
    if (frame.firing && this.activeWeapon?.pattern === '持续') {
      this.weaponHold = Math.min(5, this.weaponHold + dt);
    } else {
      this.weaponHold = Math.max(0, this.weaponHold - dt * 2.5);
    }

    // movement
    let mx = frame.moveX;
    let my = frame.moveY;
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    let speed = PLAYER_BASE.speed * this.mods.moveSpeed * (this.challenge.playerMove ?? 1);
    if (this.activeWeapon?.pattern === '光环') speed *= 1.05;
    if (this.killHasteTimer > 0) speed *= 1.2;
    if (this.hurtHasteTimer > 0) speed *= 1.3;
    if (this.hasteTimer > 0) speed *= this.hasteMult;
    if (this.activeWeapon?.kind === 'bow' && this.charge > 0.05) speed *= 0.55;
    if (this.slowFactor < 1) speed *= this.slowFactor;
    if (this.rootTimer > 0) speed = 0;
    this.slowFactor = Math.min(1, this.slowFactor + dt * 1.8);

    this.knockX *= Math.pow(0.0025, dt);
    this.knockY *= Math.pow(0.0025, dt);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(mx * speed + this.knockX, my * speed + this.knockY);

    if (this.hasteTimer > 0) this.hasteTimer = Math.max(0, this.hasteTimer - dt);
    if (mag > 0.05) {
      this.walkTime += dt;
      this.setTexture(Math.floor(this.walkTime * 7) % 2 === 0 ? `${this.baseTexture}-0` : `${this.baseTexture}-1`);
    } else {
      this.walkTime = 0;
      this.setTexture(`${this.baseTexture}-0`);
    }

    // aim
    if (frame.autoAim) {
      const target = this.host.nearestEnemy(this.x, this.y, 700);
      if (target) {
        this.aimAngle = Math.atan2(target.y - this.y, target.x - this.x);
      } else if (Math.abs(frame.aimX) + Math.abs(frame.aimY) > 0.05) {
        this.aimAngle = Math.atan2(frame.aimY, frame.aimX);
      }
    } else if (Math.abs(frame.aimX) + Math.abs(frame.aimY) > 0.05) {
      this.aimAngle = Math.atan2(frame.aimY, frame.aimX);
    }

    this.setFlipX(Math.cos(this.aimAngle) < 0);

    // shield regeneration
    if (this.shieldDelay <= 0 && this.shield < this.maxShield) {
      this.shield = Math.min(
        this.maxShield,
        this.shield +
          PLAYER_BASE.shieldRegen *
            this.mods.shieldRegen *
            (this.challenge.playerShieldRegen ?? 1) *
            (this.shieldCurseTimer > 0 ? 0.35 : 1) *
            dt,
      );
    }
    this.energy = Math.min(
      this.maxEnergy,
      this.energy + (PLAYER_BASE.energyRegen + this.mods.energyRegen) * (this.challenge.playerEnergyRegen ?? 1) * dt,
    );

    // weapon logic
    const weapon = this.activeWeapon;
    if (weapon) {
      if (frame.switchWeapon) this.switchWeapon();
      if (weapon.kind === 'bow') {
        this.updateBow(weapon, dt, frame);
      } else {
        this.updateAutoWeapon(weapon, dt, frame);
      }
    }

    if (this.burst) {
      this.burst.timer -= dt;
      if (this.burst.timer <= 0) {
        const step = this.burst.melee ? (this.burst.step ?? 0) : 0;
        const tilt = this.burst.melee ? [-0.15, 0.17, 0][Math.min(2, step)] : 0;
        this.fireSingle(this.burst.angle + tilt, 0, step);
        if (this.burst.melee) this.burst.step = step + 1;
        this.burst.remaining--;
        this.burst.timer = weapon?.burstGap ?? 0.07;
        if (this.burst.remaining <= 0) this.burst = null;
      }
    }

    this.firingWasDown = frame.firing;

    // visuals
    const now = this.scene.time.now;
    const moving = Math.hypot(body.velocity.x, body.velocity.y) > 24;
    const t = now / 1000;
    const low = this.hp / this.maxHp < 0.3 && !moving;
    const breath = Math.sin(t * (low ? 7.4 : 4.2)) * (low ? 0.022 : 0.014);
    const hurt = this.hurtTimer > 0 ? this.hurtTimer / 0.18 : 0;
    const recoil = this.recoilTimer > 0 ? this.recoilTimer / 0.1 : 0;
    const sx = 0.8 * (1 + hurt * 0.13 - breath * 0.5);
    const sy = 0.8 * (1 - hurt * 0.16 + breath);
    this.setScale(sx, sy);
    const lean = (moving ? Math.sin(this.walkTime * 20) * 2.4 : low ? Math.sin(t * 6.2) * 0.8 : 0) - Math.cos(this.aimAngle) * recoil * 3;
    this.setAngle(lean);
    if (moving) {
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.26;
        this.spawnDust(body.velocity.x, body.velocity.y);
      }
    } else {
      this.dustTimer = 0.1;
    }
    const bob = Math.sin(now / 190) * 1.2;
    this.shadow.setPosition(this.x, this.y + 20).setAlpha(this.dead ? 0 : 0.8).setScale(0.9, 0.72);
    this.outline
      .setPosition(this.x, this.y)
      .setTexture(this.texture.key)
      .setFlipX(this.flipX)
      .setRotation(this.rotation)
      .setScale(sx * 1.14, sy * 1.14)
      .setAlpha(this.dead ? 0 : 0.55);
    this.shieldGlow
      .setPosition(this.x, this.y)
      .setAlpha(this.shield > 0.05 ? 0.10 + Math.sin(this.scene.time.now / 260) * 0.025 : 0);
    this.chargeGlow
      .setPosition(this.x, this.y - 8)
      .setAlpha(this.charge > 0.05 ? 0.18 + this.charge * 0.28 : 0)
      .setScale(0.2 + this.charge * 0.42);
    let swingOffset = 0;
    let lunge = 0;
    if (this.swingT > 0) {
      this.swingT = Math.max(0, this.swingT - dt);
      if (this.swingT > 0) {
        const prog = 1 - this.swingT / this.swingDur;
        const sweep = prog < 0.7 ? prog / 0.7 : 1 - (prog - 0.7) / 0.3;
        swingOffset = this.swingDir * (sweep * this.swingArc - this.swingArc / 2);
        if (prog >= 0.7) swingOffset = this.swingDir * (this.swingArc / 2) * sweep;
        lunge = Math.sin(prog * Math.PI) * this.swingLunge;
      }
    }
    const wOff = (this.activeWeapon?.kind === 'melee' ? 12 : 13) + lunge;
    this.weaponSprite
      .setPosition(
        this.x + Math.cos(this.aimAngle) * wOff + this.walkOffsetX(),
        this.y + Math.sin(this.aimAngle) * wOff + bob + this.walkOffsetY(),
      )
      .setRotation(this.aimAngle + swingOffset)
      .setFlipY(Math.cos(this.aimAngle) < -0.06)
      .setAlpha(this.dead ? 0 : 1);
    this.setAlpha(this.invuln > 0 && Math.floor(this.scene.time.now / 70) % 2 === 0 ? 0.45 : 1);

    this.drawChargeBar();
  }

  private slowFactor = 1;

  private spawnDust(vx: number, vy: number): void {
    const magnitude = Math.hypot(vx, vy) || 1;
    const img = this.scene.add
      .image(this.x - (vx / magnitude) * 8, this.y + 17, 'smoke')
      .setDepth(9)
      .setTint(0xb9c4a8)
      .setAlpha(0.4)
      .setScale(0.26);
    this.scene.tweens.add({
      targets: img,
      alpha: 0,
      scale: 0.48,
      y: img.y - 5,
      duration: 300,
      onComplete: () => img.destroy(),
    });
  }

  private walkOffsetX(): number {
    if ((this.body as Phaser.Physics.Arcade.Body).velocity.x === 0) return 0;
    return Math.sin(this.walkTime * 20) * 0.8;
  }

  private walkOffsetY(): number {
    if ((this.body as Phaser.Physics.Arcade.Body).velocity.y === 0) return 0;
    return Math.abs(Math.sin(this.walkTime * 20)) * -1;
  }

  private updateAutoWeapon(weapon: WeaponData, dt: number, frame: InputFrame): void {
    if (weapon.chargeable && weapon.pattern === '蓄力') {
      if (frame.firing) {
        this.charge = Math.min(1, this.charge + dt * this.mods.chargeSpeed * 1.35);
        return;
      }
      if ((this.firingWasDown || frame.fireReleased) && this.charge > 0.12 && this.cooldown <= 0) {
        if (!this.spendEnergy(this.energyCostFor(weapon))) {
          this.charge = 0;
          return;
        }
        this.cooldown = this.fireInterval(weapon);
        const charged = this.charge;
        this.charge = 0;
        this.fireSingle(this.aimAngle, charged);
        return;
      }
      this.charge = 0;
      return;
    }
    if (!frame.firing) return;
    if (this.burst) return;
    if (this.cooldown > 0) return;
    const meleeBurst = weapon.kind === 'melee' && (weapon.burst ?? 1) > 1;
    if (weapon.kind === 'burst' || meleeBurst) {
      if (!this.spendEnergy(this.energyCostFor(weapon))) return;
      this.cooldown = this.fireInterval(weapon);
      this.burst = {
        remaining: Math.max(1, (weapon.burst ?? 3) - 1),
        timer: weapon.burstGap ?? 0.07,
        angle: this.aimAngle,
        melee: meleeBurst,
        step: 0,
      };
      this.fireSingle(this.aimAngle, 0, 0);
      return;
    }
    if (!this.spendEnergy(this.energyCostFor(weapon))) return;
    this.cooldown = this.fireInterval(weapon);
    this.fireSingle(this.aimAngle, 0);
  }

  private updateBow(weapon: WeaponData, dt: number, frame: InputFrame): void {
    if (frame.firing) {
      this.charge = Math.min(1, this.charge + (dt * this.mods.chargeSpeed) / 1.1);
      this.firingWasDown = true;
      return;
    }
    if (this.firingWasDown || frame.fireReleased) {
      const charged = this.charge;
      this.charge = 0;
      if (charged > 0.12 && this.cooldown <= 0) {
        if (!this.spendEnergy(this.energyCostFor(weapon))) return;
        this.cooldown = this.fireInterval(weapon);
        this.fireSingle(this.aimAngle, charged);
      }
    }
  }

  private fireSingle(angle: number, charged: number, combo = 0): void {
    const weapon = this.activeWeapon;
    if (!weapon) return;
    this.host.audio.play(this.weaponSfx(weapon), 0.93 + Math.random() * 0.16);
    let kick = weapon.kind === 'cannon' ? 42 : 6;
    if (weapon.kind === 'melee') {
      const shape = meleeProfile(weapon).shape;
      kick = shape === 'slam' ? 15 : shape === 'thrust' ? 10 : shape === 'shield' ? 7 : 4;
      this.host.meleeWeapon(weapon, angle, combo);
      this.startSwing(weapon, combo);
    } else if (weapon.kind === 'laser') {
      this.host.laserWeapon(weapon, angle);
    } else if (this.host.deployWeapon(weapon, angle)) {
      this.knockX -= Math.cos(angle) * 6;
      this.knockY -= Math.sin(angle) * 6;
      return;
    } else {
      this.host.fireWeapon(weapon, angle, charged);
    }
    this.knockX -= Math.cos(angle) * kick;
    this.knockY -= Math.sin(angle) * kick;
    this.recoilTimer = weapon.kind === 'cannon' ? 0.14 : 0.08;
    this.shakeWeapon();
  }

  private weaponSfx(weapon: WeaponData): string {
    switch (weapon.kind) {
      case 'shotgun':
        return 'shoot_shotgun';
      case 'cannon':
        return 'shoot_cannon';
      case 'laser':
        return 'shoot_laser';
      case 'bow':
        return 'shoot_bow';
      case 'melee':
        return meleeProfile(weapon).sfx;
      case 'spread':
      case 'homing':
        return 'magic';
      default:
        return weapon.cat === '步枪' ? 'shoot_rifle' : 'shoot_pistol';
    }
  }

  private spendEnergy(cost: number): boolean {
    if (cost <= 0) return true;
    this.shotCounter++;
    if (this.talentState.picks['T37'] && this.shotCounter % 7 === 0) return true;
    if (this.energy < cost) {
      if (this.scene.time.now - this.energyDeniedAt > 450) {
        this.energyDeniedAt = this.scene.time.now;
        this.host.audio.play('error');
        this.host.floatText(this.x, this.y - 34, '能量不足', '#6cc9e8');
      }
      return false;
    }
    this.energy -= cost;
    return true;
  }

  private shakeWeapon(): void {
    this.scene.tweens.add({
      targets: this.weaponSprite,
      x: this.weaponSprite.x - Math.cos(this.aimAngle) * 4,
      y: this.weaponSprite.y - Math.sin(this.aimAngle) * 4,
      duration: 45,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private startSwing(weapon: WeaponData, combo: number): void {
    const p = meleeProfile(weapon);
    this.swingDur = Math.max(0.09, (p.duration / 1000) * 0.82);
    this.swingT = this.swingDur;
    this.swingArc = Math.max(0.12, p.swing);
    this.swingDir = combo % 2 === 0 ? 1 : -1;
    this.swingLunge = p.lunge;
  }

  updateWeaponView(): void {
    this.updateWeaponSprite();
    this.host.onWeaponChanged();
  }

  private updateWeaponSprite(): void {
    const weapon = this.activeWeapon;
    if (!weapon) return;
    this.swingT = 0;
    const key = weaponSpriteKey(weapon.cat, weapon);
    this.weaponSprite.setTexture(key);
    let originX = weapon.cat === '弓箭' ? 0.28 : weapon.cat === '近战' ? 0.2 : 0.16;
    let viewScale = 1;
    if (weapon.cat === '近战') {
      switch (key) {
        case 'wp-spear':
          originX = 0.12;
          viewScale = 1.08;
          break;
        case 'wp-dagger':
          originX = 0.26;
          viewScale = 0.95;
          break;
        case 'wp-greatsword':
          originX = 0.16;
          viewScale = 1.12;
          break;
        case 'wp-hammer':
        case 'wp-axe':
          originX = 0.2;
          viewScale = 1.06;
          break;
        case 'wp-shield':
          originX = 0.32;
          viewScale = 0.95;
          break;
        case 'wp-chain':
          originX = 0.22;
          break;
        case 'wp-boomerang':
        case 'wp-gear':
          originX = 0.3;
          viewScale = 0.92;
          break;
        default:
          break;
      }
      const tint = weapon.element !== '物理' ? weapon.color : MELEE_TINT[weapon.id];
      if (tint) this.weaponSprite.setTint(tint);
      else this.weaponSprite.clearTint();
    } else {
      this.weaponSprite.clearTint();
    }
    this.weaponSprite.setOrigin(originX, 0.5);
    this.weaponSprite.setScale(viewScale);
  }

  private drawChargeBar(): void {
    this.chargeBar.clear();
    if (this.charge <= 0.02) return;
    const w = 42;
    const x = this.x - w / 2;
    const y = this.y - 42;
    this.chargeBar.fillStyle(0x08110c, 0.75);
    this.chargeBar.fillRect(x - 1, y - 1, w + 2, 6);
    this.chargeBar.fillStyle(this.charge >= 0.99 ? 0xf0c34d : 0x8fe15b, 1);
    this.chargeBar.fillRect(x, y, w * this.charge, 4);
  }

  takeDamage(
    amount: number,
    fromX: number,
    fromY: number,
    opts: { element?: string; contact?: boolean; hazard?: boolean } = {},
  ): void {
    if (this.dead || this.invuln > 0 || amount <= 0) return;
    if (!opts.contact && !opts.hazard && this.mods.dodge > 0 && Math.random() < this.mods.dodge) {
      this.invuln = 0.2;
      this.host.floatText(this.x, this.y - 34, '闪避', '#72e3c2');
      return;
    }
    amount *= this.mods.damageTaken;
    if (opts.contact) amount *= this.mods.contactTaken;
    if (opts.element) amount *= Math.max(0, 1 + (this.mods.elementTaken[opts.element] ?? 0));
    if (amount <= 0) return;
    if (this.mods.lowHpSave && !this.lowHpSaveUsed && amount >= this.hp + this.shield) {
      this.lowHpSaveUsed = true;
      this.shield = 0;
      this.hp = Math.max(1, this.hp - 0.5);
      this.invuln = 1.5 + this.mods.iframes;
      this.host.floatText(this.x, this.y - 40, '不屈', '#f0c34d', true);
      this.host.audio.play('shield_break');
      this.host.addShake(0.01, 180);
      this.host.onPlayerDamaged(0, 0, 0);
      return;
    }
    this.invuln = PLAYER_BASE.iframes + this.mods.iframes;
    this.shieldDelay = PLAYER_BASE.shieldDelay;
    this.hurtTimer = 0.18;
    let shieldDamage = 0;
    let hpDamage = 0;
    if (this.shield > 0) {
      shieldDamage = Math.min(this.shield, amount);
      this.shield -= shieldDamage;
      amount -= shieldDamage;
      if (this.shield <= 0.001) {
        this.shield = 0;
        this.host.onShieldBroken();
        this.host.audio.play('shield_break');
        this.host.addShake(0.008, 180);
      }
    }
    if (amount > 0) {
      hpDamage = amount;
      this.hp -= amount;
      this.host.audio.play('hurt');
      this.host.addShake(0.012, 220);
    }
    const angle = Math.atan2(this.y - fromY, this.x - fromX);
    this.knockX += Math.cos(angle) * 150;
    this.knockY += Math.sin(angle) * 150;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => {
      if (this.active) this.clearTint();
    });
    if (hpDamage > 0 && this.mods.greed) {
      this.host.floatText(this.x, this.y - 30, '贪婪', '#f0a13e');
    }
    if (shieldDamage + hpDamage > 0 && this.talentStacks('T43') > 0) this.hurtHasteTimer = 1.5;
    this.host.onPlayerDamaged(shieldDamage + hpDamage, shieldDamage, hpDamage, { x: fromX, y: fromY });
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
    }
  }

  applySlow(amount = 0.62, duration = 0.3): void {
    this.slowFactor = Math.min(this.slowFactor, amount);
    this.scene.time.delayedCall(duration * 1000, () => {
      this.slowFactor = 1;
    });
  }

  applyRoot(duration = 0.9): void {
    this.rootTimer = Math.max(this.rootTimer, duration);
    this.host.floatText(this.x, this.y - 30, '定身', '#c8b06a');
  }

  applyShieldCurse(duration = 0.25): void {
    this.shieldCurseTimer = Math.max(this.shieldCurseTimer, duration);
  }

  setAvatarTexture(prefix: string): void {
    if (!this.scene.textures.exists(`${prefix}-0`)) return;
    this.baseTexture = prefix;
    this.setTexture(`${prefix}-0`);
    this.outline.setTexture(`${prefix}-0`);
  }

  avatarTexturePrefix(): string {
    return this.baseTexture;
  }

  grantInvuln(seconds: number): void {
    this.invuln = Math.max(this.invuln, seconds);
  }

  applySkillHaste(mult: number, duration: number): void {
    this.hasteMult = Math.max(1, mult);
    this.hasteTimer = Math.max(this.hasteTimer, duration);
  }

  heal(amount: number, quiet = false): void {
    if (this.dead) return;
    if (!this.canHeal()) {
      if (!quiet) this.host.floatText(this.x, this.y - 30, '禁疗', '#7f9686');
      return;
    }
    const before = this.hp;
    const gain = amount * (this.challenge.healMult ?? 1);
    this.hp = Math.min(this.maxHp, this.hp + gain);
    const overflow = before + gain - this.hp;
    if (overflow > 0 && this.hp >= this.maxHp && weaponTraits(this.activeWeapon).healOverflowShield) {
      this.shield = Math.min(this.maxShield, this.shield + overflow);
      if (!quiet) this.host.floatText(this.x, this.y - 46, `护盾 +${Math.round(overflow)}`, '#72e3c2');
    }
    if (this.hp > before && !quiet) {
      this.host.audio.play('heal');
      this.host.floatText(this.x, this.y - 30, `+${Math.round(this.hp - before)}`, '#8fe15b');
    }
  }

  onEnemyKilled(isBoss = false): void {
    if (this.dead) return;
    if (this.talentStacks('T42') > 0) this.killHasteTimer = 2;
    const heal = this.mods.lifesteal * (isBoss ? 4 : 1);
    if (heal > 0 && this.canHeal()) this.hp = Math.min(this.maxHp, this.hp + heal);
    if (weaponMods(this.activeWeapon).includes('leech') && this.canHeal()) {
      this.hp = Math.min(this.maxHp, this.hp + 0.4);
    }
    const energy = this.mods.killEnergy * (isBoss ? 3 : 1);
    if (energy > 0) this.energy = Math.min(this.maxEnergy, this.energy + energy);
    if (isBoss && this.mods.bossKillHp > 0) {
      this.gainMaxHp(this.mods.bossKillHp);
    }
  }

  onBossDamaged(damage: number): void {
    if (this.dead || this.mods.bossHeal <= 0 || !this.canHeal()) return;
    if (Math.random() < 0.12) {
      this.hp = Math.min(this.maxHp, this.hp + damage * this.mods.bossHeal);
    }
  }

  addEnergy(amount: number): void {
    this.energy = Math.min(this.maxEnergy, this.energy + amount);
  }

  addGold(amount: number): void {
    this.gold += Math.max(0, amount * this.mods.goldGain * (this.challenge.gold ?? 1));
    this.refreshGoldShield();
  }

  addKey(amount = 1): void {
    this.keys = Math.max(0, this.keys + amount);
  }

  refreshGoldShield(): void {
    const target = this.mods.goldShield ? Math.min(3, Math.floor(Math.max(0, this.gold) / 100)) : 0;
    if (target === this.goldShieldBonus) return;
    const delta = target - this.goldShieldBonus;
    this.goldShieldBonus = target;
    this.maxShield = Math.max(0, this.maxShield + delta);
    this.shield = Phaser.Math.Clamp(this.shield + Math.max(0, delta), 0, this.maxShield);
  }

  addXp(amount: number): void {
    if (this.dead) return;
    this.xp += amount * (this.challenge.xp ?? 1);
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.gainMaxHp(1);
      this.hp = Math.min(this.maxHp, this.hp + 1);
      this.energy = this.maxEnergy;
      this.xpNext = XP_BASE + (this.level - 1) * 50;
      this.host.audio.play('level_up');
      this.host.onLevelUp(this.level);
      this.host.floatText(this.x, this.y - 42, `等级 ${this.level}`, '#f0c34d', true);
    }
  }

  private die(): void {
    this.dead = true;
    this.chargeBar.clear();
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.enable = false;
    this.weaponSprite.setVisible(false);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      angle: -70,
      y: this.y + 10,
      duration: 620,
      ease: 'Quad.easeIn',
    });
    this.scene.tweens.add({ targets: this.outline, alpha: 0, duration: 320 });
    this.shadow.setAlpha(0);
  }

  destroyAll(): void {
    this.chargeBar.destroy();
    this.weaponSprite.destroy();
    this.shadow.destroy();
    this.outline.destroy();
    this.shieldGlow.destroy();
    this.chargeGlow.destroy();
    this.destroy();
  }
}