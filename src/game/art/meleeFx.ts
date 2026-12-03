import Phaser from 'phaser';
import type { MeleeImpact, MeleeProfile } from '../data/melee';

const DEPTH = 42;

function fx(scene: Phaser.Scene, x: number, y: number, angle: number): Phaser.GameObjects.Graphics {
  return scene.add
    .graphics()
    .setPosition(x, y)
    .setRotation(angle)
    .setDepth(DEPTH)
    .setBlendMode(Phaser.BlendModes.ADD);
}

function spark(
  scene: Phaser.Scene,
  x: number,
  y: number,
  tint: number,
  angle: number,
  dist: number,
  size = 1,
  duration = 260,
): void {
  const img = scene.add
    .image(x, y, 'spark')
    .setDepth(DEPTH + 3)
    .setTint(tint)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setScale(size)
    .setAlpha(0.95)
    .setRotation(angle);
  scene.tweens.add({
    targets: img,
    x: x + Math.cos(angle) * dist,
    y: y + Math.sin(angle) * dist,
    alpha: 0,
    scale: size * 1.5,
    duration,
    ease: 'Quad.easeOut',
    onComplete: () => img.destroy(),
  });
}

function flash(scene: Phaser.Scene, x: number, y: number, tint: number, from: number, to: number, duration = 200): void {
  const img = scene.add
    .image(x, y, 'glow')
    .setDepth(DEPTH + 2)
    .setTint(tint)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setScale(from)
    .setAlpha(0.75);
  scene.tweens.add({ targets: img, scale: to, alpha: 0, duration, onComplete: () => img.destroy() });
}

function ring(
  scene: Phaser.Scene,
  x: number,
  y: number,
  tint: number,
  from: number,
  to: number,
  duration = 260,
  alpha = 0.8,
): void {
  const img = scene.add
    .image(x, y, 'telegraph-ring')
    .setDepth(DEPTH + 1)
    .setTint(tint)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setScale(from)
    .setAlpha(alpha);
  scene.tweens.add({ targets: img, scale: to, alpha: 0, duration, onComplete: () => img.destroy() });
}

function smoke(scene: Phaser.Scene, x: number, y: number, tint: number, scale = 0.3, duration = 320): void {
  const img = scene.add
    .image(x, y, 'smoke')
    .setDepth(DEPTH - 1)
    .setTint(tint)
    .setScale(scale)
    .setAlpha(0.4);
  scene.tweens.add({
    targets: img,
    y: y - 10,
    scale: scale * 1.8,
    alpha: 0,
    duration,
    onComplete: () => img.destroy(),
  });
}

function arcFx(
  scene: Phaser.Scene,
  p: MeleeProfile,
  x: number,
  y: number,
  angle: number,
  radius: number,
  width: number,
  color: number,
  alpha: number,
  duration: number,
  delay = 0,
  spin = 0,
): void {
  const g = fx(scene, x, y, angle);
  g.lineStyle(width, color, alpha);
  g.beginPath();
  g.arc(0, 0, radius, -p.arc / 2, p.arc / 2);
  g.strokePath();
  g.setAlpha(0.95);
  if (spin) g.setRotation(angle - spin);
  scene.tweens.add({
    targets: g,
    alpha: 0,
    scale: 1.1,
    rotation: angle + spin * 0.4,
    duration,
    delay,
    ease: 'Quad.easeOut',
    onComplete: () => g.destroy(),
  });
}

function star4(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  r: number,
  color: number,
  alpha = 0.95,
): void {
  g.lineStyle(r >= 8 ? 2.2 : 1.8, color, alpha);
  g.lineBetween(cx - r, cy, cx + r, cy);
  g.lineBetween(cx, cy - r, cx, cy + r);
  g.lineStyle(1.2, color, alpha * 0.6);
  g.lineBetween(cx - r * 0.55, cy - r * 0.55, cx + r * 0.55, cy + r * 0.55);
  g.lineBetween(cx + r * 0.55, cy - r * 0.55, cx - r * 0.55, cy + r * 0.55);
}

