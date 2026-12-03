import Phaser from 'phaser';
import { makeMapStyleTextures } from './mapTextures';
import {
  makePixelTexture,
  makeSmoothTexture,
  rect,
  poly,
  ellipse,
  line,
  ring,
  arc,
  glowSprite,
  hash01,
} from './pixel';

export function makeEnvironmentTextures(scene: Phaser.Scene): void {
  makeTiles(scene);
  makeProps(scene);
  makeThemeTiles(scene);
  makeThemeProps(scene);
  makeMapStyleTextures(scene);
  makeProjectiles(scene);
  makeEffects(scene);
  makeUiIcons(scene);
  makeOverlays(scene);
  makeTouch(scene);
}

function makeThemeTiles(scene: Phaser.Scene): void {
  for (let v = 0; v < 4; v++) {
    makePixelTexture(scene, `floor-tomb-${v}`, 16, 16, 2, (ctx) => {
      rect(ctx, 0, 0, 16, 16, '#1c1e26');
      rect(ctx, 0, 0, 16, 1, '#15171d');
      const off = v % 2 === 0 ? 0 : 8;
      line(ctx, 0, 0, 16, 0, '#272a34', 1);
      line(ctx, off, 7, 16, 7, '#11131a', 1);
      line(ctx, 0, 8, 16, 8, '#262933', 1);
      line(ctx, 0, 15, 16, 15, '#11131a', 1);
      line(ctx, 0, 7, off, 7, '#2c2f3a', 1);
      for (let i = 0; i < 5; i++) {
        const x = Math.floor(hash01(v, i, 21) * 15);
        const y = Math.floor(hash01(v, i, 22) * 15);
        rect(ctx, x, y, 1 + Math.floor(hash01(v, i, 23) * 2), 1, i % 2 === 0 ? '#252832' : '#30333e');
      }
      if (v === 1) {
        line(ctx, 3, 2, 5, 5, '#0e1015', 1);
        line(ctx, 5, 5, 4, 7, '#0e1015', 1);
        rect(ctx, 10, 11, 2, 1, '#c9c2a6');
      }
      if (v === 3) {
        rect(ctx, 2, 10, 3, 1, '#c9c2a6');
        rect(ctx, 2, 9, 1, 1, '#a8a186');
        line(ctx, 9, 3, 12, 3, '#0e1015', 1);
      }
      rect(ctx, 6 + v, 12, 2, 1, '#3a3d47');
    });

    makePixelTexture(scene, `floor-forge-${v}`, 16, 16, 2, (ctx) => {
      rect(ctx, 0, 0, 16, 16, '#201613');
      rect(ctx, 0, 0, 16, 1, '#150d0b');
      const off = v % 2 === 0 ? 0 : 8;
      line(ctx, off, 0, off, 16, '#120c0a', 1);
      line(ctx, 0, 8, 16, 8, '#120c0a', 1);
      rect(ctx, 0, 8, 16, 1, '#2b1d18');
      rect(ctx, 0, 0, 16, 1, '#33231d');
      for (let i = 0; i < 5; i++) {
        const x = Math.floor(hash01(v, i, 31) * 15);
        const y = Math.floor(hash01(v, i, 32) * 15);
        rect(ctx, x, y, 1 + Math.floor(hash01(v, i, 33) * 2), 1, i % 2 === 0 ? '#2a1d18' : '#382821');
      }
      const px = 2 + Math.floor(hash01(v, 9, 39) * 10);
      rect(ctx, px, 12, 3, 1, '#4a3a32');
      rect(ctx, px, 12, 1, 1, '#5c4a40');
      if (v === 1) {
        line(ctx, 2, 3, 5, 3, '#8a2f16', 1);
        line(ctx, 5, 3, 6, 5, '#c0451c', 1);
        rect(ctx, 6, 5, 1, 1, '#ff8a3d');
      }
      if (v === 3) {
        line(ctx, 13, 2, 10, 5, '#7a2913', 1);
        rect(ctx, 9, 5, 1, 1, '#e0602a');
        rect(ctx, 4, 10, 1, 1, '#ff8a3d');
      }
    });
  }

  makePixelTexture(scene, 'wall-tomb', 16, 16, 2, (ctx) => {
    rect(ctx, 0, 0, 16, 16, '#12141a');
    rect(ctx, 0, 0, 8, 8, '#2a2d38');
    rect(ctx, 8, 0, 8, 8, '#252832');
    rect(ctx, 0, 8, 8, 8, '#252832');
    rect(ctx, 8, 8, 8, 8, '#2a2d38');
    rect(ctx, 1, 1, 6, 1, '#3b3f4d');
    rect(ctx, 9, 1, 6, 1, '#323641');
    rect(ctx, 1, 9, 6, 1, '#323641');
    rect(ctx, 9, 9, 6, 1, '#3b3f4d');
    line(ctx, 8, 0, 8, 16, '#0c0e13', 1);
    line(ctx, 0, 8, 16, 8, '#0c0e13', 1);
    rect(ctx, 3, 3, 2, 2, '#1c1f27');
    rect(ctx, 4, 2, 1, 1, '#4c5160');
    rect(ctx, 11, 11, 2, 1, '#1c1f27');
    line(ctx, 12, 12, 14, 15, '#0e1015', 1);
    // skull niche
    rect(ctx, 6, 12, 4, 3, '#1b1e26');
    rect(ctx, 7, 12, 2, 2, '#c3bca1');
    rect(ctx, 7, 12, 1, 1, '#0e1015');
    rect(ctx, 8, 13, 1, 1, '#8f8a72');
    // candle soot
    rect(ctx, 1, 0, 2, 1, '#3a3e4a');
  });

  makePixelTexture(scene, 'wall-top-tomb', 16, 16, 2, (ctx) => {
    rect(ctx, 0, 0, 16, 16, '#0c0e13');
    rect(ctx, 0, 3, 16, 13, '#252832');
    rect(ctx, 1, 4, 14, 2, '#3b3f4d');
    rect(ctx, 0, 0, 16, 3, '#4a5060');
    rect(ctx, 1, 0, 4, 1, '#6a7286');
    rect(ctx, 11, 0, 3, 1, '#6a7286');
    rect(ctx, 5, 1, 3, 1, '#545b6d');
    rect(ctx, 0, 3, 16, 1, '#1a1d25');
    rect(ctx, 3, 9, 2, 1, '#31343f');
    rect(ctx, 11, 12, 2, 1, '#31343f');
  });

  makePixelTexture(scene, 'wall-forge', 16, 16, 2, (ctx) => {
    rect(ctx, 0, 0, 16, 16, '#160f0d');
    rect(ctx, 0, 0, 8, 7, '#2a1d18');
    rect(ctx, 8, 0, 8, 7, '#241813');
    rect(ctx, 0, 7, 9, 9, '#241813');
    rect(ctx, 9, 7, 7, 9, '#2a1d18');
    rect(ctx, 1, 1, 6, 1, '#412b22');
    rect(ctx, 9, 1, 5, 1, '#38251e');
    rect(ctx, 1, 8, 6, 1, '#38251e');
    rect(ctx, 10, 8, 5, 1, '#412b22');
    line(ctx, 8, 0, 8, 16, '#0e0908', 1);
    line(ctx, 0, 7, 16, 7, '#0e0908', 1);
    // molten seams
    line(ctx, 2, 4, 5, 4, '#7a2913', 1);
    rect(ctx, 5, 4, 1, 1, '#c0451c');
    line(ctx, 11, 13, 14, 10, '#6e2410', 1);
    rect(ctx, 14, 9, 1, 1, '#e0602a');
    rect(ctx, 6, 10, 1, 1, '#ff8a3d');
    rect(ctx, 12, 3, 1, 1, '#3a2a22');
    rect(ctx, 3, 14, 2, 1, '#3a2a22');
  });

  makePixelTexture(scene, 'wall-top-forge', 16, 16, 2, (ctx) => {
    rect(ctx, 0, 0, 16, 16, '#0e0908');
    rect(ctx, 0, 3, 16, 13, '#241813');
    rect(ctx, 1, 4, 14, 2, '#3d2a21');
    rect(ctx, 0, 0, 16, 3, '#5a382a');
    rect(ctx, 1, 0, 4, 1, '#7d4a34');
    rect(ctx, 11, 0, 3, 1, '#7d4a34');
    rect(ctx, 6, 1, 3, 1, '#4a2f24');
    rect(ctx, 0, 3, 16, 1, '#170f0c');
    rect(ctx, 4, 9, 2, 1, '#33231d');
    rect(ctx, 12, 12, 2, 1, '#33231d');
    rect(ctx, 8, 6, 1, 1, '#d95a22');
  });
}

