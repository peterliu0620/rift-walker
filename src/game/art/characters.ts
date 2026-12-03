import Phaser from 'phaser';
import { makePixelTexture, rect, poly, ellipse, line, ring, arc } from './pixel';

const O = '#07110b';
const SKIN = '#d6a077';
const SKIN_D = '#a97450';
const IRON = '#aebfc1';
const IRON_L = '#e6eef0';
const IRON_D = '#5e7275';
const TUNIC = '#3e6c3b';
const TUNIC_L = '#63984f';
const TUNIC_D = '#294b2a';
const LEATHER = '#6f4b2b';
const LEATHER_L = '#97683b';
const GOLD = '#d9b35c';
const GOLD_D = '#9b6d2c';
const RED = '#b8433c';
const RED_L = '#e06b55';
const BONE = '#e6dcc0';
const BONE_D = '#b6a888';
const GOBLIN = '#5f8f45';
const GOBLIN_L = '#82b45b';
const GOBLIN_D = '#3c5f2d';
const EYE = '#f4d35e';
const BOAR = '#6b4a35';
const BOAR_L = '#9b6b48';
const BOAR_D = '#3f2a20';
const BEE_Y = '#e7c84f';
const BEE_D = '#3a351f';
const ROBE = '#22452f';
const ROBE_L = '#3b6b45';
const ROBE_D = '#132b1d';
const MASK_RED = '#b6403b';
const PERSIMMON = '#d9743a';
const PERSIMMON_L = '#f09a52';
const PERSIMMON_D = '#8f3f24';
const SPORE = '#8a6bb0';
const SPORE_L = '#b38fd1';
const SPORE_D = '#4d3a68';
const ALGAE = '#4f8fb5';
const ALGAE_L = '#79c2df';
const ALGAE_D = '#2f5d78';
const VINE = '#4a6b3a';
const VINE_L = '#6f9450';
const VINE_D = '#2c4426';
const TREANT = '#7a5a38';
const TREANT_L = '#a07a4c';
const TREANT_D = '#4a3520';

export function makeCharacterTextures(scene: Phaser.Scene): void {
  makePlayer(scene);
  makeWeaponSprites(scene);
  makeGoblin(scene);
  makeArcher(scene);
  makeBoar(scene, false);
  makeBoar(scene, true);
  makeBee(scene);
  makePersimmon(scene);
  makeShaman(scene);
  makeAlgae(scene);
  makeLurker(scene);
  makeSapling(scene);
  makeDartHunter(scene);
  makeMaskElite(scene);
  makeBoss(scene);
  makeTotem(scene);
  makeChest(scene);
  makeMerchant(scene);
}

function makePlayer(scene: Phaser.Scene): void {
  const draw = (frame: number) => (ctx: CanvasRenderingContext2D) => {
    // boots
    if (frame === 0) {
      rect(ctx, 4, 16, 4, 4, O);
      rect(ctx, 9, 16, 4, 4, O);
      rect(ctx, 5, 17, 2, 2, '#2b2a20');
      rect(ctx, 10, 17, 2, 2, '#2b2a20');
    } else {
      rect(ctx, 3, 16, 4, 3, O);
      rect(ctx, 10, 17, 4, 3, O);
      rect(ctx, 4, 17, 2, 2, '#2b2a20');
      rect(ctx, 11, 18, 2, 2, '#2b2a20');
    }
    // legs
    rect(ctx, 4, 13, 8, 4, O);
    rect(ctx, 5, 13, 2, 4, TUNIC_D);
    rect(ctx, 8, 13, 2, 4, TUNIC_D);
    // body outline
    rect(ctx, 3, 9, 11, 7, O);
    rect(ctx, 4, 10, 9, 5, TUNIC);
    rect(ctx, 4, 10, 9, 2, TUNIC_L);
    rect(ctx, 4, 14, 9, 1, TUNIC_D);
    // belt
    rect(ctx, 4, 14, 9, 1, GOLD_D);
    rect(ctx, 7, 14, 2, 1, GOLD);
    // arms
    rect(ctx, 1, 10, 4, 6, O);
    rect(ctx, 2, 11, 2, 4, TUNIC_D);
    rect(ctx, 12, 10, 4, 6, O);
    rect(ctx, 13, 11, 2, 4, TUNIC_D);
    rect(ctx, 2, 14, 2, 2, SKIN_D);
    rect(ctx, 13, 14, 2, 2, SKIN_D);
    // scarf
    rect(ctx, 4, 8, 9, 3, O);
    rect(ctx, 5, 8, 7, 2, RED);
    rect(ctx, 11, 9, 4, 2, RED_L);
    rect(ctx, 14, 10, 2, 1, RED);
    // head
    rect(ctx, 4, 3, 9, 7, O);
    rect(ctx, 5, 4, 7, 5, SKIN);
    rect(ctx, 5, 4, 7, 1, '#f0c49a');
    // eyes
    rect(ctx, 6, 6, 1, 1, O);
    rect(ctx, 10, 6, 1, 1, O);
    // helmet
    rect(ctx, 3, 1, 11, 6, O);
    rect(ctx, 4, 1, 9, 5, IRON_D);
    rect(ctx, 4, 1, 9, 2, IRON);
    rect(ctx, 5, 1, 7, 1, IRON_L);
    rect(ctx, 4, 5, 9, 1, IRON_D);
    rect(ctx, 6, 5, 1, 1, IRON_L);
    rect(ctx, 10, 5, 1, 1, IRON_L);
    // crest
    rect(ctx, 7, 0, 3, 2, GOLD_D);
    rect(ctx, 8, 0, 1, 1, GOLD);
    // cheek guards
    rect(ctx, 3, 4, 2, 3, IRON_D);
    rect(ctx, 12, 4, 2, 3, IRON_D);
    // satchel
    rect(ctx, 11, 12, 3, 3, O);
    rect(ctx, 12, 12, 2, 2, LEATHER);
  };
  makePixelTexture(scene, 'player-0', 16, 20, 3, draw(0));
  makePixelTexture(scene, 'player-1', 16, 20, 3, draw(1));
}

