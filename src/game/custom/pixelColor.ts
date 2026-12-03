export type RGB = [number, number, number];
export type Lab = [number, number, number];

export interface ColorWeight {
  color: RGB;
  weight: number;
}

export const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));

export function rgbToOklab(color: RGB): Lab {
  const r = color[0] / 255;
  const g = color[1] / 255;
  const b = color[2] / 255;
  const linear = (value: number): number => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const lr = linear(r);
  const lg = linear(g);
  const lb = linear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb(color: Lab): RGB {
  const l0 = color[0] + 0.3963377774 * color[1] + 0.2158037573 * color[2];
  const l1 = color[0] - 0.1055613458 * color[1] - 0.0638541728 * color[2];
  const l2 = color[0] - 0.0894841775 * color[1] - 1.291485548 * color[2];
  const l = l0 ** 3;
  const m = l1 ** 3;
  const s = l2 ** 3;
  const lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const encode = (value: number): number => {
    const srgb = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.round(clamp(srgb) * 255);
  };
  return [encode(lr), encode(lg), encode(lb)];
}

export function deltaEOklab(a: RGB, b: RGB): number {
  const aa = rgbToOklab(a);
  const bb = rgbToOklab(b);
  return Math.hypot(aa[0] - bb[0], aa[1] - bb[1], aa[2] - bb[2]);
}

export function luminance(color: RGB): number {
  return color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;
}

export function saturation(color: RGB): number {
  const max = Math.max(...color);
  const min = Math.min(...color);
  return max <= 0 ? 0 : (max - min) / max;
}

export function mixRgb(a: RGB, b: RGB, amount: number): RGB {
  const t = clamp(amount);
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function scaleRgb(color: RGB, scale: number): RGB {
  return color.map((value) => Math.max(0, Math.min(255, Math.round(value * scale)))) as RGB;
}

export function medianColor(colors: RGB[], fallback: RGB = [128, 128, 128]): RGB {
  if (colors.length === 0) return fallback;
  const channel = (index: number): number => {
    const values = colors.map((color) => color[index]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  };
  return [channel(0), channel(1), channel(2)];
}

export function colorRamp(color: RGB, steps = 4): RGB[] {
  const lab = rgbToOklab(color);
  const shadow = oklabToRgb([Math.max(0.08, lab[0] - 0.11), lab[1] * 0.9, lab[2] * 0.9]);
  const highlight = mixRgb(color, [255, 248, 230], 0.24);
  const ramp = [shadow, mixRgb(shadow, color, 0.48), color, highlight];
  if (steps <= 3) return ramp.slice(0, steps);
  const result: RGB[] = [];
  for (let i = 0; i < steps; i++) {
    const position = (i / Math.max(1, steps - 1)) * (ramp.length - 1);
    const low = Math.floor(position);
    const high = Math.min(ramp.length - 1, low + 1);
    result.push(mixRgb(ramp[low], ramp[high], position - low));
  }
  return result;
}

function histogram(samples: ColorWeight[]): ColorWeight[] {
  const map = new Map<string, ColorWeight>();
  for (const sample of samples) {
    if (sample.weight <= 0) continue;
    const key = sample.color.map((value) => Math.round(value)).join(',');
    const existing = map.get(key);
    if (existing) existing.weight += sample.weight;
    else map.set(key, { color: sample.color, weight: sample.weight });
  }
  return [...map.values()];
}

export function perceptualPalette(samples: ColorWeight[], count: number): RGB[] {
  const colors = histogram(samples);
  if (colors.length === 0) return [[128, 128, 128]];
  const target = Math.max(1, Math.min(count, colors.length));
  const centers: RGB[] = [];
  const totalWeight = colors.reduce((sum, item) => sum + item.weight, 0);
  let first = colors[0];
  for (const item of colors) if (item.weight > first.weight) first = item;
  centers.push(first.color);
  while (centers.length < target) {
    let best = colors[0];
    let bestScore = -1;
    for (const item of colors) {
      let nearest = Number.POSITIVE_INFINITY;
      for (const center of centers) nearest = Math.min(nearest, deltaEOklab(item.color, center));
      const score = nearest * (0.25 + 0.75 * Math.sqrt(item.weight / totalWeight));
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }
    centers.push(best.color);
  }
  const labs = centers.map(rgbToOklab);
  const sums = labs.map(() => [0, 0, 0, 0] as [number, number, number, number]);
  for (let iteration = 0; iteration < 18; iteration++) {
    for (const sum of sums) sum.fill(0);
    for (const item of colors) {
      const lab = rgbToOklab(item.color);
      let best = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (let i = 0; i < labs.length; i++) {
        const distance = (lab[0] - labs[i][0]) ** 2 + (lab[1] - labs[i][1]) ** 2 + (lab[2] - labs[i][2]) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = i;
        }
      }
      const sum = sums[best];
      sum[0] += lab[0] * item.weight;
      sum[1] += lab[1] * item.weight;
      sum[2] += lab[2] * item.weight;
      sum[3] += item.weight;
    }
    for (let i = 0; i < labs.length; i++) {
      if (sums[i][3] <= 0) continue;
      labs[i] = [sums[i][0] / sums[i][3], sums[i][1] / sums[i][3], sums[i][2] / sums[i][3]];
    }
  }
  const palette = labs.map(oklabToRgb);
  palette.sort((a, b) => luminance(a) - luminance(b));
  return palette;
}

export function nearestPaletteIndex(color: RGB, palette: RGB[]): number {
  const lab = rgbToOklab(color);
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < palette.length; i++) {
    const candidate = rgbToOklab(palette[i]);
    const distance = (lab[0] - candidate[0]) ** 2 + (lab[1] - candidate[1]) ** 2 + (lab[2] - candidate[2]) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  return best;
}

export function rgbToHex(color: RGB): string {
  return `#${color.map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`;
}

export function hexToRgb(value: string): RGB {
  return [
    parseInt(value.slice(1, 3), 16),
    parseInt(value.slice(3, 5), 16),
    parseInt(value.slice(5, 7), 16),
  ];
}
