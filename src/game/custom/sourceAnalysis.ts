import type { BoxN, CharacterBlueprint, ClothingBlueprint, FaceBlueprint, HairBlueprint, MaterialRamp, PointN, SemanticRegion } from './characterBlueprint';
import type { CharacterRecognition, PoseRecognition, RecognizedPoint } from './landmarks';
import type { CropRect } from './avatarForge';
import { colorRamp, deltaEOklab, luminance, medianColor, mixRgb, perceptualPalette, saturation, type RGB } from './pixelColor';

interface PixelBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

type CropBounds = PixelBox & { w: number; h: number };

interface Component {
  area: number;
  bounds: PixelBox;
  color: RGB;
  start: number;
}

const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));
const mixPoint = (a: PointN, b: PointN): PointN => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function isSkinColor(color: RGB): boolean {
  const light = luminance(color);
  return light > 145 && color[0] > color[1] * 1.1 && color[1] > color[2] * 0.94 && color[0] - color[2] > 25 && saturation(color) > 0.1 && saturation(color) < 0.64;
}

function absoluteBox(box: { x: number; y: number; w: number; h: number }, width: number, height: number): PixelBox {
  return {
    x0: Math.round(box.x * width),
    y0: Math.round(box.y * height),
    x1: Math.round((box.x + box.w) * width),
    y1: Math.round((box.y + box.h) * height),
  };
}

function cropBox(box: PixelBox, crop: CropBounds): BoxN {
  const width = box.x1 - box.x0;
  const height = box.y1 - box.y0;
  return {
    x: clamp((box.x0 - crop.x0) / crop.w),
    y: clamp((box.y0 - crop.y0) / crop.h),
    w: clamp(width / crop.w),
    h: clamp(height / crop.h),
  };
}

function cropPoint(point: PointN, crop: CropBounds): PointN {
  return {
    x: clamp((point.x - crop.x0) / crop.w),
    y: clamp((point.y - crop.y0) / crop.h),
  };
}

function normalizedPoint(point: RecognizedPoint, width: number, height: number): PointN {
  return { x: point.x * width, y: point.y * height };
}

class SourceSampler {
  readonly data: Uint8ClampedArray;
  readonly crop: CropBounds;
  readonly mainMask: Uint8Array;
  readonly components: Component[];
  readonly maskCoverage: number;

  constructor(
    readonly source: HTMLCanvasElement,
    private readonly mask: Uint8Array,
    cropRect: CropRect,
  ) {
    const context = source.getContext('2d', { willReadFrequently: true });
    this.data = context?.getImageData(0, 0, source.width, source.height).data ?? new Uint8ClampedArray();
    this.crop = {
      x0: Math.max(0, Math.min(source.width - 1, Math.round(cropRect.x))),
      y0: Math.max(0, Math.min(source.height - 1, Math.round(cropRect.y))),
      x1: Math.max(1, Math.min(source.width, Math.round(cropRect.x + cropRect.w))),
      y1: Math.max(1, Math.min(source.height, Math.round(cropRect.y + cropRect.h))),
      w: Math.max(1, Math.round(cropRect.w)),
      h: Math.max(1, Math.round(cropRect.h)),
    };
    this.crop.w = this.crop.x1 - this.crop.x0;
    this.crop.h = this.crop.y1 - this.crop.y0;
    let covered = 0;
    for (const value of mask) if (value >= 100) covered++;
    this.maskCoverage = covered / Math.max(1, mask.length);
    const found = this.findComponents();
    this.components = found.components;
    this.mainMask = found.mainMask;
  }

  private findComponents(): { components: Component[]; mainMask: Uint8Array } {
    const { source } = this;
    const width = source.width;
    const height = source.height;
    const visited = new Uint8Array(width * height);
    const queue = new Int32Array(width * height);
    const components: Component[] = [];
    let mainIndex = -1;
    let mainArea = -1;
    for (let start = 0; start < this.mask.length; start++) {
      if (this.mask[start] < 100 || visited[start]) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      let minX = width;
      let minY = height;
      let maxX = -1;
      let maxY = -1;
      let red = 0;
      let green = 0;
      let blue = 0;
      while (head < tail) {
        const index = queue[head++];
        const x = index % width;
        const y = (index / width) | 0;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
        const pixel = index * 4;
        red += this.data[pixel];
        green += this.data[pixel + 1];
        blue += this.data[pixel + 2];
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const next = ny * width + nx;
            if (!visited[next] && this.mask[next] >= 100) {
              visited[next] = 1;
              queue[tail++] = next;
            }
          }
        }
      }
      const area = tail;
      const index = components.length;
      components.push({
        area,
        start,
        bounds: { x0: minX, y0: minY, x1: maxX + 1, y1: maxY + 1 },
        color: [Math.round(red / area), Math.round(green / area), Math.round(blue / area)],
      });
      if (area > mainArea) {
        mainArea = area;
        mainIndex = index;
      }
    }
    const mainMask = new Uint8Array(width * height);
    if (mainIndex < 0) return { components, mainMask };
    const main = components[mainIndex];
    const scale = Math.max(width, height);
    const fill = (component: Component): void => {
      let head = 0;
      let tail = 0;
      queue[tail++] = component.start;
      visited[component.start] = 1;
      mainMask[component.start] = this.mask[component.start];
      while (head < tail) {
        const index = queue[head++];
        const x = index % width;
        const y = (index / width) | 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const next = ny * width + nx;
            if (!visited[next] && this.mask[next] >= 100) {
              visited[next] = 1;
              mainMask[next] = this.mask[next];
              queue[tail++] = next;
            }
          }
        }
      }
    };
    visited.fill(0);
    for (const component of components) {
      if (component.area < Math.max(12, main.area * 0.012)) continue;
      const dx = Math.max(0, component.bounds.x0 - main.bounds.x1, main.bounds.x0 - component.bounds.x1);
      const dy = Math.max(0, component.bounds.y0 - main.bounds.y1, main.bounds.y0 - component.bounds.y1);
      if (component === main || component.area >= main.area * 0.07 || Math.hypot(dx, dy) < scale * 0.2) fill(component);
    }
    const threshold = Math.max(12, main.area * 0.0008);
    return { components: components.filter((component) => component.area >= threshold), mainMask };
  }

  sample(box: PixelBox, options: { mainOnly?: boolean; maxSamples?: number; ignoreMask?: boolean; exclude?: (color: RGB) => boolean } = {}): RGB[] {
    const mask = options.mainOnly ? this.mainMask : this.mask;
    const x0 = Math.max(this.crop.x0, box.x0);
    const y0 = Math.max(this.crop.y0, box.y0);
    const x1 = Math.min(this.crop.x1, box.x1);
    const y1 = Math.min(this.crop.y1, box.y1);
    const area = Math.max(1, (x1 - x0) * (y1 - y0));
    const step = Math.max(1, Math.round(Math.sqrt(area / (options.maxSamples ?? 5000))));
    const colors: RGB[] = [];
    for (let y = y0; y < y1; y += step) {
      for (let x = x0; x < x1; x += step) {
        if (!options.ignoreMask && mask[y * this.source.width + x] < 90) continue;
        const p = (y * this.source.width + x) * 4;
        const color: RGB = [this.data[p], this.data[p + 1], this.data[p + 2]];
        if (this.data[p + 3] < 40 || options.exclude?.(color)) continue;
        colors.push(color);
      }
    }
    return colors;
  }

  sampleCropBox(box: BoxN, options: { mainOnly?: boolean; maxSamples?: number; ignoreMask?: boolean } = {}): RGB[] {
    const local = absoluteBox(box, this.crop.w, this.crop.h);
    return this.sample({ x0: local.x0 + this.crop.x0, y0: local.y0 + this.crop.y0, x1: local.x1 + this.crop.x0, y1: local.y1 + this.crop.y0 }, options);
  }

  sampleSkin(box: BoxN): RGB[] {
    const absolute = absoluteBox(box, this.crop.w, this.crop.h);
    const colors: RGB[] = [];
    const width = absolute.x1 - absolute.x0;
    const height = absolute.y1 - absolute.y0;
    const cx = absolute.x0 + width / 2;
    const cy = absolute.y0 + height * 0.52;
    for (let y = absolute.y0 + height * 0.28; y < absolute.y1 - height * 0.12; y += 2) {
      for (let x = absolute.x0 + width * 0.15; x < absolute.x1 - width * 0.15; x += 2) {
        const dx = (x - cx) / (width * 0.37);
        const dy = (y - cy) / (height * 0.4);
        if (dx * dx + dy * dy > 1) continue;
        const sourceX = x + this.crop.x0;
        const sourceY = y + this.crop.y0;
        const index = sourceY * this.source.width + sourceX;
        if (this.mask[index] < 90) continue;
        const p = index * 4;
        const color: RGB = [this.data[p], this.data[p + 1], this.data[p + 2]];
        if (this.data[p + 3] < 40 || !isSkinColor(color)) continue;
        if (y > absolute.y0 + height * 0.58 && y < absolute.y0 + height * 0.82 && Math.abs(x - cx) < width * 0.18) continue;
        colors.push(color);
      }
    }
    return colors;
  }

  maskComponent(component: Component): { mask: Uint8Array; width: number; height: number } {
    const width = component.bounds.x1 - component.bounds.x0;
    const height = component.bounds.y1 - component.bounds.y0;
    const mask = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        mask[y * width + x] = this.mask[(component.bounds.y0 + y) * this.source.width + component.bounds.x0 + x];
      }
    }
    return { mask, width, height };
  }

  regionMask(box: BoxN): { mask: Uint8Array; width: number; height: number } {
    const local = absoluteBox(box, this.crop.w, this.crop.h);
    const bounds = { x0: local.x0 + this.crop.x0, y0: local.y0 + this.crop.y0, x1: local.x1 + this.crop.x0, y1: local.y1 + this.crop.y0 };
    const width = Math.max(1, bounds.x1 - bounds.x0);
    const height = Math.max(1, bounds.y1 - bounds.y0);
    const mask = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        mask[y * width + x] = this.mask[(bounds.y0 + y) * this.source.width + bounds.x0 + x];
      }
    }
    return { mask, width, height };
  }

  widthAt(y: number): number {
    const py = Math.round(this.crop.y0 + y * this.crop.h);
    let widest = 0;
    for (let x = this.crop.x0; x < this.crop.x1; x++) {
      if (this.mainMask[py * this.source.width + x] < 90) continue;
      let end = x;
      while (end + 1 < this.crop.x1 && this.mainMask[py * this.source.width + end + 1] >= 90) end++;
      widest = Math.max(widest, end - x + 1);
      x = end;
    }
    return widest / this.crop.w;
  }
}

