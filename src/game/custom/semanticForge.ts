import type { AccessoryBlueprint, CharacterBlueprint, MaterialRamp } from './characterBlueprint';
import { compileCharacterScene, sceneToGeometry, type CharacterScene } from './characterScene';
import { addSelectiveOutlines, AVATAR_H, AVATAR_W, cleanSurface, MATERIAL, MASTER_H, MASTER_W, PixelSurface, type IndexedSprite, type PixelBox, type PixelPoint } from './avatarRaster';
import { clamp, luminance, mixRgb, type RGB } from './pixelColor';

export interface SemanticForgeSettings {
  colors: number;
  outline: boolean;
}

export interface SemanticForgeOutput {
  master: IndexedSprite;
  runtime: IndexedSprite;
}

type RenderLod = 'master' | 'runtime';

interface Geometry {
  cx: number;
  headTop: number;
  headW: number;
  headH: number;
  headBottom: number;
  faceTop: number;
  faceW: number;
  faceH: number;
  bodyTop: number;
  waistY: number;
  hipY: number;
  bottomY: number;
  shoulderW: number;
  waistW: number;
  hipW: number;
}

const point = (x: number, y: number): PixelPoint => ({ x, y });
const scenePixel = (value: { x: number; y: number }): PixelPoint => point(value.x * MASTER_W, value.y * MASTER_H);
const rampColor = (ramp: MaterialRamp, index: number): RGB => ramp.colors[clamp(Math.round(index), 0, ramp.colors.length - 1)] ?? ramp.base;

function geometryFor(scene: CharacterScene): Geometry {
  return sceneToGeometry(scene);
}

function drawBackHair(surface: PixelSurface, blueprint: CharacterBlueprint, geometry: Geometry): void {
  const hair = blueprint.hair;
  const leftBottom = Math.min(geometry.headBottom + hair.sideLeft * geometry.headH * 0.68, geometry.bottomY - 8, MASTER_H - 9);
  const rightBottom = Math.min(geometry.headBottom + hair.sideRight * geometry.headH * 0.68, geometry.bottomY - 8, MASTER_H - 9);
  const bottom = Math.max(leftBottom, rightBottom);
  surface.capsule(
    point(geometry.cx, geometry.headTop + geometry.headH * 0.35),
    point(geometry.cx, bottom - geometry.headW * 0.08),
    geometry.headW * 0.33,
    rampColor(hair.regions.back.ramp, 0),
    MATERIAL.hair,
    2,
  );
  surface.ellipse(geometry.cx, geometry.headTop + geometry.headH * 0.43, geometry.headW * 0.55, geometry.headH * 0.53, rampColor(hair.regions.crown.ramp, 1), MATERIAL.hair, 3);
  surface.ellipse(geometry.cx - geometry.headW * 0.05, geometry.headTop + geometry.headH * 0.34, geometry.headW * 0.42, geometry.headH * 0.4, rampColor(hair.regions.crown.ramp, 2), MATERIAL.hair, 3);
  surface.capsule(
    point(geometry.cx - geometry.headW * 0.2, geometry.headTop + geometry.headH * 0.24),
    point(geometry.cx - geometry.headW * 0.24, bottom - geometry.headW * 0.12),
    3.2,
    rampColor(hair.highlight, 3),
    MATERIAL.hair,
    4,
  );
  surface.capsule(
    point(geometry.cx + geometry.headW * 0.25, geometry.headTop + geometry.headH * 0.3),
    point(geometry.cx + geometry.headW * 0.3, bottom - geometry.headW * 0.1),
    4.2,
    rampColor(hair.shadow, 0),
    MATERIAL.hair,
    3,
  );
  surface.capsule(
    point(geometry.cx - geometry.headW * 0.42, geometry.headTop + geometry.headH * 0.42),
    point(geometry.cx - geometry.headW * 0.44, leftBottom - 2),
    4,
    rampColor(hair.regions.left.ramp, 1),
    MATERIAL.hair,
    3,
  );
  surface.capsule(
    point(geometry.cx + geometry.headW * 0.42, geometry.headTop + geometry.headH * 0.42),
    point(geometry.cx + geometry.headW * 0.45, rightBottom - 2),
    4,
    rampColor(hair.regions.right.ramp, 2),
    MATERIAL.hair,
    3,
  );
}

function drawLegs(surface: PixelSurface, blueprint: CharacterBlueprint, scene: CharacterScene, geometry: Geometry): void {
  for (const leg of scene.anatomy.legs) {
    const hip = scenePixel(leg.hip.point);
    const knee = scenePixel(leg.knee.point);
    const ankle = scenePixel(leg.ankle.point);
    const lit = leg.side === 'left';
    const legColor = blueprint.clothing.hasPants
      ? rampColor(blueprint.clothing.bottom, lit ? 2 : 1)
      : rampColor(blueprint.face.skin, lit ? 2 : 1);
    surface.capsule(hip, knee, 4.5, legColor, MATERIAL.cloth, 2);
    surface.capsule(knee, ankle, 4, legColor, MATERIAL.cloth, 2);
    surface.capsule(point(knee.x - 1, knee.y - 1), point(ankle.x - 1, ankle.y - 2), 1.2, rampColor(blueprint.clothing.bottom, lit ? 3 : 0), MATERIAL.cloth, 3);
    surface.line(point(knee.x - 3, knee.y + 1), point(knee.x + 3, knee.y), rampColor(blueprint.clothing.bottom, lit ? 1 : 0), 1, MATERIAL.cloth, 4);
    if (blueprint.clothing.hasBoots) {
      surface.capsule(point(ankle.x, ankle.y - 5), point(ankle.x, ankle.y + 2), 5, rampColor(blueprint.clothing.shoes, lit ? 2 : 1), MATERIAL.cloth, 3);
      surface.ellipse(ankle.x + (ankle.x < geometry.cx ? -2 : 2), ankle.y + 2, 7, 4, rampColor(blueprint.clothing.shoes, lit ? 2 : 1), MATERIAL.cloth, 3);
      surface.line(point(ankle.x - 4, ankle.y - 3), point(ankle.x + 4, ankle.y - 3), rampColor(blueprint.clothing.shoes, 3), 2, MATERIAL.cloth, 5);
      surface.line(point(ankle.x - 4, ankle.y + 4), point(ankle.x + 4, ankle.y + 4), rampColor(blueprint.clothing.shoes, 0), 1, MATERIAL.cloth, 4);
    }
  }
}

