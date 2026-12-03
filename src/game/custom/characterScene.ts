import type { AccessoryBlueprint, CharacterBlueprint, FaceExpression, MaterialRamp, PointN } from './characterBlueprint';
import { clamp, luminance, type RGB } from './pixelColor';

export interface ScenePoint {
  x: number;
  y: number;
}

export interface SceneBox extends ScenePoint {
  w: number;
  h: number;
}

export type SceneEvidenceSource = 'face' | 'pose' | 'silhouette' | 'fallback' | 'user';

export interface SceneJoint {
  point: ScenePoint;
  source: SceneEvidenceSource;
  confidence: number;
}

export interface SceneArm {
  side: 'left' | 'right';
  shoulder: SceneJoint;
  elbow: SceneJoint;
  wrist: SceneJoint;
  hand: SceneBox;
  width: number;
}

export interface SceneLeg {
  side: 'left' | 'right';
  hip: SceneJoint;
  knee: SceneJoint;
  ankle: SceneJoint;
  width: number;
}

export interface SceneAnatomy {
  head: SceneBox;
  neck: SceneBox;
  torso: SceneBox;
  arms: SceneArm[];
  legs: SceneLeg[];
  hands: SceneBox[];
  feet: SceneBox[];
}

export interface SceneFace {
  bounds: SceneBox;
  chin: ScenePoint;
  leftEye: ScenePoint;
  rightEye: ScenePoint;
  nose: ScenePoint;
  mouth: ScenePoint;
  iris: RGB;
  eyeWhite: RGB;
  lip: RGB;
  skin: MaterialRamp;
  eyeOpenLeft: number;
  eyeOpenRight: number;
  gazeX: number;
  gazeY: number;
  tilt: number;
  sideFace: number;
  expression: FaceExpression;
  hasMask: boolean;
  mask: MaterialRamp;
}

export interface SceneHairLock {
  x: number;
  width: number;
  depth: number;
  direction: number;
  color: RGB;
}

export interface SceneHair {
  style: 'short' | 'medium' | 'long';
  base: RGB;
  fringe: SceneHairLock[];
  sideLeft: number;
  sideRight: number;
  asymmetry: number;
}

export type SceneClothingNodeKind = 'collar' | 'chest' | 'waist' | 'hem' | 'sleeve' | 'strap' | 'button' | 'pocket' | 'skirt-pleat' | 'boot';

export interface SceneClothingNode {
  kind: SceneClothingNodeKind;
  bounds: SceneBox;
  color: RGB;
  confidence: number;
}

export interface SceneClothing {
  top: MaterialRamp;
  bottom: MaterialRamp;
  coat: MaterialRamp;
  shoes: MaterialRamp;
  metal: MaterialRamp;
  accent: MaterialRamp;
  hasCoat: boolean;
  hasSkirt: boolean;
  hasPants: boolean;
  hasBoots: boolean;
  hasHelmet: boolean;
  hasHood: boolean;
  hasGoggles: boolean;
  hasFaceMask: boolean;
  hasStraps: boolean;
  faceMask: MaterialRamp;
  strap: MaterialRamp;
  nodes: SceneClothingNode[];
}

export type SceneAccessoryKind = AccessoryBlueprint['kind'];

export interface SceneAccessory {
  kind: SceneAccessoryKind;
  bounds: SceneBox;
  anchor: ScenePoint;
  layer: 'back' | 'body' | 'front';
  color: RGB;
  confidence: number;
  silhouette: boolean;
}

export type IdentityAnchorKind =
  | 'horns'
  | 'ears'
  | 'hair'
  | 'weapon'
  | 'effect'
  | 'face-mask'
  | 'hood'
  | 'goggles'
  | 'iris'
  | 'expression'
  | 'straps'
  | 'ornament'
  | 'coat'
  | 'skirt';

export interface IdentityAnchor {
  kind: IdentityAnchorKind;
  label: string;
  point: ScenePoint;
  confidence: number;
  contrast: number;
  silhouette: boolean;
  protected: boolean;
}