function rampFrom(colors: RGB[], fallback: RGB): MaterialRamp {
  const base = colors.length > 0 ? medianColor(colors, fallback) : fallback;
  return { base, colors: colorRamp(base, 4) };
}

function semanticRegion(bounds: BoxN, colors: RGB[], fallback: RGB): SemanticRegion {
  const safe: BoxN = {
    x: clamp(bounds.x),
    y: clamp(bounds.y),
    w: clamp(bounds.w, 0.01, 1 - clamp(bounds.x)),
    h: clamp(bounds.h, 0.01, 1 - clamp(bounds.y)),
  };
  return {
    bounds: safe,
    ramp: rampFrom(colors, fallback),
    confidence: clamp(0.22 + colors.length / 180, 0.22, 0.96),
  };
}

function posePoint(recognition: CharacterRecognition, index: number, sampler: SourceSampler): PointN | null {
  const point = recognition.pose?.landmarks[index];
  if (!point || point.visibility < 0.25 || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  return cropPoint(normalizedPoint(point, sampler.source.width, sampler.source.height), sampler.crop);
}

function validPosePoint(
  recognition: CharacterRecognition,
  index: number,
  sampler: SourceSampler,
): { absolute: PointN; crop: PointN } | null {
  const point = recognition.pose?.landmarks[index];
  if (!point || point.visibility < 0.35 || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  const absolute = normalizedPoint(point, sampler.source.width, sampler.source.height);
  if (absolute.x < 0 || absolute.y < 0 || absolute.x >= sampler.source.width || absolute.y >= sampler.source.height) return null;
  const local = cropPoint(absolute, sampler.crop);
  if (local.x < 0.015 || local.x > 0.985 || local.y < 0.015 || local.y > 0.985) return null;
  const radius = Math.max(2, Math.round(Math.min(sampler.source.width, sampler.source.height) * 0.012));
  for (let dy = -radius; dy <= radius; dy += radius) {
    for (let dx = -radius; dx <= radius; dx += radius) {
      const x = Math.round(absolute.x + dx);
      const y = Math.round(absolute.y + dy);
      if (x < 0 || y < 0 || x >= sampler.source.width || y >= sampler.source.height) continue;
      if (sampler.mainMask[y * sampler.source.width + x] >= 90) return { absolute, crop: local };
    }
  }
  return null;
}

function validatePose(recognition: CharacterRecognition, sampler: SourceSampler): PoseRecognition | null {
  if (!recognition.pose) return null;
  const indices = [0, 2, 5, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  const points = indices.map((index) => validPosePoint(recognition, index, sampler));
  const validCount = points.filter((point) => point !== null).length;
  if (validCount < 4) return null;
  const at = (index: number): PointN | null => {
    const position = indices.indexOf(index);
    return position >= 0 ? points[position]?.crop ?? null : null;
  };
  const distance = (a: PointN | null, b: PointN | null): number => a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  const leftShoulder = at(11);
  const rightShoulder = at(12);
  const leftHip = at(23);
  const rightHip = at(24);
  const leftEye = at(2);
  const rightEye = at(5);
  const nose = at(0);
  const shoulderY = leftShoulder && rightShoulder ? (leftShoulder.y + rightShoulder.y) / 2 : null;
  const hipY = leftHip && rightHip ? (leftHip.y + rightHip.y) / 2 : null;
  const eyeDistance = distance(leftEye, rightEye);
  const shoulderDistance = distance(leftShoulder, rightShoulder);
  const hipDistance = distance(leftHip, rightHip);
  if (leftEye && rightEye && (eyeDistance < 0.025 || eyeDistance > 0.48)) return null;
  if (leftShoulder && rightShoulder && (shoulderDistance < 0.06 || shoulderDistance > 0.7)) return null;
  if (leftHip && rightHip && (hipDistance < 0.04 || hipDistance > 0.7)) return null;
  if (nose && shoulderY !== null && !(nose.y + 0.012 < shoulderY)) return null;
  if (shoulderY !== null && hipY !== null && !(shoulderY + 0.045 < hipY)) return null;
  const leftKnee = at(25);
  const rightKnee = at(26);
  const leftAnkle = at(27);
  const rightAnkle = at(28);
  if (hipY !== null && leftKnee && rightKnee && !(hipY + 0.018 < (leftKnee.y + rightKnee.y) / 2)) return null;
  if (leftKnee && rightKnee && leftAnkle && rightAnkle && !((leftKnee.y + rightKnee.y) / 2 + 0.012 < (leftAnkle.y + rightAnkle.y) / 2)) return null;
  return recognition.pose;
}

function facePoint(recognition: CharacterRecognition, index: number, sampler: SourceSampler): PointN | null {
  const point = recognition.face?.landmarks[index];
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  return cropPoint(normalizedPoint(point, sampler.source.width, sampler.source.height), sampler.crop);
}

function averagePoints(points: Array<PointN | null>, fallback: PointN): PointN {
  const valid = points.filter((point): point is PointN => point !== null);
  if (valid.length === 0) return fallback;
  return {
    x: valid.reduce((sum, point) => sum + point.x, 0) / valid.length,
    y: valid.reduce((sum, point) => sum + point.y, 0) / valid.length,
  };
}

function skinFaceBounds(sampler: SourceSampler): BoxN | null {
  const width = sampler.crop.w;
  const height = sampler.crop.h;
  const skin = new Uint8Array(width * height);
  const step = Math.max(1, Math.round(Math.max(width, height) / 240));
  for (let y = sampler.crop.y0; y < sampler.crop.y0 + height * 0.82; y += step) {
    for (let x = sampler.crop.x0; x < sampler.crop.x1; x += step) {
      const index = y * sampler.source.width + x;
      if (sampler.mainMask[index] < 90) continue;
      const p = index * 4;
      const color: RGB = [sampler.data[p], sampler.data[p + 1], sampler.data[p + 2]];
      if (isSkinColor(color)) skin[(y - sampler.crop.y0) * width + x - sampler.crop.x0] = 1;
    }
  }
  const radius = Math.max(1, Math.round(width * 0.028));
  const closed = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!skin[y * width + x]) continue;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < width && ny < height) closed[ny * width + nx] = 1;
        }
      }
    }
  }
  const labels = new Int32Array(width * height).fill(-1);
  const queue = new Int32Array(width * height);
  const components: Array<{ xs: number[]; ys: number[]; cx: number; cy: number; score: number }> = [];
  for (let start = 0; start < skin.length; start++) {
    if (!closed[start] || labels[start] >= 0) continue;
    const label = components.length;
    let head = 0;
    let tail = 0;
    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;
    const xs: number[] = [];
    const ys: number[] = [];
    labels[start] = label;
    queue[tail++] = start;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = (index / width) | 0;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      xs.push(x / width); ys.push(y / height);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (closed[next] && labels[next] < 0) {
            labels[next] = label;
            queue[tail++] = next;
          }
        }
      }
    }
    if (tail < 10) continue;
    const cx = (minX + maxX) / (2 * width);
    const cy = (minY + maxY) / (2 * height);
    const componentHeight = (maxY - minY + 1) / height;
    const aspect = (maxX - minX + 1) / Math.max(1, maxY - minY + 1);
    const score = tail * (1 - Math.abs(cx - 0.5) * 0.8) * (cy > 0.68 ? 0.35 : 1) * (componentHeight > 0.78 ? 0.5 : 1) * clamp(aspect / 0.72, 0.2, 1);
    components.push({ xs, ys, cx, cy, score });
  }
  if (components.length === 0) return null;
  components.sort((a, b) => b.score - a.score);
  const seed = components[0];
  if (seed.xs.length < 120) return null;
  const nearby = components.filter((component) => Math.hypot(component.cx - seed.cx, (component.cy - seed.cy) * 1.35) < 0.065);
  const xs = nearby.flatMap((component) => component.xs).sort((a, b) => a - b);
  const ys = nearby.flatMap((component) => component.ys).sort((a, b) => a - b);
  const quantile = (values: number[], ratio: number): number => values[Math.min(values.length - 1, Math.floor(values.length * ratio))];
  const x0 = clamp(quantile(xs, 0.05) - 0.045, 0.04, 0.5);
  const x1 = clamp(quantile(xs, 0.95) + 0.045, Math.max(x0 + 0.44, 0.48), 0.96);
  const y0 = clamp(quantile(ys, 0.04) - 0.025, 0.015, 0.45);
  const y1 = clamp(Math.max(quantile(ys, 0.96) + 0.035, y0 + 0.25), y0 + 0.22, 0.82);
  return { x: x0, y: y0, w: x1 - x0, h: Math.min(0.45, y1 - y0) };
}

