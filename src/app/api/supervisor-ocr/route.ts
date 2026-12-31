// [TL-SUP-B-OCR: Molding Machine Counter Display AI Reader API]
import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveSupervisorContext } from "@/lib/supervisorContext";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

export async function POST(request: Request) {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json({ error: "GEMINI_API_KEY not configured" }, { status: 500 });
  }

  const body = (await request.json()) as { imageBase64?: string; mode?: "counter" | "register"; workerNames?: string[] };
  if (!body.imageBase64 || typeof body.imageBase64 !== "string") {
    return NextResponse.json({ error: "imageBase64 required" }, { status: 400 });
  }

  // [TL-SUP-B-OCR-01: Extract MIME type and raw base64 payload]
  const match = body.imageBase64.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  const mimeType = match ? match[1] : "image/jpeg";
  const data = match ? match[2] : body.imageBase64;

  if (body.mode === "register") {
    const namesHint = Array.isArray(body.workerNames) && body.workerNames.length > 0 ? body.workerNames.join(", ") : "none";
    const regPrompt = [
      "You are reading a factory monthly attendance register photo (handwritten or printed).",
      `Known workers: ${namesHint}`,
      "For each worker row, count total present days (P / ✓ / 1 = 1 day, H / ½ = 0.5 day, A / × / 0 = 0, or read the Total column if present).",
      'Reply strictly in JSON: {"entries": [{"name": "Vikash", "days": 26}]}',
    ].join("\n");
    for (const modelName of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent([regPrompt, { inlineData: { mimeType, data } }]);
        const jsonMatch = result.response.text().trim().match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as { entries?: { name?: string; days?: number }[] };
          const entries = Array.isArray(parsed.entries)
            ? parsed.entries.filter((e) => typeof e.name === "string" && typeof e.days === "number" && Number.isFinite(e.days))
            : [];
          return NextResponse.json({ entries });
        }
      } catch {
        // Try next fallback model
      }
    }
    return NextResponse.json({ entries: [], error: "Could not read register" });
  }

  const prompt = [
    "You are reading a factory injection molding machine display (such as a Porcheson PLC 'Product' screen or a single digital shot counter).",
    "- If it is a Porcheson/PLC 'Product' table screen showing 'Total' and hourly rows like '14-15 23', '15-16 75', '16-17 113', extract:",
    '  1. "counter": the integer value next to "Total" (e.g. 211)',
    '  2. "latestSlot": the last non-zero hour range (e.g. "16-17") or null',
    '  3. "latestSlotQty": the integer count in that last non-zero hour slot (e.g. 113) or null',
    '  4. "screenDate": the YYYY-MM-DD date shown next to "Inquiry da" or top-right clock (e.g. "2026-12-29") or null',
    "- If it is a single digital counter, set \"counter\" to that integer and other fields to null.",
    'Reply strictly in JSON: {"counter": 211, "latestSlot": "16-17", "latestSlotQty": 113, "screenDate": "2026-12-29", "confidence": "high"}',
  ].join("\n");

  for (const modelName of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent([
        prompt,
        { inlineData: { mimeType, data } },
      ]);
      const text = result.response.text().trim();
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as {
          counter?: unknown;
          latestSlot?: unknown;
          latestSlotQty?: unknown;
          screenDate?: unknown;
          confidence?: string;
        };
        const counter =
          typeof parsed.counter === "number" && Number.isFinite(parsed.counter)
            ? Math.round(parsed.counter)
            : null;
        const latestSlot = typeof parsed.latestSlot === "string" ? parsed.latestSlot : null;
        const latestSlotQty =
          typeof parsed.latestSlotQty === "number" && Number.isFinite(parsed.latestSlotQty)
            ? Math.round(parsed.latestSlotQty)
            : null;
        const screenDate =
          typeof parsed.screenDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.screenDate)
            ? parsed.screenDate
            : null;
        return NextResponse.json({
          counter,
          latestSlot,
          latestSlotQty,
          screenDate,
          confidence: parsed.confidence || "medium",
        });
      }
    } catch {
      // Try next fallback model
    }
  }

  return NextResponse.json({ counter: null, confidence: "low", error: "Could not read display" });
}
