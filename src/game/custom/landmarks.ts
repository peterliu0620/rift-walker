import {
  FaceLandmarker,
  FilesetResolver,
  PoseLandmarker,
} from '@mediapipe/tasks-vision';

export interface RecognizedPoint {
  x: number;
  y: number;
  z: number;
  visibility: number;
}

export interface FaceExpression {
  eyeOpenLeft: number;
  eyeOpenRight: number;
  jawOpen: number;
  smile: number;
  cheekSquint: number;
  browDown: number;
  browUp: number;
  pucker: number;
}

export interface FaceRecognition {
  landmarks: RecognizedPoint[];
  blendshapes: Record<string, number>;
  expression: FaceExpression;
  bounds: { x: number; y: number; w: number; h: number };
  tilt: number;
  confidence: number;
}

export interface PoseRecognition {
  landmarks: RecognizedPoint[];
  confidence: number;
  coverage: number;
}

export interface CharacterRecognition {
  face: FaceRecognition | null;
  pose: PoseRecognition | null;
  notes: string[];
}

type RecognitionStage = 'face' | 'pose' | 'ready';

let filesetPromise: Promise<Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>> | null = null;
let facePromise: Promise<FaceLandmarker> | null = null;
let posePromise: Promise<PoseLandmarker> | null = null;

function wasmBase(): string {
  return new URL('mediapipe/wasm', document.baseURI).href;
}

function modelUrl(name: string): string {
  return new URL(`mediapipe/models/${name}`, document.baseURI).href;
}

function fileset() {
  if (!filesetPromise) {
    filesetPromise = FilesetResolver.forVisionTasks(wasmBase()).catch((error: unknown) => {
      filesetPromise = null;
      throw error;
    });
  }
  return filesetPromise;
}

function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!facePromise) {
    facePromise = (async () => {
      const vision = await fileset();
      try {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelUrl('face_landmarker.task'), delegate: 'GPU' },
          runningMode: 'IMAGE',
          numFaces: 1,
          minFaceDetectionConfidence: 0.2,
          minFacePresenceConfidence: 0.2,
          outputFaceBlendshapes: true,
        });
      } catch {
        return FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelUrl('face_landmarker.task'), delegate: 'CPU' },
          runningMode: 'IMAGE',
          numFaces: 1,
          minFaceDetectionConfidence: 0.2,
          minFacePresenceConfidence: 0.2,
          outputFaceBlendshapes: true,
        });
      }
    })().catch((error: unknown) => {
      facePromise = null;
      throw error;
    });
  }
  return facePromise;
}

function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (!posePromise) {
    posePromise = (async () => {
      const vision = await fileset();
      try {
        return await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelUrl('pose_landmarker_lite.task'), delegate: 'GPU' },
          runningMode: 'IMAGE',
          numPoses: 1,
          minPoseDetectionConfidence: 0.3,
          minPosePresenceConfidence: 0.3,
          outputSegmentationMasks: false,
        });
      } catch {
        return PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: modelUrl('pose_landmarker_lite.task'), delegate: 'CPU' },
          runningMode: 'IMAGE',
          numPoses: 1,
          minPoseDetectionConfidence: 0.3,
          minPosePresenceConfidence: 0.3,
          outputSegmentationMasks: false,
        });
      }
    })().catch((error: unknown) => {
      posePromise = null;
      throw error;
    });
  }
  return posePromise;
}

export function warmupLandmarks(onStage?: (stage: RecognitionStage) => void): void {
  onStage?.('face');
  void getFaceLandmarker()
    .then(() => {
      onStage?.('pose');
      return getPoseLandmarker();
    })
    .then(() => onStage?.('ready'))
    .catch(() => undefined);
}

function pointList(
  points: Array<{ x: number; y: number; z: number; visibility?: number }>,
): RecognizedPoint[] {
  return points.map((point) => ({
    x: point.x,
    y: point.y,
    z: point.z,
    visibility: point.visibility ?? 1,
  }));
}

function score(
  categories: Array<{ categoryName: string; score: number }> | undefined,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const category of categories ?? []) result[category.categoryName] = category.score;
  return result;
}

function expressionFrom(shapes: Record<string, number>): FaceExpression {
  const average = (a: string, b: string): number => ((shapes[a] ?? 0) + (shapes[b] ?? 0)) / 2;
  return {
    eyeOpenLeft: 1 - Math.max(shapes.eyeBlinkLeft ?? 0, shapes.eyeSquintLeft ?? 0),
    eyeOpenRight: 1 - Math.max(shapes.eyeBlinkRight ?? 0, shapes.eyeSquintRight ?? 0),
    jawOpen: shapes.jawOpen ?? 0,
    smile: average('mouthSmileLeft', 'mouthSmileRight'),
    cheekSquint: average('cheekSquintLeft', 'cheekSquintRight'),
    browDown: average('browDownLeft', 'browDownRight'),
    browUp: average('browInnerUp', 'browOuterUpLeft'),
    pucker: average('mouthPucker', 'mouthFunnel'),
  };
}

