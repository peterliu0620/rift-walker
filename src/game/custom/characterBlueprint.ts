import type { RGB } from './pixelColor';

export interface PointN {
  x: number;
  y: number;
}

export interface BoxN {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MaterialRamp {
  base: RGB;
  colors: RGB[];
}

export interface SemanticRegion {
  bounds: BoxN;
  ramp: MaterialRamp;
  confidence: number;
}

export type FaceExpression = 'auto' | 'neutral' | 'smile' | 'open' | 'wink' | 'serious' | 'tongue';

export interface CharacterOverrides {
  expression: FaceExpression;
  headRatio: number | null;
  showAccessories: boolean;
}

export interface FeatureEvidence {
  source: 'face' | 'pose' | 'silhouette' | 'fallback' | 'user';
  confidence: number;
}

export interface FaceBlueprint {
  bounds: BoxN;
  chin: PointN;
  leftEye: PointN;
  rightEye: PointN;
  mouth: PointN;
  nose: PointN;
  eyeDistance: number;
  eyeOpenLeft: number;
  eyeOpenRight: number;
  gazeX: number;
  gazeY: number;
  jawOpen: number;
  smile: number;
  tilt: number;
  sideFace: number;
  jawWidth: number;
  cheekWidth: number;
  skin: MaterialRamp;
  eyeWhite: MaterialRamp;
  iris: MaterialRamp;
  lip: MaterialRamp;
  regions: {
    leftEye: SemanticRegion;
    rightEye: SemanticRegion;
    nose: SemanticRegion;
    mouth: SemanticRegion;
    leftCheek: SemanticRegion;
    rightCheek: SemanticRegion;
    jaw: SemanticRegion;
  };
  expression: Exclude<FaceExpression, 'auto'>;
  sourceDetail: boolean;
  evidence: FeatureEvidence;
}

export interface HairBlueprint {
  mass: MaterialRamp;
  shadow: MaterialRamp;
  highlight: MaterialRamp;
  style: 'short' | 'medium' | 'long';
  fringe: number[];
  regions: {
    crown: SemanticRegion;
    fringe: SemanticRegion;
    left: SemanticRegion;
    right: SemanticRegion;
    back: SemanticRegion;
  };
  sideLeft: number;
  sideRight: number;
  asymmetry: number;
  evidence: FeatureEvidence;
}

export interface BodyPoseBlueprint {
  leftShoulder: PointN | null;
  rightShoulder: PointN | null;
  leftElbow: PointN | null;
  rightElbow: PointN | null;
  leftWrist: PointN | null;
  rightWrist: PointN | null;
  leftHip: PointN | null;
  rightHip: PointN | null;
  leftKnee: PointN | null;
  rightKnee: PointN | null;
  leftAnkle: PointN | null;
  rightAnkle: PointN | null;
}

export interface ClothingBlueprint {
  top: MaterialRamp;
  bottom: MaterialRamp;
  coat: MaterialRamp;
  shoes: MaterialRamp;
  metal: MaterialRamp;
  accent: MaterialRamp;
  regions: {
    collar: SemanticRegion;
    chest: SemanticRegion;
    waist: SemanticRegion;
    hem: SemanticRegion;
    leftPanel: SemanticRegion;
    rightPanel: SemanticRegion;
  };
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
  coatLength: number;
  skirtLength: number;
  shoulderWidth: number;
  waistWidth: number;
  hipWidth: number;
  evidence: FeatureEvidence;
}

export interface AccessoryBlueprint {
  kind: 'horns' | 'ears' | 'helmet' | 'goggles' | 'weapon' | 'cape' | 'effect' | 'ornament';
  bounds: BoxN;
  color: RGB;
  confidence: number;
  mask: Uint8Array | null;
  maskWidth: number;
  maskHeight: number;
}

export interface CharacterBlueprint {
  version: 1;
  headRatioOverride: number | null;
  crop: BoxN;
  silhouette: number[];
  head: {
    center: PointN;
    top: number;
    width: number;
    height: number;
    bottom: number;
    bodyTop: number;
  };
  body: {
    centerX: number;
    shoulderY: number;
    waistY: number;
    hipY: number;
    bottomY: number;
    pose: BodyPoseBlueprint;
  };
  face: FaceBlueprint;
  hair: HairBlueprint;
  clothing: ClothingBlueprint;
  accessories: AccessoryBlueprint[];
  confidence: number;
  notes: string[];
}

export function applyCharacterOverrides(
  blueprint: CharacterBlueprint,
  overrides: CharacterOverrides,
): CharacterBlueprint {
  const next: CharacterBlueprint = {
    ...blueprint,
    headRatioOverride: overrides.headRatio,
    face: { ...blueprint.face },
    hair: { ...blueprint.hair },
    clothing: { ...blueprint.clothing },
    accessories: overrides.showAccessories ? blueprint.accessories : [],
  };
  if (!overrides.showAccessories) {
    next.clothing.hasHelmet = false;
    next.clothing.hasGoggles = false;
  }
  if (overrides.expression !== 'auto') {
    next.face.expression = overrides.expression;
    next.face.sourceDetail = false;
  }
  if (overrides.headRatio !== null) {
    const height = Math.max(0.42, Math.min(0.7, overrides.headRatio));
    const top = Math.max(0.025, Math.min(0.12, next.head.top));
    next.head = {
      ...next.head,
      top,
      height,
      bottom: top + height,
      bodyTop: top + height - 0.075,
    };
    next.body = { ...next.body, shoulderY: next.head.bodyTop + 0.035 };
  }
  return next;
}
