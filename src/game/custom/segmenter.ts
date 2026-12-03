import { FilesetResolver, ImageSegmenter, type MPMask } from '@mediapipe/tasks-vision';
import type { RGB } from './pixelColor';

let segmenterPromise: Promise<ImageSegmenter> | null = null;

function wasmBase(): string {
  return new URL('mediapipe/wasm', document.baseURI).href;
}

function modelPath(): string {
  return new URL('mediapipe/models/selfie_segmenter.tflite', document.baseURI).href;
}

async function getSegmenter(): Promise<ImageSegmenter> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(wasmBase());
      try {
        return await ImageSegmenter.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelPath(), delegate: 'GPU' },
          runningMode: 'IMAGE',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        });
      } catch {
        return await ImageSegmenter.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelPath(), delegate: 'CPU' },
          runningMode: 'IMAGE',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        });
      }
    })().catch((error: unknown) => {
      segmenterPromise = null;
      throw error;
    });
  }
  return segmenterPromise;
}

export function warmupSegmenter(): void {
  void getSegmenter().catch(() => undefined);
}

function maskToAlpha(mask: MPMask, width: number, height: number): Uint8Array {
  const srcW = Math.max(1, mask.width);
  const srcH = Math.max(1, mask.height);
  const source = document.createElement('canvas');
  source.width = srcW;
  source.height = srcH;
  const sourceCtx = source.getContext('2d');
  if (!sourceCtx) return new Uint8Array(width * height);
  const image = sourceCtx.createImageData(srcW, srcH);
  if (mask.hasFloat32Array()) {
    const data = mask.getAsFloat32Array();
    for (let i = 0; i < srcW * srcH; i++) {
      const value = Math.max(0, Math.min(1, data[i] ?? 0)) * 255;
      image.data[i * 4] = value;
      image.data[i * 4 + 1] = value;
      image.data[i * 4 + 2] = value;
      image.data[i * 4 + 3] = 255;
    }
  } else {
    const data = mask.getAsUint8Array();
    for (let i = 0; i < srcW * srcH; i++) {
      const value = data[i] ?? 0;
      const on = value === 1 || value === 255 ? 255 : value > 1 ? Math.min(255, value * 255) : 0;
      image.data[i * 4] = on;
      image.data[i * 4 + 1] = on;
      image.data[i * 4 + 2] = on;
      image.data[i * 4 + 3] = 255;
    }
  }
  sourceCtx.putImageData(image, 0, 0);

  const target = document.createElement('canvas');
  target.width = width;
  target.height = height;
  const targetCtx = target.getContext('2d');
  if (!targetCtx) return new Uint8Array(width * height);
  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';
  targetCtx.drawImage(source, 0, 0, width, height);
  const pixels = targetCtx.getImageData(0, 0, width, height).data;
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4];
  return alpha;
}

export type SegmentMethod = 'alpha' | 'background' | 'model';

export interface SegmentedPhoto {
  canvas: HTMLCanvasElement;
  mask: Uint8Array;
  width: number;
  height: number;
  method: SegmentMethod;
}

interface BorderStats {
  count: number;
  opaque: number;
  clear: number;
  colors: Array<[number, number, number]>;
}

function borderStats(data: Uint8ClampedArray, width: number, height: number): BorderStats {
  const band = Math.max(1, Math.min(6, Math.round(Math.min(width, height) * 0.012)));
  const stats: BorderStats = { count: 0, opaque: 0, clear: 0, colors: [] };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x >= band && x < width - band && y >= band && y < height - band) continue;
      stats.count++;
      const index = (y * width + x) * 4;
      const alpha = data[index + 3];
      if (alpha < 24) {
        stats.clear++;
      } else if (alpha >= 200) {
        stats.opaque++;
        stats.colors.push([data[index], data[index + 1], data[index + 2]]);
      }
    }
  }
  return stats;
}

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)] ?? 0;
}

