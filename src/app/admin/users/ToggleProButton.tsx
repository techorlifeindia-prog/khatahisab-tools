// [TL-ADMIN-F-CM: Toggle User Pro Plan Button]
"use client";

import { useTransition } from "react";
import { Crown } from "lucide-react";
import { toggleUserProAction } from "./actions";

export default function ToggleProButton({
  userId,
  isPro,
}: {
  userId: string;
  isPro: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => startTransition(() => toggleUserProAction(userId, !isPro))}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border transition-colors ${
        isPro
          ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200"
      } disabled:opacity-50`}
      title={isPro ? "Click to switch back to Free" : "Click to grant Pro Plan"}
    >
      <Crown className="w-3 h-3" />
      {isPending ? "..." : isPro ? "PRO" : "FREE"}
    </button>
  );
}
