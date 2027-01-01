// [TL-ATTEND-F-PG: Factory Staff Attendance & Face Check-In Page]
"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, Loader2, Plus, Users, Wrench } from "lucide-react";
import LiveCameraModal from "@/components/LiveCameraModal";
import ModalPortal from "@/components/ModalPortal";
import ConfirmDialog from "@/components/ConfirmDialog";
import { PageBackButton } from "@/components/PageBackButton";
import { MobileMenu } from "@/components/MobileMenu";
import { matchWorkerFace128D } from "@/lib/faceBiometric";
import type {
  FactoryWorker,
  HourlyProductionLog,
  WorkerAttendanceEntry,
} from "@/app/api/supervisor-hourly/route";

function playBiometricTone(freqs: number[], dur = 0.14, type: OscillatorType = "triangle") {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") void ctx.resume();
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.65, ctx.currentTime + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.1);
      osc.stop(ctx.currentTime + i * 0.1 + dur);
    });
  } catch {
    // Ignore audio context restriction
  }
}

function calcDutyDuration(inTime: string, outTime: string): string {
  const [ih, im] = inTime.split(":").map(Number);
  const [oh, om] = outTime.split(":").map(Number);
  const diff = Math.max(0, oh * 60 + om - (ih * 60 + im));
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function minsSince(inTime: string): number {
  const [ih, im] = inTime.split(":").map(Number);
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() - (ih * 60 + im);
}

const ATT_CACHE_KEY = "kh_att_cache_v1";
const emptySubscribe = () => () => { };

interface AttCachePayload {
  workers: FactoryWorker[];
  logs: HourlyProductionLog[];
  attendanceByDate: Record<string, WorkerAttendanceEntry[]>;
}

function readAttCache(): AttCachePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ATT_CACHE_KEY);
    return raw ? (JSON.parse(raw) as AttCachePayload) : null;
  } catch {
    return null;
  }
}