function pruneMask(
  mask: Uint8Array,
  width: number,
  height: number,
  minComponentRatio: number,
): Uint8Array {
  const n = width * height;
  const labels = new Int32Array(n).fill(-1);
  const queue = new Int32Array(n);
  const sizes: number[] = [];
  for (let start = 0; start < n; start++) {
    if (mask[start] < 110 || labels[start] >= 0) continue;
    const label = sizes.length;
    let head = 0;
    let tail = 0;
    labels[start] = label;
    queue[tail++] = start;
    let size = 0;
    while (head < tail) {
      const index = queue[head++];
      size++;
      const x = index % width;
      const y = (index / width) | 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (mask[next] >= 110 && labels[next] < 0) {
            labels[next] = label;
            queue[tail++] = next;
          }
        }
      }
    }
    sizes.push(size);
  }
  if (sizes.length === 0) return mask;
  let largestLabel = 0;
  for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[largestLabel]) largestLabel = i;
  const keepArea = Math.max(8, Math.round(sizes[largestLabel] * minComponentRatio));
  const clean = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const label = labels[i];
    if (label < 0) continue;
    if (label === largestLabel || sizes[label] >= keepArea) clean[i] = mask[i];
  }
  return clean;
}

function dropFrameLines(mask: Uint8Array, width: number, height: number): Uint8Array {
  const band = Math.max(2, Math.round(Math.min(width, height) * 0.3));
  const horizontal = new Uint8Array(height);
  const vertical = new Uint8Array(width);
  for (let y = 0; y < height; y++) {
    let count = 0;
    let longest = 0;
    let run = 0;
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x] < 90) {
        run = 0;
        continue;
      }
      count++;
      run++;
      longest = Math.max(longest, run);
    }
    if ((y < band || y >= height - band) && count > width * 0.8 && longest > width * 0.85) horizontal[y] = 1;
  }
  for (let x = 0; x < width; x++) {
    let count = 0;
    let longest = 0;
    let run = 0;
    for (let y = 0; y < height; y++) {
      if (mask[y * width + x] < 90) {
        run = 0;
        continue;
      }
      count++;
      run++;
      longest = Math.max(longest, run);
    }
    if ((x < band || x >= width - band) && count > height * 0.8 && longest > height * 0.85) vertical[x] = 1;
  }
  if (!horizontal.some(Boolean) && !vertical.some(Boolean)) return mask;
  const clean = mask.slice();
  for (let y = 0; y < height; y++) {
    if (!horizontal[y]) continue;
    for (let x = 0; x < width; x++) clean[y * width + x] = 0;
  }
  for (let x = 0; x < width; x++) {
    if (!vertical[x]) continue;
    for (let y = 0; y < height; y++) clean[y * width + x] = 0;
  }
  return clean;
}

function closeMask(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  if (radius < 1) return mask;
  const horizontal = new Uint8Array(mask.length);
  const vertical = new Uint8Array(mask.length);
  const closedHorizontal = new Uint8Array(mask.length);
  const closed = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let value = 0;
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = x + dx;
        if (nx >= 0 && nx < width && mask[row + nx] > value) value = mask[row + nx];
      }
      horizontal[row + x] = value;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let value = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy;
        if (ny >= 0 && ny < height && horizontal[ny * width + x] > value) value = horizontal[ny * width + x];
      }
      vertical[y * width + x] = value;
    }
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let value = 255;
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = x + dx;
        if (nx >= 0 && nx < width && vertical[row + nx] < value) value = vertical[row + nx];
      }
      closedHorizontal[row + x] = value;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let value = 255;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy;
        if (ny >= 0 && ny < height && closedHorizontal[ny * width + x] < value) value = closedHorizontal[ny * width + x];
      }
      closed[y * width + x] = value;
    }
  }
  return closed;
}

function dropFrameComponents(mask: Uint8Array, width: number, height: number): Uint8Array {
  const visited = new Uint8Array(mask.length);
  const queue = new Int32Array(mask.length);
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] < 90 || visited[start]) continue;
    let head = 0;
    let tail = 0;
    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;
    visited[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = (index / width) | 0;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (!visited[next] && mask[next] >= 90) {
            visited[next] = 1;
            queue[tail++] = next;
          }
        }
      }
    }
    const boxWidth = maxX - minX + 1;
    const boxHeight = maxY - minY + 1;
    if (boxWidth > width * 0.82 && boxHeight > height * 0.82 && tail < boxWidth * boxHeight * 0.24) {
      for (let i = 0; i < tail; i++) mask[queue[i]] = 0;
    }
  }
  return mask;
}

