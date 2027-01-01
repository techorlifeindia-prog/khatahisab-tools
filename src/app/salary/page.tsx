// [TL-SAL-F-PG: Factory Worker Salary & Advance Page]
"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Camera, ChevronLeft, ChevronRight, Download, IndianRupee, Loader2, MessageCircle, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { PageBackButton } from "@/components/PageBackButton";
import { MobileMenu } from "@/components/MobileMenu";
import ActionMenu from "@/components/ActionMenu";
import ConfirmDialog from "@/components/ConfirmDialog";
import ModalPortal from "@/components/ModalPortal";
import type {
  FactoryShift,
  FactoryWorker,
  HourlyProductionLog,
  WorkerAdvanceEntry,
  WorkerAttendanceEntry,
} from "@/app/api/supervisor-hourly/route";

const SAL_CACHE_KEY = "kh_sal_cache_v1";
const emptySubscribe = () => () => { };

interface SalCache {
  workers: FactoryWorker[];
  logs: HourlyProductionLog[];
  attendanceByDate: Record<string, WorkerAttendanceEntry[]>;
  advances: WorkerAdvanceEntry[];
  manualDaysByMonth: Record<string, Record<string, number>>;
  manualOtByMonth: Record<string, Record<string, number>>;
  shift: FactoryShift;
}

interface ScannedRegisterRow {
  name: string;
  days: number;
  otHours: number;
  rate: number;
  advance: number;
  target: string; // workerId | "__add__" | "__skip__"
}

