import type Phaser from 'phaser';
import { makeSmoothTexture } from '../art/pixel';

export function ensureSkillTextures(scene: Phaser.Scene): void {
  makeSmoothTexture(scene, 'skill-wave', 48, 28, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(-4, 0, 17, -1.08, 1.08);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-4, 0, 17, -1.08, 1.08);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-4, 0, 17, -1.02, 1.02);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    for (const y of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(-18, y);
      ctx.lineTo(-2, y * 0.35);
      ctx.stroke();
    }
  });

  makeSmoothTexture(scene, 'skill-orb', 24, 24, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.32, 'rgba(255,255,255,0.92)');
    gradient.addColorStop(0.7, 'rgba(255,255,255,0.32)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });

  makeSmoothTexture(scene, 'skill-rune', 120, 120, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(cx, cy, 54, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = i % 3 === 0 ? 3 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * 38, cy + Math.sin(angle) * 38);
      ctx.lineTo(cx + Math.cos(angle) * 48, cy + Math.sin(angle) * 48);
      ctx.stroke();
    }
  });

  makeSmoothTexture(scene, 'skill-wind', 72, 48, (ctx, w, h) => {
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.65 - i * 0.12})`;
      ctx.lineWidth = 3 - i * 0.4;
      ctx.beginPath();
      ctx.moveTo(6, 12 + i * 8);
      ctx.bezierCurveTo(w * 0.35, 4 + i * 9, w * 0.55, 28 + i * 5, w - 6, 12 + i * 8);
      ctx.stroke();
    }
  });
}