function illustratedFaceBounds(sampler: SourceSampler): BoxN | null {
  const { crop, source } = sampler;
  if (source.height < source.width * 1.08) return null;
  const dark = new Uint8Array(crop.w * crop.h);
  for (let y = crop.y0; y < crop.y0 + crop.h * 0.68; y++) {
    for (let x = crop.x0; x < crop.x1; x++) {
      const sourceIndex = y * source.width + x;
      if (sampler.mainMask[sourceIndex] < 90) continue;
      const pixel = sourceIndex * 4;
      const color: RGB = [sampler.data[pixel], sampler.data[pixel + 1], sampler.data[pixel + 2]];
      if (luminance(color) < 125 && saturation(color) < 0.5) dark[(y - crop.y0) * crop.w + x - crop.x0] = 1;
    }
  }
  const visited = new Uint8Array(dark.length);
  const queue = new Int32Array(dark.length);
  const features: Array<{ x: number; y: number; w: number; h: number; area: number }> = [];
  for (let start = 0; start < dark.length; start++) {
    if (!dark[start] || visited[start]) continue;
    let head = 0;
    let tail = 0;
    let minX = crop.w;
    let minY = crop.h;
    let maxX = -1;
    let maxY = -1;
    visited[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const index = queue[head++];
      const x = index % crop.w;
      const y = (index / crop.w) | 0;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= crop.w || ny >= crop.h) continue;
          const next = ny * crop.w + nx;
          if (!visited[next] && dark[next]) {
            visited[next] = 1;
            queue[tail++] = next;
          }
        }
      }
    }
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    const cy = (minY + maxY + 1) / 2;
    if (tail >= 8 && tail <= 320 && w >= 2 && w <= crop.w * 0.12 && h >= 3 && h <= crop.h * 0.16 && cy > crop.h * 0.16 && cy < crop.h * 0.62) {
      features.push({ x: (minX + maxX + 1) / 2, y: cy, w, h, area: tail });
    }
  }
  let best: { score: number; left: typeof features[number]; right: typeof features[number] } | null = null;
  for (let leftIndex = 0; leftIndex < features.length; leftIndex++) {
    for (let rightIndex = leftIndex + 1; rightIndex < features.length; rightIndex++) {
      const a = features[leftIndex];
      const b = features[rightIndex];
      if (a.x > b.x) continue;
      const distance = b.x - a.x;
      const dy = Math.abs(a.y - b.y);
      if (distance < Math.max(5, crop.w * 0.015) || distance > crop.w * 0.2 || dy > Math.max(a.h, b.h) * 0.75) continue;
      const sizeRatio = Math.min(a.area, b.area) / Math.max(a.area, b.area);
      if (sizeRatio < 0.3) continue;
      const centerX = (a.x + b.x) / 2 / crop.w;
      const centerY = (a.y + b.y) / 2 / crop.h;
      if (centerX < 0.3 || centerX > 0.7 || centerY < 0.26 || centerY > 0.48) continue;
      const surroundX = Math.round(centerX * crop.w);
      const surroundY = Math.round(centerY * crop.h);
      const radiusX = Math.max(5, Math.round(distance * 0.85));
      const radiusY = Math.max(8, Math.round(distance * 1.15));
      let skinSamples = 0;
      let validSamples = 0;
      for (let y = Math.max(0, surroundY - radiusY); y < Math.min(crop.h, surroundY + radiusY); y += 2) {
        for (let x = Math.max(0, surroundX - radiusX); x < Math.min(crop.w, surroundX + radiusX); x += 2) {
          const sourceIndex = (crop.y0 + y) * source.width + crop.x0 + x;
          if (sampler.mainMask[sourceIndex] < 90) continue;
          const pixel = sourceIndex * 4;
          validSamples++;
          if (isSkinColor([sampler.data[pixel], sampler.data[pixel + 1], sampler.data[pixel + 2]])) skinSamples++;
        }
      }
      const skinRatio = skinSamples / Math.max(1, validSamples);
      if (skinRatio < 0.08) continue;
      const score = sizeRatio * 2 + skinRatio * 1.8 - Math.abs(centerX - 0.5) * 1.4 - Math.abs(centerY - 0.37) * 1.2 - dy / Math.max(1, distance) * 2;
      if (!best || score > best.score) best = { score, left: a, right: b };
    }
  }
  if (!best || best.score < 0.45) return null;
  const eyeY = (best.left.y + best.right.y) / 2;
  const eyeDistance = best.right.x - best.left.x;
  const width = Math.max(crop.w * 0.11, eyeDistance * 3.6);
  const height = Math.max(crop.h * 0.2, width * 1.72);
  const centerX = (best.left.x + best.right.x) / 2;
  return {
    x: clamp((centerX - width / 2) / crop.w, 0.04, 0.82),
    y: clamp((eyeY - height * 0.32) / crop.h, 0.06, 0.5),
    w: Math.min(width / crop.w, 0.4),
    h: Math.min(height / crop.h, 0.52),
  };
}

function faceFromRecognition(recognition: CharacterRecognition, sampler: SourceSampler): { bounds: BoxN; confidence: number } {
  if (recognition.face) {
    const absolute = absoluteBox(recognition.face.bounds, sampler.source.width, sampler.source.height);
    const bounds = cropBox(absolute, sampler.crop);
    return { bounds, confidence: recognition.face.confidence };
  }
  const nose = posePoint(recognition, 0, sampler);
  const leftEye = posePoint(recognition, 2, sampler);
  const rightEye = posePoint(recognition, 5, sampler);
  if (nose && (leftEye || rightEye)) {
    const eye = averagePoints([leftEye, rightEye], nose);
    const scale = Math.abs((leftEye?.x ?? eye.x + 0.1) - (rightEye?.x ?? eye.x - 0.1));
    return {
      bounds: { x: clamp(eye.x - Math.max(0.08, scale * 0.9)), y: clamp(eye.y - Math.max(0.06, scale * 0.7)), w: clamp(Math.max(0.16, scale * 1.8)), h: clamp(Math.max(0.18, scale * 2.1)) },
      confidence: (recognition.pose?.confidence ?? 0.4) * 0.7,
    };
  }
  const illustrated = illustratedFaceBounds(sampler);
  if (illustrated && illustrated.y >= 0.12 && illustrated.y <= 0.46 && illustrated.y + illustrated.h <= 0.88) return { bounds: illustrated, confidence: 0.46 };
  const skinBounds = skinFaceBounds(sampler);
  if (skinBounds && skinBounds.y >= 0.18 && skinBounds.y <= 0.4 && skinBounds.w >= 0.36 && skinBounds.h >= 0.24 && skinBounds.y + skinBounds.h <= 0.9) return { bounds: skinBounds, confidence: 0.38 };
  const portrait = sampler.crop.w / sampler.crop.h > 0.72 && sampler.crop.w / sampler.crop.h < 1.35;
  return { bounds: portrait ? { x: 0.2, y: 0.26, w: 0.6, h: 0.5 } : { x: 0.18, y: 0.16, w: 0.64, h: 0.48 }, confidence: 0.2 };
}

function eyeColors(sampler: SourceSampler, left: PointN, right: PointN, face: BoxN): { white: MaterialRamp; iris: MaterialRamp } {
  const colors: RGB[] = [];
  for (const eye of [left, right]) {
    const box = { x: eye.x - face.w * 0.085, y: eye.y - face.h * 0.04, w: face.w * 0.17, h: face.h * 0.08 };
    colors.push(...sampler.sampleCropBox(box, { maxSamples: 500 }));
  }
  if (colors.length < 8) return { white: rampFrom([], [238, 233, 224]), iris: rampFrom([], [60, 67, 78]) };
  const neutralWhite = colors.filter((color) => luminance(color) > 195 && saturation(color) < 0.16 && Math.max(...color) - Math.min(...color) < 42);
  const blue = colors.filter((color) => color[2] > color[0] * 1.12 && color[2] > color[1] * 1.02 && saturation(color) > 0.22);
  const amber = colors.filter((color) => color[0] > color[1] * 1.06 && color[1] > color[2] * 1.18 && saturation(color) > 0.3 && luminance(color) < 220);
  const brown = colors.filter((color) => color[0] > color[1] * 1.08 && color[1] > color[2] * 1.03 && saturation(color) > 0.15 && luminance(color) < 210 && !(color[0] > color[1] * 1.25 && color[1] > color[2] * 0.95));
  const saturated = colors.filter((color) => saturation(color) > 0.16 && luminance(color) > 28 && luminance(color) < 225 && !(color[0] > color[1] * 1.28 && color[1] > color[2] * 0.95));
  let irisColors = brown;
  if (blue.length >= 3) irisColors = blue;
  else if (amber.length >= 3) irisColors = amber;
  else if (irisColors.length < 3) irisColors = saturated.slice().sort((a, b) => luminance(a) - luminance(b)).slice(0, Math.max(3, Math.floor(saturated.length * 0.45)));
  return {
    white: rampFrom(neutralWhite.length >= 3 ? neutralWhite : [], [238, 233, 224]),
    iris: rampFrom(irisColors, [60, 67, 78]),
  };
}

function fallbackMouth(sampler: SourceSampler, bounds: BoxN): PointN {
  let best = { x: bounds.x + bounds.w * 0.5, y: bounds.y + bounds.h * 0.76 };
  let bestScore = 0;
  for (let ratio = 0.5; ratio <= 0.9; ratio += 0.04) {
    const y = bounds.y + bounds.h * ratio;
    const colors = sampler.sampleCropBox({ x: bounds.x + bounds.w * 0.28, y: y - bounds.h * 0.025, w: bounds.w * 0.44, h: bounds.h * 0.07 }, { maxSamples: 400 });
    const dark = colors.filter((color) => luminance(color) < 105).length;
    const red = colors.filter((color) => color[0] > color[1] * 1.2 && color[0] > color[2] * 1.08).length;
    const score = dark * 2 + red * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = { x: bounds.x + bounds.w * 0.5, y };
    }
  }
  return best;
}

