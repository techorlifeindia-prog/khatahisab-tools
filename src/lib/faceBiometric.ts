// [TL-SUP-F-LIB: 128-D Face-API Biometric Matcher]
import type * as FaceApiTypes from "@vladmandic/face-api";
import type { FactoryWorker } from "@/app/api/supervisor-hourly/route";

let faceApiMod: typeof FaceApiTypes | null = null;
let modelsLoaded: Promise<void> | null = null;
const refCache = new Map<string, { photo: string; desc: Float32Array }>();

async function ensureFaceApi(): Promise<typeof FaceApiTypes> {
  if (!faceApiMod) faceApiMod = await import("@vladmandic/face-api");
  if (!modelsLoaded) {
    modelsLoaded = Promise.all([
      faceApiMod.nets.ssdMobilenetv1.loadFromUri("/models"),
      faceApiMod.nets.faceLandmark68Net.loadFromUri("/models"),
      faceApiMod.nets.faceRecognitionNet.loadFromUri("/models"),
    ]).then(() => undefined);
  }
  await modelsLoaded;
  return faceApiMod;
}

async function extractDescriptor(faceapi: typeof FaceApiTypes, dataUrl: string): Promise<Float32Array | null> {
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = dataUrl;
  });
  const det = await faceapi.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor();
  return det?.descriptor || null;
}

export async function matchWorkerFace128D(
  capturedPhoto: string,
  workers: FactoryWorker[]
): Promise<{ matchedWorkerId: string | null; matchedWorkerName?: string; distance?: number; error?: string }> {
  const registered = workers.filter((w) => Boolean(w.facePhoto));
  if (registered.length === 0) {
    return { matchedWorkerId: null, error: "No worker face photos registered in Setup → Workers" };
  }
  const faceapi = await ensureFaceApi();
  const liveDesc = await extractDescriptor(faceapi, capturedPhoto);
  if (!liveDesc) {
    return { matchedWorkerId: null, error: "No clear face detected — look straight at camera" };
  }

  let best: { w: FactoryWorker; dist: number } | null = null;
  let secondDist = Infinity;

  for (const w of registered) {
    const cached = refCache.get(w.id);
    let desc = cached && cached.photo === w.facePhoto ? cached.desc : null;
    if (!desc && w.facePhoto) {
      desc = await extractDescriptor(faceapi, w.facePhoto);
      if (desc) refCache.set(w.id, { photo: w.facePhoto, desc });
    }
    if (!desc) continue;
    const dist = faceapi.euclideanDistance(liveDesc, desc);
    if (!best || dist < best.dist) {
      if (best) secondDist = Math.min(secondDist, best.dist);
      best = { w, dist };
    } else if (dist < secondDist) {
      secondDist = dist;
    }
  }

  if (!best || best.dist > 0.42 || (registered.length > 1 && secondDist - best.dist < 0.06)) {
    return { matchedWorkerId: null, distance: best?.dist, error: "Face not matched clearly — try closer or tap manually" };
  }
  return { matchedWorkerId: best.w.id, matchedWorkerName: best.w.name, distance: best.dist };
}
