// [TL-SUP-F-CM: Supervisor Machine & Worker QR Setup Modal]
"use client";

import { useState } from "react";
import { useLocalPref } from "@/lib/useLocalPref";
import { QRCodeSVG } from "qrcode.react";
import { Pencil, Plus, Printer, Trash2, X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import ActionMenu from "@/components/ActionMenu";
import type { FactoryMachine, FactoryMould, FactoryWorker } from "@/app/api/supervisor-hourly/route";

interface Props {
  open: boolean;
  machines: FactoryMachine[];
  workers: FactoryWorker[];
  moulds: FactoryMould[];
  onSaveSetup: (machines: FactoryMachine[], workers: FactoryWorker[], moulds: FactoryMould[]) => Promise<void>;
  onClose: () => void;
}

export default function MachineQrSetupModal({
  open,
  machines,
  workers,
  moulds,
  onSaveSetup,
  onClose,
}: Props) {
  const [tabPref, setTabPref] = useLocalPref("kh_sup_setup_tab", "machines");
  const tab: "machines" | "workers" | "moulds" =
    tabPref === "workers" || tabPref === "moulds" ? tabPref : "machines";
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [cavity, setCavity] = useState("3");
  const [targetPerHour, setTargetPerHour] = useState("180");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setCavity("3");
    setTargetPerHour("180");
  };

  // [TL-SUP-F-CM-01: Add or Update Machine / Worker / Mould Entry]
  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    setSaving(true);
    try {
      if (tab === "machines") {
        const nextItem: FactoryMachine = {
          id: editingId || `m_${Date.now().toString(36)}`,
          name: cleanName,
          stage: "Production",
          cavity: Math.max(1, Math.min(16, Number(cavity) || 1)),
          targetPerHour: Math.max(10, Number(targetPerHour) || 150),
        };
        const nextList = editingId
          ? machines.map((m) => (m.id === editingId ? { ...m, ...nextItem } : m))
          : [...machines, nextItem];
        await onSaveSetup(nextList, workers, moulds);
      } else if (tab === "workers") {
        const nextItem: FactoryWorker = {
          id: editingId || `w_${Date.now().toString(36)}`,
          name: cleanName,
          primaryRole: "Operator",
        };
        const nextList = editingId
          ? workers.map((w) => (w.id === editingId ? nextItem : w))
          : [...workers, nextItem];
        await onSaveSetup(machines, nextList, moulds);
      } else {
        const nextItem: FactoryMould = {
          id: editingId || `d_${Date.now().toString(36)}`,
          name: cleanName,
          cavity: Math.max(1, Math.min(16, Number(cavity) || 1)),
          targetPerHour: Math.max(10, Number(targetPerHour) || 150),
        };
        const nextList = editingId
          ? moulds.map((d) => (d.id === editingId ? nextItem : d))
          : [...moulds, nextItem];
        await onSaveSetup(machines, workers, nextList);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleEditStart = (id: string) => {
    setEditingId(id);
    if (tab === "machines") {
      const m = machines.find((x) => x.id === id);
      if (!m) return;
      setName(m.name);
      setCavity(String(m.cavity || 1));
      setTargetPerHour(String(m.targetPerHour || 150));
    } else if (tab === "workers") {
      const w = workers.find((x) => x.id === id);
      if (!w) return;
      setName(w.name);
    } else {
      const d = moulds.find((x) => x.id === id);
      if (!d) return;
      setName(d.name);
      setCavity(String(d.cavity || 1));
      setTargetPerHour(String(d.targetPerHour || 150));
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      if (tab === "machines") {
        await onSaveSetup(machines.filter((m) => m.id !== id), workers, moulds);
      } else if (tab === "workers") {
        await onSaveSetup(machines, workers.filter((w) => w.id !== id), moulds);
      } else {
        await onSaveSetup(machines, workers, moulds.filter((d) => d.id !== id));
      }
    } finally {
      setSaving(false);
    }
  };

  const qrItems =
    tab === "machines"
      ? machines.map((m) => ({
          id: m.id,
          title: m.name,
          sub: `${m.stage} • ${m.cavity}x • ${m.targetPerHour || 180} shots (${(m.cavity || 1) * (m.targetPerHour || 180)} pcs/hr)`,
          qrVal: `KH-M:${m.id}`,
        }))
      : tab === "workers"
        ? workers.map((w) => ({
            id: w.id,
            title: w.name,
            sub: w.primaryRole,
            qrVal: `KH-W:${w.id}`,
          }))
        : moulds.map((d) => ({
            id: d.id,
            title: d.name,
            sub: `${d.cavity}x Cavity`,
            qrVal: `KH-D:${d.id}`,
          }));

  return (
    <ModalPortal>
      <div
        data-qr-print="1"
        className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4 print:static print:block print:bg-white print:p-0"
        onClick={onClose}
      >
        <style>{`@media print { body > *:not([data-qr-print="1"]) { display: none !important; } }`}</style>
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full h-full sm:h-auto sm:max-w-3xl sm:max-h-[92vh] bg-white sm:rounded-2xl border-0 sm:border border-slate-200 shadow-2xl flex flex-col overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none print:rounded-none"
        >
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 print:border-b-0">
            <div>
              <h2 className="text-sm font-black text-slate-900">
                {tab === "machines" ? "Machine QR Stickers" : tab === "workers" ? "Worker QR Stickers" : "Mould / Die QR Stickers"}
              </h2>
              <p className="text-[11px] font-semibold text-slate-500 print:hidden">
                Print &amp; stick QR on each machine/worker ID for 5-sec scan
              </p>
            </div>
            <div className="flex items-center gap-1.5 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-4 pt-3 flex gap-1.5 print:hidden">
            {(["machines", "workers", "moulds"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTabPref(t);
                  resetForm();
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-extrabold transition ${
                  tab === t
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t === "machines"
                  ? `Machines (${machines.length})`
                  : t === "workers"
                    ? `Workers (${workers.length})`
                    : `Moulds (${moulds.length})`}
              </button>
            ))}
          </div>

          <form onSubmit={handleAdd} className="px-4 py-3 border-b border-slate-100 space-y-2 print:hidden">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                tab === "machines"
                  ? "Machine Name (e.g. Mold 3 • Double)"
                  : tab === "workers"
                    ? "Worker Name (e.g. Vikash)"
                    : "Mould / Die No. (e.g. 1254689+65 Micro 2x)"
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold outline-none focus:border-blue-500"
            />
            <div className="flex items-end gap-2">
              {(tab === "machines" || tab === "moulds") && (
                <>
                  <div className="flex-1">
                    <label className="block text-[10px] font-extrabold text-slate-500 mb-0.5">Cavity (pcs/shot)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={cavity}
                      onChange={(e) => setCavity(e.target.value.replace(/\D/g, ""))}
                      placeholder="3"
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-center outline-none focus:border-blue-500"
                    />
                  </div>
                  {tab === "machines" && (
                    <div className="flex-1">
                      <label className="block text-[10px] font-extrabold text-slate-500 mb-0.5">
                        Shots / Hr (= {(Number(cavity) || 1) * (Number(targetPerHour) || 0)} pcs)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={targetPerHour}
                        onChange={(e) => setTargetPerHour(e.target.value.replace(/\D/g, ""))}
                        placeholder="180"
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-center outline-none focus:border-blue-500"
                      />
                    </div>
                  )}
                </>
              )}
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className={`inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl text-white text-xs font-extrabold disabled:opacity-50 ${
                  editingId ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
                } ${tab === "workers" && !editingId ? "w-full" : "shrink-0"}`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingId ? "Update" : `Add ${tab === "machines" ? "Machine" : tab === "workers" ? "Worker" : "Mould"}`}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700 shrink-0"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 print:grid-cols-2 print:gap-4 print:overflow-visible">
            {qrItems.length === 0 ? (
              <p className="col-span-full text-center py-6 text-xs font-bold text-slate-400">
                No {tab} added yet. Add one above to generate QR code.
              </p>
            ) : (
              qrItems.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center gap-3 print:bg-white print:border-dashed print:border-slate-400 print:break-inside-avoid"
                >
                  <div className="p-1.5 bg-white rounded-lg border border-slate-200 shrink-0">
                    <QRCodeSVG value={item.qrVal} size={64} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black text-slate-900 truncate">{item.title}</div>
                    <div className="text-[11px] font-semibold text-slate-500 truncate">{item.sub}</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">{item.qrVal}</div>
                  </div>
                  <div className="print:hidden">
                    <ActionMenu
                      ariaLabel={`${item.title} actions`}
                      menuZClass="z-[140]"
                      items={[
                        {
                          label: "Edit",
                          icon: <Pencil className="w-3.5 h-3.5" />,
                          onClick: () => handleEditStart(item.id),
                        },
                        {
                          label: "Delete",
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          danger: true,
                          confirmText: `Delete "${item.title}"?`,
                          onClick: () => handleDelete(item.id),
                        },
                      ]}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
