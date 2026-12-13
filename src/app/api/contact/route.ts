// [TL-FEEDBACK-B-API: Contact, Complaint & Suggestion API]
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { createFeedbackMessage, FeedbackType } from "@/lib/feedbackStore";

interface CallMeBotAlertPayload {
  type: FeedbackType;
  toolName: string;
  name: string;
  mobile: string;
  message: string;
}

async function sendCallMeBotAlert(payload: CallMeBotAlertPayload): Promise<void> {
  const rawPhone = process.env.CALLMEBOT_PHONE?.trim();
  const apiKey = process.env.CALLMEBOT_APIKEY?.trim();
  if (!rawPhone || !apiKey) return;

  const phone = rawPhone.replace(/\D/g, "");
  if (!phone) return;

  const label =
    payload.type === "complaint"
      ? "New Complaint"
      : payload.type === "suggestion"
        ? "New Suggestion"
        : "New Contact";

  const text = [
    `[KhataHisab] ${label}`,
    `Tool: ${payload.toolName}`,
    `Name: ${payload.name}`,
    `Mobile: ${payload.mobile}`,
    `Msg: ${payload.message.slice(0, 400)}`,
  ].join("\n");

  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) {
      console.warn("CallMeBot alert returned non-OK status:", res.status);
    }
  } catch (err) {
    console.warn("CallMeBot alert failed:", err);
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      type?: unknown;
      toolName?: unknown;
      name?: unknown;
      mobile?: unknown;
      subject?: unknown;
      message?: unknown;
    };

    const type: FeedbackType =
      body.type === "complaint" || body.type === "suggestion" ? body.type : "contact";
    const toolName = typeof body.toolName === "string" ? body.toolName.trim().slice(0, 80) : "General";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const mobile = typeof body.mobile === "string" ? body.mobile.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const rawSubject = typeof body.subject === "string" ? body.subject.trim() : "";
    const subject =
      rawSubject ||
      `${type === "complaint" ? "Complaint" : type === "suggestion" ? "Suggestion" : "Contact"} — ${toolName}`;

    if (!message || (type === "contact" && (!name || !mobile || !rawSubject))) {
      return NextResponse.json(
        { error: "Please enter your message" },
        { status: 400 }
      );
    }

    const session = await getServerSession(authOptions);
    const resolvedName = name || session?.user?.name || "Anonymous User";
    const resolvedMobile = mobile || "-";

    await createFeedbackMessage({
      type,
      toolName,
      name: resolvedName,
      mobile: resolvedMobile,
      userEmail: session?.user?.email || null,
      subject,
      message,
    });

    await sendCallMeBotAlert({
      type,
      toolName,
      name: resolvedName,
      mobile: resolvedMobile,
      message,
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("Error saving contact message:", error);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 }
    );
  }
}
