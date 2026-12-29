// [TL-SUP-B-LIB: Shared Supervisor Auth & Pro Context Helper]
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getUserProStatus } from "@/lib/proPlanStore";

export interface SupervisorContext {
  ownerEmail: string;
  staffName: string;
  role: "admin" | "owner" | "supervisor";
}

interface SessionUserExtra {
  email?: string | null;
  name?: string | null;
  role?: "admin" | "owner" | "supervisor";
  ownerEmail?: string;
}

export async function resolveSupervisorContext(): Promise<
  { ok: true; ctx: SupervisorContext } | { ok: false; status: number; error: string }
> {
  const session = await getServerSession(authOptions);
  const user = session?.user as SessionUserExtra | undefined;
  if (!user?.email) {
    return { ok: false, status: 401, error: "Login required" };
  }
  const ownerEmail =
    user.role === "supervisor"
      ? user.ownerEmail?.toLowerCase().trim()
      : user.email.toLowerCase().trim();
  if (!ownerEmail) {
    return { ok: false, status: 401, error: "Owner email missing" };
  }
  const role = user.role || "owner";
  if (role === "supervisor") {
    const pro = await getUserProStatus(ownerEmail);
    if (!pro.isPro) {
      return { ok: false, status: 403, error: "Owner Pro plan required" };
    }
  }
  return {
    ok: true,
    ctx: { ownerEmail, staffName: user.name || user.email, role },
  };
}