function makeTiles(scene: Phaser.Scene): void {
  for (let v = 0; v < 4; v++) {
    makePixelTexture(scene, `floor-${v}`, 16, 16, 2, (ctx) => {
      rect(ctx, 0, 0, 16, 16, '#1a3827');
      rect(ctx, 0, 0, 16, 1, '#163020');
      // stone joints
      const off = v % 2 === 0 ? 0 : 4;
      line(ctx, off, 0, off, 16, '#132b1d', 1);
      line(ctx, 0, 5 + off / 2, 16, 5 + off / 2, '#132b1d', 1);
      line(ctx, 0, 12, 16, 12, '#152d1f', 1);
      // moss patches
      for (let i = 0; i < 5; i++) {
        const x = Math.floor(hash01(v, i, 1) * 15);
        const y = Math.floor(hash01(v, i, 2) * 15);
        const w = 1 + Math.floor(hash01(v, i, 3) * 3);
        rect(ctx, x, y, w, 1, i % 2 === 0 ? '#244a32' : '#2c5638');
      }
      // brighter moss tuft
      if (v !== 1) {
        rect(ctx, 3 + v * 3, 8, 2, 1, '#3b6b3f');
        rect(ctx, 4 + v * 3, 7, 1, 1, '#4f7f3d');
      }
      // pebble
      const px = 2 + Math.floor(hash01(v, 9, 9) * 10);
      rect(ctx, px, 13, 2, 1, '#2c4433');
      rect(ctx, px, 13, 1, 1, '#3d5a42');
      // faint root
      if (v === 2 || v === 3) {
        line(ctx, 0, 3, 5, 4, '#25452f', 1);
        line(ctx, 5, 4, 8, 3, '#25452f', 1);
      }
    });
  }

  makePixelTexture(scene, 'wall', 16, 16, 2, (ctx) => {
    rect(ctx, 0, 0, 16, 16, '#101e16');
    // stones
    rect(ctx, 0, 0, 7, 7, '#26382b');
    rect(ctx, 7, 0, 9, 7, '#223326');
    rect(ctx, 0, 7, 9, 9, '#223326');
    rect(ctx, 9, 7, 7, 9, '#26382b');
    rect(ctx, 1, 1, 5, 1, '#354b39');
    rect(ctx, 8, 1, 7, 1, '#2d4233');
    rect(ctx, 1, 8, 7, 1, '#2d4233');
    rect(ctx, 10, 8, 5, 1, '#354b39');
    line(ctx, 7, 0, 7, 16, '#0b1610', 1);
    line(ctx, 0, 7, 16, 7, '#0b1610', 1);
    // moss veins
    rect(ctx, 1, 0, 3, 1, '#3f6b3a');
    rect(ctx, 12, 0, 3, 1, '#4f7f3d');
    rect(ctx, 3, 2, 1, 1, '#4f7f3d');
    rect(ctx, 13, 3, 1, 1, '#3f6b3a');
    rect(ctx, 2, 15, 4, 1, '#4f7f3d');
    rect(ctx, 9, 14, 2, 1, '#3f6b3a');
    // root
    line(ctx, 0, 11, 3, 12, '#3b2a1b', 1);
    line(ctx, 3, 12, 5, 11, '#3b2a1b', 1);
  });

  makePixelTexture(scene, 'wall-top', 16, 16, 2, (ctx) => {
    rect(ctx, 0, 0, 16, 16, '#0b1610');
    rect(ctx, 0, 3, 16, 13, '#26382b');
    rect(ctx, 1, 4, 14, 2, '#354b39');
    rect(ctx, 0, 0, 16, 3, '#3f6b3a');
    rect(ctx, 1, 0, 4, 1, '#5f8f49');
    rect(ctx, 12, 0, 3, 1, '#5f8f49');
    rect(ctx, 5, 1, 2, 1, '#4f7f3d');
    rect(ctx, 10, 2, 3, 1, '#2c5638');
  });
}