function stylizedEyePoints(sampler: SourceSampler, bounds: BoxN): { left: PointN; right: PointN; colors: RGB[] } | null {
  const local = absoluteBox({ x: bounds.x + bounds.w * 0.06, y: bounds.y + bounds.h * 0.2, w: bounds.w * 0.88, h: bounds.h * 0.4 }, sampler.crop.w, sampler.crop.h);
  const width = local.x1 - local.x0;
  const height = local.y1 - local.y0;
  const candidates = new Uint8Array(width * height);
  const candidateColors: RGB[][] = Array.from({ length: width * height }, () => []);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sourceX = local.x0 + x + sampler.crop.x0;
      const sourceY = local.y0 + y + sampler.crop.y0;
      const sourceIndex = sourceY * sampler.source.width + sourceX;
      if (sampler.mainMask[sourceIndex] < 80) continue;
      const p = sourceIndex * 4;
      const color: RGB = [sampler.data[p], sampler.data[p + 1], sampler.data[p + 2]];
      const light = luminance(color);
      const sat = saturation(color);
      const dark = light < 118 && sat < 0.58;
      const blue = color[2] > color[0] * 1.16 && color[2] > color[1] * 1.02 && sat > 0.24;
      const amber = color[0] > color[1] * 1.06 && color[1] > color[2] * 1.14 && sat > 0.26 && light < 228;
      const violet = color[2] > color[1] * 1.08 && color[0] > color[1] * 1.02 && sat > 0.2;
      if (!dark && !blue && !amber && !violet) continue;
      const index = y * width + x;
      candidates[index] = 1;
      candidateColors[index].push(color);
    }
  }
  const visited = new Uint8Array(candidates.length);
  const queue = new Int32Array(candidates.length);
  const features: Array<{ x: number; y: number; w: number; h: number; area: number; colors: RGB[] }> = [];
  for (let start = 0; start < candidates.length; start++) {
    if (!candidates[start] || visited[start]) continue;
    let head = 0;
    let tail = 0;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    const colors: RGB[] = [];
    visited[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = (index / width) | 0;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      colors.push(...candidateColors[index]);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (!visited[next] && candidates[next]) {
            visited[next] = 1;
            queue[tail++] = next;
          }
        }
      }
    }
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    if (tail < 3 || tail > 180 || w > width * 0.24 || h > height * 0.42) continue;
    features.push({ x: (minX + maxX + 1) / 2, y: (minY + maxY + 1) / 2, w, h, area: tail, colors });
  }
  let best: { score: number; left: typeof features[number]; right: typeof features[number] } | null = null;
  for (let leftIndex = 0; leftIndex < features.length; leftIndex++) {
    for (let rightIndex = leftIndex + 1; rightIndex < features.length; rightIndex++) {
      const a = features[leftIndex];
      const b = features[rightIndex];
      if (a.x > b.x) continue;
      const distance = b.x - a.x;
      const dy = Math.abs(a.y - b.y);
      if (distance < width * 0.14 || distance > width * 0.62 || dy > height * 0.28) continue;
      const sizeRatio = Math.min(a.area, b.area) / Math.max(a.area, b.area);
      if (sizeRatio < 0.22) continue;
      const centerX = (a.x + b.x) / 2 / width;
      const centerY = (a.y + b.y) / 2 / height;
      if (centerX < 0.28 || centerX > 0.72 || centerY < 0.18 || centerY > 0.82) continue;
      const colorScore = [...a.colors, ...b.colors].reduce((sum, color) => sum + saturation(color), 0) / Math.max(1, a.colors.length + b.colors.length);
      const score = sizeRatio * 1.6 + colorScore * 1.8 - Math.abs(centerX - 0.5) * 1.4 - Math.abs(centerY - 0.5) * 0.8 - dy / Math.max(1, distance);
      if (!best || score > best.score) best = { score, left: a, right: b };
    }
  }
  if (!best || best.score < 0.42) return null;
  const toCrop = (feature: typeof features[number]): PointN => ({
    x: bounds.x + bounds.w * 0.06 + feature.x / width * bounds.w * 0.88,
    y: bounds.y + bounds.h * 0.2 + feature.y / height * bounds.h * 0.4,
  });
  return { left: toCrop(best.left), right: toCrop(best.right), colors: [...best.left.colors, ...best.right.colors] };
}

function buildFace(
  recognition: CharacterRecognition,
  sampler: SourceSampler,
  bounds: BoxN,
  confidence: number,
): FaceBlueprint {
  const fallbackLeft = { x: bounds.x + bounds.w * 0.31, y: bounds.y + bounds.h * 0.32 };
  const fallbackRight = { x: bounds.x + bounds.w * 0.69, y: bounds.y + bounds.h * 0.32 };
  const stylizedEyes = recognition.face ? null : stylizedEyePoints(sampler, bounds);
  const leftEye = averagePoints([facePoint(recognition, 468, sampler), facePoint(recognition, 33, sampler), facePoint(recognition, 133, sampler)], stylizedEyes?.left ?? fallbackLeft);
  const rightEye = averagePoints([facePoint(recognition, 473, sampler), facePoint(recognition, 362, sampler), facePoint(recognition, 263, sampler)], stylizedEyes?.right ?? fallbackRight);
  const fallbackMouthPoint = fallbackMouth(sampler, bounds);
  const mouth = averagePoints([facePoint(recognition, 13, sampler), facePoint(recognition, 14, sampler), posePoint(recognition, 9, sampler)], fallbackMouthPoint);
  const nose = averagePoints([facePoint(recognition, 1, sampler), posePoint(recognition, 0, sampler)], { x: bounds.x + bounds.w * 0.5, y: bounds.y + bounds.h * 0.59 });
  const chin = facePoint(recognition, 152, sampler) ?? { x: bounds.x + bounds.w * 0.5, y: bounds.y + bounds.h };
  const jawLeft = facePoint(recognition, 172, sampler) ?? { x: bounds.x + bounds.w * 0.23, y: bounds.y + bounds.h * 0.8 };
  const jawRight = facePoint(recognition, 397, sampler) ?? { x: bounds.x + bounds.w * 0.77, y: bounds.y + bounds.h * 0.8 };
  const skinColors = sampler.sampleSkin(bounds);
  const skin = rampFrom(skinColors.length > 8 ? skinColors : [], [235, 184, 151]);
  const sampledEyes = eyeColors(sampler, leftEye, rightEye, bounds);
  const stylizedIrisColors = stylizedEyes?.colors.filter((color) => saturation(color) > 0.2 && luminance(color) > 32 && luminance(color) < 228) ?? [];
  const eyes = stylizedIrisColors.length >= 3
    ? { white: sampledEyes.white, iris: rampFrom(stylizedIrisColors, sampledEyes.iris.base) }
    : sampledEyes;
  const lipColors = sampler.sampleCropBox({ x: mouth.x - bounds.w * 0.12, y: mouth.y - bounds.h * 0.035, w: bounds.w * 0.24, h: bounds.h * 0.08 });
  const lip = rampFrom(lipColors.length > 4 ? lipColors : [mixRgb(skin.base, [151, 64, 70], 0.42)], [154, 77, 79]);
  const leftEyeBox = { x: leftEye.x - bounds.w * 0.085, y: leftEye.y - bounds.h * 0.045, w: bounds.w * 0.17, h: bounds.h * 0.09 };
  const rightEyeBox = { x: rightEye.x - bounds.w * 0.085, y: rightEye.y - bounds.h * 0.045, w: bounds.w * 0.17, h: bounds.h * 0.09 };
  const noseBox = { x: nose.x - bounds.w * 0.055, y: nose.y - bounds.h * 0.035, w: bounds.w * 0.11, h: bounds.h * 0.1 };
  const mouthBox = { x: mouth.x - bounds.w * 0.14, y: mouth.y - bounds.h * 0.055, w: bounds.w * 0.28, h: bounds.h * 0.14 };
  const leftCheekBox = { x: bounds.x + bounds.w * 0.16, y: bounds.y + bounds.h * 0.52, w: bounds.w * 0.2, h: bounds.h * 0.16 };
  const rightCheekBox = { x: bounds.x + bounds.w * 0.64, y: bounds.y + bounds.h * 0.52, w: bounds.w * 0.2, h: bounds.h * 0.16 };
  const jawBox = { x: bounds.x + bounds.w * 0.24, y: bounds.y + bounds.h * 0.76, w: bounds.w * 0.52, h: bounds.h * 0.24 };
  const regions: FaceBlueprint['regions'] = {
    leftEye: semanticRegion(leftEyeBox, sampler.sampleCropBox(leftEyeBox, { maxSamples: 500 }), eyes.iris.base),
    rightEye: semanticRegion(rightEyeBox, sampler.sampleCropBox(rightEyeBox, { maxSamples: 500 }), eyes.iris.base),
    nose: semanticRegion(noseBox, sampler.sampleCropBox(noseBox, { maxSamples: 260 }), skin.base),
    mouth: semanticRegion(mouthBox, lipColors, lip.base),
    leftCheek: semanticRegion(leftCheekBox, sampler.sampleSkin(leftCheekBox), skin.base),
    rightCheek: semanticRegion(rightCheekBox, sampler.sampleSkin(rightCheekBox), skin.base),
    jaw: semanticRegion(jawBox, sampler.sampleSkin(jawBox), skin.base),
  };
  const expression = recognition.face?.expression;
  const blinkLeft = 1 - (expression?.eyeOpenLeft ?? 1);
  const blinkRight = 1 - (expression?.eyeOpenRight ?? 1);
  const eyeOpenLeft = clamp(Math.max(expression?.eyeOpenLeft ?? 1, 1 - (expression?.cheekSquint ?? 0) * 0.55));
  const eyeOpenRight = clamp(Math.max(expression?.eyeOpenRight ?? 1, 1 - (expression?.cheekSquint ?? 0) * 0.55));
  let faceExpression: FaceBlueprint['expression'] = 'neutral';
  if ((expression?.jawOpen ?? 0) > 0.2) faceExpression = 'open';
  else if (blinkLeft > 0.55 || blinkRight > 0.55) faceExpression = 'wink';
  else if ((expression?.smile ?? 0) > 0.28) faceExpression = 'smile';
  else if ((expression?.browDown ?? 0) > 0.42) faceExpression = 'serious';
  if (!recognition.face) {
    const mouthColors = sampler.sampleCropBox({ x: mouth.x - bounds.w * 0.16, y: mouth.y - bounds.h * 0.055, w: bounds.w * 0.32, h: bounds.h * 0.15 }, { maxSamples: 900 });
    const dark = mouthColors.filter((color) => luminance(color) < 92);
    const tongue = mouthColors.filter((color) => color[0] > color[1] * 1.12 && color[0] > color[2] * 1.02 && luminance(color) > 120 && luminance(color) < 235);
    if (dark.length > Math.max(5, mouthColors.length * 0.18)) faceExpression = tongue.length > Math.max(3, mouthColors.length * 0.07) ? 'tongue' : 'open';
    else if (mouthColors.filter((color) => color[0] > color[1] * 1.18 && color[0] > color[2] * 1.1).length > mouthColors.length * 0.16) faceExpression = 'smile';
  }
  return {
    bounds,
    chin,
    leftEye,
    rightEye,
    mouth,
    nose,
    eyeDistance: Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y),
    eyeOpenLeft,
    eyeOpenRight,
    gazeX: clamp(((recognition.face?.blendshapes.eyeLookInLeft ?? 0) - (recognition.face?.blendshapes.eyeLookOutRight ?? 0)) * 0.5, -1, 1),
    gazeY: clamp(((recognition.face?.blendshapes.eyeLookUpLeft ?? 0) - (recognition.face?.blendshapes.eyeLookDownLeft ?? 0)) * 0.5, -1, 1),
    jawOpen: expression?.jawOpen ?? 0,
    smile: expression?.smile ?? 0,
    tilt: recognition.face?.tilt ?? 0,
    sideFace: recognition.face ? clamp(Math.abs(recognition.face.tilt) * 1.8, 0, 0.65) : 0,
    jawWidth: Math.abs(jawRight.x - jawLeft.x),
    cheekWidth: bounds.w * 0.92,
    skin,
    eyeWhite: eyes.white,
    iris: eyes.iris,
    lip,
    regions,
    expression: faceExpression,
    sourceDetail: !recognition.face && Math.max(sampler.source.width, sampler.source.height) <= 180 && sampler.crop.w / sampler.crop.h > 0.72 && sampler.crop.w / sampler.crop.h < 1.35,
    evidence: { source: recognition.face ? 'face' : recognition.pose ? 'pose' : 'fallback', confidence },
  };
}

