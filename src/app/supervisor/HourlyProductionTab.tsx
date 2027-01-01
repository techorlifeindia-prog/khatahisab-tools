// [TL-SUP-F-CM: Supervisor Hourly Machine & Worker Log Tab]
"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useLocalPref } from "@/lib/useLocalPref";
import {
  BarChart3,
  Bell,
  BellOff,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  Loader2,
  MessageCircle,
  Pencil,
  QrCode,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import ActionMenu from "@/components/ActionMenu";
import MachineQrSetupModal from "./MachineQrSetupModal";
import QrScannerModal from "./QrScannerModal";
import { compressDisplayPhoto, getTargetTone, playAlarmChime } from "./hourlyHelpers";
import type { ProductionOrder } from "@/app/cable-calculator/dataCableMath";
import type {
  FactoryMachine,
  FactoryMould,
  FactoryShift,
  FactoryWorker,
  HourlyProductionLog,
  ProductionStage,
  WorkerAttendanceEntry,
} from "@/app/api/supervisor-hourly/route";

const DEFAULT_SHIFT: FactoryShift = { startHour: 9, lunchHour: 13, endHour: 18 };

function BorderField({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative pt-1.5 ${className}`}>
      <span className="absolute top-0 left-2.5 px-1 bg-white text-[10px] font-semibold text-slate-500 leading-none z-10">
        {label}
      </span>
      {children}
    </div>
  );
}

interface Props {
  orders: ProductionOrder[];
  onOrdersSynced: (nextOrders: ProductionOrder[]) => void;
  initialWorkerId?: string;
}

const HOURLY_CACHE_KEY = "kh_sup_hourly_cache_v1";
const emptySubscribe = () => () => {};

interface HourlyCachePayload {
  machines: FactoryMachine[];
  workers: FactoryWorker[];
  stages: ProductionStage[];
  logs: HourlyProductionLog[];
}

function readHourlyCache(): HourlyCachePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(HOURLY_CACHE_KEY);
    return raw ? (JSON.parse(raw) as HourlyCachePayload) : null;
  } catch {
    return null;
  }
}

export default function HourlyProductionTab({ orders, onOrdersSynced, initialWorkerId }: Props) {
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const cached = useMemo(() => (hydrated ? readHourlyCache() : null), [hydrated]);
  const [machines, setMachines] = useState<FactoryMachine[]>([]);
  const [workers, setWorkers] = useState<FactoryWorker[]>([]);
  const [moulds, setMoulds] = useState<FactoryMould[]>([]);
  const [stages, setStages] = useState<ProductionStage[]>([]);
  const [shift, setShift] = useState<FactoryShift>(DEFAULT_SHIFT);
  const [attendanceByDate, setAttendanceByDate] = useState<Record<string, WorkerAttendanceEntry[]>>({});
  const [logs, setLogs] = useState<HourlyProductionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Entry form state
  const [machineId, setMachineId] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [mouldId, setMouldId] = useState("");
  const [orderId, setOrderId] = useState("");
  const [prevCounter, setPrevCounter] = useState("");
  const [currCounter, setCurrCounter] = useState("");
  const [qtyInput, setQtyInput] = useState("");
  const [qtyUnit, setQtyUnit] = useState<"shots" | "pcs">("shots");
  const [rejectPcs, setRejectPcs] = useState("0");
  const [rejectType, setRejectType] = useState<"scrap" | "rework">("scrap");
  const [reworkMode, setReworkMode] = useState(false);
  const [reworkStage, setReworkStage] = useState("");
  const [hoursCount, setHoursCount] = useState(1);
  const [isOt, setIsOt] = useState(false);
  const [hourSlot, setHourSlot] = useState(() => `${String(Math.max(DEFAULT_SHIFT.startHour, new Date().getHours())).padStart(2, "0")}:00`);
  const [proofImage, setProofImage] = useState("");
  const [ocrStatus, setOcrStatus] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Alarm & Wake Lock state (zero-flicker persisted prefs)
  const [alarmPref, setAlarmPref] = useLocalPref("kh_sup_alarm_on", "0");
  const alarmOn = alarmPref === "1";
  const [alarmDue, setAlarmDue] = useState(false);
  const [intervalPref, setIntervalPref] = useLocalPref("kh_sup_alarm_min", "60");
  const intervalMin = intervalPref === "120" ? 120 : 60;

  // Modals & Form visibility (zero-flicker persisted prefs)
  const [setupPref, setSetupPref] = useLocalPref("kh_sup_setup_open", "0");
  const setupOpen = setupPref === "1";
  const [scannerOpen, setScannerOpen] = useState(false);
  const [previewImg, setPreviewImg] = useState("");
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [expandedWorkers, setExpandedWorkers] = useState<Record<string, boolean>>({});
  const [formPref, setFormPref] = useLocalPref("kh_sup_show_form", "1");
  const showForm = formPref !== "0";
  const [filterDate, setFilterDate] = useState(() => new Date().toISOString().slice(0, 10));

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // [TL-SUP-F-CM-02: Load Machines, Workers & Logs]
  useEffect(() => {
    let cancelled = false;
    fetch("/api/supervisor-hourly")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            machines?: FactoryMachine[];
            workers?: FactoryWorker[];
            moulds?: FactoryMould[];
            stages?: ProductionStage[];
            shift?: FactoryShift;
            attendanceByDate?: Record<string, WorkerAttendanceEntry[]>;
            logs?: HourlyProductionLog[];
          } | null
        ) => {
          if (cancelled || !data) return;
          const mList = Array.isArray(data.machines) ? data.machines : [];
          const wList = Array.isArray(data.workers) ? data.workers : [];
          const dList = Array.isArray(data.moulds) ? data.moulds : [];
          const sList = Array.isArray(data.stages) ? data.stages : [];
          const lList = Array.isArray(data.logs) ? data.logs : [];
          setMachines(mList);
          setWorkers(wList);
          setMoulds(dList);
          if (Array.isArray(data.stages)) setStages(sList);
          if (data.shift) setShift(data.shift);
          if (data.attendanceByDate) setAttendanceByDate(data.attendanceByDate);
          setLogs(lList);
          try {
            window.sessionStorage.setItem(
              HOURLY_CACHE_KEY,
              JSON.stringify({ machines: mList, workers: wList, stages: sList, logs: lList })
            );
          } catch {
            // ignore storage quota errors
          }
          if (mList[0]) {
            setMachineId(mList[0].id);
            if (!initialWorkerId && mList[0].activeWorkerId) setWorkerId(mList[0].activeWorkerId);
            if (mList[0].activeMouldId) setMouldId(mList[0].activeMouldId);
            const today = new Date().toISOString().slice(0, 10);
            const hasTodayLog = (Array.isArray(data.logs) ? data.logs : []).some(
              (l) => l.date === today && l.machineId === mList[0].id
            );
            if (hasTodayLog && typeof mList[0].lastCounter === "number") {
              setPrevCounter(String(mList[0].lastCounter));
            }
          }
          if (initialWorkerId && wList.some((w) => w.id === initialWorkerId)) {
            setWorkerId(initialWorkerId);
          } else if (wList[0]) {
            setWorkerId((prev) => prev || wList[0].id);
          }
        }
      )
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialWorkerId]);

  // [TL-SUP-F-CM-03: Hourly Alarm Timer + Screen Wake Lock]
  useEffect(() => {
    if (!alarmOn) return;
    let wakeLock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    nav.wakeLock?.request("screen").then((wl) => { wakeLock = wl; }).catch(() => {});
    const timer = window.setInterval(() => {
      setAlarmDue(true);
      setFormPref("1");
      playAlarmChime();
    }, intervalMin * 60 * 1000);
    return () => {
      window.clearInterval(timer);
      wakeLock?.release().catch(() => {});
    };
  }, [alarmOn, intervalMin, setFormPref]);

  const activeMachine = useMemo(
    () => machines.find((m) => m.id === machineId),
    [machines, machineId]
  );
  const isMouldingMachine = /mold|mould|dai|die/i.test(
    `${activeMachine?.name || ""} ${activeMachine?.stage || ""}`
  );
  const activeMould = useMemo(
    () => (isMouldingMachine ? moulds.find((d) => d.id === mouldId) : undefined),
    [moulds, mouldId, isMouldingMachine]
  );
  const effectiveCavity = activeMould?.cavity || activeMachine?.cavity || 1;
  const effectiveShotsTarget = activeMachine?.targetPerHour || 180;
  const effectiveHourSlot =
    !editingLogId && Number(hourSlot.slice(0, 2)) < shift.startHour
      ? `${String(shift.startHour).padStart(2, "0")}:00`
      : hourSlot;
  const plannedSlots = useMemo(() => {
    if (editingLogId || reworkMode || hoursCount <= 1) return [effectiveHourSlot];
    const slots: string[] = [];
    let hr = Number(effectiveHourSlot.slice(0, 2));
    while (slots.length < hoursCount && hr <= 23) {
      if (slots.length > 0 && shift.lunchHour !== null && hr === shift.lunchHour) {
        hr += 1;
        continue;
      }
      slots.push(`${String(hr).padStart(2, "0")}:00`);
      hr += 1;
    }
    return slots.length > 0 ? slots : [effectiveHourSlot];
  }, [editingLogId, reworkMode, hoursCount, effectiveHourSlot, shift.lunchHour]);
  const effectiveTarget = effectiveShotsTarget * effectiveCavity;
  const isShotsMode = effectiveCavity > 1 && qtyUnit === "shots";
  const resolvedQtyPcs = Math.max(0, (Number(qtyInput) || 0) * (isShotsMode ? effectiveCavity : 1));

  const selectMachine = useCallback((m: FactoryMachine) => {
    setMachineId(m.id);
    if (m.activeWorkerId) setWorkerId(m.activeWorkerId);
    const isMold = /mold|mould|dai|die/i.test(`${m.name} ${m.stage}`);
    setMouldId(isMold ? m.activeMouldId || "" : "");
    const hasTodayLog = logs.some((l) => l.date === filterDate && l.machineId === m.id);
    setPrevCounter(hasTodayLog && typeof m.lastCounter === "number" ? String(m.lastCounter) : "");
    setCurrCounter("");
  }, [logs, filterDate]);

  const startNextEntry = (opts: { machineId?: string; workerId: string; mouldId?: string; orderId?: string; currCounter?: number; lastHour?: string; forceHourSlot?: string }) => {
    const m = machines.find((x) => x.id === opts.machineId) || activeMachine;
    if (m) {
      setMachineId(m.id);
      const isMold = /mold|mould|dai|die/i.test(`${m.name} ${m.stage}`);
      setMouldId(isMold ? opts.mouldId || m.activeMouldId || "" : "");
      const prev = typeof opts.currCounter === "number" ? opts.currCounter : m.lastCounter;
      setPrevCounter(typeof prev === "number" ? String(prev) : "");
    }
    const nowHr = new Date().getHours();
    if (opts.forceHourSlot) {
      setHoursCount(1);
      setHourSlot(opts.forceHourSlot);
      setIsOt(Number(opts.forceHourSlot.slice(0, 2)) > shift.endHour);
    } else if (opts.lastHour) {
      const lastHr = Number(opts.lastHour.slice(0, 2));
      let nextHr = Number.isFinite(lastHr) ? lastHr + 1 : nowHr;
      if (shift.lunchHour !== null && nextHr === shift.lunchHour) nextHr += 1;
      nextHr = Math.min(23, Math.max(shift.startHour, nextHr));
      setHoursCount(1);
      setHourSlot(`${String(nextHr).padStart(2, "0")}:00`);
      setIsOt(nextHr > shift.endHour);
    } else {
      const clampedHr = Math.max(shift.startHour, nowHr);
      setHoursCount(1);
      setHourSlot(`${String(clampedHr).padStart(2, "0")}:00`);
      setIsOt(clampedHr > shift.endHour);
    }
    setWorkerId(opts.workerId);
    if (opts.orderId !== undefined) setOrderId(opts.orderId);
    setCurrCounter("");
    setQtyInput("");
    setQtyUnit("shots");
    setRejectPcs("0");
    setRejectType("scrap");
    setProofImage("");
    setOcrStatus("");
    setFormPref("1");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // [TL-SUP-F-CM-04: Camera QR Scanner Lifecycle]
  const applyQrPayload = useCallback(
    (raw: string) => {
      if (raw.startsWith("KH-M:")) {
        const id = raw.slice(5);
        const found = machines.find((m) => m.id === id);
        if (found) {
          selectMachine(found);
          setToastMsg(`Machine selected: ${found.name}`);
          setScannerOpen(false);
          return true;
        }
      }
      if (raw.startsWith("KH-W:")) {
        const id = raw.slice(5);
        const found = workers.find((w) => w.id === id);
        if (found) {
          setWorkerId(found.id);
          setToastMsg(`Worker selected: ${found.name}`);
          setScannerOpen(false);
          return true;
        }
      }
      if (raw.startsWith("KH-D:")) {
        const id = raw.slice(5);
        const found = moulds.find((d) => d.id === id);
        if (found) {
          setMouldId(found.id);
          setToastMsg(`Mould selected: ${found.name} (${found.cavity}x)`);
          setScannerOpen(false);
          return true;
        }
      }
      return false;
    },
    [machines, workers, moulds, selectMachine]
  );

  // [TL-SUP-F-CM-05: Molding Display Photo AI Auto-Read]
  const handleCounterChange = (nextCurr: string, nextPrev = prevCounter, cavOverride?: number) => {
    setCurrCounter(nextCurr);
    const c = Number(nextCurr);
    const p = Number(nextPrev);
    const cav = cavOverride || effectiveCavity;
    if (Number.isFinite(c) && Number.isFinite(p) && c > p) {
      const shots = c - p;
      setQtyInput(cav > 1 && qtyUnit === "shots" ? String(shots) : String(shots * cav));
    }
  };

  const handleDisplayPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setOcrStatus("Reading counter display...");
    try {
      const compressed = await compressDisplayPhoto(file);
      setProofImage(compressed);
      const res = await fetch("/api/supervisor-ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: compressed }),
      });
      const data = (await res.json()) as {
        counter?: number | null;
        latestSlot?: string | null;
        latestSlotQty?: number | null;
        screenDate?: string | null;
        confidence?: string;
      };
      if (data.screenDate && data.screenDate !== filterDate) {
        setCurrCounter("");
        setQtyInput("");
        setProofImage("");
        setOcrStatus(`⚠️ Old photo (${data.screenDate})! Please take today's (${filterDate}) display photo.`);
        return;
      }
      if (typeof data.counter === "number") {
        handleCounterChange(String(data.counter));
        const cav = effectiveCavity;
        if (!prevCounter && typeof data.latestSlotQty === "number" && data.latestSlotQty > 0) {
          setQtyInput(cav > 1 && qtyUnit === "shots" ? String(data.latestSlotQty) : String(data.latestSlotQty * cav));
        }
        const slotNote =
          data.latestSlot && typeof data.latestSlotQty === "number"
            ? ` • Slot ${data.latestSlot}: ${data.latestSlotQty} shots`
            : "";
        setOcrStatus(`AI read Total: ${data.counter}${slotNote} (${data.confidence || "ok"}) — verify & save`);
      } else {
        setOcrStatus("Photo attached — enter counter or Qty manually.");
      }
    } catch {
      setOcrStatus("Photo read failed — enter Qty manually.");
    }
  };

  const startEditLog = (l: HourlyProductionLog) => {
    setEditingLogId(l.id);
    setMachineId(l.machineId);
    setWorkerId(l.workerId);
    setMouldId(l.mouldId || "");
    setOrderId(l.orderId || "");
    setHourSlot(l.hourSlot);
    setHoursCount(1);
    setPrevCounter(typeof l.prevCounter === "number" ? String(l.prevCounter) : "");
    setCurrCounter(typeof l.currCounter === "number" ? String(l.currCounter) : "");
    const logCav = l.cavity || 1;
    if (logCav > 1 && l.qtyPcs % logCav === 0) {
      setQtyUnit("shots");
      setQtyInput(String(l.qtyPcs / logCav));
    } else {
      setQtyUnit("pcs");
      setQtyInput(String(l.qtyPcs));
    }
    setRejectPcs(String(l.rejectPcs || 0));
    setRejectType(l.rejectType === "rework" ? "rework" : "scrap");
    setReworkMode(Boolean(l.isRework));
    if (l.isRework && l.stage) setReworkStage(l.stage);
    setIsOt(Boolean(l.isOt));
    setProofImage(l.proofImage || "");
    setOcrStatus("");
    setFormPref("1");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // [TL-SUP-F-CM-06: Save Hourly Entry & Setup]
  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = reworkMode ? Math.max(0, Number(qtyInput) || 0) : resolvedQtyPcs;
    const rej = Math.max(0, Number(rejectPcs) || 0);
    if ((!reworkMode && !machineId) || !workerId || (reworkMode ? qty + rej <= 0 : qty <= 0)) {
      setToastMsg(reworkMode ? "Select Worker & enter Fixed OK or Scrap (>0)" : "Select Machine, Worker & valid Qty (>0)");
      return;
    }
    setSaving(true);
    try {
      const linkedOrder = orders.find((o) => o.id === orderId);
      const targetStage = reworkMode ? reworkStage || stages[0]?.name || "Production" : activeMachine?.stage;
      const res = await fetch("/api/supervisor-hourly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingLogId || undefined,
          machineId: reworkMode ? "rework" : machineId,
          workerId,
          mouldId: reworkMode ? undefined : activeMould?.id,
          mouldName: reworkMode ? undefined : activeMould?.name,
          stage: targetStage,
          isRework: reworkMode,
          orderId: linkedOrder?.id,
          orderLabel: linkedOrder ? `${linkedOrder.customerName} • ${linkedOrder.cableTitle}` : undefined,
          prevCounter: reworkMode ? undefined : prevCounter ? Number(prevCounter) : undefined,
          currCounter: reworkMode ? undefined : currCounter ? Number(currCounter) : undefined,
          hourSlot: effectiveHourSlot,
          cavity: reworkMode ? 1 : effectiveCavity,
          targetPcs: reworkMode ? 0 : effectiveTarget * hoursCount,
          qtyPcs: qty,
          rejectPcs: rej,
          rejectType: rej > 0 ? (reworkMode ? "scrap" : rejectType) : undefined,
          isOt: reworkMode ? false : isOt,
          splitSlots: plannedSlots.length > 1 ? plannedSlots : undefined,
          proofImage: proofImage || undefined,
        }),
      });
      const data = (await res.json()) as {
        machines?: FactoryMachine[];
        logs?: HourlyProductionLog[];
        attendanceByDate?: Record<string, WorkerAttendanceEntry[]>;
        orders?: ProductionOrder[];
        erpSynced?: { productName: string; qty: number; type: "add" | "subtract" };
      };
      if (res.ok) {
        if (Array.isArray(data.machines)) setMachines(data.machines);
        if (Array.isArray(data.logs)) setLogs(data.logs);
        if (data.attendanceByDate) setAttendanceByDate(data.attendanceByDate);
        if (Array.isArray(data.orders)) onOrdersSynced(data.orders);
        if (currCounter) setPrevCounter(currCounter);
        setCurrCounter("");
        setQtyInput("");
        setQtyUnit("shots");
        setRejectPcs("0");
        setRejectType("scrap");
        setHoursCount(1);
        setIsOt(false);
        setHourSlot(`${String(Math.max(shift.startHour, new Date().getHours())).padStart(2, "0")}:00`);
        setProofImage("");
        setOcrStatus("");
        setAlarmDue(false);
        const erpNote = data.erpSynced
          ? ` • ERP ${data.erpSynced.type === "add" ? "+" : "-"}${data.erpSynced.qty} ${data.erpSynced.productName}`
          : "";
        setToastMsg((editingLogId ? "Entry updated!" : "Hourly entry saved!") + erpNote);
        setEditingLogId(null);
        setFormPref("0");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSetup = async (
    nextM: FactoryMachine[],
    nextW: FactoryWorker[],
    nextD: FactoryMould[],
    nextShift?: FactoryShift,
    nextStages?: ProductionStage[]
  ) => {
    const res = await fetch("/api/supervisor-hourly", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        machines: nextM,
        workers: nextW,
        moulds: nextD,
        shift: nextShift || shift,
        stages: nextStages ?? stages,
      }),
    });
    if (res.ok) {
      setMachines(nextM);
      setWorkers(nextW);
      setMoulds(nextD);
      if (nextShift) setShift(nextShift);
      if (nextStages) setStages(nextStages);
      if (!machineId && nextM[0]) setMachineId(nextM[0].id);
      if (!workerId && nextW[0]) setWorkerId(nextW[0].id);
    }
  };

  const handleDeleteLog = async (id: string) => {
    const res = await fetch(`/api/supervisor-hourly?logId=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = (await res.json()) as { logs?: HourlyProductionLog[] };
      if (Array.isArray(data.logs)) setLogs(data.logs);
    }
  };

  const displayLogs = useMemo(() => (loading && logs.length === 0 && cached ? cached.logs : logs), [loading, logs, cached]);
  const displayMachines = useMemo(() => (loading && machines.length === 0 && cached ? cached.machines : machines), [loading, machines, cached]);
  const displayStages = useMemo(() => (loading && stages.length === 0 && cached ? cached.stages : stages), [loading, stages, cached]);

  const dayLogs = useMemo(() => displayLogs.filter((l) => l.date === filterDate), [displayLogs, filterDate]);
  const isEntryOt = (l: HourlyProductionLog) => Boolean(l.isOt) || Number(l.hourSlot.slice(0, 2)) > shift.endHour;
  const totalDayPcs = dayLogs.reduce((s, l) => s + l.qtyPcs, 0);
  const totalDayOtPcs = dayLogs.reduce((s, l) => s + (isEntryOt(l) ? l.qtyPcs : 0), 0);
  const totalDayReject = dayLogs.reduce((s, l) => s + l.rejectPcs, 0);
  const workerTotals = useMemo(() => {
    const map = new Map<string, { workerId: string; name: string; pcs: number; otPcs: number; target: number; rej: number; logs: HourlyProductionLog[] }>();
    dayLogs.forEach((l) => {
      const cur = map.get(l.workerId) || { workerId: l.workerId, name: l.workerName, pcs: 0, otPcs: 0, target: 0, rej: 0, logs: [] };
      cur.pcs += l.qtyPcs;
      if (Boolean(l.isOt) || Number(l.hourSlot.slice(0, 2)) > shift.endHour) cur.otPcs += l.qtyPcs;
      cur.target += l.targetPcs || 0;
      cur.rej += l.rejectPcs;
      cur.logs.push(l);
      map.set(l.workerId, cur);
    });
    return Array.from(map.values())
      .map((g) => ({
        ...g,
        logs: [...g.logs].sort((a, b) => b.hourSlot.localeCompare(a.hourSlot) || b.createdAt.localeCompare(a.createdAt)),
      }))
      .sort((a, b) => b.pcs - a.pcs);
  }, [dayLogs, shift.endHour]);
  const hourlyChart = useMemo(() => {
    const map = new Map<string, { hour: string; pcs: number; target: number; rej: number }>();
    dayLogs.forEach((l) => {
      const cur = map.get(l.hourSlot) || { hour: l.hourSlot, pcs: 0, target: 0, rej: 0 };
      cur.pcs += l.qtyPcs;
      cur.target += l.targetPcs || 0;
      cur.rej += l.rejectPcs || 0;
      map.set(l.hourSlot, cur);
    });
    return Array.from(map.values()).sort((a, b) => a.hour.localeCompare(b.hour));
  }, [dayLogs]);
  const activeOrders = useMemo(() => orders.filter((o) => o.status !== "completed"), [orders]);
  const stageStockMap = useMemo(() => {
    const ready: Record<string, number> = {};
    const consumed: Record<string, number> = {};
    dayLogs.forEach((l) => {
      const st = l.stage || displayMachines.find((m) => m.id === l.machineId)?.stage;
      if (!st) return;
      ready[st] = (ready[st] || 0) + l.qtyPcs;
      if (!l.isRework) {
        consumed[st] = (consumed[st] || 0) + l.qtyPcs + (l.rejectPcs || 0);
      }
    });
    const stock: Record<string, number> = {};
    displayStages.forEach((st, idx) => {
      const nextSt = displayStages[idx + 1];
      stock[st.name] = nextSt
        ? Math.max(0, (ready[st.name] || 0) - (consumed[nextSt.name] || 0))
        : ready[st.name] || 0;
    });
    return stock;
  }, [dayLogs, displayMachines, displayStages]);
  const reworkPool = useMemo(() => {
    const added = dayLogs.filter((l) => l.rejectType === "rework").reduce((s, l) => s + (l.rejectPcs || 0), 0);
    const handled = dayLogs.filter((l) => l.isRework).reduce((s, l) => s + l.qtyPcs + (l.rejectPcs || 0), 0);
    return Math.max(0, added - handled);
  }, [dayLogs]);
  const reportStats = useMemo(() => {
    const totalTarget = dayLogs.reduce((s, l) => s + (l.targetPcs || 0), 0);
    const efficiencyPct = totalTarget > 0 ? Math.round((totalDayPcs / totalTarget) * 100) : 0;
    const rejDenom = totalDayPcs + totalDayReject;
    const rejectPct = rejDenom > 0 ? ((totalDayReject / rejDenom) * 100).toFixed(1) : "0.0";
    const topWorker = workerTotals.length > 0 ? [...workerTotals].sort((a, b) => b.pcs - a.pcs)[0] : null;
    const stMap = new Map<string, { name: string; pcs: number; rej: number; target: number }>();
    const ordMap = new Map<string, { id: string; label: string; pcs: number; rej: number }>();
    dayLogs.forEach((l) => {
      const stName = l.stage || machines.find((m) => m.id === l.machineId)?.stage || "Production";
      const stCur = stMap.get(stName) || { name: stName, pcs: 0, rej: 0, target: 0 };
      stCur.pcs += l.qtyPcs;
      stCur.rej += l.rejectPcs || 0;
      stCur.target += l.targetPcs || 0;
      stMap.set(stName, stCur);
      if (l.orderId) {
        const oCur = ordMap.get(l.orderId) || { id: l.orderId, label: l.orderLabel || l.orderId, pcs: 0, rej: 0 };
        oCur.pcs += l.qtyPcs;
        oCur.rej += l.rejectPcs || 0;
        ordMap.set(l.orderId, oCur);
      }
    });
    const stageOrder = new Map(stages.map((s, idx) => [s.name, idx]));
    const stageRows = Array.from(stMap.values()).sort(
      (a, b) => (stageOrder.get(a.name) ?? 999) - (stageOrder.get(b.name) ?? 999)
    );
    return {
      totalTarget,
      efficiencyPct,
      rejectPct,
      topWorker,
      stageRows,
      orderRows: Array.from(ordMap.values()),
    };
  }, [dayLogs, workerTotals, totalDayPcs, totalDayReject, machines, stages]);
  const nowDate = new Date(nowMs);
  const nowTotalMins = nowDate.getHours() * 60 + nowDate.getMinutes();
  const isTodaySelected = filterDate === nowDate.toISOString().slice(0, 10);
  const todayAttendance = useMemo(() => attendanceByDate[filterDate] || [], [attendanceByDate, filterDate]);
  const idleWorkers = useMemo(() => {
    const activeWorkerIds = new Set(dayLogs.map((l) => l.workerId));
    return todayAttendance
      .filter((a) => !activeWorkerIds.has(a.workerId) && !a.assignedMachineId)
      .map((a) => ({
        ...a,
        name: workers.find((w) => w.id === a.workerId)?.name || a.workerId,
      }));
  }, [todayAttendance, dayLogs, workers]);

  const shareDailyReport = () => {
    const lines = [
      `*DAILY PRODUCTION REPORT (${filterDate})*`,
      `• Shift: ${String(shift.startHour).padStart(2, "0")}:00–${String(shift.endHour).padStart(2, "0")}:00`,
      `• Total Ready: *${totalDayPcs.toLocaleString("en-IN")} pcs*${reportStats.totalTarget > 0 ? ` (${reportStats.efficiencyPct}% eff.)` : ""}${totalDayOtPcs > 0 ? ` | OT: ${totalDayOtPcs}` : ""}`,
      `• Reject: ${totalDayReject} (${reportStats.rejectPct}%)${reworkPool > 0 ? ` | Rework Pending: ${reworkPool}` : ""}`,
      ...(reportStats.stageRows.length > 0
        ? [
            "",
            "*Stage-Wise Summary:*",
            ...reportStats.stageRows.map((s) => {
              const stk = stageStockMap[s.name];
              return `• ${s.name}: ${s.pcs} pcs${s.rej > 0 ? ` (Rej: ${s.rej})` : ""}${typeof stk === "number" ? ` • Stock: ${stk}` : ""}`;
            }),
          ]
        : []),
      ...(reportStats.orderRows.length > 0
        ? [
            "",
            "*Order-Wise Work:*",
            ...reportStats.orderRows.map((o) => `• ${o.label}: +${o.pcs} pcs${o.rej > 0 ? ` (Rej: ${o.rej})` : ""}`),
          ]
        : []),
      "",
      "*Worker Summary:*",
      ...workerTotals.map((w) => {
        const pct = w.target > 0 ? ` (${Math.round((w.pcs / w.target) * 100)}%)` : "";
        return `• ${w.name}: ${w.pcs}${w.target > 0 ? `/${w.target}` : " pcs"}${pct}`;
      }),
      "",
      "*Hourly Breakdown:*",
      ...hourlyChart.map((h) => `• ${h.hour}: ${h.pcs}${h.target > 0 ? `/${h.target}` : " pcs"}`),
    ];
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-3">
      {/* Top Controls: Single Compact Row */}
      <div className="flex items-center justify-between gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-1.5 overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !alarmOn;
              setAlarmPref(next ? "1" : "0");
              setAlarmDue(false);
              if (next) playAlarmChime();
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
              alarmOn ? "bg-emerald-600 text-white" : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            {alarmOn ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
            <span>{alarmOn ? "Alarm ON" : "Alarm OFF"}</span>
          </button>
          <select
            value={intervalMin}
            onChange={(e) => setIntervalPref(e.target.value)}
            className="px-1.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700"
            aria-label="Alarm interval"
          >
            <option value={30}>30m</option>
            <option value={60}>1h</option>
            <option value={120}>2h</option>
            <option value={240}>4h</option>
            <option value={480}>8h</option>
            <option value={720}>12h</option>
          </select>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setReworkMode(false);
              setFormPref(showForm && !reworkMode ? "0" : "1");
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
              showForm && !reworkMode ? "bg-slate-200 text-slate-800" : "bg-emerald-600 text-white"
            }`}
          >
            <span>{showForm && !reworkMode ? "Hide Form" : "+ Entry"}</span>
          </button>
          <button
            type="button"
            onClick={() => { setFormPref("1"); setScannerOpen(true); }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold"
          >
            <QrCode className="w-3 h-3" />
            <span>Scan</span>
          </button>
        </div>
      </div>

      {isTodaySelected && idleWorkers.length > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5 text-xs font-extrabold text-amber-900">
          <div className="flex items-center justify-between gap-2">
            <span>⚠️ Idle Worker Alert ({idleWorkers.length} present, no work allotted yet):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {idleWorkers.map((iw) => (
              <button
                key={iw.workerId}
                type="button"
                onClick={() => {
                  setReworkMode(false);
                  setWorkerId(iw.workerId);
                  setFormPref("1");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-[11px] font-extrabold text-amber-900"
              >
                + Assign {iw.name} (In {iw.inTime})
              </button>
            ))}
          </div>
        </div>
      )}

      {alarmDue && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5 text-xs font-extrabold text-amber-900">
          <div className="flex items-center justify-between gap-2">
            <span>⏰ Hourly Entry Due! Tap worker for next hour:</span>
            <button type="button" onClick={() => setAlarmDue(false)} className="px-2 py-0.5 rounded-lg bg-amber-200 text-amber-900 text-[11px]">
              Dismiss
            </button>
          </div>
          {workers.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {workers.map((w) => {
                const lastLog = dayLogs.find((l) => l.workerId === w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() =>
                      startNextEntry({
                        workerId: w.id,
                        machineId: lastLog?.machineId,
                        mouldId: lastLog?.mouldId,
                        orderId: lastLog?.orderId || "",
                        currCounter: lastLog?.currCounter,
                        lastHour: lastLog?.hourSlot,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-[11px] font-extrabold text-amber-900"
                  >
                    + {w.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {toastMsg && (
        <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-800 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> {toastMsg}</span>
          <button type="button" onClick={() => setToastMsg("")}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Quick 5-Second Entry Form (Collapsible, no flicker while loading) */}
      {!loading && showForm && <form onSubmit={handleSaveLog} className="rounded-2xl border border-slate-200 p-2.5 space-y-2 bg-white">
        {reworkMode && (
          <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 flex items-center justify-between gap-2">
            <span>🔧 Rework / Repair Entry — Pool Pending: <strong>{reworkPool} pcs</strong></span>
            <button type="button" onClick={() => setReworkMode(false)} className="text-amber-700 underline text-[10px]">
              Normal Mode
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          {reworkMode ? (
            <BorderField label="1. Return to Stage">
              <select
                value={reworkStage || stages[0]?.name || "Production"}
                onChange={(e) => setReworkStage(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-slate-900 outline-none"
              >
                {stages.length === 0 ? (
                  <option value="Production">Production (General)</option>
                ) : (
                  stages.map((st, idx) => (
                    <option key={st.id} value={st.name}>
                      {idx + 1}. {st.name}
                    </option>
                  ))
                )}
              </select>
            </BorderField>
          ) : (
            <BorderField label="1. Machine">
              <select
                value={machineId}
                onChange={(e) => {
                  const found = machines.find((m) => m.id === e.target.value);
                  if (found) selectMachine(found);
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
              >
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </BorderField>
          )}
          <BorderField label={workers.length === 0 ? "2. Worker (+ Add in Setup)" : "2. Worker"}>
            <select
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-blue-600"
            >
              {workers.length === 0 ? (
                <option value="">No workers</option>
              ) : (
                workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))
              )}
            </select>
          </BorderField>
        </div>

        {!reworkMode && isMouldingMachine && moulds.length > 0 && (
          <BorderField label={`3. Mould / Die (${effectiveCavity}x • ${effectiveTarget}/hr)`}>
            <select
              value={mouldId}
              onChange={(e) => {
                const nextId = e.target.value;
                setMouldId(nextId);
                const nextMould = moulds.find((d) => d.id === nextId);
                const nextCav = nextMould?.cavity || activeMachine?.cavity || 1;
                if (currCounter) handleCounterChange(currCounter, prevCounter, nextCav);
              }}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-amber-600"
            >
              <option value="">
                Machine Default ({activeMachine?.cavity || 1}x • {(activeMachine?.cavity || 1) * (activeMachine?.targetPerHour || 180)} pcs/hr)
              </option>
              {moulds.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.cavity}x • {d.cavity * effectiveShotsTarget} pcs/hr)
                </option>
              ))}
            </select>
          </BorderField>
        )}

        {/* Row 1: Counter Inputs + AI Display Photo */}
        {!reworkMode && (
          <div className="grid grid-cols-3 gap-2">
          <BorderField label="Prev Counter">
            <input
              type="text"
              inputMode="numeric"
              value={prevCounter}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "");
                setPrevCounter(v);
                handleCounterChange(currCounter, v);
              }}
              placeholder="Optional"
              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-normal outline-none focus:border-slate-900"
            />
          </BorderField>
          <BorderField label="Curr Counter">
            <input
              type="text"
              inputMode="numeric"
              value={currCounter}
              onChange={(e) => handleCounterChange(e.target.value.replace(/\D/g, ""))}
              placeholder="Photo / Type"
              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-normal outline-none focus:border-slate-900"
            />
          </BorderField>
          <div className="flex">
            <input ref={fileInputRef} type="file" accept="image/*" capture="environment" onChange={handleDisplayPhoto} className="hidden" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-xs font-semibold text-violet-700"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <Sparkles className="w-3 h-3 shrink-0" />
              <span className="truncate">AI Photo</span>
            </button>
          </div>
        </div>
        )}

        {/* Row 2: Shots / Ready Pcs + Reject + Hour Slot */}
        <div className="grid grid-cols-3 gap-2">
          <BorderField
            label={
              reworkMode
                ? "Fixed / OK Pcs *"
                : effectiveCavity > 1
                  ? isShotsMode
                    ? resolvedQtyPcs > 0
                      ? `Shots = ${resolvedQtyPcs} pcs`
                      : `Shots (×${effectiveCavity}) *`
                    : `Ready Pcs (${effectiveCavity}x) *`
                  : "Ready Pcs *"
            }
          >
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value.replace(/\D/g, ""))}
                placeholder={!reworkMode && isShotsMode ? "e.g. 150" : "e.g. 450"}
                className={`w-full px-2.5 py-2 rounded-xl border border-blue-300 bg-blue-50/30 text-xs font-normal text-slate-900 outline-none focus:border-blue-600 ${
                  !reworkMode && effectiveCavity > 1 ? "pr-12" : ""
                }`}
              />
              {!reworkMode && effectiveCavity > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextUnit = isShotsMode ? "pcs" : "shots";
                    const num = Number(qtyInput) || 0;
                    if (num > 0) {
                      setQtyInput(
                        nextUnit === "pcs"
                          ? String(num * effectiveCavity)
                          : String(Math.round(num / effectiveCavity))
                      );
                    }
                    setQtyUnit(nextUnit);
                  }}
                  title="Switch between Shots and Ready Pcs"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-blue-100 hover:bg-blue-200 text-[10px] font-semibold text-blue-800"
                >
                  {isShotsMode ? "Shots" : "Pcs"}
                </button>
              )}
            </div>
          </BorderField>
          <BorderField label={reworkMode ? "Final Scrap" : "Reject"}>
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={rejectPcs}
                onChange={(e) => setRejectPcs(e.target.value.replace(/\D/g, ""))}
                className={`w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-red-600 outline-none focus:border-red-500 ${
                  !reworkMode && Number(rejectPcs) > 0 ? "pr-14" : ""
                }`}
              />
              {!reworkMode && Number(rejectPcs) > 0 && (
                <button
                  type="button"
                  onClick={() => setRejectType((t) => (t === "scrap" ? "rework" : "scrap"))}
                  title="Toggle Scrap vs Rework"
                  className={`absolute right-1.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                    rejectType === "rework"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {rejectType === "rework" ? "Rework" : "Scrap"}
                </button>
              )}
            </div>
          </BorderField>
          <BorderField label="Slot">
            <select
              value={effectiveHourSlot}
              onChange={(e) => {
                const nextSlot = e.target.value;
                setHourSlot(nextSlot);
                setIsOt(Number(nextSlot.slice(0, 2)) > shift.endHour);
              }}
              className="w-full px-2 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 outline-none"
              title="Hour Slot"
            >
              {Array.from(
                { length: Math.max(1, Math.max(shift.endHour, new Date().getHours()) - shift.startHour + 1) },
                (_, i) => {
                  const hr = shift.startHour + i;
                  const h = `${String(hr).padStart(2, "0")}:00`;
                  return <option key={h} value={h}>{h}{hr === shift.lunchHour ? " (Lunch)" : ""}</option>;
                }
              )}
            </select>
          </BorderField>
        </div>

        {/* Row 3: Hours + OT + Order Link + Save */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={hoursCount}
            onChange={(e) => setHoursCount(Number(e.target.value))}
            className="px-2 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
            title="Hours covered (auto-multiplies target)"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>
                {n === 8 ? `Full (${effectiveTarget * n})` : `${n}h (${effectiveTarget * n})`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setIsOt((v) => !v)}
            className={`px-2.5 py-2 rounded-xl border text-xs font-bold transition ${
              isOt ? "bg-amber-500 text-white border-amber-500" : "bg-white text-slate-600 border-slate-200"
            }`}
            title="Mark as Overtime (OT)"
          >
            OT
          </button>

          <select
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            className="flex-1 min-w-[140px] px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
          >
            <option value="">No Order Link (General Stock)</option>
            {activeOrders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.customerName} • {o.cableTitle}{o.color ? ` (${o.color})` : ""} — {o.readyPcs || 0}/{o.qtyPcs}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={
              saving ||
              !workerId ||
              (reworkMode
                ? (Number(qtyInput) || 0) + (Number(rejectPcs) || 0) <= 0
                : !machineId || !(resolvedQtyPcs > 0))
            }
            className={`px-4 py-2 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black transition ${
              reworkMode ? "bg-amber-600 hover:bg-amber-700" : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {saving ? "Saving..." : editingLogId ? "Update Entry" : reworkMode ? "Save Rework" : "Save Entry"}
          </button>
          {editingLogId && (
            <button
              type="button"
              onClick={() => {
                setEditingLogId(null);
                setQtyInput("");
                setQtyUnit("shots");
                setCurrCounter("");
                setProofImage("");
              }}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700"
            >
              Cancel
            </button>
          )}
        </div>

        {plannedSlots.length > 1 && (
          <div className="px-2.5 py-1 rounded-lg bg-emerald-50/80 border border-emerald-200 text-[11px] font-semibold text-emerald-800 flex flex-wrap items-center justify-between gap-1">
            <span>
              Auto-split ({plannedSlots.length} slots): <strong>{plannedSlots[0]} → {plannedSlots[plannedSlots.length - 1]}</strong>
            </span>
            {resolvedQtyPcs > 0 && (
              <span>~{Math.round(resolvedQtyPcs / plannedSlots.length).toLocaleString("en-IN")} pcs/hr</span>
            )}
          </div>
        )}

        {orderId && stages.length > 0 && activeMachine?.stage && (() => {
          const stIdx = stages.findIndex((s) => s.name === activeMachine.stage);
          const linked = orders.find((o) => o.id === orderId);
          if (stIdx === -1 || !linked) return null;
          const curDone = linked.stageProgress?.[activeMachine.stage] || 0;
          const prevStage = stIdx > 0 ? stages[stIdx - 1] : null;
          const prevDone = prevStage ? linked.stageProgress?.[prevStage.name] || 0 : linked.qtyPcs;
          const wipAvail = Math.max(0, prevDone - curDone);
          return (
            <div className="px-2.5 py-1 rounded-lg bg-blue-50/80 border border-blue-200 text-[11px] font-semibold text-blue-800 flex flex-wrap items-center justify-between gap-1">
              <span>
                Stage {stIdx + 1}/{stages.length}: <strong>{activeMachine.stage}</strong>
                {stIdx === stages.length - 1 ? " (Final → Order Ready)" : ""}
              </span>
              <span>
                {prevStage ? `From ${prevStage.name}: ${prevDone}` : `Target: ${linked.qtyPcs}`} • Done: {curDone} • WIP Ready: <strong>{wipAvail}</strong>
              </span>
            </div>
          );
        })()}

        {(ocrStatus || proofImage) && (
          <div className="flex items-center gap-2 text-[11px] font-bold text-violet-700 bg-violet-50 px-2.5 py-1.5 rounded-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {proofImage && <img src={proofImage} alt="Display proof" className="w-8 h-8 rounded object-cover border border-violet-200" />}
            <span>{ocrStatus || "Display photo attached"}</span>
          </div>
        )}
      </form>}

      {/* Summary & Daily Logs */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 ${loading ? "animate-pulse" : ""}`}>
            {loading && <Loader2 className="w-3 h-3 animate-spin" />}
            Today: {totalDayPcs.toLocaleString("en-IN")} pcs
          </span>
          {totalDayOtPcs > 0 && (
            <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
              OT: {totalDayOtPcs.toLocaleString("en-IN")}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !(reworkMode && showForm);
              setReworkMode(next);
              if (next) {
                setFormPref("1");
                if (!reworkStage && stages[0]) setReworkStage(stages[0].name);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            title="Open Rework / Repair entry"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border transition whitespace-nowrap ${
              reworkMode && showForm
                ? "bg-amber-500 text-white border-amber-500"
                : "bg-red-50 hover:bg-red-100 text-red-700 border-red-200"
            }`}
          >
            <span className={loading ? "animate-pulse" : ""}>Reject: {totalDayReject}</span>
            <span className="opacity-40">•</span>
            <Wrench className="w-3 h-3" />
            <span>Rework{reworkPool > 0 ? ` (${reworkPool})` : ""}</span>
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          {dayLogs.length > 0 && (
            <button
              type="button"
              onClick={() => setShowReport((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-extrabold transition ${
                showReport ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Report</span>
            </button>
          )}
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
          />
        </div>
      </div>

      {showReport && hourlyChart.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-slate-800">Smart Factory Report ({filterDate})</span>
            <button
              type="button"
              onClick={shareDailyReport}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold"
            >
              <MessageCircle className="w-3 h-3" />
              <span>WhatsApp Report</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {[
              {
                label: "Efficiency",
                val: reportStats.totalTarget > 0 ? `${reportStats.efficiencyPct}%` : `${totalDayPcs} pcs`,
                cls: "bg-blue-50 border-blue-200 text-blue-800",
              },
              {
                label: "Reject",
                val: `${totalDayReject} (${reportStats.rejectPct}%)`,
                cls: totalDayReject > 0 ? "bg-red-50 border-red-200 text-red-700" : "bg-slate-50 border-slate-200 text-slate-700",
              },
              {
                label: "Rework Pool",
                val: `${reworkPool} pcs`,
                cls: reworkPool > 0 ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-slate-50 border-slate-200 text-slate-700",
              },
              {
                label: "Top Worker",
                val: reportStats.topWorker ? `${reportStats.topWorker.name} (${reportStats.topWorker.pcs})` : "—",
                cls: "bg-emerald-50 border-emerald-200 text-emerald-800",
              },
            ].map((k) => (
              <div key={k.label} className={`px-2.5 py-1.5 rounded-xl border ${k.cls}`}>
                <div className="text-[10px] font-bold opacity-75">{k.label}</div>
                <div className="text-xs font-black truncate">{k.val}</div>
              </div>
            ))}
          </div>

          {reportStats.stageRows.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-extrabold text-slate-500 uppercase">Stage-Wise Output</div>
              <div className="flex flex-wrap gap-1.5">
                {reportStats.stageRows.map((s) => {
                  const stk = stageStockMap[s.name];
                  return (
                    <span
                      key={s.name}
                      className="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-800"
                    >
                      {s.name}: <strong>{s.pcs}</strong>
                      {s.rej > 0 && <span className="text-red-600"> ({s.rej} Rej)</span>}
                      {typeof stk === "number" && <span className="text-blue-700"> • Stock {stk}</span>}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {reportStats.orderRows.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-extrabold text-slate-500 uppercase">Order-Wise Work</div>
              <div className="flex flex-wrap gap-1.5">
                {reportStats.orderRows.map((o) => (
                  <span
                    key={o.id}
                    className="px-2 py-1 rounded-lg bg-blue-50/70 border border-blue-200 text-[11px] font-bold text-blue-900"
                  >
                    {o.label}: <strong>+{o.pcs}</strong>
                    {o.rej > 0 && <span className="text-red-600"> ({o.rej} Rej)</span>}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[10px] font-extrabold text-slate-500 uppercase">Hourly Output</div>
            {hourlyChart.map((h) => {
              const pct = h.target > 0 ? Math.min(100, Math.round((h.pcs / h.target) * 100)) : 100;
              const tone = getTargetTone(h.target > 0 ? pct : null);
              const rejPct = h.pcs + h.rej > 0 ? Math.round((h.rej / (h.pcs + h.rej)) * 100) : 0;
              return (
                <div key={h.hour} className="flex items-center gap-2 text-[11px]">
                  <span className="w-11 font-mono font-bold text-slate-600 shrink-0">{h.hour}</span>
                  <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${Math.max(4, pct)}%` }} />
                  </div>
                  <span className={`text-right font-extrabold shrink-0 ${tone.text}`}>
                    {h.pcs}{h.target > 0 ? `/${h.target}` : ""}
                    {h.rej > 0 && (
                      <span className={`ml-1.5 ${rejPct > 5 ? "text-red-600" : "text-amber-700"}`}>
                        • Rej {h.rej} ({rejPct}%)
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {loading && workerTotals.length === 0 ? (
        <div className="space-y-2">
          {[1, 2, 3].map((n) => (
            <div key={n} className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2 animate-pulse">
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-36 rounded bg-slate-200" />
                <div className="h-2.5 w-48 rounded bg-slate-200/80" />
              </div>
              <div className="h-5 w-16 rounded-lg bg-slate-200 shrink-0" />
            </div>
          ))}
        </div>
      ) : workerTotals.length === 0 ? (
        <div className="py-6 text-center text-xs font-normal text-slate-400 border border-dashed border-slate-200 rounded-2xl">
          No hourly entries for {filterDate} yet.
        </div>
      ) : (
        <div className="space-y-2">
          {workerTotals.map((wg) => {
            const pct = wg.target > 0 ? Math.min(100, Math.round((wg.pcs / wg.target) * 100)) : null;
            const tone = getTargetTone(pct);
            const isOpen = Boolean(expandedWorkers[wg.workerId]);
            const latest = wg.logs[0];
            return (
              <div key={wg.workerId} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div
                  onClick={() => setExpandedWorkers((prev) => ({ ...prev, [wg.workerId]: !prev[wg.workerId] }))}
                  className="px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50/80"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isOpen ? <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 truncate">
                        {wg.name} <span className="text-slate-400 font-bold">({wg.logs.length})</span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 truncate">
                        Last: {latest.hourSlot} • {latest.machineName}
                        {(() => {
                          const stName = latest.stage || machines.find((m) => m.id === latest.machineId)?.stage;
                          const stIdx = stName ? stages.findIndex((s) => s.name === stName) : -1;
                          if (stIdx === -1 || !stName) return null;
                          const stQty = stageStockMap[stName] ?? 0;
                          const isFinal = stIdx === stages.length - 1;
                          return (
                            <span className="ml-1.5 text-blue-700 font-extrabold">
                              • {isFinal ? `Packed: ${stQty}` : `Stock: ${stQty}`}
                            </span>
                          );
                        })()}
                        {wg.otPcs > 0 && (
                          <span className="ml-1.5 text-amber-700 font-extrabold">• OT: {wg.otPcs}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className={`text-xs font-black ${tone.text} ${loading ? "animate-pulse" : ""}`}>
                        {loading && <Loader2 className="w-3 h-3 animate-spin inline mr-1 text-blue-500" />}
                        {wg.pcs.toLocaleString("en-IN")}{wg.target > 0 ? `/${wg.target.toLocaleString("en-IN")} (${pct}%)` : " pcs"}
                      </div>
                      {wg.rej > 0 && <div className="text-[10px] font-bold text-red-600">Rej: {wg.rej}</div>}
                    </div>
                    {isTodaySelected && (() => {
                      const lastHr = Number(latest.hourSlot.slice(0, 2));
                      let nextHr = Number.isFinite(lastHr) ? lastHr + 1 : shift.startHour;
                      if (shift.lunchHour !== null && nextHr === shift.lunchHour) nextHr += 1;
                      const isOtNext = nextHr > shift.endHour;
                      const nextSlotLabel = `${String(Math.min(23, nextHr)).padStart(2, "0")}:00`;
                      const minsLeft = Math.max(0, nextHr * 60 - nowTotalMins);
                      const isDue = !isOtNext && minsLeft === 0;
                      const waitLabel = minsLeft >= 60 ? `${Math.floor(minsLeft / 60)}h ${minsLeft % 60}m` : `${minsLeft}m`;
                      return (
                        <button
                          type="button"
                          disabled={!isOtNext && !isDue}
                          onClick={(e) => {
                            e.stopPropagation();
                            startNextEntry({
                              machineId: latest.machineId,
                              workerId: latest.workerId,
                              mouldId: latest.mouldId,
                              orderId: latest.orderId || "",
                              currCounter: latest.currCounter,
                              lastHour: latest.hourSlot,
                            });
                          }}
                          title={isOtNext ? "Add Overtime entry" : isDue ? `Entry due for ${nextSlotLabel}` : `Unlocks at ${nextSlotLabel}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition ${
                            isOtNext
                              ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200"
                              : isDue
                                ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                                : "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                          }`}
                        >
                          {isDue && (
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                            </span>
                          )}
                          <span>
                            {isOtNext ? "+ OT" : isDue ? `+ ${nextSlotLabel}` : `⏳ ${nextSlotLabel} (${waitLabel})`}
                          </span>
                        </button>
                      );
                    })()}
                  </div>
                </div>
                {pct !== null && (
                  <div className="h-1 bg-slate-100 w-full">
                    <div className={`h-full ${tone.bar}`} style={{ width: `${Math.max(3, pct)}%` }} />
                  </div>
                )}
                {isOpen && (
                  <div className="border-t border-slate-100 bg-slate-50/70 divide-y divide-slate-100">
                    {wg.logs.map((l, idx) => {
                      const lPct = l.targetPcs ? Math.min(100, Math.round((l.qtyPcs / l.targetPcs) * 100)) : null;
                      const lTone = getTargetTone(lPct);
                      const prevLog = wg.logs[idx + 1];
                      const currHr = Number(l.hourSlot.slice(0, 2));
                      const prevHr = prevLog ? Number(prevLog.hourSlot.slice(0, 2)) : null;
                      const includesLunch =
                        prevHr !== null &&
                        shift.lunchHour !== null &&
                        shift.lunchHour > prevHr &&
                        shift.lunchHour < currHr;
                      const rawGap = prevHr !== null && currHr - prevHr > 1 ? currHr - prevHr - 1 : 0;
                      const gapHrs = includesLunch ? Math.max(0, rawGap - 1) : rawGap;
                      const firstMissedHr =
                        prevHr !== null && prevHr + 1 === shift.lunchHour ? prevHr + 2 : (prevHr ?? 0) + 1;
                      const gapStart = `${String(firstMissedHr).padStart(2, "0")}:00`;
                      const gapEnd = `${String(currHr - 1).padStart(2, "0")}:00`;
                      return (
                        <div key={l.id} className={isEntryOt(l) ? "bg-amber-50/70" : ""}>
                          <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 truncate">
                                {l.hourSlot} • {l.machineName}{l.mouldName ? ` (${l.mouldName})` : ""}
                                {isEntryOt(l) && (
                                  <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-200 text-amber-900 text-[9px] font-black">
                                    OT
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {typeof l.currCounter === "number" ? `Counter ${l.prevCounter ?? 0}→${l.currCounter} • ` : ""}
                                {l.orderLabel || "General Production"}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className={`font-black ${lTone.text}`}>
                                +{l.qtyPcs}{l.targetPcs ? `/${l.targetPcs} (${lPct}%)` : " pcs"}
                              </span>
                              {l.proofImage && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewImg(l.proofImage || "")}
                                  className="p-1 rounded-lg bg-violet-50 text-violet-700 hover:bg-violet-100"
                                  title="View Display Photo"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <ActionMenu
                                ariaLabel={`${l.hourSlot} log actions`}
                                items={[
                                  {
                                    label: "Edit",
                                    icon: <Pencil className="w-3.5 h-3.5" />,
                                    onClick: () => startEditLog(l),
                                  },
                                  {
                                    label: "Delete",
                                    icon: <Trash2 className="w-3.5 h-3.5" />,
                                    danger: true,
                                    confirmText: `Delete ${l.hourSlot} (${l.qtyPcs} pcs) entry?`,
                                    onClick: () => handleDeleteLog(l.id),
                                  },
                                ]}
                              />
                            </div>
                          </div>
                          {gapHrs > 0 && prevLog && (
                            <div className="px-3 py-1 bg-amber-50/90 border-t border-amber-100 flex items-center justify-between gap-2 text-[10px] font-extrabold text-amber-800">
                              <span>
                                ⚠️ Missed: {gapStart}{gapHrs > 1 ? `–${gapEnd}` : ""} ({gapHrs}h)
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  startNextEntry({
                                    machineId: prevLog.machineId,
                                    workerId: l.workerId,
                                    mouldId: prevLog.mouldId,
                                    orderId: prevLog.orderId || "",
                                    currCounter: prevLog.currCounter,
                                    forceHourSlot: gapStart,
                                  })
                                }
                                className="px-2 py-0.5 rounded bg-amber-200 hover:bg-amber-300 text-amber-950"
                              >
                                + Fill {gapStart}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <MachineQrSetupModal
        open={setupOpen}
        machines={machines}
        workers={workers}
        moulds={moulds}
        stages={stages}
        shift={shift}
        onSaveSetup={handleSaveSetup}
        onClose={() => setSetupPref("0")}
      />

      <QrScannerModal
        open={scannerOpen}
        machines={machines}
        workers={workers}
        moulds={moulds}
        onScan={applyQrPayload}
        onClose={() => setScannerOpen(false)}
      />

      {previewImg && (
        <ModalPortal>
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/75 p-4" onClick={() => setPreviewImg("")}>
            <div onClick={(e) => e.stopPropagation()} className="max-w-md w-full bg-white rounded-2xl p-2 space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewImg} alt="Machine display proof" className="w-full rounded-xl" />
              <button type="button" onClick={() => setPreviewImg("")} className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold">
                Close
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