function makeProps(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'mushroom', 14, 17, 3, (ctx) => {
    rect(ctx, 5, 9, 4, 7, O);
    rect(ctx, 6, 9, 2, 7, '#d9c9a2');
    rect(ctx, 6, 9, 1, 5, '#f0e4c4');
    ellipse(ctx, 7, 7, 7, 5, O);
    ellipse(ctx, 7, 7, 6, 4, '#b8433c');
    ellipse(ctx, 6, 6, 4, 2, '#d9604f');
    rect(ctx, 3, 4, 2, 2, '#f0e4c4');
    rect(ctx, 9, 5, 2, 1, '#f0e4c4');
    rect(ctx, 7, 3, 1, 1, '#f0e4c4');
    rect(ctx, 4, 13, 6, 1, '#1a2a1a');
    ellipse(ctx, 7, 15, 5, 2, 'rgba(0,0,0,0.35)');
  });

  makePixelTexture(scene, 'bush', 22, 17, 3, (ctx) => {
    ellipse(ctx, 11, 15, 10, 2, 'rgba(0,0,0,0.32)');
    ellipse(ctx, 6, 10, 6, 6, O);
    ellipse(ctx, 16, 10, 6, 6, O);
    ellipse(ctx, 11, 8, 7, 7, O);
    ellipse(ctx, 6, 10, 5, 5, '#2c5638');
    ellipse(ctx, 16, 10, 5, 5, '#2c5638');
    ellipse(ctx, 11, 8, 6, 6, '#3b6b3f');
    ellipse(ctx, 9, 6, 4, 3, '#4f7f3d');
    rect(ctx, 6, 9, 2, 1, '#6a9b4e');
    rect(ctx, 15, 11, 2, 1, '#6a9b4e');
    // berries
    rect(ctx, 7, 11, 1, 1, '#d9604f');
    rect(ctx, 14, 8, 1, 1, '#d9604f');
    rect(ctx, 12, 13, 1, 1, '#d9604f');
  });

  makePixelTexture(scene, 'rock', 22, 15, 3, (ctx) => {
    ellipse(ctx, 11, 14, 10, 2, 'rgba(0,0,0,0.32)');
    poly(ctx, [[2, 13], [4, 6], [9, 3], [16, 4], [20, 9], [18, 13]], O);
    poly(ctx, [[3, 12], [5, 7], [9, 4], [15, 5], [18, 9], [17, 12]], '#4c5a4a');
    poly(ctx, [[5, 8], [9, 5], [14, 6], [12, 10], [7, 11]], '#5c6b58');
    rect(ctx, 8, 6, 3, 1, '#7a8a70');
    rect(ctx, 4, 11, 5, 1, '#3b6b3f');
    rect(ctx, 14, 11, 2, 1, '#3b6b3f');
  });

  makePixelTexture(scene, 'root', 26, 36, 3, (ctx) => {
    ellipse(ctx, 13, 34, 12, 3, 'rgba(0,0,0,0.34)');
    poly(ctx, [[4, 35], [7, 8], [11, 2], [15, 2], [19, 9], [22, 35]], O);
    poly(ctx, [[6, 34], [8, 9], [11, 4], [15, 4], [18, 10], [20, 34]], '#4a3220');
    poly(ctx, [[8, 33], [9, 10], [12, 6], [14, 6], [17, 11], [18, 33]], '#66482c');
    line(ctx, 11, 8, 13, 31, '#7b5a36', 1);
    line(ctx, 15, 10, 14, 29, '#3a2819', 1);
    // branches
    poly(ctx, [[8, 14], [1, 8], [2, 5], [9, 11]], O);
    poly(ctx, [[17, 12], [24, 5], [25, 8], [18, 15]], O);
    line(ctx, 4, 8, 2, 6, '#4a3220', 1);
    line(ctx, 22, 7, 24, 5, '#4a3220', 1);
    // moss
    rect(ctx, 8, 10, 3, 1, '#3b6b3f');
    rect(ctx, 16, 18, 2, 1, '#4f7f3d');
    rect(ctx, 9, 27, 4, 1, '#2c5638');
  });

  makePixelTexture(scene, 'fern', 16, 13, 3, (ctx) => {
    ellipse(ctx, 8, 12, 6, 1, 'rgba(0,0,0,0.25)');
    line(ctx, 8, 12, 8, 4, '#3b6b3f', 1);
    line(ctx, 8, 9, 3, 5, '#4f7f3d', 1);
    line(ctx, 8, 8, 13, 4, '#4f7f3d', 1);
    line(ctx, 8, 6, 5, 2, '#5f8f49', 1);
    line(ctx, 8, 6, 11, 2, '#5f8f49', 1);
    rect(ctx, 3, 5, 1, 1, '#6a9b4e');
    rect(ctx, 13, 4, 1, 1, '#6a9b4e');
  });

  makePixelTexture(scene, 'vines', 32, 32, 2, (ctx) => {
    rect(ctx, 0, 0, 32, 32, 'rgba(40,85,52,0.18)');
    for (let i = 0; i < 4; i++) {
      const y = 4 + i * 8;
      line(ctx, 0, y, 10, y + 3, '#2c5638', 1);
      line(ctx, 10, y + 3, 20, y - 1, '#3b6b3f', 1);
      line(ctx, 20, y - 1, 32, y + 2, '#2c5638', 1);
    }
    rect(ctx, 6, 8, 2, 1, '#4f7f3d');
    rect(ctx, 24, 17, 2, 1, '#4f7f3d');
    rect(ctx, 14, 26, 2, 1, '#4f7f3d');
  });

  makePixelTexture(scene, 'altar', 40, 24, 3, (ctx) => {
    ellipse(ctx, 20, 22, 18, 3, 'rgba(0,0,0,0.34)');
    rect(ctx, 3, 17, 34, 5, O);
    rect(ctx, 4, 18, 32, 3, '#4b5547');
    rect(ctx, 7, 10, 26, 8, O);
    rect(ctx, 8, 11, 24, 6, '#5c6656');
    rect(ctx, 10, 12, 20, 1, '#7a8a70');
    rect(ctx, 9, 15, 22, 1, '#3d4a3d');
    // runes
    rect(ctx, 14, 13, 2, 2, '#8fe15b');
    rect(ctx, 19, 13, 2, 2, '#d9b35c');
    rect(ctx, 24, 13, 2, 2, '#8fe15b');
    // bowl
    ellipse(ctx, 20, 9, 7, 3, O);
    ellipse(ctx, 20, 9, 6, 2, '#314a31');
    ellipse(ctx, 20, 8, 4, 1.5, 'rgba(143,225,91,0.45)');
  });

  makePixelTexture(scene, 'brazier', 16, 22, 3, (ctx) => {
    ellipse(ctx, 8, 21, 6, 2, 'rgba(0,0,0,0.3)');
    rect(ctx, 5, 12, 6, 9, O);
    rect(ctx, 6, 13, 4, 7, '#4c5a4a');
    rect(ctx, 7, 14, 1, 5, '#6b7a62');
    rect(ctx, 2, 8, 12, 5, O);
    rect(ctx, 3, 9, 10, 3, '#5c6656');
    ellipse(ctx, 8, 8, 5, 2, '#2c2c22');
    // flame
    poly(ctx, [[8, 0], [11, 5], [9, 7], [7, 5], [5, 7], [6, 3]], '#ff7b3d');
    poly(ctx, [[8, 2], [9, 5], [8, 6], [7, 5]], '#ffd36b');
  });

  makePixelTexture(scene, 'door-thorn-h', 90, 28, 2, (ctx) => {
    rect(ctx, 0, 2, 90, 3, '#3a2a1b');
    rect(ctx, 0, 22, 90, 3, '#3a2a1b');
    for (let i = 0; i < 9; i++) {
      const x = 4 + i * 10;
      poly(ctx, [[x, 26], [x + 3, 10], [x + 7, 26]], O);
      poly(ctx, [[x + 2, 24], [x + 3, 13], [x + 5, 24]], '#5f8f45');
      poly(ctx, [[x + 1, 16], [x - 3, 19], [x + 1, 21]], '#4b7a3a');
      poly(ctx, [[x + 6, 14], [x + 10, 17], [x + 6, 20]], '#4b7a3a');
    }
    rect(ctx, 36, 8, 18, 14, 'rgba(217,75,75,0.18)');
    ring(ctx, 45, 15, 7, 'rgba(217,75,75,0.5)', 1);
  });

  makePixelTexture(scene, 'crate-moss', 26, 24, 3, (ctx) => {
    ellipse(ctx, 13, 23, 12, 2.5, 'rgba(0,0,0,0.38)');
    rect(ctx, 2, 3, 22, 19, O);
    rect(ctx, 3, 4, 20, 17, '#5a4026');
    rect(ctx, 4, 5, 18, 15, '#6d5030');
    for (let i = 0; i < 4; i++) rect(ctx, 5, 7 + i * 3.4, 16, 1, i % 2 ? '#7d6039' : '#4c3621');
    rect(ctx, 2, 6, 22, 2, '#3a3a34');
    rect(ctx, 2, 17, 22, 2, '#3a3a34');
    rect(ctx, 5, 4, 2, 18, '#3a3a34');
    rect(ctx, 19, 4, 2, 18, '#3a3a34');
    rect(ctx, 12, 4, 2, 18, 'rgba(58,58,52,0.75)');
    rect(ctx, 3, 5, 3, 1, '#9a7b4a');
    rect(ctx, 4, 11, 2, 1, '#8fbe58');
    rect(ctx, 17, 20, 3, 1, '#4f7f3d');
    rect(ctx, 19, 5, 1, 2, '#4f7f3d');
  });
  makePixelTexture(scene, 'crate-tomb', 26, 24, 3, (ctx) => {
    ellipse(ctx, 13, 23, 12, 2.5, 'rgba(0,0,0,0.4)');
    rect(ctx, 2, 3, 22, 19, O);
    rect(ctx, 3, 4, 20, 17, '#4a4d58');
    rect(ctx, 4, 5, 18, 15, '#5d616e');
    for (let i = 0; i < 4; i++) rect(ctx, 5, 7 + i * 3.4, 16, 1, i % 2 ? '#6e7382' : '#3d404a');
    rect(ctx, 2, 6, 22, 2, '#24262d');
    rect(ctx, 2, 17, 22, 2, '#24262d');
    rect(ctx, 5, 4, 2, 18, '#b8b29a');
    rect(ctx, 19, 4, 2, 18, '#b8b29a');
    rect(ctx, 11, 5, 4, 3, '#d8d0b2');
    rect(ctx, 12, 6, 2, 1, '#3d414e');
    rect(ctx, 13, 9, 1, 4, 'rgba(143,208,232,0.55)');
    rect(ctx, 6, 20, 4, 1, '#3b5138');
  });
  makePixelTexture(scene, 'crate-forge', 26, 24, 3, (ctx) => {
    ellipse(ctx, 13, 23, 12, 2.5, 'rgba(0,0,0,0.42)');
    rect(ctx, 2, 3, 22, 19, O);
    rect(ctx, 3, 4, 20, 17, '#3b2b24');
    rect(ctx, 4, 5, 18, 15, '#51392d');
    for (let i = 0; i < 4; i++) rect(ctx, 5, 7 + i * 3.4, 16, 1, i % 2 ? '#684634' : '#33231d');
    rect(ctx, 2, 5, 22, 3, '#23262a');
    rect(ctx, 2, 17, 22, 3, '#23262a');
    rect(ctx, 5, 4, 2, 18, '#23262a');
    rect(ctx, 19, 4, 2, 18, '#23262a');
    for (const [x, y] of [[6, 7], [20, 7], [6, 18], [20, 18]]) rect(ctx, x, y, 1, 1, '#ffb066');
    rect(ctx, 12, 11, 2, 2, '#ff8a4a');
    rect(ctx, 12, 12, 1, 1, '#ffe36b');
    rect(ctx, 7, 21, 3, 1, 'rgba(255,138,74,0.55)');
  });

  makePixelTexture(scene, 'warn-mark', 12, 14, 2, (ctx) => {
    poly(ctx, [[6, 0], [12, 10], [6, 14], [0, 10]], 'rgba(6,3,3,0.95)');
    poly(ctx, [[6, 2], [10.5, 10], [6, 12], [1.5, 10]], '#d94b4b');
    rect(ctx, 5, 4, 2, 5, '#fff1d0');
    rect(ctx, 5, 10, 2, 2, '#fff1d0');
  });

  makePixelTexture(scene, 'guide-arrow', 18, 12, 2, (ctx) => {
    poly(ctx, [[2, 2], [11, 6], [2, 10]], 'rgba(6,4,1,0.9)');
    poly(ctx, [[3, 3], [10, 6], [3, 9]], '#ffe9a8');
    rect(ctx, 11, 5, 6, 2, '#ffd36b');
    rect(ctx, 12, 4, 1, 4, '#fff6d8');
  });

  makePixelTexture(scene, 'door-thorn-v', 28, 90, 2, (ctx) => {
    rect(ctx, 2, 0, 3, 90, '#3a2a1b');
    rect(ctx, 22, 0, 3, 90, '#3a2a1b');
    for (let i = 0; i < 9; i++) {
      const y = 4 + i * 10;
      poly(ctx, [[26, y], [10, y + 3], [26, y + 7]], O);
      poly(ctx, [[24, y + 2], [13, y + 3], [24, y + 5]], '#5f8f45');
      poly(ctx, [[16, y + 1], [19, y - 3], [21, y + 1]], '#4b7a3a');
      poly(ctx, [[14, y + 6], [17, y + 10], [20, y + 6]], '#4b7a3a');
    }
    rect(ctx, 8, 36, 14, 18, 'rgba(217,75,75,0.18)');
    ring(ctx, 15, 45, 7, 'rgba(217,75,75,0.5)', 1);
  });
}

