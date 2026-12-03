import Phaser from 'phaser';
import { makePixelTexture, rect, poly, ellipse, line } from './pixel';

const O = '#0a0b10';

interface HumanoidPalette {
  bone: string;
  boneD: string;
  cloth: string;
  clothL: string;
  clothD: string;
  eye: string;
  metal?: string;
  flame?: string;
  weapon: 'sword' | 'bow' | 'staff' | 'club' | 'shield' | 'shovel' | 'pot' | 'claw';
  hood?: boolean;
  helm?: boolean;
  horns?: boolean;
  big?: boolean;
}

function humanoid(ctx: CanvasRenderingContext2D, f: number, p: HumanoidPalette): void {
  const bob = f === 1 ? 1 : 0;
  // cape / cloth behind
  if (p.cloth !== 'none') {
    poly(ctx, [[6, 12 + bob], [18, 12 + bob], [20, 26], [4, 26]], O);
    poly(ctx, [[7, 13 + bob], [17, 13 + bob], [18, 25], [6, 25]], p.clothD);
  }
  // legs
  rect(ctx, 7, 21, 4, 7, O);
  rect(ctx, 13, 21, 4, 7, O);
  rect(ctx, 8, 22, 2, 5, p.clothD);
  rect(ctx, 14, 22, 2, 5, p.clothD);
  rect(ctx, 8, 26, 2, 2, p.metal ?? p.boneD);
  rect(ctx, 14, 26, 2, 2, p.metal ?? p.boneD);
  // torso
  rect(ctx, 7, 12 + bob, 10, 10, O);
  if (p.cloth === 'none') {
    rect(ctx, 8, 13 + bob, 8, 8, p.bone);
    for (let i = 0; i < 3; i++) rect(ctx, 9, 14 + bob + i * 2, 6, 1, p.boneD);
    rect(ctx, 11, 13 + bob, 2, 8, p.boneD);
  } else {
    rect(ctx, 8, 13 + bob, 8, 9, p.cloth);
    rect(ctx, 9, 14 + bob, 6, 2, p.clothL);
    rect(ctx, 8, 20 + bob, 8, 1, p.boneD);
    rect(ctx, 11, 16 + bob, 2, 4, p.boneD);
  }
  // arms
  rect(ctx, 4, 13 + bob, 4, 3, O);
  rect(ctx, 4, 13 + bob, 3, 2, p.bone);
  rect(ctx, 4, 16 + bob, 2, 5, O);
  rect(ctx, 4, 16 + bob, 1, 4, p.boneD);
  rect(ctx, 17, 13 + bob, 4, 3, O);
  rect(ctx, 17, 13 + bob, 3, 2, p.bone);
  rect(ctx, 18, 16 + bob, 2, 5, O);
  rect(ctx, 18, 16 + bob, 1, 4, p.boneD);
  // head
  rect(ctx, 8, 3 + bob, 9, 9, O);
  rect(ctx, 9, 4 + bob, 7, 7, p.bone);
  rect(ctx, 9, 4 + bob, 7, 1, '#f6efdb');
  // jaw / teeth
  rect(ctx, 10, 9 + bob, 5, 2, p.boneD);
  rect(ctx, 10, 9 + bob, 5, 1, O);
  // eyes
  rect(ctx, 10, 6 + bob, 2, 2, O);
  rect(ctx, 14, 6 + bob, 2, 2, O);
  rect(ctx, 10, 6 + bob, 1, 1, p.eye);
  rect(ctx, 14, 6 + bob, 1, 1, p.eye);
  // hood / helm / horns
  if (p.hood) {
    poly(ctx, [[8, 4 + bob], [12, 0], [17, 4 + bob], [18, 12], [6, 12]], O);
    poly(ctx, [[9, 4 + bob], [12, 1], [16, 4 + bob], [17, 10], [7, 10]], p.cloth);
    rect(ctx, 9, 4 + bob, 7, 4, '#0b0c12');
  }
  if (p.helm) {
    rect(ctx, 7, 2 + bob, 11, 6, O);
    rect(ctx, 8, 3 + bob, 9, 4, p.metal ?? '#9aa7a0');
    rect(ctx, 8, 3 + bob, 9, 1, '#d8e0d8');
    rect(ctx, 12, 4 + bob, 1, 5, p.metal ?? '#9aa7a0');
  }
  if (p.horns) {
    poly(ctx, [[8, 4 + bob], [4, 0], [6, 8]], O);
    poly(ctx, [[9, 4 + bob], [5, 1], [7, 7]], p.boneD);
    poly(ctx, [[16, 4 + bob], [20, 0], [18, 8]], O);
    poly(ctx, [[16, 4 + bob], [19, 1], [17, 7]], p.boneD);
  }
  // weapon
  switch (p.weapon) {
    case 'sword':
      rect(ctx, 19, 8 + bob, 3, 11, O);
      rect(ctx, 20, 8 + bob, 1, 10, '#c9d4d2');
      rect(ctx, 19, 17 + bob, 3, 2, '#6f5b34');
      rect(ctx, 20, 6 + bob, 1, 3, p.flame ?? '#e6eef0');
      break;
    case 'bow':
      line(ctx, 3, 8, 3, 22, O, 3);
      line(ctx, 3, 8, 3, 22, p.clothL, 1);
      line(ctx, 3, 8, 6, 15, p.boneD, 1);
      line(ctx, 3, 22, 6, 15, p.boneD, 1);
      break;
    case 'staff':
      rect(ctx, 19, 5 + bob, 2, 21, O);
      rect(ctx, 20, 6 + bob, 1, 18, p.clothL);
      ellipse(ctx, 20, 5 + bob, 3, 3, O);
      ellipse(ctx, 20, 5 + bob, 2, 2, p.eye);
      rect(ctx, 19, 3 + bob, 1, 1, '#ffffff');
      break;
    case 'club':
      rect(ctx, 18, 10 + bob, 3, 13, O);
      rect(ctx, 19, 10 + bob, 1, 10, '#8a6a44');
      ellipse(ctx, 19, 8 + bob, 4, 4, O);
      ellipse(ctx, 19, 8 + bob, 3, 3, '#6d5638');
      break;
    case 'shield':
      poly(ctx, [[2, 9 + bob], [7, 9 + bob], [7, 21], [4, 24], [2, 21]], O);
      poly(ctx, [[3, 10 + bob], [6, 10 + bob], [6, 20], [4, 22], [3, 20]], p.metal ?? '#7d8a86');
      rect(ctx, 4, 12 + bob, 1, 6, p.boneD);
      break;
    case 'shovel':
      rect(ctx, 19, 4 + bob, 2, 17, O);
      rect(ctx, 19, 4 + bob, 1, 16, '#8a6a44');
      poly(ctx, [[17, 20 + bob], [23, 20 + bob], [22, 25], [18, 25]], O);
      poly(ctx, [[18, 21 + bob], [22, 21 + bob], [21, 24], [19, 24]], '#aab5b0');
      break;
    case 'pot':
      ellipse(ctx, 21, 16 + bob, 4, 4, O);
      ellipse(ctx, 21, 16 + bob, 3, 3, '#7a4a34');
      rect(ctx, 20, 12 + bob, 2, 2, '#3a2118');
      rect(ctx, 19, 14 + bob, 1, 1, p.flame ?? '#ff9a52');
      break;
    case 'claw':
      for (let i = 0; i < 3; i++) {
        rect(ctx, 21 + i, 14 + bob, 1, 6 - i, O);
        rect(ctx, 21 + i, 15 + bob, 1, 4 - i, p.bone);
      }
      break;
  }
}