function drawArms(surface: PixelSurface, blueprint: CharacterBlueprint, scene: CharacterScene, geometry: Geometry): void {
  for (const arm of scene.anatomy.arms) {
    const shoulder = scenePixel(arm.shoulder.point);
    const elbow = scenePixel(arm.elbow.point);
    const wrist = scenePixel(arm.wrist.point);
    const sleeve = blueprint.clothing.hasCoat ? blueprint.clothing.coat : blueprint.clothing.top;
    const lit = arm.side === 'left';
    surface.capsule(shoulder, elbow, 5.5, rampColor(sleeve, lit ? 2 : 1), MATERIAL.cloth, 3);
    surface.capsule(elbow, wrist, 4.5, rampColor(sleeve, lit ? 2 : 1), MATERIAL.cloth, 3);
    surface.capsule(point(shoulder.x - 1, shoulder.y + 1), point(elbow.x - 1, elbow.y - 1), 1.3, rampColor(sleeve, 3), MATERIAL.cloth, 4);
    surface.capsule(point(elbow.x - 1, elbow.y - 1), point(wrist.x - 1, wrist.y - 2), 1.1, rampColor(sleeve, lit ? 3 : 0), MATERIAL.cloth, 4);
    surface.line(point(elbow.x - 3, elbow.y + 2), point(elbow.x + 3, elbow.y + 1), rampColor(sleeve, 0), 1, MATERIAL.cloth, 5);
    surface.ellipse(wrist.x, wrist.y + 2, 5, 5, rampColor(blueprint.face.skin, 2), MATERIAL.skin, 3);
    surface.line(point(wrist.x - 4, wrist.y - 1), point(wrist.x + 4, wrist.y - 1), rampColor(blueprint.clothing.accent, 1), 2, MATERIAL.cloth, 3);
  }
}

function drawTorso(surface: PixelSurface, blueprint: CharacterBlueprint, geometry: Geometry): void {
  const clothing = blueprint.clothing;
  const leftShoulder = geometry.cx - geometry.shoulderW / 2;
  const rightShoulder = geometry.cx + geometry.shoulderW / 2;
  const leftWaist = geometry.cx - geometry.waistW / 2;
  const rightWaist = geometry.cx + geometry.waistW / 2;
  const leftHip = geometry.cx - geometry.hipW / 2;
  const rightHip = geometry.cx + geometry.hipW / 2;
  surface.polygon([
    point(leftShoulder, geometry.bodyTop),
    point(rightShoulder, geometry.bodyTop),
    point(rightWaist, geometry.waistY),
    point(rightHip, geometry.hipY),
    point(leftHip, geometry.hipY),
    point(leftWaist, geometry.waistY),
  ], rampColor(clothing.regions.chest.ramp, 2), MATERIAL.cloth, 3);
  surface.polygon([
    point(geometry.cx + geometry.shoulderW * 0.12, geometry.bodyTop + 2),
    point(rightShoulder - 2, geometry.bodyTop + 3),
    point(rightWaist, geometry.waistY),
    point(geometry.cx + 2, geometry.hipY),
  ], rampColor(clothing.regions.chest.ramp, 1), MATERIAL.cloth, 2);
  surface.polygon([
    point(leftShoulder + 2, geometry.bodyTop + 3),
    point(geometry.cx - geometry.shoulderW * 0.18, geometry.bodyTop + 5),
    point(geometry.cx - geometry.shoulderW * 0.12, geometry.waistY),
    point(leftWaist + 3, geometry.waistY),
  ], rampColor(clothing.regions.chest.ramp, 3), MATERIAL.cloth, 3);
  surface.line(point(geometry.cx - geometry.shoulderW * 0.08, geometry.bodyTop + 13), point(geometry.cx - geometry.waistW * 0.04, geometry.waistY - 3), rampColor(clothing.regions.chest.ramp, 0), 1, MATERIAL.cloth, 4);

  if (clothing.hasSkirt) {
    const hem = clamp(geometry.hipY + clothing.skirtLength * MASTER_H, Math.min(geometry.hipY + 12, geometry.bottomY - 9), geometry.bottomY - 9);
    const flare = Math.max(geometry.hipW * 0.62, geometry.waistW * 0.65);
    surface.polygon([
      point(leftWaist, geometry.waistY - 2),
      point(rightWaist, geometry.waistY - 2),
      point(geometry.cx + flare, hem),
      point(geometry.cx - flare, hem + 1),
    ], rampColor(clothing.regions.hem.ramp, 2), MATERIAL.cloth, 3);
    surface.polygon([
      point(geometry.cx + geometry.waistW * 0.12, geometry.waistY),
      point(rightWaist, geometry.waistY),
      point(geometry.cx + flare, hem),
      point(geometry.cx + 2, hem),
    ], rampColor(clothing.regions.hem.ramp, 1), MATERIAL.cloth, 2);
    surface.line(point(geometry.cx - flare + 3, hem), point(geometry.cx + flare - 3, hem), rampColor(clothing.accent, 1), 2, MATERIAL.cloth, 3);
  }

  if (clothing.hasCoat) {
    const hem = clamp(geometry.bodyTop + clothing.coatLength * MASTER_H, Math.min(geometry.hipY + 8, geometry.bottomY - 4), geometry.bottomY - 4);
    const coat = clothing.coat;
    surface.polygon([
      point(leftShoulder - 2, geometry.bodyTop + 1),
      point(geometry.cx - 3, geometry.bodyTop + 7),
      point(geometry.cx - 5, hem),
      point(leftShoulder - 5, hem - 3),
      point(leftWaist - 3, geometry.waistY),
    ], rampColor(clothing.regions.leftPanel.ramp, 2), MATERIAL.cloth, 4);
    surface.polygon([
      point(rightShoulder + 2, geometry.bodyTop + 1),
      point(geometry.cx + 3, geometry.bodyTop + 7),
      point(geometry.cx + 5, hem),
      point(rightShoulder + 5, hem - 3),
      point(rightWaist + 3, geometry.waistY),
    ], rampColor(clothing.regions.rightPanel.ramp, 1), MATERIAL.cloth, 4);
    surface.line(point(leftShoulder - 3, geometry.bodyTop + 5), point(leftWaist - 2, geometry.waistY), rampColor(coat, 3), 2, MATERIAL.cloth, 3);
    surface.line(point(rightShoulder + 3, geometry.bodyTop + 5), point(rightWaist + 2, geometry.waistY), rampColor(coat, 0), 2, MATERIAL.cloth, 3);
  }

  const collarColor = rampColor(clothing.hasCoat ? clothing.coat : clothing.top, 3);
  surface.polygon([
    point(geometry.cx - geometry.shoulderW * 0.23, geometry.bodyTop + 1),
    point(geometry.cx - 2, geometry.bodyTop + 10),
    point(geometry.cx - geometry.shoulderW * 0.08, geometry.bodyTop + 5),
  ], collarColor, MATERIAL.cloth, 4);
  surface.polygon([
    point(geometry.cx + geometry.shoulderW * 0.23, geometry.bodyTop + 1),
    point(geometry.cx + 2, geometry.bodyTop + 10),
    point(geometry.cx + geometry.shoulderW * 0.08, geometry.bodyTop + 5),
  ], collarColor, MATERIAL.cloth, 4);
  if (luminance(clothing.accent.base) < luminance(clothing.top.base) + 45) {
    surface.line(point(geometry.cx - geometry.waistW * 0.48, geometry.waistY), point(geometry.cx + geometry.waistW * 0.48, geometry.waistY), rampColor(clothing.accent, 1), 3, MATERIAL.cloth, 3);
    for (let y = geometry.bodyTop + 13; y < geometry.waistY - 3; y += 7) surface.set(geometry.cx, y, rampColor(clothing.accent, 2), 255, MATERIAL.metal, 4);
  }
  surface.rect({ x: geometry.cx - 5, y: geometry.headBottom - 7, w: 10, h: 11 }, rampColor(blueprint.face.skin, 1), MATERIAL.skin, 3);
}