function makeThemeProps(scene: Phaser.Scene): void {
  const bone = '#d8d0b2';
  const boneShade = '#a8a184';

  makePixelTexture(scene, 'prop-grave', 24, 30, 3, (ctx) => {
    ellipse(ctx, 12, 28, 11, 2, 'rgba(0,0,0,0.36)');
    ellipse(ctx, 12, 26, 9, 3, '#33302a');
    poly(ctx, [[5, 27], [5, 9], [7, 5], [12, 3], [17, 5], [19, 9], [19, 27]], '#14161c');
    poly(ctx, [[6, 26], [6, 10], [8, 6], [12, 4], [16, 6], [18, 10], [18, 26]], '#5a5e6b');
    poly(ctx, [[8, 24], [8, 10], [12, 6], [16, 10], [16, 24]], '#6a6f7d');
    rect(ctx, 8, 10, 8, 1, '#81879a');
    line(ctx, 12, 7, 12, 15, '#3a3e4a', 1);
    line(ctx, 9, 10, 15, 10, '#3a3e4a', 1);
    // skull engraving
    ellipse(ctx, 12, 17, 3.4, 3.2, '#3d414e');
    rect(ctx, 10, 19, 4, 2, '#3d414e');
    rect(ctx, 10, 17, 1, 1, '#14161c');
    rect(ctx, 13, 17, 1, 1, '#14161c');
    rect(ctx, 12, 19, 1, 2, '#14161c');
    line(ctx, 8, 22, 10, 24, '#2b2e37', 1);
    rect(ctx, 15, 23, 2, 1, '#4d5160');
    // moss
    rect(ctx, 6, 24, 3, 2, '#3b5138');
    rect(ctx, 16, 25, 2, 1, '#32462f');
    rect(ctx, 9, 26, 2, 1, '#465c40');
  });

  makePixelTexture(scene, 'prop-urn', 16, 23, 3, (ctx) => {
    ellipse(ctx, 8, 21, 7, 2, 'rgba(0,0,0,0.36)');
    ellipse(ctx, 8, 20, 5, 2, '#2c2f38');
    poly(ctx, [[5, 9], [11, 9], [13, 14], [11, 19], [5, 19], [3, 14]], '#14161c');
    poly(ctx, [[6, 10], [10, 10], [12, 14], [10, 18], [6, 18], [4, 14]], '#5f5a52');
    poly(ctx, [[7, 10], [9, 10], [10, 13], [8, 16], [6, 13]], '#7a7468');
    rect(ctx, 4, 14, 8, 1, '#39352f');
    rect(ctx, 6, 7, 4, 2, '#14161c');
    rect(ctx, 7, 6, 2, 1, '#a8a184');
    line(ctx, 8, 10, 9, 15, '#3a352e', 1);
    rect(ctx, 8, 11, 1, 2, '#8fdce8');
    rect(ctx, 6, 17, 2, 1, '#3b5138');
    rect(ctx, 10, 19, 3, 1, '#3b5138');
  });

  makePixelTexture(scene, 'prop-deadtree', 28, 38, 3, (ctx) => {
    ellipse(ctx, 14, 36, 12, 3, 'rgba(0,0,0,0.36)');
    poly(ctx, [[11, 36], [10, 14], [12, 4], [16, 3], [17, 14], [16, 36]], '#14161c');
    poly(ctx, [[12, 35], [11, 15], [13, 6], [15, 5], [16, 15], [15, 35]], '#4a4038');
    line(ctx, 13, 30, 15, 8, '#5e5246', 1);
    line(ctx, 15, 26, 14, 12, '#332b25', 1);
    poly(ctx, [[12, 16], [3, 9], [1, 11], [11, 19]], '#14161c');
    poly(ctx, [[16, 15], [24, 7], [26, 9], [17, 18]], '#14161c');
    line(ctx, 4, 10, 1, 12, '#5e5246', 1);
    line(ctx, 24, 8, 26, 10, '#5e5246', 1);
    poly(ctx, [[10, 24], [2, 21], [2, 23], [9, 27]], '#14161c');
    line(ctx, 2, 22, 1, 23, '#4a4038', 1);
    rect(ctx, 12, 21, 2, 1, '#241f1b');
    rect(ctx, 12, 28, 1, 1, '#241f1b');
    // hanging bone charm
    line(ctx, 18, 16, 18, 21, '#a8a184', 1);
    ellipse(ctx, 18, 22, 1.5, 1, boneShade);
    rect(ctx, 9, 33, 3, 1, '#3b5138');
  });

  makePixelTexture(scene, 'prop-bones', 24, 14, 3, (ctx) => {
    ellipse(ctx, 12, 12, 10, 2, 'rgba(0,0,0,0.32)');
    ellipse(ctx, 12, 10, 9, 3, '#14161c');
    line(ctx, 3, 11, 13, 6, boneShade, 2);
    line(ctx, 10, 12, 20, 7, '#b8b092', 2);
    line(ctx, 5, 7, 16, 11, '#c8c0a0', 2);
    ellipse(ctx, 4, 12, 1.4, 1, bone);
    ellipse(ctx, 13, 5, 1.4, 1, bone);
    ellipse(ctx, 20, 7, 1.4, 1, bone);
    // skull
    ellipse(ctx, 17, 10, 3.4, 3, bone);
    rect(ctx, 15, 12, 4, 2, boneShade);
    rect(ctx, 16, 9, 1, 1, '#14161c');
    rect(ctx, 18, 9, 1, 1, '#14161c');
    rect(ctx, 17, 11, 1, 1, '#14161c');
    rect(ctx, 16, 13, 1, 1, '#14161c');
  });

  makePixelTexture(scene, 'prop-candle', 10, 23, 3, (ctx) => {
    ellipse(ctx, 5, 21, 4, 1, 'rgba(0,0,0,0.32)');
    rect(ctx, 3, 17, 4, 3, '#2a2d38');
    rect(ctx, 2, 19, 6, 2, '#3d414e');
    rect(ctx, 4, 8, 2, 9, '#d8d0b2');
    rect(ctx, 4, 8, 1, 9, '#f2ead2');
    rect(ctx, 3, 7, 4, 1, '#a8a184');
    // blue flame
    poly(ctx, [[5, 0], [7, 4], [6, 6], [4, 4], [4, 2]], '#5fb8e0');
    poly(ctx, [[5, 2], [6, 4], [5, 5], [4, 4]], '#c6f4ff');
    ellipse(ctx, 5, 3.5, 3.5, 2.5, 'rgba(120,200,240,0.16)');
  });

  makePixelTexture(scene, 'altar-tomb', 46, 30, 3, (ctx) => {
    ellipse(ctx, 23, 28, 21, 3, 'rgba(0,0,0,0.4)');
    rect(ctx, 4, 22, 38, 5, '#14161c');
    rect(ctx, 5, 23, 36, 3, '#3d414e');
    rect(ctx, 7, 12, 32, 10, '#14161c');
    rect(ctx, 8, 13, 30, 8, '#5a5e6b');
    rect(ctx, 10, 14, 26, 2, '#6f7484');
    // open lid
    poly(ctx, [[9, 12], [13, 6], [37, 6], [35, 12]], '#14161c');
    poly(ctx, [[11, 11], [14, 7], [35, 7], [33, 11]], '#4c5160');
    rect(ctx, 15, 8, 16, 1, '#686e7f');
    // inner glow
    rect(ctx, 10, 16, 26, 4, '#20242e');
    rect(ctx, 12, 17, 22, 2, 'rgba(127,212,232,0.55)');
    rect(ctx, 15, 17, 16, 1, 'rgba(198,244,255,0.75)');
    // skull on lid
    ellipse(ctx, 23, 9, 3, 2.4, '#c3bca1');
    rect(ctx, 21, 9, 1, 1, '#14161c');
    rect(ctx, 24, 9, 1, 1, '#14161c');
    rect(ctx, 22, 11, 3, 1, '#a8a184');
    // runes
    rect(ctx, 12, 14, 2, 1, '#7fd4e8');
    rect(ctx, 31, 14, 2, 1, '#7fd4e8');
    rect(ctx, 7, 25, 3, 1, '#33302a');
    rect(ctx, 35, 25, 2, 1, '#33302a');
  });

  makePixelTexture(scene, 'prop-lavarock', 24, 19, 3, (ctx) => {
    ellipse(ctx, 12, 17, 10, 2, 'rgba(0,0,0,0.38)');
    poly(ctx, [[2, 16], [4, 8], [9, 3], [16, 4], [21, 10], [20, 16]], '#150e0c');
    poly(ctx, [[3, 15], [5, 9], [10, 4], [15, 5], [20, 10], [19, 15]], '#3a2a24');
    poly(ctx, [[6, 10], [10, 6], [15, 7], [13, 12], [8, 13]], '#4d3830');
    line(ctx, 6, 11, 10, 12, '#c0451c', 1);
    line(ctx, 10, 12, 12, 9, '#ff8a3d', 1);
    rect(ctx, 12, 9, 1, 1, '#ffe36b');
    line(ctx, 15, 14, 18, 12, '#7a2913', 1);
    rect(ctx, 8, 5, 2, 1, '#5c4a40');
  });

  makePixelTexture(scene, 'prop-anvil', 26, 19, 3, (ctx) => {
    ellipse(ctx, 13, 17, 11, 2, 'rgba(0,0,0,0.36)');
    rect(ctx, 6, 12, 14, 5, '#2a1d18');
    rect(ctx, 7, 12, 12, 1, '#4d3a30');
    poly(ctx, [[3, 5], [23, 5], [20, 10], [6, 10]], '#14161c');
    poly(ctx, [[4, 6], [22, 6], [19, 9], [7, 9]], '#4d5058');
    rect(ctx, 5, 6, 10, 1, '#7c828e');
    poly(ctx, [[1, 4], [5, 4], [6, 9], [2, 7]], '#2a2d38');
    rect(ctx, 10, 10, 6, 2, '#1b1411');
    line(ctx, 9, 7, 17, 7, '#8f959f', 1);
    rect(ctx, 14, 8, 1, 1, '#c0451c');
  });

  makePixelTexture(scene, 'prop-chain', 22, 21, 3, (ctx) => {
    ellipse(ctx, 11, 19, 9, 2, 'rgba(0,0,0,0.34)');
    for (let i = 0; i < 5; i++) {
      const x = 4 + i * 3.4;
      ring(ctx, x, 14 + (i % 2) * 2, 2.2, '#3a3f4a', 1);
      ring(ctx, x, 14 + (i % 2) * 2, 1.2, '#5c6370', 1);
    }
    arc(ctx, 14, 8, 7, Math.PI * 0.9, Math.PI * 2.1, '#5c6370', 2);
    poly(ctx, [[17, 3], [21, 8], [18, 12], [16, 7]], '#3a3f4a');
    rect(ctx, 17, 6, 2, 5, '#14161c');
    rect(ctx, 2, 16, 2, 1, '#6e2410');
    rect(ctx, 4, 15, 1, 1, '#c0451c');
  });

  makePixelTexture(scene, 'prop-magmavent', 28, 16, 3, (ctx) => {
    ellipse(ctx, 14, 14, 12, 2, 'rgba(0,0,0,0.34)');
    ellipse(ctx, 14, 10, 12, 4, '#150e0c');
    ellipse(ctx, 14, 10, 9, 3, '#3a2a24');
    ellipse(ctx, 14, 10, 7, 2, '#7a2913');
    ellipse(ctx, 14, 10, 5, 1.6, '#c0451c');
    ellipse(ctx, 14, 10, 3, 1, '#ff8a3d');
    rect(ctx, 12, 9, 2, 1, '#ffe36b');
    rect(ctx, 20, 8, 1, 1, '#ff8a3d');
    rect(ctx, 7, 12, 4, 1, '#241814');
    rect(ctx, 17, 13, 3, 1, '#241814');
  });

  makePixelTexture(scene, 'altar-forge', 48, 30, 3, (ctx) => {
    ellipse(ctx, 24, 28, 22, 3, 'rgba(0,0,0,0.42)');
    rect(ctx, 4, 22, 40, 5, '#150e0c');
    rect(ctx, 5, 23, 38, 3, '#3a2a24');
    // molten basin
    ellipse(ctx, 24, 16, 15, 7, '#150e0c');
    ellipse(ctx, 24, 16, 13, 5.5, '#3a2a24');
    ellipse(ctx, 24, 16, 10, 4, '#7a2913');
    ellipse(ctx, 24, 16, 7, 2.6, '#d95a22');
    ellipse(ctx, 24, 16, 4, 1.4, '#ffe36b');
    // anvil over basin
    poly(ctx, [[12, 8], [36, 8], [32, 13], [16, 13]], '#4d5058');
    poly(ctx, [[13, 9], [35, 9], [31, 12], [17, 12]], '#6f7581');
    rect(ctx, 14, 9, 10, 1, '#9aa0aa');
    rect(ctx, 21, 11, 6, 3, '#2a2d38');
    poly(ctx, [[9, 7], [13, 7], [14, 12], [10, 10]], '#2a2d38');
    // embers
    rect(ctx, 8, 20, 1, 1, '#ff8a3d');
    rect(ctx, 39, 18, 1, 1, '#ff8a3d');
    rect(ctx, 30, 6, 1, 1, '#ffe36b');
    rect(ctx, 17, 22, 2, 1, '#241814');
  });

  makePixelTexture(scene, 'door-bone-h', 90, 28, 2, (ctx) => {
    rect(ctx, 0, 2, 90, 2, '#3d414e');
    rect(ctx, 0, 24, 90, 2, '#3d414e');
    rect(ctx, 0, 2, 7, 24, '#14161c');
    rect(ctx, 83, 2, 7, 24, '#14161c');
    rect(ctx, 1, 3, 5, 22, '#4c5160');
    rect(ctx, 84, 3, 5, 22, '#4c5160');
    // rails
    line(ctx, 7, 7, 83, 7, bone, 2);
    line(ctx, 7, 21, 83, 21, boneShade, 2);
    // ribs
    for (let i = 0; i < 9; i++) {
      const x = 10 + i * 8.5;
      arc(ctx, x, 14, 8, Math.PI * 1.15, Math.PI * 1.85, i % 2 === 0 ? bone : boneShade, 2);
      rect(ctx, x - 8, 7, 1, 2, boneShade);
      rect(ctx, x - 8, 19, 1, 2, boneShade);
    }
    // center skull
    ellipse(ctx, 45, 14, 6, 5, bone);
    rect(ctx, 41, 17, 8, 3, boneShade);
    rect(ctx, 42, 12, 2, 2, '#14161c');
    rect(ctx, 47, 12, 2, 2, '#14161c');
    rect(ctx, 45, 15, 1, 1, '#8f8a72');
    for (let i = 0; i < 4; i++) rect(ctx, 42 + i * 2, 18, 1, 1, '#14161c');
    ring(ctx, 45, 14, 10, 'rgba(127,212,232,0.35)', 1);
    rect(ctx, 43, 12, 1, 1, '#9fe8ff');
    rect(ctx, 48, 12, 1, 1, '#9fe8ff');
  });

  makePixelTexture(scene, 'door-bone-v', 28, 90, 2, (ctx) => {
    rect(ctx, 2, 0, 2, 90, '#3d414e');
    rect(ctx, 24, 0, 2, 90, '#3d414e');
    rect(ctx, 2, 0, 24, 7, '#14161c');
    rect(ctx, 2, 83, 24, 7, '#14161c');
    rect(ctx, 3, 1, 22, 5, '#4c5160');
    rect(ctx, 3, 84, 22, 5, '#4c5160');
    line(ctx, 7, 7, 7, 83, bone, 2);
    line(ctx, 21, 7, 21, 83, boneShade, 2);
    for (let i = 0; i < 9; i++) {
      const y = 10 + i * 8.5;
      arc(ctx, 14, y, 8, Math.PI * 0.65, Math.PI * 1.35, i % 2 === 0 ? bone : boneShade, 2);
    }
    ellipse(ctx, 14, 45, 5, 6, bone);
    rect(ctx, 11, 41, 6, 8, boneShade);
    rect(ctx, 12, 43, 2, 2, '#14161c');
    rect(ctx, 16, 43, 2, 2, '#14161c');
    rect(ctx, 14, 46, 1, 1, '#8f8a72');
    ring(ctx, 14, 45, 10, 'rgba(127,212,232,0.35)', 1);
    rect(ctx, 12, 43, 1, 1, '#9fe8ff');
    rect(ctx, 17, 43, 1, 1, '#9fe8ff');
  });

  makePixelTexture(scene, 'door-iron-h', 90, 28, 2, (ctx) => {
    rect(ctx, 0, 2, 90, 3, '#16110f');
    rect(ctx, 0, 23, 90, 3, '#16110f');
    rect(ctx, 0, 3, 90, 2, '#3a3f4a');
    rect(ctx, 0, 23, 90, 1, '#3a3f4a');
    rect(ctx, 0, 2, 9, 24, '#14161c');
    rect(ctx, 81, 2, 9, 24, '#14161c');
    rect(ctx, 1, 3, 7, 22, '#4d5058');
    rect(ctx, 82, 3, 7, 22, '#4d5058');
    for (let i = 0; i < 8; i++) {
      const x = 11 + i * 9.5;
      rect(ctx, x, 5, 3, 18, '#1b1e26');
      rect(ctx, x, 5, 1, 18, '#5c6370');
      rect(ctx, x + 1, 5, 1, 18, '#33363f');
      poly(ctx, [[x - 1, 5], [x + 1.5, 2], [x + 4, 5]], '#4d5058');
    }
    rect(ctx, 8, 12, 74, 3, '#262933');
    rect(ctx, 8, 13, 74, 1, '#4d5058');
    for (let i = 0; i < 6; i++) {
      ellipse(ctx, 12 + i * 14, 13.5, 1.2, 1.2, '#7c828e');
      ellipse(ctx, 12 + i * 14, 13.5, 0.5, 0.5, '#c0451c');
    }
    rect(ctx, 38, 17, 14, 6, 'rgba(217,90,34,0.35)');
    ring(ctx, 45, 20, 6, 'rgba(255,138,61,0.6)', 1);
  });

  makePixelTexture(scene, 'door-iron-v', 28, 90, 2, (ctx) => {
    rect(ctx, 2, 0, 3, 90, '#16110f');
    rect(ctx, 23, 0, 3, 90, '#16110f');
    rect(ctx, 3, 0, 2, 90, '#3a3f4a');
    rect(ctx, 23, 0, 1, 90, '#3a3f4a');
    rect(ctx, 2, 0, 24, 9, '#14161c');
    rect(ctx, 2, 81, 24, 9, '#14161c');
    rect(ctx, 3, 1, 22, 7, '#4d5058');
    rect(ctx, 3, 82, 22, 7, '#4d5058');
    for (let i = 0; i < 8; i++) {
      const y = 11 + i * 9.5;
      rect(ctx, 5, y, 18, 3, '#1b1e26');
      rect(ctx, 5, y, 18, 1, '#5c6370');
      rect(ctx, 5, y + 1, 18, 1, '#33363f');
      poly(ctx, [[5, y - 1], [2, y + 1.5], [5, y + 4]], '#4d5058');
    }
    rect(ctx, 12, 8, 3, 74, '#262933');
    rect(ctx, 13, 8, 1, 74, '#4d5058');
    for (let i = 0; i < 6; i++) {
      ellipse(ctx, 13.5, 12 + i * 14, 1.2, 1.2, '#7c828e');
      ellipse(ctx, 13.5, 12 + i * 14, 0.5, 0.5, '#c0451c');
    }
    rect(ctx, 17, 38, 6, 14, 'rgba(217,90,34,0.35)');
    ring(ctx, 20, 45, 6, 'rgba(255,138,61,0.6)', 1);
  });
}

