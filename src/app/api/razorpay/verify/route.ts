// [TL-RAZORPAY-B-VERIFY: Verify Razorpay Payment & Activate Pro API]
import crypto from "crypto";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { activateUserPro, getProPlanConfig } from "@/lib/proPlanStore";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase().trim();
  if (!email) {
    return NextResponse.json({ error: "Please login first" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      razorpay_order_id?: unknown;
      razorpay_payment_id?: unknown;
      razorpay_signature?: unknown;
    };

    const orderId = typeof body.razorpay_order_id === "string" ? body.razorpay_order_id.trim() : "";
    const paymentId = typeof body.razorpay_payment_id === "string" ? body.razorpay_payment_id.trim() : "";
    const signature = typeof body.razorpay_signature === "string" ? body.razorpay_signature.trim() : "";

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json({ error: "Invalid payment verification payload" }, { status: 400 });
    }

    const config = await getProPlanConfig();
    if (!config.razorpayKeySecret) {
      return NextResponse.json({ error: "Razorpay secret not configured" }, { status: 503 });
    }

    const expected = crypto
      .createHmac("sha256", config.razorpayKeySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    const isValid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    if (!isValid) {
      return NextResponse.json({ error: "Payment signature verification failed" }, { status: 400 });
    }

    const status = await activateUserPro({
      email,
      durationDays: config.durationDays,
      amountInr: config.priceInr,
      orderId,
      paymentId,
      source: "razorpay",
    });

    return NextResponse.json({ ok: true, user: status });
  } catch (err) {
    console.error("Razorpay verify error:", err);
    return NextResponse.json({ error: "Payment verification failed" }, { status: 500 });
  }
}