function makeWeaponSprites(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'wp-pistol', 18, 8, 3, (ctx) => {
    rect(ctx, 2, 4, 5, 4, O);
    rect(ctx, 3, 5, 3, 2, LEATHER);
    rect(ctx, 5, 3, 12, 4, O);
    rect(ctx, 6, 4, 10, 2, IRON_D);
    rect(ctx, 7, 3, 8, 1, IRON);
    rect(ctx, 16, 4, 2, 2, '#2c3335');
    rect(ctx, 8, 6, 3, 1, GOLD_D);
  });
  makePixelTexture(scene, 'wp-rifle', 26, 8, 3, (ctx) => {
    rect(ctx, 0, 4, 8, 4, O);
    poly(ctx, [[1, 5], [7, 5], [9, 4], [9, 7], [3, 7]], LEATHER);
    rect(ctx, 7, 3, 17, 5, O);
    rect(ctx, 8, 4, 15, 3, IRON_D);
    rect(ctx, 9, 3, 12, 1, IRON);
    rect(ctx, 20, 4, 6, 2, '#394244');
    rect(ctx, 11, 7, 4, 2, O);
    rect(ctx, 12, 7, 2, 1, LEATHER);
    rect(ctx, 9, 5, 2, 1, GOLD_D);
  });
  makePixelTexture(scene, 'wp-shotgun', 26, 9, 3, (ctx) => {
    poly(ctx, [[1, 5], [8, 5], [10, 3], [10, 8], [3, 8]], O);
    poly(ctx, [[2, 6], [8, 6], [9, 4], [9, 7], [4, 7]], LEATHER_L);
    rect(ctx, 8, 2, 17, 7, O);
    rect(ctx, 9, 3, 15, 2, IRON_D);
    rect(ctx, 9, 6, 15, 2, IRON_D);
    rect(ctx, 10, 3, 12, 1, IRON);
    rect(ctx, 10, 6, 12, 1, IRON);
    rect(ctx, 23, 3, 2, 5, '#2c3335');
    rect(ctx, 12, 4, 5, 1, GOLD_D);
  });
  makePixelTexture(scene, 'wp-cannon', 28, 12, 3, (ctx) => {
    rect(ctx, 0, 5, 8, 6, O);
    poly(ctx, [[1, 6], [7, 6], [9, 4], [9, 9], [3, 9]], LEATHER);
    rect(ctx, 7, 2, 20, 9, O);
    rect(ctx, 8, 3, 18, 7, '#4e4e44');
    rect(ctx, 9, 3, 16, 2, '#747466');
    rect(ctx, 9, 8, 16, 1, '#33332c');
    rect(ctx, 13, 2, 3, 9, GOLD_D);
    rect(ctx, 22, 1, 5, 11, O);
    rect(ctx, 23, 2, 3, 9, '#2d2d26');
    rect(ctx, 26, 5, 2, 3, '#0b0f0a');
  });
  makePixelTexture(scene, 'wp-laser', 22, 8, 3, (ctx) => {
    rect(ctx, 1, 4, 6, 4, O);
    rect(ctx, 2, 5, 4, 2, LEATHER);
    rect(ctx, 6, 2, 13, 6, O);
    rect(ctx, 7, 3, 11, 4, '#3b4555');
    rect(ctx, 8, 4, 9, 2, '#6b7a96');
    rect(ctx, 16, 2, 5, 6, O);
    rect(ctx, 17, 3, 3, 4, '#2d3340');
    rect(ctx, 19, 4, 2, 2, '#ff6b6b');
    rect(ctx, 9, 3, 4, 1, '#9fb4d6');
  });
  makePixelTexture(scene, 'wp-bow', 20, 20, 3, (ctx) => {
    arc(ctx, 6, 10, 8, -Math.PI / 2, Math.PI / 2, O, 3);
    arc(ctx, 6, 10, 8, -Math.PI / 2, Math.PI / 2, LEATHER_L, 1);
    line(ctx, 6, 2, 6, 18, BONE_D, 1);
    rect(ctx, 5, 9, 12, 2, O);
    rect(ctx, 6, 9, 10, 1, BONE);
    poly(ctx, [[15, 8], [19, 10], [15, 12]], IRON);
    rect(ctx, 5, 9, 3, 2, GOLD_D);
  });
  makePixelTexture(scene, 'wp-sword', 26, 8, 3, (ctx) => {
    rect(ctx, 3, 5, 5, 3, O);
    rect(ctx, 4, 5, 3, 2, LEATHER);
    rect(ctx, 6, 6, 2, 1, GOLD);
    rect(ctx, 7, 3, 3, 5, O);
    rect(ctx, 8, 4, 2, 3, GOLD_D);
    poly(ctx, [[10, 3], [24, 3], [26, 4], [24, 5], [10, 5]], O);
    poly(ctx, [[10, 4], [23, 4], [25, 4.5], [23, 5], [10, 4.8]], IRON);
    rect(ctx, 12, 4, 10, 1, IRON_L);
  });
  makePixelTexture(scene, 'wp-dagger', 18, 8, 3, (ctx) => {
    rect(ctx, 1, 4, 5, 3, O);
    rect(ctx, 2, 4, 3, 2, LEATHER);
    rect(ctx, 5, 3, 2, 5, GOLD_D);
    poly(ctx, [[6, 3], [15, 2], [18, 4], [15, 6], [6, 5]], O);
    poly(ctx, [[7, 4], [14, 3], [16, 4], [14, 5], [7, 4.7]], IRON_L);
    rect(ctx, 8, 4, 6, 1, '#ffffff');
  });
  makePixelTexture(scene, 'wp-greatsword', 34, 10, 3, (ctx) => {
    rect(ctx, 3, 4, 6, 4, O);
    rect(ctx, 4, 5, 4, 2, LEATHER);
    rect(ctx, 8, 5, 2, 2, GOLD);
    rect(ctx, 9, 1, 4, 9, O);
    rect(ctx, 10, 2, 3, 7, GOLD_D);
    poly(ctx, [[12, 2], [31, 2], [34, 5], [31, 8], [12, 8]], O);
    poly(ctx, [[13, 3], [30, 3], [32, 5], [30, 7], [13, 7]], IRON);
    rect(ctx, 14, 3, 16, 1, IRON_L);
    rect(ctx, 14, 7, 15, 1, IRON_D);
  });
  makePixelTexture(scene, 'wp-spear', 40, 7, 3, (ctx) => {
    rect(ctx, 1, 3, 27, 2, O);
    rect(ctx, 2, 3, 25, 1, LEATHER_L);
    rect(ctx, 5, 3, 2, 1, GOLD_D);
    rect(ctx, 18, 3, 2, 1, GOLD_D);
    rect(ctx, 27, 2, 3, 5, O);
    rect(ctx, 28, 2, 2, 4, GOLD_D);
    poly(ctx, [[29, 3], [38, 2], [40, 3.5], [38, 5], [29, 4]], O);
    poly(ctx, [[30, 3.4], [37, 3], [38.6, 3.5], [37, 4], [30, 4]], IRON_L);
  });
  makePixelTexture(scene, 'wp-chain', 30, 10, 3, (ctx) => {
    rect(ctx, 1, 4, 9, 3, O);
    rect(ctx, 2, 4, 7, 2, LEATHER);
    rect(ctx, 11, 3, 5, 5, O);
    ring(ctx, 13.5, 5.5, 2.6, '#d8b060', 1);
    rect(ctx, 16, 4, 5, 3, O);
    rect(ctx, 17, 4, 3, 2, LEATHER_L);
    ring(ctx, 22, 5.5, 2.6, '#d8b060', 1);
    rect(ctx, 24, 3, 5, 5, O);
    rect(ctx, 25, 4, 3, 3, GOLD_D);
    rect(ctx, 26, 4, 2, 1, GOLD);
  });
  makePixelTexture(scene, 'wp-hammer', 30, 15, 3, (ctx) => {
    rect(ctx, 1, 6, 18, 3, O);
    rect(ctx, 2, 6, 16, 2, LEATHER_L);
    rect(ctx, 6, 6, 2, 2, GOLD_D);
    rect(ctx, 14, 3, 6, 9, O);
    rect(ctx, 15, 4, 4, 7, '#8a8a9a');
    rect(ctx, 20, 1, 9, 13, O);
    rect(ctx, 21, 2, 7, 11, '#a8a8b8');
    rect(ctx, 21, 2, 7, 2, '#e0e0ec');
    rect(ctx, 21, 11, 7, 2, '#6a6a7a');
    rect(ctx, 23, 5, 3, 2, GOLD_D);
  });
  makePixelTexture(scene, 'wp-axe', 30, 14, 3, (ctx) => {
    rect(ctx, 2, 6, 19, 3, O);
    rect(ctx, 3, 6, 17, 2, LEATHER_L);
    rect(ctx, 8, 6, 2, 2, GOLD_D);
    rect(ctx, 18, 2, 5, 11, O);
    rect(ctx, 19, 3, 3, 9, '#b8b8c8');
    poly(ctx, [[21, 1], [29, 3], [27, 7], [29, 12], [21, 13], [22, 7]], O);
    poly(ctx, [[22, 2.4], [27.6, 3.6], [25.6, 7], [27.6, 10.4], [22, 11.6], [22.8, 7]], '#d8d8e4');
    line(ctx, 25, 4, 24, 7, '#8a8a9a', 1);
    line(ctx, 25, 10, 24, 7, '#8a8a9a', 1);
  });
  makePixelTexture(scene, 'wp-shield', 18, 18, 3, (ctx) => {
    ellipse(ctx, 9, 9, 8, 8, O);
    ellipse(ctx, 9, 9, 7, 7, '#b89a54');
    ellipse(ctx, 9, 9, 5.4, 5.4, '#d8c07a');
    ellipse(ctx, 9, 9, 3.4, 3.4, '#8f7434');
    ellipse(ctx, 9, 9, 2, 2, '#f0dfa0');
    rect(ctx, 3, 1, 3, 2, '#f0e0a0');
    rect(ctx, 12, 1, 3, 2, '#f0e0a0');
    rect(ctx, 3, 15, 3, 2, '#f0e0a0');
    rect(ctx, 12, 15, 3, 2, '#f0e0a0');
  });
  makePixelTexture(scene, 'wp-boomerang', 22, 18, 3, (ctx) => {
    poly(ctx, [[2, 3], [8, 1], [20, 9], [20, 13], [16, 15], [7, 7], [4, 9]], O);
    poly(ctx, [[4, 4], [8, 3], [19, 10], [19, 12], [16, 13], [7, 7], [5, 8]], '#72e3c2');
    line(ctx, 6, 5, 17, 11, '#d8fff4', 1);
    rect(ctx, 2, 2, 2, 2, GOLD_D);
    rect(ctx, 16, 13, 2, 2, GOLD_D);
  });
  makePixelTexture(scene, 'wp-gear', 20, 20, 3, (ctx) => {
    const teeth = 8;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const x = 10 + Math.cos(a) * 8;
      const y = 10 + Math.sin(a) * 8;
      ellipse(ctx, x, y, 2.2, 2.2, O);
      ellipse(ctx, x, y, 1.4, 1.4, '#c8a850');
    }
    ellipse(ctx, 10, 10, 8, 8, O);
    ellipse(ctx, 10, 10, 7, 7, '#d8b060');
    ellipse(ctx, 10, 10, 4, 4, '#8f7434');
    ellipse(ctx, 10, 10, 2.4, 2.4, '#1a1208');
    line(ctx, 4, 10, 16, 10, '#f0d890', 1);
    line(ctx, 10, 4, 10, 16, '#f0d890', 1);
  });
  makePixelTexture(scene, 'wp-staff', 26, 10, 3, (ctx) => {
    rect(ctx, 1, 5, 18, 2, O);
    rect(ctx, 2, 5, 16, 1, LEATHER_L);
    rect(ctx, 3, 5, 2, 1, GOLD_D);
    rect(ctx, 9, 5, 2, 1, GOLD_D);
    rect(ctx, 18, 2, 8, 8, O);
    ellipse(ctx, 22, 6, 4, 4, O);
    ellipse(ctx, 22, 6, 3, 3, '#5f8f45');
    ellipse(ctx, 21, 5, 1.5, 1.5, '#b7e08a');
    rect(ctx, 21, 4, 1, 1, '#f4ffd8');
  });
  makePixelTexture(scene, 'wp-thrown', 16, 16, 3, (ctx) => {
    ellipse(ctx, 8, 8, 6, 7, O);
    ellipse(ctx, 8, 8, 5, 6, LEATHER);
    line(ctx, 8, 3, 8, 13, GOLD_D, 1);
    line(ctx, 3, 8, 13, 8, GOLD_D, 1);
    rect(ctx, 7, 7, 2, 2, GOLD);
  });
  makePixelTexture(scene, 'wp-misc', 18, 14, 3, (ctx) => {
    rect(ctx, 2, 6, 14, 6, O);
    rect(ctx, 3, 7, 12, 4, '#5b5b6a');
    rect(ctx, 4, 7, 10, 1, '#8a8a9a');
    rect(ctx, 6, 4, 6, 3, O);
    rect(ctx, 7, 4, 4, 2, GOLD_D);
    rect(ctx, 12, 8, 2, 2, '#7be0c2');
  });
}

