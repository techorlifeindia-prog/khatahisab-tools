// [TL-ERP-B-API: KhataHisab ERP Live Inventory & Stock Adjustment Proxy]
import { NextResponse } from "next/server";
import { getMongoClient } from "@/lib/mongodb";
import { resolveSupervisorContext } from "@/lib/supervisorContext";

interface ErpSettingsDoc {
  userEmail: string;
  erpUrl?: string;
  erpApiKey?: string;
  updatedAt?: Date;
}

async function resolveErpConfig(ownerEmail: string) {
  let erpUrl = process.env.KHATAHISAB_ERP_URL || "";
  let erpApiKey = process.env.KHATAHISAB_API_KEY || "";
  if (process.env.MONGODB_URI) {
    const client = await getMongoClient();
    const doc = await client
      .db()
      .collection<ErpSettingsDoc>("cable_user_settings")
      .findOne({ userEmail: ownerEmail });
    if (doc?.erpUrl) erpUrl = doc.erpUrl;
    if (doc?.erpApiKey) erpApiKey = doc.erpApiKey;
  }
  return { erpUrl: erpUrl.replace(/\/+$/, ""), erpApiKey };
}

export async function GET(request: Request) {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { erpUrl, erpApiKey } = await resolveErpConfig(auth.ctx.ownerEmail);
  if (!erpUrl || !erpApiKey) {
    return NextResponse.json({ configured: false, items: [] });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || "";
  try {
    const res = await fetch(`${erpUrl}/api/external/inventory?search=${encodeURIComponent(search)}`, {
      headers: { "x-api-key": erpApiKey },
      cache: "no-store",
    });
    if (!res.ok) {
      const err = await res.text();
      return NextResponse.json({ configured: true, error: `ERP error (${res.status}): ${err}`, items: [] }, { status: 502 });
    }
    const data = (await res.json()) as { items?: unknown[] };
    return NextResponse.json({ configured: true, erpUrl, items: data.items || [] });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ configured: true, erpUrl, error: `Could not reach ERP (${erpUrl}): ${msg}`, items: [] }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { erpUrl, erpApiKey } = await resolveErpConfig(auth.ctx.ownerEmail);
  if (!erpUrl || !erpApiKey) {
    return NextResponse.json({ error: "ERP URL & API Key not configured" }, { status: 400 });
  }

  const body = (await request.json()) as {
    productId?: number;
    adjustmentType?: "add" | "subtract";
    qty?: number;
    reason?: string;
  };
  if (!body.productId || !(Number(body.qty) > 0)) {
    return NextResponse.json({ error: "productId and positive qty required" }, { status: 400 });
  }

  try {
    const res = await fetch(`${erpUrl}/api/external/stock-adjustment`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": erpApiKey },
      body: JSON.stringify({
        productId: body.productId,
        adjustmentType: body.adjustmentType === "add" ? "add" : "subtract",
        qty: Number(body.qty),
        reason: body.reason || "KhataHisab Factory Suite",
      }),
    });
    const data = (await res.json()) as { currentStock?: number; error?: string };
    if (!res.ok) return NextResponse.json({ error: data.error || "ERP adjustment failed" }, { status: res.status });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Could not reach KhataHisab ERP server" }, { status: 502 });
  }
}

export async function PATCH(request: Request) {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!process.env.MONGODB_URI) return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });

  const body = (await request.json()) as { erpUrl?: string; erpApiKey?: string };
  const erpUrl = (body.erpUrl || "").trim().replace(/\/+$/, "");
  const erpApiKey = (body.erpApiKey || "").trim();
  if (!erpUrl || !erpApiKey) {
    return NextResponse.json({ error: "ERP URL and API Key required" }, { status: 400 });
  }

  const client = await getMongoClient();
  await client
    .db()
    .collection<ErpSettingsDoc>("cable_user_settings")
    .updateOne(
      { userEmail: auth.ctx.ownerEmail },
      { $set: { erpUrl, erpApiKey, updatedAt: new Date() } },
      { upsert: true }
    );

  return NextResponse.json({ ok: true, erpUrl });
}
