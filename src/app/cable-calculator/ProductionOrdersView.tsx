// [TL-ORDERS-F-CM: Factory Supervisor Production Orders Board]
"use client";

import { useMemo, useState } from "react";
import { useLocalPref } from "@/lib/useLocalPref";
import {
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Crown,
  Play,
  RotateCcw,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { ProductionOrder, ProductionOrderStatus } from "./dataCableMath";
import { splitSpecAndOd, toTitleCase } from "./dataCableStores";
import ConfirmDialog from "@/components/ConfirmDialog";
import ModalPortal from "@/components/ModalPortal";

const STATUS_TABS: { key: "active" | ProductionOrderStatus | "all"; label: string }[] = [
  { key: "active", label: "Pending" },
  { key: "completed", label: "Done ✓" },
  { key: "all", label: "All" },
];

export default function ProductionOrdersView({
  orders,
  onSaveOrder,
  onDeleteOrder,
  supervisorMode = false,
  isPro = false,
  onOpenStaffModal,
}: {
  orders: ProductionOrder[];
  onSaveOrder: (order: ProductionOrder) => void;
  onDeleteOrder: (id: string) => void;
  supervisorMode?: boolean;
  isPro?: boolean;
  onOpenStaffModal?: () => void;
}) {
  const [savedSubtab, setSavedSubtab] = useLocalPref("kh_orders_subtab", "active");
  const filter: "active" | ProductionOrderStatus | "all" =
    savedSubtab === "completed" || savedSubtab === "all" ? savedSubtab : "active";
  const [zoomOrder, setZoomOrder] = useState<ProductionOrder | null>(null);
  const [confirmCompleteOrder, setConfirmCompleteOrder] = useState<ProductionOrder | null>(null);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState<ProductionOrder | null>(null);

  const pendingCount = useMemo(
    () => orders.filter((o) => o.status !== "completed").length,
    [orders]
  );
  const completedCount = useMemo(
    () => orders.filter((o) => o.status === "completed").length,
    [orders]
  );
  const pendingPcs = useMemo(
    () =>
      orders
        .filter((o) => o.status !== "completed")
        .reduce((sum, o) => sum + Math.max(0, o.qtyPcs - o.readyPcs), 0),
    [orders]
  );

  const filtered = useMemo(() => {
    const list =
      filter === "all"
        ? orders
        : filter === "active"
          ? orders.filter((o) => o.status !== "completed")
          : orders.filter((o) => o.status === filter);
    return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [orders, filter]);

  const updateOrderStatus = (order: ProductionOrder, nextStatus: ProductionOrderStatus) => {
    onSaveOrder({
      ...order,
      status: nextStatus,
      readyPcs: nextStatus === "completed" ? order.qtyPcs : order.readyPcs,
      updatedAt: new Date().toISOString(),
    });
  };

  const shareSupervisorSlip = (order: ProductionOrder) => {
    const totalMeters = ((order.qtyPcs * order.cuttingLengthMm) / 1000).toFixed(1);
    const rolls = ((order.qtyPcs * order.cuttingLengthMm) / 1000 / Math.max(1, order.rollLengthMeters)).toFixed(1);
    const lines = [
      `*PRODUCTION ORDER — ${order.customerName}*`,
      `• Item: ${order.cableTitle}`,
      `• Target Qty: *${order.qtyPcs} pcs* (Ready: ${order.readyPcs} | Pending: ${Math.max(0, order.qtyPcs - order.readyPcs)} pcs)`,
      `• Due: ${order.dueDate}`,
      `• Wire: ${order.wireSpec} (${order.color}) • Cut ${order.cuttingLengthMm}mm`,
      `• Total Wire: ${totalMeters} m (~${rolls} rolls)`,
      `• Connectors: ${order.qtyPcs}x ${order.sideALabel} + ${order.qtyPcs}x ${order.sideBLabel}`,
      ...(order.mouldNote ? [`• Mould / Die: ${order.mouldNote}`] : []),
      ...(order.note ? [`• Note: ${order.note}`] : []),
    ];
    window.open(
      `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="space-y-2.5">
      {/* Top Supervisor Summary */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 rounded-2xl border border-amber-200 bg-amber-50/60">
          <div className="text-[10px] font-extrabold text-amber-800 uppercase">Active Orders</div>
          <div className="text-lg sm:text-xl font-black text-amber-700">{pendingCount}</div>
        </div>
        <div className="p-2.5 rounded-2xl border border-blue-200 bg-blue-50/60">
          <div className="text-[10px] font-extrabold text-blue-800 uppercase">Balance Pcs</div>
          <div className="text-lg sm:text-xl font-black text-blue-700">
            {pendingPcs.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="p-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/60">
          <div className="text-[10px] font-extrabold text-emerald-800 uppercase">Completed</div>
          <div className="text-lg sm:text-xl font-black text-emerald-700">{completedCount}</div>
        </div>
      </div>

      {/* Filter Pills + Staff Button (Single Compact Row) */}
      <div className="flex items-center justify-between gap-1.5 overflow-x-auto pb-0.5">
        <div className="flex items-center gap-1 shrink-0">
          {STATUS_TABS.map((t) => {
            const active = filter === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSavedSubtab(t.key)}
                className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-extrabold border whitespace-nowrap transition-colors ${
                  active
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        {!supervisorMode && onOpenStaffModal && (
          <button
            type="button"
            onClick={onOpenStaffModal}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[11px] sm:text-xs font-extrabold text-blue-800 shrink-0"
          >
            {!isPro ? <Crown className="w-3 h-3 text-amber-500" /> : <Users className="w-3 h-3" />}
            <span>Staff</span>
            {!isPro && (
              <span className="text-[9px] font-black bg-amber-100 text-amber-800 px-1 rounded-full">
                PRO
              </span>
            )}
          </button>
        )}
      </div>

      {/* Orders List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-10 px-4 text-center space-y-1.5">
          <ClipboardList className="w-7 h-7 text-slate-400 mx-auto" />
          <div className="text-sm font-extrabold text-slate-700">
            No {filter === "completed" ? "completed" : "pending"} production orders
          </div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Tab 2 (&quot;Ready Data Cable&quot;) me kisi bhi Party item ke 3-dot (⋮) menu se{" "}
            <strong>+ Order</strong> dabakar naya order banayein.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((order) => {
            const pct = order.qtyPcs > 0 ? Math.min(100, Math.round((order.readyPcs / order.qtyPcs) * 100)) : 0;
            const totalMeters = (order.qtyPcs * order.cuttingLengthMm) / 1000;
            const totalRolls = totalMeters / Math.max(1, order.rollLengthMeters);
            const isDone = order.status === "completed";

            const { spec: wireOnly, od } = splitSpecAndOd(order.wireSpec);

            return (
              <div
                key={order.id}
                className={`p-2.5 rounded-2xl border transition-colors space-y-2 ${
                  isDone
                    ? "border-emerald-200 bg-emerald-50/30"
                    : order.status === "in_progress"
                      ? "border-blue-200 bg-blue-50/30"
                      : "border-slate-200 bg-white"
                }`}
              >
                {/* Header Row: Die Photo + Party + Die No + Qty */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => order.mouldImage && setZoomOrder(order)}
                      disabled={!order.mouldImage}
                      className={`w-11 h-11 rounded-xl shrink-0 overflow-hidden flex items-center justify-center ${
                        order.mouldImage
                          ? "border border-slate-200 bg-white cursor-pointer hover:border-blue-400"
                          : "border border-dashed border-slate-200 bg-slate-50 text-slate-300"
                      }`}
                      title={order.mouldImage ? "Tap to zoom Die / Mould Photo" : "No die photo"}
                    >
                      {order.mouldImage ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={order.mouldImage}
                            alt={order.cableTitle}
                            className="w-full h-full object-cover"
                          />
                        </>
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-black text-slate-900 truncate">
                          {toTitleCase(order.customerName)}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                          {order.dueDate}
                        </span>
                      </div>
                      {order.mouldNote ? (
                        <div className="text-[11px] font-extrabold text-amber-700 truncate">
                          Die: {order.mouldNote}
                        </div>
                      ) : (
                        <div className="text-[11px] font-semibold text-slate-400 truncate">
                          {order.cableTitle}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-black text-slate-900 leading-tight">
                      {order.qtyPcs.toLocaleString("en-IN")} pcs
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                        isDone
                          ? "bg-emerald-100 text-emerald-700"
                          : order.status === "in_progress"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-2.5 h-2.5" />
                      ) : order.status === "in_progress" ? (
                        <Play className="w-2.5 h-2.5" />
                      ) : (
                        <Clock className="w-2.5 h-2.5" />
                      )}
                      {isDone ? "Completed" : order.status === "in_progress" ? "Running" : "Pending"}
                    </span>
                  </div>
                </div>

                {/* Compact Smart Spec Strip */}
                <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                    <span className="font-extrabold text-slate-900">
                      <span className="text-slate-400 font-bold">Wire:</span> {wireOnly} • {od} • {order.color}
                    </span>
                    <span className="font-extrabold text-amber-700">
                      Cut {order.cuttingLengthMm}mm ({totalMeters.toFixed(0)}m / {totalRolls.toFixed(1)}r)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-800 font-bold">
                    <span className="truncate">
                      <span className="text-slate-400">A:</span> {order.sideALabel}
                    </span>
                    <span className="truncate">
                      <span className="text-slate-400">B:</span> {order.sideBLabel}
                    </span>
                  </div>
                </div>

                {order.note && (
                  <div className="text-[11px] font-semibold text-amber-900 px-2.5 py-1 rounded-lg bg-amber-50/70 border border-amber-200/70 truncate">
                    Note: {order.note}
                  </div>
                )}

                {((order.stageProgress && Object.keys(order.stageProgress).length > 0) ||
                  (order.stageRejects && Object.keys(order.stageRejects).length > 0)) && (() => {
                  const stageKeys = Array.from(
                    new Set([
                      ...Object.keys(order.stageProgress || {}),
                      ...Object.keys(order.stageRejects || {}),
                    ])
                  );
                  const totalRej = Object.values(order.stageRejects || {}).reduce((s, v) => s + v, 0);
                  return (
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      {stageKeys.map((stName) => {
                        const stQty = order.stageProgress?.[stName] || 0;
                        const stRej = order.stageRejects?.[stName] || 0;
                        return (
                          <span
                            key={stName}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                              stQty >= order.qtyPcs
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-blue-50 text-blue-700 border-blue-200"
                            }`}
                          >
                            {stName}: {stQty.toLocaleString("en-IN")}
                            {stRej > 0 ? ` (${stRej} Rej)` : ""}
                          </span>
                        );
                      })}
                      {totalRej > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold border bg-red-50 text-red-700 border-red-200">
                          Total Rej: {totalRej.toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>
                  );
                })()}

                {/* Compact Progress + Actions */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-500">Ready:</span>
                      <input
                        type="number"
                        min={0}
                        max={order.qtyPcs}
                        value={order.readyPcs}
                        onWheel={(e) => (e.currentTarget as HTMLInputElement).blur()}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(order.qtyPcs, Number(e.target.value) || 0));
                          onSaveOrder({
                            ...order,
                            readyPcs: val,
                            status: val >= order.qtyPcs ? "completed" : val > 0 ? "in_progress" : "pending",
                            updatedAt: new Date().toISOString(),
                          });
                        }}
                        aria-label="Ready Pieces"
                        className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-black text-slate-900 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <span className="font-bold text-slate-400">/{order.qtyPcs}</span>
                      {!isDone && (
                        <span className="font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md whitespace-nowrap">
                          Pending: {Math.max(0, order.qtyPcs - order.readyPcs).toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => shareSupervisorSlip(order)}
                        className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold"
                      >
                        WhatsApp
                      </button>

                      {!isDone ? (
                        <>
                          {order.status === "pending" && (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(order, "in_progress")}
                              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold"
                            >
                              Start
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmCompleteOrder(order)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold"
                          >
                            Complete ✓
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order, "in_progress")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-extrabold"
                        >
                          <RotateCcw className="w-3 h-3" /> Reopen
                        </button>
                      )}

                      {!supervisorMode && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrder(order)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Delete Order"
                          aria-label="Delete Order"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isDone ? "bg-emerald-500" : "bg-blue-600"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmCompleteOrder)}
        title="Mark Order Completed?"
        message={
          confirmCompleteOrder
            ? `${confirmCompleteOrder.customerName} — ${confirmCompleteOrder.cableTitle} (${confirmCompleteOrder.qtyPcs} pcs) ko Completed mark karein?`
            : ""
        }
        confirmLabel="Complete ✓"
        variant="success"
        onCancel={() => setConfirmCompleteOrder(null)}
        onConfirm={() => {
          if (confirmCompleteOrder) {
            updateOrderStatus(confirmCompleteOrder, "completed");
          }
          setConfirmCompleteOrder(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteOrder)}
        title="Delete Order?"
        message={
          confirmDeleteOrder
            ? `Delete "${confirmDeleteOrder.cableTitle}" (${confirmDeleteOrder.qtyPcs} pcs)?`
            : ""
        }
        confirmLabel="Delete"
        variant="danger"
        onCancel={() => setConfirmDeleteOrder(null)}
        onConfirm={() => {
          if (confirmDeleteOrder) {
            onDeleteOrder(confirmDeleteOrder.id);
          }
          setConfirmDeleteOrder(null);
        }}
      />

      {/* Mould Photo Zoom Modal */}
      {zoomOrder?.mouldImage && (
        <ModalPortal>
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4"
          onClick={() => setZoomOrder(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 truncate">{zoomOrder.cableTitle}</div>
                {zoomOrder.mouldNote && (
                  <div className="text-[11px] font-bold text-amber-700">{zoomOrder.mouldNote}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setZoomOrder(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomOrder.mouldImage}
              alt={zoomOrder.cableTitle}
              className="w-full max-h-80 object-contain bg-white p-2"
            />
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
