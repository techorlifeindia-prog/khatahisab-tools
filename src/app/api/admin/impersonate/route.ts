// [TL-ADMIN-B-API: Admin Client Impersonation Handoff API]
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import clientPromise from "@/lib/mongodb";
import { isAdminEmail } from "@/lib/proPlanStore";
import { signImpersonateToken } from "@/lib/impersonateToken";

interface SessionUserImpersonate {
  email?: string | null;
  impersonatedBy?: string;
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as SessionUserImpersonate | undefined;
  const currentEmail = user?.email?.toLowerCase().trim() || "";
  const body = (await request.json()) as {
    targetEmail?: string;
    exitToAdmin?: boolean;
  };

  if (body.exitToAdmin) {
    const adminEmail = user?.impersonatedBy?.toLowerCase().trim() || "";
    if (!isAdminEmail(adminEmail)) {
      return NextResponse.json({ error: "Not in impersonation session" }, { status: 403 });
    }
    return NextResponse.json({
      token: signImpersonateToken(adminEmail, adminEmail),
      email: adminEmail,
    });
  }

  if (!isAdminEmail(currentEmail)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const targetEmail = (body.targetEmail || "").toLowerCase().trim();
  if (!targetEmail) {
    return NextResponse.json({ error: "targetEmail required" }, { status: 400 });
  }

  if (process.env.MONGODB_URI) {
    const client = await clientPromise;
    const targetUser = await client.db().collection("users").findOne({ email: targetEmail });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
  }

  return NextResponse.json({
    token: signImpersonateToken(currentEmail, targetEmail),
    email: targetEmail,
  });
}
