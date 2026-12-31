// [TL-SAL-F-PG: Factory Worker Salary & Advance Page]
"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Camera, IndianRupee, Loader2, MessageCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { PageBackButton } from "@/components/PageBackButton";
import { MobileMenu } from "@/components/MobileMenu";
import ConfirmDialog from "@/components/ConfirmDialog";
import { compressDisplayPhoto } from "@/app/supervisor/hourlyHelpers";
import type {
  FactoryShift,
  FactoryWorker,
  HourlyProductionLog,
  WorkerAdvanceEntry,
  WorkerAttendanceEntry,
} from "@/app/api/supervisor-hourly/route";

const SAL_CACHE_KEY = "kh_sal_cache_v1";
const emptySubscribe = () => () => {};

interface SalCache {
  workers: FactoryWorker[];
  logs: HourlyProductionLog[];
  attendanceByDate: Record<string, WorkerAttendanceEntry[]>;
  advances: WorkerAdvanceEntry[];
  manualDaysByMonth: Record<string, Record<string, number>>;
  shift: FactoryShift;
}

function readSalCache(): SalCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SAL_CACHE_KEY);
    return raw ? (JSON.parse(raw) as SalCache) : null;
  } catch {
    return null;
  }
}

function dutyHours(inT: string, outT?: string): number {
  if (!outT) return 8;
  const [ih, im] = inT.split(":").map(Number);
  const [oh, om] = outT.split(":").map(Number);
  return Math.max(0, (oh * 60 + om - (ih * 60 + im)) / 60);
}

