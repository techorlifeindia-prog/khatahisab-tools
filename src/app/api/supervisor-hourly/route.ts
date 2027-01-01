// [TL-SUP-B-API: Supervisor Hourly Machine & Worker Production API]
import { NextResponse } from "next/server";
import { getMongoClient } from "@/lib/mongodb";
import { resolveSupervisorContext } from "@/lib/supervisorContext";
import type { ProductionOrder } from "@/app/cable-calculator/dataCableMath";

export interface FactoryMachine {
  id: string;
  name: string;
  stage: string;
  cavity: number;
  targetPerHour?: number;
  activeWorkerId?: string;
  activeMouldId?: string;
  lastCounter?: number;
}

export interface FactoryWorker {
  id: string;
  name: string;
  primaryRole: string;
  facePhoto?: string;
  salaryType?: "monthly" | "daily" | "piece";
  salaryRate?: number;
  otRatePerHour?: number;
}

export interface WorkerAdvanceEntry {
  id: string;
  workerId: string;
  date: string;
  amount: number;
  note?: string;
}

export interface FactoryMould {
  id: string;
  name: string;
  cavity: number;
  targetPerHour: number;
}

export interface HourlyProductionLog {
  id: string;
  date: string;
  hourSlot: string;
  machineId: string;
  machineName: string;
  workerId: string;
  workerName: string;
  mouldId?: string;
  mouldName?: string;
  stage?: string;
  orderId?: string;
  orderLabel?: string;
  prevCounter?: number;
  currCounter?: number;
  cavity: number;
  targetPcs?: number;
  qtyPcs: number;
  rejectPcs: number;
  rejectType?: "scrap" | "rework";
  isRework?: boolean;
  isOt?: boolean;
  proofImage?: string;
  loggedBy: string;
  createdAt: string;
}

export interface FactoryShift {
  startHour: number;
  lunchHour: number | null;
  endHour: number;
}

export interface ProductionStage {
  id: string;
  name: string;
  order: number;
  defaultCavity?: number;
  defaultTargetPerHour?: number;
  erpProductId?: number;
  erpProductName?: string;
  erpConsumePerPc?: number;
  erpAction?: "subtract" | "add";
}

export interface WorkerAttendanceEntry {
  workerId: string;
  inTime: string;
  outTime?: string;
  assignedMachineId?: string;
}

export const DEFAULT_SHIFT: FactoryShift = { startHour: 9, lunchHour: 13, endHour: 18 };

interface HourlyDoc {
  userEmail: string;
  machines: FactoryMachine[];
  workers: FactoryWorker[];
  moulds?: FactoryMould[];
  stages?: ProductionStage[];
  shift?: FactoryShift;
  attendanceByDate?: Record<string, WorkerAttendanceEntry[]>;
  advances?: WorkerAdvanceEntry[];
  manualDaysByMonth?: Record<string, Record<string, number>>;
  manualOtByMonth?: Record<string, Record<string, number>>;
  logs: HourlyProductionLog[];
  updatedAt: Date;
}

interface CableSettingsOrdersDoc {
  userEmail: string;
  productionOrders?: ProductionOrder[];
  erpUrl?: string;
  erpApiKey?: string;
  updatedAt?: Date;
}

const DEFAULT_MACHINES: FactoryMachine[] = [
  { id: "m1", name: "Machine 1", stage: "Auto Soldering", cavity: 1, targetPerHour: 180 },
  { id: "m2", name: "Machine 2", stage: "Inner Mold (1st)", cavity: 1, targetPerHour: 180 },
  { id: "m3", name: "Machine 3", stage: "Double Mold (2nd)", cavity: 1, targetPerHour: 180 },
];

const COLLECTION = "supervisor_hourly_logs";