function makeProjectiles(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'bullet-pellet', 8, 8, 3, (ctx) => {
    ellipse(ctx, 4, 4, 4, 4, 'rgba(255,255,255,0.18)');
    ellipse(ctx, 4, 4, 2.8, 2.8, '#ffffff');
    rect(ctx, 3, 3, 2, 2, '#ffffff');
  });
  makePixelTexture(scene, 'bullet-orb', 10, 10, 3, (ctx) => {
    ellipse(ctx, 5, 5, 5, 5, 'rgba(255,255,255,0.16)');
    ellipse(ctx, 5, 5, 3.6, 3.6, '#ffffff');
    rect(ctx, 4, 4, 2, 2, '#ffffff');
  });
  makePixelTexture(scene, 'bullet-arrow', 18, 6, 3, (ctx) => {
    rect(ctx, 1, 2, 14, 2, '#f2ead2');
    rect(ctx, 1, 2, 14, 1, '#ffffff');
    poly(ctx, [[15, 1], [18, 3], [15, 5]], '#f2ead2');
    rect(ctx, 0, 1, 2, 1, '#8fe15b');
    rect(ctx, 0, 4, 2, 1, '#8fe15b');
  });
  // Enemy shots get a dark rim + white-hot core so they stay readable on every biome floor.
  makePixelTexture(scene, 'bullet-fire', 14, 14, 3, (ctx) => {
    ellipse(ctx, 7, 7, 7, 7, 'rgba(8,4,2,0.9)');
    ellipse(ctx, 7, 7, 5.6, 5.6, '#ff7b3d');
    ellipse(ctx, 6.4, 6.4, 3.8, 3.8, '#ffd36b');
    ellipse(ctx, 6, 6, 2, 2, '#fff6d8');
  });
  makePixelTexture(scene, 'bullet-seed', 11, 11, 3, (ctx) => {
    ellipse(ctx, 5.5, 5.5, 5.5, 5.5, 'rgba(4,10,5,0.9)');
    ellipse(ctx, 5.5, 5.5, 4.2, 4.2, '#8fe15b');
    ellipse(ctx, 5, 5, 2.4, 2.4, '#f6ffdf');
  });
  makePixelTexture(scene, 'bullet-boss', 16, 16, 3, (ctx) => {
    ellipse(ctx, 8, 8, 8, 8, 'rgba(4,8,4,0.92)');
    ellipse(ctx, 8, 8, 6.3, 6.3, '#3b6b45');
    ellipse(ctx, 8, 8, 4.6, 4.6, '#8fe15b');
    ellipse(ctx, 7.4, 7.4, 2.4, 2.4, '#f6ffdf');
    ring(ctx, 8, 8, 6.8, 'rgba(217,179,92,0.65)', 0.8);
  });
  makePixelTexture(scene, 'bullet-bone', 15, 15, 3, (ctx) => {
    ellipse(ctx, 7.5, 7.5, 7.5, 7.5, 'rgba(4,6,10,0.92)');
    ellipse(ctx, 7.5, 7.5, 5.8, 5.8, '#8d909c');
    ellipse(ctx, 7.5, 7.5, 4.1, 4.1, '#e8e8ee');
    ellipse(ctx, 6.9, 6.9, 2.1, 2.1, '#ffffff');
  });
  makePixelTexture(scene, 'bullet-heal', 9, 9, 3, (ctx) => {
    ellipse(ctx, 4.5, 4.5, 4.5, 4.5, 'rgba(143,225,91,0.2)');
    rect(ctx, 3, 1, 3, 7, '#8fe15b');
    rect(ctx, 1, 3, 7, 3, '#8fe15b');
    rect(ctx, 3, 2, 1, 5, '#d8ffb0');
  });
  makePixelTexture(scene, 'bullet-ember', 10, 10, 3, (ctx) => {
    ellipse(ctx, 5, 5, 5, 5, 'rgba(6,3,1,0.9)');
    rect(ctx, 2, 2, 6, 6, '#ff9b45');
    rect(ctx, 3, 3, 4, 4, '#ffe36b');
  });
  makePixelTexture(scene, 'bullet-bolt', 14, 5, 3, (ctx) => {
    rect(ctx, 0, 1, 12, 3, '#e8ecf2');
    rect(ctx, 1, 2, 11, 1, '#ffffff');
    poly(ctx, [[12, 0], [14, 2.5], [12, 5]], '#f6f9ff');
    rect(ctx, 0, 1, 3, 1, '#8f98a8');
    rect(ctx, 0, 3, 3, 1, '#8f98a8');
  });
  makePixelTexture(scene, 'bullet-slug', 9, 7, 3, (ctx) => {
    rect(ctx, 1, 1, 7, 5, 'rgba(10,8,6,0.85)');
    rect(ctx, 1, 1, 7, 3, '#e8e2d2');
    rect(ctx, 2, 2, 5, 1, '#ffffff');
    rect(ctx, 2, 5, 5, 1, '#8c8678');
  });
  makePixelTexture(scene, 'bullet-shell', 13, 9, 3, (ctx) => {
    ellipse(ctx, 6.5, 4.5, 6, 4.5, 'rgba(8,5,3,0.9)');
    rect(ctx, 1, 2, 9, 5, '#d8cfc0');
    rect(ctx, 2, 3, 7, 2, '#ffffff');
    poly(ctx, [[10, 1], [13, 4.5], [10, 8]], '#b9ae9c');
    rect(ctx, 3, 3, 2, 3, '#ff9b45');
    rect(ctx, 6, 3, 2, 3, '#ff9b45');
  });
  makePixelTexture(scene, 'bullet-rune', 10, 10, 3, (ctx) => {
    poly(ctx, [[5, 0], [10, 5], [5, 10], [0, 5]], 'rgba(5,8,10,0.8)');
    poly(ctx, [[5, 1.5], [8.5, 5], [5, 8.5], [1.5, 5]], '#ffffff');
    poly(ctx, [[5, 3.5], [6.5, 5], [5, 6.5], [3.5, 5]], 'rgba(255,255,255,0.55)');
  });
  makePixelTexture(scene, 'bullet-dagger', 12, 12, 3, (ctx) => {
    poly(ctx, [[6, 0], [9, 6], [6, 12], [3, 6]], 'rgba(6,8,10,0.85)');
    poly(ctx, [[6, 1], [8.4, 6], [6, 10.5], [3.6, 6]], '#eef4ff');
    rect(ctx, 5, 1, 1, 9, '#ffffff');
    rect(ctx, 2, 5.4, 8, 1.2, '#9aa4b6');
  });
  makePixelTexture(scene, 'bullet-spark', 9, 9, 3, (ctx) => {
    poly(ctx, [[4.5, 0], [5.6, 3.4], [9, 4.5], [5.6, 5.6], [4.5, 9], [3.4, 5.6], [0, 4.5], [3.4, 3.4]], '#ffffff');
    ellipse(ctx, 4.5, 4.5, 1.6, 1.6, 'rgba(255,255,255,0.85)');
  });
  makePixelTexture(scene, 'bullet-wisp', 11, 9, 3, (ctx) => {
    ellipse(ctx, 6, 4.5, 5, 4.5, 'rgba(4,6,10,0.85)');
    ellipse(ctx, 6, 4.5, 3.6, 3.4, '#e8f4ff');
    poly(ctx, [[1, 4.5], [6, 1.6], [6, 7.4]], 'rgba(232,244,255,0.9)');
    ellipse(ctx, 6.6, 4.2, 1.6, 1.6, '#ffffff');
  });
  makePixelTexture(scene, 'bullet-shard', 8, 11, 3, (ctx) => {
    poly(ctx, [[4, 0], [8, 4], [6, 11], [2, 11], [0, 4]], 'rgba(6,10,14,0.85)');
    poly(ctx, [[4, 1], [7, 4.4], [5.2, 10], [2.8, 10], [1, 4.4]], '#dff6ff');
    poly(ctx, [[4, 1], [4.6, 5], [3.4, 10], [2.8, 10], [1, 4.4]], '#ffffff');
  });
  makePixelTexture(scene, 'bullet-venom', 9, 9, 3, (ctx) => {
    ellipse(ctx, 4.5, 4.5, 4.5, 4.5, 'rgba(5,10,4,0.9)');
    ellipse(ctx, 4.5, 4.5, 3.4, 3.4, '#b6ff8a');
    ellipse(ctx, 4.5, 4.5, 2.1, 2.1, 'rgba(245,255,220,0.75)');
    ellipse(ctx, 3.4, 3.4, 1, 1, '#ffffff');
  });
  makePixelTexture(scene, 'bullet-volt', 12, 7, 3, (ctx) => {
    poly(ctx, [[0, 3], [4, 0.5], [5.5, 3], [8, 0.5], [12, 3.5], [8, 6.5], [6.5, 4], [4, 6.5]], 'rgba(8,8,14,0.8)');
    poly(ctx, [[1, 3], [4.2, 1.4], [5.5, 3.4], [8.2, 1.4], [11, 3.5], [8, 5.6], [6.5, 3.6], [4, 5.6]], '#ffffff');
    rect(ctx, 4, 2.6, 4, 1.2, 'rgba(255,255,255,0.75)');
  });
  makePixelTexture(scene, 'bullet-holy', 10, 10, 3, (ctx) => {
    ellipse(ctx, 5, 5, 5, 5, 'rgba(255,250,220,0.22)');
    rect(ctx, 4, 0.5, 2, 9, '#fff6d0');
    rect(ctx, 1, 3, 8, 2, '#fff6d0');
    rect(ctx, 4.4, 1, 1.2, 8, '#ffffff');
    rect(ctx, 1.4, 3.4, 7.2, 1.2, '#ffffff');
  });
  makePixelTexture(scene, 'bullet-void', 10, 10, 3, (ctx) => {
    ellipse(ctx, 5, 5, 5, 5, 'rgba(20,4,30,0.9)');
    ellipse(ctx, 5, 5, 3.8, 3.8, '#a06cff');
    ellipse(ctx, 5, 5, 2.4, 2.4, '#2a0f3d');
    ellipse(ctx, 4.4, 4.4, 1.1, 1.1, '#f2d6ff');
  });
}

