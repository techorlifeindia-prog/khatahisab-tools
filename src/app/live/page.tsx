// [TL-LIVE-F-PG: Factory Live Machines Hourly Production Page]
"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Clock } from "lucide-react";
import HourlyProductionTab from "@/app/supervisor/HourlyProductionTab";
import { useCableCalculator } from "@/app/cable-calculator/useCableCalculator";
import { PageBackButton } from "@/components/PageBackButton";
import { MobileMenu } from "@/components/MobileMenu";

function LiveMachinesInner() {
  const searchParams = useSearchParams();
  const initialWorkerId = searchParams.get("workerId") || undefined;
  const { productionOrders, saveProductionOrder } = useCableCalculator();

  return (
    <div className="max-w-4xl mx-auto px-0 sm:px-4 pt-0 pb-24 space-y-3">
      <div className="sticky top-0 z-30 -mx-[2px] sm:mx-0 px-2 sm:px-0 py-2.5 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/70 md:static md:mx-0 md:px-0 md:pt-4 md:pb-0 md:bg-transparent md:border-0 md:backdrop-blur-none flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <PageBackButton href="/" ariaLabel="Back to Home" />
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-black text-slate-900 leading-tight">Live Production</h1>
              <p className="text-[11px] font-semibold text-slate-500">Hourly Output, WIP &amp; Rework</p>
            </div>
          </div>
        </div>
        <MobileMenu />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 shadow-xs">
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
    <Suspense fallback={<div className="py-12 text-center text-sm font-semibold text-slate-400">Loading Live Production...</div>}>
      <LiveMachinesInner />
    </Suspense>
  );
}
