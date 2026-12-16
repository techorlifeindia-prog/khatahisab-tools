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
    <div className="sticky top-0 z-[70] w-full bg-amber-500 text-slate-950 px-3 py-1.5 shadow-sm flex items-center justify-between gap-2 text-xs font-extrabold">
      <div className="flex items-center gap-1.5 min-w-0">
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">
          Client View Active: <span className="underline">{user.email}</span>
        </span>
      </div>
      <button
        type="button"
        disabled={exiting}
        onClick={handleExit}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black shrink-0 disabled:opacity-60"
      >
        {exiting ? <Loader2 className="w-3 h-3 animate-spin" /> : <ArrowLeft className="w-3 h-3" />}
        <span>{exiting ? "Returning..." : "Back to Admin"}</span>
      </button>
    </div>
  );
}