export function spawnMeleeFx(
  scene: Phaser.Scene,
  p: MeleeProfile,
  x: number,
  y: number,
  angle: number,
  range: number,
  combo: number,
): void {
  const third = combo >= 2;
  const mirror = combo % 2 === 0 ? 1 : -1;
  const dur = p.duration;
  const width = p.width * (third ? 1.25 : 1);
  const reach = range * (third ? 1.06 : 1);

  switch (p.shape) {
    case 'crescent': {
      if (p.variant === 1) {
        for (let i = 0; i < 3; i++) {
          const a0 = -p.arc / 2 + i * (p.arc / 3) + 0.05;
          const g = fx(scene, x, y, angle);
          g.lineStyle(width * (1.2 - i * 0.24), i === 1 ? p.color2 : p.color, 0.55 + i * 0.14);
          g.beginPath();
          g.arc(0, 0, reach * (0.84 + i * 0.05), a0, a0 + p.arc / 3 - 0.12);
          g.strokePath();
          g.setAlpha(0.95);
          scene.tweens.add({
            targets: g,
            alpha: 0,
            scale: 1.16,
            duration: dur,
            delay: i * 30,
            ease: 'Quad.easeOut',
            onComplete: () => g.destroy(),
          });
        }
        for (let i = 0; i < 6; i++) {
          const a = angle + (-0.5 + i * 0.2) * p.arc;
          spark(scene, x + Math.cos(a) * reach * 0.86, y + Math.sin(a) * reach * 0.86, 0xffb35a, a, 16, 0.85, dur * 0.8);
        }
        break;
      }
      if (p.variant === 2) {
        arcFx(scene, p, x, y, angle, reach * 0.88, Math.max(1, width * 0.7), p.color, 0.6, dur);
        const g = fx(scene, x, y, angle);
        for (let i = 0; i < 5; i++) {
          const a = -p.arc / 2 + ((i + 0.5) / 5) * p.arc;
          const r0 = reach * 0.88;
          const r1 = r0 + (i % 2 === 0 ? 11 : 7);
          g.lineStyle(1.4, p.color2, 0.9);
          g.lineBetween(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1);
          g.lineStyle(1, p.color, 0.7);
          g.lineBetween(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a + 0.05) * (r0 + 4), Math.sin(a + 0.05) * (r0 + 4));
        }
        g.setAlpha(0.95);
        scene.tweens.add({
          targets: g,
          alpha: 0,
          scale: 1.12,
          duration: dur,
          ease: 'Quad.easeOut',
          onComplete: () => g.destroy(),
        });
        break;
      }
      arcFx(scene, p, x, y, angle, reach * 0.9, width, p.color, 0.5, dur);
      arcFx(scene, p, x, y, angle, reach * 0.9 + 2, Math.max(1, width * 0.35), p.color2, 0.95, dur);
      for (let i = 0; i < 4; i++) {
        const a = angle + (-0.5 + i * 0.33) * p.arc;
        spark(scene, x + Math.cos(a) * reach * 0.9, y + Math.sin(a) * reach * 0.9, p.color2, a, 10, 0.8, dur * 0.7);
      }
      break;
    }
    case 'cross': {
      const g = fx(scene, x, y, angle);
      for (const side of [-1, 1]) {
        const tipY = side * reach * 0.42 * mirror;
        g.lineStyle(width, p.color, 0.55);
        g.lineBetween(4, 0, reach * 0.96, tipY);
        g.lineStyle(1.4, p.color2, 0.95);
        g.lineBetween(9, side * 2, reach * 0.9, tipY * 0.92);
      }
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.12,
        duration: dur,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
      if (p.variant === 1) {
        ring(scene, x, y, p.color2, 0.12, (reach * 1.7) / 96, dur, 0.55);
        const halo = fx(scene, x, y, angle);
        halo.lineStyle(1.4, p.color2, 0.85);
        const hx = reach * 0.8;
        halo.lineBetween(hx, -reach * 0.6, hx, reach * 0.6);
        halo.lineBetween(hx - reach * 0.34, -reach * 0.18, hx + reach * 0.34, -reach * 0.18);
        halo.setAlpha(0.9);
        scene.tweens.add({
          targets: halo,
          alpha: 0,
          scale: 1.22,
          duration: dur,
          delay: 30,
          ease: 'Quad.easeOut',
          onComplete: () => halo.destroy(),
        });
      }
      for (const side of [-1, 1]) {
        const a = angle + side * 0.4 * mirror;
        spark(scene, x + Math.cos(a) * reach * 0.85, y + Math.sin(a) * reach * 0.85, p.color2, a, 14, 0.9, dur * 0.7);
      }
      break;
    }
    case 'thrust': {
      const g = fx(scene, x, y, angle);
      g.lineStyle(width, p.color, 0.45);
      g.lineBetween(6, 0, reach * 1.02, 0);
      g.lineStyle(1.6, p.color2, 0.95);
      g.lineBetween(10, 0, reach * 1.12, 0);
      g.fillStyle(p.color2, 0.9);
      g.fillTriangle(reach * 1.18, 0, reach * 1.04, -4, reach * 1.04, 4);
      g.lineStyle(1, p.color, 0.55);
      g.lineBetween(reach * 0.35, -7, reach * 0.82, -10);
      g.lineBetween(reach * 0.35, 7, reach * 0.82, 10);
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scaleX: 1.16,
        duration: dur,
        ease: 'Cubic.easeOut',
        onComplete: () => g.destroy(),
      });
      spark(scene, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, p.color2, angle, 20, 1, dur);
      break;
    }
    case 'chain': {
      const g = fx(scene, x, y, angle);
      g.lineStyle(width, p.color, 0.65);
      const seg = p.arc / 4;
      for (let i = 0; i < 4; i++) {
        const a0 = -p.arc / 2 + i * seg + 0.04;
        g.beginPath();
        g.arc(0, 0, reach * (0.72 + i * 0.07), a0, a0 + seg - 0.1);
        g.strokePath();
        const joint = a0 + seg * 0.5;
        g.fillStyle(p.color2, 0.95);
        g.fillCircle(Math.cos(joint) * reach * (0.72 + i * 0.07), Math.sin(joint) * reach * (0.72 + i * 0.07), 2.2);
      }
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.08,
        rotation: angle + 0.24 * mirror,
        duration: dur,
        ease: 'Sine.easeOut',
        onComplete: () => g.destroy(),
      });
      break;
    }
    case 'slam': {
      const cx = x + Math.cos(angle) * reach * 0.58;
      const cy = y + Math.sin(angle) * reach * 0.58;
      if (p.variant === 1) {
        flash(scene, cx, cy, p.color2, 0.3, 1.0, dur * 0.65);
        ring(scene, cx, cy, p.color, 0.15, (reach * 2.8) / 96, dur * 1.1, 0.8);
        ring(scene, cx, cy, p.color2, 0.3, (reach * 1.8) / 96, dur, 0.5);
        const q = scene.add
          .graphics()
          .setPosition(cx, cy)
          .setDepth(DEPTH)
          .setBlendMode(Phaser.BlendModes.ADD);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + 0.2;
          q.lineStyle(i % 3 === 0 ? 2.4 : 1.2, i % 3 === 0 ? p.color2 : p.color, 0.85);
          q.beginPath();
          q.moveTo(Math.cos(a) * reach * 0.12, Math.sin(a) * reach * 0.12);
          for (let k = 1; k <= 3; k++) {
            const aa = a + (k % 2 === 0 ? 0.14 : -0.12);
            q.lineTo(Math.cos(aa) * reach * (0.18 + k * 0.17), Math.sin(aa) * reach * (0.18 + k * 0.17));
          }
          q.strokePath();
        }
        q.setAlpha(0.95);
        scene.tweens.add({
          targets: q,
          alpha: 0,
          scale: 1.18,
          duration: dur,
          ease: 'Quad.easeOut',
          onComplete: () => q.destroy(),
        });
        for (let i = 0; i < 4; i++) {
          const a = angle + (i / 4) * Math.PI * 2 + 0.4;
          smoke(scene, cx + Math.cos(a) * 14, cy + Math.sin(a) * 14, 0x8a7f70, 0.26, dur * 1.1);
        }
        break;
      }
      flash(scene, cx, cy, p.color, 0.25, 0.85, dur * 0.7);
      ring(scene, cx, cy, p.color2, 0.2, (reach * 2.5) / 96, dur, 0.85);
      const g = scene.add
        .graphics()
        .setPosition(cx, cy)
        .setDepth(DEPTH)
        .setBlendMode(Phaser.BlendModes.ADD);
      g.lineStyle(2.4, p.color, 0.8);
      g.strokeCircle(0, 0, reach * 0.42);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.lineStyle(i % 2 === 0 ? 2 : 1.2, i % 2 === 0 ? p.color2 : p.color, 0.85);
        g.lineBetween(Math.cos(a) * reach * 0.3, Math.sin(a) * reach * 0.3, Math.cos(a) * reach * 0.62, Math.sin(a) * reach * 0.62);
      }
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.3,
        duration: dur * 0.85,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
      for (let i = 0; i < 5; i++) {
        const a = angle + (i / 5) * Math.PI * 2;
        smoke(scene, cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, 0xb9a888, 0.22, dur);
      }
      break;
    }
    case 'cleave': {
      if (p.variant === 1) {
        arcFx(scene, p, x, y, angle - 0.2, reach * 0.92, width, p.color, 0.5, dur);
        arcFx(scene, p, x, y, angle + 0.24, reach * 0.84, Math.max(1.6, width * 0.62), p.color2, 0.9, dur, 45, -mirror * 0.2);
        const g = fx(scene, x, y, angle);
        for (let i = 0; i < 3; i++) {
          g.lineStyle(1.4, p.color2, 0.7);
          const a = (i - 1) * 0.16;
          g.lineBetween(Math.cos(a) * reach * 0.4, Math.sin(a) * reach * 0.4, Math.cos(a) * reach * 1.05, Math.sin(a) * reach * 1.05);
        }
        g.setAlpha(0.9);
        scene.tweens.add({
          targets: g,
          alpha: 0,
          scaleX: 1.2,
          duration: dur,
          delay: 55,
          ease: 'Cubic.easeOut',
          onComplete: () => g.destroy(),
        });
        spark(scene, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, p.color2, angle, 24, 1.1, dur);
        smoke(scene, x + Math.cos(angle) * reach * 0.7, y + Math.sin(angle) * reach * 0.7, 0x8a7f70, 0.24, dur);
        break;
      }
      for (let i = 0; i < 3; i++) {
        arcFx(
          scene,
          p,
          x,
          y,
          angle,
          reach * (0.68 + i * 0.14),
          Math.max(1.5, width * (0.9 - i * 0.22)),
          i === 2 ? p.color2 : p.color,
          i === 2 ? 0.9 : 0.42,
          dur,
          i * 28,
          mirror * 0.16,
        );
      }
      const a = angle + mirror * 0.3;
      smoke(scene, x + Math.cos(a) * reach * 0.8, y + Math.sin(a) * reach * 0.8 + 8, 0xb9a888, 0.2, dur);
      break;
    }
    case 'shield': {
      const g = fx(scene, x, y, angle);
      const w = reach * 0.52;
      const h = reach * 0.44;
      g.fillStyle(p.color, 0.22);
      g.fillRoundedRect(reach * 0.3, -h / 2, w, h, 8);
      g.lineStyle(3, p.color, 0.9);
      g.strokeRoundedRect(reach * 0.3, -h / 2, w, h, 8);
      g.lineStyle(1, p.color2, 0.9);
      g.strokeRoundedRect(reach * 0.34, -h / 2 + 4, w - 8, h - 8, 6);
      for (const sy of [-1, 1]) {
        for (const sx of [0.42, 0.7]) {
          g.fillStyle(p.color2, 0.9);
          g.fillCircle(reach * sx, (sy * h) / 2.8, 1.8);
        }
      }
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.12,
        duration: dur,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
      flash(scene, x + Math.cos(angle) * reach * 0.6, y + Math.sin(angle) * reach * 0.6, p.color2, 0.18, 0.48, dur * 0.6);
      break;
    }
    case 'throw': {
      const g = fx(scene, x, y, angle);
      g.lineStyle(2, p.color, 0.75);
      g.beginPath();
      g.arc(0, 0, reach * 0.32, 0, Math.PI * 2);
      g.strokePath();
      g.lineStyle(1.2, p.color2, 0.9);
      g.beginPath();
      g.arc(0, 0, reach * 0.22, Math.PI * 0.2, Math.PI * 1.1);
      g.strokePath();
      g.setAlpha(0.9);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.7,
        rotation: angle + Math.PI * 2,
        duration: 300,
        ease: 'Cubic.easeOut',
        onComplete: () => g.destroy(),
      });
      break;
    }
    case 'wave': {
      if (p.variant === 1) {
        for (let i = 0; i < 2; i++) {
          const radius = reach * (0.62 + i * 0.24);
          const g = fx(scene, x, y, angle);
          g.lineStyle(Math.max(2.4, width - i * 1.5), i ? p.color2 : p.color, 0.9 - i * 0.2);
          g.beginPath();
          g.arc(0, 0, radius, -p.arc / 2, p.arc / 2);
          g.strokePath();
          for (let k = 0; k < 7; k++) {
            const a = -p.arc / 2 + ((k + 0.5) / 7) * p.arc;
            g.fillStyle(p.color2, 0.8);
            g.fillTriangle(
              Math.cos(a) * radius - Math.sin(a) * 5,
              Math.sin(a) * radius + Math.cos(a) * 5,
              Math.cos(a) * radius + Math.sin(a) * 5,
              Math.sin(a) * radius - Math.cos(a) * 5,
              Math.cos(a) * (radius + 9),
              Math.sin(a) * (radius + 9),
            );
          }
          g.setAlpha(0.95);
          scene.tweens.add({
            targets: g,
            alpha: 0,
            scale: 1.2,
            duration: dur,
            delay: i * 70,
            ease: 'Quad.easeOut',
            onComplete: () => g.destroy(),
          });
        }
        for (let i = 0; i < 6; i++) {
          const a = angle + (-0.55 + i * 0.22) * p.arc;
          spark(scene, x + Math.cos(a) * reach * 0.95, y + Math.sin(a) * reach * 0.95, p.color2, a + 0.3 * mirror, 22, 0.9, dur);
        }
        break;
      }
      for (let i = 0; i < 3; i++) {
        const g = fx(scene, x, y, angle);
        const radius = reach * (0.56 + i * 0.19);
        g.lineStyle(Math.max(2, width - i * 1.3), i === 1 ? p.color2 : p.color, 0.8 - i * 0.16);
        g.beginPath();
        g.arc(0, 0, radius, -p.arc / 2, p.arc / 2);
        g.strokePath();
        g.setAlpha(0.9);
        scene.tweens.add({
          targets: g,
          alpha: 0,
          scale: 1.18,
          duration: dur,
          delay: i * 55,
          ease: 'Quad.easeOut',
          onComplete: () => g.destroy(),
        });
      }
      for (let i = 0; i < 5; i++) {
        const a = angle + (-0.5 + i * 0.25) * p.arc;
        spark(scene, x + Math.cos(a) * reach * 0.9, y + Math.sin(a) * reach * 0.9, p.color2, a, 16, 0.9, dur);
      }
      break;
    }
    case 'echo': {
      const echoes = p.echoes ?? 3;
      for (let i = 0; i < echoes; i++) {
        const off = (i - (echoes - 1) / 2) * 0.16;
        const g = fx(scene, x, y, angle + off);
        g.lineStyle(Math.max(1.4, width - i * 0.5), i === echoes - 1 ? p.color2 : p.color, 0.8 - i * 0.18);
        g.beginPath();
        g.arc(0, 0, reach * (0.88 + i * 0.04), -p.arc / 2, p.arc / 2);
        g.strokePath();
        g.setAlpha(0.85);
        scene.tweens.add({
          targets: g,
          alpha: 0,
          scale: 1.14,
          duration: dur,
          delay: i * 42,
          ease: 'Quad.easeOut',
          onComplete: () => g.destroy(),
        });
      }
      const clock = fx(scene, x, y, 0);
      clock.lineStyle(1.4, p.color2, 0.7);
      clock.strokeCircle(0, 0, 11);
      clock.lineBetween(0, 0, 0, -10);
      clock.lineBetween(0, 0, 7, 3);
      clock.setAlpha(0.9);
      scene.tweens.add({ targets: clock, alpha: 0, scale: 1.8, duration: dur * 1.2, onComplete: () => clock.destroy() });
      break;
    }
    case 'rift': {
      for (let layer = 0; layer < 2; layer++) {
        const g = fx(scene, x, y, angle);
        g.lineStyle(layer === 0 ? width + 4 : 2, layer === 0 ? p.color2 : p.color, layer === 0 ? 0.7 : 1);
        g.beginPath();
        const steps = 5;
        for (let i = 0; i <= steps; i++) {
          const rx = reach * (0.22 + (i / steps) * 0.9);
          const ry = (i % 2 === 0 ? -1 : 1) * (layer === 0 ? 7 : 13) * mirror * (i === 0 || i === steps ? 0.3 : 1);
          if (i === 0) g.moveTo(rx, ry);
          else g.lineTo(rx, ry);
        }
        g.strokePath();
        g.setAlpha(layer === 0 ? 0.6 : 0.95);
        scene.tweens.add({
          targets: g,
          alpha: 0,
          scaleY: 1.45,
          duration: dur,
          delay: layer * 35,
          ease: 'Quad.easeOut',
          onComplete: () => g.destroy(),
        });
      }
      for (let i = 0; i < 6; i++) {
        const a = angle + (i - 2.5) * 0.24;
        spark(scene, x + Math.cos(a) * reach * 0.8, y + Math.sin(a) * reach * 0.8, 0xb44cff, a, 22, 1, dur);
      }
      break;
    }
    case 'judge': {
      arcFx(scene, p, x, y, angle, reach * 0.9, width, p.color, 0.6, dur);
      const g = fx(scene, x, y, angle);
      const crossX = reach * 0.72;
      g.lineStyle(2.2, p.color2, 0.95);
      g.lineBetween(crossX, -reach * 0.48, crossX, reach * 0.48);
      g.lineBetween(crossX - reach * 0.24, -reach * 0.12, crossX + reach * 0.24, -reach * 0.12);
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.16,
        duration: dur,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
      flash(scene, x + Math.cos(angle) * reach * 0.62, y + Math.sin(angle) * reach * 0.62, p.color, 0.3, 0.9, dur * 0.8);
      for (let i = 0; i < 5; i++) {
        const a = angle + (i - 2) * 0.28;
        spark(scene, x + Math.cos(a) * reach * 0.9, y + Math.sin(a) * reach * 0.9, p.color2, a, 14, 0.9, dur);
      }
      break;
    }
    case 'star': {
      arcFx(scene, p, x, y, angle, reach * 0.9, Math.max(2, width * 0.7), p.color, 0.45, dur);
      const g = fx(scene, x, y, angle);
      for (let i = 0; i < 5; i++) {
        const a = -p.arc / 2 + (i / 4) * p.arc;
        const sx = Math.cos(a) * reach * (0.58 + i * 0.086);
        const sy = Math.sin(a) * reach * (0.58 + i * 0.086);
        star4(g, sx, sy, i === 4 ? 10 : 6, i === 4 ? p.color2 : p.color, 0.95);
      }
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.2,
        rotation: angle + 0.2 * mirror,
        duration: dur,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
      for (let i = 0; i < 7; i++) {
        const a = angle + (i - 3) * 0.24;
        spark(scene, x + Math.cos(a) * reach * 0.8, y + Math.sin(a) * reach * 0.8, i % 2 ? 0xffffff : p.color, a, 18, 0.8, dur);
      }
      break;
    }
    case 'fang': {
      if (p.variant === 1) {
        const g = fx(scene, x, y, angle);
        for (let i = -2; i <= 2; i++) {
          g.lineStyle(i === 0 ? 2.2 : 1.2, i === 0 ? p.color2 : p.color, i === 0 ? 0.95 : 0.6);
          const r0 = reach * 0.3;
          const r1 = reach * (0.86 + Math.abs(i) * 0.04);
          const off = i * 5.5;
          g.lineBetween(r0, off * 0.4, r1, off);
        }
        g.setAlpha(0.95);
        scene.tweens.add({
          targets: g,
          alpha: 0,
          scale: 1.14,
          duration: dur,
          ease: 'Quad.easeOut',
          onComplete: () => g.destroy(),
        });
        for (let i = 0; i < 3; i++) {
          const a = angle + (i - 1) * 0.3;
          const bx = x + Math.cos(a) * reach * 0.86;
          const by = y + Math.sin(a) * reach * 0.86;
          const hex = scene.add
            .graphics()
            .setPosition(bx, by)
            .setDepth(DEPTH + 2)
            .setBlendMode(Phaser.BlendModes.ADD);
          hex.fillStyle(i === 1 ? p.color2 : p.color, 0.85);
          const pts: Phaser.Types.Math.Vector2Like[] = [];
          for (let k = 0; k < 6; k++) {
            const ha = (k / 6) * Math.PI * 2;
            pts.push({ x: Math.cos(ha) * 4, y: Math.sin(ha) * 4 });
          }
          hex.fillPoints(pts, true);
          scene.tweens.add({
            targets: hex,
            x: bx + Math.cos(a + 0.6) * 14,
            y: by + Math.sin(a + 0.6) * 14,
            alpha: 0,
            scale: 1.6,
            duration: dur * 1.4,
            delay: i * 25,
            onComplete: () => hex.destroy(),
          });
        }
        break;
      }
      const g = fx(scene, x, y, angle);
      for (let i = -1; i <= 1; i++) {
        g.lineStyle(width, i === 0 ? p.color2 : p.color, i === 0 ? 0.95 : 0.6);
        g.lineBetween(reach * 0.3, i * 9, reach * 0.94, i * 17);
      }
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.1,
        duration: dur,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
      for (let i = -1; i <= 1; i++) {
        const px = x + Math.cos(angle) * reach * 0.94 - Math.sin(angle) * i * 17;
        const py = y + Math.sin(angle) * reach * 0.94 + Math.cos(angle) * i * 17;
        smoke(scene, px, py, 0x6f9a48, 0.14, dur * 0.8);
      }
      break;
    }
    case 'gear': {
      const cx = x + Math.cos(angle) * reach * 0.48;
      const cy = y + Math.sin(angle) * reach * 0.48;
      const g = scene.add
        .graphics()
        .setPosition(cx, cy)
        .setDepth(DEPTH)
        .setBlendMode(Phaser.BlendModes.ADD);
      const r = reach * 0.46;
      g.lineStyle(2.4, p.color, 0.9);
      g.strokeCircle(0, 0, r);
      g.lineStyle(1.2, p.color2, 0.8);
      g.strokeCircle(0, 0, r * 0.55);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillStyle(p.color, 0.9);
        g.fillRect(Math.cos(a) * (r + 2) - 2, Math.sin(a) * (r + 2) - 2, 4, 4);
      }
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.35,
        rotation: Math.PI * 1.1 * mirror,
        duration: dur,
        ease: 'Cubic.easeOut',
        onComplete: () => g.destroy(),
      });
      for (let i = 0; i < 6; i++) {
        const a = angle + (i / 6) * Math.PI * 2;
        spark(scene, cx + Math.cos(a) * r, cy + Math.sin(a) * r, p.color2, a, 18, 0.9, dur);
      }
      break;
    }
    case 'twin': {
      for (const side of [-1, 1]) {
        const g = fx(scene, x, y, angle + side * 0.07);
        g.lineStyle(width, p.color, 0.6);
        g.beginPath();
        g.arc(0, 0, reach * 0.84, -p.arc * 0.34 + side * 0.14, p.arc * 0.34 + side * 0.14);
        g.strokePath();
        g.lineStyle(1.5, p.color2, 0.95);
        g.beginPath();
        g.arc(0, 0, reach * 0.84 + side * 3, -p.arc * 0.28 + side * 0.14, p.arc * 0.3 + side * 0.14);
        g.strokePath();
        g.setAlpha(0.95);
        scene.tweens.add({
          targets: g,
          alpha: 0,
          scale: 1.12,
          rotation: angle + side * 0.42 * mirror,
          duration: dur,
          ease: 'Quad.easeOut',
          onComplete: () => g.destroy(),
        });
      }
      const c = fx(scene, x, y, angle);
      c.lineStyle(1.6, p.color2, 0.9);
      c.lineBetween(reach * 0.32, -9, reach * 0.92, 9);
      c.lineBetween(reach * 0.32, 9, reach * 0.92, -9);
      c.setAlpha(0.9);
      scene.tweens.add({
        targets: c,
        alpha: 0,
        scaleX: 1.16,
        duration: dur,
        ease: 'Cubic.easeOut',
        onComplete: () => c.destroy(),
      });
      for (const side of [-1, 1]) {
        const a = angle + side * 0.32;
        spark(scene, x + Math.cos(a) * reach * 0.82, y + Math.sin(a) * reach * 0.82, p.color2, a, 14, 0.85, dur * 0.8);
      }
      break;
    }
    case 'doom': {
      const cx = x + Math.cos(angle) * reach * 0.62;
      const cy = y + Math.sin(angle) * reach * 0.62;
      const core = scene.add.circle(cx, cy, 15, p.color2, 0.92).setDepth(DEPTH).setScale(1.7);
      scene.tweens.add({
        targets: core,
        scale: 0.12,
        alpha: 0.35,
        duration: dur * 0.8,
        ease: 'Cubic.easeIn',
        onComplete: () => core.destroy(),
      });
      ring(scene, cx, cy, p.color, 0.55, 0.05, dur, 0.9);
      ring(scene, cx, cy, 0xffffff, 0.36, 0.02, dur * 0.95, 0.65);
      const g = scene.add
        .graphics()
        .setPosition(cx, cy)
        .setDepth(DEPTH)
        .setBlendMode(Phaser.BlendModes.ADD);
      for (let i = 0; i < 3; i++) {
        const a0 = (i / 3) * Math.PI * 2;
        g.lineStyle(2, i === 1 ? 0xffffff : p.color, 0.8);
        g.beginPath();
        g.arc(0, 0, 15 + i * 6, a0, a0 + Math.PI * 0.6);
        g.strokePath();
      }
      g.lineStyle(1.4, p.color, 0.7);
      g.strokeCircle(0, 0, 28);
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.35,
        rotation: angle + 2.6 * mirror,
        duration: dur,
        ease: 'Cubic.easeOut',
        onComplete: () => g.destroy(),
      });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const img = scene.add
          .image(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, 'spark')
          .setDepth(DEPTH + 3)
          .setTint(p.color)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.1)
          .setRotation(a)
          .setAlpha(0.9);
        scene.tweens.add({
          targets: img,
          x: cx,
          y: cy,
          alpha: 0,
          duration: 230,
          ease: 'Quad.easeIn',
          onComplete: () => img.destroy(),
        });
      }
      break;
    }
    case 'skyfall': {
      const g = fx(scene, x, y, angle);
      g.lineStyle(width, p.color, 0.4);
      g.beginPath();
      g.arc(0, 0, reach * 0.95, -p.arc / 2, p.arc / 2);
      g.strokePath();
      g.lineStyle(1.6, p.color2, 0.95);
      g.beginPath();
      g.arc(0, 0, reach * 0.95 + 3, -p.arc * 0.42, p.arc * 0.42);
      g.strokePath();
      g.setAlpha(0.95);
      scene.tweens.add({
        targets: g,
        alpha: 0,
        scale: 1.08,
        duration: dur,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy(),
      });
      for (let i = 0; i < 3; i++) {
        const px = x + Math.cos(angle) * reach * (0.52 + i * 0.26);
        const py = y + Math.sin(angle) * reach * (0.52 + i * 0.26);
        const pillar = scene.add
          .graphics()
          .setPosition(px, py)
          .setDepth(DEPTH + 1)
          .setBlendMode(Phaser.BlendModes.ADD);
        pillar.lineStyle(2.6 - i * 0.5, i === 1 ? p.color2 : p.color, 0.9);
        pillar.lineBetween(0, -120, 0, 4);
        pillar.lineStyle(1, 0xffffff, 0.85);
        pillar.lineBetween(0, -100, 0, 2);
        pillar.fillStyle(p.color2, 0.95);
        pillar.fillTriangle(-5, 4, 5, 4, 0, 13);
        pillar.setAlpha(0.9).setScale(1, 0.15);
        scene.tweens.add({
          targets: pillar,
          scaleY: 1,
          duration: dur * 0.4,
          delay: i * 45,
          ease: 'Cubic.easeOut',
          onComplete: () => {
            scene.tweens.add({ targets: pillar, alpha: 0, duration: dur * 0.6, onComplete: () => pillar.destroy() });
          },
        });
        flash(scene, px, py + 6, p.color, 0.12, 0.34, dur * 0.5);
      }
      break;
    }
    case 'bloom': {
      const cx = x + Math.cos(angle) * reach * 0.66;
      const cy = y + Math.sin(angle) * reach * 0.66;
      for (let i = 0; i < 3; i++) {
        const g = scene.add
          .graphics()
          .setPosition(cx, cy)
          .setRotation(angle + (i * Math.PI) / 3)
          .setDepth(DEPTH)
          .setBlendMode(Phaser.BlendModes.ADD);
        g.lineStyle(i === 1 ? 1.8 : 1.3, i === 1 ? p.color2 : p.color, 0.85);
        g.strokeEllipse(0, 0, reach * 1.3, reach * 0.42);
        g.setAlpha(0.9).setScale(0.4);
        scene.tweens.add({
          targets: g,
          scale: 1.15,
          alpha: 0,
          rotation: angle + (i * Math.PI) / 3 + 0.55 * mirror,
          duration: dur + i * 40,
          ease: 'Quad.easeOut',
          onComplete: () => g.destroy(),
        });
      }
      flash(scene, cx, cy, 0xd8ffe8, 0.14, 0.5, dur * 0.6);
      const core = scene.add
        .graphics()
        .setPosition(cx, cy)
        .setDepth(DEPTH + 2)
        .setBlendMode(Phaser.BlendModes.ADD);
      star4(core, 0, 0, 9, 0xffffff, 0.95);
      core.setAlpha(0.95);
      scene.tweens.add({ targets: core, alpha: 0, scale: 1.8, duration: dur, onComplete: () => core.destroy() });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        spark(scene, cx, cy, i % 2 ? p.color : p.color2, a, 20, 0.8, dur);
      }
      break;
    }
  }
}