function hairRegionSamples(colors: RGB[], base: RGB): RGB[] {
  const warm = base[0] > base[1] * 1.08 && base[0] > base[2] * 1.08;
  const pale = luminance(base) > 175 && saturation(base) < 0.22;
  const matches = colors.filter((color) => {
    if (luminance(color) < 18 || deltaEOklab(color, base) > 0.36) return false;
    if (isSkinColor(color) && deltaEOklab(color, base) > 0.08) return false;
    if (warm) return color[0] > color[1] * 1.06 && color[0] > color[2] * 1.08;
    if (pale) return saturation(color) < 0.35;
    return saturation(color) < 0.55;
  });
  return matches.length >= 6 ? matches : [base];
}

function buildHair(sampler: SourceSampler, face: FaceBlueprint, clothing: ClothingBlueprint): HairBlueprint {
  const hairOptions = sampler.maskCoverage > 0.12 ? { mainOnly: true, maxSamples: 5000 } : { ignoreMask: true, maxSamples: 5000 };
  const crownBox = { x: face.bounds.x - face.bounds.w * 0.18, y: Math.max(0, face.bounds.y - face.bounds.h * 0.34), w: face.bounds.w * 1.36, h: face.bounds.h * 0.42 };
  const fringeBox = { x: face.bounds.x - face.bounds.w * 0.04, y: Math.max(0, face.bounds.y - face.bounds.h * 0.08), w: face.bounds.w * 1.08, h: face.bounds.h * 0.3 };
  const leftBox = { x: face.bounds.x - face.bounds.w * 0.18, y: face.bounds.y + face.bounds.h * 0.04, w: face.bounds.w * 0.22, h: face.bounds.h * 0.5 };
  const rightBox = { x: face.bounds.x + face.bounds.w * 0.96, y: face.bounds.y + face.bounds.h * 0.04, w: face.bounds.w * 0.22, h: face.bounds.h * 0.5 };
  const backBox = { x: face.bounds.x - face.bounds.w * 0.24, y: face.bounds.y + face.bounds.h * 0.72, w: face.bounds.w * 1.48, h: face.bounds.h * 0.62 };
  const hairColors = sampler.sampleCropBox(crownBox, hairOptions);
  const sideColors = sampler.sampleCropBox(leftBox, hairOptions);
  const rightColors = sampler.sampleCropBox(rightBox, hairOptions);
  const fringeColors = sampler.sampleCropBox(fringeBox, hairOptions);
  const backColors = sampler.sampleCropBox(backBox, hairOptions);
  if (clothing.hasHelmet) {
    const hoodColors = [...hairColors, ...sideColors, ...rightColors].filter((color) => luminance(color) < 165 && saturation(color) < 0.45);
    const hood = rampFrom(hoodColors.length >= 8 ? hoodColors : [], clothing.metal.base);
    const regions: HairBlueprint['regions'] = {
      crown: semanticRegion(crownBox, hoodColors, hood.base),
      fringe: semanticRegion(fringeBox, hoodColors, hood.base),
      left: semanticRegion(leftBox, hoodColors, hood.base),
      right: semanticRegion(rightBox, hoodColors, hood.base),
      back: semanticRegion(backBox, hoodColors, hood.base),
    };
    return {
      mass: hood,
      shadow: { base: hood.colors[0], colors: colorRamp(hood.colors[0], 4) },
      highlight: { base: hood.colors[3], colors: colorRamp(hood.colors[3], 4) },
      style: 'short',
      fringe: Array.from({ length: 12 }, (_, index) => 0.18 + Math.sin(index * 0.7) * 0.04),
      regions,
      sideLeft: 0.22,
      sideRight: 0.22,
      asymmetry: 0,
      evidence: { source: 'silhouette', confidence: 0.68 },
    };
  }
  const hairCandidates = hairColors.filter((color) => {
    const warmSkin = luminance(color) > 195 && color[0] > color[1] * 1.16 && color[0] - color[2] > 48;
    const teal = color[1] > color[0] * 1.05 && color[2] > color[0] * 1.05;
    const red = color[0] > color[1] * 1.45 && color[0] > color[2] * 1.25;
    return !warmSkin && !teal && !red && luminance(color) > 28;
  });
  const brown = hairCandidates.filter((color) => color[0] > color[1] * 1.14 && color[1] > color[2] * 1.08 && saturation(color) > 0.16 && luminance(color) < 205);
  const dark = hairCandidates.filter((color) => luminance(color) < 115 && saturation(color) < 0.42);
  const paleCandidates = hairCandidates.filter((color) => luminance(color) > 185 && saturation(color) < 0.16);
  const brownHair = brown.length > Math.max(8, hairCandidates.length * 0.12);
  const paleHair = !brownHair && paleCandidates.length > Math.max(12, hairCandidates.length * 0.01);
  const darkHair = !brownHair && !paleHair && dark.length > Math.max(10, hairCandidates.length * 0.22);
  const source = brownHair ? brown : darkHair ? dark : paleHair ? paleCandidates : hairCandidates.length > 8 ? hairCandidates : hairColors;
  const topColor = medianColor(source, [72, 67, 82]);
  const sideCandidates = sideColors.filter((color) => luminance(color) > 35);
  const redSide = sideCandidates.filter((color) => color[0] > color[1] * 1.25 && color[0] > color[2] * 1.15);
  const paleTop = paleHair;
  const longPale = paleHair && sampler.crop.w / sampler.crop.h < 0.72;
  const redShadow = paleTop && !longPale && redSide.length > 8;
  const sideColor = medianColor(redShadow ? redSide : sideCandidates, topColor);
  const base: RGB = topColor;
  const mass = rampFrom(source, base);
  const below = sampler.widthAt(clamp(face.bounds.y + face.bounds.h * 1.25));
  const long = below > face.bounds.w * 1.18 || longPale;
  const fringe: number[] = [];
  for (let i = 0; i < 12; i++) {
    const x = face.bounds.x + face.bounds.w * (0.06 + i * (0.88 / 11));
    let depth = 0;
    for (let row = 0; row < 10; row++) {
      const y = face.bounds.y + face.bounds.h * (0.015 + row * 0.038);
      const colors = hairRegionSamples(sampler.sampleCropBox({ x, y, w: face.bounds.w * 0.075, h: face.bounds.h * 0.04 }, { maxSamples: 80 }), mass.base);
      if (colors.length === 0) continue;
      const color = medianColor(colors, mass.base);
      const farFromSkin = Math.abs(luminance(color) - luminance(face.skin.base)) > 24 || saturation(color) > saturation(face.skin.base) + 0.12;
      if (farFromSkin) depth = row + 1;
    }
    fringe.push(depth / 10);
  }
  const leftWidth = sampler.widthAt(clamp(face.bounds.y + face.bounds.h * 1.05));
  const rightWidth = sampler.widthAt(clamp(face.bounds.y + face.bounds.h * 1.45));
  const regions: HairBlueprint['regions'] = {
    crown: semanticRegion(crownBox, hairRegionSamples(hairColors, mass.base), mass.base),
    fringe: semanticRegion(fringeBox, hairRegionSamples(fringeColors, mass.base), mass.base),
    left: semanticRegion(leftBox, hairRegionSamples(sideColors, mass.base), mass.base),
    right: semanticRegion(rightBox, hairRegionSamples(rightColors, mass.base), mass.base),
    back: semanticRegion(backBox, hairRegionSamples(backColors, mass.base), mass.base),
  };
  return {
    mass,
    shadow: { base: redShadow ? sideColor : mass.colors[0], colors: colorRamp(redShadow ? sideColor : mass.colors[0], 4) },
    highlight: { base: mass.colors[3], colors: colorRamp(mass.colors[3], 4) },
    style: long ? 'long' : below > face.bounds.w * 0.95 ? 'medium' : 'short',
    fringe,
    regions,
    sideLeft: long ? clamp(0.55 + leftWidth * 0.25, 0.45, 0.95) : 0.25,
    sideRight: long ? clamp(0.55 + rightWidth * 0.25, 0.45, 0.95) : 0.25,
    asymmetry: clamp(leftWidth - rightWidth, -0.3, 0.3),
    evidence: { source: face.evidence.source === 'face' ? 'face' : 'silhouette', confidence: face.evidence.confidence * 0.75 },
  };
}