function makeGoblin(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'goblin-0', 16, 16, 3, (ctx) => {
    // legs
    rect(ctx, 4, 12, 3, 4, O);
    rect(ctx, 9, 12, 3, 4, O);
    rect(ctx, 5, 13, 1, 2, GOBLIN_D);
    rect(ctx, 10, 13, 1, 2, GOBLIN_D);
    // body
    rect(ctx, 3, 8, 10, 5, O);
    rect(ctx, 4, 8, 8, 4, LEATHER);
    rect(ctx, 4, 9, 8, 1, LEATHER_L);
    rect(ctx, 4, 11, 8, 1, LEATHER);
    // arms
    rect(ctx, 1, 8, 3, 5, O);
    rect(ctx, 2, 9, 1, 3, GOBLIN_D);
    rect(ctx, 12, 8, 3, 5, O);
    rect(ctx, 13, 9, 1, 3, GOBLIN_D);
    // head
    rect(ctx, 3, 2, 10, 8, O);
    rect(ctx, 4, 3, 8, 6, GOBLIN);
    rect(ctx, 4, 3, 8, 1, GOBLIN_L);
    poly(ctx, [[3, 4], [0, 3], [2, 7]], O);
    poly(ctx, [[4, 4], [1, 4], [3, 6]], GOBLIN_D);
    poly(ctx, [[13, 4], [16, 3], [14, 7]], O);
    poly(ctx, [[12, 4], [15, 4], [13, 6]], GOBLIN_D);
    // eyes / mouth
    rect(ctx, 6, 5, 2, 1, EYE);
    rect(ctx, 10, 5, 1, 1, EYE);
    rect(ctx, 7, 8, 4, 1, O);
    rect(ctx, 8, 8, 2, 1, '#e8d7b0');
    // dagger
    rect(ctx, 13, 10, 3, 1, O);
    poly(ctx, [[14, 9], [16, 9], [16, 11], [14, 11]], IRON);
    rect(ctx, 13, 10, 1, 2, GOLD_D);
    // belt
    rect(ctx, 4, 11, 8, 1, GOLD_D);
  });
  makePixelTexture(scene, 'goblin-1', 16, 16, 3, (ctx) => {
    rect(ctx, 3, 12, 3, 4, O);
    rect(ctx, 10, 12, 3, 4, O);
    rect(ctx, 4, 13, 1, 2, GOBLIN_D);
    rect(ctx, 11, 13, 1, 2, GOBLIN_D);
    rect(ctx, 3, 8, 10, 5, O);
    rect(ctx, 4, 8, 8, 4, LEATHER);
    rect(ctx, 4, 9, 8, 1, LEATHER_L);
    rect(ctx, 1, 8, 3, 5, O);
    rect(ctx, 2, 9, 1, 3, GOBLIN_D);
    rect(ctx, 12, 8, 3, 5, O);
    rect(ctx, 13, 9, 1, 3, GOBLIN_D);
    rect(ctx, 3, 2, 10, 8, O);
    rect(ctx, 4, 3, 8, 6, GOBLIN);
    rect(ctx, 4, 3, 8, 1, GOBLIN_L);
    poly(ctx, [[3, 4], [0, 3], [2, 7]], O);
    poly(ctx, [[4, 4], [1, 4], [3, 6]], GOBLIN_D);
    poly(ctx, [[13, 4], [16, 3], [14, 7]], O);
    poly(ctx, [[12, 4], [15, 4], [13, 6]], GOBLIN_D);
    rect(ctx, 6, 5, 2, 1, EYE);
    rect(ctx, 10, 5, 1, 1, EYE);
    rect(ctx, 7, 8, 4, 1, O);
    rect(ctx, 8, 8, 2, 1, '#e8d7b0');
    rect(ctx, 13, 10, 3, 1, O);
    poly(ctx, [[14, 9], [16, 9], [16, 11], [14, 11]], IRON);
    rect(ctx, 13, 10, 1, 2, GOLD_D);
    rect(ctx, 4, 11, 8, 1, GOLD_D);
  });
}

