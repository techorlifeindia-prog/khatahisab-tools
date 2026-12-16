// [TL-ADMIN-B-API: Admin Read-Only User Inspector API]
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import clientPromise from "@/lib/mongodb";
import { isAdminEmail } from "@/lib/proPlanStore";
import { STAFF_COLLECTION, SupervisorAccountDoc } from "@/lib/supervisorAuth";
import type { ProductionOrder, SavedReadyCablePreset } from "@/app/cable-calculator/dataCableMath";

interface SettingsDoc {
  customPresets?: { code?: string }[];
  readyCablePresets?: SavedReadyCablePreset[];
  productionOrders?: ProductionOrder[];
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!isAdminEmail(session?.user?.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const email = (searchParams.get("email") || "").toLowerCase().trim();
  if (!email) {
    return NextResponse.json({ error: "email required" }, { status: 400 });
  }

  const client = await clientPromise;
  const db = client.db();

  const [userDoc, settingsDoc, staffDocs] = await Promise.all([
    db.collection("users").findOne({ email }),
    db.collection<SettingsDoc>("cable_user_settings").findOne({ userEmail: email }),
    db.collection<SupervisorAccountDoc>(STAFF_COLLECTION).find({ ownerEmail: email }).toArray(),
  ]);

  const readyItems = Array.isArray(settingsDoc?.readyCablePresets)
    ? settingsDoc.readyCablePresets
    : [];
  const orders = Array.isArray(settingsDoc?.productionOrders)
    ? settingsDoc.productionOrders
    : [];
  const rawPresets = Array.isArray(settingsDoc?.customPresets)
    ? settingsDoc.customPresets
    : [];

  return NextResponse.json({
    user: userDoc
      ? {
          name: userDoc.name || "",
          email: userDoc.email || email,
          mobile: userDoc.mobile || "",
          plan: userDoc.plan || "free",
          proExpiresAt: userDoc.proExpiresAt || null,
          status: userDoc.status || "active",
        }
      : null,
    rawPresetsCount: rawPresets.length,
    readyItems: readyItems.map((it) => ({
      id: it.id,
      customerName: it.customerName,
      cableTitle: it.cableTitle,
      quotedPrice: it.quotedPrice,
      costPrice: it.costPrice,
    })),
    orders: orders.map((o) => ({
      id: o.id,
      customerName: o.customerName,
      cableTitle: o.cableTitle,
      qtyPcs: o.qtyPcs,
      readyPcs: o.readyPcs,
      status: o.status,
      dueDate: o.dueDate,
    })),
    staff: staffDocs.map((s) => ({
      id: s._id.toString(),
      name: s.name,
      username: s.username,
      active: s.active,
    })),
  });
}