function torsoBoxes(face: FaceBlueprint): { top: BoxN; bottom: BoxN; left: BoxN; right: BoxN; shoes: BoxN } {
  const topY = clamp(face.bounds.y + face.bounds.h * 0.93);
  const bodyHeight = Math.max(0.18, 0.98 - topY);
  return {
    top: { x: 0.36, y: topY + bodyHeight * 0.05, w: 0.28, h: bodyHeight * 0.34 },
    bottom: { x: 0.34, y: topY + bodyHeight * 0.42, w: 0.32, h: bodyHeight * 0.38 },
    left: { x: 0.12, y: topY + bodyHeight * 0.04, w: 0.2, h: bodyHeight * 0.65 },
    right: { x: 0.68, y: topY + bodyHeight * 0.04, w: 0.2, h: bodyHeight * 0.65 },
    shoes: { x: 0.2, y: 0.87, w: 0.6, h: 0.11 },
  };
}

function buildClothing(recognition: CharacterRecognition, sampler: SourceSampler, face: FaceBlueprint): ClothingBlueprint {
  const boxes = torsoBoxes(face);
  const sparseMask = sampler.maskCoverage < 0.12;
  const clothingOptions = sparseMask ? { ignoreMask: true, maxSamples: 5000 } : { mainOnly: true };
  const topColors = sampler.sampleCropBox(boxes.top, clothingOptions).filter((color) => !sparseMask || luminance(color) > 45);
  const bottomColors = sampler.sampleCropBox(boxes.bottom, clothingOptions).filter((color) => !sparseMask || luminance(color) > 45);
  const sideSamples = [...sampler.sampleCropBox(boxes.left, clothingOptions), ...sampler.sampleCropBox(boxes.right, clothingOptions)];
  const sideColors = sparseMask ? sideSamples.filter((color) => luminance(color) > 145 && saturation(color) < 0.3) : sideSamples;
  const shoeColors = sampler.sampleCropBox(boxes.shoes, clothingOptions).filter((color) => !sparseMask || luminance(color) > 35);
  const top = rampFrom(topColors, [54, 61, 76]);
  const bottom = rampFrom(bottomColors, [42, 47, 61]);
  const paleOuter = bottomColors.filter((color) => luminance(color) > 185 && saturation(color) < 0.2);
  const coat = rampFrom(paleOuter.length > 8 ? paleOuter : [...sideColors, ...bottomColors], top.base);
  const shoes = rampFrom(shoeColors, [35, 38, 47]);
  const metalSamples = sampler.sampleCropBox({ x: face.bounds.x - face.bounds.w * 0.08, y: Math.max(0, face.bounds.y - face.bounds.h * 0.08), w: face.bounds.w * 1.16, h: face.bounds.h * 0.25 });
  const metalPalette = perceptualPalette(metalSamples.map((color) => ({ color, weight: 1 })), 5);
  const metalBase = metalPalette.slice().sort((a, b) => saturation(a) - saturation(b))[Math.min(1, metalPalette.length - 1)] ?? [142, 151, 163];
  const metal = rampFrom([metalBase], metalBase);
  const accentPalette = perceptualPalette([...topColors, ...sideColors].map((color) => ({ color, weight: 1 })), 6);
  const accentBase = accentPalette.slice().sort((a, b) => saturation(b) - saturation(a))[0] ?? top.base;
  const accent = rampFrom([accentBase], accentBase);
  const bodyTop = clamp(face.bounds.y + face.bounds.h * 0.93);
  const bodyHeight = Math.max(0.18, 0.98 - bodyTop);
  const collarBox = { x: face.bounds.x + face.bounds.w * 0.34, y: bodyTop, w: face.bounds.w * 0.32, h: bodyHeight * 0.14 };
  const waistBox = { x: 0.38, y: bodyTop + bodyHeight * 0.34, w: 0.24, h: bodyHeight * 0.16 };
  const hemBox = { x: 0.32, y: bodyTop + bodyHeight * 0.72, w: 0.36, h: bodyHeight * 0.2 };
  const regions: ClothingBlueprint['regions'] = {
    collar: semanticRegion(collarBox, topColors, top.base),
    chest: semanticRegion(boxes.top, topColors, top.base),
    waist: semanticRegion(waistBox, bottomColors, bottom.base),
    hem: semanticRegion(hemBox, bottomColors, bottom.base),
    leftPanel: semanticRegion(boxes.left, sideColors, coat.base),
    rightPanel: semanticRegion(boxes.right, sideColors, coat.base),
  };
  const coatDelta = sideColors.length > 8 ? Math.abs(luminance(coat.base) - luminance(top.base)) : 0;
  const hasCoat = sideColors.length > 12 && (coatDelta > 18 || sampler.widthAt(0.72) > sampler.widthAt(0.48) * 1.08);
  const hasSkirt = sampler.widthAt(0.67) > sampler.widthAt(0.52) * 1.08;
  const hasPants = !hasSkirt;
  const upperSkin = sampler.sampleSkin({ x: face.bounds.x, y: Math.max(0, face.bounds.y - face.bounds.h * 0.1), w: face.bounds.w, h: face.bounds.h * 0.2 });
  const crownColors = sampler.sampleCropBox({ x: face.bounds.x - face.bounds.w * 0.08, y: Math.max(0, face.bounds.y - face.bounds.h * 0.18), w: face.bounds.w * 1.16, h: face.bounds.h * 0.28 });
  const darkCrown = crownColors.filter((color) => luminance(color) < 120 && saturation(color) < 0.32).length / Math.max(1, crownColors.length);
  const eyeBand = sampler.sampleCropBox({ x: face.bounds.x + face.bounds.w * 0.12, y: face.bounds.y + face.bounds.h * 0.34, w: face.bounds.w * 0.76, h: face.bounds.h * 0.16 });
  const bridge = sampler.sampleCropBox({ x: face.bounds.x + face.bounds.w * 0.45, y: face.bounds.y + face.bounds.h * 0.37, w: face.bounds.w * 0.1, h: face.bounds.h * 0.1 });
  const darkBand = eyeBand.filter((color) => luminance(color) < 95).length / Math.max(1, eyeBand.length);
  const darkBridge = bridge.filter((color) => luminance(color) < 105).length / Math.max(1, bridge.length);
  const hasGoggles = eyeBand.length >= 12 && darkBand > 0.7 && darkBridge > 0.65;
  const hasHelmet = hasGoggles && darkCrown > 0.32 && upperSkin.length < 16 && metalSamples.length > 20;
  const shoulderWidth = clamp(Math.max(sampler.widthAt(0.46), face.bounds.w * 1.05), 0.28, 0.68);
  const waistWidth = clamp(sampler.widthAt(0.61), 0.2, 0.56);
  const hipWidth = clamp(sampler.widthAt(0.72), 0.22, 0.64);
  const lowerFaceBox = { x: face.bounds.x + face.bounds.w * 0.18, y: face.bounds.y + face.bounds.h * 0.56, w: face.bounds.w * 0.64, h: face.bounds.h * 0.34 };
  const lowerFaceColors = sampler.sampleCropBox(lowerFaceBox, { maxSamples: 900 });
  const lowerFaceDark = lowerFaceColors.filter((color) => luminance(color) < 105).length / Math.max(1, lowerFaceColors.length);
  const hasFaceMask = hasHelmet && lowerFaceDark > 0.34;
  const faceMask = rampFrom(lowerFaceColors.filter((color) => luminance(color) < 120), [28, 31, 39]);
  const hasStraps = hasHelmet && paleOuter.length >= 8;
  const strap = rampFrom(paleOuter.length >= 4 ? paleOuter : [], coat.base);
  return {
    top,
    bottom,
    coat,
    shoes,
    metal,
    accent,
    regions,
    hasCoat,
    hasSkirt,
    hasPants,
    hasBoots: shoeColors.length > 8 && luminance(shoes.base) < luminance(bottom.base) + 12,
    hasHelmet,
    hasHood: hasHelmet,
    hasGoggles,
    hasFaceMask,
    hasStraps,
    faceMask,
    strap,
    coatLength: hasCoat ? clamp(0.35 + (sampler.widthAt(0.82) - waistWidth) * 0.8, 0.28, 0.72) : 0,
    skirtLength: hasSkirt ? clamp(0.2 + (hipWidth - waistWidth) * 0.7, 0.18, 0.46) : 0,
    shoulderWidth,
    waistWidth,
    hipWidth,
    evidence: { source: recognition.pose ? 'pose' : 'silhouette', confidence: (recognition.pose?.confidence ?? 0.45) * 0.8 },
  };
}

