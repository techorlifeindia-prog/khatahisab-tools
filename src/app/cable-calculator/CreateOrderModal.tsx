// [TL-ORDERS-F-CM: Quick Production Order Creation Modal]
"use client";

import { useState } from "react";
import { ClipboardList, X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import { ProductionOrder, SavedReadyCablePreset } from "./dataCableMath";

export default function CreateOrderModal({
  item,
  sideALabel,
  sideBLabel,
  onCreate,
  onClose,
}: {
  item: SavedReadyCablePreset;
  sideALabel: string;
  sideBLabel: string;
  onCreate: (order: ProductionOrder) => void;
  onClose: () => void;
}) {
  const [qtyPcs, setQtyPcs] = useState(1000);
  const [dueDate, setDueDate] = useState("Today");
  const [note, setNote] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (qtyPcs <= 0) return;
    const now = new Date().toISOString();
    onCreate({
      id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      customerName: item.customerName,
      cableTitle: item.cableTitle,
      wireSpec: item.wireSpec || item.input?.wireSpec || "30/10/42",
      color: item.color || item.input?.color || "Red",
      cuttingLengthMm: item.input?.cuttingLengthMm ?? 915,
      rollLengthMeters: item.input?.rollLengthMeters ?? 200,
      sideALabel,
      sideBLabel,
      mouldImage: item.mouldImage,
      mouldNote: item.mouldNote,
      qtyPcs,
      readyPcs: 0,
      dueDate: dueDate.trim() || "Today",
      note: note.trim() || undefined,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/80">
          <div className="min-w-0">
            <div className="text-xs font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-blue-600 shrink-0" />
              New Production Order
            </div>
            <div className="text-[11px] font-bold text-slate-500 truncate">
              {item.customerName} • {item.cableTitle}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                Order Qty (Pcs)
              </label>
              <input
                type="number"
                min={1}
                required
                autoFocus
                value={qtyPcs}
                onChange={(e) => setQtyPcs(Math.max(1, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                Target / Due
              </label>
              <input
                type="text"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                placeholder="Today / 18 Dec"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">
              Supervisor Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Box packing me Banty sticker lagana"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-extrabold text-white"
            >
              Create Order
            </button>
          </div>
        </div>
      </form>
    </div>
    </ModalPortal>
  );
}
