import type { PixelAvatar } from './types';
import { maskBounds } from './segmenter';
import { newId } from './customStore';
import type { CharacterBlueprint, CharacterOverrides } from './characterBlueprint';
import { applyCharacterOverrides } from './characterBlueprint';
import type { CharacterRecognition } from './landmarks';
import { buildCharacterBlueprint } from './sourceAnalysis';
import { renderSemanticMaster } from './semanticForge';
import { AVATAR_MASTER_H, AVATAR_MASTER_W } from './avatarRaster';

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PixelSettings {
  colors: number;
  alphaThreshold: number;
  outline: boolean;
}

export interface ForgeResult {
  avatar: PixelAvatar;
  covered: number;
  total: number;
  paletteSize: number;
  blueprint: CharacterBlueprint;
}

export const AVATAR_W = 48;
export const AVATAR_H = 60;
export const AVATAR_MASTER_WIDTH = AVATAR_MASTER_W;
export const AVATAR_MASTER_HEIGHT = AVATAR_MASTER_H;

interface MaskComponent {
  area: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

function characterBounds(mask: Uint8Array, width: number, height: number): MaskComponent | null {
  const visited = new Uint8Array(mask.length);
  const queue = new Int32Array(mask.length);
  const components: MaskComponent[] = [];
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] < 100 || visited[start]) continue;
    let head = 0;
    let tail = 0;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    visited[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = (index / width) | 0;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (!visited[next] && mask[next] >= 100) {
            visited[next] = 1;
            queue[tail++] = next;
          }
        }
      }
    }
    components.push({ area: tail, x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 });
  }
  if (components.length === 0) return null;
  const main = components.slice().sort((a, b) => b.area - a.area)[0];
  const scale = Math.max(width, height);
  const selected = components.filter((component) => {
    if (component === main) return true;
    if (component.area < Math.max(16, main.area * 0.012)) return false;
    const dx = Math.max(0, component.x - (main.x + main.w), main.x - (component.x + component.w));
    const dy = Math.max(0, component.y - (main.y + main.h), main.y - (component.y + component.h));
    return component.area >= main.area * 0.07 || Math.hypot(dx, dy) < scale * 0.2;
  });
  const x0 = Math.min(...selected.map((component) => component.x));
  const y0 = Math.min(...selected.map((component) => component.y));
  const x1 = Math.max(...selected.map((component) => component.x + component.w));
  const y1 = Math.max(...selected.map((component) => component.y + component.h));
  return { area: selected.reduce((sum, component) => sum + component.area, 0), x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function autoCropRect(mask: Uint8Array, width: number, height: number, padding = 0.12): CropRect {
  const bounds = characterBounds(mask, width, height) ?? maskBounds(mask, width, height);
  if (!bounds) return { x: 0, y: 0, w: width, h: height };
  const padX = Math.max(4, bounds.w * padding);
  const padY = Math.max(4, bounds.h * padding);
  const x = Math.max(0, Math.floor(bounds.x - padX));
  const y = Math.max(0, Math.floor(bounds.y - padY));
  const right = Math.min(width, Math.ceil(bounds.x + bounds.w + padX));
  const bottom = Math.min(height, Math.ceil(bounds.y + bounds.h + padY));
  return { x, y, w: Math.max(8, right - x), h: Math.max(8, bottom - y) };
}

export function forgeAvatar(
  source: HTMLCanvasElement,
  mask: Uint8Array,
  crop: CropRect,
  settings: PixelSettings,
  name: string,
  recognition: CharacterRecognition = { face: null, pose: null, notes: ['尚未运行语义识别'] },
  overrides: CharacterOverrides = { expression: 'auto', headRatio: null, showAccessories: true },
): ForgeResult {
  if (!maskBounds(mask, source.width, source.height)) throw new Error('人物区域为空，请恢复笔刷或重新上传');
  const blueprint = applyCharacterOverrides(buildCharacterBlueprint(source, mask, crop, recognition), overrides);
  const { master, runtime } = renderSemanticMaster(source, blueprint, settings);
  const avatar: PixelAvatar = {
    version: 1,
    id: newId('avatar'),
    name: name.slice(0, 12) || '像素行者',
    w: AVATAR_W,
    h: AVATAR_H,
    palette: runtime.palette,
    cells: runtime.cells,
    createdAt: Date.now(),
    master: {
      w: master.w,
      h: master.h,
      palette: master.palette,
      cells: master.cells,
    },
  };
  return {
    avatar,
    covered: runtime.cells.filter((cell) => cell >= 0).length,
    total: runtime.cells.length,
    paletteSize: runtime.palette.length,
    blueprint,
  };
}