function drawClothingDetails(surface: PixelSurface, blueprint: CharacterBlueprint, scene: CharacterScene, geometry: Geometry): void {
  const clothing = blueprint.clothing;
  const leftShoulder = geometry.cx - geometry.shoulderW / 2;
  const rightShoulder = geometry.cx + geometry.shoulderW / 2;
  const leftWaist = geometry.cx - geometry.waistW / 2;
  const rightWaist = geometry.cx + geometry.waistW / 2;
  const leftHip = geometry.cx - geometry.hipW / 2;
  const rightHip = geometry.cx + geometry.hipW / 2;
  surface.capsule(point(leftShoulder + 3, geometry.bodyTop + 3), point(rightShoulder - 3, geometry.bodyTop + 3), 0.8, rampColor(clothing.regions.chest.ramp, 3), MATERIAL.cloth, 4);
  for (const node of scene.clothing.nodes) {
    if (node.kind !== 'pocket') continue;
    const x = (node.bounds.x + node.bounds.w / 2) * MASTER_W;
    const y = node.bounds.y * MASTER_H;
    const width = node.bounds.w * MASTER_W;
    const height = node.bounds.h * MASTER_H;
    const panel = x < geometry.cx ? clothing.regions.leftPanel.ramp : clothing.regions.rightPanel.ramp;
    surface.polygon([
      point(x - width / 2, y),
      point(x + width / 2, y),
      point(x + width * 0.38, y + height),
      point(x - width * 0.38, y + height),
    ], rampColor(panel, x < geometry.cx ? 1 : 2), MATERIAL.cloth, 5);
    surface.line(point(x - width * 0.38, y + 1), point(x + width * 0.38, y + 1), rampColor(panel, x < geometry.cx ? 3 : 0), 1, MATERIAL.cloth, 6);
  }
  if (clothing.hasStraps) {
    surface.line(point(leftShoulder + 3, geometry.bodyTop + 3), point(rightWaist - 3, geometry.hipY - 2), rampColor(clothing.strap, 3), 2.2, MATERIAL.cloth, 7);
    surface.line(point(rightShoulder - 3, geometry.bodyTop + 3), point(leftWaist + 3, geometry.hipY - 2), rampColor(clothing.strap, 3), 2.2, MATERIAL.cloth, 7);
    surface.ellipse(geometry.cx, geometry.bodyTop + (geometry.hipY - geometry.bodyTop) * 0.48, 2.2, 2.2, rampColor(clothing.metal, 2), MATERIAL.metal, 8);
  }
  surface.line(point(leftWaist + 2, geometry.waistY), point(rightWaist - 2, geometry.waistY), rampColor(clothing.regions.waist.ramp, 1), 2, MATERIAL.cloth, 4);
  surface.capsule(point(geometry.cx - geometry.waistW * 0.3, geometry.waistY + 3), point(geometry.cx - geometry.hipW * 0.34, geometry.hipY + 1), 0.9, rampColor(clothing.regions.waist.ramp, 0), MATERIAL.cloth, 3);
  surface.capsule(point(geometry.cx + geometry.waistW * 0.3, geometry.waistY + 3), point(geometry.cx + geometry.hipW * 0.34, geometry.hipY + 1), 0.9, rampColor(clothing.regions.waist.ramp, 1), MATERIAL.cloth, 3);
  if (clothing.hasCoat) {
    const hem = clamp(geometry.bodyTop + clothing.coatLength * MASTER_H, Math.min(geometry.hipY + 8, geometry.bottomY - 4), geometry.bottomY - 4);
    surface.line(point(leftShoulder + 2, geometry.bodyTop + 12), point(leftShoulder + 4, hem - 5), rampColor(clothing.regions.leftPanel.ramp, 3), 1, MATERIAL.cloth, 4);
    surface.line(point(rightShoulder - 2, geometry.bodyTop + 12), point(rightShoulder - 4, hem - 5), rampColor(clothing.regions.rightPanel.ramp, 0), 1, MATERIAL.cloth, 4);
    surface.capsule(point(leftShoulder + 1, geometry.waistY + 3), point(leftShoulder + 7, geometry.waistY + 5), 0.8, rampColor(clothing.regions.leftPanel.ramp, 0), MATERIAL.cloth, 4);
    surface.capsule(point(rightShoulder - 7, geometry.waistY + 5), point(rightShoulder - 1, geometry.waistY + 3), 0.8, rampColor(clothing.regions.rightPanel.ramp, 0), MATERIAL.cloth, 4);
  }
  if (clothing.hasSkirt) {
    const hem = clamp(geometry.hipY + clothing.skirtLength * MASTER_H, Math.min(geometry.hipY + 12, geometry.bottomY - 9), geometry.bottomY - 9);
    for (const side of [-1, 1]) {
      surface.capsule(point(geometry.cx + side * geometry.waistW * 0.28, geometry.waistY + 2), point(geometry.cx + side * geometry.hipW * 0.48, hem - 2), 0.8, rampColor(clothing.regions.hem.ramp, side < 0 ? 0 : 1), MATERIAL.cloth, 4);
    }
    surface.line(point(leftHip + 3, hem - 2), point(rightHip - 3, hem - 2), rampColor(clothing.regions.hem.ramp, 3), 1, MATERIAL.cloth, 4);
  }
  for (const node of scene.clothing.nodes) {
    if (node.kind !== 'button') continue;
    const x = (node.bounds.x + node.bounds.w / 2) * MASTER_W;
    const y = (node.bounds.y + node.bounds.h / 2) * MASTER_H;
    surface.ellipse(x, y, 1.5, 1.5, mixRgb(node.color, [255, 244, 218], 0.18), MATERIAL.metal, 6);
    surface.set(x - 0.5, y - 0.5, [248, 238, 211], 255, MATERIAL.metal, 7);
  }
}

