// [TL-ORDERS-F-PG: Factory Production Orders Dedicated Page]
"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardList, Clock, Package } from "lucide-react";
import ProUpgradeModal from "@/components/ProUpgradeModal";
import ErpStockModal from "@/components/ErpStockModal";
import ProductionOrdersView from "@/app/cable-calculator/ProductionOrdersView";
import SupervisorStaffModal from "@/app/cable-calculator/SupervisorStaffModal";
import { useCableCalculator } from "@/app/cable-calculator/useCableCalculator";

export default function OrdersPage() {
  const {
    productionOrders,
    saveProductionOrder,
    deleteProductionOrder,
    isPro,
    isLoggedIn,
    refreshProStatus,
  } = useCableCalculator();
  const [showProModal, setShowProModal] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [showErpStock, setShowErpStock] = useState(false);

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
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-xs">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-black text-slate-900 leading-tight">Production Orders</h1>
              <p className="text-[11px] font-semibold text-slate-500">Order Progress &amp; Stage Pipeline</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowErpStock(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-extrabold"
          >
            <Package className="w-3.5 h-3.5" />
            <span>ERP Stock</span>
          </button>
          <Link
            href="/live"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Live</span>
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs">
        <ProductionOrdersView
          orders={productionOrders}
          onSaveOrder={saveProductionOrder}
          onDeleteOrder={deleteProductionOrder}
          isPro={isPro}
          onOpenStaffModal={() => {
            if (!isLoggedIn || !isPro) {
              setShowProModal(true);
            } else {
              setShowStaffModal(true);
            }
          }}
        />
      </div>

      <ProUpgradeModal
        open={showProModal}
        onClose={() => setShowProModal(false)}
        onUpgraded={refreshProStatus}
      />
      {showStaffModal && <SupervisorStaffModal onClose={() => setShowStaffModal(false)} />}
      <ErpStockModal open={showErpStock} onClose={() => setShowErpStock(false)} />
    </div>
  );
}