function tex(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, f: number) => void,
): void {
  makePixelTexture(scene, `${key}-0`, w, h, 3, (ctx) => draw(ctx, 0));
  makePixelTexture(scene, `${key}-1`, w, h, 3, (ctx) => draw(ctx, 1));
}

export function makeBestiaryTextures(scene: Phaser.Scene): void {
  // ---- 寂骨墓园 ----
  const skeleton = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#e8dfc4', boneD: '#b8ab8a', cloth: '#3d3a32', clothL: '#5a5548', clothD: '#26241e',
      eye: '#8fe15b', weapon: 'sword',
    });
  tex(scene, 'skeleton', 24, 28, skeleton);

  const boneArcher = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#ddd4b8', boneD: '#a99c7c', cloth: '#3e4a3a', clothL: '#5d6d54', clothD: '#26302a',
      eye: '#d9ff8a', weapon: 'bow', hood: true,
    });
  tex(scene, 'boneArcher', 24, 28, boneArcher);

  const skeletonMage = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#e2d8bd', boneD: '#a99e84', cloth: '#3b3550', clothL: '#5d5480', clothD: '#242033',
      eye: '#9fd6ff', weapon: 'staff', hood: true,
    });
  tex(scene, 'skeletonMage', 24, 28, skeletonMage);

  const bigSkeleton = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#d8cfb2', boneD: '#a29677', cloth: 'none', clothL: '', clothD: '',
      eye: '#ff8a5a', weapon: 'club', horns: true, metal: '#5c625c',
    });
  tex(scene, 'bigSkeleton', 24, 28, bigSkeleton);

  tex(scene, 'graveBat', 18, 14, (ctx, f) => {
    const flap = f ? 2 : 0;
    poly(ctx, [[8, 5], [0, 1 + flap], [3, 10], [8, 9]], O);
    poly(ctx, [[10, 5], [18, 1 + flap], [15, 10], [10, 9]], O);
    poly(ctx, [[8, 5], [2, 3 + flap], [4, 9], [8, 8]], '#5c4a63');
    poly(ctx, [[10, 5], [16, 3 + flap], [14, 9], [10, 8]], '#5c4a63');
    ellipse(ctx, 9, 7, 3, 4, O);
    ellipse(ctx, 9, 7, 2, 3, '#8a7592');
    rect(ctx, 7, 5, 1, 1, '#ffe36b');
    rect(ctx, 10, 5, 1, 1, '#ffe36b');
    poly(ctx, [[7, 3], [6, 0], [8, 3]], O);
    poly(ctx, [[11, 3], [12, 0], [10, 3]], O);
  });

  tex(scene, 'tombstone', 18, 24, (ctx, f) => {
    rect(ctx, 2, 6, 14, 17, O);
    poly(ctx, [[2, 7], [9, 1], [16, 7]], O);
    rect(ctx, 3, 7, 12, 15, '#6d7368');
    poly(ctx, [[3, 7], [9, 2], [15, 7]], '#858c7e');
    rect(ctx, 3, 7, 12, 1, '#9ba294');
    rect(ctx, 5, 10, 8, 1, '#4e554c');
    rect(ctx, 6, 12, 2, 2, '#2a2e28');
    rect(ctx, 10, 12, 2, 2, '#2a2e28');
    rect(ctx, 6, 12, 1, 1, f ? '#8fe15b' : '#b9ff8a');
    rect(ctx, 10, 12, 1, 1, f ? '#8fe15b' : '#b9ff8a');
    rect(ctx, 7, 15, 4, 1, '#4e554c');
    line(ctx, 13, 8, 15, 20, '#565c52', 1);
    ellipse(ctx, 5, 21, 2, 1, '#3a3f37');
  });

  tex(scene, 'boneSpider', 20, 14, (ctx, f) => {
    const s = f ? 2 : 0;
    for (let i = 0; i < 4; i++) {
      line(ctx, 6, 8, 1 + i, 4 + s, O, 2);
      line(ctx, 13, 8, 18 - i, 4 + s, O, 2);
      line(ctx, 6, 9, 2 + i, 12 - s, O, 2);
      line(ctx, 13, 9, 17 - i, 12 - s, O, 2);
    }
    ellipse(ctx, 9, 8, 5, 4, O);
    ellipse(ctx, 9, 8, 4, 3, '#cfc5a6');
    rect(ctx, 6, 6, 2, 2, O);
    rect(ctx, 10, 6, 2, 2, O);
    rect(ctx, 6, 6, 1, 1, '#ff6b6b');
    rect(ctx, 10, 6, 1, 1, '#ff6b6b');
    rect(ctx, 4, 9, 2, 1, O);
    rect(ctx, 12, 9, 2, 1, O);
  });

  tex(scene, 'ghost', 20, 26, (ctx, f) => {
    const w = f ? 1 : 0;
    ctx.globalAlpha = 0.82;
    poly(ctx, [[10, 1], [16, 7], [17, 17], [19, 24], [14, 21], [10, 25], [6, 21], [1, 24], [3, 17], [4, 7]], 'rgba(160,200,220,0.55)');
    poly(ctx, [[10, 3], [14, 8], [15, 17], [16, 21], [12, 19], [10, 22], [8, 19], [4, 21], [5, 17], [6, 8]], '#b8d8e8');
    ellipse(ctx, 10, 9, 5, 5, '#d8f0f8');
    rect(ctx, 7, 8, 2, 3, O);
    rect(ctx, 11, 8, 2, 3, O);
    rect(ctx, 7, 9, 1, 2, '#8fe1ff');
    rect(ctx, 11, 9, 1, 2, '#8fe1ff');
    rect(ctx, 9, 13, 2, 2, O);
    ctx.globalAlpha = 1;
    rect(ctx, 4 + w, 15, 1, 1, '#e6ffff');
    rect(ctx, 15 - w, 12, 1, 1, '#e6ffff');
  });

  const gravedigger = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#c9b896', boneD: '#8f7a58', cloth: '#4a3a2a', clothL: '#6b5540', clothD: '#2e2418',
      eye: '#ffcf6b', weapon: 'shovel', hood: true,
    });
  tex(scene, 'gravedigger', 24, 28, gravedigger);

  tex(scene, 'boneWorm', 24, 16, (ctx, f) => {
    const s = f ? 1 : 0;
    ellipse(ctx, 7, 10, 6, 5, O);
    ellipse(ctx, 7, 10, 5, 4, '#c9c0a2');
    ellipse(ctx, 13, 10 + s, 5, 4, O);
    ellipse(ctx, 13, 10 + s, 4, 3, '#b8ad8c');
    ellipse(ctx, 19, 9 - s, 4, 4, O);
    ellipse(ctx, 19, 9 - s, 3, 3, '#ddd3b4');
    rect(ctx, 19, 8 - s, 2, 2, O);
    rect(ctx, 20, 8 - s, 1, 1, '#ff6b6b');
    rect(ctx, 17, 11 - s, 2, 1, O);
    for (let i = 0; i < 3; i++) rect(ctx, 5 + i * 3, 6, 1, 2, '#a29677');
    rect(ctx, 2, 12, 2, 1, '#8f8266');
  });

  const boneKnight = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#dfd5b6', boneD: '#a89b7a', cloth: '#2e3038', clothL: '#494e5c', clothD: '#1c1e24',
      eye: '#ff7b5a', weapon: 'shield', helm: true, metal: '#7d8a86',
    });
  tex(scene, 'boneKnight', 24, 28, (ctx, f) => {
    boneKnight(ctx, f);
    // sword over the shield
    rect(ctx, 16, 8, 2, 12, O);
    rect(ctx, 17, 8, 1, 9, '#c9d4d2');
    rect(ctx, 16, 16, 3, 2, '#9b6d2c');
  });

  tex(scene, 'boneDragon', 30, 22, (ctx, f) => {
    const flap = f ? 2 : 0;
    poly(ctx, [[12, 8], [1, 0 + flap], [5, 12], [12, 13]], O);
    poly(ctx, [[16, 8], [29, 0 + flap], [24, 12], [16, 13]], O);
    poly(ctx, [[12, 8], [3, 3 + flap], [6, 11], [12, 12]], '#5d6b5a');
    poly(ctx, [[16, 8], [26, 3 + flap], [22, 11], [16, 12]], '#5d6b5a');
    line(ctx, 12, 4, 16, 4, '#8f9f8a', 1);
    line(ctx, 12, 7, 16, 7, '#8f9f8a', 1);
    ellipse(ctx, 15, 14, 6, 5, O);
    ellipse(ctx, 15, 14, 5, 4, '#d8cfb2');
    ellipse(ctx, 22, 12, 5, 4, O);
    ellipse(ctx, 22, 12, 4, 3, '#e8dfc4');
    rect(ctx, 22, 10, 2, 2, O);
    rect(ctx, 23, 10, 1, 1, '#7bff8a');
    poly(ctx, [[25, 11], [29, 10], [27, 14]], '#b8ab8a');
    line(ctx, 18, 18, 22, 21, O, 2);
    line(ctx, 13, 17, 10, 21, O, 2);
  });

  const skeletonShaman = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#e2d8bd', boneD: '#a99e84', cloth: '#2f4632', clothL: '#4d6b4e', clothD: '#1c2c20',
      eye: '#9fff9a', weapon: 'staff', hood: true,
    });
  tex(scene, 'skeletonShaman', 24, 28, skeletonShaman);

  tex(scene, 'graveAbom', 28, 32, (ctx, f) => {
    const s = f ? 1 : 0;
    // hunched bone mass
    poly(ctx, [[5, 10], [23, 10], [27, 30], [18, 28 + s], [14, 32], [10, 28 - s], [1, 30]], O);
    poly(ctx, [[6, 11], [22, 11], [25, 28], [18, 26 + s], [14, 30], [10, 26 - s], [3, 28]], '#d8cfb2');
    for (let i = 0; i < 4; i++) {
      rect(ctx, 9, 14 + i * 3, 10, 1, '#a89b7a');
      rect(ctx, 13, 14 + i * 3, 2, 3, '#c9bfa0');
    }
    // arms
    poly(ctx, [[6, 12], [0, 18], [4, 25], [8, 20]], O);
    poly(ctx, [[22, 12], [28, 18], [24, 25], [20, 20]], O);
    poly(ctx, [[6, 13], [2, 19], [5, 23], [8, 19]], '#b8ab8a');
    poly(ctx, [[22, 13], [26, 19], [23, 23], [20, 19]], '#b8ab8a');
    // skull head
    ellipse(ctx, 14, 8, 7, 6, O);
    ellipse(ctx, 14, 8, 6, 5, '#e8dfc4');
    rect(ctx, 10, 7, 2, 2, O);
    rect(ctx, 16, 7, 2, 2, O);
    rect(ctx, 10, 7, 1, 1, '#ff5a5a');
    rect(ctx, 16, 7, 1, 1, '#ff5a5a');
    for (let i = 0; i < 4; i++) rect(ctx, 11 + i * 2, 11, 1, 2, O);
    // ribs sticking out
    line(ctx, 4, 16, 1, 12, '#a89b7a', 2);
    line(ctx, 24, 16, 27, 12, '#a89b7a', 2);
  });

  // ---- 赤烬火山 ----
  tex(scene, 'magmaSlime', 20, 16, (ctx, f) => {
    const s = f ? 1 : 0;
    ellipse(ctx, 10, 13 - s, 8, 6 + s, O);
    ellipse(ctx, 10, 13 - s, 7, 5 + s, '#d94f2a');
    ellipse(ctx, 9, 11 - s, 4, 3, '#ff8a4a');
    rect(ctx, 7, 11 - s, 2, 2, O);
    rect(ctx, 12, 11 - s, 2, 2, O);
    rect(ctx, 7, 11 - s, 1, 1, '#ffe36b');
    rect(ctx, 12, 11 - s, 1, 1, '#ffe36b');
    rect(ctx, 3, 8 - s, 1, 2, '#ffd36b');
    rect(ctx, 16, 6 + s, 1, 2, '#ff7b3d');
    rect(ctx, 5, 15, 3, 1, '#ffb066');
  });

  tex(scene, 'fireGoblin', 24, 28, (ctx, f) => {
    const bob = f ? 1 : 0;
    rect(ctx, 7, 21, 4, 7, O);
    rect(ctx, 13, 21, 4, 7, O);
    rect(ctx, 8, 22, 2, 5, '#7a3320');
    rect(ctx, 14, 22, 2, 5, '#7a3320');
    rect(ctx, 6, 12 + bob, 12, 10, O);
    rect(ctx, 7, 13 + bob, 10, 8, '#b84a2a');
    rect(ctx, 8, 14 + bob, 8, 2, '#e06b3a');
    rect(ctx, 8, 19 + bob, 8, 1, '#3a1a12');
    rect(ctx, 4, 13 + bob, 3, 6, O);
    rect(ctx, 17, 13 + bob, 3, 6, O);
    rect(ctx, 5, 14 + bob, 1, 4, '#d9743a');
    rect(ctx, 18, 14 + bob, 1, 4, '#d9743a');
    rect(ctx, 7, 3 + bob, 10, 9, O);
    rect(ctx, 8, 4 + bob, 8, 7, '#7a3320');
    poly(ctx, [[7, 5 + bob], [3, 2 + bob], [5, 9 + bob]], O);
    poly(ctx, [[17, 5 + bob], [21, 2 + bob], [19, 9 + bob]], O);
    rect(ctx, 9, 6 + bob, 2, 2, '#ffe36b');
    rect(ctx, 14, 6 + bob, 2, 2, '#ffe36b');
    rect(ctx, 10, 9 + bob, 4, 1, O);
    // flaming dagger
    rect(ctx, 19, 10 + bob, 3, 7, O);
    poly(ctx, [[20, 4 + bob], [23, 8 + bob], [20, 12 + bob], [18, 8 + bob]], '#ff8a3d');
    rect(ctx, 20, 11 + bob, 1, 4, '#8a3a20');
  });

  tex(scene, 'fireAnt', 16, 12, (ctx, f) => {
    const s = f ? 1 : 0;
    for (let i = 0; i < 3; i++) {
      line(ctx, 6, 7, 2 + i, 2 + s, O, 2);
      line(ctx, 10, 7, 14 - i, 2 + s, O, 2);
      line(ctx, 6, 8, 3 + i, 11 - s, O, 2);
      line(ctx, 10, 8, 13 - i, 11 - s, O, 2);
    }
    ellipse(ctx, 5, 8, 3, 3, O);
    ellipse(ctx, 9, 7, 3, 3, O);
    ellipse(ctx, 13, 7, 3, 2.5, O);
    ellipse(ctx, 5, 8, 2, 2, '#c9432a');
    ellipse(ctx, 9, 7, 2, 2, '#e06b3a');
    ellipse(ctx, 13, 7, 2, 1.5, '#ff9a52');
    rect(ctx, 13, 6, 1, 1, '#ffe36b');
    line(ctx, 3, 6, 1, 3, '#ffb066', 1);
  });

  tex(scene, 'lavaTurtle', 24, 18, (ctx, f) => {
    const s = f ? 1 : 0;
    rect(ctx, 3, 11 + s, 3, 5, O);
    rect(ctx, 18, 11 - s, 3, 5, O);
    rect(ctx, 4, 12 + s, 1, 3, '#8a4a2a');
    rect(ctx, 19, 12 - s, 1, 3, '#8a4a2a');
    ellipse(ctx, 12, 10, 9, 7, O);
    ellipse(ctx, 12, 10, 8, 6, '#3a2a26');
    ellipse(ctx, 12, 9, 6, 4, '#d94f2a');
    for (let i = 0; i < 3; i++) line(ctx, 8 + i * 4, 6, 6 + i * 4, 13, '#ff7b3d', 1);
    ellipse(ctx, 20, 10, 4, 4, O);
    ellipse(ctx, 20, 10, 3, 3, '#8a6a4a');
    rect(ctx, 21, 9, 1, 1, '#ffe36b');
    rect(ctx, 2, 15, 2, 1, '#ff8a3d');
    rect(ctx, 16, 16, 3, 1, '#ff5a2a');
  });

  const ashMage = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#c9c4b4', boneD: '#8f8a7c', cloth: '#4a4640', clothL: '#6d6860', clothD: '#2a2722',
      eye: '#ffb066', weapon: 'staff', hood: true,
    });
  tex(scene, 'ashMage', 24, 28, ashMage);

  tex(scene, 'fireElemental', 20, 26, (ctx, f) => {
    const s = f ? 2 : 0;
    poly(ctx, [[10, 1], [17, 10 + s], [15, 18], [18, 24], [10, 20], [3, 25], [5, 16], [3, 9 + s]], '#e0552a');
    poly(ctx, [[10, 3], [15, 11 + s], [13, 18], [15, 21], [10, 18], [5, 22], [7, 15], [5, 9 + s]], '#ff9a3d');
    ellipse(ctx, 10, 12, 5, 6, '#ffd36b');
    rect(ctx, 7, 10, 2, 2, O);
    rect(ctx, 11, 10, 2, 2, O);
    rect(ctx, 7, 10, 1, 1, '#ffffff');
    rect(ctx, 11, 10, 1, 1, '#ffffff');
    rect(ctx, 8, 14, 4, 1, O);
    rect(ctx, 2, 6, 1, 2, '#ffd36b');
    rect(ctx, 17, 5 + s, 1, 2, '#ff7b3d');
  });

  const lavaThrower = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#c98a6a', boneD: '#8a5538', cloth: '#7a3320', clothL: '#a84a2a', clothD: '#4a1c12',
      eye: '#ffe36b', weapon: 'pot', hood: true,
    });
  tex(scene, 'lavaThrower', 24, 28, lavaThrower);

  tex(scene, 'volcanoBat', 18, 14, (ctx, f) => {
    const flap = f ? 2 : 0;
    poly(ctx, [[8, 5], [0, 1 + flap], [3, 10], [8, 9]], O);
    poly(ctx, [[10, 5], [18, 1 + flap], [15, 10], [10, 9]], O);
    poly(ctx, [[8, 5], [2, 3 + flap], [4, 9], [8, 8]], '#a83a22');
    poly(ctx, [[10, 5], [16, 3 + flap], [14, 9], [10, 8]], '#a83a22');
    ellipse(ctx, 9, 7, 3, 4, O);
    ellipse(ctx, 9, 7, 2, 3, '#e06b3a');
    rect(ctx, 7, 5, 1, 1, '#ffe36b');
    rect(ctx, 10, 5, 1, 1, '#ffe36b');
    poly(ctx, [[7, 3], [6, 0], [8, 3]], O);
    poly(ctx, [[11, 3], [12, 0], [10, 3]], O);
    rect(ctx, 8, 9, 2, 1, '#ff8a3d');
  });

  tex(scene, 'magmaLurker', 24, 16, (ctx, f) => {
    const s = f ? 1 : 0;
    ellipse(ctx, 7, 10, 6, 5, O);
    ellipse(ctx, 7, 10, 5, 4, '#8a3a22');
    ellipse(ctx, 13, 10 + s, 5, 4, O);
    ellipse(ctx, 13, 10 + s, 4, 3, '#a84a2a');
    ellipse(ctx, 19, 9 - s, 4, 4, O);
    ellipse(ctx, 19, 9 - s, 3, 3, '#e06b3a');
    rect(ctx, 19, 8 - s, 2, 2, O);
    rect(ctx, 20, 8 - s, 1, 1, '#ffe36b');
    rect(ctx, 17, 11 - s, 2, 1, O);
    for (let i = 0; i < 3; i++) rect(ctx, 5 + i * 3, 6, 1, 2, '#ff7b3d');
    rect(ctx, 2, 12, 2, 1, '#d94f2a');
  });

  tex(scene, 'obsidianGolem', 28, 30, (ctx, f) => {
    const s = f ? 1 : 0;
    rect(ctx, 7, 21, 5, 8, O);
    rect(ctx, 16, 21, 5, 8, O);
    rect(ctx, 8, 22, 3, 6, '#2e2a34');
    rect(ctx, 17, 22, 3, 6, '#2e2a34');
    poly(ctx, [[5, 8], [23, 8], [26, 24], [19, 22 + s], [14, 25], [9, 22 - s], [2, 24]], O);
    poly(ctx, [[6, 9], [22, 9], [24, 22], [19, 20 + s], [14, 23], [9, 20 - s], [4, 22]], '#4a4650');
    rect(ctx, 8, 11, 12, 3, '#6a6470');
    line(ctx, 14, 10, 11, 19, '#8a3a2a', 2);
    line(ctx, 11, 14, 17, 17, '#d94f2a', 2);
    // arms
    poly(ctx, [[5, 10], [0, 16], [2, 24], [7, 20]], O);
    poly(ctx, [[23, 10], [28, 16], [26, 24], [21, 20]], O);
    poly(ctx, [[5, 11], [2, 17], [3, 21], [7, 18]], '#3a3640');
    poly(ctx, [[23, 11], [26, 17], [25, 21], [21, 18]], '#3a3640');
    // head
    rect(ctx, 9, 2, 10, 8, O);
    rect(ctx, 10, 3, 8, 6, '#5a5560');
    rect(ctx, 11, 5, 2, 2, '#ff7b3d');
    rect(ctx, 15, 5, 2, 2, '#ff7b3d');
    rect(ctx, 12, 8, 4, 1, '#ff5a2a');
  });

  const fireShaman = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#d8b28a', boneD: '#a06a44', cloth: '#6b2418', clothL: '#a8402a', clothD: '#3a120c',
      eye: '#ffe36b', weapon: 'staff', hood: true,
    });
  tex(scene, 'fireShaman', 24, 28, fireShaman);

  tex(scene, 'coreJuvenile', 26, 28, (ctx, f) => {
    const s = f ? 2 : 0;
    // tendrils
    for (let i = 0; i < 5; i++) {
      line(ctx, 13, 18, 3 + i * 5, 26 - (i % 2) * 3 + s, '#8a3a22', 2);
    }
    ellipse(ctx, 13, 12, 11, 10, O);
    ellipse(ctx, 13, 12, 10, 9, '#3a1a14');
    ellipse(ctx, 13, 12, 7, 6, '#d94f2a');
    ellipse(ctx, 13, 12, 4, 4, '#ffd36b');
    rect(ctx, 9, 9, 2, 3, O);
    rect(ctx, 15, 9, 2, 3, O);
    rect(ctx, 9, 10, 1, 1, '#ffffff');
    rect(ctx, 15, 10, 1, 1, '#ffffff');
    rect(ctx, 11, 15, 4, 1, O);
    line(ctx, 2, 12, 0, 8 - s, '#ff7b3d', 2);
    line(ctx, 24, 12, 26, 8 + s, '#ff7b3d', 2);
    rect(ctx, 4, 4, 2, 2, '#ffb066');
    rect(ctx, 20, 3 + s, 2, 2, '#ffb066');
  });

  const forgePriest = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#e0c8a0', boneD: '#a87848', cloth: '#4a1610', clothL: '#8a2a1a', clothD: '#2a0a08',
      eye: '#ff7b3d', weapon: 'staff', horns: true, metal: '#a06a3a',
    });
  tex(scene, 'forgePriest', 24, 28, forgePriest);

  tex(scene, 'magmaBeast', 30, 30, (ctx, f) => {
    const s = f ? 1 : 0;
    // four legs
    for (const x of [5, 11, 19, 25]) {
      rect(ctx, x, 21, 4, 8, O);
      rect(ctx, x + 1, 22, 2, 6, '#3a1a14');
    }
    ellipse(ctx, 15, 15, 12, 8, O);
    ellipse(ctx, 15, 15, 11, 7, '#7a2a1a');
    ellipse(ctx, 13, 12, 7, 4, '#c9432a');
    // back spikes
    for (let i = 0; i < 4; i++) {
      poly(ctx, [[6 + i * 5, 8], [8 + i * 5, 2 + (i % 2) * 2], [10 + i * 5, 8]], '#8a2a1a');
    }
    // head
    ellipse(ctx, 25, 14, 6, 5, O);
    ellipse(ctx, 25, 14, 5, 4, '#a83a22');
    rect(ctx, 26, 12, 2, 2, '#ffe36b');
    poly(ctx, [[29, 14], [30, 12], [30, 17]], '#e6dcc0');
    rect(ctx, 24, 17, 4, 1, O);
    // flame veins
    line(ctx, 9, 16, 13, 19 + s, '#ff7b3d', 1);
    line(ctx, 16, 13, 19, 17, '#ff9a3d', 1);
    rect(ctx, 3, 12, 1, 2, '#ffb066');
    rect(ctx, 28, 7 + s, 1, 2, '#ff7b3d');
  });

  const coreGuard = (ctx: CanvasRenderingContext2D, f: number) =>
    humanoid(ctx, f, {
      bone: '#c9a078', boneD: '#8a5a38', cloth: '#4a1a12', clothL: '#8a3a22', clothD: '#2a0a08',
      eye: '#ffe36b', weapon: 'shield', helm: true, metal: '#c9a048',
    });
  tex(scene, 'coreGuard', 24, 28, (ctx, f) => {
    coreGuard(ctx, f);
    rect(ctx, 16, 9, 3, 11, O);
    rect(ctx, 17, 9, 1, 9, '#ffb066');
    ellipse(ctx, 17, 8, 3, 3, '#ff7b3d');
  });

  tex(scene, 'ashHound', 24, 16, (ctx, f) => {
    const s = f ? 2 : 0;
    rect(ctx, 5, 10, 3, 6, O);
    rect(ctx, 15, 10, 3, 6, O);
    rect(ctx, 6, 11, 1, 4, '#3a2a26');
    rect(ctx, 16, 11, 1, 4, '#3a2a26');
    ellipse(ctx, 12, 9, 7, 4, O);
    ellipse(ctx, 12, 9, 6, 3, '#4a3a36');
    // ember back
    for (let i = 0; i < 4; i++) rect(ctx, 8 + i * 2, 4 + (i % 2), 1, 2, '#ff7b3d');
    ellipse(ctx, 19, 8, 4, 4, O);
    ellipse(ctx, 19, 8, 3, 3, '#5a4640');
    rect(ctx, 20, 7, 1, 1, '#ffd36b');
    poly(ctx, [[21, 9], [24, 10], [22, 12]], O);
    rect(ctx, 22, 11, 1, 1, '#ffe36b');
    rect(ctx, 2, 6 - s, 2, 1, '#ff9a3d');
  });

  // ---- 三层 BOSS ----
  makePixelTexture(scene, 'bossSkeleton', 44, 52, 3, (ctx) => {
    // cape
    poly(ctx, [[10, 18], [34, 18], [41, 50], [30, 46], [24, 51], [18, 46], [7, 50]], O);
    poly(ctx, [[11, 19], [33, 19], [38, 48], [29, 44], [24, 49], [19, 44], [9, 48]], '#2a2c36');
    rect(ctx, 13, 24, 18, 2, '#6a4a2a');
    for (let i = 0; i < 5; i++) rect(ctx, 16 + i * 3, 32, 1, 8, '#4a4c58');
    // ribcage
    rect(ctx, 15, 20, 14, 20, O);
    rect(ctx, 16, 21, 12, 18, '#d8cfb2');
    for (let i = 0; i < 5; i++) rect(ctx, 17, 23 + i * 3, 10, 1, '#a89b7a');
    rect(ctx, 21, 21, 2, 18, '#b8ab8a');
    // arms
    poly(ctx, [[15, 21], [7, 28], [9, 34], [16, 28]], O);
    poly(ctx, [[29, 21], [37, 28], [35, 34], [28, 28]], O);
    poly(ctx, [[15, 22], [9, 28], [10, 31], [16, 27]], '#c9bfa0');
    poly(ctx, [[29, 22], [35, 28], [34, 31], [28, 27]], '#c9bfa0');
    // skull
    rect(ctx, 14, 4, 16, 16, O);
    rect(ctx, 15, 5, 14, 13, '#e8dfc4');
    rect(ctx, 15, 5, 14, 2, '#f6efdb');
    rect(ctx, 18, 9, 4, 5, O);
    rect(ctx, 26, 9, 4, 5, O);
    rect(ctx, 19, 10, 2, 2, '#ff5a4a');
    rect(ctx, 27, 10, 2, 2, '#ff5a4a');
    for (let i = 0; i < 6; i++) rect(ctx, 16 + i * 2, 15, 1, 3, O);
    rect(ctx, 16, 18, 12, 1, '#a89b7a');
    // crown
    poly(ctx, [[13, 5], [13, 0], [17, 3], [22, -2], [27, 3], [31, 0], [31, 5]], O);
    poly(ctx, [[14, 5], [14, 2], [17, 4], [22, 0], [26, 4], [30, 2], [30, 5]], '#c9a048');
    rect(ctx, 20, 3, 2, 2, '#ff5a4a');
    // sword
    rect(ctx, 36, 8, 4, 34, O);
    rect(ctx, 37, 9, 1, 30, '#d8e0e0');
    poly(ctx, [[37, 4], [40, 8], [38, 9], [35, 8]], '#eef6f6');
    rect(ctx, 34, 34, 8, 2, '#9b6d2c');
    // floating shards
    rect(ctx, 2, 42, 3, 3, '#5a5560');
    rect(ctx, 40, 40, 3, 4, '#5a5560');
    rect(ctx, 5, 10, 2, 2, '#8fe1ff');
  });

  makePixelTexture(scene, 'bossWyrm', 52, 56, 3, (ctx) => {
    // body coils
    ellipse(ctx, 26, 42, 22, 12, O);
    ellipse(ctx, 26, 42, 20, 10, '#4a1a12');
    for (let i = 0; i < 4; i++) {
      ellipse(ctx, 10 + i * 11, 43, 6, 5, '#8a2a1a');
      ellipse(ctx, 10 + i * 11, 42, 4, 3, '#c9432a');
    }
    // neck
    poly(ctx, [[18, 34], [34, 34], [38, 20], [14, 20]], O);
    poly(ctx, [[19, 33], [33, 33], [36, 21], [16, 21]], '#7a2a1a');
    for (let i = 0; i < 3; i++) rect(ctx, 20, 24 + i * 3, 14, 1, '#c9432a');
    // head
    ellipse(ctx, 26, 15, 16, 13, O);
    ellipse(ctx, 26, 15, 14, 11, '#a83a22');
    ellipse(ctx, 26, 12, 12, 7, '#d94f2a');
    // maw
    ellipse(ctx, 26, 21, 9, 5, O);
    ellipse(ctx, 26, 21, 7, 3, '#ffb066');
    for (let i = 0; i < 5; i++) {
      poly(ctx, [[19 + i * 3, 18], [20 + i * 3, 23], [22 + i * 3, 18]], '#f0e6c8');
    }
    // eyes
    rect(ctx, 16, 9, 5, 4, O);
    rect(ctx, 31, 9, 5, 4, O);
    rect(ctx, 17, 10, 3, 2, '#ffe36b');
    rect(ctx, 32, 10, 3, 2, '#ffe36b');
    // ridges
    for (let i = 0; i < 5; i++) {
      poly(ctx, [[12 + i * 6, 5], [15 + i * 6, 0 + (i % 2) * 2], [18 + i * 6, 5]], '#6a1a10');
    }
    // molten cracks
    line(ctx, 18, 14, 23, 18, '#ffd36b', 1);
    line(ctx, 32, 12, 28, 17, '#ff7b3d', 1);
    rect(ctx, 4, 30, 2, 4, '#ff7b3d');
    rect(ctx, 46, 28, 2, 4, '#ffb066');
  });
}
