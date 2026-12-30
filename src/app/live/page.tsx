// [TL-LIVE-F-PG: Factory Live Machines Hourly Production Page]
"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ClipboardList, Clock, Users } from "lucide-react";
import HourlyProductionTab from "@/app/supervisor/HourlyProductionTab";
import { useCableCalculator } from "@/app/cable-calculator/useCableCalculator";

function LiveMachinesInner() {
  const searchParams = useSearchParams();
  const initialWorkerId = searchParams.get("workerId") || undefined;
  const { productionOrders, saveProductionOrder } = useCableCalculator();

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 py-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-black text-slate-900 leading-tight">Live Machines</h1>
              <p className="text-[11px] font-semibold text-slate-500">Hourly Production, WIP &amp; Rework</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            href="/attendance"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Attendance</span>
          </Link>
          <Link
            href="/orders"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Orders</span>
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs">
        <HourlyProductionTab
          orders={productionOrders}
          initialWorkerId={initialWorkerId}
          onOrdersSynced={(nextOrders) => {
            nextOrders.forEach((next) => {
              const prev = productionOrders.find((o) => o.id === next.id);
              if (
                prev &&
                (prev.readyPcs !== next.readyPcs ||
                  prev.status !== next.status ||
                  JSON.stringify(prev.stageProgress) !== JSON.stringify(next.stageProgress) ||
                  JSON.stringify(prev.stageRejects) !== JSON.stringify(next.stageRejects))
              ) {
                saveProductionOrder(next);
              }
            });
          }}
        />
      </div>
    </div>
  );
}

export default function LiveMachinesPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm font-semibold text-slate-400">Loading Live Machines...</div>}>
      <LiveMachinesInner />
    </Suspense>
  );
}