function faceResult(
  points: RecognizedPoint[],
  categories: Array<{ categoryName: string; score: number }> | undefined,
): FaceRecognition | null {
  if (points.length < 468) return null;
  const blendshapes = score(categories);
  const visible = points.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  if (visible.length < 400) return null;
  const xs = visible.map((point) => point.x);
  const ys = visible.map((point) => point.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const left = points[33] ?? visible[0];
  const right = points[263] ?? visible[visible.length - 1];
  const visibility = visible.reduce((sum, point) => sum + Math.max(0, Math.min(1, point.visibility)), 0) / visible.length;
  return {
    landmarks: points,
    blendshapes,
    expression: expressionFrom(blendshapes),
    bounds: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
    tilt: Math.atan2(right.y - left.y, Math.max(0.0001, right.x - left.x)),
    confidence: Math.max(0.2, visibility),
  };
}

function poseResult(points: RecognizedPoint[]): PoseRecognition | null {
  if (points.length < 25) return null;
  const valid = points.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  const visible = valid.filter((point) => point.visibility >= 0.35);
  if (visible.length < 6) return null;
  return {
    landmarks: points,
    confidence: visible.reduce((sum, point) => sum + Math.min(1, point.visibility), 0) / visible.length,
    coverage: visible.length / 33,
  };
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function recognitionCanvas(source: HTMLCanvasElement, mask?: Uint8Array): HTMLCanvasElement {
  const maxSide = Math.max(source.width, source.height);
  const scale = maxSide < 512 ? 512 / maxSide : maxSide > 1024 ? 1024 / maxSide : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  const context = canvas.getContext('2d');
  if (!context) return source;
  context.fillStyle = '#f4f1eb';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (mask?.length === source.width * source.height) {
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = source.width;
    maskCanvas.height = source.height;
    const maskContext = maskCanvas.getContext('2d');
    if (maskContext) {
      const image = maskContext.createImageData(source.width, source.height);
      for (let i = 0; i < mask.length; i++) {
        image.data[i * 4] = 255;
        image.data[i * 4 + 1] = 255;
        image.data[i * 4 + 2] = 255;
        image.data[i * 4 + 3] = mask[i];
      }
      maskContext.putImageData(image, 0, 0);
      context.globalCompositeOperation = 'destination-in';
      context.drawImage(maskCanvas, 0, 0, canvas.width, canvas.height);
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#f4f1eb';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.globalCompositeOperation = 'source-over';
    }
  }
  return canvas;
}

export async function recognizeLandmarks(
  source: HTMLCanvasElement,
  onStage?: (stage: RecognitionStage) => void,
  mask?: Uint8Array,
): Promise<CharacterRecognition> {
  const input = recognitionCanvas(source, mask);
  const poseInput = recognitionCanvas(source);
  const notes: string[] = [];
  onStage?.('face');
  await nextFrame();
  const faceOutcome = await Promise.allSettled([getFaceLandmarker()]);
  const faceModel = faceOutcome[0].status === 'fulfilled' ? faceOutcome[0].value : null;
  let face: FaceRecognition | null = null;
  if (!faceModel) notes.push('人脸模型不可用，改用轮廓估计');
  else {
    try {
      const result = faceModel.detect(input);
      const detected = faceResult(pointList(result.faceLandmarks[0] ?? []), result.faceBlendshapes[0]?.categories);
      face = detected && detected.confidence >= 0.3 ? detected : null;
      if (!face) notes.push('未找到可信人脸，保留源图轮廓与分区取色');
    } catch {
      notes.push('人脸识别失败，保留源图轮廓与分区取色');
    }
  }

  onStage?.('pose');
  await nextFrame();
  const poseOutcome = await Promise.allSettled([getPoseLandmarker()]);
  const poseModel = poseOutcome[0].status === 'fulfilled' ? poseOutcome[0].value : null;
  let pose: PoseRecognition | null = null;
  if (!poseModel) notes.push('姿态模型不可用，改用人物轮廓');
  else {
    try {
      const result = poseModel.detect(poseInput);
      pose = poseResult(pointList(result.landmarks[0] ?? []));
      result.close();
      if (!pose) notes.push('姿态不完整，使用轮廓估计肩腰与四肢');
    } catch {
      notes.push('姿态识别失败，使用人物轮廓');
    }
  }
  onStage?.('ready');
  return { face, pose, notes };
}