function makeArcher(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'archer-0', 16, 17, 3, (ctx) => {
    rect(ctx, 4, 13, 3, 4, O);
    rect(ctx, 9, 13, 3, 4, O);
    rect(ctx, 5, 14, 1, 2, GOBLIN_D);
    rect(ctx, 10, 14, 1, 2, GOBLIN_D);
    rect(ctx, 3, 8, 10, 6, O);
    rect(ctx, 4, 8, 8, 5, GOBLIN_D);
    rect(ctx, 4, 9, 8, 2, GOBLIN);
    rect(ctx, 5, 12, 6, 1, GOLD_D);
    // quiver
    rect(ctx, 11, 7, 4, 7, O);
    rect(ctx, 12, 8, 2, 5, LEATHER);
    rect(ctx, 12, 7, 1, 2, BONE);
    rect(ctx, 14, 7, 1, 2, BONE);
    // head/hood
    rect(ctx, 3, 2, 10, 8, O);
    rect(ctx, 4, 3, 8, 6, GOBLIN);
    poly(ctx, [[3, 4], [1, 2], [2, 7]], O);
    poly(ctx, [[13, 4], [15, 2], [14, 7]], O);
    rect(ctx, 4, 2, 8, 3, GOBLIN_D);
    rect(ctx, 4, 2, 7, 1, GOBLIN);
    rect(ctx, 6, 5, 2, 1, EYE);
    rect(ctx, 10, 5, 1, 1, EYE);
    rect(ctx, 7, 7, 4, 1, O);
    // bow
    arc(ctx, 13, 10, 7, -Math.PI / 2, Math.PI / 2, O, 3);
    arc(ctx, 13, 10, 7, -Math.PI / 2, Math.PI / 2, LEATHER_L, 1);
    line(ctx, 13, 3, 13, 17, BONE_D, 1);
  });
  makePixelTexture(scene, 'archer-1', 16, 17, 3, (ctx) => {
    rect(ctx, 3, 13, 3, 4, O);
    rect(ctx, 10, 13, 3, 4, O);
    rect(ctx, 4, 14, 1, 2, GOBLIN_D);
    rect(ctx, 11, 14, 1, 2, GOBLIN_D);
    rect(ctx, 3, 8, 10, 6, O);
    rect(ctx, 4, 8, 8, 5, GOBLIN_D);
    rect(ctx, 4, 9, 8, 2, GOBLIN);
    rect(ctx, 5, 12, 6, 1, GOLD_D);
    rect(ctx, 11, 7, 4, 7, O);
    rect(ctx, 12, 8, 2, 5, LEATHER);
    rect(ctx, 12, 7, 1, 2, BONE);
    rect(ctx, 14, 7, 1, 2, BONE);
    rect(ctx, 3, 2, 10, 8, O);
    rect(ctx, 4, 3, 8, 6, GOBLIN);
    poly(ctx, [[3, 4], [1, 2], [2, 7]], O);
    poly(ctx, [[13, 4], [15, 2], [14, 7]], O);
    rect(ctx, 4, 2, 8, 3, GOBLIN_D);
    rect(ctx, 4, 2, 7, 1, GOBLIN);
    rect(ctx, 6, 5, 2, 1, EYE);
    rect(ctx, 10, 5, 1, 1, EYE);
    rect(ctx, 7, 7, 4, 1, O);
    arc(ctx, 13, 10, 7, -Math.PI / 2, Math.PI / 2, O, 3);
    arc(ctx, 13, 10, 7, -Math.PI / 2, Math.PI / 2, LEATHER_L, 1);
    line(ctx, 13, 3, 13, 17, BONE_D, 1);
  });
}