export default function AttendancePage() {
  const router = useRouter();
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const cached = useMemo(() => (hydrated ? readAttCache() : null), [hydrated]);
  const [workers, setWorkers] = useState<FactoryWorker[]>([]);
  const [logs, setLogs] = useState<HourlyProductionLog[]>([]);
  const [attendanceByDate, setAttendanceByDate] = useState<Record<string, WorkerAttendanceEntry[]>>({});
  const [filterDate, setFilterDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [faceChecking, setFaceChecking] = useState(false);
  const [faceCamOpen, setFaceCamOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [confirmWorker, setConfirmWorker] = useState<{ id: string; name: string; isPresent: boolean } | null>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/supervisor-hourly")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            workers?: FactoryWorker[];
            logs?: HourlyProductionLog[];
            attendanceByDate?: Record<string, WorkerAttendanceEntry[]>;
          } | null
        ) => {
          if (cancelled || !data) return;
          const wList = Array.isArray(data.workers) ? data.workers : [];
          const lList = Array.isArray(data.logs) ? data.logs : [];
          const aMap = data.attendanceByDate || {};
          setWorkers(wList);
          if (wList.some((w) => Boolean(w.facePhoto))) setFaceCamOpen(true);
          setLogs(lList);
          if (data.attendanceByDate) setAttendanceByDate(aMap);
          try {
            window.sessionStorage.setItem(ATT_CACHE_KEY, JSON.stringify({ workers: wList, logs: lList, attendanceByDate: aMap }));
          } catch { /* ignore quota errors */ }
        }
      )
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const displayWorkers = useMemo(() => (loading && workers.length === 0 && cached ? cached.workers : workers), [loading, workers, cached]);
  const displayLogs = useMemo(() => (loading && logs.length === 0 && cached ? cached.logs : logs), [loading, logs, cached]);
  const displayAtt = useMemo(() => (loading && Object.keys(attendanceByDate).length === 0 && cached ? cached.attendanceByDate : attendanceByDate), [loading, attendanceByDate, cached]);

  const dayAtt = useMemo(() => displayAtt[filterDate] || [], [displayAtt, filterDate]);
  const dayLogs = useMemo(() => displayLogs.filter((l) => l.date === filterDate), [displayLogs, filterDate]);

  const saveDayAttendance = async (nextAtt: WorkerAttendanceEntry[]) => {
    setAttendanceByDate((prev) => ({ ...prev, [filterDate]: nextAtt }));
    await fetch("/api/supervisor-hourly", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attendanceDate: filterDate, attendance: nextAtt }),
    });
  };

  const nowTimeStr = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  };

  const toggleAttendance = async (wId: string) => {
    const exists = dayAtt.find((a) => a.workerId === wId);
    const nextAtt = exists
      ? dayAtt.filter((a) => a.workerId !== wId)
      : [...dayAtt, { workerId: wId, inTime: nowTimeStr() }];
    await saveDayAttendance(nextAtt);
  };

  const markCheckOut = async (wId: string) => {
    const out = nowTimeStr();
    const nextAtt = dayAtt.map((a) => (a.workerId === wId ? { ...a, outTime: out } : a));
    await saveDayAttendance(nextAtt);
    return out;
  };

  const handleFaceCapture = async (capturedPhoto: string) => {
    setFaceChecking(true);
    try {
      const data = await matchWorkerFace128D(capturedPhoto, displayWorkers);
      if (!data.matchedWorkerId) {
        playBiometricTone([260, 195], 0.18, "sawtooth");
        setToastMsg(data.error || "Face not matched — tap worker manually");
        return;
      }
      const wName = data.matchedWorkerName || "Worker";
      const existing = dayAtt.find((a) => a.workerId === data.matchedWorkerId);
      if (!existing) {
        const inT = nowTimeStr();
        await saveDayAttendance([...dayAtt, { workerId: data.matchedWorkerId, inTime: inT }]);
        playBiometricTone([880, 1174, 1568], 0.14, "triangle");
        setToastMsg(`✓ Check-In: ${wName} (${inT})`);
        return;
      }
      if (existing.outTime) {
        playBiometricTone([988, 1318], 0.12, "triangle");
        setToastMsg(`✓ Already Out: ${wName} (${existing.inTime} → ${existing.outTime})`);
        return;
      }
      if (minsSince(existing.inTime) >= 15) {
        const outT = await markCheckOut(data.matchedWorkerId);
        playBiometricTone([880, 1174, 1568], 0.14, "triangle");
        setToastMsg(`✓ Check-Out: ${wName} (${outT} • ${calcDutyDuration(existing.inTime, outT)})`);
        return;
      }
      playBiometricTone([988, 1318], 0.12, "triangle");
      setToastMsg(`✓ Already In: ${wName} (${existing.inTime})`);
    } catch {
      playBiometricTone([260, 195], 0.18, "sawtooth");
      setToastMsg("Face check-in failed — tap worker manually");
    } finally {
      setFaceChecking(false);
    }
  };

  const presentCount = dayAtt.length;
  const idleCount = dayAtt.filter(
    (a) => !a.outTime && !a.assignedMachineId && !dayLogs.some((l) => l.workerId === a.workerId)
  ).length;

  return (
    <div className="max-w-4xl mx-auto px-0 sm:px-4 pt-0 pb-24 space-y-3">
      {/* Header */}
      <div className="sticky top-0 z-30 -mx-[2px] sm:mx-0 px-2 sm:px-0 py-2.5 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/70 md:static md:mx-0 md:px-0 md:pt-4 md:pb-0 md:bg-transparent md:border-0 md:backdrop-blur-none flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <PageBackButton href="/" ariaLabel="Back to Home" />
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center text-white shadow-xs shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight truncate">Staff Attendance</h1>
              <p className="text-[11px] font-semibold text-slate-500 truncate">1-Tap &amp; Face Check-In</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="px-1.5 sm:px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px] sm:text-xs font-bold text-slate-700"
          />
          <MobileMenu />
        </div>
      </div>

      {toastMsg && (
        <ModalPortal>
          <div
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-[150] max-w-[92vw] px-4 py-2.5 rounded-2xl shadow-xl border text-xs font-extrabold flex items-center gap-2 ${toastMsg.startsWith("✓")
              ? "bg-emerald-600 border-emerald-500 text-white"
              : "bg-red-600 border-red-500 text-white"
              }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        </ModalPortal>
      )}

      {/* Action Bar + KPIs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold">
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 ${loading ? "animate-pulse" : ""}`}>
              {loading && <Loader2 className="w-3 h-3 animate-spin" />}
              Present: {presentCount}/{displayWorkers.length}
            </span>
            {idleCount > 0 && (
              <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
                ⚠️ Idle: {idleCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                try { window.localStorage.setItem("kh_sup_setup_tab", "workers"); } catch { /* ignore */ }
                router.push("/settings?setup=1");
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Worker</span>
            </button>
            <button
              type="button"
              disabled={faceChecking || displayWorkers.length === 0}
              onClick={() => setFaceCamOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{faceChecking ? "Matching..." : "Face Scan"}</span>
            </button>
          </div>
        </div>

        {loading && displayWorkers.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 animate-pulse">
                <div className="space-y-1.5 flex-1"><div className="h-3.5 w-28 rounded bg-slate-200" /><div className="h-2.5 w-20 rounded bg-slate-200/80" /></div>
                <div className="h-6 w-14 rounded-lg bg-slate-200 shrink-0" />
              </div>
            ))}
          </div>
        ) : displayWorkers.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-xs font-bold text-slate-500">No workers added yet.</p>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Add Workers in Settings</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {displayWorkers.map((w) => {
              const att = dayAtt.find((a) => a.workerId === w.id);
              const wLog = dayLogs.find((l) => l.workerId === w.id);
              const isWorking = Boolean(wLog || att?.assignedMachineId);
              return (
                <div
                  key={w.id}
                  onClick={() => setConfirmWorker({ id: w.id, name: w.name, isPresent: Boolean(att) })}
                  className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition ${att
                    ? isWorking
                      ? "bg-emerald-50/70 border-emerald-200"
                      : "bg-amber-50 border-amber-300"
                    : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                    }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900 truncate">
                      {att ? (isWorking ? "✓ " : "⚠️ ") : ""}
                      {w.name}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 truncate">
                      {att
                        ? att.outTime
                          ? `In: ${att.inTime} → Out: ${att.outTime} (${calcDutyDuration(att.inTime, att.outTime)})`
                          : isWorking
                            ? `In: ${att.inTime} • ${wLog?.machineName || "Assigned"}`
                            : `In: ${att.inTime} • Idle (No work allotted)`
                        : "Tap to mark Present"}
                    </div>
                  </div>
                  {att && att.outTime ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-800 text-white shrink-0">
                      {calcDutyDuration(att.inTime, att.outTime)}
                    </span>
                  ) : att && !isWorking ? (
                    <Link
                      href={`/live?workerId=${encodeURIComponent(w.id)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-extrabold shrink-0"
                    >
                      Assign →
                    </Link>
                  ) : att ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        markCheckOut(w.id);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-extrabold shrink-0"
                    >
                      Out
                    </button>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-200 text-slate-600 shrink-0">
                      Absent
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmWorker)}
        title={confirmWorker?.isPresent ? "Mark Absent?" : "Mark Present?"}
        message={confirmWorker ? `${confirmWorker.isPresent ? "Remove" : "Mark"} ${confirmWorker.name}'s attendance for ${filterDate}?` : ""}
        confirmLabel={confirmWorker?.isPresent ? "Mark Absent" : "Mark Present"}
        variant={confirmWorker?.isPresent ? "danger" : "success"}
        onConfirm={() => {
          if (confirmWorker) void toggleAttendance(confirmWorker.id);
          setConfirmWorker(null);
        }}
        onCancel={() => setConfirmWorker(null)}
      />

      <LiveCameraModal
        open={faceCamOpen}
        title="Biometric Face Scan"
        facingMode="user"
        autoCaptureMs={700}
        keepOpen
        busy={faceChecking}
        onCapture={handleFaceCapture}
        onClose={() => setFaceCamOpen(false)}
      />
    </div>
  );
}
