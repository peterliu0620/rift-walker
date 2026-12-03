import Phaser from 'phaser';
import { makeCharacterTextures, makePedestal } from './characters';
import { makeEnvironmentTextures } from './environment';
import { makeBestiaryTextures } from './bestiary';

export function buildAllTextures(scene: Phaser.Scene): void {
  makeEnvironmentTextures(scene);
  makeCharacterTextures(scene);
  makeBestiaryTextures(scene);
  makePedestal(scene);
}

export function weaponIconKey(cat: string): string {
  switch (cat) {
    case '手枪':
      return 'wicon-pistol';
    case '步枪':
      return 'wicon-rifle';
    case '霰弹枪':
      return 'wicon-shotgun';
    case '火炮':
      return 'wicon-cannon';
    case '激光':
      return 'wicon-laser';
    case '弓箭':
      return 'wicon-bow';
    case '近战':
      return 'wicon-melee';
    case '法杖':
      return 'wicon-staff';
    case '投掷':
      return 'wicon-thrown';
    default:
      return 'wicon-misc';
  }
}

const MELEE_SPRITES: Record<string, string> = {
  'W07-002': 'wp-dagger',
  'W07-003': 'wp-spear',
  'W07-004': 'wp-chain',
  'W07-005': 'wp-greatsword',
  'W07-008': 'wp-dagger',
  'W07-009': 'wp-hammer',
  'W07-010': 'wp-boomerang',
  'W07-011': 'wp-shield',
  'W07-012': 'wp-axe',
  'W07-013': 'wp-dagger',
  'W07-014': 'wp-hammer',
  'W07-020': 'wp-gear',
  'W07-022': 'wp-dagger',
};

export function weaponSpriteKey(cat: string, weapon?: { id?: string }): string {
  switch (cat) {
    case '手枪':
      return 'wp-pistol';
    case '步枪':
      return 'wp-rifle';
    case '霰弹枪':
      return 'wp-shotgun';
    case '火炮':
      return 'wp-cannon';
    case '激光':
      return 'wp-laser';
    case '弓箭':
      return 'wp-bow';
    case '近战':
      return (weapon?.id && MELEE_SPRITES[weapon.id]) || 'wp-sword';
    case '法杖':
      return 'wp-staff';
    case '投掷':
      return 'wp-thrown';
    default:
      return 'wp-misc';
  }
}