function makeBoar(scene: Phaser.Scene, rage: boolean): void {
  const body = rage ? '#7d3c32' : BOAR;
  const bodyL = rage ? '#b05a46' : BOAR_L;
  const bodyD = rage ? '#46211c' : BOAR_D;
  const eye = rage ? '#ff6b3d' : '#e8c95a';
  const key = rage ? 'boarRage' : 'boar';
  makePixelTexture(scene, `${key}-0`, 24, 16, 3, (ctx) => {
    // legs
    rect(ctx, 4, 11, 3, 5, O);
    rect(ctx, 8, 11, 3, 5, O);
    rect(ctx, 15, 11, 3, 5, O);
    rect(ctx, 19, 11, 3, 5, O);
    rect(ctx, 5, 12, 1, 3, bodyD);
    rect(ctx, 9, 12, 1, 3, bodyD);
    rect(ctx, 16, 12, 1, 3, bodyD);
    rect(ctx, 20, 12, 1, 3, bodyD);
    // body
    ellipse(ctx, 12, 8, 9, 6, O);
    ellipse(ctx, 12, 8, 8, 5, body);
    ellipse(ctx, 10, 6, 6, 3, bodyL);
    // mane
    for (let i = 0; i < 6; i++) {
      const x = 4 + i * 3;
      poly(ctx, [[x, 3], [x + 2, 1], [x + 3, 4]], O);
      poly(ctx, [[x + 1, 3], [x + 2, 2], [x + 2, 4]], rage ? '#c25a42' : BOAR_D);
    }
    // head
    ellipse(ctx, 19, 8, 6, 5, O);
    ellipse(ctx, 19, 8, 5, 4, body);
    rect(ctx, 21, 8, 3, 3, bodyD);
    rect(ctx, 23, 9, 1, 1, '#2a1712');
    // tusks
    poly(ctx, [[21, 10], [24, 11], [22, 13]], O);
    poly(ctx, [[21, 10], [23, 11], [22, 12]], BONE);
    poly(ctx, [[17, 11], [15, 13], [18, 12]], BONE_D);
    // eye
    rect(ctx, 18, 6, 2, 1, eye);
    rect(ctx, 19, 6, 1, 1, O);
    // tail
    line(ctx, 3, 7, 0, 4, O, 2);
    line(ctx, 3, 7, 0, 4, bodyD, 1);
    // rage veins
    if (rage) {
      line(ctx, 7, 6, 9, 9, '#e8734e', 1);
      line(ctx, 12, 5, 13, 8, '#e8734e', 1);
      line(ctx, 15, 7, 17, 9, '#e8734e', 1);
    }
  });
  makePixelTexture(scene, `${key}-1`, 24, 16, 3, (ctx) => {
    rect(ctx, 3, 11, 3, 5, O);
    rect(ctx, 8, 12, 3, 4, O);
    rect(ctx, 16, 11, 3, 5, O);
    rect(ctx, 20, 12, 3, 4, O);
    rect(ctx, 4, 12, 1, 3, bodyD);
    rect(ctx, 9, 13, 1, 2, bodyD);
    rect(ctx, 17, 12, 1, 3, bodyD);
    rect(ctx, 21, 13, 1, 2, bodyD);
    ellipse(ctx, 12, 8, 9, 6, O);
    ellipse(ctx, 12, 8, 8, 5, body);
    ellipse(ctx, 10, 6, 6, 3, bodyL);
    for (let i = 0; i < 6; i++) {
      const x = 4 + i * 3;
      poly(ctx, [[x, 3], [x + 2, 1], [x + 3, 4]], O);
      poly(ctx, [[x + 1, 3], [x + 2, 2], [x + 2, 4]], rage ? '#c25a42' : BOAR_D);
    }
    ellipse(ctx, 19, 8, 6, 5, O);
    ellipse(ctx, 19, 8, 5, 4, body);
    rect(ctx, 21, 8, 3, 3, bodyD);
    rect(ctx, 23, 9, 1, 1, '#2a1712');
    poly(ctx, [[21, 10], [24, 11], [22, 13]], O);
    poly(ctx, [[21, 10], [23, 11], [22, 12]], BONE);
    poly(ctx, [[17, 11], [15, 13], [18, 12]], BONE_D);
    rect(ctx, 18, 6, 2, 1, eye);
    rect(ctx, 19, 6, 1, 1, O);
    line(ctx, 3, 7, 0, 4, O, 2);
    line(ctx, 3, 7, 0, 4, bodyD, 1);
    if (rage) {
      line(ctx, 7, 6, 9, 9, '#e8734e', 1);
      line(ctx, 12, 5, 13, 8, '#e8734e', 1);
      line(ctx, 15, 7, 17, 9, '#e8734e', 1);
    }
  });
}

function makeBee(scene: Phaser.Scene): void {
  const draw = (frame: number) => (ctx: CanvasRenderingContext2D) => {
    // wings
    ellipse(ctx, 4, 4 + frame, 3, 2, 'rgba(170,230,255,0.34)');
    ellipse(ctx, 9, 4 - frame, 3, 2, 'rgba(170,230,255,0.34)');
    ellipse(ctx, 2, 2, 1, 1, 'rgba(220,250,255,0.6)');
    ellipse(ctx, 11, 2, 1, 1, 'rgba(220,250,255,0.6)');
    // body
    ellipse(ctx, 7, 7, 4, 4, O);
    ellipse(ctx, 7, 7, 3, 3, BEE_Y);
    rect(ctx, 5, 5, 5, 1, BEE_D);
    rect(ctx, 5, 8, 4, 1, BEE_D);
    rect(ctx, 7, 4, 1, 1, BEE_D);
    // face
    rect(ctx, 8, 6, 1, 1, O);
    // stinger
    poly(ctx, [[7, 10], [8, 12], [9, 10]], O);
    poly(ctx, [[7, 10], [8, 11], [8, 10]], '#c9b34b');
  };
  makePixelTexture(scene, 'bee-0', 12, 13, 3, draw(0));
  makePixelTexture(scene, 'bee-1', 12, 13, 3, draw(1));
}

function makePersimmon(scene: Phaser.Scene): void {
  const draw = (frame: number) => (ctx: CanvasRenderingContext2D) => {
    rect(ctx, 7, 16 - frame, 3, 2, O);
    rect(ctx, 10, 16 + frame, 3, 2, O);
    rect(ctx, 8, 17 - frame, 1, 1, PERSIMMON_D);
    rect(ctx, 11, 17 + frame, 1, 1, PERSIMMON_D);
    line(ctx, 2, 10, 0, 12 + frame, O, 2);
    line(ctx, 3, 10, 1, 12 + frame, VINE_D, 1);
    line(ctx, 15, 10, 17, 12 - frame, O, 2);
    line(ctx, 14, 10, 16, 12 - frame, VINE_D, 1);
    ellipse(ctx, 9, 10, 8, 7, O);
    ellipse(ctx, 9, 10, 7, 6, PERSIMMON);
    ellipse(ctx, 7, 8, 3, 2, PERSIMMON_L);
    ellipse(ctx, 11, 12, 3, 2, PERSIMMON_D);
    rect(ctx, 8, 1, 2, 4, O);
    rect(ctx, 8, 1, 1, 3, TREANT);
    poly(ctx, [[5, 4], [9, 3], [7, 6]], O);
    poly(ctx, [[6, 4], [9, 4], [7, 5]], VINE_L);
    poly(ctx, [[13, 4], [9, 3], [11, 6]], O);
    poly(ctx, [[12, 4], [9, 4], [11, 5]], VINE);
    rect(ctx, 5, 9, 2, 2, O);
    rect(ctx, 11, 9, 2, 2, O);
    rect(ctx, 5, 9, 1, 1, EYE);
    rect(ctx, 12, 9, 1, 1, EYE);
    rect(ctx, 7, 12, 4, 1, O);
    rect(ctx, 8, 12, 2, 1, '#3b1a12');
  };
  makePixelTexture(scene, 'persimmon-0', 18, 19, 3, draw(0));
  makePixelTexture(scene, 'persimmon-1', 18, 19, 3, draw(1));
}

