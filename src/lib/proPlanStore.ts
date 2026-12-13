// [TL-PRO-B-LIB: Pro Plan Settings, User Subscription & Razorpay Config Store]
import { getMongoClient } from "@/lib/mongodb";

export interface ProPlanConfig {
  planTitle: string;
  priceInr: number;
  originalPriceInr: number;
  durationDays: number; // 0 = lifetime, 30 = monthly, 365 = yearly
  razorpayActive: boolean;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  updatedAt: string;
}

export interface PublicProPlanConfig {
  planTitle: string;
  priceInr: number;
  originalPriceInr: number;
  durationDays: number;
  razorpayActive: boolean;
  razorpayConfigured: boolean;
}

export interface UserProStatus {
  isPro: boolean;
  plan: "free" | "pro";
  proExpiresAt: string | null;
}

const SETTINGS_COLLECTION = "app_settings";
const SETTINGS_DOC_ID = "cable_pro_plan";
const PAYMENTS_COLLECTION = "payments";

const ADMIN_EMAILS = new Set(["techorlifeindia@gmail.com", "demo@khatahisab.in"]);

const DEFAULT_CONFIG: ProPlanConfig = {
  planTitle: "Cable & Wire Pro Plan",
  priceInr: 49,
  originalPriceInr: 499,
  durationDays: 30,
  razorpayActive: true,
  razorpayKeyId: "",
  razorpayKeySecret: "",
  updatedAt: new Date(0).toISOString(),
};

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.has(email.toLowerCase().trim());
}

export async function getProPlanConfig(): Promise<ProPlanConfig> {
  const envKeyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const envKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";

  if (!process.env.MONGODB_URI) {
    return {
      ...DEFAULT_CONFIG,
      razorpayKeyId: envKeyId,
      razorpayKeySecret: envKeySecret,
    };
  }

  try {
    const client = await getMongoClient();
    const db = client.db();
    const doc = await db
      .collection<Partial<ProPlanConfig> & { _id: string }>(SETTINGS_COLLECTION)
      .findOne({ _id: SETTINGS_DOC_ID });

    return {
      planTitle: typeof doc?.planTitle === "string" && doc.planTitle.trim() ? doc.planTitle.trim() : DEFAULT_CONFIG.planTitle,
      priceInr: typeof doc?.priceInr === "number" && Number.isFinite(doc.priceInr) && doc.priceInr >= 1 ? Math.round(doc.priceInr) : DEFAULT_CONFIG.priceInr,
      originalPriceInr: typeof doc?.originalPriceInr === "number" && Number.isFinite(doc.originalPriceInr) && doc.originalPriceInr >= 0 ? Math.round(doc.originalPriceInr) : DEFAULT_CONFIG.originalPriceInr,
      durationDays: typeof doc?.durationDays === "number" && Number.isFinite(doc.durationDays) && doc.durationDays >= 0 ? Math.round(doc.durationDays) : DEFAULT_CONFIG.durationDays,
      razorpayActive: typeof doc?.razorpayActive === "boolean" ? doc.razorpayActive : DEFAULT_CONFIG.razorpayActive,
      razorpayKeyId: (typeof doc?.razorpayKeyId === "string" && doc.razorpayKeyId.trim()) || envKeyId,
      razorpayKeySecret: (typeof doc?.razorpayKeySecret === "string" && doc.razorpayKeySecret.trim()) || envKeySecret,
      updatedAt: typeof doc?.updatedAt === "string" ? doc.updatedAt : new Date().toISOString(),
    };
  } catch (err) {
    console.error("Failed to read Pro Plan config:", err);
    return {
      ...DEFAULT_CONFIG,
      razorpayKeyId: envKeyId,
      razorpayKeySecret: envKeySecret,
    };
  }
}

export function toPublicProPlanConfig(cfg: ProPlanConfig): PublicProPlanConfig {
  return {
    planTitle: cfg.planTitle,
    priceInr: cfg.priceInr,
    originalPriceInr: cfg.originalPriceInr,
    durationDays: cfg.durationDays,
    razorpayActive: cfg.razorpayActive,
    razorpayConfigured: Boolean(cfg.razorpayActive && cfg.razorpayKeyId && cfg.razorpayKeySecret),
  };
}