function alphaForeground(
  data: Uint8ClampedArray,
  stats: BorderStats,
  width: number,
  height: number,
): Uint8Array | null {
  if (stats.clear < stats.count * 0.3) return null;
  const mask = new Uint8Array(width * height);
  let covered = 0;
  for (let i = 0; i < mask.length; i++) {
    const alpha = data[i * 4 + 3];
    mask[i] = alpha;
    if (alpha >= 110) covered++;
  }
  const ratio = covered / mask.length;
  if (ratio < 0.02 || ratio > 0.94) return null;
  return pruneMask(mask, width, height, 0.0006);
}

export function backgroundClusters(data: Uint8ClampedArray, width: number, height: number): RGB[] {
  const histogram = new Map<string, { color: RGB; weight: number }>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      if (data[index + 3] < 200) continue;
      const color: RGB = [data[index], data[index + 1], data[index + 2]];
      const key = color.map((value) => Math.round(value / 8)).join(',');
      const existing = histogram.get(key);
      if (existing) {
        existing.weight++;
        existing.color[0] += color[0];
        existing.color[1] += color[1];
        existing.color[2] += color[2];
      } else histogram.set(key, { color: [...color], weight: 1 });
    }
  }
  const total = [...histogram.values()].reduce((sum, item) => sum + item.weight, 0);
  if (total < 32) return [];
  const candidates = [...histogram.values()]
    .map((item) => ({ color: item.color.map((value) => Math.round(value / item.weight)) as RGB, weight: item.weight }))
    .sort((a, b) => b.weight - a.weight);
  const colorful = candidates.filter((candidate) => {
    const max = Math.max(...candidate.color);
    const min = Math.min(...candidate.color);
    const light = candidate.color[0] * 0.2126 + candidate.color[1] * 0.7152 + candidate.color[2] * 0.0722;
    return max - min > 28 && light > 24 && light < 232;
  });
  const source = colorful.length > 0 ? colorful : candidates;
  const clusters: Array<{ color: RGB; weight: number }> = [];
  for (const candidate of source) {
    const cluster = clusters.find((item) => Math.hypot(
      candidate.color[0] - item.color[0],
      candidate.color[1] - item.color[1],
      candidate.color[2] - item.color[2],
    ) <= 62);
    if (cluster) {
      cluster.weight += candidate.weight;
      cluster.color = cluster.color.map((value, index) => (
        value * (cluster.weight - candidate.weight) + candidate.color[index] * candidate.weight
      ) / cluster.weight) as RGB;
    } else if (clusters.length < 3) clusters.push({ color: [...candidate.color], weight: candidate.weight });
  }
  clusters.sort((a, b) => b.weight - a.weight);
  const selected = clusters.slice(0, 2);
  const coverage = selected.reduce((sum, cluster) => sum + cluster.weight, 0) / total;
  return coverage >= 0.08 ? selected.map((cluster) => cluster.color) : [];
}

