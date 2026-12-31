// [TL-SET-F-PG: Factory & Account Settings Page]
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Crown, Package, Settings2, Users, Wrench } from "lucide-react";
import { PageBackButton } from "@/components/PageBackButton";
import { MobileMenu } from "@/components/MobileMenu";
import ProUpgradeModal from "@/components/ProUpgradeModal";
import SupervisorStaffModal from "@/app/cable-calculator/SupervisorStaffModal";
import MachineQrSetupModal from "@/app/supervisor/MachineQrSetupModal";
import { useCableCalculator } from "@/app/cable-calculator/useCableCalculator";
import type { FactoryMachine, FactoryMould, FactoryShift, FactoryWorker, ProductionStage } from "@/app/api/supervisor-hourly/route";

function SettingsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoggedIn, isPro, refreshProStatus } = useCableCalculator();
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [showProModal, setShowProModal] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(() => searchParams.get("setup") === "1");
  const [machines, setMachines] = useState<FactoryMachine[]>([]);
  const [workers, setWorkers] = useState<FactoryWorker[]>([]);
  const [moulds, setMoulds] = useState<FactoryMould[]>([]);
  const [stages, setStages] = useState<ProductionStage[]>([]);
  const [shift, setShift] = useState<FactoryShift>({ startHour: 9, lunchHour: 13, endHour: 18 });

  useEffect(() => {
    fetch("/api/supervisor-hourly")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { machines?: FactoryMachine[]; workers?: FactoryWorker[]; moulds?: FactoryMould[]; stages?: ProductionStage[]; shift?: FactoryShift } | null) => {
        if (!data) return;
        if (Array.isArray(data.machines)) setMachines(data.machines);
        if (Array.isArray(data.workers)) setWorkers(data.workers);
        if (Array.isArray(data.moulds)) setMoulds(data.moulds);
        if (Array.isArray(data.stages)) setStages(data.stages);
        if (data.shift) setShift(data.shift);
      })
      .catch(() => {});
  }, []);

  const handleSaveSetup = async (nextM: FactoryMachine[], nextW: FactoryWorker[], nextD: FactoryMould[], nextShift?: FactoryShift, nextStages?: ProductionStage[]) => {
    const res = await fetch("/api/supervisor-hourly", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ machines: nextM, workers: nextW, moulds: nextD, shift: nextShift || shift, stages: nextStages ?? stages }),
    });
    if (res.ok) {
      setMachines(nextM);
      setWorkers(nextW);
      setMoulds(nextD);
      if (nextShift) setShift(nextShift);
      if (nextStages) setStages(nextStages);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-0 sm:px-4 pt-0 pb-8 space-y-3">
      <div className="sticky top-0 z-30 -mx-[2px] sm:mx-0 px-2 sm:px-0 py-2.5 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/70 md:static md:mx-0 md:px-0 md:pt-4 md:pb-0 md:bg-transparent md:border-0 md:backdrop-blur-none flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <PageBackButton onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} ariaLabel="Back" />
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-800 text-white flex items-center justify-center shadow-xs shrink-0">
              <Settings2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black text-slate-900 leading-tight truncate">Factory Settings</h1>
              <p className="text-[11px] font-semibold text-slate-500 truncate">Staff Access, ERP &amp; Pro Plan</p>
            </div>
          </div>
        </div>
        <MobileMenu />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 shadow-xs space-y-2">
        <button
          type="button"
          onClick={() => (!isLoggedIn || !isPro ? setShowProModal(true) : setShowStaffModal(true))}
          className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">Supervisor &amp; Staff Access</div>
              <div className="text-[11px] font-semibold text-slate-500">Manage staff PIN &amp; board access</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-slate-900 text-white text-[11px] font-extrabold shrink-0">Open</span>
        </button>

        <button
          type="button"
          onClick={() => setShowSetupModal(true)}
          className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Wrench className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">Machines, Workers &amp; Stages Setup</div>
              <div className="text-[11px] font-semibold text-slate-500">Manage machines, QR codes, moulds &amp; shift</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-extrabold shrink-0">Open</span>
        </button>

        <Link
          href="/erp-stock"
          className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">ERP Connection &amp; Stock</div>
              <div className="text-[11px] font-semibold text-slate-500">Configure KhataHisab ERP URL &amp; API Key</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-extrabold shrink-0">Open</span>
        </Link>

        <button
          type="button"
          onClick={() => setShowProModal(true)}
          className="w-full p-3 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/70 flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">Workspace Plan</div>
              <div className="text-[11px] font-semibold text-slate-500">{isPro ? "Pro Workspace Active" : "Upgrade to Pro"}</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-amber-500 text-white text-[11px] font-extrabold shrink-0">{isPro ? "Active" : "Upgrade"}</span>
        </button>
      </div>

      <ProUpgradeModal open={showProModal} onClose={() => setShowProModal(false)} onUpgraded={refreshProStatus} />
      {showStaffModal && <SupervisorStaffModal onClose={() => setShowStaffModal(false)} />}
      <MachineQrSetupModal
        open={showSetupModal}
        machines={machines}
        workers={workers}
        moulds={moulds}
        stages={stages}
        shift={shift}
        onSaveSetup={handleSaveSetup}
        onClose={() => setShowSetupModal(false)}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm font-semibold text-slate-400">Loading Settings...</div>}>
      <SettingsInner />
    </Suspense>
  );
}
