// [TL-SUP-F-CM: Supervisor Machine & Worker QR Setup Modal]
"use client";

import { useEffect, useState } from "react";
import { useLocalPref } from "@/lib/useLocalPref";
import { QRCodeSVG } from "qrcode.react";
import { ArrowDown, ArrowUp, Camera, Download, Pencil, Plus, Printer, QrCode, Search, Trash2, X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import ActionMenu from "@/components/ActionMenu";
import LiveCameraModal from "@/components/LiveCameraModal";
import { PageBackButton } from "@/components/PageBackButton";
interface ErpInventoryItem {
  id: number;
  name: string;
  sku: string;
  unit: string;
  currentStock: number;
  minLevel: number;
  reorderLevel: number;
}
import type { FactoryMachine, FactoryMould, FactoryShift, FactoryWorker, ProductionStage } from "@/app/api/supervisor-hourly/route";

const isMouldStage = (s: string) => /mold|mould|dai|die/i.test(s);

const TAB_THEME: Record<"machines" | "workers" | "moulds" | "stages", { iconBg: string; activeTab: string; badge: string }> = {
  machines: { iconBg: "bg-blue-600", activeTab: "bg-blue-600 text-white shadow-xs", badge: "bg-blue-100 text-blue-800" },
  workers: { iconBg: "bg-amber-500", activeTab: "bg-amber-500 text-white shadow-xs", badge: "bg-amber-100 text-amber-800" },
  moulds: { iconBg: "bg-indigo-600", activeTab: "bg-indigo-600 text-white shadow-xs", badge: "bg-indigo-100 text-indigo-800" },
  stages: { iconBg: "bg-emerald-600", activeTab: "bg-emerald-600 text-white shadow-xs", badge: "bg-emerald-100 text-emerald-800" },
};

const STAGE_TEMPLATES: { label: string; stages: { name: string; cav: number; tgt: number }[] }[] = [
  {
    label: "Data Cable (10)",
    stages: [
      { name: "Cutting", cav: 1, tgt: 1000 },
      { name: "Both-Side Soldering", cav: 1, tgt: 1000 },
      { name: "Visual Check", cav: 1, tgt: 500 },
      { name: "Inner Mould", cav: 3, tgt: 180 },
      { name: "Inner Testing", cav: 1, tgt: 500 },
      { name: "Outer Mould", cav: 3, tgt: 180 },
      { name: "Final Testing", cav: 1, tgt: 500 },
      { name: "Printing", cav: 1, tgt: 500 },
      { name: "Folding & Binding", cav: 1, tgt: 500 },
      { name: "Packing", cav: 1, tgt: 500 },
    ],
  },
  {
    label: "Charger (6)",
    stages: [
      { name: "PCB Check", cav: 1, tgt: 500 },
      { name: "Soldering", cav: 1, tgt: 500 },
      { name: "Testing", cav: 1, tgt: 500 },
      { name: "Body Mould / Seal", cav: 3, tgt: 180 },
      { name: "Final QC", cav: 1, tgt: 500 },
      { name: "Packing", cav: 1, tgt: 500 },
    ],
  },
];

interface Props {
  open: boolean;
  machines: FactoryMachine[];
  workers: FactoryWorker[];
  moulds: FactoryMould[];
  stages: ProductionStage[];
  shift: FactoryShift;
  onSaveSetup: (
    machines: FactoryMachine[],
    workers: FactoryWorker[],
    moulds: FactoryMould[],
    shift?: FactoryShift,
    stages?: ProductionStage[]
  ) => Promise<void>;
  onClose: () => void;
}

export default function MachineQrSetupModal({
  open,
  machines,
  workers,
  moulds,
  stages,
  shift,
  onSaveSetup,
  onClose,
}: Props) {
  const [tabPref, setTabPref] = useLocalPref("kh_sup_setup_tab", "machines");
  const tab: "machines" | "workers" | "moulds" | "stages" =
    tabPref === "workers" || tabPref === "moulds" || tabPref === "stages" ? tabPref : "machines";
  const [editingId, setEditingId] = useState<string | null>(null);
  const [printOnlyId, setPrintOnlyId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [machineStage, setMachineStage] = useState("Production");
  const [cavity, setCavity] = useState("1");
  const [targetPerHour, setTargetPerHour] = useState("500");
  const [facePhoto, setFacePhoto] = useState("");
  const [faceCamOpen, setFaceCamOpen] = useState(false);
  const [erpItems, setErpItems] = useState<ErpInventoryItem[]>([]);
  const [erpProductId, setErpProductId] = useState("");
  const [erpConsumePerPc, setErpConsumePerPc] = useState("1");
  const [erpAction, setErpAction] = useState<"subtract" | "add">("subtract");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || tab !== "stages") return;
    let cancelled = false;
    fetch("/api/erp-stock")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { items?: ErpInventoryItem[] } | null) => {
        if (!cancelled && Array.isArray(d?.items)) setErpItems(d.items);
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [open, tab]);

  if (!open) return null;

  const defaultsForStage = (stageName: string, currentTab: typeof tab) => {
    if (currentTab === "moulds") return { cav: "3", tgt: "180" };
    const found = stages.find((s) => s.name === stageName);
    if (found) {
      return {
        cav: String(found.defaultCavity || (isMouldStage(stageName) ? 3 : 1)),
        tgt: String(found.defaultTargetPerHour || (isMouldStage(stageName) ? 180 : 500)),
      };
    }
    return isMouldStage(stageName) ? { cav: "3", tgt: "180" } : { cav: "1", tgt: "500" };
  };

  const resetForm = (nextTab: typeof tab = tab) => {
    setEditingId(null);
    setShowForm(false);
    setSearchQuery("");
    setName("");
    const st = stages[0]?.name || "Production";
    setMachineStage(st);
    const defs = nextTab === "stages" ? { cav: "1", tgt: "500" } : defaultsForStage(st, nextTab);
    setCavity(defs.cav);
    setTargetPerHour(defs.tgt);
    setFacePhoto("");
    setErpProductId("");
    setErpConsumePerPc("1");
    setErpAction("subtract");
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
          stage: machineStage || "Production",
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
          facePhoto: facePhoto || undefined,
        };
        const nextList = editingId
          ? workers.map((w) => (w.id === editingId ? nextItem : w))
          : [...workers, nextItem];
        await onSaveSetup(machines, nextList, moulds);
      } else if (tab === "moulds") {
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
      } else {
        const cav = Math.max(1, Math.min(16, Number(cavity) || 1));
        const tgt = Math.max(10, Number(targetPerHour) || (cav > 1 ? 180 : 500));
        const selErp = erpItems.find((i) => String(i.id) === erpProductId);
        const erpFields = selErp
          ? {
            erpProductId: selErp.id,
            erpProductName: selErp.name,
            erpConsumePerPc: Math.max(0.001, Number(erpConsumePerPc) || 1),
            erpAction,
          }
          : {
            erpProductId: undefined,
            erpProductName: undefined,
            erpConsumePerPc: undefined,
            erpAction: undefined,
          };
        const nextStages = editingId
          ? stages.map((s) =>
            s.id === editingId
              ? { ...s, name: cleanName, defaultCavity: cav, defaultTargetPerHour: tgt, ...erpFields }
              : s
          )
          : [
            ...stages,
            {
              id: `st_${Date.now().toString(36)}`,
              name: cleanName,
              order: stages.length + 1,
              defaultCavity: cav,
              defaultTargetPerHour: tgt,
              ...erpFields,
            },
          ];
        await onSaveSetup(machines, workers, moulds, undefined, nextStages);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleEditStart = (id: string) => {
    setEditingId(id);
    setShowForm(true);
    if (tab === "machines") {
      const m = machines.find((x) => x.id === id);
      if (!m) return;
      setName(m.name);
      setMachineStage(m.stage || "Production");
      setCavity(String(m.cavity || 1));
      setTargetPerHour(String(m.targetPerHour || 150));
    } else if (tab === "workers") {
      const w = workers.find((x) => x.id === id);
      if (!w) return;
      setName(w.name);
      setFacePhoto(w.facePhoto || "");
    } else if (tab === "moulds") {
      const d = moulds.find((x) => x.id === id);
      if (!d) return;
      setName(d.name);
      setCavity(String(d.cavity || 1));
      setTargetPerHour(String(d.targetPerHour || 150));
    } else {
      const st = stages.find((x) => x.id === id);
      if (!st) return;
      setName(st.name);
      setCavity(String(st.defaultCavity || (isMouldStage(st.name) ? 3 : 1)));
      setTargetPerHour(String(st.defaultTargetPerHour || (isMouldStage(st.name) ? 180 : 500)));
      setErpProductId(st.erpProductId ? String(st.erpProductId) : "");
      setErpConsumePerPc(st.erpConsumePerPc ? String(st.erpConsumePerPc) : "1");
      setErpAction(st.erpAction === "add" ? "add" : "subtract");
    }
  };

  const saveStagesOrder = async (next: ProductionStage[]) => {
    setSaving(true);
    try {
      await onSaveSetup(
        machines,
        workers,
        moulds,
        undefined,
        next.map((s, idx) => ({ ...s, order: idx + 1 }))
      );
    } finally {
      setSaving(false);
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

  const typeTag = tab === "machines" ? "MACHINE" : tab === "workers" ? "WORKER" : "MOULD";

  const handleDownloadQr = (item: { id: string; title: string; sub: string; qrVal: string }) => {
    const svg = document.querySelector(`[data-qr-svg="${item.id}"]`) as SVGSVGElement | null;
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 560;
      canvas.height = 220;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
      ctx.drawImage(img, 24, 24, 172, 172);
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(typeTag, 214, 54);
      ctx.font = "bold 26px sans-serif";
      ctx.fillText(item.title.slice(0, 24), 214, 96);
      ctx.fillStyle = "#475569";
      ctx.font = "600 18px sans-serif";
      ctx.fillText(item.sub.slice(0, 32), 214, 132);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "14px monospace";
      ctx.fillText(item.qrVal, 214, 172);
      const a = document.createElement("a");
      a.download = `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qr.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
    };
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredQr = q ? qrItems.filter((i) => i.title.toLowerCase().includes(q) || i.sub.toLowerCase().includes(q)) : qrItems;

  return (
    <ModalPortal>
      <div
        data-qr-print="1"
        className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4 print:static print:block print:bg-white print:p-0"
        onClick={onClose}
      >
        <style>{`@page { size: A4; margin: 8mm; } @media print { body > *:not([data-qr-print="1"]) { display: none !important; } }`}</style>
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full h-full sm:h-auto sm:max-w-3xl sm:max-h-[92vh] bg-white sm:rounded-2xl border-0 sm:border border-slate-200 shadow-2xl flex flex-col overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none print:rounded-none"
        >
          <div className="shrink-0 px-3 sm:px-4 py-2.5 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-indigo-50/40 flex items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2.5 min-w-0">
              <PageBackButton onClick={onClose} ariaLabel="Back" />
              <div className={`w-9 h-9 rounded-xl ${TAB_THEME[tab].iconBg} text-white flex items-center justify-center shadow-xs shrink-0 transition-colors`}>
                <QrCode className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-black text-slate-900 leading-tight truncate">
                  {tab === "machines"
                    ? "Machine QR Stickers"
                    : tab === "workers"
                      ? "Worker QR Stickers"
                      : tab === "moulds"
                        ? "Mould / Die QR Stickers"
                        : "Production Stage Pipeline"}
                </h2>
                <p className="text-[11px] font-semibold text-slate-500 truncate print:hidden">
                  {tab === "stages"
                    ? "Define custom factory workflow steps"
                    : "Print & stick QR on machine/worker ID"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-extrabold text-slate-700 shrink-0 print:hidden"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>

          <div className="shrink-0 px-3 sm:px-4 pt-2.5 flex gap-1.5 print:hidden">
            {(["machines", "workers", "moulds", "stages"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTabPref(t);
                  setSearchQuery("");
                  resetForm(t);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-extrabold transition ${tab === t
                  ? TAB_THEME[t].activeTab
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
              >
                {t === "machines"
                  ? `Machines (${machines.length})`
                  : t === "workers"
                    ? `Workers (${workers.length})`
                    : t === "moulds"
                      ? `Moulds (${moulds.length})`
                      : `Stages (${stages.length})`}
              </button>
            ))}
          </div>

          {tab === "stages" && (
            <div className="shrink-0 mx-3 sm:mx-4 mt-2.5 px-2.5 py-2 rounded-xl bg-indigo-50/60 border border-indigo-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-700 print:hidden">
              <span className="font-black text-indigo-950">Factory Shift:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={shift.startHour}
                  onChange={(e) => onSaveSetup(machines, workers, moulds, { ...shift, startHour: Number(e.target.value) })}
                  className="px-1.5 py-1 rounded-lg border border-slate-200 bg-white font-extrabold"
                  aria-label="Shift Start"
                >
                  {Array.from({ length: 13 }, (_, i) => i + 5).map((h) => (
                    <option key={h} value={h}>Start {String(h).padStart(2, "0")}:00</option>
                  ))}
                </select>
                <select
                  value={shift.lunchHour === null ? "" : shift.lunchHour}
                  onChange={(e) =>
                    onSaveSetup(machines, workers, moulds, {
                      ...shift,
                      lunchHour: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                  className="px-1.5 py-1 rounded-lg border border-slate-200 bg-white font-extrabold"
                  aria-label="Lunch Hour"
                >
                  <option value="">No Lunch</option>
                  {Array.from({ length: 6 }, (_, i) => i + 12).map((h) => (
                    <option key={h} value={h}>Lunch {String(h).padStart(2, "0")}:00</option>
                  ))}
                </select>
                <select
                  value={shift.endHour}
                  onChange={(e) => onSaveSetup(machines, workers, moulds, { ...shift, endHour: Number(e.target.value) })}
                  className="px-1.5 py-1 rounded-lg border border-slate-200 bg-white font-extrabold"
                  aria-label="Shift End"
                >
                  {Array.from({ length: 10 }, (_, i) => i + 14).map((h) => (
                    <option key={h} value={h}>End {String(h).padStart(2, "0")}:00</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {!(showForm || editingId) && (
            <div className="shrink-0 px-3 sm:px-4 pt-2.5 pb-1 flex items-center gap-2 print:hidden">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={`Search or + Add ${tab}...`} className="w-full pl-8 pr-7 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-bold text-slate-800 outline-none focus:border-blue-500" />
                {searchQuery && <button type="button" onClick={() => setSearchQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X className="w-3.5 h-3.5" /></button>}
              </div>
              <button type="button" onClick={() => { if (searchQuery.trim()) setName(searchQuery.trim()); setShowForm(true); }} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shrink-0">
                <Plus className="w-3.5 h-3.5" /><span>Add</span>
              </button>
            </div>
          )}

          {(showForm || Boolean(editingId)) && (
            <form onSubmit={handleAdd} className="px-4 py-3 border-b border-slate-100 space-y-2 print:hidden">
              {tab === "stages" && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-500">Templates:</span>
                  {STAGE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        saveStagesOrder(
                          tpl.stages.map((s, idx) => ({
                            id: `st_${Date.now().toString(36)}_${idx}`,
                            name: s.name,
                            order: idx + 1,
                            defaultCavity: s.cav,
                            defaultTargetPerHour: s.tgt,
                          }))
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[11px] font-extrabold text-blue-700"
                    >
                      + {tpl.label}
                    </button>
                  ))}
                </div>
              )}
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  tab === "machines"
                    ? "+ Add Machine Name (e.g. Mold 3 • Double)"
                    : tab === "workers"
                      ? "+ Add New Worker Name (e.g. Vikash)"
                      : tab === "moulds"
                        ? "+ Add Mould / Die No. (e.g. 1254689+65)"
                        : "+ Add Stage Name (e.g. Cutting, Packing)"
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold outline-none focus:border-blue-500"
              />
              <div className="flex flex-wrap items-end gap-2">
                {tab === "machines" && (
                  <div className="flex-1 min-w-[130px]">
                    <label className="block text-[10px] font-extrabold text-slate-500 mb-0.5">Stage</label>
                    <select
                      value={machineStage}
                      onChange={(e) => {
                        const nextStage = e.target.value;
                        setMachineStage(nextStage);
                        if (!editingId) {
                          const defs = defaultsForStage(nextStage, "machines");
                          setCavity(defs.cav);
                          setTargetPerHour(defs.tgt);
                          if (!name.trim() || name === machineStage) {
                            setName(nextStage === "Production" ? "" : nextStage);
                          }
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold outline-none focus:border-blue-500"
                    >
                      <option value="Production">Production (General)</option>
                      {stages.map((st, idx) => (
                        <option key={st.id} value={st.name}>
                          {idx + 1}. {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {(tab === "machines" || tab === "moulds" || tab === "stages") && (
                  <>
                    <div className="flex-1 min-w-[80px]">
                      <label className="block text-[10px] font-extrabold text-slate-500 mb-0.5">Cavity (pcs/shot)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={cavity}
                        onChange={(e) => setCavity(e.target.value.replace(/\D/g, ""))}
                        placeholder="1"
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-center outline-none focus:border-blue-500"
                      />
                    </div>
                    {(tab === "machines" || tab === "stages") && (
                      <div className="flex-1 min-w-[110px]">
                        <label className="block text-[10px] font-extrabold text-slate-500 mb-0.5">
                          {(Number(cavity) || 1) > 1
                            ? `Shots / Hr (= ${(Number(cavity) || 1) * (Number(targetPerHour) || 0)} pcs)`
                            : "Target / Hr (pcs)"}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={targetPerHour}
                          onChange={(e) => setTargetPerHour(e.target.value.replace(/\D/g, ""))}
                          placeholder="500"
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-center outline-none focus:border-blue-500"
                        />
                      </div>
                    )}
                  </>
                )}
                {tab === "stages" && erpItems.length > 0 && (
                  <div className="w-full flex flex-wrap items-center gap-1.5 pt-1">
                    <select
                      value={erpProductId}
                      onChange={(e) => setErpProductId(e.target.value)}
                      className="flex-1 min-w-[150px] px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/40 text-xs font-bold text-slate-800 outline-none"
                    >
                      <option value="">No ERP Stock Auto-Sync</option>
                      {erpItems.map((it) => (
                        <option key={it.id} value={it.id}>
                          ERP: {it.name} ({it.currentStock} {it.unit})
                        </option>
                      ))}
                    </select>
                    {erpProductId && (
                      <>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={erpConsumePerPc}
                          onChange={(e) => setErpConsumePerPc(e.target.value.replace(/[^\d.]/g, ""))}
                          placeholder="1"
                          title="Qty per pc"
                          className="w-16 px-2 py-1.5 rounded-xl border border-indigo-200 text-xs font-bold text-center outline-none"
                        />
                        <select
                          value={erpAction}
                          onChange={(e) => setErpAction(e.target.value === "add" ? "add" : "subtract")}
                          className="px-2 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs font-bold outline-none"
                        >
                          <option value="subtract">- Out (Use)</option>
                          <option value="add">+ In (Ready)</option>
                        </select>
                      </>
                    )}
                  </div>
                )}
                {tab === "workers" && (
                  <button
                    type="button"
                    disabled={!name.trim()}
                    onClick={() => setFaceCamOpen(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${facePhoto
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                      }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{facePhoto ? "Face Ready ✓" : "Face Photo"}</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving || !name.trim()}
                  className={`inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl text-white text-xs font-extrabold disabled:opacity-50 ${editingId ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
                    } ${tab === "workers" && !editingId ? "flex-1" : "shrink-0"}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {editingId
                      ? "Update"
                      : `Add ${tab === "machines" ? "Machine" : tab === "workers" ? "Worker" : tab === "moulds" ? "Mould" : "Stage"}`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => resetForm()}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700 shrink-0"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {tab === "stages" ? (
            <div className="p-4 overflow-y-auto space-y-2 print:hidden">
              {stages.length === 0 ? (
                <p className="text-center py-6 text-xs font-bold text-slate-400">
                  No stages yet. Tap a Template above or add your own workflow steps.
                </p>
              ) : (
                stages.map((st, idx) => (
                  <div
                    key={st.id}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-900 truncate">{st.name}</span>
                      <span className="text-[10px] font-semibold text-slate-500 shrink-0">
                        {st.defaultCavity || 1}x • {st.defaultTargetPerHour || 500}/hr
                      </span>
                      {st.erpProductName && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold truncate max-w-[130px]">
                          {st.erpAction === "add" ? "+" : "-"}
                          {st.erpConsumePerPc || 1} {st.erpProductName}
                        </span>
                      )}
                      {idx === stages.length - 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
                          Final / Dispatch
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={saving || idx === 0}
                        onClick={() => {
                          const next = [...stages];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          saveStagesOrder(next);
                        }}
                        className="p-1 rounded-lg hover:bg-slate-200 text-slate-600 disabled:opacity-30"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={saving || idx === stages.length - 1}
                        onClick={() => {
                          const next = [...stages];
                          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                          saveStagesOrder(next);
                        }}
                        className="p-1 rounded-lg hover:bg-slate-200 text-slate-600 disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditStart(st.id)}
                        className="p-1 rounded-lg hover:bg-slate-200 text-slate-600"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => saveStagesOrder(stages.filter((s) => s.id !== st.id))}
                        className="p-1 rounded-lg hover:bg-red-100 text-red-600"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 print:p-0 print:grid-cols-2 print:gap-3 print:overflow-visible">
              {q && !showForm && filteredQr.length === 0 && (
                <button type="button" onClick={() => { setName(searchQuery.trim()); setShowForm(true); }} className="col-span-full px-3 py-2.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-xs font-extrabold flex items-center justify-center gap-1.5 print:hidden">
                  <Plus className="w-3.5 h-3.5" /><span>Add &quot;{searchQuery.trim()}&quot;</span>
                </button>
              )}
              {qrItems.length === 0 ? (
                <p className="col-span-full text-center py-6 text-xs font-bold text-slate-400">
                  No {tab} added yet. Add one above to generate QR code.
                </p>
              ) : (
                filteredQr.map((item) => (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center gap-3 print:h-[32mm] print:bg-white print:border-dashed print:border-slate-400 print:break-inside-avoid ${printOnlyId && printOnlyId !== item.id ? "print:hidden" : ""
                      }`}
                  >
                    <div className="p-1.5 bg-white rounded-lg border border-slate-200 shrink-0">
                      <QRCodeSVG data-qr-svg={item.id} value={item.qrVal} size={64} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider mb-0.5 ${TAB_THEME[tab].badge}`}>
                        {typeTag}
                      </span>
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
                            label: "Print QR",
                            icon: <Printer className="w-3.5 h-3.5" />,
                            onClick: () => {
                              setPrintOnlyId(item.id);
                              window.setTimeout(() => {
                                window.print();
                                setPrintOnlyId(null);
                              }, 80);
                            },
                          },
                          {
                            label: "Download QR",
                            icon: <Download className="w-3.5 h-3.5" />,
                            onClick: () => handleDownloadQr(item),
                          },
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
          )}
        </div>
      </div>
      <LiveCameraModal
        open={faceCamOpen}
        title="Worker Face Photo"
        facingMode="user"
        onCapture={(dataUrl) => setFacePhoto(dataUrl)}
        onClose={() => setFaceCamOpen(false)}
      />
    </ModalPortal>
  );
}
