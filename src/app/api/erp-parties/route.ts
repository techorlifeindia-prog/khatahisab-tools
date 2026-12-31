// [TL-ERP-P-B-API: KhataHisab ERP Parties & Item Master Sync Proxy]
import { NextResponse } from "next/server";
import { getMongoClient } from "@/lib/mongodb";
import { resolveSupervisorContext } from "@/lib/supervisorContext";

interface ErpSettingsDoc {
  userEmail: string;
  erpUrl?: string;
  erpApiKey?: string;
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

export async function GET() {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { erpUrl, erpApiKey } = await resolveErpConfig(auth.ctx.ownerEmail);
  if (!erpUrl || !erpApiKey) return NextResponse.json({ configured: false, parties: [] });

  try {
    const res = await fetch(`${erpUrl}/api/external/parties`, {
      headers: { "x-api-key": erpApiKey },
      cache: "no-store",
    });
    if (!res.ok) return NextResponse.json({ configured: true, parties: [] });
    const data = (await res.json()) as { parties?: { id: number; name: string; mobile?: string }[] };
    return NextResponse.json({ configured: true, parties: Array.isArray(data.parties) ? data.parties : [] });
  } catch {
    return NextResponse.json({ configured: true, parties: [] });
  }
}

export async function POST(request: Request) {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { erpUrl, erpApiKey } = await resolveErpConfig(auth.ctx.ownerEmail);
  if (!erpUrl || !erpApiKey) return NextResponse.json({ synced: false, reason: "ERP not configured" });

  const body = (await request.json()) as {
    name?: string;
    sku?: string;
    salePrice?: number;
    gstRate?: number;
    unit?: string;
  };
  if (!body.name?.trim()) return NextResponse.json({ error: "Item name required" }, { status: 400 });

  try {
    const res = await fetch(`${erpUrl}/api/external/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": erpApiKey },
      body: JSON.stringify({
        name: body.name.trim(),
        sku: body.sku?.trim() || "",
        salePrice: Number(body.salePrice) || 0,
        gstRate: Number(body.gstRate) || 18,
        unit: body.unit || "Pcs",
      }),
    });
    if (!res.ok) return NextResponse.json({ synced: false });
    const data = (await res.json()) as { item?: unknown };
    return NextResponse.json({ synced: true, item: data.item });
  } catch {
    return NextResponse.json({ synced: false });
  }
}
