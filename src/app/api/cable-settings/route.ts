// [TL-CABLE-B-API: Cable User Settings MongoDB Sync API]
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getMongoClient } from "@/lib/mongodb";
import { getUserProStatus } from "@/lib/proPlanStore";
import type { SavedCablePreset } from "@/app/cable-calculator/useCableCalculator";
import type { ProductionOrder, SavedReadyCablePreset } from "@/app/cable-calculator/dataCableMath";

interface FactoryPrefsPayload {
  conductorDensity: number;
  conductorRatePerKg: number;
  ccaDensity: number;
  ccaRatePerKg: number;
  innerDensity: number;
  innerRatePerKg: number;
  outerDensity: number;
  outerRatePerKg: number;
  copperLayPercent: number;
  copperWastagePercent: number;
  danaWastagePercent: number;
  labourMode: "percent" | "per_meter";
  labourValue: number;
}

interface CableUserSettingsDoc {
  userEmail: string;
  factoryPrefs: FactoryPrefsPayload | null;
  customPresets: SavedCablePreset[];
  readyCablePresets?: SavedReadyCablePreset[];
  productionOrders?: ProductionOrder[];
  updatedAt: Date;
}

const COLLECTION_NAME = "cable_user_settings";

function sanitizeNumber(val: unknown, fallback: number): number {
  return typeof val === "number" && Number.isFinite(val) && val >= 0 ? val : fallback;
}

function sanitizeFactoryPrefs(raw: unknown): FactoryPrefsPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  return {
    conductorDensity: sanitizeNumber(r.conductorDensity, 8.89),
    conductorRatePerKg: sanitizeNumber(r.conductorRatePerKg, 920),
    ccaDensity: sanitizeNumber(r.ccaDensity, 3.63),
    ccaRatePerKg: sanitizeNumber(r.ccaRatePerKg, 420),
    innerDensity: sanitizeNumber(r.innerDensity, 0.93),
    innerRatePerKg: sanitizeNumber(r.innerRatePerKg, 125),
    outerDensity: sanitizeNumber(r.outerDensity, 1.34),
    outerRatePerKg: sanitizeNumber(r.outerRatePerKg, 105),
    copperLayPercent: sanitizeNumber(r.copperLayPercent, 2),
    copperWastagePercent: sanitizeNumber(r.copperWastagePercent, 1),
    danaWastagePercent: sanitizeNumber(r.danaWastagePercent, 2),
    labourMode: r.labourMode === "per_meter" ? "per_meter" : "percent",
    labourValue: sanitizeNumber(r.labourValue, 0),
  };
}

function sanitizeCustomPresets(raw: unknown): SavedCablePreset[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is SavedCablePreset => {
      if (!item || typeof item !== "object") return false;
      const obj = item as Record<string, unknown>;
      return typeof obj.id === "string" && typeof obj.code === "string" && typeof obj.spec === "object";
    })
    .slice(0, 100)
    .map((item) => ({ ...item, isCustom: true }));
}

function sanitizeReadyPresets(raw: unknown): SavedReadyCablePreset[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is SavedReadyCablePreset => {
      if (!item || typeof item !== "object") return false;
      const obj = item as Record<string, unknown>;
      return (
        typeof obj.id === "string" &&
        typeof obj.customerName === "string" &&
        typeof obj.cableTitle === "string" &&
        typeof obj.input === "object"
      );
    })
    .slice(0, 200);
}

function sanitizeProductionOrders(raw: unknown): ProductionOrder[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is ProductionOrder => {
      if (!item || typeof item !== "object") return false;
      const obj = item as Record<string, unknown>;
      return (
        typeof obj.id === "string" &&
        typeof obj.customerName === "string" &&
        typeof obj.cableTitle === "string" &&
        typeof obj.qtyPcs === "number"
      );
    })
    .slice(0, 200);
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase().trim();
  if (!email) {
    return NextResponse.json({ error: "Login required" }, { status: 401 });
  }

  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  try {
    const client = await getMongoClient();
    const db = client.db();
    const doc = await db
      .collection<CableUserSettingsDoc>(COLLECTION_NAME)
      .findOne({ userEmail: email });
    const proStatus = await getUserProStatus(email);

    return NextResponse.json({
      factoryPrefs: doc?.factoryPrefs ?? null,
      customPresets: doc?.customPresets ?? [],
      readyCablePresets: doc?.readyCablePresets ?? [],
      productionOrders: doc?.productionOrders ?? [],
      updatedAt: doc?.updatedAt ?? null,
      isPro: proStatus.isPro,
      proExpiresAt: proStatus.proExpiresAt,
    });
  } catch (err: unknown) {
    console.error("Cable settings GET error:", err);
    return NextResponse.json({ error: "Failed to load saved settings" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase().trim();
  if (!email) {
    return NextResponse.json({ error: "Login required" }, { status: 401 });
  }

  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  try {
    const body = (await request.json()) as {
      factoryPrefs?: unknown;
      customPresets?: unknown;
      readyCablePresets?: unknown;
      productionOrders?: unknown;
    };

    const factoryPrefs = sanitizeFactoryPrefs(body.factoryPrefs);
    const customPresets = sanitizeCustomPresets(body.customPresets);
    const readyCablePresets = sanitizeReadyPresets(body.readyCablePresets);
    const productionOrders = sanitizeProductionOrders(body.productionOrders);
    const updatedAt = new Date();

    const proStatus = await getUserProStatus(email);
    if ((customPresets.length > 0 || readyCablePresets.length > 1) && !proStatus.isPro) {
      return NextResponse.json(
        { error: "Pro plan required to save more than 1 item", code: "PRO_REQUIRED" },
        { status: 403 }
      );
    }

    const client = await getMongoClient();
    const db = client.db();
    await db.collection<CableUserSettingsDoc>(COLLECTION_NAME).updateOne(
      { userEmail: email },
      {
        $set: {
          userEmail: email,
          factoryPrefs,
          customPresets,
          readyCablePresets,
          productionOrders,
          updatedAt,
        },
      },
      { upsert: true }
    );

    return NextResponse.json({ ok: true, updatedAt });
  } catch (err: unknown) {
    console.error("Cable settings POST error:", err);
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