export interface CharacterScene {
  version: 1;
  anatomy: SceneAnatomy;
  face: SceneFace;
  hair: SceneHair;
  clothing: SceneClothing;
  accessories: SceneAccessory[];
  style: {
    headsTall: number;
    headRatio: number;
    roundness: number;
    outlineStrength: number;
    paletteBudget: number;
    masterDetail: number;
    runtimeDetail: number;
  };
  identityAnchors: IdentityAnchor[];
  diagnostics: {
    sources: SceneEvidenceSource[];
    fallbacks: string[];
    confidence: number;
  };
}

const scenePoint = (point: PointN): ScenePoint => ({ x: clamp(point.x), y: clamp(point.y) });

function sceneBox(x: number, y: number, w: number, h: number): SceneBox {
  const safeX = clamp(x);
  const safeY = clamp(y);
  return { x: safeX, y: safeY, w: clamp(w, 0.001, 1 - safeX), h: clamp(h, 0.001, 1 - safeY) };
}

function joint(point: PointN | null, fallback: ScenePoint, source: SceneEvidenceSource, confidence: number): SceneJoint {
  return { point: point ? scenePoint(point) : fallback, source: point ? source : 'fallback', confidence: point ? confidence : 0.2 };
}

function isTopAccessory(accessory: AccessoryBlueprint, blueprint: CharacterBlueprint): boolean {
  if (accessory.kind !== 'horns' && accessory.kind !== 'ears') return false;
  return accessory.bounds.y + accessory.bounds.h <= blueprint.face.bounds.y + blueprint.face.bounds.h * 0.62;
}

function accessoryAnchor(accessory: AccessoryBlueprint, blueprint: CharacterBlueprint, anatomy: SceneAnatomy): { point: ScenePoint; layer: SceneAccessory['layer'] } {
  const head = anatomy.head;
  const centerX = head.x + head.w / 2;
  if (accessory.kind === 'horns' || accessory.kind === 'ears') {
    const side = accessory.bounds.x + accessory.bounds.w / 2 < blueprint.head.center.x ? 'left' : 'right';
    return { point: { x: centerX + (side === 'left' ? -1 : 1) * head.w * 0.28, y: head.y + head.h * 0.12 }, layer: 'front' };
  }
  if (accessory.kind === 'goggles') return { point: { x: centerX, y: head.y + head.h * 0.43 }, layer: 'front' };
  if (accessory.kind === 'weapon') return { point: anatomy.hands[1] ?? { x: 0.68, y: 0.63 }, layer: 'front' };
  if (accessory.kind === 'effect') {
    const weapon = blueprint.accessories.find((item) => item.kind === 'weapon');
    return weapon
      ? { point: { x: clamp(anatomy.hands[1]?.x ?? 0.7), y: head.y + head.h * 0.05 }, layer: 'front' }
      : { point: { x: centerX - head.w * 0.55, y: head.y + head.h * 0.35 }, layer: 'back' };
  }
  if (accessory.kind === 'cape') return { point: { x: centerX, y: head.y + head.h }, layer: 'back' };
  if (accessory.kind === 'ornament') {
    const side = accessory.bounds.x + accessory.bounds.w / 2 < blueprint.head.center.x ? 'left' : 'right';
    return { point: { x: centerX + (side === 'left' ? -1 : 1) * head.w * 0.36, y: head.y + head.h * 0.3 }, layer: 'front' };
  }
  return { point: { x: centerX, y: head.y + head.h * 0.85 }, layer: 'body' };
}