function drawFace(surface: PixelSurface, blueprint: CharacterBlueprint, geometry: Geometry, runtime: boolean): { leftEye: PixelPoint; rightEye: PixelPoint; mouth: PixelPoint } {
  const face = blueprint.face;
  const skin = face.skin;
  const left = geometry.cx - geometry.faceW / 2;
  const top = geometry.faceTop;
  const tilt = Math.tan(clamp(face.tilt, -0.35, 0.35));
  const sideFace = clamp(face.sideFace, 0, 0.65);
  const sideShift = -sideFace * geometry.faceW * 0.09;
  const step = 1 / surface.effectiveScale;
  surface.ellipse(left - 2, top + geometry.faceH * 0.48, 6, 9, rampColor(skin, 1), MATERIAL.skin, 3);
  surface.ellipse(left + geometry.faceW + 2, top + geometry.faceH * 0.48, 6, 9, rampColor(skin, 1), MATERIAL.skin, 3);
  for (let y = 0; y <= geometry.faceH; y += step) {
    const t = y / geometry.faceH;
    const profile = t < 0.18 ? 0.74 + t * 1.05 : t < 0.62 ? 0.98 + Math.sin(t * Math.PI) * 0.05 : Math.max(0.04, 1 - (t - 0.62) * 2.55);
    const halfBase = geometry.faceW * 0.5 * profile;
    const shift = sideShift + tilt * (t - 0.5) * geometry.faceW * 0.16;
    for (let x = -halfBase; x <= halfBase; x += step) {
      const half = halfBase * (x > 0 ? 1 - sideFace * 0.24 : 1);
      const rightShade = x > half * 0.38;
      const leftLight = x < -half * 0.55 && (Math.round(y * 2) + Math.round(x * 2)) % 5 !== 0;
      const color = rightShade ? rampColor(skin, 1) : leftLight ? rampColor(skin, 3) : rampColor(skin, 2);
      surface.set(geometry.cx + shift + x, top + y, color, 255, MATERIAL.skin, 4);
    }
  }
  const leftCheek = mixRgb(rampColor(skin, 2), rampColor(face.regions.leftCheek.ramp, 2), 0.2);
  const rightCheek = mixRgb(rampColor(skin, 2), rampColor(face.regions.rightCheek.ramp, 1), 0.18);
  surface.ellipse(geometry.cx - geometry.faceW * 0.27, top + geometry.faceH * 0.61, geometry.faceW * 0.12, geometry.faceH * 0.07, leftCheek, MATERIAL.skin, 5);
  surface.ellipse(geometry.cx + geometry.faceW * 0.27, top + geometry.faceH * 0.61, geometry.faceW * 0.12, geometry.faceH * 0.07, rightCheek, MATERIAL.skin, 5);
  surface.ellipse(geometry.cx, top + geometry.faceH * 0.86, geometry.faceW * 0.17, geometry.faceH * 0.055, rampColor(face.regions.jaw.ramp, 3), MATERIAL.skin, 4);
  const spacing = clamp(
    face.eyeDistance / Math.max(0.01, face.bounds.w),
    runtime ? 0.66 : face.sourceDetail ? 0.5 : 0.54,
    runtime ? 0.72 : face.sourceDetail ? 0.68 : 0.72,
  ) * geometry.faceW;
  const eyeY = top + geometry.faceH * (runtime && (blueprint.clothing.hasHelmet || blueprint.clothing.hasGoggles) ? 0.38 : 0.43);
  const leftEye = point(geometry.cx + sideShift - spacing / 2, eyeY - tilt * spacing * 0.35);
  const rightEye = point(geometry.cx + sideShift + spacing / 2, eyeY + tilt * spacing * 0.35);
  const mouth = point(geometry.cx + sideShift + tilt * geometry.faceW * 0.08, top + geometry.faceH * 0.76);
  return { leftEye, rightEye, mouth };
}

function drawEye(surface: PixelSurface, center: PixelPoint, openness: number, face: CharacterBlueprint['face'], wink: boolean, compact: boolean, runtime: boolean): void {
  const width = runtime ? 8 : compact ? 8 : 11;
  const height = runtime
    ? clamp(Math.round(4 + openness * 3), 4, 7)
    : clamp(Math.round(3 + openness * (compact ? 4 : 5)), 3, compact ? 6 : 8);
  const outline = runtime ? [14, 15, 22] as RGB : compact ? mixRgb(face.iris.colors[0] ?? face.iris.base, [12, 13, 20], 0.9) : mixRgb(face.iris.colors[0] ?? face.iris.base, [18, 19, 27], 0.62);
  if (wink || openness < 0.22) {
    surface.line(point(center.x - (compact ? 4 : 5), center.y), point(center.x + (compact ? 4 : 5), center.y - 1), outline, compact ? 1 : 2, MATERIAL.feature, 10);
    surface.line(point(center.x + (compact ? 3 : 4), center.y - 1), point(center.x + (compact ? 4 : 6), center.y - 3), outline, 1, MATERIAL.feature, 10);
    return;
  }
  surface.ellipse(center.x, center.y, width / 2, height / 2, rampColor(face.eyeWhite, 3), MATERIAL.feature, 10);
  surface.ellipseOutline(center.x, center.y, width / 2, height / 2, outline, MATERIAL.feature, 10);
  const irisX = center.x + face.gazeX * 2.2;
  const irisY = center.y + face.gazeY * 1.6;
  const irisHeight = Math.min(height - 1, runtime ? 6 : compact ? 5 : 6);
  surface.ellipse(irisX, irisY, compact ? 3 : 3.5, irisHeight / 2, rampColor(face.iris, 1), MATERIAL.feature, 11);
  surface.ellipse(irisX, irisY + 1, compact ? 2 : 2.5, Math.max(1.5, irisHeight / 2 - 1), rampColor(face.iris, 0), MATERIAL.feature, 11);
  surface.ellipse(irisX - 1.2, irisY - (compact ? 1.2 : 1.8), 1.3, 1.3, [248, 247, 235], MATERIAL.feature, 12);
  surface.set(irisX + 1.2, irisY + 1, [220, 229, 237], 255, MATERIAL.feature, 12);
  surface.line(point(center.x - width / 2, center.y - height / 2), point(center.x + width / 2 - 1, center.y - height / 2), outline, compact ? 1 : 2, MATERIAL.feature, 11);
  if (!compact) surface.line(point(center.x - 2, center.y + height / 2), point(center.x + 2, center.y + height / 2), mixRgb(rampColor(face.eyeWhite, 1), outline, 0.35), 1, MATERIAL.feature, 9);
}

