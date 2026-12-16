// [TL-SUP-B-API: Owner Supervisor Staff Account Management API]
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { ObjectId } from "mongodb";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getMongoClient } from "@/lib/mongodb";
import { getUserProStatus } from "@/lib/proPlanStore";
import {
  hashStaffPassword,
  normalizeStaffUsername,
  STAFF_COLLECTION,
  SupervisorAccountDoc,
} from "@/lib/supervisorAuth";

interface SessionUserExtra {
  email?: string | null;
  role?: "admin" | "owner" | "supervisor";
}

async function getOwnerSession() {
  const session = await getServerSession(authOptions);
  const user = session?.user as SessionUserExtra | undefined;
  const email = user?.email?.toLowerCase().trim();
  if (!email || user?.role === "supervisor") return null;
  return email;
}

export async function GET() {
  const ownerEmail = await getOwnerSession();
  if (!ownerEmail) {
    return NextResponse.json({ error: "Owner login required" }, { status: 401 });
  }
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }
  const client = await getMongoClient();
  const docs = await client
    .db()
    .collection<SupervisorAccountDoc>(STAFF_COLLECTION)
    .find({ ownerEmail })
    .sort({ createdAt: -1 })
    .toArray();

  return NextResponse.json({
    staff: docs.map((d) => ({
      id: d._id.toString(),
      username: d.username,
      name: d.name,
      active: d.active,
      createdAt: d.createdAt,
    })),
  });
}

export async function POST(request: Request) {
  const ownerEmail = await getOwnerSession();
  if (!ownerEmail) {
    return NextResponse.json({ error: "Owner login required" }, { status: 401 });
  }
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  const proStatus = await getUserProStatus(ownerEmail);
  if (!proStatus.isPro) {
    return NextResponse.json(
      { error: "Pro plan required for Supervisor accounts", code: "PRO_REQUIRED" },
      { status: 403 }
    );
  }

  const body = (await request.json()) as {
    name?: string;
    username?: string;
    password?: string;
  };
  const name = (body.name || "").trim();
  const username = normalizeStaffUsername(body.username || "");
  const password = body.password || "";

  if (name.length < 2 || username.length < 3 || password.length < 4) {
    return NextResponse.json(
      { error: "Name (2+), Staff ID (3+), and Password (4+) are required" },
      { status: 400 }
    );
  }

  const client = await getMongoClient();
  const col = client.db().collection<SupervisorAccountDoc>(STAFF_COLLECTION);
  const existing = await col.findOne({ username });
  if (existing) {
    return NextResponse.json(
      { error: "This Staff ID is already in use. Choose another." },
      { status: 409 }
    );
  }

  const now = new Date();
  const result = await col.insertOne({
    username,
    name,
    ownerEmail,
    passwordHash: hashStaffPassword(password),
    active: true,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({
    ok: true,
    staff: {
      id: result.insertedId.toString(),
      username,
      name,
      active: true,
      createdAt: now,
    },
  });
}

export async function PATCH(request: Request) {
  const ownerEmail = await getOwnerSession();
  if (!ownerEmail) {
    return NextResponse.json({ error: "Owner login required" }, { status: 401 });
  }
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  const proStatus = await getUserProStatus(ownerEmail);
  if (!proStatus.isPro) {
    return NextResponse.json({ error: "Pro plan required" }, { status: 403 });
  }

  const body = (await request.json()) as {
    id?: string;
    active?: boolean;
    password?: string;
  };
  if (!body.id || !ObjectId.isValid(body.id)) {
    return NextResponse.json({ error: "Invalid staff id" }, { status: 400 });
  }

  const updates: Partial<SupervisorAccountDoc> = { updatedAt: new Date() };
  if (typeof body.active === "boolean") updates.active = body.active;
  if (typeof body.password === "string" && body.password.length >= 4) {
    updates.passwordHash = hashStaffPassword(body.password);
  }

  const client = await getMongoClient();
  await client
    .db()
    .collection<SupervisorAccountDoc>(STAFF_COLLECTION)
    .updateOne({ _id: new ObjectId(body.id), ownerEmail }, { $set: updates });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const ownerEmail = await getOwnerSession();
  if (!ownerEmail) {
    return NextResponse.json({ error: "Owner login required" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") || "";
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid staff id" }, { status: 400 });
  }
  const client = await getMongoClient();
  await client
    .db()
    .collection<SupervisorAccountDoc>(STAFF_COLLECTION)
    .deleteOne({ _id: new ObjectId(id), ownerEmail });

  return NextResponse.json({ ok: true });
}