export function patternedBackgroundForeground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8Array | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let clear = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha < 24) clear++;
      else {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (clear < width * height * 0.06 || maxX < minX || maxY < minY) return null;
  const ring = document.createElement('canvas');
  ring.width = width;
  ring.height = height;
  const context = ring.getContext('2d');
  if (!context) return null;
  const image = context.createImageData(width, height);
  const band = Math.max(5, Math.round(Math.min(maxX - minX + 1, maxY - minY + 1) * 0.18));
  for (let y = Math.max(0, minY); y <= Math.min(height - 1, maxY); y++) {
    for (let x = Math.max(0, minX); x <= Math.min(width - 1, maxX); x++) {
      if (x >= minX + band && x <= maxX - band && y >= minY + band && y <= maxY - band) continue;
      const source = (y * width + x) * 4;
      const target = (y * width + x) * 4;
      image.data[target] = data[source];
      image.data[target + 1] = data[source + 1];
      image.data[target + 2] = data[source + 2];
      image.data[target + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const backgrounds = backgroundClusters(image.data, width, height);
  if (backgrounds.length === 0) return null;
  const mask = new Uint8Array(width * height);
  const backgroundLike = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) {
    const index = i * 4;
    if (data[index + 3] < 24) {
      backgroundLike[i] = 1;
      continue;
    }
    const color: RGB = [data[index], data[index + 1], data[index + 2]];
    const max = Math.max(...color);
    const min = Math.min(...color);
    const light = color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;
    const colorfulBackground = backgrounds.some((bg) => {
      if (Math.max(...bg) - Math.min(...bg) < 28) return false;
      const dr = color[0] - bg[0];
      const dg = color[1] - bg[1];
      const db = color[2] - bg[2];
      return dr * dr + dg * dg + db * db <= 48 * 48;
    });
    const paleExterior = max - min < 30 && light > 132;
    backgroundLike[i] = colorfulBackground || paleExterior ? 1 : 0;
    if (!colorfulBackground) mask[i] = data[index + 3];
  }
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  const seed = (index: number): void => {
    if (visited[index] || !backgroundLike[index]) return;
    visited[index] = 1;
    queue[tail++] = index;
  };
  for (let x = 0; x < width; x++) {
    seed(x);
    seed((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    seed(y * width);
    seed(y * width + width - 1);
  }
  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = (index / width) | 0;
    if (x > 0) seed(index - 1);
    if (x + 1 < width) seed(index + 1);
    if (y > 0) seed(index - width);
    if (y + 1 < height) seed(index + width);
  }
  let covered = 0;
  for (let i = 0; i < mask.length; i++) {
    if (visited[i]) mask[i] = 0;
    if (mask[i] >= 110) covered++;
  }
  const ratio = covered / mask.length;
  if (ratio < 0.08 || ratio > 0.92) return null;
  return dropFrameComponents(pruneMask(dropFrameLines(mask, width, height), width, height, 0.0005), width, height);
}

function flatBackgroundForeground(
  data: Uint8ClampedArray,
  stats: BorderStats,
  width: number,
  height: number,
): Uint8Array | null {
  if (stats.opaque < stats.count * 0.35) return null;
  const reds = stats.colors.map((color) => color[0]);
  const greens = stats.colors.map((color) => color[1]);
  const blues = stats.colors.map((color) => color[2]);
  const bg: [number, number, number] = [median(reds), median(greens), median(blues)];
  let spread = 0;
  for (const color of stats.colors) {
    spread += Math.abs(color[0] - bg[0]) + Math.abs(color[1] - bg[1]) + Math.abs(color[2] - bg[2]);
  }
  spread /= stats.colors.length * 3;
  const tolerance = Math.max(14, Math.min(42, 12 + spread * 2.4));
  const toleranceSq = tolerance * tolerance;
  let inliers = 0;
  for (const color of stats.colors) {
    const dr = color[0] - bg[0];
    const dg = color[1] - bg[1];
    const db = color[2] - bg[2];
    if (dr * dr + dg * dg + db * db <= toleranceSq) inliers++;
  }
  if (inliers < stats.colors.length * 0.68) return null;

  const n = width * height;
  const backgroundLike = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const index = i * 4;
    if (data[index + 3] < 24) {
      backgroundLike[i] = 1;
      continue;
    }
    const dr = data[index] - bg[0];
    const dg = data[index + 1] - bg[1];
    const db = data[index + 2] - bg[2];
    if (dr * dr + dg * dg + db * db <= toleranceSq) backgroundLike[i] = 1;
  }

  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const seed = (x: number, y: number): void => {
    const index = y * width + x;
    if (visited[index] || !backgroundLike[index]) return;
    visited[index] = 1;
    queue[tail++] = index;
  };
  for (let x = 0; x < width; x++) {
    seed(x, 0);
    seed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    seed(0, y);
    seed(width - 1, y);
  }
  if (tail === 0) return null;
  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = (index / width) | 0;
    if (x > 0) seed(x - 1, y);
    if (x < width - 1) seed(x + 1, y);
    if (y > 0) seed(x, y - 1);
    if (y < height - 1) seed(x, y + 1);
  }

  const mask = new Uint8Array(n);
  let covered = 0;
  for (let i = 0; i < n; i++) {
    if (!visited[i]) {
      mask[i] = 255;
      covered++;
    }
  }
  const ratio = covered / n;
  if (ratio < 0.02 || ratio > 0.88) return null;
  const clean = dropFrameLines(pruneMask(mask, width, height, 0.0004), width, height);
  let kept = 0;
  for (const value of clean) if (value >= 110) kept++;
  if (kept < n * 0.02) return null;
  return dropFrameComponents(pruneMask(clean, width, height, 0.0004), width, height);
}

function darkIllustrationForeground(data: Uint8ClampedArray, width: number, height: number): Uint8Array | null {
  const histogram = new Map<string, { color: RGB; weight: number }>();
  let opaque = 0;
  for (let i = 0; i < width * height; i++) {
    const pixel = i * 4;
    if (data[pixel + 3] < 200) continue;
    opaque++;
    const color: RGB = [data[pixel], data[pixel + 1], data[pixel + 2]];
    const light = color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;
    const max = Math.max(...color);
    const min = Math.min(...color);
    if (light > 90 || (max - min) / Math.max(1, max) > 0.55) continue;
    const key = color.map((value) => Math.round(value / 8)).join(',');
    const existing = histogram.get(key);
    if (existing) {
      existing.weight++;
      existing.color[0] += color[0];
      existing.color[1] += color[1];
      existing.color[2] += color[2];
    } else histogram.set(key, { color: [...color], weight: 1 });
  }
  const backgrounds: RGB[] = [];
  for (const candidate of [...histogram.values()].sort((a, b) => b.weight - a.weight)) {
    if (candidate.weight < opaque * 0.08) break;
    const color = candidate.color.map((value) => value / candidate.weight) as RGB;
    if (backgrounds.some((background) => Math.hypot(color[0] - background[0], color[1] - background[1], color[2] - background[2]) < 28)) continue;
    backgrounds.push(color);
    if (backgrounds.length === 3) break;
  }
  if (backgrounds.length === 0) return null;
  const toleranceSq = 38 * 38;
  const n = width * height;
  const backgroundLike = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const pixel = i * 4;
    if (data[pixel + 3] < 24) {
      backgroundLike[i] = 1;
      continue;
    }
    const color: RGB = [data[pixel], data[pixel + 1], data[pixel + 2]];
    if (backgrounds.some((background) => {
      const dr = color[0] - background[0];
      const dg = color[1] - background[1];
      const db = color[2] - background[2];
      return dr * dr + dg * dg + db * db <= toleranceSq;
    })) backgroundLike[i] = 1;
  }
  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const seed = (index: number): void => {
    if (visited[index] || !backgroundLike[index]) return;
    visited[index] = 1;
    queue[tail++] = index;
  };
  for (let x = 0; x < width; x++) {
    seed(x);
    seed((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    seed(y * width);
    seed(y * width + width - 1);
  }
  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = (index / width) | 0;
    if (x > 0) seed(index - 1);
    if (x + 1 < width) seed(index + 1);
    if (y > 0) seed(index - width);
    if (y + 1 < height) seed(index + width);
  }
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (!visited[i]) mask[i] = 255;
  const radius = Math.max(2, Math.round(Math.min(width, height) * 0.012));
  const closed = dropFrameLines(closeMask(mask, width, height, radius), width, height);
  const labels = new Int32Array(n).fill(-1);
  const components: Array<{ area: number; minX: number; minY: number; maxX: number; maxY: number }> = [];
  head = 0;
  tail = 0;
  for (let start = 0; start < n; start++) {
    if (closed[start] < 90 || labels[start] >= 0) continue;
    const label = components.length;
    labels[start] = label;
    queue[tail++] = start;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    let area = 0;
    while (head < tail) {
      const index = queue[head++];
      area++;
      const x = index % width;
      const y = (index / width) | 0;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (closed[next] >= 90 && labels[next] < 0) {
            labels[next] = label;
            queue[tail++] = next;
          }
        }
      }
    }
    components.push({ area, minX, minY, maxX, maxY });
  }
  if (components.length === 0) return null;
  const main = components.slice().sort((a, b) => b.area - a.area)[0];
  const clean = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const label = labels[i];
    if (label < 0) continue;
    const component = components[label];
    if (component === main) {
      clean[i] = 255;
      continue;
    }
    if (component.area < main.area * 0.015 || component.maxY < main.minY + (main.maxY - main.minY) * 0.06) continue;
    const dx = Math.max(0, component.minX - main.maxX, main.minX - component.maxX);
    const dy = Math.max(0, component.minY - main.maxY, main.minY - component.maxY);
    if (Math.hypot(dx, dy) < Math.min(width, height) * 0.08) clean[i] = 255;
  }
  const covered = clean.reduce((sum, value) => sum + (value >= 110 ? 1 : 0), 0);
  const ratio = covered / n;
  if (ratio < 0.04 || ratio > 0.85) return null;
  return dropFrameComponents(pruneMask(dropFrameLines(clean, width, height), width, height, 0.0004), width, height);
}

