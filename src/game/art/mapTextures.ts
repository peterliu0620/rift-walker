import Phaser from 'phaser';
import { MAP_STYLES, type MapStyle } from '../data/mapStyles';
import { ellipse, hash01, line, makePixelTexture, makeSmoothTexture, poly, rect, ring } from './pixel';

function rgb(color: number): string {
  return `${(color >> 16) & 255},${(color >> 8) & 255},${color & 255}`;
}

export function makeMapStyleTextures(scene: Phaser.Scene): void {
  for (const style of MAP_STYLES) {
    for (let v = 0; v < 4; v++) {
      makePixelTexture(scene, `map-${style.id}-floor-${v}`, 16, 16, 2, (ctx) => drawFloor(ctx, style, v));
    }
    makePixelTexture(scene, `map-${style.id}-wall`, 16, 16, 2, (ctx) => drawWall(ctx, style));
    makePixelTexture(scene, `map-${style.id}-wall-top`, 16, 16, 2, (ctx) => drawWallTop(ctx, style));
    makePixelTexture(scene, `map-${style.id}-sigil`, 24, 24, 2, (ctx) => drawSigil(ctx, style));
    const c = rgb(style.accent);
    makeSmoothTexture(scene, `map-${style.id}-shaft`, 220, 420, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(${c},0.19)`);
      g.addColorStop(0.45, `rgba(${c},0.07)`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(w * 0.3, 0);
      ctx.lineTo(w * 0.7, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    });
  }
}

function drawFloor(ctx: CanvasRenderingContext2D, s: MapStyle, v: number): void {
  const p = s.pal;
  rect(ctx, 0, 0, 16, 16, p.floorBase);
  rect(ctx, 0, 0, 16, 1, p.floorJoint);
  const off = v % 2 === 0 ? 0 : 8;
  line(ctx, off, 0, off, 16, p.floorSeam, 1);
  line(ctx, 0, 7 + (v % 2), 16, 7 + (v % 2), p.floorSeam, 1);
  line(ctx, 0, 8, 16, 8, p.floorJoint, 1);
  line(ctx, 0, 15, 16, 15, p.floorSeam, 1);
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(hash01(v, i, 71) * 15);
    const y = Math.floor(hash01(v, i, 72) * 15);
    rect(ctx, x, y, 1 + Math.floor(hash01(v, i, 73) * 2), 1, i % 2 === 0 ? p.floorSpeckA : p.floorSpeckB);
  }
  if (v === 1 || v === 3) drawFloorFeature(ctx, s, v);
}

function drawFloorFeature(ctx: CanvasRenderingContext2D, s: MapStyle, v: number): void {
  const p = s.pal;
  switch (s.feature) {
    case 'firefly':
      rect(ctx, 4 + v, 3, 1, 1, p.markA);
      rect(ctx, 11 - v, 12, 1, 1, p.markB);
      break;
    case 'spore':
      ring(ctx, 5 + v, 4, 2, p.markA, 1);
      rect(ctx, 11, 11, 1, 1, p.markB);
      break;
    case 'ritual':
      line(ctx, 3, 12, 6, 9, p.markB, 1);
      line(ctx, 6, 9, 10, 10, p.markA, 1);
      rect(ctx, 12, 4, 1, 1, p.markA);
      break;
    case 'canopy':
      poly(ctx, [[4, 11], [7, 7], [11, 9], [8, 13]], p.markA);
      rect(ctx, 12, 3, 1, 1, p.markB);
      break;
    case 'crown':
      line(ctx, 4, 11, 4, 8, p.markA, 1);
      line(ctx, 7, 11, 7, 6, p.markA, 1);
      line(ctx, 10, 11, 10, 8, p.markA, 1);
      rect(ctx, 3, 12, 9, 1, p.markB);
      break;
    case 'ash':
      rect(ctx, 5, 5, 1, 1, p.markA);
      rect(ctx, 11, 12, 1, 1, p.markB);
      break;
    case 'crypt':
      line(ctx, 3, 11, 8, 8, p.markA, 1);
      ellipse(ctx, 12, 5, 2, 1.5, p.markB);
      break;
    case 'stele':
      rect(ctx, 4, 4, 2, 8, p.markA);
      rect(ctx, 5, 6, 1, 5, p.markB);
      break;
    case 'market':
      ring(ctx, 5, 5, 2, p.markB, 1);
      rect(ctx, 11, 11, 2, 1, p.markA);
      break;
    case 'royal':
      line(ctx, 3, 12, 8, 7, p.markA, 1);
      rect(ctx, 10, 4, 2, 2, p.markB);
      break;
    case 'slag':
      line(ctx, 3, 12, 7, 9, p.markA, 1);
      line(ctx, 7, 9, 12, 10, p.markB, 1);
      break;
    case 'gust':
      line(ctx, 2, 11, 9, 8, p.markA, 1);
      line(ctx, 8, 6, 14, 4, p.markB, 1);
      break;
    case 'rivet':
      rect(ctx, 4, 4, 1, 1, p.markB);
      rect(ctx, 11, 11, 1, 1, p.markB);
      rect(ctx, 5, 5, 1, 1, p.markA);
      break;
    case 'gear':
      ring(ctx, 5, 11, 2.5, p.markA, 1);
      rect(ctx, 11, 4, 2, 2, p.markB);
      break;
    case 'core':
      line(ctx, 8, 8, 3, 3, p.markA, 1);
      line(ctx, 8, 8, 13, 4, p.markB, 1);
      line(ctx, 8, 8, 12, 13, p.markA, 1);
      rect(ctx, 7, 7, 2, 2, p.markB);
      break;
  }
}

function drawWall(ctx: CanvasRenderingContext2D, s: MapStyle): void {
  const p = s.pal;
  rect(ctx, 0, 0, 16, 16, p.wallBase);
  rect(ctx, 0, 0, 7, 7, p.stoneA);
  rect(ctx, 7, 0, 9, 7, p.stoneB);
  rect(ctx, 0, 7, 9, 9, p.stoneB);
  rect(ctx, 9, 7, 7, 9, p.stoneA);
  rect(ctx, 1, 1, 5, 1, p.wallLight);
  rect(ctx, 8, 1, 7, 1, p.wallLight);
  rect(ctx, 1, 8, 7, 1, p.wallLight);
  rect(ctx, 10, 8, 5, 1, p.wallLight);
  line(ctx, 7, 0, 7, 16, p.mortar, 1);
  line(ctx, 0, 7, 16, 7, p.mortar, 1);
  rect(ctx, 2, 15, 4, 1, p.wallDark);
  rect(ctx, 10, 4, 2, 1, p.wallDark);
  drawWallFeature(ctx, s);
}

function drawWallFeature(ctx: CanvasRenderingContext2D, s: MapStyle): void {
  const p = s.pal;
  switch (s.feature) {
    case 'firefly':
      rect(ctx, 11, 12, 2, 1, p.markA);
      rect(ctx, 4, 4, 1, 1, p.markB);
      break;
    case 'spore':
      ellipse(ctx, 12, 12, 3, 2, p.markB);
      rect(ctx, 3, 4, 2, 1, p.markA);
      break;
    case 'ritual':
      line(ctx, 3, 12, 6, 9, p.markA, 1);
      rect(ctx, 10, 12, 3, 1, p.markB);
      break;
    case 'canopy':
      line(ctx, 2, 12, 6, 9, p.markA, 1);
      line(ctx, 6, 9, 9, 12, p.markA, 1);
      rect(ctx, 12, 3, 1, 1, p.markB);
      break;
    case 'crown':
      line(ctx, 3, 13, 3, 10, p.markA, 1);
      line(ctx, 5, 13, 5, 8, p.markA, 1);
      line(ctx, 7, 13, 7, 10, p.markA, 1);
      break;
    case 'ash':
      rect(ctx, 3, 4, 1, 1, p.markA);
      rect(ctx, 12, 11, 2, 1, p.markB);
      break;
    case 'crypt':
      ellipse(ctx, 12, 12, 2, 1.5, p.markB);
      rect(ctx, 11, 12, 1, 1, p.wallBase);
      break;
    case 'stele':
      rect(ctx, 11, 3, 2, 8, p.markA);
      rect(ctx, 12, 4, 1, 6, p.markB);
      break;
    case 'market':
      ring(ctx, 12, 12, 2, p.markA, 1);
      break;
    case 'royal':
      line(ctx, 2, 13, 6, 9, p.markA, 1);
      line(ctx, 10, 4, 13, 4, p.markB, 1);
      break;
    case 'slag':
      line(ctx, 3, 13, 6, 10, p.markA, 1);
      line(ctx, 6, 10, 8, 12, p.markB, 1);
      break;
    case 'gust':
      line(ctx, 2, 12, 7, 9, p.markA, 1);
      line(ctx, 9, 5, 13, 3, p.markB, 1);
      break;
    case 'rivet':
      rect(ctx, 3, 4, 1, 1, p.markB);
      rect(ctx, 12, 12, 1, 1, p.markB);
      rect(ctx, 4, 4, 1, 1, p.markA);
      break;
    case 'gear':
      ring(ctx, 4, 12, 2, p.markA, 1);
      line(ctx, 11, 4, 13, 4, p.markB, 1);
      break;
    case 'core':
      line(ctx, 3, 13, 7, 9, p.markA, 1);
      line(ctx, 7, 9, 11, 10, p.markB, 1);
      rect(ctx, 7, 8, 1, 1, p.markA);
      break;
  }
}

function drawWallTop(ctx: CanvasRenderingContext2D, s: MapStyle): void {
  const p = s.pal;
  rect(ctx, 0, 0, 16, 16, p.floorSeam);
  rect(ctx, 0, 3, 16, 13, p.topBase);
  rect(ctx, 1, 4, 14, 2, p.topLight);
  rect(ctx, 0, 0, 16, 3, p.topLight);
  rect(ctx, 1, 0, 4, 1, p.markA);
  rect(ctx, 11, 0, 3, 1, p.markA);
  rect(ctx, 6, 1, 3, 1, p.topLight);
  rect(ctx, 0, 3, 16, 1, p.topDark);
  rect(ctx, 4, 9, 2, 1, p.topDark);
  rect(ctx, 12, 12, 2, 1, p.topDark);
  rect(ctx, 8, 6, 1, 1, p.markB);
}

function drawSigil(ctx: CanvasRenderingContext2D, s: MapStyle): void {
  const p = s.pal;
  ring(ctx, 12, 12, 10, s.accentCss, 1);
  ring(ctx, 12, 12, 7, p.markB, 1);
  switch (s.feature) {
    case 'firefly':
      rect(ctx, 11, 6, 2, 2, p.markA);
      rect(ctx, 8, 13, 1, 1, p.markB);
      rect(ctx, 15, 11, 1, 1, p.markB);
      break;
    case 'spore':
      ellipse(ctx, 12, 12, 4, 3, p.markA);
      rect(ctx, 10, 8, 1, 1, p.markB);
      rect(ctx, 15, 14, 1, 1, p.markB);
      break;
    case 'ritual':
      line(ctx, 7, 17, 12, 7, p.markA, 1);
      line(ctx, 12, 7, 17, 16, p.markA, 1);
      rect(ctx, 11, 12, 2, 2, p.markB);
      break;
    case 'canopy':
      poly(ctx, [[12, 6], [18, 11], [14, 18], [7, 14]], p.markA);
      line(ctx, 12, 7, 11, 16, p.markB, 1);
      break;
    case 'crown':
      line(ctx, 6, 16, 6, 10, p.markA, 1);
      line(ctx, 10, 16, 10, 8, p.markA, 1);
      line(ctx, 14, 16, 14, 10, p.markA, 1);
      line(ctx, 5, 17, 15, 17, p.markB, 1);
      break;
    case 'ash':
      rect(ctx, 8, 7, 1, 1, p.markA);
      rect(ctx, 14, 10, 1, 1, p.markB);
      rect(ctx, 10, 15, 1, 1, p.markA);
      break;
    case 'crypt':
      ellipse(ctx, 12, 11, 4, 3, p.markA);
      rect(ctx, 10, 10, 1, 1, p.wallBase);
      rect(ctx, 13, 10, 1, 1, p.wallBase);
      rect(ctx, 10, 14, 4, 2, p.markA);
      break;
    case 'stele':
      rect(ctx, 9, 6, 6, 12, p.markA);
      rect(ctx, 11, 8, 2, 8, p.markB);
      break;
    case 'market':
      ring(ctx, 12, 12, 4, p.markA, 1);
      rect(ctx, 11, 11, 2, 2, p.markB);
      break;
    case 'royal':
      line(ctx, 10, 5, 10, 16, p.markA, 1);
      line(ctx, 8, 12, 14, 8, p.markB, 1);
      break;
    case 'slag':
      line(ctx, 6, 17, 11, 12, p.markA, 1);
      line(ctx, 11, 12, 16, 14, p.markB, 1);
      break;
    case 'gust':
      line(ctx, 5, 15, 11, 10, p.markA, 1);
      line(ctx, 11, 10, 18, 7, p.markB, 1);
      break;
    case 'rivet':
      rect(ctx, 8, 8, 2, 2, p.markB);
      rect(ctx, 14, 8, 2, 2, p.markB);
      rect(ctx, 8, 14, 2, 2, p.markB);
      rect(ctx, 14, 14, 2, 2, p.markB);
      break;
    case 'gear':
      ring(ctx, 12, 12, 4, p.markA, 1);
      line(ctx, 12, 5, 12, 19, p.markB, 1);
      line(ctx, 5, 12, 19, 12, p.markB, 1);
      break;
    case 'core':
      line(ctx, 12, 12, 6, 6, p.markA, 1);
      line(ctx, 12, 12, 18, 6, p.markB, 1);
      line(ctx, 12, 12, 6, 18, p.markA, 1);
      line(ctx, 12, 12, 18, 18, p.markB, 1);
      rect(ctx, 10, 10, 4, 4, p.markA);
      break;
  }
}