function makeShaman(scene: Phaser.Scene): void {
  const draw = (frame: number) => (ctx: CanvasRenderingContext2D) => {
    poly(
      ctx,
      [
        [5, 11],
        [12, 11],
        [15, 21],
        [10, 19 + frame],
        [6, 21],
        [2, 20],
      ],
      O,
    );
    poly(
      ctx,
      [
        [6, 12],
        [11, 12],
        [13, 20],
        [10, 18 + frame],
        [6, 20],
        [4, 19],
      ],
      SPORE_D,
    );
    rect(ctx, 6, 14, 6, 1, SPORE);
    rect(ctx, 7, 16, 4, 1, GOLD_D);
    rect(ctx, 11, 13, 2, 5, O);
    rect(ctx, 12, 14, 1, 3, SPORE_L);
    line(ctx, 15, 5, 15, 20, O, 2);
    line(ctx, 15, 5, 15, 20, TREANT_L, 1);
    ellipse(ctx, 15, 5 - frame, 3, 3, O);
    ellipse(ctx, 15, 5 - frame, 2, 2, '#9fffc0');
    rect(ctx, 14, 4 - frame, 1, 1, '#f4ffd8');
    ellipse(ctx, 8, 6, 7, 4, O);
    ellipse(ctx, 8, 6, 6, 3, SPORE);
    ellipse(ctx, 8, 4, 5, 2, SPORE_L);
    rect(ctx, 4, 7, 8, 2, SPORE_D);
    rect(ctx, 6, 7, 1, 1, '#9fffc0');
    rect(ctx, 9, 7, 1, 1, '#9fffc0');
    rect(ctx, 6, 9, 4, 1, O);
    rect(ctx, 1, 13, 2, 3, O);
    rect(ctx, 2, 13, 1, 2, SKIN_D);
    rect(ctx, 4, 12 + frame, 1, 1, '#9fffc0');
    rect(ctx, 11, 9 - frame, 1, 1, '#9fffc0');
  };
  makePixelTexture(scene, 'shaman-0', 18, 22, 3, draw(0));
  makePixelTexture(scene, 'shaman-1', 18, 22, 3, draw(1));
}

function makeAlgae(scene: Phaser.Scene): void {
  const draw = (frame: number) => (ctx: CanvasRenderingContext2D) => {
    rect(ctx, 9, 12, 2, 9, O);
    rect(ctx, 9, 12, 1, 8, VINE);
    rect(ctx, 5, 21, 3, 2, O);
    rect(ctx, 12, 21, 3, 2, O);
    poly(ctx, [[3, 16], [9, 15], [9, 18], [4, 19]], O);
    poly(ctx, [[4, 16], [9, 16], [9, 18], [5, 18]], VINE_L);
    poly(ctx, [[15, 13], [10, 14], [10, 17], [15, 16]], O);
    poly(ctx, [[15, 14], [10, 15], [10, 16], [15, 15]], VINE);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + frame * 0.14;
      const px = 10 + Math.cos(a) * 6;
      const py = 8 + Math.sin(a) * 5;
      ellipse(ctx, px, py, 2.4, 2, O);
      ellipse(ctx, px, py, 1.7, 1.3, i % 2 === 0 ? ALGAE : ALGAE_L);
    }
    ellipse(ctx, 10, 8, 4, 3.5, O);
    ellipse(ctx, 10, 8, 3, 2.5, ALGAE_D);
    ellipse(ctx, 10, 8, 1.5, 1.5, '#bff4ff');
    rect(ctx, 9, 8, 2, 1, O);
    rect(ctx, 7, 4, 1, 1, '#d8f8ff');
    rect(ctx, 14, 10 - frame, 1, 1, ALGAE_L);
  };
  makePixelTexture(scene, 'algae-0', 20, 23, 3, draw(0));
  makePixelTexture(scene, 'algae-1', 20, 23, 3, draw(1));
}

function makeLurker(scene: Phaser.Scene): void {
  const draw = (frame: number) => (ctx: CanvasRenderingContext2D) => {
    ellipse(ctx, 6, 9, 5, 3, O);
    ellipse(ctx, 11, 8, 5, 3, O);
    ellipse(ctx, 16, 9, 5, 3, O);
    ellipse(ctx, 6, 9, 4, 2, VINE_D);
    ellipse(ctx, 11, 8, 4, 2, VINE);
    ellipse(ctx, 16, 9, 4, 2, VINE_D);
    rect(ctx, 3, 7, 3, 1, VINE_L);
    rect(ctx, 9, 6, 3, 1, VINE_L);
    rect(ctx, 14, 7, 3, 1, VINE_L);
    for (let i = 0; i < 5; i++) {
      const x = 3 + i * 3;
      poly(ctx, [[x, 6], [x + 1, 3], [x + 2, 6]], O);
      poly(ctx, [[x + 1, 6], [x + 1, 4], [x + 2, 6]], VINE);
    }
    poly(ctx, [[19, 9], [22, 10 + frame], [19, 11]], O);
    poly(ctx, [[19, 9], [21, 10 + frame], [19, 10]], VINE);
    ellipse(ctx, 17, 8, 2, 2, O);
    rect(ctx, 16, 8, 1, 1, '#9fffc0');
    rect(ctx, 18, 8, 1, 1, '#9fffc0');
    poly(ctx, [[1, 11], [3, 8], [4, 12]], O);
    poly(ctx, [[2, 11], [3, 9], [3, 11]], VINE_L);
  };
  makePixelTexture(scene, 'lurker-0', 23, 14, 3, draw(0));
  makePixelTexture(scene, 'lurker-1', 23, 14, 3, draw(1));
}

function makeSapling(scene: Phaser.Scene): void {
  const draw = (frame: number) => (ctx: CanvasRenderingContext2D) => {
    rect(ctx, 4, 21, 4, 3, O);
    rect(ctx, 12, 21, 4, 3, O);
    rect(ctx, 5, 22, 2, 1, TREANT_D);
    rect(ctx, 13, 22, 2, 1, TREANT_D);
    poly(
      ctx,
      [
        [5, 8],
        [15, 8],
        [15, 22],
        [11, 22],
        [10, 19],
        [8, 22],
        [5, 22],
      ],
      O,
    );
    rect(ctx, 6, 9, 8, 13, TREANT);
    rect(ctx, 6, 9, 3, 12, TREANT_L);
    rect(ctx, 11, 12, 2, 9, TREANT_D);
    line(ctx, 8, 11, 6, 15, TREANT_D, 1);
    line(ctx, 11, 16, 13, 19, TREANT_D, 1);
    poly(ctx, [[5, 8], [0, 11 + frame], [3, 13], [6, 10]], O);
    poly(ctx, [[5, 9], [1, 11 + frame], [3, 12], [6, 10]], TREANT_L);
    poly(ctx, [[15, 8], [20, 11 - frame], [17, 13], [14, 10]], O);
    poly(ctx, [[15, 9], [19, 11 - frame], [17, 12], [14, 10]], TREANT);
    ellipse(ctx, 5, 6, 5, 4, O);
    ellipse(ctx, 13, 6, 5, 4, O);
    ellipse(ctx, 9, 4, 6, 4, O);
    ellipse(ctx, 5, 6, 4, 3, VINE);
    ellipse(ctx, 13, 6, 4, 3, VINE_D);
    ellipse(ctx, 9, 4, 5, 3, VINE_L);
    rect(ctx, 7, 5, 1, 1, VINE_L);
    rect(ctx, 11, 3, 2, 1, VINE);
    rect(ctx, 8, 13, 2, 2, O);
    rect(ctx, 11, 13, 2, 2, O);
    rect(ctx, 8, 13, 1, 1, '#9fffc0');
    rect(ctx, 12, 13, 1, 1, '#9fffc0');
    rect(ctx, 9, 16, 3, 1, TREANT_D);
    ellipse(ctx, 10, 18, 2, 2, O);
    ellipse(ctx, 10, 18, 1, 1, '#9fffc0');
    rect(ctx, 14, 14 + frame, 1, 1, '#9fffc0');
  };
  makePixelTexture(scene, 'sapling-0', 21, 24, 3, draw(0));
  makePixelTexture(scene, 'sapling-1', 21, 24, 3, draw(1));
}