function drawExpression(surface: PixelSurface, blueprint: CharacterBlueprint, geometry: Geometry, eyes: { leftEye: PixelPoint; rightEye: PixelPoint; mouth: PixelPoint }, runtime: boolean): void {
  const face = blueprint.face;
  const expression = face.expression;
  const detailed = face.sourceDetail;
  const leftWink = expression === 'wink' && face.eyeOpenLeft < face.eyeOpenRight;
  const rightWink = expression === 'wink' && face.eyeOpenRight <= face.eyeOpenLeft;
  drawEye(surface, eyes.leftEye, leftWink ? 0 : face.eyeOpenLeft, face, leftWink, !detailed, runtime);
  drawEye(surface, eyes.rightEye, rightWink ? 0 : face.eyeOpenRight, face, rightWink, !detailed, runtime);
  const browColor = rampColor(blueprint.hair.regions.crown.ramp, 0);
  const browLift = expression === 'serious' ? -1 : expression === 'open' || expression === 'smile' ? -2 : 0;
  const innerDrop = expression === 'serious' ? 3 : 0;
  surface.line(point(eyes.leftEye.x - 5, eyes.leftEye.y - 8 + browLift + innerDrop), point(eyes.leftEye.x + 4, eyes.leftEye.y - 9 + browLift), browColor, detailed ? 1 : 2, MATERIAL.feature, 8);
  surface.line(point(eyes.rightEye.x - 4, eyes.rightEye.y - 9 + browLift), point(eyes.rightEye.x + 5, eyes.rightEye.y - 8 + browLift + innerDrop), browColor, detailed ? 1 : 2, MATERIAL.feature, 8);
  const noseY = geometry.faceTop + geometry.faceH * 0.59;
  surface.line(point(eyes.mouth.x - 0.5, noseY - 2), point(eyes.mouth.x - 1, noseY + 2), rampColor(face.regions.nose.ramp, 1), 1, MATERIAL.feature, 7);
  surface.ellipse(eyes.mouth.x + 0.5, noseY + 1, 1.5, 1, rampColor(face.regions.nose.ramp, 3), MATERIAL.feature, 7);
  const mouthColor = rampColor(face.regions.mouth.ramp, 0);
  const mouthWidth = clamp((face.regions.mouth.bounds.w / Math.max(0.01, face.bounds.w)) * geometry.faceW, 4, 7);
  if (expression === 'open' || expression === 'tongue') {
    const openness = clamp(Math.max(0.38, face.jawOpen), 0.3, 0.85);
    const height = clamp(Math.round(4 + openness * 3), 4, 7);
    surface.ellipse(eyes.mouth.x, eyes.mouth.y + 1, mouthWidth / 2, height / 2, mouthColor, MATERIAL.feature, 11);
    surface.ellipse(eyes.mouth.x, eyes.mouth.y + 1.5, Math.max(2, mouthWidth / 2 - 1.5), Math.max(1.5, height / 2 - 1.5), mixRgb(mouthColor, [35, 20, 31], 0.72), MATERIAL.feature, 11);
    surface.rect({ x: eyes.mouth.x - Math.max(1.5, mouthWidth / 2 - 1.5), y: eyes.mouth.y - height / 2 + 1.5, w: Math.max(3, mouthWidth - 2), h: 1 }, [242, 231, 216], MATERIAL.feature, 12);
    surface.ellipse(eyes.mouth.x + 0.5, eyes.mouth.y + height / 2, Math.max(1.8, mouthWidth / 3), 1, mixRgb(face.lip.base, [218, 105, 119], 0.45), MATERIAL.feature, 11);
    if (expression === 'tongue') surface.ellipse(eyes.mouth.x + 1, eyes.mouth.y + height / 2 + 1.5, 2.4, 2, [224, 112, 126], MATERIAL.feature, 12);
  } else if (expression === 'smile') {
    surface.line(point(eyes.mouth.x - mouthWidth / 2, eyes.mouth.y), point(eyes.mouth.x, eyes.mouth.y + 3), mouthColor, detailed ? 1 : 2, MATERIAL.feature, 11);
    surface.line(point(eyes.mouth.x, eyes.mouth.y + 3), point(eyes.mouth.x + mouthWidth / 2, eyes.mouth.y), mouthColor, detailed ? 1 : 2, MATERIAL.feature, 11);
  } else if (expression === 'serious') {
    surface.line(point(eyes.mouth.x - 4, eyes.mouth.y + 1), point(eyes.mouth.x + 4, eyes.mouth.y), mouthColor, 1, MATERIAL.feature, 10);
  } else {
    surface.line(point(eyes.mouth.x - 4, eyes.mouth.y), point(eyes.mouth.x + 4, eyes.mouth.y), mouthColor, detailed ? 1 : 2, MATERIAL.feature, 10);
  }
  if (expression === 'smile' || expression === 'open' || detailed) {
    const blush = mixRgb(face.skin.base, [211, 91, 105], detailed ? 0.18 : 0.26);
    surface.ellipse(eyes.leftEye.x - 1, eyes.leftEye.y + 9, 3.5, 1.8, blush, MATERIAL.skin, 5);
    surface.ellipse(eyes.rightEye.x + 1, eyes.rightEye.y + 9, 3.5, 1.8, blush, MATERIAL.skin, 5);
  }
}

