import Phaser from 'phaser';

export const UI = {
  void: 0x04060a,
  ink: 0x080b10,
  panel: 0x0e1118,
  panelDeep: 0x07090d,
  plate: 0x171b24,
  line: 0x5d5a86,
  lineBright: 0x9a7dff,
  lineDark: 0x333149,
  pale: 0xe6e8e3,
  paleDim: 0xa7adb0,
  paleFaint: 0x6f777d,
  cyan: 0x63d8c8,
  violet: 0x9a7dff,
  violetDeep: 0x6d52c9,
  ember: 0xd07a3f,
  moss: 0x6f8a57,
  red: 0xc45446,
  redDeep: 0x6e241f,
  shield: 0x74c7d6,
  energy: 0xa98bff,
  gold: 0xd9b26a,
  white: 0xf4f6f2,
} as const;

export const TXT = {
  bone: '#e7e9e4',
  dim: '#aab0b2',
  faint: '#707880',
  rift: '#a98bff',
  riftSoft: '#8f83b8',
  cyan: '#7fe4d5',
  ember: '#e4a06a',
  gold: '#d9b26a',
  red: '#e08577',
  moss: '#9ab27f',
  white: '#f4f6f2',
} as const;

function platePath(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
): void {
  g.beginPath();
  g.moveTo(x + cut, y);
  g.lineTo(x + w - cut, y);
  g.lineTo(x + w, y + cut);
  g.lineTo(x + w, y + h - cut);
  g.lineTo(x + w - cut, y + h);
  g.lineTo(x + cut, y + h);
  g.lineTo(x, y + h - cut);
  g.lineTo(x, y + cut);
  g.closePath();
}

export interface PlateOptions {
  cut?: number;
  fill?: number;
  fillAlpha?: number;
  stroke?: number;
  strokeAlpha?: number;
  line?: number;
  inner?: boolean;
}

export function plate(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  options: PlateOptions = {},
): void {
  const cut = options.cut ?? 10;
  const fill = options.fill ?? UI.panel;
  const fillAlpha = options.fillAlpha ?? 0.94;
  const stroke = options.stroke ?? UI.line;
  const strokeAlpha = options.strokeAlpha ?? 0.62;
  const line = options.line ?? 1.2;

  platePath(g, x, y, w, h, cut);
  g.fillStyle(fill, fillAlpha);
  g.fillPath();
  g.lineStyle(line, stroke, strokeAlpha);
  g.strokePath();

  if (options.inner !== false) {
    g.lineStyle(1, stroke, 0.16);
    platePath(g, x + 4, y + 4, w - 8, h - 8, Math.max(3, cut - 3));
    g.strokePath();
  }
}

export function cornerTicks(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  len = 9,
  color: number = UI.line,
  alpha = 0.75,
): void {
  g.lineStyle(1.5, color, alpha);
  g.lineBetween(x, y + len, x, y);
  g.lineBetween(x, y, x + len, y);
  g.lineBetween(x + w - len, y, x + w, y);
  g.lineBetween(x + w, y, x + w, y + len);
  g.lineBetween(x + w, y + h - len, x + w, y + h);
  g.lineBetween(x + w - len, y + h, x + w, y + h);
  g.lineBetween(x + len, y + h, x, y + h);
  g.lineBetween(x, y + h, x, y + h - len);
}

export function rivets(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  inset = 8,
  color: number = UI.lineBright,
  alpha = 0.65,
): void {
  g.fillStyle(color, alpha);
  for (const [cx, cy] of [
    [x + inset, y + inset],
    [x + w - inset, y + inset],
    [x + inset, y + h - inset],
    [x + w - inset, y + h - inset],
  ]) {
    g.fillCircle(cx, cy, 1.4);
  }
}

export function riftSeam(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 0.4,
): void {
  const x1 = x + w * 0.68;
  const x2 = x + w * 0.34;
  const midX = x + w * 0.56;
  g.lineStyle(7, UI.lineBright, alpha * 0.08);
  g.lineBetween(x1, y + 6, midX, y + h * 0.46);
  g.lineBetween(midX, y + h * 0.46, x2, y + h - 6);
  g.lineStyle(1.5, UI.lineBright, alpha);
  g.lineBetween(x1, y + 6, midX, y + h * 0.46);
  g.lineBetween(midX, y + h * 0.46, x2, y + h - 6);
  g.lineStyle(1, UI.cyan, alpha * 0.8);
  g.lineBetween(x1 - 3, y + 10, midX - 2, y + h * 0.44);
  g.fillStyle(UI.pale, alpha * 0.8);
  g.fillCircle(midX, y + h * 0.46, 1.3);
}