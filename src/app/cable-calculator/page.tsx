// [TL-CABLE-F-PG: Cable Factory Calculator Page]
"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  Cable,
  Copy,
  Check,
  AlertTriangle,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Plus,
  Save,
  Trash2,
  X,
  Cloud,
  CloudOff,
  Crown,
  Share2,
} from "lucide-react";
import { ShareButton } from "@/components/ShareButton";
import ActionMenu from "@/components/ActionMenu";
import ProUpgradeModal from "@/components/ProUpgradeModal";
import DataCableAssemblyView from "./DataCableAssemblyView";
import ProductionOrdersView from "./ProductionOrdersView";
import SupervisorStaffModal from "./SupervisorStaffModal";
import HourlyProductionTab from "@/app/supervisor/HourlyProductionTab";
import {
  CABLE_PRESETS,
  CONDUCTOR_PRESETS,
  INNER_DANA_PRESETS,
  OUTER_DANA_PRESETS,
  SWG_TABLE,
  CableSpecInput,
  LengthBreakdown,
  StrandMixItem,
  StrandMetal,
  formatInr,
  formatWeight,
} from "./cableMath";
import { useCableCalculator } from "./useCableCalculator";

const CATEGORY_STORAGE_KEY = "kh_cable_category_filter_v1";
type CategoryFilter = "all" | "data" | "house_wire" | "power";

const CATEGORY_TABS: { key: CategoryFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "data", label: "Data Cable" },
  { key: "house_wire", label: "House Wire" },
  { key: "power", label: "Power" },
];

const categoryListeners = new Set<() => void>();
function subscribeCategory(cb: () => void) {
  categoryListeners.add(cb);
  return () => categoryListeners.delete(cb);
}
function getCategorySnapshot(): CategoryFilter {
  if (typeof window === "undefined") return "all";
  const saved = window.localStorage.getItem(CATEGORY_STORAGE_KEY);
  return saved === "data" || saved === "house_wire" || saved === "power" ? saved : "all";
}
function getCategoryServerSnapshot(): CategoryFilter {
  return "all";
}
function setCategoryStorage(next: CategoryFilter) {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CATEGORY_STORAGE_KEY, next);
  }
  categoryListeners.forEach((cb) => cb());
}

function getCustomPresetCategory(spec: Partial<CableSpecInput>): Exclude<CategoryFilter, "all"> {
  if ((spec.dataCores ?? 0) > 0) return "data";
  if ((spec.powerCores ?? 0) === 1) return "house_wire";
  return "power";
}

interface CompactInputProps {
  label?: string;
  value: number | null;
  onChange: (value: number) => void;
  onEmpty?: () => void;
  placeholder?: string;
  step?: number;
  min?: number;
  unit?: string;
}