// [TL-SUP-B-API-01: GET Machines, Workers & Hourly Logs]
export async function GET() {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  const client = await getMongoClient();
  const col = client.db().collection<HourlyDoc>(COLLECTION);
  const doc = await col.findOne({ userEmail: auth.ctx.ownerEmail });

  return NextResponse.json({
    machines: doc?.machines?.length ? doc.machines : DEFAULT_MACHINES,
    workers: Array.isArray(doc?.workers) ? doc.workers : [],
    moulds: Array.isArray(doc?.moulds) ? doc.moulds : [],
    stages: Array.isArray(doc?.stages) ? doc.stages : [],
    shift: doc?.shift || DEFAULT_SHIFT,
    attendanceByDate: doc?.attendanceByDate || {},
    advances: Array.isArray(doc?.advances) ? doc.advances : [],
    manualDaysByMonth: doc?.manualDaysByMonth || {},
    manualOtByMonth: doc?.manualOtByMonth || {},
    logs: Array.isArray(doc?.logs) ? doc.logs : [],
    ownerEmail: auth.ctx.ownerEmail,
  });
}

// [TL-SUP-B-API-02: POST New Hourly Production Log + Optional Order Sync]
export async function POST(request: Request) {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  const body = (await request.json()) as Partial<HourlyProductionLog> & { splitSlots?: string[] };
  const isRework = Boolean(body.isRework);
  if ((!isRework && !body.machineId) || !body.workerId || typeof body.qtyPcs !== "number" || body.qtyPcs < 0) {
    return NextResponse.json({ error: "machineId, workerId, and valid qtyPcs required" }, { status: 400 });
  }
  if (isRework && body.qtyPcs + (body.rejectPcs || 0) <= 0) {
    return NextResponse.json({ error: "Fixed OK or Scrap qty (>0) required" }, { status: 400 });
  }

  const client = await getMongoClient();
  const col = client.db().collection<HourlyDoc>(COLLECTION);
  const doc = await col.findOne({ userEmail: auth.ctx.ownerEmail });

  const machines = doc?.machines?.length ? doc.machines : [...DEFAULT_MACHINES];
  const workers = Array.isArray(doc?.workers) ? doc.workers : [];
  const moulds = Array.isArray(doc?.moulds) ? doc.moulds : [];
  const stages = Array.isArray(doc?.stages) ? doc.stages : [];
  const logs = Array.isArray(doc?.logs) ? doc.logs : [];

  const machine = machines.find((m) => m.id === body.machineId);
  const worker = workers.find((w) => w.id === body.workerId);
  const mould = body.mouldId ? moulds.find((d) => d.id === body.mouldId) : undefined;
  const logStage = (typeof body.stage === "string" && body.stage) || machine?.stage || undefined;
  const now = new Date();
  const today = body.date || now.toISOString().slice(0, 10);

  const newLog: HourlyProductionLog = {
    id: typeof body.id === "string" && body.id ? body.id : `hlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: today,
    hourSlot: body.hourSlot || `${String(now.getHours()).padStart(2, "0")}:00`,
    machineId: isRework ? "rework" : body.machineId!,
    machineName: isRework ? "Rework / Repair" : machine?.name || body.machineName || body.machineId!,
    workerId: body.workerId,
    workerName: worker?.name || body.workerName || body.workerId,
    mouldId: isRework ? undefined : mould?.id || body.mouldId || undefined,
    mouldName: isRework ? undefined : mould?.name || body.mouldName || undefined,
    stage: logStage,
    orderId: body.orderId || undefined,
    orderLabel: body.orderLabel || undefined,
    prevCounter: isRework ? undefined : typeof body.prevCounter === "number" ? body.prevCounter : undefined,
    currCounter: isRework ? undefined : typeof body.currCounter === "number" ? body.currCounter : undefined,
    cavity: isRework
      ? 1
      : typeof body.cavity === "number" && body.cavity >= 1
        ? body.cavity
        : mould?.cavity || machine?.cavity || 1,
    targetPcs: isRework
      ? 0
      : typeof body.targetPcs === "number" && body.targetPcs > 0
        ? Math.round(body.targetPcs)
        : (mould?.targetPerHour || machine?.targetPerHour || 180) *
          (mould?.cavity || machine?.cavity || 1),
    qtyPcs: Math.round(body.qtyPcs),
    rejectPcs: typeof body.rejectPcs === "number" && body.rejectPcs >= 0 ? Math.round(body.rejectPcs) : 0,
    rejectType:
      typeof body.rejectPcs === "number" && body.rejectPcs > 0
        ? isRework || body.rejectType !== "rework"
          ? "scrap"
          : "rework"
        : undefined,
    isRework,
    isOt: Boolean(body.isOt),
    proofImage: typeof body.proofImage === "string" ? body.proofImage.slice(0, 350_000) : undefined,
    loggedBy: auth.ctx.staffName,
    createdAt: now.toISOString(),
  };

  // [TL-SUP-B-API-02.A: Remember active worker, active mould & last counter on machine]
  const nextMachines = isRework
    ? machines
    : machines.map((m) =>
        m.id === body.machineId
          ? {
              ...m,
              activeWorkerId: body.workerId,
              activeMouldId: body.mouldId || undefined,
              lastCounter: typeof body.currCounter === "number" ? body.currCounter : m.lastCounter,
            }
          : m
      );

  const prevLog = typeof body.id === "string" ? logs.find((l) => l.id === body.id) : undefined;
  const isEdit = Boolean(prevLog);
  const splitSlots = !isEdit && Array.isArray(body.splitSlots) && body.splitSlots.length > 1 ? body.splitSlots.slice(0, 16) : null;
  const createdEntries: HourlyProductionLog[] = splitSlots
    ? splitSlots
        .map((slot, idx) => {
          const n = splitSlots.length;
          const baseQty = Math.floor(newLog.qtyPcs / n);
          const slotQty = idx === n - 1 ? baseQty + (newLog.qtyPcs - baseQty * n) : baseQty;
          const baseRej = Math.floor(newLog.rejectPcs / n);
          const slotRej = idx === n - 1 ? baseRej + (newLog.rejectPcs - baseRej * n) : baseRej;
          const slotTarget = newLog.targetPcs ? Math.round(newLog.targetPcs / n) : 0;
          return {
            ...newLog,
            id: `${newLog.id}_${idx}`,
            hourSlot: slot,
            qtyPcs: slotQty,
            rejectPcs: slotRej,
            targetPcs: slotTarget,
            prevCounter: idx === 0 ? newLog.prevCounter : undefined,
            currCounter: idx === n - 1 ? newLog.currCounter : undefined,
          };
        })
        .reverse()
    : [newLog];
  const nextLogs = isEdit
    ? logs.map((l) => (l.id === body.id ? { ...l, ...newLog, createdAt: l.createdAt } : l))
    : [...createdEntries, ...logs].slice(0, 500);
  const existingAtt = doc?.attendanceByDate || {};
  const dayAtt = existingAtt[today] || [];
  const inTimeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const hasAtt = dayAtt.some((a) => a.workerId === body.workerId);
  const nextDayAtt = hasAtt
    ? dayAtt.map((a) => (a.workerId === body.workerId ? { ...a, assignedMachineId: a.assignedMachineId || newLog.machineId } : a))
    : [...dayAtt, { workerId: body.workerId, inTime: inTimeStr, assignedMachineId: newLog.machineId }];
  const nextAttendanceByDate = { ...existingAtt, [today]: nextDayAtt };
  await col.updateOne(
    { userEmail: auth.ctx.ownerEmail },
    { $set: { machines: nextMachines, workers, moulds, logs: nextLogs, attendanceByDate: nextAttendanceByDate, updatedAt: now } },
    { upsert: true }
  );

  // [TL-SUP-B-API-02.B: Auto-increment linked Production Order stageProgress, stageRejects & final readyPcs]
  let updatedOrders: ProductionOrder[] | undefined;
  const sameOrderStage = Boolean(prevLog && prevLog.orderId === body.orderId && prevLog.stage === logStage);
  const orderDelta = sameOrderStage && prevLog ? newLog.qtyPcs - prevLog.qtyPcs : newLog.qtyPcs;
  const rejectDelta = sameOrderStage && prevLog ? newLog.rejectPcs - (prevLog.rejectPcs || 0) : newLog.rejectPcs;
  if (body.orderId && (orderDelta !== 0 || rejectDelta !== 0)) {
    const settingsCol = client.db().collection<CableSettingsOrdersDoc>("cable_user_settings");
    const settingsDoc = await settingsCol.findOne({ userEmail: auth.ctx.ownerEmail });
    if (Array.isArray(settingsDoc?.productionOrders)) {
      const stageIdx = logStage ? stages.findIndex((s) => s.name === logStage) : -1;
      const shouldIncrementReady = stages.length === 0 || stageIdx === -1 || stageIdx === stages.length - 1;
      updatedOrders = settingsDoc.productionOrders.map((o) => {
        if (o.id !== body.orderId) return o;
        const nextStageProgress =
          logStage && orderDelta !== 0
            ? {
                ...(o.stageProgress || {}),
                [logStage]: Math.max(0, ((o.stageProgress || {})[logStage] || 0) + orderDelta),
              }
            : o.stageProgress;
        const nextStageRejects =
          logStage && rejectDelta !== 0
            ? {
                ...(o.stageRejects || {}),
                [logStage]: Math.max(0, ((o.stageRejects || {})[logStage] || 0) + rejectDelta),
              }
            : o.stageRejects;
        const readyPcs = shouldIncrementReady
          ? Math.min(o.qtyPcs, Math.max(0, (o.readyPcs || 0) + orderDelta))
          : o.readyPcs || 0;
        const status = readyPcs >= o.qtyPcs ? "completed" : "in_progress";
        return {
          ...o,
          readyPcs,
          stageProgress: nextStageProgress,
          stageRejects: nextStageRejects,
          status,
          updatedAt: now.toISOString(),
        };
      });
      await settingsCol.updateOne(
        { userEmail: auth.ctx.ownerEmail },
        { $set: { productionOrders: updatedOrders, updatedAt: now } }
      );
    }
  }

  // [TL-SUP-B-API-02.C: Auto-Sync Raw Material / Finished Stock with KhataHisab ERP]
  let erpSynced: { productName: string; qty: number; type: "add" | "subtract" } | undefined;
  const stageObj = logStage ? stages.find((s) => s.name === logStage) : undefined;
  if (!isEdit && stageObj?.erpProductId && newLog.qtyPcs + newLog.rejectPcs > 0) {
    try {
      const settingsCol = client.db().collection<CableSettingsOrdersDoc>("cable_user_settings");
      const settingsDoc = await settingsCol.findOne({ userEmail: auth.ctx.ownerEmail });
      const erpUrl = (settingsDoc?.erpUrl || process.env.KHATAHISAB_ERP_URL || "").replace(/\/+$/, "");
      const erpApiKey = settingsDoc?.erpApiKey || process.env.KHATAHISAB_API_KEY || "";
      if (erpUrl && erpApiKey) {
        const action = stageObj.erpAction === "add" ? "add" : "subtract";
        const baseQty = action === "add" ? newLog.qtyPcs : newLog.qtyPcs + newLog.rejectPcs;
        const syncQty = Number((baseQty * (stageObj.erpConsumePerPc || 1)).toFixed(3));
        if (syncQty > 0) {
          const erpRes = await fetch(`${erpUrl}/api/external/stock-adjustment`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-api-key": erpApiKey },
            body: JSON.stringify({
              productId: stageObj.erpProductId,
              adjustmentType: action,
              qty: syncQty,
              reason: `Stage: ${logStage}${newLog.orderLabel ? ` (${newLog.orderLabel})` : ""}`,
            }),
          });
          if (erpRes.ok) {
            erpSynced = { productName: stageObj.erpProductName || `Item #${stageObj.erpProductId}`, qty: syncQty, type: action };
          }
        }
      }
    } catch {
      // Non-blocking: production log still saves even if ERP server is unreachable
    }
  }

  return NextResponse.json({
    log: newLog,
    machines: nextMachines,
    logs: nextLogs,
    attendanceByDate: nextAttendanceByDate,
    orders: updatedOrders,
    erpSynced,
  });
}