function drawFringe(surface: PixelSurface, blueprint: CharacterBlueprint, scene: CharacterScene, geometry: Geometry, runtime: boolean): void {
  const hair = blueprint.hair;
  const left = geometry.cx - geometry.faceW * 0.5;
  const locks = runtime ? scene.hair.fringe.filter((_, index) => index % 2 === 0) : scene.hair.fringe;
  for (let index = 0; index < locks.length; index++) {
    const lock = locks[index];
    const x = geometry.cx + (lock.x - 0.5) * MASTER_W;
    const width = lock.width * MASTER_W * (runtime ? 1.9 : 1);
    const depth = geometry.headH * (0.05 + lock.depth * (runtime ? 0.27 : 0.34));
    const tipX = x + lock.direction * geometry.faceW * 0.22;
    const tipY = geometry.faceTop + depth;
    const color = lock.color;
    surface.polygon([
      point(x - width * 0.5, geometry.faceTop - 5),
      point(x + width * 0.5, geometry.faceTop - 5),
      point(tipX + width * 0.24, tipY - 2),
      point(tipX, tipY),
      point(tipX - width * 0.24, tipY - 2),
      point(x - width * 0.44, geometry.faceTop + 2),
    ], color, MATERIAL.hair, 5);
    surface.ellipse(tipX, tipY, Math.max(1.6, width * 0.28), 2.1, color, MATERIAL.hair, 5);
    if (!runtime || index % 2 === 0) {
      surface.line(point(x - width * 0.22, geometry.faceTop - 2), point(tipX - width * 0.05, tipY - 3), rampColor(hair.highlight, 3), runtime ? 2 : 1, MATERIAL.hair, 4);
    }
  }
  const sideBottomLeft = Math.min(geometry.headBottom + hair.sideLeft * geometry.headH * 0.68, geometry.bottomY - 3);
  const sideBottomRight = Math.min(geometry.headBottom + hair.sideRight * geometry.headH * 0.68, geometry.bottomY - 3);
  const sideTopLeft = geometry.cx - geometry.faceW * (runtime ? 0.53 : 0.45);
  const sideTopRight = geometry.cx + geometry.faceW * (runtime ? 0.53 : 0.45);
  const sideEndLeft = geometry.cx - geometry.faceW * (runtime ? 0.55 : 0.47);
  const sideEndRight = geometry.cx + geometry.faceW * (runtime ? 0.55 : 0.47);
  const sideRadius = runtime ? 3.2 : 4.2;
  surface.capsule(
    point(sideTopLeft, geometry.faceTop + 8),
    point(sideEndLeft, sideBottomLeft - 3),
    sideRadius,
    rampColor(hair.regions.left.ramp, 1),
    MATERIAL.hair,
    4,
  );
  surface.capsule(
    point(sideTopRight, geometry.faceTop + 8),
    point(sideEndRight, sideBottomRight - 3),
    sideRadius,
    rampColor(hair.regions.right.ramp, 2),
    MATERIAL.hair,
    4,
  );
  surface.line(point(sideTopLeft + 1, geometry.faceTop + 12), point(sideEndLeft + 1, sideBottomLeft - 6), rampColor(hair.regions.left.ramp, 3), runtime ? 2 : 1, MATERIAL.hair, 5);
  surface.line(point(sideTopRight - 1, geometry.faceTop + 12), point(sideEndRight - 1, sideBottomRight - 6), rampColor(hair.regions.right.ramp, 0), runtime ? 2 : 1, MATERIAL.hair, 5);
}

function drawHeadwear(surface: PixelSurface, blueprint: CharacterBlueprint, geometry: Geometry, eyes: { leftEye: PixelPoint; rightEye: PixelPoint }, runtime: boolean): void {
  const clothing = blueprint.clothing;
  if (clothing.hasHelmet) {
    const metal = clothing.metal;
    surface.polygon([
      point(geometry.cx - geometry.headW * 0.48, geometry.faceTop + 4),
      point(geometry.cx - geometry.headW * 0.35, geometry.headTop - 2),
      point(geometry.cx, geometry.headTop - 6),
      point(geometry.cx + geometry.headW * 0.35, geometry.headTop - 2),
      point(geometry.cx + geometry.headW * 0.48, geometry.faceTop + 4),
      point(geometry.cx + geometry.headW * 0.31, geometry.faceTop + (runtime ? 6 : 11)),
      point(geometry.cx - geometry.headW * 0.31, geometry.faceTop + (runtime ? 6 : 11)),
    ], rampColor(metal, 2), MATERIAL.metal, 5);
    surface.line(point(geometry.cx - geometry.headW * 0.27, geometry.headTop + 2), point(geometry.cx + geometry.headW * 0.18, geometry.headTop - 1), rampColor(metal, 3), 3, MATERIAL.metal, 5);
    surface.rect({ x: geometry.cx - 3, y: geometry.headTop - 6, w: 6, h: 5 }, rampColor(clothing.accent, 2), MATERIAL.metal, 5);
  }
  if (clothing.hasFaceMask) {
    const mask = clothing.faceMask;
    const maskTop = geometry.faceTop + geometry.faceH * (runtime ? 0.6 : 0.55);
    surface.polygon([
      point(geometry.cx - geometry.faceW * 0.38, maskTop),
      point(geometry.cx + geometry.faceW * 0.38, maskTop),
      point(geometry.cx + geometry.faceW * 0.3, geometry.faceTop + geometry.faceH * 0.9),
      point(geometry.cx - geometry.faceW * 0.3, geometry.faceTop + geometry.faceH * 0.9),
    ], rampColor(mask, 1), MATERIAL.cloth, 8);
    surface.line(point(geometry.cx - geometry.faceW * 0.27, maskTop + 2), point(geometry.cx + geometry.faceW * 0.24, maskTop + 1), rampColor(mask, 3), 1, MATERIAL.metal, 9);
  }
  if (clothing.hasGoggles && (!blueprint.face.sourceDetail || runtime)) {
    const lensY = (eyes.leftEye.y + eyes.rightEye.y) / 2;
    for (const eye of [eyes.leftEye, eyes.rightEye]) {
      if (runtime) {
        const frame = mixRgb(rampColor(clothing.metal, 2), [184, 194, 198], 0.55);
        surface.line(point(eye.x - 4, lensY - 5), point(eye.x + 4, lensY - 5), frame, 1, MATERIAL.feature, 6);
        surface.line(point(eye.x - 6, lensY - 2), point(eye.x - 6, lensY + 2), frame, 1, MATERIAL.feature, 6);
        surface.line(point(eye.x + 6, lensY - 2), point(eye.x + 6, lensY + 2), frame, 1, MATERIAL.feature, 6);
        continue;
      }
      surface.ellipseOutline(eye.x, lensY, 9, 6, rampColor(clothing.metal, 1), MATERIAL.metal, 9);
      surface.ellipse(eye.x, lensY, 6, 4, mixRgb(faceGlass(blueprint), [116, 174, 193], 0.45), MATERIAL.metal, 7);
      surface.line(point(eye.x - 4, lensY - 2), point(eye.x + 1, lensY - 3), [212, 237, 238], 1, MATERIAL.feature, 10);
    }
    if (!runtime) {
      surface.line(point(eyes.leftEye.x + 8, lensY), point(eyes.rightEye.x - 8, lensY), rampColor(clothing.metal, 0), 3, MATERIAL.metal, 8);
      surface.line(point(geometry.cx - geometry.faceW * 0.48, lensY), point(eyes.leftEye.x - 9, lensY), rampColor(clothing.metal, 0), 3, MATERIAL.metal, 7);
      surface.line(point(eyes.rightEye.x + 9, lensY), point(geometry.cx + geometry.faceW * 0.48, lensY), rampColor(clothing.metal, 0), 3, MATERIAL.metal, 7);
    }
  }
  if (runtime && (clothing.hasHelmet || clothing.hasGoggles)) {
    const skin = rampColor(blueprint.face.skin, 2);
    surface.ellipse(eyes.leftEye.x, eyes.leftEye.y, 10, 9.5, skin, MATERIAL.skin, 6);
    surface.ellipse(eyes.rightEye.x, eyes.rightEye.y, 10, 9.5, skin, MATERIAL.skin, 6);
    const face = blueprint.face;
    const leftWink = face.expression === 'wink' && face.eyeOpenLeft < face.eyeOpenRight;
    const rightWink = face.expression === 'wink' && face.eyeOpenRight <= face.eyeOpenLeft;
    drawEye(surface, eyes.leftEye, leftWink ? 0 : face.eyeOpenLeft, face, leftWink, !face.sourceDetail, true);
    drawEye(surface, eyes.rightEye, rightWink ? 0 : face.eyeOpenRight, face, rightWink, !face.sourceDetail, true);
  }
}

