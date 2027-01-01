// [TL-ADMIN-F-CM: Active Client Impersonation Banner]
"use client";

import { useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { ArrowLeft, Eye, Loader2, X } from "lucide-react";

interface ImpersonationUser {
  email?: string | null;
  impersonatedBy?: string;
}

export function ImpersonationBanner() {
  const { data: session } = useSession();
  const [exiting, setExiting] = useState(false);
  const [open, setOpen] = useState(false);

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
    <div className={`fixed top-1/2 -translate-y-1/2 z-[70] flex items-center gap-1.5 text-white text-[11px] font-bold transition-all ${open ? "left-2 max-w-[calc(100vw-24px)] bg-slate-900/95 backdrop-blur-md pl-2.5 pr-1.5 py-1.5 rounded-2xl border border-white/15 shadow-2xl" : "left-0 bg-slate-900/35 hover:bg-slate-900/80 pl-1 pr-1.5 py-2 rounded-r-xl border border-l-0 border-white/20 shadow-sm"}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-label={open ? "Collapse" : "Show Impersonation Controls"} className="text-amber-400 shrink-0">
        <Eye className="w-3.5 h-3.5" />
      </button>
      {open && (
        <>
          <span className="truncate max-w-[160px] text-slate-100">{user.email}</span>
          <button type="button" disabled={exiting} onClick={handleExit} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black shrink-0 disabled:opacity-60">
            {exiting ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <ArrowLeft className="w-2.5 h-2.5" />}
            <span>{exiting ? "..." : "Admin"}</span>
          </button>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="p-0.5 text-slate-400 hover:text-white">
            <X className="w-3 h-3" />
          </button>
        </>
      )}
    </div>
  );
}
