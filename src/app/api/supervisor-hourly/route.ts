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
}

export const DEFAULT_SHIFT: FactoryShift = { startHour: 9, lunchHour: 13, endHour: 18 };

interface HourlyDoc {
  userEmail: string;
  machines: FactoryMachine[];
  workers: FactoryWorker[];
  moulds?: FactoryMould[];
  stages?: ProductionStage[];
  shift?: FactoryShift;
  logs: HourlyProductionLog[];
  updatedAt: Date;
}

interface CableSettingsOrdersDoc {
  userEmail: string;
  productionOrders?: ProductionOrder[];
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

  const body = (await request.json()) as Partial<HourlyProductionLog>;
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
  const nextLogs = isEdit
    ? logs.map((l) => (l.id === body.id ? { ...l, ...newLog, createdAt: l.createdAt } : l))
    : [newLog, ...logs].slice(0, 500);
  await col.updateOne(
    { userEmail: auth.ctx.ownerEmail },
    { $set: { machines: nextMachines, workers, moulds, logs: nextLogs, updatedAt: now } },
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

  return NextResponse.json({ log: newLog, machines: nextMachines, logs: nextLogs, orders: updatedOrders });
}

// [TL-SUP-B-API-03: PATCH Machines or Workers Setup]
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

  await col.updateOne(
    { userEmail: auth.ctx.ownerEmail },
    { $set: { machines, workers, moulds, stages, shift, logs: existing?.logs || [], updatedAt: new Date() } },
    { upsert: true }
  );

  return NextResponse.json({ machines, workers, moulds, stages, shift });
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