export async function loadPhoto(file: File): Promise<HTMLImageElement> {
  if (!/^image\//.test(file.type)) throw new Error('请选择图片文件');
  if (file.size > 14 * 1024 * 1024) throw new Error('图片不能超过 14MB');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    if (!image.complete || image.naturalWidth === 0) {
      await new Promise<void>((resolve, reject) => {
        image.addEventListener('load', () => resolve(), { once: true });
        image.addEventListener('error', () => reject(new Error('图片解码失败')), { once: true });
      });
    }
    return image;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

export async function segmentPhoto(image: HTMLImageElement): Promise<SegmentedPhoto> {
  const maxSide = 640;
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(32, Math.round(image.naturalWidth * scale));
  const height = Math.max(32, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器无法创建画布');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);

  const pixels = ctx.getImageData(0, 0, width, height).data;
  const stats = borderStats(pixels, width, height);
  const patternedMask = patternedBackgroundForeground(pixels, width, height);
  if (patternedMask) return { canvas, mask: patternedMask, width, height, method: 'background' };
  const flatMask = flatBackgroundForeground(pixels, stats, width, height);
  if (flatMask) return { canvas, mask: flatMask, width, height, method: 'background' };
  const alphaMask = alphaForeground(pixels, stats, width, height);
  if (alphaMask) return { canvas, mask: alphaMask, width, height, method: 'alpha' };
  const illustrationMask = darkIllustrationForeground(pixels, width, height);
  if (illustrationMask) return { canvas, mask: illustrationMask, width, height, method: 'background' };

  const segmenter = await getSegmenter();
  let mask: Uint8Array | null = null;
  segmenter.segment(canvas, (result) => {
    const confidence = result.confidenceMasks?.[0];
    if (confidence) {
      mask = maskToAlpha(confidence, width, height);
      return;
    }
    const category = result.categoryMask;
    if (category) mask = maskToAlpha(category, width, height);
  });
  const resultMask = mask as Uint8Array | null;
  if (!resultMask) throw new Error('人物识别失败，可以改用手动抠图');
  const pruned = pruneMask(resultMask, width, height, 0.0002);
  const covered = pruned.reduce((sum, v) => sum + (v > 110 ? 1 : 0), 0);
  if (covered < width * height * 0.012) {
    throw new Error('没有识别到完整人物，请换一张背景更干净、人物更完整的照片');
  }
  const radius = Math.max(2, Math.round(Math.min(width, height) * 0.032));
  const cleaned = pruneMask(dropFrameLines(closeMask(pruned, width, height, radius), width, height), width, height, 0.0002);
  return { canvas, mask: dropFrameComponents(cleaned, width, height), width, height, method: 'model' };
}

export function manualMask(width: number, height: number): Uint8Array {
  const mask = new Uint8Array(width * height);
  const cx = width / 2;
  const cy = height * 0.52;
  const rx = width * 0.34;
  const ry = height * 0.44;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) mask[y * width + x] = 255;
    }
  }
  return mask;
}

export function maskBounds(mask: Uint8Array, width: number, height: number): { x: number; y: number; w: number; h: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x] < 110) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}