async function compressRegisterPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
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
const shiftMonth = (ym: string, d: number) => {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1 + d, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
};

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
  const [manualOtByMonth, setManualOtByMonth] = useState<Record<string, Record<string, number>>>({});
  const [shift, setShift] = useState<FactoryShift>({ startHour: 9, lunchHour: 13, endHour: 18 });
  const [loading, setLoading] = useState(true);
  const [scanningReg, setScanningReg] = useState(false);
  const [regStatus, setRegStatus] = useState("");
  const [scanRows, setScanRows] = useState<ScannedRegisterRow[] | null>(null);
  const [scanMonth, setScanMonth] = useState("");
  const csvImportRef = useRef<HTMLInputElement | null>(null);

  const [rateEditId, setRateEditId] = useState<string | null>(null);
  const [sType, setSType] = useState<"monthly" | "daily" | "piece">("monthly");
  const [sRate, setSRate] = useState("");
  const [sDays, setSDays] = useState("");
  const [sOt, setSOt] = useState("");

  const [advOpenId, setAdvOpenId] = useState<string | null>(null);
  const [advDate, setAdvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [advAmt, setAdvAmt] = useState("");
  const [advNote, setAdvNote] = useState("");
  const [deleteAdvTarget, setDeleteAdvTarget] = useState<WorkerAdvanceEntry | null>(null);
  const [fixed30Basis, setFixed30Basis] = useState(true);
  const [query, setQuery] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "payable" | "zero">("all");
  const [openAdvListId, setOpenAdvListId] = useState<string | null>(null);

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
          manualOtByMonth: d.manualOtByMonth || {},
          shift: d.shift || { startHour: 9, lunchHour: 13, endHour: 18 },
        };
        setWorkers(next.workers);
        setLogs(next.logs);
        setAttendanceByDate(next.attendanceByDate);
        setAdvances(next.advances);
        setManualDaysByMonth(next.manualDaysByMonth);
        setManualOtByMonth(next.manualOtByMonth);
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
  const dManualOt = useMemo(
    () => (loading && Object.keys(manualOtByMonth).length === 0 && cached ? cached.manualOtByMonth || {} : manualOtByMonth),
    [loading, manualOtByMonth, cached]
  );
  const dShift = loading && cached ? cached.shift : shift;

  const daysInMonth = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    return new Date(y, m, 0).getDate() || 30;
  }, [month]);

  const shiftHours = Math.max(1, dShift.endHour - dShift.startHour - (dShift.lunchHour !== null ? 1 : 0));
  const calcMonthDays = fixed30Basis ? 30 : daysInMonth;
  const calcOtHours = fixed30Basis ? 8 : shiftHours;

  const rows = useMemo(() => {
    const monthDates = Object.keys(dAtt).filter((d) => d.startsWith(month));
    const monthLogs = dLogs.filter((l) => l.date.startsWith(month));
    const monthManual = dManual[month] || {};
    const monthManualOt = dManualOt[month] || {};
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
      const autoOtHours = wLogs.filter((l) => Boolean(l.isOt) || Number(l.hourSlot.slice(0, 2)) > dShift.endHour).length;
      const otHours = typeof monthManualOt[w.id] === "number" ? monthManualOt[w.id] : autoOtHours;
      const type = w.salaryType || "monthly";
      const rate = w.salaryRate || 0;
      const dailyRate = type === "monthly" ? rate / calcMonthDays : type === "daily" ? rate : 0;
      const basePay = type === "piece" ? totalPcs * rate : days * dailyRate;
      const otRate = dailyRate > 0 ? dailyRate / calcOtHours : 0;
      const otPay = otHours * otRate;
      const wAdv = dAdv.filter((a) => a.workerId === w.id && a.date.startsWith(month));
      const advTotal = wAdv.reduce((s, a) => s + a.amount, 0);
      const net = basePay + otPay - advTotal;
      return { w, type, rate, otRate, days, hasManualDays, totalPcs, otHours, basePay, otPay, wAdv, advTotal, net };
    });
  }, [dWorkers, dAtt, dLogs, dAdv, dManual, dManualOt, dShift.endHour, calcOtHours, month, calcMonthDays]);

  const totalNet = rows.reduce((s, r) => s + r.net, 0);
  const totalAdv = rows.reduce((s, r) => s + r.advTotal, 0);

  const payableCount = useMemo(() => rows.filter((r) => r.days > 0 || r.totalPcs > 0 || r.net > 0).length, [rows]);
  const zeroCount = rows.length - payableCount;
  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...rows]
      .sort((a, b) => Number(b.days > 0 || b.totalPcs > 0 || b.net > 0) - Number(a.days > 0 || a.totalPcs > 0 || a.net > 0))
      .filter((r) => {
        const isPayable = r.days > 0 || r.totalPcs > 0 || r.net > 0;
        if (filterTab === "payable" && !isPayable) return false;
        if (filterTab === "zero" && isPayable) return false;
        return !q || r.w.name.toLowerCase().includes(q);
      });
  }, [rows, filterTab, query]);

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    const parsed = text.split(/\r?\n/).slice(1).map((line) => {
      const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim());
      const name = cols[0] || "";
      if (!name) return null;
      const clean = name.toLowerCase();
      const match = dWorkers.find((wk) => wk.name.trim().toLowerCase() === clean) ||
        dWorkers.find((wk) => wk.name.trim().toLowerCase().includes(clean) || clean.includes(wk.name.trim().toLowerCase()));
      return {
        name,
        rate: Number(cols[2]) || 0,
        days: Number(cols[3]) || 0,
        otHours: Number(cols[5]) || 0,
        advance: Number(cols[7]) || 0,
        target: match ? match.id : "__add__",
      };
    }).filter((r): r is ScannedRegisterRow => Boolean(r));
    if (parsed.length === 0) { setRegStatus("No valid rows in CSV"); return; }
    setScanMonth(month);
    setScanRows(parsed);
    setRegStatus(`Loaded ${parsed.length} rows from CSV — review & confirm`);
  };

  const hasMonthData = Object.keys(dManual[month] || {}).length > 0 || Object.keys(dManualOt[month] || {}).length > 0 || dAdv.some((a) => a.date.startsWith(month));

  const exportCsv = () => {
    const hdr = ["Worker", "Type", "Rate", "Days", "Base Pay", "OT Hours", "OT Pay", "Advance", "Net Payable"];
    const lines = rows.map((r) => [
      `"${r.w.name.replace(/"/g, '""')}"`, r.type, r.rate, r.days, Math.round(r.basePay), r.otHours, Math.round(r.otPay), Math.round(r.advTotal), Math.round(r.net),
    ].join(","));
    const blob = new Blob([[hdr.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `salary-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveWorkerRate = async (wId: string) => {
    const nextWorkers = dWorkers.map((w) =>
      w.id === wId ? { ...w, salaryType: sType, salaryRate: Math.max(0, Number(sRate) || 0), otRatePerHour: undefined } : w
    );
    const nextMonthDays = { ...(dManual[month] || {}) };
    if (sDays.trim() === "") delete nextMonthDays[wId];
    else nextMonthDays[wId] = Math.max(0, Math.min(31, Number(sDays) || 0));
    const nextMonthOt = { ...(dManualOt[month] || {}) };
    if (sOt.trim() === "") delete nextMonthOt[wId];
    else nextMonthOt[wId] = Math.max(0, Number(sOt) || 0);
    setWorkers(nextWorkers);
    setManualDaysByMonth({ ...dManual, [month]: nextMonthDays });
    setManualOtByMonth({ ...dManualOt, [month]: nextMonthOt });
    setRateEditId(null);
    await fetch("/api/supervisor-hourly", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workers: nextWorkers, manualDaysMonth: month, manualDays: nextMonthDays, manualOtMonth: month, manualOt: nextMonthOt }),
    });
  };

  const clearWorkerMonth = async (wId: string) => {
    const nextDays = { ...(dManual[month] || {}) };
    const nextOt = { ...(dManualOt[month] || {}) };
    delete nextDays[wId];
    delete nextOt[wId];
    const nextAdv = dAdv.filter((a) => !(a.workerId === wId && a.date.startsWith(month)));
    setManualDaysByMonth((p) => ({ ...p, [month]: nextDays }));
    setManualOtByMonth((p) => ({ ...p, [month]: nextOt }));
    setAdvances(nextAdv);
    await fetch("/api/supervisor-hourly", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ advances: nextAdv, manualDaysMonth: month, manualDays: nextDays, manualOtMonth: month, manualOt: nextOt }),
    });
  };

  const handleRegisterPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setScanningReg(true);
    setRegStatus("Reading register with AI...");
    try {
      const compressed = await compressRegisterPhoto(file);
      const resp = await fetch("/api/supervisor-ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: compressed, mode: "register", workerNames: dWorkers.map((w) => w.name) }),
      });
      const json = (await resp.json()) as {
        month?: string | null;
        entries?: { name: string; days: number; otHours?: number; rate?: number; advance?: number }[];
        error?: string;
      };
      if (!resp.ok || !Array.isArray(json.entries) || json.entries.length === 0) {
        setRegStatus(json.error || "Could not read register — try clearer photo");
        return;
      }
      const mapped: ScannedRegisterRow[] = json.entries.map((ent) => {
        const clean = ent.name.trim().toLowerCase();
        const match = dWorkers.find((wk) => wk.name.trim().toLowerCase() === clean) ||
          dWorkers.find((wk) => wk.name.trim().toLowerCase().includes(clean) || clean.includes(wk.name.trim().toLowerCase()));
        return {
          name: ent.name.trim(),
          days: ent.days || 0,
          otHours: ent.otHours || 0,
          rate: ent.rate || 0,
          advance: ent.advance || 0,
          target: match ? match.id : "__add__",
        };
      });
      setScanMonth(json.month || month);
      setScanRows(mapped);
      setRegStatus(`Found ${mapped.length} workers${json.month ? ` (${json.month})` : ""} — review & confirm`);
    } catch {
      setRegStatus("Register scan failed");
    } finally {
      setScanningReg(false);
    }
  };

  const applyScannedRows = async () => {
    if (!scanRows) return;
    const targetMonth = scanMonth || month;
    let nextWorkers = [...dWorkers];
    const nextDays = { ...(dManual[targetMonth] || {}) };
    const nextOt = { ...(dManualOt[targetMonth] || {}) };
    let nextAdv = [...dAdv];
    const advDateStr = `${targetMonth}-28`;

    scanRows.forEach((row, idx) => {
      if (row.target === "__skip__") return;
      let wId = row.target;
      if (wId === "__add__") {
        wId = `w_${Date.now().toString(36)}_${idx}`;
        nextWorkers.push({
          id: wId,
          name: row.name,
          primaryRole: "Operator",
          salaryType: "monthly",
          salaryRate: row.rate > 0 ? row.rate : undefined,
        });
      } else if (row.rate > 0) {
        nextWorkers = nextWorkers.map((w) => (w.id === wId ? { ...w, salaryType: w.salaryType || "monthly", salaryRate: row.rate } : w));
      }
      if (row.days > 0) nextDays[wId] = Math.min(31, row.days);
      if (row.otHours > 0) nextOt[wId] = row.otHours;
      nextAdv = nextAdv.filter((a) => !(a.workerId === wId && a.date.startsWith(targetMonth) && a.note === "Register"));
      if (row.advance > 0) {
        nextAdv.unshift({ id: `adv_${Date.now().toString(36)}_${idx}`, workerId: wId, date: advDateStr, amount: Math.round(row.advance), note: "Register" });
      }
    });

    setWorkers(nextWorkers);
    setManualDaysByMonth({ ...dManual, [targetMonth]: nextDays });
    setManualOtByMonth({ ...dManualOt, [targetMonth]: nextOt });
    setAdvances(nextAdv);
    setMonth(targetMonth);
    setScanRows(null);
    setRegStatus(`✓ Saved register for ${targetMonth}`);
    await fetch("/api/supervisor-hourly", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workers: nextWorkers, advances: nextAdv, manualDaysMonth: targetMonth, manualDays: nextDays, manualOtMonth: targetMonth, manualOt: nextOt }),
    });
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

  const clearMonthData = async () => {
    const nextAdv = dAdv.filter((a) => !a.date.startsWith(month));
    setAdvances(nextAdv);
    setManualDaysByMonth((p) => ({ ...p, [month]: {} }));
    setManualOtByMonth((p) => ({ ...p, [month]: {} }));
    setRegStatus(`Cleared ${month} data`);
    await fetch("/api/supervisor-hourly", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ advances: nextAdv, manualDaysMonth: month, manualDays: {}, manualOtMonth: month, manualOt: {} }),
    });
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
              <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight truncate">
                <span className="sm:hidden">Salary</span>
                <span className="hidden sm:inline">Worker Salary</span>
              </h1>
              <p className="text-[11px] font-semibold text-slate-500 truncate">OT &amp; Advance</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
            <button type="button" onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Previous Month" className="px-1 py-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors shrink-0">
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="px-0.5 py-1.5 bg-transparent text-[11px] sm:text-xs font-bold text-slate-700 outline-none w-[112px] sm:w-auto" />
            <button type="button" onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Next Month" className="px-1 py-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors shrink-0">
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <MobileMenu />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-500">
            {regStatus || "Auto Check-In / Paper Scan"}
          </span>
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
            <button type="button" onClick={() => setFixed30Basis((v) => !v)} title="Switch between 30-day fixed (8h/day) and actual calendar days" className={`px-2 py-1 rounded-xl border text-[11px] font-extrabold ${fixed30Basis ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-slate-50 border-slate-200 text-slate-700"}`}>
              {fixed30Basis ? "30d • 8h" : `${daysInMonth}d • ${shiftHours}h`}
            </button>
            <label className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-extrabold cursor-pointer ${scanningReg || dWorkers.length === 0 ? "opacity-50 pointer-events-none" : ""}`}>
              <input type="file" accept="image/*" disabled={scanningReg || dWorkers.length === 0} className="sr-only" onChange={handleRegisterPhoto} />
              {scanningReg ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
              <span>{scanningReg ? "Scanning..." : "Scan Register"}</span>
            </label>
            <input ref={csvImportRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={handleCsvImport} />
            <ActionMenu
              ariaLabel="Salary Sheet Actions"
              items={[
                ...(rows.length > 0 ? [{ label: "Export CSV", icon: <Download className="w-3.5 h-3.5" />, onClick: exportCsv }] : []),
                { label: "Import CSV", icon: <Upload className="w-3.5 h-3.5" />, onClick: () => csvImportRef.current?.click() },
                ...(hasMonthData ? [{ label: "Clear Month", icon: <Trash2 className="w-3.5 h-3.5" />, danger: true, confirmText: `Clear all Days, OT & Advances for ${month}?`, onClick: () => void clearMonthData() }] : []),
              ]}
            />
          </div>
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

        {rows.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search worker name..." className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-bold text-slate-800 outline-none focus:border-emerald-400" />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X className="w-3.5 h-3.5" /></button>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {([
                { id: "all", label: `All (${rows.length})` },
                { id: "payable", label: `Payable (${payableCount})` },
                { id: "zero", label: `0 Days (${zeroCount})` },
              ] as const).map((t) => (
                <button key={t.id} type="button" onClick={() => setFilterTab(t.id)} className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition-colors ${filterTab === t.id ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredRows.length === 0 ? (
          <p className="py-8 text-center text-xs font-bold text-slate-400">{loading ? "Loading salary sheet..." : rows.length === 0 ? "No workers added yet." : "No matching worker found."}</p>
        ) : (
          <div className="space-y-2">
            {filteredRows.map((r) => (
              <div key={r.w.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-black text-slate-900">{r.w.name}</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-extrabold">
                        {r.rate > 0 ? `${fmtInr(r.rate)}/${r.type === "monthly" ? "mo" : r.type === "daily" ? "day" : "pc"}` : "Set Rate"}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                      {r.type === "piece" ? `${r.totalPcs} pcs` : `${r.days} days${r.hasManualDays ? " (Manual)" : ""}`} • Base {fmtInr(r.basePay)}
                      {r.otHours > 0 && ` • OT ${r.otHours}h (${fmtInr(r.otPay)})`}
                      {r.advTotal > 0 && (
                        <>
                          {" • "}
                          <button type="button" onClick={() => setOpenAdvListId(openAdvListId === r.w.id ? null : r.w.id)} className="text-amber-700 font-extrabold underline decoration-dotted underline-offset-2">
                            Adv -{fmtInr(r.advTotal)} ({r.wAdv.length})
                          </button>
                        </>
                      )}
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
                      <ActionMenu
                        ariaLabel={`Actions for ${r.w.name}`}
                        items={[
                          {
                            label: "Edit",
                            icon: <Pencil className="w-3.5 h-3.5" />,
                            onClick: () => {
                              setRateEditId(r.w.id);
                              setSType(r.type);
                              setSRate(r.rate ? String(r.rate) : "");
                              setSDays(r.hasManualDays ? String(r.days) : "");
                              setSOt(typeof (dManualOt[month] || {})[r.w.id] === "number" ? String((dManualOt[month] || {})[r.w.id]) : "");
                            },
                          },
                          {
                            label: "Reset Month",
                            icon: <Trash2 className="w-3.5 h-3.5" />,
                            danger: true,
                            confirmText: `Reset ${r.w.name}'s Days, OT and Advance for ${month}?`,
                            onClick: () => void clearWorkerMonth(r.w.id),
                          },
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {rateEditId === r.w.id && (
                  <div className="p-2.5 rounded-xl bg-white border border-blue-200 grid grid-cols-2 sm:flex sm:items-end gap-2">
                    <label className="flex flex-col gap-0.5 text-[10px] font-extrabold text-slate-500">
                      Type
                      <select value={sType} onChange={(e) => setSType(e.target.value as "monthly" | "daily" | "piece")} className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 bg-white">
                        <option value="monthly">Monthly</option>
                        <option value="daily">Daily</option>
                        <option value="piece">Per Pc</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] font-extrabold text-slate-500">
                      Rate (₹)
                      <input type="number" step="any" value={sRate} onChange={(e) => setSRate(e.target.value)} placeholder="0" className="w-full sm:w-24 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-800" />
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] font-extrabold text-slate-500">
                      Days
                      <input type="number" step="0.5" value={sDays} onChange={(e) => setSDays(e.target.value)} placeholder="Auto" className="w-full sm:w-20 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-800" />
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] font-extrabold text-slate-500">
                      OT (hrs)
                      <input type="number" step="0.5" value={sOt} onChange={(e) => setSOt(e.target.value)} placeholder="0" className="w-full sm:w-20 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-800" />
                    </label>
                    <button type="button" onClick={() => saveWorkerRate(r.w.id)} className="col-span-2 sm:col-span-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shrink-0">Save</button>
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

                {r.wAdv.length > 0 && (openAdvListId === r.w.id || advOpenId === r.w.id) && (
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

      {scanRows && (
        <ModalPortal>
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4" onClick={() => setScanRows(null)}>
            <div onClick={(e) => e.stopPropagation()} className="w-full h-full sm:h-auto sm:max-w-2xl sm:max-h-[92vh] bg-white rounded-none sm:rounded-2xl border-0 sm:border sm:border-slate-200 shadow-2xl flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-slate-900">Confirm Register Scan ({scanRows.length})</h2>
                  <p className="text-[11px] font-semibold text-slate-500">Map to existing worker or + Add New</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input type="month" value={scanMonth} onChange={(e) => setScanMonth(e.target.value)} className="px-2 py-1 rounded-xl border border-violet-200 bg-violet-50 text-xs font-extrabold text-violet-900" />
                  <button type="button" onClick={() => setScanRows(null)} className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"><X className="w-4 h-4" /></button>
                </div>
              </div>
              <div className="p-3 overflow-y-auto space-y-2">
                {scanRows.map((row, i) => (
                  <div key={`${row.name}-${i}`} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-slate-900 truncate">{row.name}</span>
                      <span className="text-[11px] font-bold text-slate-600 shrink-0">
                        {row.days}d{row.otHours > 0 ? ` • ${row.otHours}h OT` : ""}{row.rate > 0 ? ` • ${fmtInr(row.rate)}` : ""}{row.advance > 0 ? ` • Adv ${fmtInr(row.advance)}` : ""}
                      </span>
                    </div>
                    <select
                      value={row.target}
                      onChange={(e) => setScanRows((prev) => prev ? prev.map((r, idx) => (idx === i ? { ...r, target: e.target.value } : r)) : prev)}
                      className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-extrabold ${row.target === "__add__" ? "bg-emerald-50 border-emerald-300 text-emerald-900" : row.target === "__skip__" ? "bg-slate-100 border-slate-200 text-slate-500" : "bg-blue-50 border-blue-200 text-blue-900"
                        }`}
                    >
                      <option value="__add__">+ Add New Worker (&quot;{row.name}&quot;)</option>
                      {dWorkers.map((w) => (
                        <option key={w.id} value={w.id}>✓ Map to: {w.name}</option>
                      ))}
                      <option value="__skip__">✕ Skip this row</option>
                    </select>
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 border-t border-slate-100 flex justify-end gap-2">
                <button type="button" onClick={() => setScanRows(null)} className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-extrabold text-slate-700">Cancel</button>
                <button type="button" onClick={applyScannedRows} className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">Apply &amp; Save All</button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
