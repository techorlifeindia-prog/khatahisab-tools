// [TL-ATTEND-F-PG: Factory Staff Attendance & Face Check-In Page]
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, CheckCircle2, Users, Wrench } from "lucide-react";
import LiveCameraModal from "@/components/LiveCameraModal";
import ModalPortal from "@/components/ModalPortal";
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

export default function AttendancePage() {
  const [workers, setWorkers] = useState<FactoryWorker[]>([]);
  const [logs, setLogs] = useState<HourlyProductionLog[]>([]);
  const [attendanceByDate, setAttendanceByDate] = useState<Record<string, WorkerAttendanceEntry[]>>({});
  const [filterDate, setFilterDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [faceChecking, setFaceChecking] = useState(false);
  const [faceCamOpen, setFaceCamOpen] = useState(false);
  const [scanMode, setScanMode] = useState<"in" | "out">("in");
  const [toastMsg, setToastMsg] = useState("");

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
          if (Array.isArray(data.workers)) {
            setWorkers(data.workers);
            if (data.workers.some((w) => Boolean(w.facePhoto))) {
              setFaceCamOpen(true);
            }
          }
          if (Array.isArray(data.logs)) setLogs(data.logs);
          if (data.attendanceByDate) setAttendanceByDate(data.attendanceByDate);
        }
      )
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const dayAtt = useMemo(() => attendanceByDate[filterDate] || [], [attendanceByDate, filterDate]);
  const dayLogs = useMemo(() => logs.filter((l) => l.date === filterDate), [logs, filterDate]);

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
      const res = await fetch("/api/supervisor-face", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capturedPhoto }),
      });
      const data = (await res.json()) as {
        matchedWorkerId?: string | null;
        matchedWorkerName?: string | null;
        confidence?: string;
        error?: string;
      };
      if (!res.ok || !data.matchedWorkerId) {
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
      if (scanMode === "out" || minsSince(existing.inTime) >= 240) {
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
    <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4 space-y-3">
      {/* Header */}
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
            <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center text-white shadow-xs">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-black text-slate-900 leading-tight">Staff Attendance</h1>
              <p className="text-[11px] font-semibold text-slate-500">1-Tap &amp; Face Check-In</p>
            </div>
          </div>
        </div>
        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
        />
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
      <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold">
            <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
              Present: {presentCount}/{workers.length}
            </span>
            {idleCount > 0 && (
              <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
                ⚠️ Idle: {idleCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-extrabold">
              {(["in", "out"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setScanMode(m)}
                  className={`px-2.5 py-1 rounded-lg transition ${scanMode === m
                    ? m === "in"
                      ? "bg-emerald-600 text-white"
                      : "bg-rose-600 text-white"
                    : "text-slate-600"
                    }`}
                >
                  {m === "in" ? "In" : "Out"}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={faceChecking || workers.length === 0}
              onClick={() => setFaceCamOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{faceChecking ? "Matching..." : scanMode === "out" ? "Face Out" : "Face In"}</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs font-bold text-slate-400">Loading staff...</div>
        ) : workers.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-xs font-bold text-slate-500">No workers added yet.</p>
            <Link
              href="/live"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Add Workers in Setup</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {workers.map((w) => {
              const att = dayAtt.find((a) => a.workerId === w.id);
              const wLog = dayLogs.find((l) => l.workerId === w.id);
              const isWorking = Boolean(wLog || att?.assignedMachineId);
              return (
                <div
                  key={w.id}
                  onClick={() => toggleAttendance(w.id)}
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

      <LiveCameraModal
        open={faceCamOpen}
        title={scanMode === "out" ? "Biometric Face Check-Out" : "Biometric Face Check-In"}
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