function makeEffects(scene: Phaser.Scene): void {
  glowSprite(scene, 'glow', 64, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0)');
  glowSprite(scene, 'glow-soft', 96, 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0)');
  glowSprite(scene, 'glow-green', 80, 'rgba(143,225,91,0.7)', 'rgba(143,225,91,0)');
  glowSprite(scene, 'glow-red', 96, 'rgba(217,75,75,0.55)', 'rgba(217,75,75,0)');
  glowSprite(scene, 'glow-gold', 80, 'rgba(224,184,90,0.65)', 'rgba(224,184,90,0)');

  makeSmoothTexture(scene, 'shadow', 40, 16, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.50)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.24)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  makeSmoothTexture(scene, 'smoke', 28, 28, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(220,230,215,0.55)');
    g.addColorStop(0.5, 'rgba(150,170,150,0.2)');
    g.addColorStop(1, 'rgba(150,170,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  makePixelTexture(scene, 'spark', 4, 4, 2, (ctx) => {
    rect(ctx, 1, 0, 2, 4, '#ffffff');
    rect(ctx, 0, 1, 4, 2, '#ffffff');
    rect(ctx, 1, 1, 2, 2, '#ffffff');
  });
  makePixelTexture(scene, 'leaf', 5, 5, 2, (ctx) => {
    poly(ctx, [[0, 4], [2, 0], [5, 2], [3, 5]], '#8fbe58');
    line(ctx, 1, 4, 4, 1, '#4f7f3d', 1);
  });
  makePixelTexture(scene, 'decal-crack', 26, 26, 2, (ctx) => {
    line(ctx, 3, 12, 10, 14, 'rgba(8,12,9,0.6)', 1);
    line(ctx, 10, 14, 15, 7, 'rgba(8,12,9,0.55)', 1);
    line(ctx, 10, 14, 13, 22, 'rgba(8,12,9,0.5)', 1);
    line(ctx, 15, 7, 22, 5, 'rgba(8,12,9,0.4)', 1);
    line(ctx, 6, 15, 5, 21, 'rgba(8,12,9,0.35)', 1);
  });
  makePixelTexture(scene, 'decal-moss', 22, 16, 2, (ctx) => {
    ellipse(ctx, 7, 9, 5, 3, 'rgba(72,124,52,0.55)');
    ellipse(ctx, 13, 7, 4, 2.5, 'rgba(96,150,66,0.5)');
    ellipse(ctx, 15, 11, 5, 3, 'rgba(60,104,44,0.45)');
    ellipse(ctx, 9, 6, 2.5, 2, 'rgba(143,190,88,0.55)');
  });
  makePixelTexture(scene, 'decal-bone', 20, 14, 2, (ctx) => {
    rect(ctx, 3, 8, 9, 2, 'rgba(214,206,184,0.7)');
    rect(ctx, 11, 6, 4, 5, 'rgba(190,182,160,0.6)');
    ellipse(ctx, 4, 9, 1.5, 2, 'rgba(226,218,196,0.7)');
    ellipse(ctx, 14, 12, 3, 1.4, 'rgba(160,152,132,0.55)');
  });
  makePixelTexture(scene, 'decal-rune', 22, 22, 2, (ctx) => {
    ring(ctx, 11, 11, 8, 'rgba(140,110,200,0.5)', 1);
    line(ctx, 11, 3, 11, 19, 'rgba(140,110,200,0.4)', 1);
    line(ctx, 5, 14, 17, 8, 'rgba(140,110,200,0.35)', 1);
    rect(ctx, 10, 10, 2, 2, 'rgba(180,150,240,0.6)');
  });
  makeSmoothTexture(scene, 'decal-ember', 26, 22, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(30,12,6,0.55)');
    g.addColorStop(0.6, 'rgba(60,22,8,0.3)');
    g.addColorStop(1, 'rgba(60,22,8,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    rect(ctx, 8, 9, 2, 2, 'rgba(255,140,60,0.65)');
    rect(ctx, 15, 12, 1.5, 1.5, 'rgba(255,180,80,0.5)');
    rect(ctx, 12, 6, 1.5, 1.5, 'rgba(255,110,40,0.45)');
  });
  makePixelTexture(scene, 'ash', 3, 3, 2, (ctx) => {
    rect(ctx, 0, 0, 3, 3, '#cfc4b4');
  });
  makePixelTexture(scene, 'pixel', 2, 2, 2, (ctx) => {
    rect(ctx, 0, 0, 2, 2, '#ffffff');
  });

  makeSmoothTexture(scene, 'telegraph-ring', 96, 96, (ctx, w, h) => {
    ctx.strokeStyle = 'rgba(217,75,75,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(217,75,75,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 12, 0, Math.PI * 2);
    ctx.stroke();
  });

  makePixelTexture(scene, 'slash', 56, 56, 2, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(8, 28, 26, -1.0, 1.0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(143,225,91,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(8, 28, 31, -0.9, 0.9);
    ctx.stroke();
  });

  makePixelTexture(scene, 'muzzle', 22, 16, 2, (ctx) => {
    poly(ctx, [[0, 8], [8, 2], [20, 5], [22, 8], [20, 11], [8, 14]], 'rgba(255,230,150,0.9)');
    poly(ctx, [[2, 8], [9, 4], [16, 6], [18, 8], [16, 10], [9, 12]], '#fff6d8');
    rect(ctx, 0, 7, 6, 2, '#ffd36b');
  });

  makePixelTexture(scene, 'crosshair', 24, 24, 2, (ctx) => {
    ring(ctx, 12, 12, 7, 'rgba(242,234,210,0.65)', 1);
    rect(ctx, 11, 0, 2, 6, '#f2ead2');
    rect(ctx, 11, 18, 2, 6, '#f2ead2');
    rect(ctx, 0, 11, 6, 2, '#f2ead2');
    rect(ctx, 18, 11, 6, 2, '#f2ead2');
    rect(ctx, 11, 11, 2, 2, '#8fe15b');
  });

  makeSmoothTexture(scene, 'light-shaft', 220, 420, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(224,184,90,0.22)');
    g.addColorStop(0.45, 'rgba(224,184,90,0.08)');
    g.addColorStop(1, 'rgba(224,184,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(w * 0.28, 0);
    ctx.lineTo(w * 0.72, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  });

  const shaft = (key: string, color: string) =>
    makeSmoothTexture(scene, key, 220, 420, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(${color},0.20)`);
      g.addColorStop(0.45, `rgba(${color},0.07)`);
      g.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(w * 0.3, 0);
      ctx.lineTo(w * 0.7, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    });
  shaft('light-shaft-tomb', '150,200,235');
  shaft('light-shaft-forge', '255,140,70');
}

function makeUiIcons(scene: Phaser.Scene): void {
  makePixelTexture(scene, 'icon-heart', 10, 9, 2, (ctx) => {
    rect(ctx, 1, 1, 8, 6, '#7d2020');
    rect(ctx, 1, 2, 8, 4, '#d94b4b');
    rect(ctx, 2, 1, 3, 2, '#f27b6b');
    rect(ctx, 6, 1, 3, 2, '#f27b6b');
    rect(ctx, 2, 7, 3, 1, '#7d2020');
    rect(ctx, 6, 7, 3, 1, '#7d2020');
    rect(ctx, 3, 2, 1, 1, '#ffb4a4');
  });
  makePixelTexture(scene, 'icon-heart-empty', 10, 9, 2, (ctx) => {
    rect(ctx, 1, 1, 8, 6, '#1a2a1e');
    rect(ctx, 1, 2, 8, 4, '#24382a');
    rect(ctx, 2, 7, 3, 1, '#1a2a1e');
    rect(ctx, 6, 7, 3, 1, '#1a2a1e');
  });
  makePixelTexture(scene, 'icon-shield', 9, 11, 2, (ctx) => {
    poly(ctx, [[1, 1], [8, 1], [8, 6], [4.5, 10], [1, 6]], '#1a2a3a');
    poly(ctx, [[2, 2], [7, 2], [7, 6], [4.5, 9], [2, 6]], '#4a9ec4');
    poly(ctx, [[3, 2], [5, 2], [5, 7], [4, 8], [3, 6]], '#8fdcf0');
  });
  makePixelTexture(scene, 'icon-energy', 8, 11, 2, (ctx) => {
    poly(ctx, [[5, 0], [1, 6], [4, 6], [3, 11], [7, 5], [4, 5]], '#4fa8ff');
    poly(ctx, [[4, 1], [2, 5], [4, 5], [4, 8], [6, 5], [4, 5]], '#b7e3ff');
  });
  makePixelTexture(scene, 'icon-gold', 9, 9, 2, (ctx) => {
    ellipse(ctx, 4.5, 4.5, 4, 4, '#9b6d2c');
    ellipse(ctx, 4.5, 4.5, 3, 3, '#e0b85a');
    rect(ctx, 3, 3, 2, 2, '#fff2b0');
    rect(ctx, 6, 2, 1, 1, '#fff2b0');
  });
  makePixelTexture(scene, 'icon-key', 9, 11, 2, (ctx) => {
    ellipse(ctx, 4.5, 2.6, 2.8, 2.8, '#9b6d2c');
    ellipse(ctx, 4.5, 2.6, 2, 2, '#e8c46a');
    ellipse(ctx, 4.5, 2.6, 0.9, 0.9, '#2a2214');
    rect(ctx, 4, 5, 1.6, 5, '#e8c46a');
    rect(ctx, 5.6, 7.5, 2.2, 1.1, '#e8c46a');
    rect(ctx, 5.6, 9.2, 1.7, 1.1, '#e8c46a');
  });
  makePixelTexture(scene, 'icon-xp', 9, 9, 2, (ctx) => {
    poly(ctx, [[4.5, 0], [6, 3], [9, 4.5], [6, 6], [4.5, 9], [3, 6], [0, 4.5], [3, 3]], '#f0c34d');
    poly(ctx, [[4.5, 2], [5.4, 4], [7, 4.5], [5.4, 5], [4.5, 7], [3.6, 5], [2, 4.5], [3.6, 4]], '#fff2b0');
  });
  makePixelTexture(scene, 'icon-skull', 10, 10, 2, (ctx) => {
    ellipse(ctx, 5, 4, 4, 4, '#e6dcc0');
    rect(ctx, 3, 7, 4, 3, '#e6dcc0');
    rect(ctx, 3, 4, 2, 2, '#1a2a1e');
    rect(ctx, 6, 4, 2, 2, '#1a2a1e');
    rect(ctx, 4, 8, 1, 1, '#1a2a1e');
    rect(ctx, 6, 8, 1, 1, '#1a2a1e');
  });

  const icons: Array<[string, (ctx: CanvasRenderingContext2D) => void]> = [
    [
      'wicon-pistol',
      (ctx) => {
        rect(ctx, 2, 8, 16, 5, '#aebfc1');
        rect(ctx, 4, 13, 4, 5, '#6f4b2b');
        rect(ctx, 15, 9, 4, 3, '#5e7275');
        rect(ctx, 6, 9, 7, 1, '#e6eef0');
      },
    ],
    [
      'wicon-rifle',
      (ctx) => {
        rect(ctx, 1, 8, 20, 4, '#aebfc1');
        rect(ctx, 1, 12, 6, 4, '#6f4b2b');
        rect(ctx, 18, 8, 4, 2, '#5e7275');
        rect(ctx, 5, 9, 12, 1, '#e6eef0');
      },
    ],
    [
      'wicon-shotgun',
      (ctx) => {
        rect(ctx, 2, 7, 18, 3, '#aebfc1');
        rect(ctx, 2, 11, 18, 3, '#5e7275');
        rect(ctx, 1, 10, 8, 5, '#6f4b2b');
        rect(ctx, 5, 8, 10, 1, '#e6eef0');
      },
    ],
    [
      'wicon-cannon',
      (ctx) => {
        rect(ctx, 2, 7, 18, 7, '#4e4e44');
        rect(ctx, 4, 9, 14, 3, '#747466');
        rect(ctx, 18, 6, 3, 9, '#2d2d26');
        rect(ctx, 1, 9, 5, 5, '#6f4b2b');
      },
    ],
    [
      'wicon-laser',
      (ctx) => {
        rect(ctx, 2, 9, 16, 4, '#3b4555');
        rect(ctx, 3, 10, 13, 2, '#6b7a96');
        rect(ctx, 17, 7, 4, 8, '#2d3340');
        rect(ctx, 19, 10, 2, 2, '#ff6b6b');
      },
    ],
    [
      'wicon-bow',
      (ctx) => {
        arc(ctx, 7, 10, 7, -Math.PI / 2, Math.PI / 2, '#97683b', 2);
        line(ctx, 7, 3, 7, 17, '#e6dcc0', 1);
        line(ctx, 7, 10, 19, 10, '#e6dcc0', 1);
        poly(ctx, [[16, 8], [20, 10], [16, 12]], '#aebfc1');
      },
    ],
    [
      'wicon-melee',
      (ctx) => {
        poly(ctx, [[4, 17], [16, 3], [20, 4], [8, 18]], '#aebfc1');
        rect(ctx, 2, 15, 6, 2, '#d9b35c');
        rect(ctx, 1, 17, 3, 4, '#6f4b2b');
        line(ctx, 9, 10, 15, 5, '#e6eef0', 1);
      },
    ],
    [
      'wicon-staff',
      (ctx) => {
        line(ctx, 4, 19, 16, 6, '#97683b', 3);
        ellipse(ctx, 17, 5, 4, 4, '#3b6b45');
        ellipse(ctx, 17, 5, 2, 2, '#8fe15b');
        rect(ctx, 16, 3, 1, 1, '#f6ffdf');
      },
    ],
    [
      'wicon-thrown',
      (ctx) => {
        ellipse(ctx, 10, 11, 7, 8, '#6f4b2b');
        line(ctx, 10, 4, 10, 18, '#d9b35c', 1);
        line(ctx, 3, 11, 17, 11, '#d9b35c', 1);
      },
    ],
    [
      'wicon-misc',
      (ctx) => {
        rect(ctx, 3, 9, 14, 8, '#5b5b6a');
        rect(ctx, 5, 5, 8, 4, '#d9b35c');
        rect(ctx, 13, 11, 3, 3, '#7be0c2');
      },
    ],
  ];
  for (const [key, draw] of icons) makePixelTexture(scene, key, 22, 22, 2, draw);
}

function makeOverlays(scene: Phaser.Scene): void {
  makeSmoothTexture(scene, 'vignette', 960, 540, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.78);
    g.addColorStop(0, 'rgba(4,10,7,0)');
    g.addColorStop(0.62, 'rgba(4,10,7,0.22)');
    g.addColorStop(1, 'rgba(3,8,5,0.80)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  makeSmoothTexture(scene, 'vignette-red', 960, 540, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.20, w / 2, h / 2, h * 0.72);
    g.addColorStop(0, 'rgba(120,10,10,0)');
    g.addColorStop(0.7, 'rgba(120,10,10,0.08)');
    g.addColorStop(1, 'rgba(150,12,12,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  makeSmoothTexture(scene, 'fog', 480, 270, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(100,150,110,0.12)');
    g.addColorStop(1, 'rgba(100,150,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function makeTouch(scene: Phaser.Scene): void {
  makeSmoothTexture(scene, 'touch-base', 112, 112, (ctx, w, h) => {
    ctx.strokeStyle = 'rgba(242,234,210,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(7,10,15,0.22)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(154,125,255,0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
    ctx.stroke();
  });
  makeSmoothTexture(scene, 'touch-knob', 52, 52, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(244,246,242,0.9)');
    g.addColorStop(0.65, 'rgba(154,125,255,0.5)');
    g.addColorStop(1, 'rgba(99,216,200,0.08)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    ctx.fill();
  });
}

const O = '#07110b';
const LEATHER = '#6f4b2b';