function makeDartHunter(scene: Phaser.Scene): void {
  const draw = (frame: number) => (ctx: CanvasRenderingContext2D) => {
    rect(ctx, 3, 14, 3, 4, O);
    rect(ctx, 8, 14, 3, 4, O);
    rect(ctx, 4, 15, 1, 2, VINE_D);
    rect(ctx, 9, 15, 1, 2, VINE_D);
    rect(ctx, 3, 8, 9, 7, O);
    rect(ctx, 4, 8, 7, 6, GOBLIN_D);
    rect(ctx, 4, 9, 7, 2, VINE);
    rect(ctx, 4, 13, 7, 1, LEATHER);
    rect(ctx, 2, 9, 2, 5, O);
    rect(ctx, 11, 9, 2, 5, O);
    rect(ctx, 3, 10, 1, 3, GOBLIN);
    rect(ctx, 11, 10, 1, 3, GOBLIN);
    rect(ctx, 3, 2, 9, 7, O);
    rect(ctx, 4, 3, 7, 5, GOBLIN);
    poly(ctx, [[3, 3], [1, 1], [2, 6]], O);
    poly(ctx, [[11, 3], [14, 1], [12, 6]], O);
    rect(ctx, 4, 2, 7, 2, VINE_D);
    rect(ctx, 5, 4, 1, 2, '#9fffc0');
    rect(ctx, 9, 4, 1, 2, '#9fffc0');
    rect(ctx, 4, 7, 7, 1, O);
    line(ctx, 11, 10, 16, 8, O, 2);
    line(ctx, 11, 10, 16, 8, TREANT_L, 1);
    line(ctx, 14, 9, 15, 7 + frame, '#9fffc0', 1);
    rect(ctx, 5, 11, 1, 2, '#9fffc0');
    rect(ctx, 9, 11, 1, 1, '#9fffc0');
  };
  makePixelTexture(scene, 'dart-0', 17, 18, 3, draw(0));
  makePixelTexture(scene, 'dart-1', 17, 18, 3, draw(1));
}

function makeMaskElite(scene: Phaser.Scene): void {
  const draw = (frame: number) => (ctx: CanvasRenderingContext2D) => {
    // robe
    poly(
      ctx,
      [
        [6, 15],
        [22, 15],
        [26, 30],
        [20, 28 + frame],
        [16, 31 - frame],
        [12, 28 + frame],
        [3, 30],
      ],
      O,
    );
    poly(
      ctx,
      [
        [7, 16],
        [21, 16],
        [24, 28],
        [19, 26 + frame],
        [16, 29 - frame],
        [13, 26 + frame],
        [5, 28],
      ],
      ROBE,
    );
    rect(ctx, 10, 18, 8, 1, GOLD_D);
    rect(ctx, 12, 19, 4, 1, GOLD);
    // arms
    poly(ctx, [[7, 18], [2, 23], [5, 25], [9, 21]], O);
    poly(ctx, [[21, 18], [26, 23], [23, 25], [19, 21]], O);
    // mask
    rect(ctx, 7, 2, 14, 14, O);
    rect(ctx, 8, 3, 12, 12, BONE);
    rect(ctx, 8, 3, 12, 2, '#f4ecd7');
    poly(ctx, [[7, 4], [3, 0], [5, 8]], O);
    poly(ctx, [[8, 4], [4, 1], [6, 7]], BONE_D);
    poly(ctx, [[21, 4], [25, 0], [23, 8]], O);
    poly(ctx, [[20, 4], [24, 1], [22, 7]], BONE_D);
    // red markings
    rect(ctx, 9, 5, 3, 2, MASK_RED);
    rect(ctx, 16, 5, 3, 2, MASK_RED);
    rect(ctx, 12, 4, 1, 5, MASK_RED);
    rect(ctx, 8, 9, 3, 1, MASK_RED);
    rect(ctx, 17, 9, 3, 1, MASK_RED);
    // eyes
    rect(ctx, 10, 7, 2, 2, O);
    rect(ctx, 16, 7, 2, 2, O);
    rect(ctx, 10, 7, 1, 1, '#8fe15b');
    rect(ctx, 16, 7, 1, 1, '#8fe15b');
    // mouth
    for (let i = 0; i < 5; i++) {
      rect(ctx, 9 + i * 2, 11, 1, 2, O);
    }
    rect(ctx, 9, 13, 10, 1, BONE_D);
    // aura sparks
    rect(ctx, 5, 12 + frame, 1, 1, '#8fe15b');
    rect(ctx, 26, 10 - frame, 1, 1, '#8fe15b');
  };
  makePixelTexture(scene, 'maskElite-0', 28, 32, 3, draw(0));
  makePixelTexture(scene, 'maskElite-1', 28, 32, 3, draw(1));
}