function faceGlass(blueprint: CharacterBlueprint): RGB {
  return blueprint.clothing.hasHelmet ? blueprint.clothing.metal.colors[0] ?? blueprint.clothing.metal.base : [62, 79, 92];
}

function accessoryDestination(blueprint: CharacterBlueprint, accessory: AccessoryBlueprint, geometry: Geometry): PixelBox {
  const bounds = accessory.bounds;
  if (isTopAccessory(blueprint, accessory)) {
    const available = Math.max(5, geometry.headTop - 3);
    const height = Math.min(available, Math.max(4, (bounds.h / Math.max(0.02, blueprint.face.bounds.y)) * geometry.headH * 0.5));
    const width = Math.min(MASTER_W - 2, Math.max(4, height * bounds.w / Math.max(0.01, bounds.h)));
    return {
      x: geometry.cx + (bounds.x + bounds.w / 2 - blueprint.head.center.x) * MASTER_W - width / 2,
      y: geometry.headTop - height + (bounds.y / Math.max(0.02, blueprint.face.bounds.y)) * height,
      w: width,
      h: height,
    };
  }
  const sourceTop = blueprint.face.bounds.y + blueprint.face.bounds.h * 0.88;
  const sourceHeight = Math.max(0.12, 0.98 - sourceTop);
  const width = Math.max(2, bounds.w * MASTER_W * 0.9);
  const height = Math.max(2, bounds.h / sourceHeight * (geometry.bottomY - geometry.bodyTop));
  const centerX = geometry.cx + (bounds.x + bounds.w / 2 - blueprint.head.center.x) * MASTER_W * 0.9;
  return {
    x: clamp(centerX - width / 2, 3, MASTER_W - width - 3),
    y: geometry.bodyTop + (bounds.y - sourceTop) / sourceHeight * (geometry.bottomY - geometry.bodyTop),
    w: width,
    h: height,
  };
}

function isTopAccessory(blueprint: CharacterBlueprint, accessory: AccessoryBlueprint): boolean {
  if (accessory.kind === 'horns' && blueprint.face.evidence.source === 'fallback') {
    return accessory.bounds.y < blueprint.face.bounds.y + blueprint.face.bounds.h * 0.42 && accessory.bounds.y + accessory.bounds.h <= blueprint.face.bounds.y + blueprint.face.bounds.h * 0.58;
  }
  return accessory.bounds.y + accessory.bounds.h <= blueprint.face.bounds.y + blueprint.face.bounds.h * 0.58 && accessory.bounds.y < blueprint.face.bounds.y * 0.8;
}

function drawTopAccessory(surface: PixelSurface, blueprint: CharacterBlueprint, accessory: AccessoryBlueprint, geometry: Geometry): void {
  const side = accessory.bounds.x + accessory.bounds.w / 2 < blueprint.head.center.x ? -1 : 1;
  const height = clamp((accessory.bounds.h / Math.max(0.025, blueprint.face.bounds.y)) * geometry.headH * 0.62, 10, geometry.headTop - 2);
  const centerX = clamp(
    geometry.cx + (accessory.bounds.x + accessory.bounds.w / 2 - blueprint.head.center.x) * MASTER_W * 0.72,
    geometry.cx - geometry.headW * 0.4,
    geometry.cx + geometry.headW * 0.4,
  );
  const baseY = geometry.headTop + 4;
  const width = accessory.kind === 'horns' ? Math.max(5, height * 0.38) : Math.max(6, height * 0.46);
  const dark = mixRgb(accessory.color, [24, 20, 28], 0.48);
  const light = mixRgb(accessory.color, [255, 240, 222], 0.28);
  if (accessory.kind === 'horns') {
    const tipX = centerX + side * width * 0.9;
    surface.polygon([
      point(centerX - side * width * 0.45, baseY + 3),
      point(centerX - side * width * 0.2, baseY - height * 0.55),
      point(tipX, baseY - height),
      point(centerX + side * width * 0.55, baseY - height * 0.45),
      point(centerX + side * width * 0.4, baseY + 4),
    ], accessory.color, MATERIAL.hair, 6);
    surface.line(point(centerX - side * width * 0.2, baseY - height * 0.5), point(tipX - side, baseY - height + 2), light, 2, MATERIAL.hair, 7);
    surface.line(point(centerX + side * width * 0.36, baseY), point(centerX + side * width * 0.5, baseY - height * 0.42), dark, 1, MATERIAL.hair, 6);
  } else {
    const tipX = centerX + side * width * 0.35;
    surface.polygon([
      point(centerX - width * 0.55, baseY + 5),
      point(centerX - width * 0.34, baseY - height * 0.55),
      point(tipX, baseY - height),
      point(centerX + width * 0.44, baseY - height * 0.42),
      point(centerX + width * 0.55, baseY + 5),
    ], dark, MATERIAL.hair, 6);
    surface.polygon([
      point(centerX - width * 0.28, baseY + 2),
      point(centerX - width * 0.18, baseY - height * 0.5),
      point(tipX - side, baseY - height + 3),
      point(centerX + width * 0.24, baseY - height * 0.38),
      point(centerX + width * 0.3, baseY + 2),
    ], accessory.color, MATERIAL.hair, 7);
    surface.line(point(centerX - width * 0.12, baseY - 1), point(tipX - side * 2, baseY - height + 5), mixRgb(accessory.color, [231, 160, 151], 0.48), 2, MATERIAL.hair, 8);
  }
}