function buildIdentityAnchors(
  blueprint: CharacterBlueprint,
  scene: Omit<CharacterScene, 'identityAnchors' | 'diagnostics'>,
): IdentityAnchor[] {
  const anchors: IdentityAnchor[] = [];
  const add = (kind: IdentityAnchorKind, label: string, point: ScenePoint, confidence: number, contrast: number, silhouette = false): void => {
    if (anchors.some((anchor) => anchor.kind === kind)) return;
    anchors.push({ kind, label, point, confidence: clamp(confidence), contrast: clamp(contrast), silhouette, protected: true });
  };
  const head = scene.anatomy.head;
  const centerX = head.x + head.w / 2;
  for (const accessory of scene.accessories) {
    if (accessory.kind === 'horns') add('horns', '双角', accessory.anchor, accessory.confidence, 0.92, true);
    else if (accessory.kind === 'ears') add('ears', '兔耳', accessory.anchor, accessory.confidence, 0.88, true);
    else if (accessory.kind === 'weapon') add('weapon', '武器', accessory.anchor, accessory.confidence, 0.82, true);
    else if (accessory.kind === 'effect') add('effect', '特效', accessory.anchor, accessory.confidence, 0.76);
    else if (accessory.kind === 'goggles') add('goggles', '护目镜', accessory.anchor, accessory.confidence, 0.74);
    else if (accessory.kind === 'ornament') add('ornament', '发饰', accessory.anchor, accessory.confidence, 0.86);
  }
  add('hair', blueprint.hair.style === 'long' ? '长发' : '发型', { x: centerX, y: head.y + head.h * 0.12 }, blueprint.hair.evidence.confidence, luminance(blueprint.hair.mass.base) > 175 ? 0.42 : 0.68, blueprint.hair.style === 'long');
  if (scene.clothing.hasFaceMask) add('face-mask', '黑色面罩', { x: centerX, y: head.y + head.h * 0.67 }, 0.86, 0.96);
  if (scene.clothing.hasHood) add('hood', '兜帽', { x: centerX, y: head.y }, 0.82, 0.7, true);
  if (scene.clothing.hasStraps) add('straps', 'X 背带', { x: centerX, y: scene.anatomy.torso.y + scene.anatomy.torso.h * 0.35 }, 0.78, 0.88);
  if (scene.clothing.hasCoat) add('coat', '外套', { x: centerX, y: scene.anatomy.torso.y + scene.anatomy.torso.h * 0.55 }, blueprint.clothing.evidence.confidence, 0.55);
  if (scene.clothing.hasSkirt) add('skirt', '裙装', { x: centerX, y: scene.anatomy.torso.y + scene.anatomy.torso.h }, blueprint.clothing.evidence.confidence, 0.5);
  const iris = scene.face.iris;
  const colorfulIris = Math.max(...iris) - Math.min(...iris) > 28;
  if (colorfulIris) add('iris', '虹膜颜色', { x: scene.face.rightEye.x, y: scene.face.rightEye.y }, blueprint.face.evidence.confidence, 0.7);
  if (scene.face.expression !== 'neutral') add('expression', scene.face.expression === 'tongue' ? '吐舌笑' : '表情', scene.face.mouth, blueprint.face.evidence.confidence, 0.62);
  return anchors;
}