// [TL-SUP-B-API-03: PATCH Machines, Workers, Stages, Shift or Attendance]
export async function PATCH(request: Request) {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  const body = (await request.json()) as {
    machines?: FactoryMachine[];
    workers?: FactoryWorker[];
    moulds?: FactoryMould[];
    stages?: ProductionStage[];
    shift?: FactoryShift;
    attendanceDate?: string;
    attendance?: WorkerAttendanceEntry[];
    advances?: WorkerAdvanceEntry[];
    manualDaysMonth?: string;
    manualDays?: Record<string, number>;
    manualOtMonth?: string;
    manualOt?: Record<string, number>;
  };
  const client = await getMongoClient();
  const col = client.db().collection<HourlyDoc>(COLLECTION);
  const existing = await col.findOne({ userEmail: auth.ctx.ownerEmail });

  const machines = Array.isArray(body.machines)
    ? body.machines.slice(0, 30)
    : existing?.machines?.length
      ? existing.machines
      : DEFAULT_MACHINES;
  const workers = Array.isArray(body.workers)
    ? body.workers.slice(0, 60)
    : Array.isArray(existing?.workers)
      ? existing.workers
      : [];
  const moulds = Array.isArray(body.moulds)
    ? body.moulds.slice(0, 80)
    : Array.isArray(existing?.moulds)
      ? existing.moulds
      : [];
  const stages = Array.isArray(body.stages)
    ? body.stages.slice(0, 30)
    : Array.isArray(existing?.stages)
      ? existing.stages
      : [];
  const shift = body.shift || existing?.shift || DEFAULT_SHIFT;
  const attendanceByDate =
    body.attendanceDate && Array.isArray(body.attendance)
      ? { ...(existing?.attendanceByDate || {}), [body.attendanceDate]: body.attendance.slice(0, 60) }
      : existing?.attendanceByDate || {};
  const advances = Array.isArray(body.advances)
    ? body.advances.slice(0, 300)
    : Array.isArray(existing?.advances)
      ? existing.advances
      : [];
  const manualDaysByMonth =
    body.manualDaysMonth && body.manualDays && typeof body.manualDays === "object"
      ? { ...(existing?.manualDaysByMonth || {}), [body.manualDaysMonth]: body.manualDays }
      : existing?.manualDaysByMonth || {};
  const manualOtByMonth =
    body.manualOtMonth && body.manualOt && typeof body.manualOt === "object"
      ? { ...(existing?.manualOtByMonth || {}), [body.manualOtMonth]: body.manualOt }
      : existing?.manualOtByMonth || {};

  await col.updateOne(
    { userEmail: auth.ctx.ownerEmail },
    { $set: { machines, workers, moulds, stages, shift, attendanceByDate, advances, manualDaysByMonth, manualOtByMonth, logs: existing?.logs || [], updatedAt: new Date() } },
    { upsert: true }
  );

  return NextResponse.json({ machines, workers, moulds, stages, shift, attendanceByDate, advances, manualDaysByMonth, manualOtByMonth });
}

// [TL-SUP-B-API-04: DELETE Hourly Log Entry]
export async function DELETE(request: Request) {
  const auth = await resolveSupervisorContext();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ error: "MongoDB not configured" }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const logId = searchParams.get("logId");
  if (!logId) return NextResponse.json({ error: "logId required" }, { status: 400 });

  const client = await getMongoClient();
  const col = client.db().collection<HourlyDoc>(COLLECTION);
  const doc = await col.findOne({ userEmail: auth.ctx.ownerEmail });
  const nextLogs = (doc?.logs || []).filter((l) => l.id !== logId);

  await col.updateOne(
    { userEmail: auth.ctx.ownerEmail },
    { $set: { logs: nextLogs, updatedAt: new Date() } }
  );

  return NextResponse.json({ logs: nextLogs });
}
