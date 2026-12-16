// [TL-ADMIN-F-CM: Toggle User Pro Plan Button with Duration Picker]
"use client";

import { useState, useTransition } from "react";
import { Calendar, Crown, X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import { toggleUserProAction } from "./actions";

const DURATION_PRESETS = [
  { label: "1M (30d)", days: 30 },
  { label: "3M (90d)", days: 90 },
  { label: "6M (180d)", days: 180 },
  { label: "1Y (365d)", days: 365 },
];

export default function ToggleProButton({
  userId,
  isPro,
  userEmail,
  proExpiresAt,
}: {
  userId: string;
  isPro: boolean;
  userEmail?: string;
  proExpiresAt?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(30);
  const [isPending, startTransition] = useTransition();

  const expiryLabel = proExpiresAt
    ? new Date(proExpiresAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : null;

  const handleGrant = () => {
    const safeDays = Math.max(1, Math.round(days) || 30);
    startTransition(async () => {
      await toggleUserProAction(userId, true, safeDays);
      setOpen(false);
    });
  };

  const handleRevoke = () => {
    startTransition(async () => {
      await toggleUserProAction(userId, false);
      setOpen(false);
    });
  };

  return (
    <>
      <button
        type="button"
        disabled={isPending}
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border transition-colors ${
          isPro
            ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200"
        } disabled:opacity-50`}
        title={isPro && expiryLabel ? `PRO till ${expiryLabel}` : "Click to set PRO duration"}
      >
        <Crown className="w-3 h-3" />
        <span>{isPending ? "..." : isPro ? "PRO" : "FREE"}</span>
        {isPro && expiryLabel && (
          <span className="text-[10px] font-semibold text-amber-600 hidden sm:inline">
            • {expiryLabel}
          </span>
        )}
      </button>

      {open && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100 bg-amber-50/70 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    {isPro ? "Manage PRO Plan" : "Activate PRO Plan"}
                  </div>
                  {userEmail && (
                    <div className="text-[11px] font-semibold text-slate-500 truncate">
                      {userEmail}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                {isPro && expiryLabel && (
                  <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>Active till {expiryLabel}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  {DURATION_PRESETS.map((p) => (
                    <button
                      key={p.days}
                      type="button"
                      onClick={() => setDays(p.days)}
                      className={`py-1.5 px-2.5 rounded-xl text-xs font-extrabold border transition-colors ${
                        days === p.days
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    Custom Days
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={days}
                    onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/25"
                  />
                </div>

                <div className="flex flex-col gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleGrant}
                    className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold disabled:opacity-50"
                  >
                    {isPending ? "Saving..." : `${isPro ? "Update" : "Activate"} PRO (${days}d)`}
                  </button>
                  {isPro && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleRevoke}
                      className="w-full py-1.5 rounded-xl bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-600 text-xs font-bold disabled:opacity-50"
                    >
                      Switch Back to Free
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