const fmtInr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export default function SalaryPage() {
  const router = useRouter();
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const cached = useMemo(() => (hydrated ? readSalCache() : null), [hydrated]);

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [workers, setWorkers] = useState<FactoryWorker[]>([]);
  const [logs, setLogs] = useState<HourlyProductionLog[]>([]);
  const [attendanceByDate, setAttendanceByDate] = useState<Record<string, WorkerAttendanceEntry[]>>({});
  const [advances, setAdvances] = useState<WorkerAdvanceEntry[]>([]);
  const [manualDaysByMonth, setManualDaysByMonth] = useState<Record<string, Record<string, number>>>({});
  const [shift, setShift] = useState<FactoryShift>({ startHour: 9, lunchHour: 13, endHour: 18 });
  const [loading, setLoading] = useState(true);
  const [scanningReg, setScanningReg] = useState(false);
  const [regStatus, setRegStatus] = useState("");
  const regFileRef = useRef<HTMLInputElement | null>(null);

  const [rateEditId, setRateEditId] = useState<string | null>(null);
  const [sType, setSType] = useState<"monthly" | "daily" | "piece">("monthly");
  const [sRate, setSRate] = useState("");
  const [sDays, setSDays] = useState("");

  const [advOpenId, setAdvOpenId] = useState<string | null>(null);
  const [advDate, setAdvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [advAmt, setAdvAmt] = useState("");
  const [advNote, setAdvNote] = useState("");
  const [deleteAdvTarget, setDeleteAdvTarget] = useState<WorkerAdvanceEntry | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/supervisor-hourly")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Partial<SalCache> | null) => {
        if (cancelled || !d) return;
        const next: SalCache = {
          workers: Array.isArray(d.workers) ? d.workers : [],
          logs: Array.isArray(d.logs) ? d.logs : [],
          attendanceByDate: d.attendanceByDate || {},
          advances: Array.isArray(d.advances) ? d.advances : [],
          manualDaysByMonth: d.manualDaysByMonth || {},
          shift: d.shift || { startHour: 9, lunchHour: 13, endHour: 18 },
        };
        setWorkers(next.workers);
        setLogs(next.logs);
        setAttendanceByDate(next.attendanceByDate);
        setAdvances(next.advances);
        setManualDaysByMonth(next.manualDaysByMonth);
        setShift(next.shift);
        try { window.sessionStorage.setItem(SAL_CACHE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const dWorkers = loading && workers.length === 0 && cached ? cached.workers : workers;
  const dLogs = loading && logs.length === 0 && cached ? cached.logs : logs;
  const dAtt = loading && Object.keys(attendanceByDate).length === 0 && cached ? cached.attendanceByDate : attendanceByDate;
  const dAdv = loading && advances.length === 0 && cached ? cached.advances : advances;
  const dManual = useMemo(
    () => (loading && Object.keys(manualDaysByMonth).length === 0 && cached ? cached.manualDaysByMonth || {} : manualDaysByMonth),
    [loading, manualDaysByMonth, cached]
  );
  const dShift = loading && cached ? cached.shift : shift;

  const daysInMonth = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    return new Date(y, m, 0).getDate() || 30;
  }, [month]);

  const shiftHours = Math.max(1, dShift.endHour - dShift.startHour - (dShift.lunchHour !== null ? 1 : 0));

  const rows = useMemo(() => {
    const monthDates = Object.keys(dAtt).filter((d) => d.startsWith(month));
    const monthLogs = dLogs.filter((l) => l.date.startsWith(month));
    const monthManual = dManual[month] || {};
    return dWorkers.map((w) => {
      let autoDays = 0;
      monthDates.forEach((dt) => {
        const entry = (dAtt[dt] || []).find((a) => a.workerId === w.id);
        if (entry) autoDays += dutyHours(entry.inTime, entry.outTime) < 4 ? 0.5 : 1;
      });
      const hasManualDays = typeof monthManual[w.id] === "number";
      const days = hasManualDays ? monthManual[w.id] : autoDays;
      const wLogs = monthLogs.filter((l) => l.workerId === w.id);
      const totalPcs = wLogs.reduce((s, l) => s + l.qtyPcs, 0);
      const otHours = wLogs.filter((l) => Boolean(l.isOt) || Number(l.hourSlot.slice(0, 2)) > dShift.endHour).length;
      const type = w.salaryType || "monthly";
      const rate = w.salaryRate || 0;
      const dailyRate = type === "monthly" ? rate / daysInMonth : type === "daily" ? rate : 0;
      const basePay = type === "piece" ? totalPcs * rate : days * dailyRate;
      const otRate = dailyRate > 0 ? dailyRate / shiftHours : 0;
      const otPay = otHours * otRate;
      const wAdv = dAdv.filter((a) => a.workerId === w.id && a.date.startsWith(month));
      const advTotal = wAdv.reduce((s, a) => s + a.amount, 0);
      const net = basePay + otPay - advTotal;
      return { w, type, rate, otRate, days, hasManualDays, totalPcs, otHours, basePay, otPay, wAdv, advTotal, net };
    });
  }, [dWorkers, dAtt, dLogs, dAdv, dManual, dShift.endHour, shiftHours, month, daysInMonth]);

  const totalNet = rows.reduce((s, r) => s + r.net, 0);
  const totalAdv = rows.reduce((s, r) => s + r.advTotal, 0);

  const saveWorkerRate = async (wId: string) => {
    const nextWorkers = dWorkers.map((w) =>
      w.id === wId ? { ...w, salaryType: sType, salaryRate: Math.max(0, Number(sRate) || 0), otRatePerHour: undefined } : w
    );
    const nextMonthDays = { ...(dManual[month] || {}) };
    if (sDays.trim() === "") delete nextMonthDays[wId];
    else nextMonthDays[wId] = Math.max(0, Math.min(31, Number(sDays) || 0));
    setWorkers(nextWorkers);
    setManualDaysByMonth({ ...dManual, [month]: nextMonthDays });
    setRateEditId(null);
    await fetch("/api/supervisor-hourly", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workers: nextWorkers, manualDaysMonth: month, manualDays: nextMonthDays }),
    });
  };

  const handleRegisterPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setScanningReg(true);
    setRegStatus("Reading register with AI...");
    try {
      const compressed = await compressDisplayPhoto(file);
      const resp = await fetch("/api/supervisor-ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: compressed, mode: "register", workerNames: dWorkers.map((w) => w.name) }),
      });
      const json = (await resp.json()) as { entries?: { name: string; days: number }[]; error?: string };
      if (!resp.ok || !Array.isArray(json.entries) || json.entries.length === 0) {
        setRegStatus(json.error || "Could not read register — try clearer photo");
        return;
      }
      const nextMonthDays = { ...(dManual[month] || {}) };
      let matched = 0;
      json.entries.forEach((ent) => {
        const w = dWorkers.find((wk) => wk.name.trim().toLowerCase() === ent.name.trim().toLowerCase()) ||
          dWorkers.find((wk) => wk.name.trim().toLowerCase().includes(ent.name.trim().toLowerCase()));
        if (w) {
          nextMonthDays[w.id] = Math.max(0, Math.min(31, ent.days));
          matched += 1;
        }
      });
      setManualDaysByMonth({ ...dManual, [month]: nextMonthDays });
      await fetch("/api/supervisor-hourly", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manualDaysMonth: month, manualDays: nextMonthDays }),
      });
      setRegStatus(`✓ Updated ${matched} worker(s) from register`);
    } catch {
      setRegStatus("Register scan failed");
    } finally {
      setScanningReg(false);
    }
  };

  const addAdvance = async (wId: string) => {
    const amt = Math.round(Number(advAmt) || 0);
    if (amt <= 0) return;
    const entry: WorkerAdvanceEntry = { id: `adv_${Date.now().toString(36)}`, workerId: wId, date: advDate || new Date().toISOString().slice(0, 10), amount: amt, note: advNote.trim() || undefined };
    const nextAdv = [entry, ...dAdv];
    setAdvances(nextAdv);
    setAdvOpenId(null);
    setAdvAmt("");
    setAdvNote("");
    await fetch("/api/supervisor-hourly", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ advances: nextAdv }) });
  };

  const deleteAdvance = async (id: string) => {
    const nextAdv = dAdv.filter((a) => a.id !== id);
    setAdvances(nextAdv);
    await fetch("/api/supervisor-hourly", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ advances: nextAdv }) });
  };

  const shareSlip = (r: (typeof rows)[number]) => {
    const text = `*Salary Slip (${month}) — ${r.w.name}*\n• Present: ${r.days} days\n• Base Pay: ${fmtInr(r.basePay)}\n• OT (${r.otHours}h): ${fmtInr(r.otPay)}\n• Advance: -${fmtInr(r.advTotal)}\n• *Net Payable: ${fmtInr(r.net)}*`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="max-w-4xl mx-auto px-0 sm:px-4 pt-0 pb-8 space-y-3">
      <div className="sticky top-0 z-30 -mx-[2px] sm:mx-0 px-2 sm:px-0 py-2.5 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/70 md:static md:mx-0 md:px-0 md:pt-4 md:pb-0 md:bg-transparent md:border-0 md:backdrop-blur-none flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <PageBackButton onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} ariaLabel="Back" />
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <IndianRupee className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black text-slate-900 leading-tight truncate">Worker Salary</h1>
              <p className="text-[11px] font-semibold text-slate-500 truncate">Auto Attendance, OT &amp; Advance</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700" />
          <MobileMenu />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-500">
            {regStatus || "Auto from Check-In, or scan paper register / edit Days"}
          </span>
          <input ref={regFileRef} type="file" accept="image/*" className="hidden" onChange={handleRegisterPhoto} />
          <button type="button" disabled={scanningReg || dWorkers.length === 0} onClick={() => regFileRef.current?.click()} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-extrabold disabled:opacity-50 shrink-0">
            {scanningReg ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
            <span>{scanningReg ? "Scanning..." : "Scan Register"}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="text-[10px] font-extrabold uppercase text-emerald-800">Total Net Payable</div>
            <div className={`text-base font-black text-emerald-900 inline-flex items-center gap-1 ${loading ? "animate-pulse" : ""}`}>
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {fmtInr(totalNet)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200">
            <div className="text-[10px] font-extrabold uppercase text-amber-800">Total Advance</div>
            <div className="text-base font-black text-amber-900">{fmtInr(totalAdv)}</div>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="py-8 text-center text-xs font-bold text-slate-400">{loading ? "Loading salary sheet..." : "No workers added yet."}</p>
        ) : (
          <div className="space-y-2">
            {rows.map((r) => (
              <div key={r.w.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-black text-slate-900">{r.w.name}</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-extrabold">
                        {r.rate > 0 ? `${fmtInr(r.rate)}/${r.type === "monthly" ? "mo" : r.type === "daily" ? "day" : "pc"}` : "Set Rate"}
                      </span>
                      <button type="button" onClick={() => { setRateEditId(rateEditId === r.w.id ? null : r.w.id); setSType(r.type); setSRate(r.rate ? String(r.rate) : ""); setSDays(r.hasManualDays ? String(r.days) : ""); }} className="p-1 rounded-lg hover:bg-slate-200 text-slate-500" title="Edit Salary Rate & Days">
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                      {r.type === "piece" ? `${r.totalPcs} pcs` : `${r.days} days${r.hasManualDays ? " (Manual)" : ""}`} • Base {fmtInr(r.basePay)}
                      {r.otHours > 0 && ` • OT ${r.otHours}h (${fmtInr(r.otPay)})`}
                      {r.advTotal > 0 && ` • Adv -${fmtInr(r.advTotal)}`}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-black text-emerald-700">{fmtInr(r.net)}</div>
                    <div className="flex items-center gap-1 mt-1 justify-end">
                      <button type="button" onClick={() => setAdvOpenId(advOpenId === r.w.id ? null : r.w.id)} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-extrabold">
                        <Plus className="w-2.5 h-2.5" /> Adv
                      </button>
                      <button type="button" onClick={() => shareSlip(r)} className="p-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800" title="Share WhatsApp Slip">
                        <MessageCircle className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {rateEditId === r.w.id && (
                  <div className="p-2 rounded-xl bg-white border border-blue-200 flex flex-wrap gap-1.5">
                    <select value={sType} onChange={(e) => setSType(e.target.value as "monthly" | "daily" | "piece")} className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold">
                      <option value="monthly">Monthly</option>
                      <option value="daily">Daily</option>
                      <option value="piece">Per Pc</option>
                    </select>
                    <input type="number" step="any" value={sRate} onChange={(e) => setSRate(e.target.value)} placeholder="Rate ₹" className="w-24 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold" />
                    <input type="number" step="0.5" value={sDays} onChange={(e) => setSDays(e.target.value)} placeholder="Days (Auto)" className="w-24 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold" />
                    <button type="button" onClick={() => saveWorkerRate(r.w.id)} className="px-3 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-extrabold shrink-0">Save</button>
                  </div>
                )}

                {advOpenId === r.w.id && (
                  <div className="p-2 rounded-xl bg-white border border-amber-200 flex flex-wrap gap-1.5">
                    <input type="date" value={advDate} onChange={(e) => setAdvDate(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-700" />
                    <input type="number" value={advAmt} onChange={(e) => setAdvAmt(e.target.value)} placeholder="Advance ₹" className="w-24 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold" />
                    <input type="text" value={advNote} onChange={(e) => setAdvNote(e.target.value)} placeholder="Note (e.g. Kharchi)" className="flex-1 min-w-[110px] px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold" />
                    <button type="button" onClick={() => addAdvance(r.w.id)} className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[11px] font-extrabold">Add</button>
                  </div>
                )}

                {r.wAdv.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {r.wAdv.map((a) => (
                      <span key={a.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                        {a.date.slice(5)}: {fmtInr(a.amount)}{a.note ? ` (${a.note})` : ""}
                        <button type="button" onClick={() => setDeleteAdvTarget(a)} className="text-red-500 hover:text-red-700"><Trash2 className="w-2.5 h-2.5" /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={Boolean(deleteAdvTarget)}
        title="Delete Advance?"
        message={deleteAdvTarget ? `Remove ${fmtInr(deleteAdvTarget.amount)} (${deleteAdvTarget.date}) advance entry?` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteAdvTarget) void deleteAdvance(deleteAdvTarget.id);
          setDeleteAdvTarget(null);
        }}
        onCancel={() => setDeleteAdvTarget(null)}
      />
    </div>
  );
}
