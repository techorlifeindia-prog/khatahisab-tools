// [TL-SUP-B-API: Supervisor Production Orders Fetch & Status Update API]
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getMongoClient } from "@/lib/mongodb";
import { getUserProStatus } from "@/lib/proPlanStore";
import type { ProductionOrder, ProductionOrderStatus } from "@/app/cable-calculator/dataCableMath";

interface SessionUserExtra {
  email?: string | null;
  name?: string | null;
  role?: "admin" | "owner" | "supervisor";
  ownerEmail?: string;
}

interface CableSettingsOrdersDoc {
  userEmail: string;
  productionOrders?: ProductionOrder[];
  updatedAt?: Date;
}

async function resolveSupervisorContext() {
  const session = await getServerSession(authOptions);
  const user = session?.user as SessionUserExtra | undefined;
  if (!user?.email) return null;
  const ownerEmail =
    user.role === "supervisor"
      ? user.ownerEmail?.toLowerCase().trim()
      : user.email.toLowerCase().trim();
  if (!ownerEmail) return null;
  return {
    ownerEmail,
    staffName: user.name || user.email,
    role: user.role || "owner",
  };
}

export async function GET() {
  const ctx = await resolveSupervisorContext();
  if (!ctx) {
    return NextResponse.json({ error: "Login required" }, { status: 401 });
  }
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  if (ctx.role === "supervisor") {
    const pro = await getUserProStatus(ctx.ownerEmail);
    if (!pro.isPro) {
      return NextResponse.json({ error: "Owner Pro plan required" }, { status: 403 });
    }
  }

  const client = await getMongoClient();
  const doc = await client
    .db()
    .collection<CableSettingsOrdersDoc>("cable_user_settings")
    .findOne({ userEmail: ctx.ownerEmail });

  return NextResponse.json({
    orders: Array.isArray(doc?.productionOrders) ? doc.productionOrders : [],
    ownerEmail: ctx.ownerEmail,
    staffName: ctx.staffName,
  });
}

export async function PATCH(request: Request) {
  const ctx = await resolveSupervisorContext();
  if (!ctx) {
    return NextResponse.json({ error: "Login required" }, { status: 401 });
  }
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  if (ctx.role === "supervisor") {
    const pro = await getUserProStatus(ctx.ownerEmail);
    if (!pro.isPro) {
      return NextResponse.json({ error: "Owner Pro plan required" }, { status: 403 });
    }
  }

  const body = (await request.json()) as {
    orderId?: string;
    readyPcs?: number;
    status?: ProductionOrderStatus;
  };
  if (!body.orderId) {
    return NextResponse.json({ error: "orderId required" }, { status: 400 });
  }

  const client = await getMongoClient();
  const col = client.db().collection<CableSettingsOrdersDoc>("cable_user_settings");
  const doc = await col.findOne({ userEmail: ctx.ownerEmail });
  const existing = Array.isArray(doc?.productionOrders) ? doc.productionOrders : [];

  const nextOrders = existing.map((o) => {
    if (o.id !== body.orderId) return o;
    const readyPcs =
      typeof body.readyPcs === "number" && Number.isFinite(body.readyPcs)
        ? Math.max(0, Math.min(o.qtyPcs, body.readyPcs))
        : o.readyPcs;
    const status: ProductionOrderStatus =
      body.status === "pending" || body.status === "in_progress" || body.status === "completed"
        ? body.status
        : o.status;
    return {
      ...o,
      readyPcs: status === "completed" ? o.qtyPcs : readyPcs,
      status,
      updatedAt: new Date().toISOString(),
    };
  });

  await col.updateOne(
    { userEmail: ctx.ownerEmail },
    { $set: { productionOrders: nextOrders, updatedAt: new Date() } }
  );

  return NextResponse.json({ ok: true, orders: nextOrders });
}