export function spawnMeleeImpact(
  scene: Phaser.Scene,
  impact: MeleeImpact,
  x: number,
  y: number,
  angle: number,
  p: MeleeProfile,
  scale = 1,
): void {
  switch (impact) {
    case 'spark': {
      flash(scene, x, y, p.color2, 0.1 * scale, 0.3 * scale, 150);
      for (let i = 0; i < 5; i++) {
        const a = angle + (i - 2) * 0.34;
        spark(scene, x, y, i % 2 ? 0xffffff : p.color2, a, 18 * scale, 0.9 * scale, 220);
      }
      break;
    }
    case 'fire': {
      flash(scene, x, y, 0xff8a3a, 0.18 * scale, 0.55 * scale, 220);
      for (let i = 0; i < 8; i++) {
        const a = angle + (i / 8) * Math.PI * 2;
        spark(scene, x, y, i % 2 ? 0xffd06a : 0xff6a2a, a, 20 * scale, 1.1 * scale, 280);
      }
      smoke(scene, x, y - 4, 0x4a3a2a, 0.22 * scale, 340);
      break;
    }
    case 'ice': {
      ring(scene, x, y, 0x9fe8ff, 0.1, 0.34 * scale, 220, 0.8);
      flash(scene, x, y, 0xd8f8ff, 0.14 * scale, 0.4 * scale, 180);
      for (let i = 0; i < 6; i++) {
        const a = angle + (i / 6) * Math.PI * 2 + 0.2;
        const img = scene.add
          .image(x, y, 'spark')
          .setDepth(DEPTH + 3)
          .setTint(0x9fe8ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.4 * scale, 0.6 * scale)
          .setRotation(a)
          .setAlpha(0.9);
        scene.tweens.add({
          targets: img,
          x: x + Math.cos(a) * 20 * scale,
          y: y + Math.sin(a) * 20 * scale,
          alpha: 0,
          duration: 260,
          onComplete: () => img.destroy(),
        });
      }
      break;
    }
    case 'poison': {
      flash(scene, x, y, 0x8fe15b, 0.14 * scale, 0.42 * scale, 220);
      for (let i = 0; i < 6; i++) {
        const a = angle + (i / 6) * Math.PI * 2;
        const bubble = scene.add
          .image(x, y, 'glow')
          .setDepth(DEPTH + 2)
          .setTint(0x9be06a)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.05 * scale)
          .setAlpha(0.6);
        scene.tweens.add({
          targets: bubble,
          x: x + Math.cos(a) * 18 * scale,
          y: y + Math.sin(a) * 18 * scale,
          scale: 0.12 * scale,
          alpha: 0,
          duration: 330,
          onComplete: () => bubble.destroy(),
        });
      }
      smoke(scene, x, y, 0x6f9a48, 0.2 * scale, 380);
      break;
    }
    case 'shock': {
      flash(scene, x, y, 0xfff0a0, 0.2 * scale, 0.55 * scale, 140);
      const g = scene.add
        .graphics()
        .setPosition(x, y)
        .setDepth(DEPTH + 4)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.95);
      for (let b = 0; b < 4; b++) {
        const a = angle + (b / 4) * Math.PI * 2;
        g.lineStyle(b % 2 ? 2 : 1.2, b % 2 ? 0xffe36b : 0xffffff, 0.9);
        g.beginPath();
        g.moveTo(0, 0);
        for (let k = 1; k <= 3; k++) {
          const aa = a + (k % 2 === 0 ? 0.28 : -0.28);
          g.lineTo(Math.cos(aa) * k * 7 * scale, Math.sin(aa) * k * 7 * scale);
        }
        g.strokePath();
      }
      scene.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
      break;
    }
    case 'holy': {
      flash(scene, x, y, 0xfff4c8, 0.2 * scale, 0.7 * scale, 240);
      ring(scene, x, y, 0xffe8a0, 0.08, 0.38 * scale, 260, 0.85);
      const g = scene.add
        .graphics()
        .setPosition(x, y)
        .setDepth(DEPTH + 4)
        .setBlendMode(Phaser.BlendModes.ADD);
      g.lineStyle(2.4, 0xfffbe0, 0.95);
      g.lineBetween(0, -22 * scale, 0, 22 * scale);
      g.lineBetween(-12 * scale, -5 * scale, 12 * scale, -5 * scale);
      g.setAlpha(0.95);
      scene.tweens.add({ targets: g, alpha: 0, scale: 1.4, duration: 300, onComplete: () => g.destroy() });
      for (let i = 0; i < 6; i++) {
        const a = angle + (i / 6) * Math.PI * 2;
        spark(scene, x, y, 0xfff0b0, a, 22 * scale, 0.9, 320);
      }
      break;
    }
    case 'void': {
      flash(scene, x, y, 0x6a2ab0, 0.5 * scale, 0.16 * scale, 260);
      ring(scene, x, y, 0xb44cff, 0.55 * scale, 0.08, 300, 0.9);
      for (let i = 0; i < 7; i++) {
        const a = angle + (i / 7) * Math.PI * 2;
        const img = scene.add
          .image(x + Math.cos(a) * 24 * scale, y + Math.sin(a) * 24 * scale, 'spark')
          .setDepth(DEPTH + 3)
          .setTint(0x8a5cff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.1)
          .setRotation(a)
          .setAlpha(0.9);
        scene.tweens.add({
          targets: img,
          x,
          y,
          alpha: 0,
          duration: 240,
          ease: 'Quad.easeIn',
          onComplete: () => img.destroy(),
        });
      }
      break;
    }
    case 'time': {
      ring(scene, x, y, 0x72e3c2, 0.1, 0.36 * scale, 280, 0.85);
      flash(scene, x, y, 0xd8fff4, 0.14 * scale, 0.4 * scale, 200);
      for (let i = 0; i < 4; i++) {
        const a = angle + (i - 1.5) * 0.3;
        const img = scene.add
          .image(x, y, 'spark')
          .setDepth(DEPTH + 3)
          .setTint(0x72e3c2)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(2.4 * scale, 0.8 * scale)
          .setRotation(a)
          .setAlpha(0.75);
        scene.tweens.add({
          targets: img,
          x: x + Math.cos(a) * 26 * scale,
          y: y + Math.sin(a) * 26 * scale,
          alpha: 0,
          duration: 300,
          delay: i * 28,
          onComplete: () => img.destroy(),
        });
      }
      break;
    }
    case 'star': {
      const g = scene.add
        .graphics()
        .setPosition(x, y)
        .setDepth(DEPTH + 4)
        .setBlendMode(Phaser.BlendModes.ADD);
      star4(g, 0, 0, 12 * scale, 0xffffff, 0.95);
      star4(g, -8 * scale, 6 * scale, 5 * scale, 0xc9a8ff, 0.85);
      star4(g, 7 * scale, -7 * scale, 4 * scale, 0xffffff, 0.85);
      g.setAlpha(0.95);
      scene.tweens.add({ targets: g, alpha: 0, scale: 1.6, duration: 300, onComplete: () => g.destroy() });
      for (let i = 0; i < 5; i++) {
        const a = angle + (i / 5) * Math.PI * 2;
        spark(scene, x, y, i % 2 ? 0xffffff : 0xc9a8ff, a, 20 * scale, 0.8, 280);
      }
      break;
    }
    case 'tide': {
      ring(scene, x, y, 0x6ac8ff, 0.1, 0.42 * scale, 300, 0.8);
      flash(scene, x, y, 0xc8f4ff, 0.12 * scale, 0.36 * scale, 180);
      const g = scene.add
        .graphics()
        .setPosition(x, y)
        .setDepth(DEPTH + 3)
        .setBlendMode(Phaser.BlendModes.ADD);
      for (let i = 0; i < 3; i++) {
        g.lineStyle(1.6, i === 1 ? 0xffffff : 0x6ac8ff, 0.8);
        g.beginPath();
        g.arc(0, 0, (10 + i * 8) * scale, angle - 1.1, angle + 1.1);
        g.strokePath();
      }
      g.setAlpha(0.9);
      scene.tweens.add({ targets: g, alpha: 0, scale: 1.5, duration: 340, onComplete: () => g.destroy() });
      for (let i = 0; i < 5; i++) {
        const a = angle + (i - 2) * 0.4;
        spark(scene, x, y, 0xc8f4ff, a, 22 * scale, 0.8, 300);
      }
      break;
    }
  }
}