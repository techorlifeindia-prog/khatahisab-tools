// [TL-SUP-B-FACE: Worker Face Attendance AI Matcher API]
import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getMongoClient } from "@/lib/mongodb";
import { resolveSupervisorContext } from "@/lib/supervisorContext";
import type { FactoryWorker } from "@/app/api/supervisor-hourly/route";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

function parseBase64Image(raw: string): { mimeType: string; data: string } {
  const m = raw.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  return { mimeType: m ? m[1] : "image/jpeg", data: m ? m[2] : raw };
}

export async function POST(request: Request) {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json({ error: "GEMINI_API_KEY not configured" }, { status: 500 });
  }
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  const body = (await request.json()) as { capturedPhoto?: string };
  if (!body.capturedPhoto || typeof body.capturedPhoto !== "string") {
    return NextResponse.json({ error: "capturedPhoto required" }, { status: 400 });
  }

  const client = await getMongoClient();
  const doc = await client
    .db()
    .collection<{ userEmail: string; workers?: FactoryWorker[] }>("supervisor_hourly_logs")
    .findOne({ userEmail: auth.ctx.ownerEmail });

  const registered = (doc?.workers || []).filter((w) => Boolean(w.facePhoto));
  if (registered.length === 0) {
    return NextResponse.json({ matchedWorkerId: null, error: "No worker face photos registered in Setup → Workers" }, { status: 400 });
  }

  const liveImg = parseBase64Image(body.capturedPhoto);
  const parts: Array<string | { inlineData: { mimeType: string; data: string } }> = [
    "You are a strict factory biometric attendance assistant. Image 1 is the LIVE camera check-in photo.",
    "1) ANTI-SPOOF CHECK: Verify Image 1 is a REAL LIVE PERSON standing in front of the camera — NOT a photo on a phone/monitor screen (look for screen glare, pixels, moire, phone bezels), NOT a printed paper photo, and NOT a static poster. If it is a screen or printed photo, set isLivePerson to false and matchedWorkerId to null.",
    "2) STRICT FACE MATCH: Compare the live person in Image 1 against the registered worker reference photos below by facial structure (eyes, nose bridge, jawline, ears, hairline — ignore shirt/background). Score the top match (0-100) and the second-closest worker (0-100). Only set matchedWorkerId if you are 100% CERTAIN it is the exact same person (score >= 85 and clearly distinct from every other worker), otherwise null.",
    "LIVE CHECK-IN PHOTO (Image 1):",
    { inlineData: liveImg },
  ];

  registered.slice(0, 35).forEach((w, idx) => {
    parts.push(`Reference Worker #${idx + 1} -> id: "${w.id}", name: "${w.name}"`);
    parts.push({ inlineData: parseBase64Image(w.facePhoto!) });
  });

  parts.push(
    'Reply strictly in JSON: {"isLivePerson": true, "matchedWorkerId": "worker_id_or_null", "score": 92, "secondScore": 45, "confidence": "high" | "medium" | "low"}'
  );

  for (const modelName of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(parts);
      const text = result.response.text().trim();
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as {
          isLivePerson?: boolean;
          matchedWorkerId?: unknown;
          score?: unknown;
          secondScore?: unknown;
          confidence?: string;
        };
        if (parsed.isLivePerson === false) {
          return NextResponse.json({
            matchedWorkerId: null,
            confidence: "low",
            error: "Fake / screen photo detected! Scan live face in person.",
          });
        }
        const score = typeof parsed.score === "number" ? parsed.score : 0;
        const secondScore = typeof parsed.secondScore === "number" ? parsed.secondScore : 0;
        const strictPass =
          parsed.confidence === "high" &&
          score >= 85 &&
          (registered.length === 1 || score - secondScore >= 15);
        const matched =
          strictPass && typeof parsed.matchedWorkerId === "string"
            ? registered.find((w) => w.id === parsed.matchedWorkerId)
            : undefined;
        return NextResponse.json({
          matchedWorkerId: matched?.id || null,
          matchedWorkerName: matched?.name || null,
          confidence: parsed.confidence || "low",
          error: matched ? undefined : "Uncertain face match — hold steady or tap worker manually",
        });
      }
    } catch {
      // Try next fallback model
    }
  }

  return NextResponse.json({ matchedWorkerId: null, confidence: "low", error: "Face match failed" });
}