function detectStaff(sampler: SourceSampler): CharacterBlueprint['accessories'] {
  if (sampler.source.height < sampler.source.width * 1.08) return [];
  const startX = Math.round(sampler.crop.x0 + sampler.crop.w * 0.68);
  const endX = Math.round(sampler.crop.x0 + sampler.crop.w * 0.95);
  const startY = Math.round(sampler.crop.y0 + sampler.crop.h * 0.16);
  const endY = Math.round(sampler.crop.y0 + sampler.crop.h * 0.94);
  const stepY = Math.max(1, Math.round((endY - startY) / 90));
  const offset = Math.max(4, Math.round(sampler.crop.w * 0.035));
  let bestX = startX;
  let bestScore = 0;
  for (let x = startX; x <= endX; x++) {
    let score = 0;
    let samples = 0;
    for (let y = startY; y <= endY; y += stepY) {
      const center = (y * sampler.source.width + x) * 4;
      const left = (y * sampler.source.width + Math.max(0, x - offset)) * 4;
      const right = (y * sampler.source.width + Math.min(sampler.source.width - 1, x + offset)) * 4;
      const light = (index: number): number => sampler.data[index] * 0.2126 + sampler.data[index + 1] * 0.7152 + sampler.data[index + 2] * 0.0722;
      score += Math.abs(light(center) - light(left)) + Math.abs(light(center) - light(right));
      samples++;
    }
    score /= Math.max(1, samples);
    if (score > bestScore) {
      bestScore = score;
      bestX = x;
    }
  }
  if (bestScore < 13) return [];
  const colors: RGB[] = [];
  for (let y = startY; y <= endY; y += stepY * 2) {
    for (let dx = -1; dx <= 1; dx++) {
      const index = (y * sampler.source.width + bestX + dx) * 4;
      colors.push([sampler.data[index], sampler.data[index + 1], sampler.data[index + 2]]);
    }
  }
  const x = (bestX - sampler.crop.x0) / sampler.crop.w;
  const color = medianColor(colors, [116, 78, 48]);
  return [
    { kind: 'weapon', bounds: { x: clamp(x - 0.025, 0.58, 0.9), y: 0.12, w: 0.05, h: 0.86 }, color, confidence: 0.82, mask: null, maskWidth: 0, maskHeight: 0 },
    { kind: 'effect', bounds: { x: clamp(x - 0.07, 0.54, 0.86), y: 0.08, w: 0.14, h: 0.24 }, color: [242, 142, 52], confidence: 0.76, mask: null, maskWidth: 0, maskHeight: 0 },
  ];
}

function detectPortraitSmoke(sampler: SourceSampler): CharacterBlueprint['accessories'] {
  if (sampler.crop.w / sampler.crop.h < 0.72 || sampler.crop.w / sampler.crop.h > 1.35) return [];
  for (const side of [0, 1]) {
    const box = { x: side === 0 ? 0.02 : 0.76, y: 0.08, w: 0.22, h: 0.52 };
    const local = absoluteBox(box, sampler.crop.w, sampler.crop.h);
    const colors: RGB[] = [];
    let samples = 0;
    for (let y = 0; y < local.y1 - local.y0; y += 2) {
      for (let x = 0; x < local.x1 - local.x0; x += 2) {
        const sourceX = local.x0 + x + sampler.crop.x0;
        const sourceY = local.y0 + y + sampler.crop.y0;
        const index = sourceY * sampler.source.width + sourceX;
        const pixel = index * 4;
        if (sampler.data[pixel + 3] < 80) continue;
        samples++;
        const color: RGB = [sampler.data[pixel], sampler.data[pixel + 1], sampler.data[pixel + 2]];
        if (luminance(color) > 175 && saturation(color) < 0.2 && color[2] < color[0] * 1.15) colors.push(color);
      }
    }
    if (colors.length >= 10 && colors.length > samples * 0.035) {
      return [{ kind: 'effect', bounds: box, color: medianColor(colors, [235, 247, 250]), confidence: 0.72, mask: null, maskWidth: 0, maskHeight: 0 }];
    }
  }
  return [];
}

function detectUnmaskedHorns(sampler: SourceSampler, face: FaceBlueprint): CharacterBlueprint['accessories'] {
  if (sampler.source.height < sampler.source.width * 1.08 || face.bounds.y < 0.1) return [];
  const center = face.bounds.x + face.bounds.w * 0.5;
  const halfWidth = face.bounds.w * 1.25;
  const box = { x: clamp(center - halfWidth, 0.02, 0.7), y: 0, w: halfWidth * 2, h: Math.min(0.82, face.bounds.y + face.bounds.h * 0.5) };
  const local = absoluteBox(box, sampler.crop.w, sampler.crop.h);
  const width = local.x1 - local.x0;
  const height = local.y1 - local.y0;
  const candidates = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sourceX = local.x0 + x + sampler.crop.x0;
      const sourceY = local.y0 + y + sampler.crop.y0;
      const sourceIndex = sourceY * sampler.source.width + sourceX;
      if (sampler.mainMask[sourceIndex] < 90) continue;
      const pixel = sourceIndex * 4;
      if (sampler.data[pixel + 3] < 80) continue;
      const color: RGB = [sampler.data[pixel], sampler.data[pixel + 1], sampler.data[pixel + 2]];
      const light = luminance(color);
      if (light < 72 || light > 215 || saturation(color) > 0.5) continue;
      if (color[0] <= color[1] * 1.035 || color[1] <= color[2] * 1.005) continue;
      candidates[y * width + x] = 1;
    }
  }
  const visited = new Uint8Array(candidates.length);
  const queue = new Int32Array(candidates.length);
  const components: Array<{ minX: number; minY: number; maxX: number; maxY: number; area: number; color: RGB }> = [];
  for (let start = 0; start < candidates.length; start++) {
    if (!candidates[start] || visited[start]) continue;
    let head = 0;
    let tail = 0;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    let red = 0;
    let green = 0;
    let blue = 0;
    visited[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = (index / width) | 0;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      const pixel = ((local.y0 + y + sampler.crop.y0) * sampler.source.width + local.x0 + x + sampler.crop.x0) * 4;
      red += sampler.data[pixel]; green += sampler.data[pixel + 1]; blue += sampler.data[pixel + 2];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (!visited[next] && candidates[next]) {
            visited[next] = 1;
            queue[tail++] = next;
          }
        }
      }
    }
    if (tail < 8 || maxY - minY + 1 < height * 0.18) continue;
    components.push({ minX, minY, maxX, maxY, area: tail, color: [red / tail, green / tail, blue / tail] });
  }
  let best: { score: number; first: typeof components[number]; second: typeof components[number] } | null = null;
  for (let firstIndex = 0; firstIndex < components.length; firstIndex++) {
    for (let secondIndex = firstIndex + 1; secondIndex < components.length; secondIndex++) {
      const first = components[firstIndex];
      const second = components[secondIndex];
      const firstCenter = (first.minX + first.maxX + 1) / 2;
      const secondCenter = (second.minX + second.maxX + 1) / 2;
      const distance = Math.abs(secondCenter - firstCenter);
      if (distance < Math.max(5, face.bounds.w * sampler.crop.w * 0.12) || distance > face.bounds.w * sampler.crop.w * 1.15) continue;
      const overlap = Math.min(first.maxY, second.maxY) - Math.max(first.minY, second.minY);
      if (overlap < Math.min(first.maxY - first.minY, second.maxY - second.minY) * 0.2) continue;
      const midpoint = (firstCenter + secondCenter) / 2;
      const score = Math.min(first.area, second.area) / Math.max(first.area, second.area) - Math.abs(midpoint - width / 2) / Math.max(1, width);
      if (!best || score > best.score) best = { score, first, second };
    }
  }
  if (!best) return [];
  return [best.first, best.second]
    .sort((a, b) => a.minX - b.minX)
    .map((component) => {
      const maskWidth = component.maxX - component.minX + 1;
      const maskHeight = component.maxY - component.minY + 1;
      const mask = new Uint8Array(maskWidth * maskHeight);
      for (let y = 0; y < maskHeight; y++) {
        for (let x = 0; x < maskWidth; x++) mask[y * maskWidth + x] = candidates[(component.minY + y) * width + component.minX + x] * 255;
      }
      return {
        kind: 'horns' as const,
        bounds: { x: box.x + component.minX / width * box.w, y: component.minY / height * box.h, w: maskWidth / width * box.w, h: maskHeight / height * box.h },
        color: component.color,
        confidence: 0.74,
        mask,
        maskWidth,
        maskHeight,
      };
    });
}

function detectHairOrnament(sampler: SourceSampler, face: FaceBlueprint, hasHorns: boolean): CharacterBlueprint['accessories'] {
  if (hasHorns) return [];
  let best: { side: number; score: number; colors: RGB[]; box: BoxN } | null = null;
  for (const side of [0, 1]) {
    const box = {
      x: side === 0 ? clamp(face.bounds.x - face.bounds.w * 0.04, 0.02, 0.8) : clamp(face.bounds.x + face.bounds.w * 0.82, 0.02, 0.8),
      y: clamp(face.bounds.y + face.bounds.h * 0.04, 0.02, 0.7),
      w: clamp(face.bounds.w * 0.22, 0.08, 0.2),
      h: clamp(face.bounds.h * 0.34, 0.1, 0.24),
    };
    const colors = sampler.sampleCropBox(box, { maxSamples: 700 });
    const red = colors.filter((color) => color[0] > color[1] * 1.35 && color[0] > color[2] * 1.18 && color[0] > 105 && saturation(color) > 0.38);
    const score = red.length / Math.max(1, colors.length);
    if (red.length >= 5 && score > 0.07 && (!best || score > best.score)) best = { side, score, colors: red, box };
  }
  if (!best) return [];
  const region = sampler.regionMask(best.box);
  return [{ kind: 'ornament', bounds: best.box, color: medianColor(best.colors, [196, 54, 67]), confidence: 0.72, mask: region.mask, maskWidth: region.width, maskHeight: region.height }];
}