function drawWeapon(surface: PixelSurface, blueprint: CharacterBlueprint, accessory: AccessoryBlueprint, geometry: Geometry): void {
  const x = clamp(geometry.cx + (accessory.bounds.x + accessory.bounds.w / 2 - blueprint.head.center.x) * MASTER_W * 3.2, 12, MASTER_W - 10);
  const top = geometry.headTop + 8;
  const bottom = geometry.bottomY - 3;
  const wood = accessory.color;
  const dark = mixRgb(wood, [28, 20, 18], 0.48);
  const light = mixRgb(wood, [224, 176, 104], 0.42);
  surface.line(point(x, top + 8), point(x, bottom), dark, 6, MATERIAL.metal, 4);
  surface.line(point(x - 1, top + 9), point(x - 1, bottom - 1), wood, 3, MATERIAL.metal, 5);
  surface.line(point(x - 2, top + 12), point(x - 2, bottom - 4), light, 1, MATERIAL.metal, 5);
  for (const y of [top + 10, top + 18, bottom - 12]) surface.line(point(x - 4, y), point(x + 4, y), [202, 155, 82], 3, MATERIAL.metal, 6);
  surface.polygon([
    point(x - 5, top + 9),
    point(x - 7, top + 2),
    point(x - 3, top - 3),
    point(x, top + 1),
    point(x + 4, top - 4),
    point(x + 7, top + 3),
    point(x + 5, top + 9),
  ], [116, 82, 47], MATERIAL.metal, 6);
  surface.ellipse(x, top + 1, 4, 5, [242, 142, 52], MATERIAL.prop, 7);
  surface.ellipse(x - 1, top, 2, 3, [255, 216, 116], MATERIAL.prop, 8);
}

function drawSyntheticEffect(surface: PixelSurface, blueprint: CharacterBlueprint, accessory: AccessoryBlueprint, geometry: Geometry): void {
  const weapon = blueprint.accessories.find((item) => item.kind === 'weapon');
  if (weapon && accessory.color[0] > accessory.color[1] * 1.25) {
    const x = clamp(geometry.cx + (weapon.bounds.x + weapon.bounds.w / 2 - blueprint.head.center.x) * MASTER_W * 3.2, 12, MASTER_W - 10);
    const y = geometry.headTop + 7;
    surface.polygon([
      point(x - 5, y + 8),
      point(x - 7, y + 2),
      point(x - 3, y - 5),
      point(x + 1, y + 1),
      point(x + 5, y - 8),
      point(x + 7, y + 3),
      point(x + 4, y + 9),
    ], accessory.color, MATERIAL.prop, 7);
    surface.polygon([
      point(x - 2, y + 7),
      point(x - 3, y + 1),
      point(x + 1, y - 3),
      point(x + 3, y + 3),
      point(x + 2, y + 7),
    ], [255, 211, 102], MATERIAL.prop, 8);
    return;
  }
  const side = accessory.bounds.x + accessory.bounds.w / 2 < 0.5 ? -1 : 1;
  const x = geometry.cx + side * geometry.headW * 0.54;
  const y = geometry.headTop + geometry.headH * 0.38;
  const pale = mixRgb(accessory.color, [255, 255, 255], 0.18);
  surface.ellipse(x, y, 11, 7, pale, MATERIAL.prop, 5);
  surface.ellipse(x + side * 5, y - 5, 8, 6, pale, MATERIAL.prop, 5);
  surface.ellipse(x + side * 7, y - 9, 4.5, 4.5, pale, MATERIAL.prop, 5);
  surface.ellipse(x - side * 5, y + 5, 7, 4, mixRgb(pale, [160, 194, 211], 0.22), MATERIAL.prop, 4);
}

function drawAccessories(
  surface: PixelSurface,
  source: HTMLCanvasElement,
  blueprint: CharacterBlueprint,
  geometry: Geometry,
  foreground: boolean,
): void {
  for (const accessory of blueprint.accessories) {
    const isForeground = accessory.kind === 'effect' || accessory.kind === 'goggles' || accessory.kind === 'ornament' || accessory.kind === 'weapon';
    if (isForeground !== foreground) continue;
    if (!accessory.mask) {
      if (accessory.kind === 'weapon') drawWeapon(surface, blueprint, accessory, geometry);
      else if (accessory.kind === 'effect') drawSyntheticEffect(surface, blueprint, accessory, geometry);
      continue;
    }
    if (isTopAccessory(blueprint, accessory) && (accessory.kind === 'ears' || accessory.kind === 'horns')) {
      drawTopAccessory(surface, blueprint, accessory, geometry);
      continue;
    }
    const destination = accessoryDestination(blueprint, accessory, geometry);
    surface.sampleRegion(source, {
      x: (blueprint.crop.x + accessory.bounds.x * blueprint.crop.w) * source.width,
      y: (blueprint.crop.y + accessory.bounds.y * blueprint.crop.h) * source.height,
      w: accessory.bounds.w * blueprint.crop.w * source.width,
      h: accessory.bounds.h * blueprint.crop.h * source.height,
    }, accessory.mask, accessory.maskWidth, accessory.maskHeight, destination, accessory.kind === 'effect' ? MATERIAL.prop : accessory.kind === 'weapon' ? MATERIAL.metal : MATERIAL.hair, accessory.kind === 'weapon' ? 5 : 4);
  }
}

function renderLod(
  source: HTMLCanvasElement,
  blueprint: CharacterBlueprint,
  settings: SemanticForgeSettings,
  lod: RenderLod,
): IndexedSprite {
  const runtime = lod === 'runtime';
  const surface = runtime
    ? new PixelSurface(AVATAR_W, AVATAR_H, 3, AVATAR_W / MASTER_W)
    : new PixelSurface(MASTER_W, MASTER_H, 2);
  const scene = compileCharacterScene(blueprint);
  const geometry = geometryFor(scene);
  drawBackHair(surface, blueprint, geometry);
  drawAccessories(surface, source, blueprint, geometry, false);
  drawLegs(surface, blueprint, scene, geometry);
  drawArms(surface, blueprint, scene, geometry);
  drawTorso(surface, blueprint, geometry);
  drawClothingDetails(surface, blueprint, scene, geometry);
  drawAccessories(surface, source, blueprint, geometry, true);
  const eyes = drawFace(surface, blueprint, geometry, runtime);
  drawFringe(surface, blueprint, scene, geometry, runtime);
  drawExpression(surface, blueprint, geometry, eyes, runtime);
  drawHeadwear(surface, blueprint, geometry, eyes, runtime);
  cleanSurface(surface);
  if (settings.outline) addSelectiveOutlines(surface);
  return surface.toIndexed(clamp(Math.round(settings.colors), 32, 128));
}

export function renderSemanticMaster(
  source: HTMLCanvasElement,
  blueprint: CharacterBlueprint,
  settings: SemanticForgeSettings,
): SemanticForgeOutput {
  return {
    master: renderLod(source, blueprint, settings, 'master'),
    runtime: renderLod(source, blueprint, settings, 'runtime'),
  };
}