export async function updateProPlanConfig(input: {
  planTitle?: string;
  priceInr?: number;
  originalPriceInr?: number;
  durationDays?: number;
  razorpayActive?: boolean;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
}): Promise<ProPlanConfig> {
  const current = await getProPlanConfig();
  const next: ProPlanConfig = {
    planTitle: input.planTitle?.trim() || current.planTitle,
    priceInr:
      typeof input.priceInr === "number" && Number.isFinite(input.priceInr) && input.priceInr >= 1
        ? Math.round(input.priceInr)
        : current.priceInr,
    originalPriceInr:
      typeof input.originalPriceInr === "number" && Number.isFinite(input.originalPriceInr) && input.originalPriceInr >= 0
        ? Math.round(input.originalPriceInr)
        : current.originalPriceInr,
    durationDays:
      typeof input.durationDays === "number" && Number.isFinite(input.durationDays) && input.durationDays >= 0
        ? Math.round(input.durationDays)
        : current.durationDays,
    razorpayActive: typeof input.razorpayActive === "boolean" ? input.razorpayActive : current.razorpayActive,
    razorpayKeyId: input.razorpayKeyId !== undefined ? input.razorpayKeyId.trim() : current.razorpayKeyId,
    razorpayKeySecret:
      input.razorpayKeySecret && input.razorpayKeySecret.trim() !== ""
        ? input.razorpayKeySecret.trim()
        : current.razorpayKeySecret,
    updatedAt: new Date().toISOString(),
  };

  if (process.env.MONGODB_URI) {
    const client = await getMongoClient();
    const db = client.db();
    await db.collection<{ _id: string } & ProPlanConfig>(SETTINGS_COLLECTION).updateOne(
      { _id: SETTINGS_DOC_ID },
      { $set: next },
      { upsert: true }
    );
  }

  return next;
}

export async function getUserProStatus(email?: string | null): Promise<UserProStatus> {
  const normalized = email?.toLowerCase().trim();
  if (!normalized) {
    return { isPro: false, plan: "free", proExpiresAt: null };
  }
  if (isAdminEmail(normalized)) {
    return { isPro: true, plan: "pro", proExpiresAt: null };
  }
  if (!process.env.MONGODB_URI) {
    return { isPro: false, plan: "free", proExpiresAt: null };
  }

  try {
    const client = await getMongoClient();
    const db = client.db();
    const user = await db.collection("users").findOne(
      { email: { $regex: `^${normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
      { projection: { plan: 1, proExpiresAt: 1 } }
    );

    if (!user || user.plan !== "pro") {
      return { isPro: false, plan: "free", proExpiresAt: null };
    }

    const exp = user.proExpiresAt ? new Date(user.proExpiresAt as string | Date) : null;
    if (exp && Number.isFinite(exp.getTime()) && exp.getTime() < Date.now()) {
      return { isPro: false, plan: "free", proExpiresAt: exp.toISOString() };
    }

    return {
      isPro: true,
      plan: "pro",
      proExpiresAt: exp ? exp.toISOString() : null,
    };
  } catch (err) {
    console.error("Failed to check user Pro status:", err);
    return { isPro: false, plan: "free", proExpiresAt: null };
  }
}

export async function activateUserPro(params: {
  email: string;
  durationDays: number;
  amountInr: number;
  orderId: string;
  paymentId: string;
  source: "razorpay" | "admin";
}): Promise<UserProStatus> {
  const normalized = params.email.toLowerCase().trim();
  const proExpiresAt =
    params.durationDays > 0
      ? new Date(Date.now() + params.durationDays * 24 * 60 * 60 * 1000).toISOString()
      : null;

  if (process.env.MONGODB_URI) {
    const client = await getMongoClient();
    const db = client.db();

    await db.collection("users").updateOne(
      { email: { $regex: `^${normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
      {
        $set: {
          plan: "pro",
          proExpiresAt,
          proUpdatedAt: new Date().toISOString(),
        },
      }
    );

    await db.collection(PAYMENTS_COLLECTION).insertOne({
      userEmail: normalized,
      plan: "pro",
      amountInr: params.amountInr,
      durationDays: params.durationDays,
      orderId: params.orderId,
      paymentId: params.paymentId,
      source: params.source,
      status: "paid",
      createdAt: new Date().toISOString(),
    });
  }

  return {
    isPro: true,
    plan: "pro",
    proExpiresAt,
  };
}