function CompactInput({ label, value, onChange, onEmpty, placeholder, min = 0, unit }: CompactInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState("");
  const displayValue = value === null ? "" : String(Number.isFinite(value) ? value : 0);

  return (
    <div>
      {label && <label className="block text-[11px] font-bold text-slate-500 mb-0.5 truncate">{label}</label>}
      <div className="relative">
        <input
          type="text"
          inputMode="decimal"
          placeholder={placeholder}
          value={isFocused ? draft : displayValue}
          onFocus={() => {
            setIsFocused(true);
            setDraft(displayValue);
          }}
          onChange={(e) => {
            const next = e.target.value.replace(/[^0-9.]/g, "");
            if ((next.match(/\./g) || []).length > 1) return;
            setDraft(next);
            if (next === "") {
              onEmpty?.();
              return;
            }
            if (next.endsWith(".")) return;
            const parsed = parseFloat(next);
            if (Number.isFinite(parsed) && parsed >= min) {
              onChange(parsed);
            }
          }}
          onBlur={() => {
            setIsFocused(false);
            if (draft === "" && onEmpty) {
              onEmpty();
              return;
            }
            const parsed = parseFloat(draft);
            if (draft === "" || !Number.isFinite(parsed)) {
              if (value !== null) onChange(Math.max(min, value));
            } else {
              onChange(Math.max(min, parsed));
            }
          }}
          className={`w-full px-2.5 py-1.5 bg-white border border-slate-200/90 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 transition-all ${
            unit ? "pr-8" : ""
          }`}
        />
        {unit && (
          <span className="absolute inset-y-0 right-2 flex items-center text-[10px] font-bold text-slate-400 pointer-events-none">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

// [TL-CABLE-F-PG-01: Compact Cross-Section Diagram]
function CableCrossSectionSvg({
  spec,
  powerStrands,
  dataStrands,
}: {
  spec: CableSpecInput;
  powerStrands: number;
  dataStrands: number;
}) {
  const outerOd = Math.max(1, spec.outerOdMm || 4);
  const size = 92;
  const center = size / 2;
  const maxR = 40;
  const scale = maxR / (outerOd / 2);

  const powerColors = ["#ef4444", "#1e293b", "#f97316", "#eab308"];
  const dataColors = ["#f8fafc", "#22c55e", "#3b82f6", "#a855f7"];

  const cores = [
    ...Array.from({ length: Math.min(spec.powerCores, 4) }, (_, i) => ({
      od: spec.powerInnerOdMm,
      color: powerColors[i % powerColors.length],
      strands: powerStrands,
    })),
    ...Array.from({ length: Math.min(spec.dataCores, 4) }, (_, i) => ({
      od: spec.dataInnerOdMm,
      color: dataColors[i % dataColors.length],
      strands: dataStrands,
    })),
  ];

  const maxCoreR = Math.max(1, ...cores.map((c) => Math.min(maxR * 0.44, (c.od / 2) * scale)));
  const orbitR =
    cores.length <= 1 ? 0 : cores.length === 2 ? maxCoreR * 1.05 : maxCoreR / Math.sin(Math.PI / cores.length);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="w-[76px] h-[76px] sm:w-[92px] sm:h-[92px] shrink-0">
      <circle cx={center} cy={center} r={maxR} fill="#334155" stroke="#64748b" strokeWidth={1.8} />
      <circle cx={center} cy={center} r={Math.max(6, maxR - 7)} fill="#0f172a" />
      {cores.map((core, idx) => {
        const angle = (idx * 2 * Math.PI) / Math.max(1, cores.length) - Math.PI / 4;
        const cx = center + orbitR * Math.cos(angle);
        const cy = center + orbitR * Math.sin(angle);
        const r = Math.max(5.5, Math.min(maxR * 0.42, (core.od / 2) * scale));
        const cuR = Math.max(2, r * Math.min(0.7, 0.35 + (core.strands / 80) * 0.38));
        return (
          <g key={idx}>
            <circle cx={cx} cy={cy} r={r} fill={core.color} stroke="#94a3b8" strokeWidth={0.8} />
            <circle cx={cx} cy={cy} r={cuR} fill="#d97706" />
            <text x={cx} y={cy + 2} textAnchor="middle" fontSize="6" fontWeight="bold" fill="#fff">
              {core.strands}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface StrandMixSectionProps {
  label: string;
  dotClass: string;
  cores: number;
  items: StrandMixItem[];
  onAdd: () => void;
  onUpdate: (id: string, patch: Partial<StrandMixItem>) => void;
  onRemove: (id: string) => void;
  onSplitHalf: (id: string) => void;
}

function StrandMixSection({
  label,
  dotClass,
  cores,
  items,
  onAdd,
  onUpdate,
  onRemove,
  onSplitHalf,
}: StrandMixSectionProps) {
  if (cores <= 0) return null;
  const totalStrands = items.reduce((s, x) => s + Math.max(0, x.strands), 0);

  return (
    <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className="flex items-center gap-1.5 text-slate-700">
          <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
          {label} ({cores}C × {totalStrands} तार)
        </span>
        <button
          type="button"
          onClick={onAdd}
          className="text-[10px] font-extrabold text-blue-600 hover:underline"
        >
          + लाइन जोड़ें
        </button>
      </div>

      {items.map((item) => {
        const matchedSwg = SWG_TABLE.find((s) => Math.abs(s.mm - item.wireDiameterMm) <= 0.005);
        return (
          <div key={item.id} className="grid grid-cols-[64px_1fr_1fr_auto] gap-1 items-center">
            <CompactInput
              value={item.strands}
              onChange={(v) => onUpdate(item.id, { strands: Math.round(v) })}
            />
            <select
              value={item.metal}
              onChange={(e) => onUpdate(item.id, { metal: e.target.value as StrandMetal })}
              className="w-full px-1.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-800"
            >
              <option value="copper">Copper</option>
              <option value="cca">CCA</option>
            </select>
            <select
              value={matchedSwg ? String(matchedSwg.swg) : "custom"}
              onChange={(e) => {
                const match = SWG_TABLE.find((s) => s.swg === parseInt(e.target.value, 10));
                if (match) onUpdate(item.id, { wireDiameterMm: match.mm });
              }}
              className="w-full px-1.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-800"
            >
              {!matchedSwg && (
                <option value="custom">{Math.round(item.wireDiameterMm * 1000)}μm</option>
              )}
              {SWG_TABLE.map((s) => (
                <option key={s.swg} value={String(s.swg)}>
                  {s.swg} ({s.microns}μm)
                </option>
              ))}
            </select>
            {items.length === 1 && item.strands >= 2 ? (
              <button
                type="button"
                onClick={() => onSplitHalf(item.id)}
                title="आधा-आधा बाँटें (50/50)"
                className="px-1.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-black"
              >
                ½
              </button>
            ) : items.length > 1 ? (
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                title="हटाएँ"
                className="p-1.5 text-slate-400 hover:text-red-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="w-6" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function CableCalculatorInner() {
  const router = useRouter();
  const { data: session } = useSession();
  const isSupervisorRole = (session?.user as { role?: string } | undefined)?.role === "supervisor";
  useEffect(() => {
    if (isSupervisorRole) {
      router.replace("/supervisor");
    }
  }, [isSupervisorRole, router]);

  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const initialTab: "raw" | "ready" | "orders" | "machines" =
    tabParam === "ready"
      ? "ready"
      : tabParam === "orders"
        ? "orders"
        : tabParam === "machines"
          ? "machines"
          : "raw";
  const [workspaceTab, setWorkspaceTab] = useState<"raw" | "ready" | "orders" | "machines">(initialTab);

  const switchWorkspaceTab = (nextTab: "raw" | "ready" | "orders" | "machines") => {
    setWorkspaceTab(nextTab);
    if (typeof window !== "undefined") {
      const nextUrl =
        nextTab === "ready"
          ? "/cable-calculator?tab=ready"
          : nextTab === "orders"
            ? "/cable-calculator?tab=orders"
            : nextTab === "machines"
              ? "/cable-calculator?tab=machines"
              : "/cable-calculator";
      window.history.replaceState(null, "", nextUrl);
    }
  };
  const {
    spec,
    result,
    customPresets,
    readyCablePresets,
    productionOrders,
    allPresets,
    activePresetId,
    lastCustomPresetId,
    currentCodeLabel,
    copiedSummary,
    showSwgChart,
    isLoggedIn,
    isPro,
    userEmail,
    syncStatus,
    refreshProStatus,
    updateField,
    applyPreset,
    saveCurrentAsPreset,
    updateCustomPreset,
    deleteCustomPreset,
    saveReadyCablePreset,
    deleteReadyCablePreset,
    saveProductionOrder,
    deleteProductionOrder,
    applyQuickCode,
    applyMaterialPreset,
    toggleMixMode,
    addMixItem,
    updateMixItem,
    removeMixItem,
    splitMixItemHalf,
    resetSpec,
    toggleSwgChart,
    handleCopySummary,
  } = useCableCalculator();

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showQuickCode, setShowQuickCode] = useState(false);
  const [quickCodeInput, setQuickCodeInput] = useState("");
  const [quickCodeError, setQuickCodeError] = useState(false);
  const [showProModal, setShowProModal] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);

  const categoryFilter = useSyncExternalStore(
    subscribeCategory,
    getCategorySnapshot,
    getCategoryServerSnapshot
  );

  const visibleGroups = [
    { key: "data" as const, label: "4 Core Data / USB Cables" },
    { key: "house_wire" as const, label: "House Wire (1 Core Multistrand)" },
    { key: "power" as const, label: "Multi-Core Power / Flexible" },
  ].filter((g) => categoryFilter === "all" || g.key === categoryFilter);

  const visibleCustomPresets = isPro
    ? customPresets.filter(
        (p) => categoryFilter === "all" || getCustomPresetCategory(p.spec) === categoryFilter
      )
    : [];

  const handleSelectCategory = (next: CategoryFilter) => {
    setCategoryStorage(next);
    if (next === "all") return;
    const currentIsBuiltIn = CABLE_PRESETS.find((p) => p.id === activePresetId);
    if (currentIsBuiltIn && currentIsBuiltIn.category !== next) {
      const firstInCat = CABLE_PRESETS.find((p) => p.category === next);
      if (firstInCat) applyPreset(firstInCat.id);
    }
  };

  const activePreset = allPresets.find((p) => p.id === activePresetId) ?? null;
  const canUpdateSelected = activePresetId === null && lastCustomPresetId !== null;
  const canSaveNew = activePresetId === null;

  const columns: LengthBreakdown[] = [result.per1m, result.perBundle];
  const summaryStats = [
    { label: "1 Meter", value: formatInr(result.per1m.totalCost), sub: formatWeight(result.per1m.totalCableGrams) },
    {
      label: `${spec.bundleLengthMeters}m Bundle`,
      value: formatInr(result.perBundle.totalCost),
      sub: `${formatWeight(result.perBundle.totalCableGrams)}${result.isBundleWeightOverridden ? " • Kaanta" : ""}`,
    },
  ];

  const costShareSegments = [
    { label: "Copper", pct: result.copperCostSharePct, colorClass: "bg-amber-500" },
    ...(result.hasCca ? [{ label: "CCA", pct: result.ccaCostSharePct, colorClass: "bg-cyan-500" }] : []),
    { label: "Inner LD", pct: result.innerCostSharePct, colorClass: "bg-indigo-500" },
    { label: "Outer DOP", pct: result.outerCostSharePct, colorClass: "bg-blue-500" },
    ...(result.overheadCostSharePct > 0
      ? [{ label: "Labour", pct: result.overheadCostSharePct, colorClass: "bg-emerald-500" }]
      : []),
  ];

  if (isSupervisorRole) {
    return (
      <div className="py-16 text-center text-xs font-bold text-slate-400">
        Opening Supervisor Board...
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-0 pb-8">
      <div className="sm:bg-white sm:rounded-[24px] sm:border sm:border-slate-200/90 sm:shadow-[0_10px_35px_rgb(15,23,42,0.06)] sm:relative sm:overflow-x-clip sm:mt-0.5">
        <div className="hidden sm:block absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-blue-600 to-emerald-500" />

        <div className="sm:p-3.5 lg:p-4 space-y-2.5">
          {/* [TL-CABLE-F-PG-02: Native Top App Bar] */}
          <div className="sticky top-0 z-30 -mx-[3px] px-2.5 py-2 bg-white/95 backdrop-blur-md border-b border-slate-200/80 flex items-center justify-between gap-2 sm:static sm:mx-0 sm:px-0 sm:py-0 sm:pb-2 sm:bg-transparent sm:backdrop-blur-none">
            <div className="flex items-center gap-2 min-w-0">
              <Link
                href="/"
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors shrink-0"
                title="All Tools"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-sm shadow-amber-500/20 shrink-0">
                <Cable className="w-4 h-4" />
              </div>
              <h1 className="text-base sm:text-xl font-black text-slate-900 truncate">
                Cable &amp; Wire Calculator
              </h1>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {workspaceTab === "raw" ? (
                <>
                  <button
                    onClick={handleCopySummary}
                    className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold rounded-xl transition-all active:scale-95 ${
                      copiedSummary
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    }`}
                    title="Copy ₹ Report"
                  >
                    {copiedSummary ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSummary ? "Copied" : "Copy"}</span>
                  </button>
                  <ActionMenu
                    ariaLabel="Calculator actions"
                    items={[
                      {
                        label: "Reset",
                        icon: <RotateCcw className="w-3.5 h-3.5" />,
                        onClick: resetSpec,
                      },
                      {
                        label: "Share",
                        icon: <Share2 className="w-3.5 h-3.5" />,
                        onClick: () => {
                          if (typeof navigator !== "undefined" && navigator.share) {
                            navigator.share({
                              title: "Cable Factory Calculator",
                              text: "Calculate Copper, Inner LD & Outer DOP PVC weight & costing.",
                              url: window.location.href,
                            }).catch(() => {});
                          } else if (typeof window !== "undefined") {
                            navigator.clipboard?.writeText(window.location.href).catch(() => {});
                          }
                        },
                      },
                    ]}
                  />
                </>
              ) : (
                <ShareButton
                  title="Data Cable Costing Calculator"
                  text="Calculate ready data cable per-piece cost, moulding, connectors & packing."
                />
              )}
            </div>
          </div>

          {/* [TL-CABLE-F-PG-02B: 4-Mode Switcher — Raw Wire vs Ready Data Cable vs Orders vs Live Machines] */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-100 border border-slate-200/80">
            <button
              type="button"
              onClick={() => switchWorkspaceTab("raw")}
              className={`py-2 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-sm font-black transition-all truncate ${
                workspaceTab === "raw"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              1. Raw<span className="hidden sm:inline"> Cable</span>
            </button>
            <button
              type="button"
              onClick={() => switchWorkspaceTab("ready")}
              className={`py-2 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-sm font-black transition-all truncate ${
                workspaceTab === "ready"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              2. Data<span className="hidden sm:inline"> Cable</span>
            </button>
            <button
              type="button"
              onClick={() => switchWorkspaceTab("orders")}
              className={`py-2 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-sm font-black transition-all flex items-center justify-center gap-1 truncate ${
                workspaceTab === "orders"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>3. Orders</span>
              {productionOrders.filter((o) => o.status !== "completed").length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    workspaceTab === "orders"
                      ? "bg-white text-blue-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {productionOrders.filter((o) => o.status !== "completed").length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => switchWorkspaceTab("machines")}
              className={`py-2 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-sm font-black transition-all truncate ${
                workspaceTab === "machines"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              4. Live<span className="hidden sm:inline"> Machines</span>
            </button>
          </div>

          {workspaceTab === "machines" ? (
            <HourlyProductionTab
              orders={productionOrders}
              onOrdersSynced={(nextOrders) => {
                nextOrders.forEach((next) => {
                  const prev = productionOrders.find((o) => o.id === next.id);
                  if (
                    prev &&
                    (prev.readyPcs !== next.readyPcs ||
                      prev.status !== next.status ||
                      JSON.stringify(prev.stageProgress) !== JSON.stringify(next.stageProgress) ||
                      JSON.stringify(prev.stageRejects) !== JSON.stringify(next.stageRejects))
                  ) {
                    saveProductionOrder(next);
                  }
                });
              }}
            />
          ) : workspaceTab === "orders" ? (
            <ProductionOrdersView
              orders={productionOrders}
              onSaveOrder={saveProductionOrder}
              onDeleteOrder={deleteProductionOrder}
              isPro={isPro}
              onOpenStaffModal={() => {
                if (!isLoggedIn || !isPro) {
                  setShowProModal(true);
                } else {
                  setShowStaffModal(true);
                }
              }}
            />
          ) : workspaceTab === "ready" ? (
            <DataCableAssemblyView
              autoWireRatePerMeter={result.per1m.totalCost}
              autoBundleLengthMeters={spec.bundleLengthMeters}
              rawCableLabel={`${currentCodeLabel} • ${spec.outerOdMm}mm OD`}
              isLoggedIn={isLoggedIn}
              isPro={isPro}
              savedPresets={readyCablePresets}
              onSavePreset={saveReadyCablePreset}
              onDeletePreset={deleteReadyCablePreset}
              onCreateOrder={(order) => {
                saveProductionOrder(order);
                switchWorkspaceTab("orders");
              }}
              onRequirePro={() => setShowProModal(true)}
            />
          ) : (
            <>
          {/* [TL-CABLE-F-PG-03: Smart Category Filter + Single-Select Preset Dropdown + Add/Update] */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {CATEGORY_TABS.map((tab) => {
                const active = categoryFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleSelectCategory(tab.key)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border whitespace-nowrap transition-all ${
                      active
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 w-full">
              <select
                value={activePresetId ?? "__custom__"}
                onChange={(e) => {
                  if (e.target.value !== "__custom__") applyPreset(e.target.value);
                }}
                aria-label="Select Cable Preset"
                className={`flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold truncate focus:outline-none focus:ring-2 focus:ring-amber-500/30 transition-all ${
                  activePresetId
                    ? "bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100/70"
                    : "bg-amber-50/70 text-amber-900 border-amber-300"
                }`}
              >
                {activePresetId === null && (
                  <option value="__custom__" className="bg-white text-slate-900">
                    ★ Custom: {currentCodeLabel} (Unsaved)
                  </option>
                )}
                {visibleGroups.map((group) => (
                  <optgroup key={group.key} label={group.label} className="bg-white text-slate-900">
                    {CABLE_PRESETS.filter((p) => p.category === group.key).map((p) => (
                      <option key={p.id} value={p.id} className="bg-white text-slate-900">
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
                {visibleCustomPresets.length > 0 && (
                  <optgroup label="My Saved Cables" className="bg-white text-slate-900">
                    {visibleCustomPresets.map((p) => (
                      <option key={p.id} value={p.id} className="bg-white text-slate-900">
                        ★ {p.code}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {activePreset?.isCustom && (
                <button
                  type="button"
                  onClick={() => deleteCustomPreset(activePreset.id)}
                  className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 shrink-0 transition-colors"
                  title="Delete this saved preset"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!isPro) {
                    setShowProModal(true);
                    return;
                  }
                  if (canSaveNew) {
                    if (canUpdateSelected && lastCustomPresetId) {
                      updateCustomPreset(lastCustomPresetId);
                    } else {
                      saveCurrentAsPreset();
                    }
                    setShowQuickCode(false);
                    return;
                  }
                  setShowQuickCode((p) => !p);
                  setQuickCodeInput(currentCodeLabel);
                  setQuickCodeError(false);
                }}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold border shrink-0 transition-all active:scale-95 ${
                  canSaveNew && isPro
                    ? "bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white shadow-sm"
                    : showQuickCode
                      ? "bg-amber-100 border-amber-400 text-amber-900"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
                title={!isPro ? "Upgrade to Pro to add custom cables" : canSaveNew ? "Save / Update current cable" : "Add new cable preset"}
              >
                {!isPro ? <Crown className="w-3.5 h-3.5 text-amber-500" /> : canSaveNew ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{canSaveNew && isPro ? "Update" : "Add"}</span>
                {!isPro && <span className="text-[10px] font-black text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded-full">PRO</span>}
              </button>
            </div>

            {showQuickCode && !canSaveNew && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = quickCodeInput.trim();
                  if (!trimmed) {
                    setQuickCodeError(true);
                    return;
                  }
                  const looksLikeQuickCode = /^\d+\s*[/\-xX×]\s*\d+(\s*[/\-xX×]\s*\d+)?$/.test(trimmed);
                  const ok = looksLikeQuickCode
                    ? applyQuickCode(trimmed, true)
                    : (saveCurrentAsPreset(trimmed), true);
                  if (ok) {
                    setShowQuickCode(false);
                    setQuickCodeError(false);
                  } else {
                    setQuickCodeError(true);
                  }
                }}
                className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200"
              >
                <input
                  type="text"
                  value={quickCodeInput}
                  onChange={(e) => {
                    setQuickCodeInput(e.target.value);
                    setQuickCodeError(false);
                  }}
                  placeholder="नया कोड लिखें — जैसे: 30/8/42"
                  className="flex-1 min-w-[140px] px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickCode(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
                {quickCodeError && (
                  <span className="w-full text-[11px] font-bold text-red-600">
                    सही फॉर्मेट लिखें — जैसे 30/8/42 या 22/300 (तार/माइक्रोन)
                  </span>
                )}
              </form>
            )}
          </div>

          {/* [TL-CABLE-F-PG-04: Digital Split Summary Strip — Fixed bottom on mobile, top on desktop] */}
          <div className="fixed bottom-1.5 inset-x-[3px] lg:static lg:inset-x-auto z-30 grid grid-cols-2 divide-x divide-slate-200/80 rounded-2xl border border-slate-200 bg-white/95 lg:bg-gradient-to-r lg:from-amber-50/45 lg:via-white lg:to-blue-50/45 backdrop-blur-md lg:backdrop-blur-none shadow-[0_-4px_20px_rgba(15,23,42,0.12)] lg:shadow-xs">
            {summaryStats.map((item, idx) => (
              <div key={item.label} className="px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wide text-slate-500 truncate">{item.label}</div>
                  <div className="text-[10px] sm:text-xs font-semibold text-slate-400 tabular-nums truncate">{item.sub}</div>
                </div>
                <div className={`text-base sm:text-xl font-black tracking-tight tabular-nums shrink-0 ${
                  idx === 0 ? "text-amber-600" : result.isBundleWeightOverridden ? "text-emerald-600" : "text-blue-700"
                }`}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          {result.warnings.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                {result.warnings.map((w, i) => (
                  <div key={i}>{w}</div>
                ))}
              </div>
            </div>
          )}

          {/* [TL-CABLE-F-PG-05: Clean 2-Column Workspace] */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* LEFT: COMPACT INPUTS */}
            <div className="lg:col-span-6 space-y-2.5">
              {/* Cable Spec Card (Soft Amber Digital Tint) */}
              <div className="p-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 hover:border-amber-300/80 transition-colors space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-amber-950 uppercase tracking-wide flex items-center gap-1.5 whitespace-nowrap">
                    <span className="w-5 h-5 rounded-md bg-amber-500 text-white inline-flex items-center justify-center text-[11px] font-black shadow-xs shrink-0">1</span>
                    Core &amp; Gauge Spec
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={toggleMixMode}
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border transition-all whitespace-nowrap ${
                        spec.isMixMode
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100"
                      }`}
                      title="Copper + CCA ya alag gauge mix karein"
                    >
                      {spec.isMixMode ? "✓ Mix ON" : "+ Mix (CCA/गेज)"}
                    </button>
                    <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 whitespace-nowrap">
                      {result.totalCores}C • {result.totalStrands} तार
                    </span>
                  </div>
                </div>

                {/* Matrix Header */}
                <div className="grid grid-cols-[62px_1fr_1fr_1fr] gap-1.5 items-center text-[10px] font-bold text-slate-400 uppercase px-0.5">
                  <span>Type</span>
                  <span>Cores</span>
                  <span>Wire</span>
                  <span>Inner OD</span>
                </div>

                {/* Main Row */}
                <div className="grid grid-cols-[62px_1fr_1fr_1fr] gap-1.5 items-center">
                  <div className="leading-tight">
                    <div className="flex items-center gap-1 text-xs font-extrabold text-red-600">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                      Main
                    </div>
                    <div className="pl-2.5 text-[10px] font-semibold text-slate-400">Power</div>
                  </div>
                  <CompactInput value={spec.powerCores} onChange={(v) => updateField("powerCores", v)} />
                  {spec.isMixMode ? (
                    <div className="px-2.5 py-1.5 bg-amber-50 border border-amber-200 rounded-lg text-sm font-black text-amber-900 text-center">
                      {result.powerTotalStrands}
                    </div>
                  ) : (
                    <CompactInput value={spec.powerStrands} onChange={(v) => updateField("powerStrands", v)} />
                  )}
                  <CompactInput step={0.05} value={spec.powerInnerOdMm} onChange={(v) => updateField("powerInnerOdMm", v)} unit="mm" />
                </div>

                {/* Extra Row */}
                <div className="grid grid-cols-[62px_1fr_1fr_1fr] gap-1.5 items-center">
                  <div className="leading-tight">
                    <div className="flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                      Extra
                    </div>
                    <div className="pl-2.5 text-[10px] font-semibold text-slate-400">Data</div>
                  </div>
                  <CompactInput value={spec.dataCores} onChange={(v) => updateField("dataCores", v)} />
                  {spec.isMixMode ? (
                    <div className="px-2.5 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm font-black text-emerald-900 text-center">
                      {result.dataTotalStrands}
                    </div>
                  ) : (
                    <CompactInput value={spec.dataStrands} onChange={(v) => updateField("dataStrands", v)} />
                  )}
                  <CompactInput step={0.05} value={spec.dataInnerOdMm} onChange={(v) => updateField("dataInnerOdMm", v)} unit="mm" />
                </div>

                {/* Mix Rows when Mix ON */}
                {spec.isMixMode && (
                  <div className="space-y-2 pt-1.5 border-t border-slate-100">
                    <StrandMixSection
                      label="Main Mix"
                      dotClass="bg-red-500"
                      cores={spec.powerCores}
                      items={spec.powerMixItems}
                      onAdd={() => addMixItem("power")}
                      onUpdate={(id, patch) => updateMixItem("power", id, patch)}
                      onRemove={(id) => removeMixItem("power", id)}
                      onSplitHalf={(id) => splitMixItemHalf("power", id)}
                    />
                    <StrandMixSection
                      label="Extra Mix"
                      dotClass="bg-emerald-600"
                      cores={spec.dataCores}
                      items={spec.dataMixItems}
                      onAdd={() => addMixItem("data")}
                      onUpdate={(id, patch) => updateMixItem("data", id, patch)}
                      onRemove={(id) => removeMixItem("data", id)}
                      onSplitHalf={(id) => splitMixItemHalf("data", id)}
                    />
                  </div>
                )}

                {/* Gauge + Micrometer + Outer OD */}
                <div className={`grid gap-1.5 pt-2 border-t border-slate-100 ${spec.isMixMode ? "grid-cols-1" : "grid-cols-3"}`}>
                  {!spec.isMixMode && (
                    <>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-0.5">Gauge (SWG)</label>
                        <select
                          value={result.nearestSwg?.swg ?? "custom"}
                          onChange={(e) => {
                            const match = SWG_TABLE.find((s) => s.swg === parseInt(e.target.value, 10));
                            if (match) updateField("wireDiameterMm", match.mm);
                          }}
                          className="w-full px-2 py-1.5 bg-white border border-slate-200/90 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
                        >
                          <option value="custom">Custom</option>
                          {SWG_TABLE.map((s) => (
                            <option key={s.swg} value={s.swg}>{s.swg} SWG</option>
                          ))}
                        </select>
                      </div>
                      <CompactInput
                        label="Micrometer"
                        value={result.microns}
                        onChange={(m) => updateField("wireDiameterMm", m / 1000)}
                        unit="μm"
                      />
                    </>
                  )}
                  <CompactInput
                    label="Outer OD"
                    step={0.1}
                    value={spec.outerOdMm}
                    onChange={(v) => updateField("outerOdMm", v)}
                    unit="mm"
                  />
                </div>
              </div>

              {/* Rates Card (Soft Blue Digital Tint) */}
              <div className="p-3 rounded-2xl border border-blue-200/80 bg-blue-50/40 hover:border-blue-300/80 transition-colors space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-black text-blue-950 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-blue-600 text-white inline-flex items-center justify-center text-[11px] font-black shadow-xs">2</span>
                    Material Rates (₹/kg)
                  </div>
                  {isLoggedIn ? (
                    <span
                      title={`Synced to account: ${userEmail ?? ""}`}
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        syncStatus === "syncing"
                          ? "bg-blue-100 text-blue-700 border-blue-200"
                          : syncStatus === "error"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {syncStatus === "error" ? (
                        <CloudOff className="w-3 h-3" />
                      ) : (
                        <Cloud className="w-3 h-3" />
                      )}
                      {syncStatus === "syncing"
                        ? "Saving..."
                        : syncStatus === "error"
                          ? "Local Only"
                          : "Cloud Saved"}
                    </span>
                  ) : (
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/90 hover:bg-blue-100/70 text-blue-700 border border-blue-200 transition-colors"
                      title="Login to save rates & presets across all devices"
                    >
                      <Cloud className="w-3 h-3" />
                      Login to Sync
                    </Link>
                  )}
                </div>
                <div className={`grid gap-1.5 ${result.hasCca ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
                  <CompactInput label="Copper ₹/kg" step={5} value={spec.conductorRatePerKg} onChange={(v) => updateField("conductorRatePerKg", v)} />
                  {result.hasCca && (
                    <CompactInput label="CCA ₹/kg" step={5} value={spec.ccaRatePerKg} onChange={(v) => updateField("ccaRatePerKg", v)} />
                  )}
                  <CompactInput label="Inner LD ₹/kg" value={spec.innerRatePerKg} onChange={(v) => updateField("innerRatePerKg", v)} />
                  <CompactInput label="Outer DOP ₹/kg" value={spec.outerRatePerKg} onChange={(v) => updateField("outerRatePerKg", v)} />
                </div>
              </div>

              {/* Bundle Scale Weight Match Card (Soft Emerald Digital Tint) */}
              <div className={`p-3 rounded-2xl border space-y-2 transition-colors ${
                result.isBundleWeightOverridden
                  ? "border-emerald-300 bg-emerald-50/70"
                  : "border-emerald-200/80 bg-emerald-50/35 hover:border-emerald-300/80"
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-emerald-950 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-600 text-white inline-flex items-center justify-center text-[11px] font-black shadow-xs">3</span>
                    Bundle Kaanta Weight
                  </span>
                  {result.isBundleWeightOverridden ? (
                    <button
                      type="button"
                      onClick={() => updateField("actualBundleWeightKg", null)}
                      className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-100"
                    >
                      Reset Auto
                    </button>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 border border-emerald-200/80 text-emerald-700">
                      फार्मूला मोड
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <CompactInput
                    label="Bundle Length"
                    step={10}
                    min={1}
                    value={spec.bundleLengthMeters}
                    onChange={(v) => updateField("bundleLengthMeters", Math.max(1, v))}
                    unit="m"
                  />
                  <CompactInput
                    label="Actual Weight (काँटा)"
                    placeholder={`Auto ${result.theoreticalBundleWeightKg.toFixed(2)}`}
                    value={spec.actualBundleWeightKg}
                    onChange={(v) => updateField("actualBundleWeightKg", v > 0 ? v : null)}
                    onEmpty={() => updateField("actualBundleWeightKg", null)}
                    unit="kg"
                  />
                </div>

                <div className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-between gap-2 ${
                  result.isBundleWeightOverridden
                    ? "bg-emerald-100/70 text-emerald-900 border border-emerald-200/80"
                    : "bg-slate-100/80 text-slate-600"
                }`}>
                  <span className="truncate">
                    {result.isBundleWeightOverridden ? (
                      <>
                        {result.isSingleLayerInsulation ? "Inner PVC" : "Outer DOP"}{" "}
                        <strong>
                          {result.outerWeightDiffKg >= 0 ? "+" : ""}
                          {result.outerWeightDiffKg.toFixed(2)} kg
                        </strong>{" "}
                        <span className="opacity-75">(vs {result.theoreticalBundleWeightKg.toFixed(2)} kg)</span>
                      </>
                    ) : (
                      <>
                        Formula {spec.bundleLengthMeters}m ={" "}
                        <strong>{result.theoreticalBundleWeightKg.toFixed(2)} kg</strong>
                      </>
                    )}
                  </span>
                  <span className="font-black tabular-nums shrink-0">
                    {formatInr(result.perBundle.totalCost)}
                  </span>
                </div>
              </div>

              {/* Collapsible Advanced Settings */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((p) => !p)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-slate-100/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                      Density, Wastage &amp; Labour
                    </div>
                    <div className="text-[10px] font-semibold text-slate-400 truncate mt-0.5">
                      Cu {spec.conductorDensity} • LD {spec.innerDensity} • DOP {spec.outerDensity} • Lay {spec.copperLayPercent}% • Labour {spec.labourMode === "percent" ? `${spec.labourValue ?? 0}%` : `₹${spec.labourValue ?? 0}/m`}
                    </div>
                  </div>
                  {showAdvanced ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />}
                </button>

                {showAdvanced && (
                  <div className="p-3 pt-2.5 border-t border-slate-200 bg-white space-y-2.5">
                    {/* Row 1: Compact 1-line Labour (Auto-saved) */}
                    <div className="p-2 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex items-center gap-2">
                      <div className="shrink-0 space-y-1">
                        <div className="text-[10px] font-extrabold text-emerald-800 uppercase">
                          Labour • Auto-Saved
                        </div>
                        <div className="inline-flex rounded-lg bg-white border border-emerald-200 p-0.5">
                          <button
                            type="button"
                            onClick={() => updateField("labourMode", "percent")}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition-colors ${
                              spec.labourMode !== "per_meter"
                                ? "bg-slate-900 text-white"
                                : "text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            % पर
                          </button>
                          <button
                            type="button"
                            onClick={() => updateField("labourMode", "per_meter")}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition-colors ${
                              spec.labourMode === "per_meter"
                                ? "bg-slate-900 text-white"
                                : "text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            ₹/m
                          </button>
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <CompactInput
                          step={spec.labourMode === "per_meter" ? 0.25 : 0.5}
                          value={spec.labourValue ?? 0}
                          onChange={(v) => updateField("labourValue", v)}
                          unit={spec.labourMode === "per_meter" ? "₹/m" : "%"}
                        />
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] font-bold text-slate-400">प्रति m</div>
                        <div className="text-xs font-black text-emerald-700">
                          {formatInr(result.effectiveOverheadPerMeter)}
                        </div>
                      </div>
                    </div>

                    {/* Row 2: 3-Column Compact Material Types + Densities */}
                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5 truncate">Conductor</label>
                        <select
                          value={CONDUCTOR_PRESETS.find((c) => c.density === spec.conductorDensity)?.id ?? "custom"}
                          onChange={(e) => {
                            const found = CONDUCTOR_PRESETS.find((c) => c.id === e.target.value);
                            if (found) applyMaterialPreset({ conductorDensity: found.density, conductorRatePerKg: found.defaultRatePerKg });
                          }}
                          className="w-full px-1.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-800"
                        >
                          {CONDUCTOR_PRESETS.map((c) => (
                            <option key={c.id} value={c.id}>{c.label}</option>
                          ))}
                          <option value="custom">Custom</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5 truncate">Inner Dana</label>
                        <select
                          value={INNER_DANA_PRESETS.find((d) => d.density === spec.innerDensity)?.id ?? "custom"}
                          onChange={(e) => {
                            const found = INNER_DANA_PRESETS.find((d) => d.id === e.target.value);
                            if (found) applyMaterialPreset({ innerDensity: found.density, innerRatePerKg: found.defaultRatePerKg });
                          }}
                          className="w-full px-1.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-800"
                        >
                          {INNER_DANA_PRESETS.map((d) => (
                            <option key={d.id} value={d.id}>{d.label}</option>
                          ))}
                          <option value="custom">Custom</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5 truncate">Outer Dana</label>
                        <select
                          value={OUTER_DANA_PRESETS.find((d) => d.density === spec.outerDensity)?.id ?? "custom"}
                          onChange={(e) => {
                            const found = OUTER_DANA_PRESETS.find((d) => d.id === e.target.value);
                            if (found) applyMaterialPreset({ outerDensity: found.density, outerRatePerKg: found.defaultRatePerKg });
                          }}
                          className="w-full px-1.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-800"
                        >
                          {OUTER_DANA_PRESETS.map((d) => (
                            <option key={d.id} value={d.id}>{d.label}</option>
                          ))}
                          <option value="custom">Custom</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <CompactInput label="Cu Density" step={0.01} value={spec.conductorDensity} onChange={(v) => updateField("conductorDensity", v)} />
                      <CompactInput label="LD Density" step={0.01} value={spec.innerDensity} onChange={(v) => updateField("innerDensity", v)} />
                      <CompactInput label="DOP Density" step={0.01} value={spec.outerDensity} onChange={(v) => updateField("outerDensity", v)} />
                    </div>

                    {/* Row 3: Lay & Wastage */}
                    <div className="grid grid-cols-3 gap-1.5">
                      <CompactInput label="Lay %" step={0.5} value={spec.copperLayPercent} onChange={(v) => updateField("copperLayPercent", v)} unit="%" />
                      <CompactInput label="Cu Waste" step={0.5} value={spec.copperWastagePercent} onChange={(v) => updateField("copperWastagePercent", v)} unit="%" />
                      <CompactInput label="PVC Waste" step={0.5} value={spec.danaWastagePercent} onChange={(v) => updateField("danaWastagePercent", v)} unit="%" />
                    </div>

                    <button
                      type="button"
                      onClick={toggleSwgChart}
                      className="text-[11px] font-bold text-blue-600 hover:underline"
                    >
                      {showSwgChart ? "Hide SWG Chart" : "Show SWG ↔ Micrometer Chart"}
                    </button>
                    {showSwgChart && (
                      <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                        <table className="w-full text-[11px] text-left">
                          <thead>
                            <tr className="text-slate-500 border-b border-slate-200">
                              <th className="py-1 px-2">SWG</th>
                              <th className="py-1 px-2">mm</th>
                              <th className="py-1 px-2">Micrometer</th>
                            </tr>
                          </thead>
                          <tbody>
                            {SWG_TABLE.map((row) => (
                              <tr
                                key={row.swg}
                                onClick={() => updateField("wireDiameterMm", row.mm)}
                                className="cursor-pointer hover:bg-amber-100/60 border-b border-slate-100 last:border-0"
                              >
                                <td className="py-1 px-2 font-bold">{row.swg}</td>
                                <td className="py-1 px-2">{row.mm.toFixed(3)}</td>
                                <td className="py-1 px-2 font-bold text-amber-700">{row.microns}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: COMPACT VISUAL + COMPLETE BREAKUP */}
            <div className="lg:col-span-6 space-y-2.5">
              {/* Compact Side-by-Side Visual + Cost Share Card */}
              <div className="p-2.5 sm:p-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 flex flex-row items-center gap-3">
                <CableCrossSectionSvg
                  spec={spec}
                  powerStrands={result.powerTotalStrands}
                  dataStrands={result.dataTotalStrands}
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-slate-800">
                    <span className="truncate">Per Meter Share</span>
                    <span className="text-[10px] font-bold text-slate-500 tabular-nums shrink-0">
                      {result.totalCopperAreaMm2.toFixed(2)}mm² • ~{result.approxJacketWallMm.toFixed(2)}mm
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-slate-200">
                    {costShareSegments.map((seg) => (
                      <div key={seg.label} style={{ width: `${seg.pct}%` }} className={`${seg.colorClass} h-full transition-all`} />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] font-bold text-slate-600 tabular-nums">
                    {costShareSegments.map((seg) => (
                      <span key={seg.label} className="flex items-center gap-1 truncate">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${seg.colorClass}`} />
                        {seg.label}: {seg.pct.toFixed(1)}%
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Material & ₹ Table (1m + Bundle, zero mobile overflow) */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase text-[10px]">
                        <th className="py-2.5 px-3">Material</th>
                        {columns.map((col, idx) => (
                          <th key={idx} className="py-2.5 px-2.5 text-right whitespace-nowrap">{col.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-800 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                            Copper
                          </div>
                          <div className="text-[10px] text-slate-400 pl-3.5">
                            ₹{spec.conductorRatePerKg}/kg • {spec.powerCores}×{result.powerTotalStrands}
                            {spec.dataCores > 0 ? ` + ${spec.dataCores}×${result.dataTotalStrands}` : ""}
                          </div>
                        </td>
                        {columns.map((col, idx) => (
                          <td key={idx} className="py-2.5 px-2.5 text-right tabular-nums">
                            <div className="font-black text-slate-900">{formatInr(col.copperCost)}</div>
                            <div className="text-[10px] font-semibold text-amber-700">{formatWeight(col.totalCopperGrams)}</div>
                          </td>
                        ))}
                      </tr>
                      <tr className="bg-slate-50/50 text-[10px] text-slate-500">
                        <td className="py-1.5 px-3 pl-6 font-semibold">↳ Main / Extra</td>
                        {columns.map((col, idx) => (
                          <td key={idx} className="py-1.5 px-2.5 text-right font-medium whitespace-nowrap tabular-nums">
                            {formatWeight(col.powerCopperGrams)} / {formatWeight(col.dataCopperGrams)}
                          </td>
                        ))}
                      </tr>
                      {result.hasCca && (
                        <>
                          <tr>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-cyan-500 shrink-0" />
                                CCA Wire
                              </div>
                              <div className="text-[10px] text-slate-400 pl-3.5">₹{spec.ccaRatePerKg}/kg (Density {spec.ccaDensity})</div>
                            </td>
                            {columns.map((col, idx) => (
                              <td key={idx} className="py-2.5 px-2.5 text-right tabular-nums">
                                <div className="font-black text-slate-900">{formatInr(col.ccaCost)}</div>
                                <div className="text-[10px] font-semibold text-cyan-700">{formatWeight(col.totalCcaGrams)}</div>
                              </td>
                            ))}
                          </tr>
                          <tr className="bg-slate-50/50 text-[10px] text-slate-500">
                            <td className="py-1.5 px-3 pl-6 font-semibold">↳ Main / Extra CCA</td>
                            {columns.map((col, idx) => (
                              <td key={idx} className="py-1.5 px-2.5 text-right font-medium whitespace-nowrap tabular-nums">
                                {formatWeight(col.powerCcaGrams)} / {formatWeight(col.dataCcaGrams)}
                              </td>
                            ))}
                          </tr>
                        </>
                      )}
                      <tr>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-800 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                            Inner LD / Hard
                          </div>
                          <div className="text-[10px] text-slate-400 pl-3.5">₹{spec.innerRatePerKg}/kg</div>
                        </td>
                        {columns.map((col, idx) => (
                          <td key={idx} className="py-2.5 px-2.5 text-right tabular-nums">
                            <div className="font-black text-slate-900">{formatInr(col.innerDanaCost)}</div>
                            <div className="text-[10px] font-semibold text-indigo-600">{formatWeight(col.innerDanaGrams)}</div>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-800 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                            Outer DOP PVC
                          </div>
                          <div className="text-[10px] text-slate-400 pl-3.5">₹{spec.outerRatePerKg}/kg</div>
                        </td>
                        {columns.map((col, idx) => (
                          <td key={idx} className="py-2.5 px-2.5 text-right tabular-nums">
                            <div className="font-black text-slate-900">{formatInr(col.outerDanaCost)}</div>
                            <div className="text-[10px] font-semibold text-blue-600">{formatWeight(col.outerDanaGrams)}</div>
                          </td>
                        ))}
                      </tr>
                      {result.effectiveOverheadPerMeter > 0 && (
                        <tr>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-800">
                              Labour ({spec.labourMode === "per_meter" ? `₹${spec.labourValue ?? 0}/m` : `${spec.labourValue ?? 0}%`})
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {formatInr(result.effectiveOverheadPerMeter)}/m
                            </div>
                          </td>
                          {columns.map((col, idx) => (
                            <td key={idx} className="py-2.5 px-2.5 text-right font-black text-emerald-700">{formatInr(col.overheadCost)}</td>
                          ))}
                        </tr>
                      )}
                      <tr className="bg-slate-900 text-white">
                        <td className="py-3 px-3 font-black">TOTAL</td>
                        {columns.map((col, idx) => (
                          <td key={idx} className="py-3 px-2.5 text-right">
                            <div className="font-black text-amber-400">{formatInr(col.totalCost)}</div>
                            <div className="text-[10px] font-semibold text-slate-300">{formatWeight(col.totalCableGrams)}</div>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
          <div className="h-14 lg:hidden" />
            </>
          )}
        </div>
      </div>

      <ProUpgradeModal
        open={showProModal}
        onClose={() => setShowProModal(false)}
        onUpgraded={refreshProStatus}
      />

      {showStaffModal && (
        <SupervisorStaffModal onClose={() => setShowStaffModal(false)} />
      )}
    </div>
  );
}

export default function CableCalculatorPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm font-semibold text-slate-400">Loading Calculator...</div>}>
      <CableCalculatorInner />
    </Suspense>
  );
}