function buildAccessories(
  recognition: CharacterRecognition,
  sampler: SourceSampler,
  face: FaceBlueprint,
  clothing: ClothingBlueprint,
): CharacterBlueprint['accessories'] {
  const accessories: CharacterBlueprint['accessories'] = [];
  const main = sampler.components.slice().sort((a, b) => b.area - a.area)[0];
  for (const component of sampler.components) {
    if (component === main || component.area < Math.max(20, (main?.area ?? 1000) * 0.006)) continue;
    const bounds = cropBox(component.bounds, sampler.crop);
    if (bounds.y < face.bounds.y + face.bounds.h * 0.42) continue;
    if ((bounds.x < 0.025 || bounds.x + bounds.w > 0.975) && (bounds.w < 0.16 || bounds.h < 0.16)) continue;
    const centerX = bounds.x + bounds.w / 2;
    if ((centerX < 0.16 || centerX > 0.84) && bounds.h < 0.22) continue;
    const blueBackground = component.color[2] > component.color[0] * 1.08 && component.color[2] > component.color[1] * 1.02 && luminance(component.color) > 145;
    const aspect = bounds.h / Math.max(0.001, bounds.w);
    const areaRatio = component.area / Math.max(1, main?.area ?? 1);
    let kind: CharacterBlueprint['accessories'][number]['kind'];
    if (bounds.w < 0.2 && bounds.y > 0.42 && aspect > 2.8 && areaRatio > 0.002) kind = 'weapon';
    else if (areaRatio < 0.14 && (saturation(component.color) > 0.38 || luminance(component.color) > 145)) kind = 'effect';
    else if (areaRatio < 0.025 && bounds.h < 0.18) kind = 'ornament';
    else continue;
    if (blueBackground && kind === 'effect') continue;
    const region = sampler.maskComponent(component);
    accessories.push({ kind, bounds, color: component.color, confidence: kind === 'weapon' ? 0.78 : 0.62, mask: region.mask, maskWidth: region.width, maskHeight: region.height });
  }
  const aboveHeight = face.bounds.y;
  if (aboveHeight > 0.035) {
    const halfWidth = face.bounds.w * (sampler.source.height >= sampler.source.width * 1.08 ? 0.95 : 0.72);
    const box = { x: clamp(face.bounds.x + face.bounds.w * 0.5 - halfWidth, 0.02, 0.7), y: 0, w: halfWidth * 2, h: aboveHeight };
    const region = sampler.regionMask(box);
    const sideMasks = [new Uint8Array(region.width * region.height), new Uint8Array(region.width * region.height)];
    const sideColors: RGB[][] = [[], []];
    for (let y = 0; y < region.height; y++) {
      for (let x = 0; x < region.width; x++) {
        const index = y * region.width + x;
        if (region.mask[index] < 90) continue;
        const nx = (x + 0.5) / region.width;
        const ny = (y + 0.5) / region.height;
        const sourceX = sampler.crop.x0 + Math.round((box.x + nx * box.w) * sampler.crop.w);
        const sourceY = sampler.crop.y0 + Math.round(ny * sampler.crop.h);
        const pixel = (sourceY * sampler.source.width + sourceX) * 4;
        const color: RGB = [sampler.data[pixel], sampler.data[pixel + 1], sampler.data[pixel + 2]];
        const redHorn = color[0] > color[1] * 1.45 && color[0] > color[2] * 1.25 && color[0] > 90 && saturation(color) > 0.42;
        const warmEar = !isSkinColor(color) && color[0] >= color[1] * 0.92 && color[0] > color[2] * 1.08 && luminance(color) > 45;
        const darkHorn = luminance(color) < 108 && saturation(color) < 0.5;
        if (!redHorn && !warmEar && !darkHorn) continue;
        if (!redHorn && !darkHorn && (Math.abs(nx - 0.5) < 0.17 || ny > 0.76)) continue;
        if (darkHorn && (Math.abs(nx - 0.5) < 0.12 || ny > 0.82)) continue;
        const side = nx < 0.5 ? 0 : 1;
        sideMasks[side][index] = region.mask[index];
        sideColors[side].push(color);
      }
    }
    for (let side = 0; side < 2; side++) {
      let minX = region.width;
      let minY = region.height;
      let maxX = -1;
      let maxY = -1;
      let count = 0;
      for (let y = 0; y < region.height; y++) {
        for (let x = 0; x < region.width; x++) {
          if (sideMasks[side][y * region.width + x] < 90) continue;
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minY = Math.min(minY, y); maxY = Math.max(maxY, y);
          count++;
        }
      }
      if (count < 12 || maxY - minY < aboveHeight * sampler.crop.h * 0.22) continue;
      const width = maxX - minX + 1;
      const height = maxY - minY + 1;
      const mask = new Uint8Array(width * height);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) mask[y * width + x] = sideMasks[side][(minY + y) * region.width + minX + x];
      }
      const color = medianColor(sideColors[side], side === 0 ? [110, 82, 70] : [110, 82, 70]);
      const redRatio = sideColors[side].filter((item) => item[0] > item[1] * 1.45 && item[0] > item[2] * 1.25 && item[0] > 90 && saturation(item) > 0.42).length / sideColors[side].length;
      const darkRatio = sideColors[side].filter((item) => luminance(item) < 108 && saturation(item) < 0.5).length / sideColors[side].length;
      const slender = width / Math.max(1, height) < 0.34;
      accessories.push({
        kind: redRatio > 0.45 || (slender && darkRatio > 0.35) ? 'horns' : 'ears',
        bounds: { x: box.x + minX / region.width * box.w, y: minY / region.height * box.h, w: width / region.width * box.w, h: height / region.height * box.h },
        color,
        confidence: 0.62,
        mask,
        maskWidth: width,
        maskHeight: height,
      });
    }
  }
  if (!accessories.some((accessory) => accessory.kind === 'horns')) accessories.push(...detectUnmaskedHorns(sampler, face));
  if (!accessories.some((accessory) => accessory.kind === 'weapon')) accessories.push(...detectStaff(sampler));
  if (clothing.hasHelmet && !accessories.some((accessory) => accessory.kind === 'effect')) accessories.push(...detectPortraitSmoke(sampler));
  if (clothing.hasHelmet) {
    for (let index = accessories.length - 1; index >= 0; index--) {
      const accessory = accessories[index];
      if (accessory.bounds.y + accessory.bounds.h <= face.bounds.y + face.bounds.h * 0.58 && accessory.bounds.y < face.bounds.y * 0.8 && (accessory.kind === 'ears' || accessory.kind === 'horns')) accessories.splice(index, 1);
    }
  }
  if (clothing.hasGoggles) {
    accessories.push({ kind: 'goggles', bounds: { x: face.bounds.x + face.bounds.w * 0.08, y: face.bounds.y + face.bounds.h * 0.3, w: face.bounds.w * 0.84, h: face.bounds.h * 0.2 }, color: clothing.metal.base, confidence: 0.65, mask: null, maskWidth: 0, maskHeight: 0 });
  }
  if (!accessories.some((accessory) => accessory.kind === 'horns')) accessories.push(...detectHairOrnament(sampler, face, false));
  return accessories;
}

export function buildCharacterBlueprint(
  source: HTMLCanvasElement,
  mask: Uint8Array,
  crop: CropRect,
  recognition: CharacterRecognition,
): CharacterBlueprint {
  const sampler = new SourceSampler(source, mask, crop);
  const pose = validatePose(recognition, sampler);
  const validPoseCount = recognition.pose
    ? [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].filter((index) => validPosePoint(recognition, index, sampler) !== null).length
    : 0;
  const poseNotes = recognition.pose
    ? pose
      ? validPoseCount < 12 ? ['姿态部分点缺失，仅回退缺失关节并保留有效锚点'] : []
      : ['姿态结构校验未通过，已改用人物轮廓重建']
    : [];
  const semanticRecognition: CharacterRecognition = {
    ...recognition,
    pose,
    notes: [...recognition.notes, ...poseNotes],
  };
  const faceData = faceFromRecognition(semanticRecognition, sampler);
  const face = buildFace(semanticRecognition, sampler, faceData.bounds, faceData.confidence);
  const clothing = buildClothing(semanticRecognition, sampler, face);
  if (clothing.hasHelmet || clothing.hasFaceMask) face.sideFace = Math.max(face.sideFace, 0.32);
  const hair = buildHair(sampler, face, clothing);
  const accessories = buildAccessories(semanticRecognition, sampler, face, clothing);
  const silhouette = Array.from({ length: 48 }, (_, index) => sampler.widthAt((index + 0.5) / 48));
  const bodyTop = clamp(face.bounds.y + face.bounds.h * 0.88);
  const leftShoulder = posePoint(semanticRecognition, 11, sampler);
  const rightShoulder = posePoint(semanticRecognition, 12, sampler);
  const leftHip = posePoint(semanticRecognition, 23, sampler);
  const rightHip = posePoint(semanticRecognition, 24, sampler);
  const confidence = clamp(face.evidence.confidence * 0.62 + (pose?.confidence ?? 0.2) * 0.25 + 0.13);
  return {
    version: 1,
    headRatioOverride: null,
    crop: { x: crop.x / source.width, y: crop.y / source.height, w: crop.w / source.width, h: crop.h / source.height },
    silhouette,
    head: {
      center: { x: face.bounds.x + face.bounds.w * 0.5, y: face.bounds.y + face.bounds.h * 0.48 },
      top: clamp(face.bounds.y - face.bounds.h * 0.12, 0.015, 0.13),
      width: clamp(face.bounds.w * 1.18, 0.34, 0.62),
      height: clamp(face.bounds.h * 1.25, 0.4, 0.62),
      bottom: clamp(face.bounds.y + face.bounds.h * 1.1),
      bodyTop,
    },
    body: {
      centerX: face.bounds.x + face.bounds.w * 0.5,
      shoulderY: bodyTop + 0.035,
      waistY: clamp(bodyTop + (0.98 - bodyTop) * 0.38),
      hipY: clamp(bodyTop + (0.98 - bodyTop) * 0.58),
      bottomY: 0.975,
      pose: {
        leftShoulder,
        rightShoulder,
        leftElbow: posePoint(semanticRecognition, 13, sampler),
        rightElbow: posePoint(semanticRecognition, 14, sampler),
        leftWrist: posePoint(semanticRecognition, 15, sampler),
        rightWrist: posePoint(semanticRecognition, 16, sampler),
        leftHip,
        rightHip,
        leftKnee: posePoint(semanticRecognition, 25, sampler),
        rightKnee: posePoint(semanticRecognition, 26, sampler),
        leftAnkle: posePoint(semanticRecognition, 27, sampler),
        rightAnkle: posePoint(semanticRecognition, 28, sampler),
      },
    },
    face,
    hair,
    clothing,
    accessories,
    confidence,
    notes: semanticRecognition.notes,
  };
}
