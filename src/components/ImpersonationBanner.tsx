// [TL-ADMIN-F-CM: Active Client Impersonation Banner]
"use client";

import { useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { ArrowLeft, Eye, Loader2 } from "lucide-react";

interface ImpersonationUser {
  email?: string | null;
  impersonatedBy?: string;
}

export function ImpersonationBanner() {
  const { data: session } = useSession();
  const [exiting, setExiting] = useState(false);

  const user = session?.user as ImpersonationUser | undefined;
  if (!user?.impersonatedBy) return null;

  const handleExit = async () => {
    setExiting(true);
    try {
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exitToAdmin: true }),
      });
      const data = (await res.json()) as { token?: string; email?: string };
      if (!res.ok || !data.token || !data.email) {
        setExiting(false);
        return;
      }
      await signIn("credentials", {
        email: data.email,
        impersonateToken: data.token,
        redirect: false,
      });
      window.location.href = "/admin/users";
    } catch {
      setExiting(false);
    }
  };

  return (
    <div className="sticky top-0 z-[70] w-full bg-slate-900/95 backdrop-blur-md text-white px-3 py-1 border-b border-white/10 flex items-center justify-between gap-2 text-[11px] font-bold">
      <div className="flex items-center gap-1.5 min-w-0">
        <Eye className="w-3 h-3 text-amber-400 shrink-0" />
        <span className="truncate text-slate-200">{user.email}</span>
      </div>
      <button
        type="button"
        disabled={exiting}
        onClick={handleExit}
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-extrabold shrink-0 disabled:opacity-60 transition"
      >
        {exiting ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <ArrowLeft className="w-2.5 h-2.5" />}
        <span>{exiting ? "..." : "Admin"}</span>
      </button>
    </div>
  );
}