function makeBoss(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'boss', 44, 52, 3, (ctx) => {
    // robe
    poly(
      ctx,
      [
        [10, 22],
        [34, 22],
        [40, 50],
        [31, 47],
        [26, 52],
        [20, 48],
        [13, 52],
        [4, 49],
      ],
      O,
    );
    poly(
      ctx,
      [
        [11, 23],
        [33, 23],
        [38, 48],
        [30, 45],
        [26, 50],
        [20, 46],
        [14, 50],
        [6, 47],
      ],
      ROBE,
    );
    // robe trim
    rect(ctx, 13, 26, 18, 2, GOLD_D);
    rect(ctx, 15, 28, 14, 1, GOLD);
    rect(ctx, 12, 40, 20, 2, ROBE_D);
    for (let i = 0; i < 4; i++) {
      rect(ctx, 15 + i * 4, 34, 2, 2, '#8fe15b');
    }
    // arms
    poly(ctx, [[10, 24], [2, 30], [4, 35], [12, 29]], O);
    poly(ctx, [[34, 24], [42, 30], [40, 35], [32, 29]], O);
    poly(ctx, [[9, 25], [4, 30], [5, 32], [11, 28]], GOBLIN_D);
    poly(ctx, [[35, 25], [40, 30], [39, 32], [33, 28]], GOBLIN_D);
    // claws
    for (let i = 0; i < 3; i++) {
      rect(ctx, 2 + i, 33 - i, 1, 3, BONE_D);
      rect(ctx, 41 - i, 33 - i, 1, 3, BONE_D);
    }
    // head
    rect(ctx, 12, 4, 20, 20, O);
    rect(ctx, 13, 5, 18, 17, BONE);
    rect(ctx, 13, 5, 18, 2, '#f6efdb');
    // horns
    poly(ctx, [[12, 8], [5, 0], [8, 11], [14, 11]], O);
    poly(ctx, [[13, 8], [7, 2], [9, 10], [14, 10]], BONE_D);
    poly(ctx, [[32, 8], [39, 0], [36, 11], [30, 11]], O);
    poly(ctx, [[31, 8], [37, 2], [35, 10], [30, 10]], BONE_D);
    // red mask markings
    rect(ctx, 15, 8, 4, 2, MASK_RED);
    rect(ctx, 25, 8, 4, 2, MASK_RED);
    rect(ctx, 21, 7, 2, 6, MASK_RED);
    rect(ctx, 14, 13, 5, 1, MASK_RED);
    rect(ctx, 25, 13, 5, 1, MASK_RED);
    // eyes
    rect(ctx, 17, 10, 3, 3, O);
    rect(ctx, 25, 10, 3, 3, O);
    rect(ctx, 18, 11, 1, 1, '#ff7b3d');
    rect(ctx, 26, 11, 1, 1, '#ff7b3d');
    // mouth
    for (let i = 0; i < 7; i++) rect(ctx, 16 + i * 2, 17, 1, 3, O);
    rect(ctx, 16, 20, 13, 1, BONE_D);
    // staff
    rect(ctx, 37, 6, 3, 44, O);
    rect(ctx, 38, 8, 1, 40, LEATHER_L);
    ellipse(ctx, 38, 5, 5, 5, O);
    ellipse(ctx, 38, 5, 4, 4, '#3b6b45');
    ellipse(ctx, 37, 4, 2, 2, '#b7e08a');
    rect(ctx, 36, 3, 1, 1, '#f6ffdf');
    // necklace
    for (let i = 0; i < 5; i++) {
      ellipse(ctx, 16 + i * 3, 23, 1.2, 1.2, BONE_D);
    }
    // floating stones
    rect(ctx, 2, 43, 3, 3, '#4c5a4a');
    rect(ctx, 40, 42, 4, 3, '#4c5a4a');
  });
}

function makeTotem(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'totem', 16, 30, 3, (ctx) => {
    rect(ctx, 2, 25, 12, 4, O);
    rect(ctx, 3, 24, 10, 2, '#4b5547');
    rect(ctx, 5, 8, 6, 17, O);
    rect(ctx, 6, 9, 4, 15, '#5c6656');
    rect(ctx, 7, 10, 1, 12, '#7a8a70');
    // mask
    rect(ctx, 3, 2, 10, 9, O);
    rect(ctx, 4, 3, 8, 7, BONE);
    rect(ctx, 4, 3, 8, 1, '#f4ecd7');
    poly(ctx, [[3, 3], [1, 0], [2, 6]], O);
    poly(ctx, [[13, 3], [15, 0], [14, 6]], O);
    rect(ctx, 5, 5, 2, 2, O);
    rect(ctx, 9, 5, 2, 2, O);
    rect(ctx, 5, 5, 1, 1, '#8fe15b');
    rect(ctx, 9, 5, 1, 1, '#8fe15b');
    rect(ctx, 6, 8, 4, 1, MASK_RED);
    // runes
    rect(ctx, 7, 13, 2, 1, GOLD);
    rect(ctx, 6, 16, 4, 1, GOLD_D);
    rect(ctx, 7, 19, 2, 1, GOLD);
    // moss
    rect(ctx, 6, 23, 4, 1, '#4f7f3d');
    rect(ctx, 4, 24, 1, 1, '#4f7f3d');
  });
}

function makeChest(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'chest-closed', 24, 20, 3, (ctx) => {
    rect(ctx, 2, 6, 20, 13, O);
    rect(ctx, 3, 7, 18, 11, '#5a3a22');
    rect(ctx, 3, 7, 18, 3, '#7b5230');
    rect(ctx, 4, 10, 16, 1, GOLD_D);
    rect(ctx, 4, 15, 16, 1, GOLD_D);
    rect(ctx, 10, 10, 4, 6, O);
    rect(ctx, 11, 10, 2, 5, GOLD);
    rect(ctx, 11, 13, 2, 2, O);
    rect(ctx, 2, 17, 20, 3, O);
    rect(ctx, 3, 17, 18, 2, LEATHER);
    // lock
    rect(ctx, 11, 12, 2, 1, GOLD_D);
  });
  makePixelTexture(scene, 'chest-open', 24, 22, 3, (ctx) => {
    poly(ctx, [[2, 7], [22, 7], [20, 1], [4, 1]], O);
    poly(ctx, [[4, 6], [20, 6], [18, 2], [6, 2]], '#7b5230');
    rect(ctx, 2, 9, 20, 12, O);
    rect(ctx, 3, 10, 18, 10, '#5a3a22');
    rect(ctx, 4, 10, 16, 2, '#2b1a10');
    rect(ctx, 4, 16, 16, 1, GOLD_D);
    // glow
    ellipse(ctx, 12, 14, 7, 3, 'rgba(143,225,91,0.35)');
    rect(ctx, 10, 11, 1, 1, '#f6ffdf');
    rect(ctx, 13, 9, 1, 1, '#f6ffdf');
  });
}

function makeMerchant(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'merchant', 18, 20, 3, (ctx) => {
    rect(ctx, 5, 16, 3, 4, O);
    rect(ctx, 10, 16, 3, 4, O);
    // cloak
    poly(ctx, [[5, 7], [13, 7], [16, 19], [2, 19]], O);
    poly(ctx, [[6, 8], [12, 8], [14, 18], [4, 18]], '#3f5a3b');
    poly(ctx, [[7, 8], [11, 8], [12, 16], [6, 16]], '#55774c');
    // hood/face
    rect(ctx, 4, 2, 10, 8, O);
    rect(ctx, 5, 3, 8, 6, '#314a31');
    rect(ctx, 6, 5, 6, 3, '#1a2a1a');
    rect(ctx, 7, 6, 1, 1, '#8fe15b');
    rect(ctx, 10, 6, 1, 1, '#8fe15b');
    // staff
    rect(ctx, 14, 6, 1, 13, LEATHER_DARK);
    ellipse(ctx, 14, 5, 3, 3, O);
    ellipse(ctx, 14, 5, 2, 2, '#d9b35c');
    // gold trim
    rect(ctx, 7, 10, 5, 1, GOLD_D);
  });
}

const LEATHER_DARK = '#4a3220';

export function makePedestal(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'pedestal', 24, 12, 3, (ctx) => {
    rect(ctx, 2, 8, 20, 4, O);
    rect(ctx, 3, 9, 18, 2, '#4b5547');
    rect(ctx, 6, 3, 12, 6, O);
    rect(ctx, 7, 4, 10, 4, '#5c6656');
    rect(ctx, 8, 4, 8, 1, '#7a8a70');
  });
}