// [TL-PRO-B-API: Pro Plan Config & Status API]
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import {
  getProPlanConfig,
  getUserProStatus,
  isAdminEmail,
  toPublicProPlanConfig,
  updateProPlanConfig,
} from "@/lib/proPlanStore";

export async function GET() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  const config = await getProPlanConfig();
  const proStatus = await getUserProStatus(email);

  const response: Record<string, unknown> = {
    plan: toPublicProPlanConfig(config),
    user: proStatus,
  };

  if (isAdminEmail(email)) {
    response.admin = {
      razorpayKeyId: config.razorpayKeyId,
      hasSecret: Boolean(config.razorpayKeySecret),
      razorpayActive: config.razorpayActive,
    };
  }

  return NextResponse.json(response);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!isAdminEmail(session?.user?.email)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      planTitle?: unknown;
      priceInr?: unknown;
      originalPriceInr?: unknown;
      durationDays?: unknown;
      razorpayActive?: unknown;
      razorpayKeyId?: unknown;
      razorpayKeySecret?: unknown;
    };

    const priceInr = typeof body.priceInr === "number" ? body.priceInr : Number(body.priceInr);
    const originalPriceInr =
      body.originalPriceInr === undefined ? undefined : Number(body.originalPriceInr);
    const durationDays = typeof body.durationDays === "number" ? body.durationDays : Number(body.durationDays);

    if (!Number.isFinite(priceInr) || priceInr < 1) {
      return NextResponse.json({ error: "Valid price (>= ₹1) is required" }, { status: 400 });
    }
    if (originalPriceInr !== undefined && (!Number.isFinite(originalPriceInr) || originalPriceInr < 0)) {
      return NextResponse.json({ error: "Valid MRP (>= 0) is required" }, { status: 400 });
    }
    if (!Number.isFinite(durationDays) || durationDays < 0) {
      return NextResponse.json({ error: "Valid duration (>= 0 days) is required" }, { status: 400 });
    }

    const updated = await updateProPlanConfig({
      planTitle: typeof body.planTitle === "string" ? body.planTitle : undefined,
      priceInr,
      originalPriceInr,
      durationDays,
      razorpayActive: typeof body.razorpayActive === "boolean" ? body.razorpayActive : undefined,
      razorpayKeyId: typeof body.razorpayKeyId === "string" ? body.razorpayKeyId : undefined,
      razorpayKeySecret: typeof body.razorpayKeySecret === "string" ? body.razorpayKeySecret : undefined,
    });

    return NextResponse.json({
      ok: true,
      plan: toPublicProPlanConfig(updated),
      admin: {
        razorpayKeyId: updated.razorpayKeyId,
        hasSecret: Boolean(updated.razorpayKeySecret),
        razorpayActive: updated.razorpayActive,
      },
    });
  } catch (err) {
    console.error("Failed to update Pro Plan config:", err);
    return NextResponse.json({ error: "Failed to save Pro Plan settings" }, { status: 500 });
  }
}
