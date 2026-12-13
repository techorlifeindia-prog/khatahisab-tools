// [TL-RAZORPAY-B-ORDER: Create Razorpay Order API]
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getProPlanConfig } from "@/lib/proPlanStore";

interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  error?: { description?: string };
}

export async function POST() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase().trim();
  if (!email) {
    return NextResponse.json({ error: "Please login first" }, { status: 401 });
  }

  const config = await getProPlanConfig();
  if (!config.razorpayActive || !config.razorpayKeyId || !config.razorpayKeySecret) {
    return NextResponse.json(
      { error: "Razorpay payment is not configured yet. Please contact admin." },
      { status: 503 }
    );
  }

  try {
    const amountPaise = Math.max(100, Math.round(config.priceInr * 100));
    const authToken = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString("base64");

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: `kh_pro_${Date.now()}`,
        notes: {
          userEmail: email,
          planTitle: config.planTitle,
          durationDays: String(config.durationDays),
        },
      }),
    });

    const data = (await rzpRes.json()) as RazorpayOrderResponse;
    if (!rzpRes.ok || !data.id) {
      console.error("Razorpay order creation failed:", data);
      return NextResponse.json(
        { error: data.error?.description || "Unable to create payment order" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      orderId: data.id,
      amountPaise: data.amount,
      amountInr: config.priceInr,
      currency: data.currency || "INR",
      keyId: config.razorpayKeyId,
      planTitle: config.planTitle,
      durationDays: config.durationDays,
    });
  } catch (err) {
    console.error("Razorpay create-order error:", err);
    return NextResponse.json({ error: "Payment server error" }, { status: 500 });
  }
}
