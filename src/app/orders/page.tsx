// [TL-ORDERS-F-PG: Factory Production Orders Dedicated Page]
"use client";

import { ClipboardList } from "lucide-react";
import { PageBackButton } from "@/components/PageBackButton";
import { MobileMenu } from "@/components/MobileMenu";
import ProductionOrdersView from "@/app/cable-calculator/ProductionOrdersView";
import { useCableCalculator } from "@/app/cable-calculator/useCableCalculator";

export default function OrdersPage() {
  const { productionOrders, saveProductionOrder, deleteProductionOrder, isPro } = useCableCalculator();

  return (
    <div className="max-w-4xl mx-auto px-0 sm:px-4 pt-0 pb-24 space-y-3">
      <div className="sticky top-0 z-30 -mx-[2px] sm:mx-0 px-2 sm:px-0 py-2.5 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/70 md:static md:mx-0 md:px-0 md:pt-4 md:pb-0 md:bg-transparent md:border-0 md:backdrop-blur-none flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <PageBackButton href="/" ariaLabel="Back to Home" />
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-xs">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-black text-slate-900 leading-tight">Production Orders</h1>
              <p className="text-[11px] font-semibold text-slate-500">Order Progress &amp; Stage Pipeline</p>
            </div>
          </div>
        </div>
        <MobileMenu />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 shadow-xs">
        <ProductionOrdersView
          orders={productionOrders}
          onSaveOrder={saveProductionOrder}
          onDeleteOrder={deleteProductionOrder}
          isPro={isPro}
        />
      </div>
    </div>
  );
}