export function compileCharacterScene(blueprint: CharacterBlueprint): CharacterScene {
  const topAccessory = blueprint.accessories.filter((accessory) => isTopAccessory(accessory, blueprint)).sort((a, b) => a.bounds.y - b.bounds.y)[0];
  const top = topAccessory ? 0.15 : 0.075;
  const bottom = 0.94;
  const visibleHeight = bottom - top;
  const requestedRatio = blueprint.headRatioOverride ?? 0.42;
  const headRatio = clamp(requestedRatio, 0.36, 0.46);
  const headH = visibleHeight * headRatio;
  const headW = clamp(headH * 0.98, 0.34, 0.43);
  const headX = 0.5 - headW / 2;
  const headY = top;
  const head = sceneBox(headX, headY, headW, headH);
  const headBottom = headY + headH;
  const bodyTop = headBottom - headH * 0.12;
  const hipY = bodyTop + (bottom - bodyTop) * 0.58;
  const waistY = bodyTop + (hipY - bodyTop) * 0.5;
  const shoulderW = clamp(headW * 0.92, 0.34, 0.43);
  const waistW = clamp(shoulderW * 0.7, 0.24, 0.31);
  const hipW = clamp(shoulderW * 0.82, 0.28, 0.36);
  const torso = sceneBox(0.5 - shoulderW / 2, bodyTop, shoulderW, hipY - bodyTop + 0.015);
  const neck = sceneBox(0.5 - headW * 0.13, headBottom - headH * 0.1, headW * 0.26, headH * 0.2);
  const leftShoulder = { x: 0.5 - shoulderW * 0.42, y: bodyTop + 0.025 };
  const rightShoulder = { x: 0.5 + shoulderW * 0.42, y: bodyTop + 0.025 };
  const leftElbow = { x: leftShoulder.x - 0.035, y: bodyTop + (bottom - bodyTop) * 0.28 };
  const rightElbow = { x: rightShoulder.x + 0.035, y: bodyTop + (bottom - bodyTop) * 0.28 };
  const leftWrist = { x: leftElbow.x - 0.015, y: bodyTop + (bottom - bodyTop) * 0.49 };
  const rightWrist = { x: rightElbow.x + 0.015, y: bodyTop + (bottom - bodyTop) * 0.49 };
  const poseSource: SceneEvidenceSource = blueprint.body.pose.leftShoulder || blueprint.body.pose.rightShoulder ? 'pose' : 'fallback';
  const poseConfidence = blueprint.clothing.evidence.confidence;
  const arms: SceneArm[] = [
    {
      side: 'left',
      shoulder: joint(blueprint.body.pose.leftShoulder, leftShoulder, poseSource, poseConfidence),
      elbow: joint(blueprint.body.pose.leftElbow, leftElbow, poseSource, poseConfidence * 0.9),
      wrist: joint(blueprint.body.pose.leftWrist, leftWrist, poseSource, poseConfidence * 0.85),
      hand: sceneBox(leftWrist.x - 0.035, leftWrist.y, 0.07, 0.075),
      width: 0.075,
    },
    {
      side: 'right',
      shoulder: joint(blueprint.body.pose.rightShoulder, rightShoulder, poseSource, poseConfidence),
      elbow: joint(blueprint.body.pose.rightElbow, rightElbow, poseSource, poseConfidence * 0.9),
      wrist: joint(blueprint.body.pose.rightWrist, rightWrist, poseSource, poseConfidence * 0.85),
      hand: sceneBox(rightWrist.x - 0.035, rightWrist.y, 0.07, 0.075),
      width: 0.075,
    },
  ];
  const leftHip = { x: 0.5 - hipW * 0.22, y: hipY };
  const rightHip = { x: 0.5 + hipW * 0.22, y: hipY };
  const leftKnee = { x: leftHip.x - 0.008, y: hipY + (bottom - hipY) * 0.52 };
  const rightKnee = { x: rightHip.x + 0.008, y: hipY + (bottom - hipY) * 0.52 };
  const leftAnkle = { x: leftHip.x - 0.018, y: bottom - 0.055 };
  const rightAnkle = { x: rightHip.x + 0.018, y: bottom - 0.055 };
  const legs: SceneLeg[] = [
    {
      side: 'left',
      hip: joint(blueprint.body.pose.leftHip, leftHip, poseSource, poseConfidence),
      knee: joint(blueprint.body.pose.leftKnee, leftKnee, poseSource, poseConfidence * 0.9),
      ankle: joint(blueprint.body.pose.leftAnkle, leftAnkle, poseSource, poseConfidence * 0.85),
      width: 0.078,
    },
    {
      side: 'right',
      hip: joint(blueprint.body.pose.rightHip, rightHip, poseSource, poseConfidence),
      knee: joint(blueprint.body.pose.rightKnee, rightKnee, poseSource, poseConfidence * 0.9),
      ankle: joint(blueprint.body.pose.rightAnkle, rightAnkle, poseSource, poseConfidence * 0.85),
      width: 0.078,
    },
  ];
  const hands = arms.map((arm) => arm.hand);
  const feet = legs.map((leg) => sceneBox(leg.ankle.point.x - 0.055, leg.ankle.point.y + 0.005, 0.11, 0.05));
  const anatomy: SceneAnatomy = { head, neck, torso, arms, legs, hands, feet };

  const faceW = head.w * 0.8;
  const faceH = head.h * 0.8;
  const faceBounds = sceneBox(0.5 - faceW / 2, head.y + head.h * 0.1, faceW, faceH);
  const spacing = clamp(blueprint.face.eyeDistance / Math.max(0.01, blueprint.face.bounds.w), 0.48, 0.7) * faceW;
  const eyeY = faceBounds.y + faceBounds.h * 0.4;
  const face: SceneFace = {
    bounds: faceBounds,
    chin: { x: 0.5, y: faceBounds.y + faceBounds.h * 0.98 },
    leftEye: { x: 0.5 - spacing / 2, y: eyeY },
    rightEye: { x: 0.5 + spacing / 2, y: eyeY },
    nose: { x: 0.5, y: faceBounds.y + faceBounds.h * 0.59 },
    mouth: { x: 0.5, y: faceBounds.y + faceBounds.h * 0.76 },
    iris: blueprint.face.iris.base,
    eyeWhite: blueprint.face.eyeWhite.base,
    lip: blueprint.face.lip.base,
    skin: blueprint.face.skin,
    eyeOpenLeft: blueprint.face.eyeOpenLeft,
    eyeOpenRight: blueprint.face.eyeOpenRight,
    gazeX: blueprint.face.gazeX,
    gazeY: blueprint.face.gazeY,
    tilt: blueprint.face.tilt,
    sideFace: blueprint.face.sideFace,
    expression: blueprint.face.expression,
    hasMask: blueprint.clothing.hasFaceMask,
    mask: blueprint.clothing.faceMask,
  };

  const fringe: SceneHairLock[] = blueprint.hair.fringe.map((depth, index, all) => ({
    x: faceBounds.x + faceBounds.w * (index / Math.max(1, all.length - 1)),
    width: faceBounds.w / Math.max(1, all.length) * (0.76 + depth * 0.38 + (index % 3) * 0.08),
    depth: clamp(depth),
    direction: blueprint.hair.asymmetry + (index % 2 === 0 ? 0.08 : -0.08),
    color: blueprint.hair.regions.fringe.ramp.colors[index % 3 === 0 ? 3 : 2] ?? blueprint.hair.mass.base,
  }));
  const hair: SceneHair = {
    style: blueprint.hair.style,
    base: blueprint.hair.mass.base,
    fringe,
    sideLeft: blueprint.hair.sideLeft,
    sideRight: blueprint.hair.sideRight,
    asymmetry: blueprint.hair.asymmetry,
  };

  const clothing: SceneClothing = {
    top: blueprint.clothing.top,
    bottom: blueprint.clothing.bottom,
    coat: blueprint.clothing.coat,
    shoes: blueprint.clothing.shoes,
    metal: blueprint.clothing.metal,
    accent: blueprint.clothing.accent,
    hasCoat: blueprint.clothing.hasCoat,
    hasSkirt: blueprint.clothing.hasSkirt,
    hasPants: blueprint.clothing.hasPants,
    hasBoots: blueprint.clothing.hasBoots,
    hasHelmet: blueprint.clothing.hasHelmet,
    hasHood: blueprint.clothing.hasHood,
    hasGoggles: blueprint.clothing.hasGoggles,
    hasFaceMask: blueprint.clothing.hasFaceMask,
    hasStraps: blueprint.clothing.hasStraps,
    faceMask: blueprint.clothing.faceMask,
    strap: blueprint.clothing.strap,
    nodes: [
      { kind: 'collar', bounds: sceneBox(0.5 - shoulderW * 0.2, bodyTop, shoulderW * 0.4, 0.055), color: blueprint.clothing.regions.collar.ramp.base, confidence: blueprint.clothing.regions.collar.confidence },
      { kind: 'chest', bounds: torso, color: blueprint.clothing.top.base, confidence: blueprint.clothing.evidence.confidence },
      { kind: 'waist', bounds: sceneBox(0.5 - waistW / 2, waistY - 0.015, waistW, 0.035), color: blueprint.clothing.accent.base, confidence: 0.72 },
      { kind: 'hem', bounds: sceneBox(0.5 - hipW / 2, hipY - 0.01, hipW, 0.04), color: blueprint.clothing.bottom.base, confidence: 0.68 },
      ...(blueprint.clothing.hasStraps ? [
        { kind: 'strap' as const, bounds: sceneBox(0.5 - shoulderW * 0.38, bodyTop + 0.02, shoulderW * 0.76, (hipY - bodyTop) * 0.72), color: blueprint.clothing.strap.base, confidence: 0.8 },
      ] : []),
      ...(blueprint.clothing.hasSkirt ? Array.from({ length: 4 }, (_, index): SceneClothingNode => ({
        kind: 'skirt-pleat',
        bounds: sceneBox(0.5 - hipW * 0.4 + index * hipW * 0.2, hipY, hipW * 0.16, 0.09),
        color: blueprint.clothing.bottom.colors[index % 4] ?? blueprint.clothing.bottom.base,
        confidence: 0.62,
      })) : []),
      ...(blueprint.clothing.hasCoat ? [
        ...[-1, 1].map((side): SceneClothingNode => ({
          kind: 'pocket',
          bounds: sceneBox(0.5 + side * waistW * 0.3 - 0.025, waistY - 0.075, 0.05, 0.07),
          color: side < 0 ? blueprint.clothing.regions.leftPanel.ramp.base : blueprint.clothing.regions.rightPanel.ramp.base,
          confidence: 0.66,
        })),
        ...[-1, 1].map((side): SceneClothingNode => ({
          kind: 'sleeve',
          bounds: sceneBox(0.5 + side * shoulderW * 0.42 - 0.03, bodyTop + (hipY - bodyTop) * 0.28, 0.06, 0.05),
          color: blueprint.clothing.coat.base,
          confidence: 0.7,
        })),
      ] : []),
      ...Array.from({ length: 3 }, (_, index): SceneClothingNode => ({
        kind: 'button',
        bounds: sceneBox(0.495, bodyTop + (index + 1) * (waistY - bodyTop) / 4, 0.01, 0.012),
        color: blueprint.clothing.accent.base,
        confidence: 0.72,
      })),
      ...feet.map((foot): SceneClothingNode => ({ kind: 'boot', bounds: foot, color: blueprint.clothing.shoes.base, confidence: 0.7 })),
    ],
  };

  const accessories: SceneAccessory[] = blueprint.accessories.map((accessory) => {
    const attached = accessoryAnchor(accessory, blueprint, anatomy);
    return {
      kind: accessory.kind,
      bounds: { ...scenePoint(accessory.bounds), w: accessory.bounds.w, h: accessory.bounds.h },
      anchor: attached.point,
      layer: attached.layer,
      color: accessory.color,
      confidence: accessory.confidence,
      silhouette: accessory.kind === 'horns' || accessory.kind === 'ears' || accessory.kind === 'weapon' || accessory.kind === 'ornament',
    };
  });

  const sceneWithoutAnchors: Omit<CharacterScene, 'identityAnchors' | 'diagnostics'> = {
    version: 1,
    anatomy,
    face,
    hair,
    clothing,
    accessories,
    style: {
      headsTall: 1 / headRatio,
      headRatio,
      roundness: 0.82,
      outlineStrength: 0.42,
      paletteBudget: 64,
      masterDetail: 1,
      runtimeDetail: 0.5,
    },
  };
  const identityAnchors = buildIdentityAnchors(blueprint, sceneWithoutAnchors);
  const sources = new Set<SceneEvidenceSource>([blueprint.face.evidence.source, blueprint.clothing.evidence.source, poseSource]);
  return {
    ...sceneWithoutAnchors,
    identityAnchors,
    diagnostics: {
      sources: [...sources],
      fallbacks: blueprint.notes.slice(),
      confidence: blueprint.confidence,
    },
  };
}

export function sceneToGeometry(scene: CharacterScene): {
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
} {
  const head = scene.anatomy.head;
  const torso = scene.anatomy.torso;
  const waist = scene.clothing.nodes.find((node) => node.kind === 'waist')?.bounds;
  return {
    cx: (head.x + head.w / 2) * 96,
    headTop: head.y * 120,
    headW: head.w * 96,
    headH: head.h * 120,
    headBottom: (head.y + head.h) * 120,
    faceTop: scene.face.bounds.y * 120,
    faceW: scene.face.bounds.w * 96,
    faceH: scene.face.bounds.h * 120,
    bodyTop: torso.y * 120,
    waistY: (waist?.y ?? torso.y + torso.h * 0.5) * 120,
    hipY: (torso.y + torso.h) * 120,
    bottomY: 0.94 * 120,
    shoulderW: torso.w * 96,
    waistW: (waist?.w ?? torso.w * 0.7) * 96,
    hipW: torso.w * 96 * 0.82,
  };
}
