import { luminance, mixRgb, nearestPaletteIndex, perceptualPalette, type RGB } from './pixelColor';

export const MASTER_W = 96;
export const MASTER_H = 120;
export const AVATAR_MASTER_W = MASTER_W;
export const AVATAR_MASTER_H = MASTER_H;
export const AVATAR_W = 48;
export const AVATAR_H = 60;

export const MATERIAL = {
  empty: 0,
  skin: 1,
  hair: 2,
  cloth: 3,
  metal: 4,
  feature: 5,
  prop: 6,
} as const;

export interface IndexedSprite {
  w: number;
  h: number;
  palette: string[];
  cells: number[];
}

export interface PixelPoint {
  x: number;
  y: number;
}

export interface PixelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

function hex(color: RGB): string {
  return `#${color.map((value) => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
}

export class PixelSurface {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly coordinateScale: number;
  readonly effectiveScale: number;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  readonly data: Uint8ClampedArray;
  readonly material: Uint8Array;
  readonly importance: Float32Array;

  constructor(width: number, height: number, scale = 1, coordinateScale = 1) {
    this.width = width;
    this.height = height;
    this.scale = Math.max(1, Math.min(4, Math.round(scale)));
    this.coordinateScale = Math.max(0.1, Math.min(4, coordinateScale));
    this.effectiveScale = this.scale * this.coordinateScale;
    this.pixelWidth = width * this.scale;
    this.pixelHeight = height * this.scale;
    this.data = new Uint8ClampedArray(this.pixelWidth * this.pixelHeight * 4);
    this.material = new Uint8Array(this.pixelWidth * this.pixelHeight);
    this.importance = new Float32Array(this.pixelWidth * this.pixelHeight);
  }

  private write(px: number, py: number, color: RGB, alpha = 255, material: number = MATERIAL.cloth, importance: number = 2): void {
    if (px < 0 || py < 0 || px >= this.pixelWidth || py >= this.pixelHeight || alpha <= 0) return;
    const pixel = (py * this.pixelWidth + px) * 4;
    const index = py * this.pixelWidth + px;
    this.data[pixel] = color[0];
    this.data[pixel + 1] = color[1];
    this.data[pixel + 2] = color[2];
    this.data[pixel + 3] = clamp(alpha, 0, 255);
    this.material[index] = material;
    this.importance[index] = importance;
  }

  set(x: number, y: number, color: RGB, alpha = 255, material: number = MATERIAL.cloth, importance: number = 2): void {
    this.write(Math.round(x * this.effectiveScale), Math.round(y * this.effectiveScale), color, alpha, material, importance);
  }

  alphaAt(x: number, y: number): number {
    const px = Math.round(x * this.effectiveScale);
    const py = Math.round(y * this.effectiveScale);
    if (px < 0 || py < 0 || px >= this.pixelWidth || py >= this.pixelHeight) return 0;
    return this.data[(py * this.pixelWidth + px) * 4 + 3];
  }

  colorAt(x: number, y: number): RGB {
    const px = Math.round(x * this.effectiveScale);
    const py = Math.round(y * this.effectiveScale);
    const pixel = (py * this.pixelWidth + px) * 4;
    return [this.data[pixel], this.data[pixel + 1], this.data[pixel + 2]];
  }

  rect(box: PixelBox, color: RGB, material: number = MATERIAL.cloth, importance: number = 2): void {
    const x0 = Math.max(0, Math.floor(box.x * this.effectiveScale));
    const y0 = Math.max(0, Math.floor(box.y * this.effectiveScale));
    const x1 = Math.min(this.pixelWidth, Math.ceil((box.x + box.w) * this.effectiveScale));
    const y1 = Math.min(this.pixelHeight, Math.ceil((box.y + box.h) * this.effectiveScale));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) this.write(x, y, color, 255, material, importance);
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: RGB, material: number = MATERIAL.cloth, importance: number = 2): void {
    if (rx <= 0 || ry <= 0) return;
    const centerX = cx * this.effectiveScale;
    const centerY = cy * this.effectiveScale;
    const radiusX = rx * this.effectiveScale;
    const radiusY = ry * this.effectiveScale;
    for (let y = Math.floor(centerY - radiusY); y <= Math.ceil(centerY + radiusY); y++) {
      for (let x = Math.floor(centerX - radiusX); x <= Math.ceil(centerX + radiusX); x++) {
        const dx = (x - centerX) / radiusX;
        const dy = (y - centerY) / radiusY;
        if (dx * dx + dy * dy <= 1) this.write(x, y, color, 255, material, importance);
      }
    }
  }

  ellipseOutline(cx: number, cy: number, rx: number, ry: number, color: RGB, material: number = MATERIAL.feature, importance: number = 7): void {
    if (rx <= 0 || ry <= 0) return;
    const centerX = cx * this.effectiveScale;
    const centerY = cy * this.effectiveScale;
    const radiusX = rx * this.effectiveScale;
    const radiusY = ry * this.effectiveScale;
    for (let y = Math.floor(centerY - radiusY); y <= Math.ceil(centerY + radiusY); y++) {
      for (let x = Math.floor(centerX - radiusX); x <= Math.ceil(centerX + radiusX); x++) {
        const dx = (x - centerX) / radiusX;
        const dy = (y - centerY) / radiusY;
        const distance = dx * dx + dy * dy;
        if (distance <= 1.08 && distance >= 0.68) this.write(x, y, color, 255, material, importance);
      }
    }
  }

  polygon(points: PixelPoint[], color: RGB, material: number = MATERIAL.cloth, importance: number = 2): void {
    if (points.length < 3) return;
    const scaled = points.map((vertex) => ({ x: vertex.x * this.effectiveScale, y: vertex.y * this.effectiveScale }));
    let minY = Math.floor(Math.min(...scaled.map((vertex) => vertex.y)));
    let maxY = Math.ceil(Math.max(...scaled.map((vertex) => vertex.y)));
    minY = Math.max(0, minY);
    maxY = Math.min(this.pixelHeight - 1, maxY);
    for (let y = minY; y <= maxY; y++) {
      const intersections: number[] = [];
      for (let i = 0; i < scaled.length; i++) {
        const a = scaled[i];
        const b = scaled[(i + 1) % scaled.length];
        if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
          intersections.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
        }
      }
      intersections.sort((a, b) => a - b);
      for (let i = 0; i + 1 < intersections.length; i += 2) {
        const x0 = Math.ceil(intersections[i]);
        const x1 = Math.floor(intersections[i + 1]);
        for (let x = x0; x <= x1; x++) this.write(x, y, color, 255, material, importance);
      }
    }
  }

  capsule(a: PixelPoint, b: PixelPoint, radius: number, color: RGB, material: number = MATERIAL.cloth, importance: number = 2): void {
    const ax = a.x * this.effectiveScale;
    const ay = a.y * this.effectiveScale;
    const bx = b.x * this.effectiveScale;
    const by = b.y * this.effectiveScale;
    const r = Math.max(0.5, radius * this.effectiveScale);
    const minX = Math.max(0, Math.floor(Math.min(ax, bx) - r));
    const maxX = Math.min(this.pixelWidth - 1, Math.ceil(Math.max(ax, bx) + r));
    const minY = Math.max(0, Math.floor(Math.min(ay, by) - r));
    const maxY = Math.min(this.pixelHeight - 1, Math.ceil(Math.max(ay, by) + r));
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const t = lengthSquared > 0 ? clamp(((x - ax) * dx + (y - ay) * dy) / lengthSquared, 0, 1) : 0;
        const nearestX = ax + t * dx;
        const nearestY = ay + t * dy;
        if ((x - nearestX) ** 2 + (y - nearestY) ** 2 <= r * r) this.write(x, y, color, 255, material, importance);
      }
    }
  }

  line(a: PixelPoint, b: PixelPoint, color: RGB, thickness = 1, material: number = MATERIAL.cloth, importance: number = 2): void {
    this.capsule(a, b, Math.max(0.5, thickness / 2), color, material, importance);
  }

  sampleRegion(
    source: HTMLCanvasElement,
    sourceBox: PixelBox,
    mask: Uint8Array | null,
    maskWidth: number,
    maskHeight: number,
    destination: PixelBox,
    material: number = MATERIAL.prop,
    importance: number = 3,
  ): void {
    const context = source.getContext('2d', { willReadFrequently: true });
    const pixels = context?.getImageData(0, 0, source.width, source.height).data;
    if (!pixels) return;
    const x0 = Math.max(0, Math.floor(destination.x * this.effectiveScale));
    const y0 = Math.max(0, Math.floor(destination.y * this.effectiveScale));
    const x1 = Math.min(this.pixelWidth, Math.ceil((destination.x + destination.w) * this.effectiveScale));
    const y1 = Math.min(this.pixelHeight, Math.ceil((destination.y + destination.h) * this.effectiveScale));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const u = clamp((x + 0.5 - destination.x * this.effectiveScale) / Math.max(1, destination.w * this.effectiveScale), 0, 1);
        const v = clamp((y + 0.5 - destination.y * this.effectiveScale) / Math.max(1, destination.h * this.effectiveScale), 0, 1);
        const mx = Math.min(maskWidth - 1, Math.max(0, Math.floor(u * maskWidth)));
        const my = Math.min(maskHeight - 1, Math.max(0, Math.floor(v * maskHeight)));
        const coverage = mask && maskWidth > 0 && maskHeight > 0 ? mask[my * maskWidth + mx] : 255;
        if (coverage < 70) continue;
        const sx = Math.min(source.width - 1, Math.max(0, Math.floor(sourceBox.x + u * sourceBox.w)));
        const sy = Math.min(source.height - 1, Math.max(0, Math.floor(sourceBox.y + v * sourceBox.h)));
        const p = (sy * source.width + sx) * 4;
        const alpha = Math.min(coverage, pixels[p + 3]);
        if (alpha < 50) continue;
        this.write(x, y, [pixels[p], pixels[p + 1], pixels[p + 2]], alpha, material, importance);
      }
    }
  }

  toIndexed(colorCount: number): IndexedSprite {
    const samples: Array<{ color: RGB; weight: number }> = [];
    const protectedColors = new Map<string, { color: RGB; score: number }>();
    for (let i = 0; i < this.material.length; i++) {
      if (this.data[i * 4 + 3] < 80) continue;
      const p = i * 4;
      const color: RGB = [this.data[p], this.data[p + 1], this.data[p + 2]];
      samples.push({ color, weight: this.importance[i] });
      if (this.importance[i] >= 8) {
        const key = color.map((value) => Math.round(value)).join(',');
        const existing = protectedColors.get(key);
        protectedColors.set(key, { color, score: (existing?.score ?? 0) + this.importance[i] });
      }
    }
    const protectedLimit = Math.max(6, Math.floor(colorCount * 0.35));
    const reserved = [...protectedColors.values()]
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.min(protectedLimit, colorCount))
      .map((entry) => entry.color);
    const paletteRgb = [
      ...reserved,
      ...perceptualPalette(samples, Math.max(1, colorCount - reserved.length)),
    ].filter((color, index, all) => all.findIndex((candidate) => candidate.every((value, channel) => value === color[channel])) === index);
    const palette = paletteRgb.map(hex);
    const cells = new Array<number>(this.width * this.height).fill(-1);
    const blockArea = this.scale * this.scale;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        let alphaSum = 0;
        let red = 0;
        let green = 0;
        let blue = 0;
        for (let sy = y * this.scale; sy < (y + 1) * this.scale; sy++) {
          for (let sx = x * this.scale; sx < (x + 1) * this.scale; sx++) {
            const p = (sy * this.pixelWidth + sx) * 4;
            const alpha = this.data[p + 3];
            if (alpha <= 0) continue;
            alphaSum += alpha;
            red += this.data[p] * alpha;
            green += this.data[p + 1] * alpha;
            blue += this.data[p + 2] * alpha;
          }
        }
        if (alphaSum / (255 * blockArea) < 0.24) continue;
        const average: RGB = [red / alphaSum, green / alphaSum, blue / alphaSum];
        cells[y * this.width + x] = nearestPaletteIndex(average, paletteRgb);
      }
    }
    return { w: this.width, h: this.height, palette, cells };
  }
}

export function cleanSurface(surface: PixelSurface): void {
  const snapshot = surface.data.slice();
  const materialSnapshot = surface.material.slice();
  const importanceSnapshot = surface.importance.slice();
  for (let y = 1; y < surface.pixelHeight - 1; y++) {
    for (let x = 1; x < surface.pixelWidth - 1; x++) {
      const index = y * surface.pixelWidth + x;
      const alpha = snapshot[index * 4 + 3];
      if (alpha >= 80 && importanceSnapshot[index] < 5) {
        let neighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (snapshot[((y + dy) * surface.pixelWidth + x + dx) * 4 + 3] >= 80) neighbors++;
          }
        }
        if (neighbors <= 1) surface.set(x / surface.effectiveScale, y / surface.effectiveScale, [0, 0, 0], 0, MATERIAL.empty, 0);
      } else if (alpha < 80 && importanceSnapshot[index] < 5) {
        let opaque = 0;
        let surrounding = 0;
        let sourceX = x;
        let sourceY = y;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (snapshot[(ny * surface.pixelWidth + nx) * 4 + 3] >= 80) {
              surrounding++;
              if (materialSnapshot[ny * surface.pixelWidth + nx] !== MATERIAL.prop) {
                opaque++;
                sourceX = nx;
                sourceY = ny;
              }
            }
          }
        }
        if (surrounding >= 6 && opaque >= 5) {
          const p = (sourceY * surface.pixelWidth + sourceX) * 4;
          surface.set(
            x / surface.effectiveScale,
            y / surface.effectiveScale,
            [snapshot[p], snapshot[p + 1], snapshot[p + 2]],
            255,
            materialSnapshot[sourceY * surface.pixelWidth + sourceX],
            importanceSnapshot[sourceY * surface.pixelWidth + sourceX],
          );
        }
      }
    }
  }
}

export function addSelectiveOutlines(surface: PixelSurface): void {
  const snapshot = surface.data.slice();
  const materialSnapshot = surface.material.slice();
  for (let y = 0; y < surface.pixelHeight; y++) {
    for (let x = 0; x < surface.pixelWidth; x++) {
      const index = y * surface.pixelWidth + x;
      if (snapshot[index * 4 + 3] < 80) continue;
      const material = materialSnapshot[index];
      if (material === MATERIAL.skin || material === MATERIAL.feature || material === MATERIAL.empty) continue;
      let boundary = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= surface.pixelWidth || ny >= surface.pixelHeight || snapshot[(ny * surface.pixelWidth + nx) * 4 + 3] < 80) {
            boundary = true;
            break;
          }
        }
        if (boundary) break;
      }
      if (!boundary) continue;
      const p = index * 4;
      const color: RGB = [snapshot[p], snapshot[p + 1], snapshot[p + 2]];
      const strength = material === MATERIAL.hair ? 0.34 : material === MATERIAL.metal ? 0.4 : 0.36;
      const outline = luminance(color) > 205 ? mixRgb(color, [53, 49, 65], 0.42) : mixRgb(color, [16, 17, 24], strength);
      surface.set(x / surface.effectiveScale, y / surface.effectiveScale, outline, 255, material, 4);
    }
  }
}

export function downsampleIndexed(sprite: IndexedSprite, targetWidth = AVATAR_W, targetHeight = AVATAR_H): IndexedSprite {
  if (sprite.w === targetWidth && sprite.h === targetHeight) return sprite;
  const palette = sprite.palette.map((value): RGB => [
    parseInt(value.slice(1, 3), 16),
    parseInt(value.slice(3, 5), 16),
    parseInt(value.slice(5, 7), 16),
  ]);
  const cells = new Array<number>(targetWidth * targetHeight).fill(-1);
  for (let y = 0; y < targetHeight; y++) {
    for (let x = 0; x < targetWidth; x++) {
      const sx0 = Math.floor((x / targetWidth) * sprite.w);
      const sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) / targetWidth) * sprite.w));
      const sy0 = Math.floor((y / targetHeight) * sprite.h);
      const sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) / targetHeight) * sprite.h));
      const colors: RGB[] = [];
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const index = sprite.cells[sy * sprite.w + sx];
          if (index >= 0) colors.push(palette[index]);
        }
      }
      if (colors.length === 0) continue;
      const sum = colors.reduce<[number, number, number]>((acc, color) => [acc[0] + color[0], acc[1] + color[1], acc[2] + color[2]], [0, 0, 0]);
      const average: RGB = [sum[0] / colors.length, sum[1] / colors.length, sum[2] / colors.length];
      cells[y * targetWidth + x] = nearestPaletteIndex(average, palette);
    }
  }
  return { w: targetWidth, h: targetHeight, palette: sprite.palette.slice(), cells };
}

export function spriteToCanvas(sprite: IndexedSprite, cell: number, sourceRow?: (y: number) => number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = sprite.w * cell;
  canvas.height = sprite.h * cell;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  context.imageSmoothingEnabled = false;
  for (let y = 0; y < sprite.h; y++) {
    const row = sourceRow?.(y) ?? y;
    if (row < 0 || row >= sprite.h) continue;
    for (let x = 0; x < sprite.w; x++) {
      const index = sprite.cells[row * sprite.w + x];
      if (index < 0) continue;
      context.fillStyle = sprite.palette[index];
      context.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  return canvas;
}
