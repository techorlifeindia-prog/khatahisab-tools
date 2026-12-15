// [TL-DATACABLE-F-CM: Ready Data Cable Assembly Calculator View]
"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Check, Copy, Crown, Pencil, Phone, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import ActionMenu from "@/components/ActionMenu";
import { formatInr } from "./cableMath";
import {
  calculateDataCableAssembly,
  ConnectorPreset,
  DataCableAssemblyInput,
  DEFAULT_DATA_CABLE_INPUT,
  SavedReadyCablePreset,
  SIDE_A_PRESETS,
  SIDE_B_PRESETS,
} from "./dataCableMath";

const STORAGE_KEY = "kh_data_cable_assembly_v1";

function normalizeWaPhone(raw?: string): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11) return digits;
  return "";
}

function toTitleCase(str: string): string {
  return str
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedParsed: DataCableAssemblyInput = DEFAULT_DATA_CABLE_INPUT;

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): DataCableAssemblyInput {
  if (typeof window === "undefined") return DEFAULT_DATA_CABLE_INPUT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    cachedParsed = raw
      ? { ...DEFAULT_DATA_CABLE_INPUT, ...(JSON.parse(raw) as Partial<DataCableAssemblyInput>) }
      : DEFAULT_DATA_CABLE_INPUT;
    return cachedParsed;
  } catch {
    return DEFAULT_DATA_CABLE_INPUT;
  }
}

function getServerSnapshot(): DataCableAssemblyInput {
  return DEFAULT_DATA_CABLE_INPUT;
}

function writeStorage(next: DataCableAssemblyInput) {
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedParsed = next;
    } catch {
      // Ignore quota errors
    }
  }
  listeners.forEach((cb) => cb());
}

const DEFAULT_COLORS: ConnectorPreset[] = [
  { id: "Black", label: "Black", defaultRate: 0 },
  { id: "Blue", label: "Blue", defaultRate: 0 },
  { id: "Grey", label: "Grey", defaultRate: 0 },
  { id: "Red", label: "Red", defaultRate: 0 },
  { id: "Red TP", label: "Red TP", defaultRate: 0 },
  { id: "White", label: "White", defaultRate: 0 },
];

interface CustomConnectorsStore {
  sideA: ConnectorPreset[];
  sideB: ConnectorPreset[];
  colors?: ConnectorPreset[];
  initialized?: boolean;
}
const CONN_STORAGE_KEY = "kh_custom_connectors_v1";
const DEFAULT_CONN_STORE: CustomConnectorsStore = {
  sideA: SIDE_A_PRESETS,
  sideB: SIDE_B_PRESETS,
  colors: DEFAULT_COLORS,
  initialized: true,
};
const connListeners = new Set<() => void>();
let cachedConnRaw: string | null = null;
let cachedConnParsed: CustomConnectorsStore = DEFAULT_CONN_STORE;

function subscribeConn(cb: () => void) {
  connListeners.add(cb);
  return () => connListeners.delete(cb);
}
function getConnSnapshot(): CustomConnectorsStore {
  if (typeof window === "undefined") return DEFAULT_CONN_STORE;
  try {
    const raw = window.localStorage.getItem(CONN_STORAGE_KEY);
    if (raw === cachedConnRaw) return cachedConnParsed;
    cachedConnRaw = raw;
    if (!raw) {
      cachedConnParsed = DEFAULT_CONN_STORE;
      return cachedConnParsed;
    }
    const parsed = JSON.parse(raw) as Partial<CustomConnectorsStore>;
    if (parsed.initialized) {
      cachedConnParsed = {
        sideA: Array.isArray(parsed.sideA) && parsed.sideA.length > 0 ? parsed.sideA : SIDE_A_PRESETS,
        sideB: Array.isArray(parsed.sideB) && parsed.sideB.length > 0 ? parsed.sideB : SIDE_B_PRESETS,
        colors: Array.isArray(parsed.colors) && parsed.colors.length > 0 ? parsed.colors : DEFAULT_COLORS,
        initialized: true,
      };
    } else {
      cachedConnParsed = {
        sideA: [...SIDE_A_PRESETS, ...(Array.isArray(parsed.sideA) ? parsed.sideA : [])],
        sideB: [...SIDE_B_PRESETS, ...(Array.isArray(parsed.sideB) ? parsed.sideB : [])],
        colors: DEFAULT_COLORS,
        initialized: true,
      };
    }
    return cachedConnParsed;
  } catch {
    return DEFAULT_CONN_STORE;
  }
}
function getConnServerSnapshot(): CustomConnectorsStore {
  return DEFAULT_CONN_STORE;
}
function writeConnStorage(next: CustomConnectorsStore) {
  const normalized: CustomConnectorsStore = { ...next, initialized: true };
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(normalized);
      window.localStorage.setItem(CONN_STORAGE_KEY, serialized);
      cachedConnRaw = serialized;
      cachedConnParsed = normalized;
    } catch {
      // Ignore quota errors
    }
  }
  connListeners.forEach((cb) => cb());
}

function FieldInput({
  label,
  value,
  onChange,
  unit,
  step = 0.1,
}: {
  label?: string;
  value: number;
  onChange: (val: number) => void;
  unit?: string;
  step?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const displayValue = draft !== null ? draft : String(value);

  return (
    <div className="min-w-0">
      {label && (
        <label className="block text-[10px] font-bold text-slate-500 mb-0.5 truncate">
          {label}
        </label>
      )}
      <div className="flex items-center gap-1 w-full max-w-[82px] sm:max-w-[90px] px-2 py-1.5 bg-white border border-slate-200 rounded-lg focus-within:ring-2 focus-within:ring-blue-500/30">
        <input
          type="number"
          min={0}
          step={step}
          value={displayValue}
          onFocus={() => setDraft(String(value))}
          onWheel={(e) => (e.currentTarget as HTMLInputElement).blur()}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            if (raw === "") return;
            const parsed = Number(raw);
            if (Number.isFinite(parsed) && parsed >= 0) onChange(parsed);
          }}
          onBlur={() => {
            if (draft === "") onChange(0);
            setDraft(null);
          }}
          className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-bold text-slate-900 text-left focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        {unit && (
          <span className="text-[10px] font-bold text-slate-400 shrink-0 select-none">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

function ConnectorSelector({
  label,
  presetId,
  customLabel,
  currentRate,
  presets,
  placeholder,
  onSelectPreset,
  onChangeCustomLabel,
  onSaveConnector,
  onDeleteConnector,
}: {
  label: string;
  presetId: string;
  customLabel?: string;
  currentRate: number;
  presets: ConnectorPreset[];
  placeholder: string;
  onSelectPreset: (nextId: string) => void;
  onChangeCustomLabel: (val: string) => void;
  onSaveConnector: (name: string, rate: number, existingId?: string) => void;
  onDeleteConnector: (id: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const isEditOpen = presetId === "custom" || editingId !== null;

  return (
    <div>
      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{label}</label>
      {isEditOpen ? (
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={customLabel ?? ""}
            onChange={(e) => onChangeCustomLabel(e.target.value)}
            placeholder={placeholder}
            className="w-full min-w-0 px-2 py-1.5 bg-white border border-blue-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
          />
          <button
            type="button"
            onClick={() => {
              const name = (customLabel ?? "").trim();
              if (!name) return;
              onSaveConnector(name, currentRate, editingId ?? undefined);
              setEditingId(null);
            }}
            className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
            title={editingId ? "Update connector" : "Save connector to list"}
            aria-label="Save connector"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              if (presetId === "custom") onSelectPreset(presets[0].id);
            }}
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-800 shrink-0"
            title="Cancel"
            aria-label="Cancel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <select
            value={presetId}
            onChange={(e) => onSelectPreset(e.target.value)}
            className="w-full min-w-0 px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
            <option value="custom">+ Add Custom...</option>
          </select>
          <ActionMenu
            ariaLabel={`${label} actions`}
            items={[
              {
                label: "Edit",
                icon: <Pencil className="w-3.5 h-3.5" />,
                onClick: () => {
                  const current = presets.find((p) => p.id === presetId);
                  onChangeCustomLabel(current?.label ?? "");
                  setEditingId(presetId);
                },
              },
              ...(presets.length > 1
                ? [
                    {
                      label: "Delete",
                      icon: <Trash2 className="w-3.5 h-3.5" />,
                      danger: true,
                      confirmText: `Delete "${presets.find((p) => p.id === presetId)?.label ?? "this item"}"?`,
                      onClick: () => onDeleteConnector(presetId),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      )}
    </div>
  );
}

const LENGTH_PRESETS = [
  { mm: 300, label: "300mm (PB)" },
  { mm: 915, label: "915mm" },
  { mm: 1000, label: "1m" },
  { mm: 1200, label: "1.2m" },
  { mm: 1500, label: "1.5m" },
];

export default function DataCableAssemblyView({
  autoWireRatePerMeter,
  autoBundleLengthMeters,
  rawCableLabel,
  isLoggedIn,
  isPro,
  savedPresets,
  onSavePreset,
  onDeletePreset,
  onRequirePro,
}: {
  autoWireRatePerMeter: number;
  autoBundleLengthMeters: number;
  rawCableLabel: string;
  isLoggedIn: boolean;
  isPro: boolean;
  savedPresets: SavedReadyCablePreset[];
  onSavePreset: (preset: SavedReadyCablePreset) => void;
  onDeletePreset: (id: string) => void;
  onRequirePro: () => void;
}) {
  const input = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const customConn = useSyncExternalStore(subscribeConn, getConnSnapshot, getConnServerSnapshot);
  const allSideAPresets = useMemo(
    () =>
      [...customConn.sideA].sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true })
      ),
    [customConn.sideA]
  );
  const allSideBPresets = useMemo(
    () =>
      [...customConn.sideB].sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true })
      ),
    [customConn.sideB]
  );
  const allColorPresets = useMemo(
    () =>
      [...(customConn.colors ?? DEFAULT_COLORS)].sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true })
      ),
    [customConn.colors]
  );
  const [colorDraft, setColorDraft] = useState("");
  const [isCustomColorOpen, setIsCustomColorOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [partyFilter, setPartyFilter] = useState<string>("all");
  const [copiedPartyList, setCopiedPartyList] = useState(false);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [isEditingInCalc, setIsEditingInCalc] = useState(false);
  const [customerNameInput, setCustomerNameInput] = useState("");
  const [customerMobileInput, setCustomerMobileInput] = useState("");
  const [isEditingPartyPhone, setIsEditingPartyPhone] = useState(false);
  const [partyPhoneDraft, setPartyPhoneDraft] = useState("");
  const [itemNameInput, setItemNameInput] = useState("");

  const result = useMemo(
    () => calculateDataCableAssembly(input, autoWireRatePerMeter, autoBundleLengthMeters),
    [input, autoWireRatePerMeter, autoBundleLengthMeters]
  );

  const visibleSaved = useMemo(
    () => (isLoggedIn ? (isPro ? savedPresets : savedPresets.slice(0, 1)) : []),
    [isLoggedIn, isPro, savedPresets]
  );
  const canAddNew = isLoggedIn && (isPro || visibleSaved.length < 1);
  const canSaveCurrent =
    isLoggedIn &&
    (isPro ||
      Boolean(selectedPresetId && visibleSaved.some((p) => p.id === selectedPresetId)) ||
      visibleSaved.length < 1);
  const customerNames = useMemo(
    () =>
      Array.from(new Set(visibleSaved.map((p) => p.customerName.trim()).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true })
      ),
    [visibleSaved]
  );
  const filteredSaved = useMemo(
    () => (partyFilter === "all" ? visibleSaved : visibleSaved.filter((p) => p.customerName === partyFilter)),
    [visibleSaved, partyFilter]
  );
  const activePartyMobile = useMemo(
    () => filteredSaved.find((p) => p.customerMobile?.trim())?.customerMobile?.trim() ?? "",
    [filteredSaved]
  );

  const activeSaved = visibleSaved.find((p) => p.id === selectedPresetId) ?? null;

  const sideALabel =
    input.sideAPresetId === "custom"
      ? input.sideALabel?.trim() || "Custom USB"
      : allSideAPresets.find((p) => p.id === input.sideAPresetId)?.label ?? "USB";
  const sideBLabel =
    input.sideBPresetId === "custom"
      ? input.sideBLabel?.trim() || "Custom Connector"
      : allSideBPresets.find((p) => p.id === input.sideBPresetId)?.label ?? "Connector";
  const defaultSpecTitle = `${sideALabel} → ${sideBLabel} (${input.cuttingLengthMm}mm)`;

  const saveCurrentPresetDirect = (target: SavedReadyCablePreset, customTitle?: string) => {
    const wireSpec = (input.wireSpec || rawCableLabel).trim();
    const color = (input.color || "Red").trim();
    const autoTitle = `${wireSpec} • ${input.cuttingLengthMm}mm • ${color}`;
    const cableTitle = customTitle?.trim() || autoTitle;
    onSavePreset({
      ...target,
      cableTitle,
      wireSpec,
      color,
      quotedPrice: Number(result.sellingPricePerPiece.toFixed(2)),
      costPrice: Number(result.totalCostPerPiece.toFixed(2)),
      specSummary: `${wireSpec} • ${input.cuttingLengthMm}mm • ${color} • ${sideALabel}→${sideBLabel}`,
      input: { ...input },
      updatedAt: new Date().toISOString(),
    });
  };

  const handlePrimaryAction = () => {
    if (!canSaveCurrent) {
      onRequirePro();
      return;
    }
    if (activeSaved) {
      saveCurrentPresetDirect(activeSaved, partyFilter !== "all" && isEditingInCalc ? itemNameInput : undefined);
      setShowSaveForm(false);
      setIsEditingInCalc(false);
      return;
    }
    if (partyFilter !== "all") {
      if (!canAddNew) {
        onRequirePro();
        return;
      }
      const wireSpec = (input.wireSpec || rawCableLabel).trim();
      const color = (input.color || "Red").trim();
      const autoTitle = `${wireSpec} • ${input.cuttingLengthMm}mm • ${color}`;
      const id = `dc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      onSavePreset({
        id,
        customerName: partyFilter,
        ...(activePartyMobile ? { customerMobile: activePartyMobile } : {}),
        cableTitle: itemNameInput.trim() || autoTitle,
        wireSpec,
        color,
        quotedPrice: Number(result.sellingPricePerPiece.toFixed(2)),
        costPrice: Number(result.totalCostPerPiece.toFixed(2)),
        specSummary: `${wireSpec} • ${input.cuttingLengthMm}mm • ${color} • ${sideALabel}→${sideBLabel}`,
        input: { ...input },
        updatedAt: new Date().toISOString(),
      });
      setSelectedPresetId(id);
      setIsEditingInCalc(false);
      return;
    }
    setCustomerNameInput("");
    setCustomerMobileInput("");
    setShowSaveForm((p) => !p);
  };

  const handleSaveCustomerCable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSaveCurrent) {
      onRequirePro();
      return;
    }
    const customerName = toTitleCase(customerNameInput);
    const customerMobile = customerMobileInput.trim();
    const wireSpec = (input.wireSpec || rawCableLabel).trim();
    const color = (input.color || "Red").trim();
    if (!customerName) return;

    const id = activeSaved?.id ?? `dc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cableTitle = `${wireSpec} • ${input.cuttingLengthMm}mm • ${color}`;
    const preset: SavedReadyCablePreset = {
      id,
      customerName,
      ...(customerMobile ? { customerMobile } : {}),
      cableTitle,
      wireSpec,
      color,
      quotedPrice: Number(result.sellingPricePerPiece.toFixed(2)),
      costPrice: Number(result.totalCostPerPiece.toFixed(2)),
      specSummary: `${wireSpec} • ${input.cuttingLengthMm}mm • ${color} • ${sideALabel}→${sideBLabel}`,
      input: { ...input },
      updatedAt: new Date().toISOString(),
    };
    onSavePreset(preset);
    setSelectedPresetId(id);
    setPartyFilter(customerName);
    setShowSaveForm(false);
    setIsEditingInCalc(false);
  };

  const handleCopyPartyRateList = () => {
    const targetName = activeSaved?.customerName || (partyFilter !== "all" ? partyFilter : "");
    if (!targetName) return;
    const items = visibleSaved.filter((p) => p.customerName === targetName);
    if (items.length === 0) return;
    const lines = [
      `Rate List — ${targetName}`,
      ...items.map((it, i) => {
        const g = typeof it.input?.gstPct === "number" ? it.input.gstPct : 18;
        const withG = it.quotedPrice * (1 + g / 100);
        const gstPart = g > 0 ? ` (+${g}% GST: ${formatInr(withG)})` : "";
        return `${i + 1}. ${it.cableTitle} (${defaultSpecTitle.split(" (")[0]}) => ${formatInr(it.quotedPrice)}/pc${gstPart}`;
      }),
    ];
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopiedPartyList(true);
      setTimeout(() => setCopiedPartyList(false), 1800);
    });
  };

  const update = <K extends keyof DataCableAssemblyInput>(
    key: K,
    val: DataCableAssemblyInput[K]
  ) => {
    writeStorage({ ...input, [key]: val });
  };

  const handleCopyQuote = () => {
    const text = [
      `Data Cable Costing (${input.cuttingLengthMm}mm)`,
      `Cable Rate: ${formatInr(result.cableRatePerMeter)}/m -> ${formatInr(result.wireCost)}/pc`,
      `Connectors (A+B): ${formatInr(result.connectorsCost)} | Soldering: ${formatInr(result.solderingCost)}`,
      `Moulding (Inner+Outer): ${formatInr(result.mouldingTotalCost)}`,
      `Testing + Banding/Pkg: ${formatInr(result.testingCost + result.bandingPackingCost)}`,
      `Ready Cost: ${formatInr(result.totalCostPerPiece)}/pc (${formatInr(result.cost100Pcs)} / 100 pcs)`,
      `Selling Quote: ${formatInr(result.sellingPricePerPiece)}/pc`,
      ...(result.gstPct > 0
        ? [`With ${result.gstPct}% GST: ${formatInr(result.priceWithGstPerPiece)}/pc`]
        : []),
    ].join("\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const shareSegments = [
    { label: "Wire", pct: result.wireSharePct, colorClass: "bg-amber-500" },
    { label: "Connectors", pct: result.connectorsSharePct, colorClass: "bg-blue-500" },
    { label: "Mould+Solder", pct: result.mouldSolderSharePct, colorClass: "bg-indigo-500" },
    { label: "Pkg+Test", pct: result.packTestSharePct, colorClass: "bg-emerald-500" },
  ];

  const rows = [
    {
      title: "1. Cut Cable Wire",
      sub: `${input.cuttingLengthMm}mm cut (${result.netFinishedMm}mm net after ${input.strippingMm ?? 16}mm strip) • ${formatInr(result.cableRatePerMeter)}/m`,
      dot: "bg-amber-500",
      cost: result.wireCost,
    },
    {
      title: "2. USB Connectors (A + B)",
      sub: `${formatInr(input.sideACost)} + ${formatInr(input.sideBCost)}`,
      dot: "bg-blue-500",
      cost: result.connectorsCost,
    },
    ...(result.isDirectMouldPack
      ? [
          {
            title: "3. Soldering, Moulding & Packing (Direct)",
            sub: `Direct total override (Auto was ${formatInr(result.autoMouldPackTotal)})`,
            dot: "bg-emerald-500",
            cost: result.effectiveMouldPackTotal,
          },
        ]
      : [
          {
            title: "3. Soldering & Tinning",
            sub: "Solder wire, flux & labour",
            dot: "bg-indigo-500",
            cost: result.solderingCost,
          },
          {
            title: "4. Inner Moulding (LD)",
            sub: `${input.innerMouldGrams}g dana (${formatInr(result.innerMouldMaterialCost)}) + ${formatInr(input.innerMouldLabour)} labour`,
            dot: "bg-violet-500",
            cost: result.innerMouldTotalCost,
          },
          {
            title: "5. Outer Moulding (DOP/TPE)",
            sub: `${input.outerMouldGrams}g dana (${formatInr(result.outerMouldMaterialCost)}) + ${formatInr(input.outerMouldLabour)} labour`,
            dot: "bg-cyan-500",
            cost: result.outerMouldTotalCost,
          },
          {
            title: "6. Testing + Banding & Packing",
            sub: `Test ₹${input.testingCost} • Band ₹${input.bandingCost} • Pkg ₹${input.packingCost}`,
            dot: "bg-emerald-500",
            cost: result.testingCost + result.bandingPackingCost,
          },
        ]),
    {
      title: `7. Rejection / Scrap (${input.rejectionPct}%)`,
      sub: "QC rejection buffer",
      dot: "bg-rose-500",
      cost: result.rejectionCost,
    },
  ];

  const showPartyListOnly = isLoggedIn && partyFilter !== "all" && !isEditingInCalc && !showSaveForm;

  return (
    <div className="space-y-2.5">
      {/* Customer / Party Rate Book Bar (1 Free Party+Item after Login, Unlimited Pro) */}
      <div className="space-y-1.5">
        {isLoggedIn && customerNames.length > 0 && (
          <div className="flex items-center gap-1.5 w-full">
            <select
              value={partyFilter}
              onChange={(e) => {
                const nextParty = e.target.value;
                setPartyFilter(nextParty);
                setIsEditingInCalc(false);
                setShowSaveForm(false);
                if (nextParty === "all") {
                  setSelectedPresetId("");
                  return;
                }
                const partyItems = visibleSaved.filter((p) => p.customerName === nextParty);
                if (partyItems.length > 0) {
                  setSelectedPresetId(partyItems[0].id);
                  writeStorage({ ...DEFAULT_DATA_CABLE_INPUT, ...partyItems[0].input });
                }
              }}
              aria-label="Filter by Party or Consumer"
              className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/70 text-xs font-extrabold text-blue-900 truncate focus:outline-none focus:ring-2 focus:ring-blue-500/25"
            >
              <option value="all">Calculator / All Parties ({visibleSaved.length})</option>
              {customerNames.map((name) => {
                const count = visibleSaved.filter((p) => p.customerName === name).length;
                return (
                  <option key={name} value={name}>
                    👤 {toTitleCase(name)} ({count})
                  </option>
                );
              })}
            </select>

            {(activeSaved || partyFilter !== "all") && (
              <button
                type="button"
                onClick={handleCopyPartyRateList}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-blue-200 text-[11px] font-extrabold text-blue-700 hover:bg-blue-50 shrink-0"
                title="Copy selected party rate list"
              >
                {copiedPartyList ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPartyList ? "Copied" : "Copy List"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (!canAddNew) {
                  onRequirePro();
                  return;
                }
                setCustomerNameInput("");
                setSelectedPresetId("");
                setIsEditingInCalc(true);
                setShowSaveForm(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-extrabold text-amber-800 hover:bg-amber-100 shrink-0"
              title={!canAddNew ? "Upgrade to Pro to add more parties" : "Add new Consumer / Party"}
            >
              {!canAddNew ? <Crown className="w-3.5 h-3.5 text-amber-500" /> : <Plus className="w-3.5 h-3.5" />}
              <span>Party</span>
            </button>
          </div>
        )}

        {!showPartyListOnly && !showSaveForm && (isLoggedIn && partyFilter !== "all" && isEditingInCalc ? (
          <div className="flex items-center gap-1.5 w-full">
            <input
              type="text"
              value={itemNameInput}
              onChange={(e) => setItemNameInput(e.target.value)}
              placeholder={`Item Name (auto: ${input.wireSpec || rawCableLabel} • ${input.cuttingLengthMm}mm • ${input.color || "Red"})`}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/50 text-xs sm:text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/25"
            />
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold border shrink-0 transition-all active:scale-95 bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white"
            >
              {activeSaved ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{activeSaved ? "Update" : "Save"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsEditingInCalc(false);
                setShowSaveForm(false);
              }}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 shrink-0"
              title={`Back to ${partyFilter} List`}
              aria-label="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : customerNames.length === 0 ? (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50">
            <span className="text-xs font-bold text-slate-600 truncate">
              {isLoggedIn
                ? "Save 1 Party & Cable Free (Login Active ✓)"
                : "Login to Save 1 Free Party & Cable"}
            </span>
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold border shrink-0 transition-all active:scale-95 bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              {!canSaveCurrent ? <Crown className="w-3.5 h-3.5 text-amber-500" /> : <Plus className="w-3.5 h-3.5" />}
              <span>Save</span>
              {!canSaveCurrent && <span className="text-[10px] font-black text-amber-700 bg-amber-100 px-1.5 rounded-full">{!isLoggedIn ? "LOGIN" : "PRO"}</span>}
            </button>
          </div>
        ) : null)}

        {showSaveForm && isLoggedIn && (
          <form
            onSubmit={handleSaveCustomerCable}
            className="p-2 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-wrap items-center gap-1.5"
          >
            <input
              type="text"
              list="kh-party-names"
              required
              autoFocus
              value={customerNameInput}
              onChange={(e) => setCustomerNameInput(e.target.value)}
              placeholder="Party Name (e.g. Banty Bhai, Jaipur)"
              className="flex-1 min-w-[150px] px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-900"
            />
            <input
              type="tel"
              value={customerMobileInput}
              onChange={(e) => setCustomerMobileInput(e.target.value)}
              placeholder="WhatsApp No (Optional)"
              className="w-36 sm:w-40 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-900"
            />
            <datalist id="kh-party-names">
              {customerNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shrink-0"
            >
              {activeSaved ? "Update" : "Save"}
            </button>
            <button
              type="button"
              onClick={() => setShowSaveForm(false)}
              className="p-1.5 text-slate-500 hover:text-slate-800 shrink-0"
              aria-label="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* Clean Party Rate List View (when a Party is selected) */}
      {showPartyListOnly ? (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="text-xs font-extrabold text-slate-600">
                {filteredSaved.length} Saved {filteredSaved.length === 1 ? "Item" : "Items"}
              </span>
              {isEditingPartyPhone ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleaned = partyPhoneDraft.trim();
                    for (const it of filteredSaved) {
                      onSavePreset({
                        ...it,
                        customerMobile: cleaned || undefined,
                        updatedAt: new Date().toISOString(),
                      });
                    }
                    setIsEditingPartyPhone(false);
                  }}
                  className="inline-flex items-center gap-1"
                >
                  <input
                    type="tel"
                    autoFocus
                    value={partyPhoneDraft}
                    onChange={(e) => setPartyPhoneDraft(e.target.value)}
                    placeholder="10-digit WhatsApp No"
                    className="w-32 px-2 py-1 rounded-lg border border-emerald-300 bg-white text-[11px] font-bold text-slate-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingPartyPhone(false)}
                    className="p-1 text-slate-400 hover:text-slate-700"
                    aria-label="Cancel phone edit"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPartyPhoneDraft(activePartyMobile);
                    setIsEditingPartyPhone(true);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold transition-colors ${
                    activePartyMobile
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                      : "bg-white border-slate-200 text-slate-500 hover:text-emerald-700 hover:border-emerald-200"
                  }`}
                  title="Set WhatsApp number for direct 1-tap share"
                >
                  <Phone className="w-3 h-3" />
                  <span>{activePartyMobile || "+ WhatsApp No"}</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                if (!canAddNew) {
                  onRequirePro();
                  return;
                }
                setSelectedPresetId("");
                setItemNameInput("");
                setIsEditingInCalc(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-extrabold transition-colors"
            >
              {!canAddNew ? <Crown className="w-3.5 h-3.5 text-amber-400" /> : <Plus className="w-3.5 h-3.5" />}
              Add Item
            </button>
          </div>

          <div className="divide-y divide-slate-100 max-h-[580px] overflow-y-auto">
            {filteredSaved.map((item) => {
              const aName =
                item.input?.sideAPresetId === "custom"
                  ? item.input.sideALabel?.trim() || "Custom USB"
                  : allSideAPresets.find((x) => x.id === item.input?.sideAPresetId)?.label ?? "USB";
              const bName =
                item.input?.sideBPresetId === "custom"
                  ? item.input.sideBLabel?.trim() || "Custom Connector"
                  : allSideBPresets.find((x) => x.id === item.input?.sideBPresetId)?.label ?? "Connector";
              const itemGstPct = typeof item.input?.gstPct === "number" ? item.input.gstPct : 18;
              const itemWithGst = item.quotedPrice * (1 + itemGstPct / 100);
              return (
              <div
                key={item.id}
                className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    {item.cableTitle}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 truncate">
                    {aName} → {bName} • Cost {formatInr(item.costPrice)}/pc
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div className="text-[9px] font-bold uppercase text-emerald-700">Quote</div>
                    <div className="text-xs sm:text-sm font-black text-emerald-700">
                      {formatInr(item.quotedPrice)}
                    </div>
                  </div>
                  <div className="text-right px-2 py-0.5 rounded-lg bg-blue-50/80 border border-blue-100">
                    <div className="text-[8px] font-bold uppercase text-blue-700 whitespace-nowrap">
                      Incl. {itemGstPct}% GST
                    </div>
                    <div className="text-xs sm:text-sm font-black text-blue-700">
                      {formatInr(itemWithGst)}
                    </div>
                  </div>
                  <ActionMenu
                    ariaLabel={`Actions for ${item.cableTitle}`}
                    items={[
                      {
                        label: "WhatsApp",
                        icon: (
                          <svg
                            viewBox="0 0 24 24"
                            className="w-3.5 h-3.5 text-[#25D366] fill-current shrink-0"
                            aria-hidden="true"
                          >
                            <path d="M12.03 2a9.95 9.95 0 0 0-8.6 14.95L2 22l5.2-1.36A9.95 9.95 0 1 0 12.03 2Zm5.8 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.19-1.18-1.57-1.18-3 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36h.55c.18 0 .42-.07.66.5.24.59.82 2.04.89 2.19.07.15.12.32.02.52-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.26.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38Z" />
                          </svg>
                        ),
                        onClick: () => {
                          const lines = [
                            `*Data Cable Quote — ${toTitleCase(item.customerName)}*`,
                            `• Item: ${item.cableTitle}`,
                            `• Connectors: ${aName} → ${bName}`,
                            `• Rate: ${formatInr(item.quotedPrice)}/pc`,
                            ...(itemGstPct > 0
                              ? [`• With ${itemGstPct}% GST: ${formatInr(itemWithGst)}/pc`]
                              : []),
                          ];
                          const waPhone = normalizeWaPhone(item.customerMobile || activePartyMobile);
                          window.open(
                            `https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join("\n"))}`,
                            "_blank",
                            "noopener,noreferrer"
                          );
                        },
                      },
                      {
                        label: "Edit",
                        icon: <Pencil className="w-3.5 h-3.5" />,
                        onClick: () => {
                          setSelectedPresetId(item.id);
                          setItemNameInput(item.cableTitle);
                          writeStorage({ ...DEFAULT_DATA_CABLE_INPUT, ...item.input });
                          setIsEditingInCalc(true);
                        },
                      },
                      {
                        label: "Delete",
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        danger: true,
                        confirmText: `Delete "${item.cableTitle}"?`,
                        onClick: () => {
                          onDeletePreset(item.id);
                          if (selectedPresetId === item.id) setSelectedPresetId("");
                          if (filteredSaved.length <= 1) setPartyFilter("all");
                        },
                      },
                    ]}
                  />
                </div>
              </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* LEFT INPUT CARDS */}
        <div className="lg:col-span-6 space-y-2.5">
          {/* Card 1: Cable Source & Length */}
          <div className="p-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-amber-950 uppercase tracking-wide flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-amber-500 text-white inline-flex items-center justify-center text-[11px] font-black">1</span>
                Cable Roll &amp; Length
              </span>
              <div className="inline-flex rounded-lg border border-amber-200 bg-white p-0.5 text-[10px] font-extrabold">
                <button
                  type="button"
                  onClick={() => update("cableSourceMode", "roll")}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    input.cableSourceMode === "roll"
                      ? "bg-amber-500 text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Ready Roll
                </button>
                <button
                  type="button"
                  onClick={() => update("cableSourceMode", "auto_wire")}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    input.cableSourceMode === "auto_wire"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Auto ({formatInr(autoWireRatePerMeter)}/m)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Wire Spec &amp; OD</label>
                <input
                  type="text"
                  value={input.wireSpec ?? rawCableLabel}
                  onChange={(e) => update("wireSpec", e.target.value)}
                  placeholder="30/10/42 • 4.0mm"
                  className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-900"
                />
              </div>
              <ConnectorSelector
                label="Color / Finish"
                presetId={
                  isCustomColorOpen
                    ? "custom"
                    : allColorPresets.find((c) => c.label.toLowerCase() === (input.color || "Red").toLowerCase())?.id ??
                      allColorPresets[0].id
                }
                customLabel={colorDraft}
                currentRate={0}
                presets={allColorPresets}
                placeholder="e.g. Red / White / Grey"
                onSelectPreset={(nextId) => {
                  if (nextId === "custom") {
                    setColorDraft(input.color || "");
                    setIsCustomColorOpen(true);
                    return;
                  }
                  setIsCustomColorOpen(false);
                  const found = allColorPresets.find((c) => c.id === nextId);
                  if (found) update("color", found.label);
                }}
                onChangeCustomLabel={(val) => setColorDraft(val)}
                onSaveConnector={(name, _rate, existingId) => {
                  const id = existingId || name;
                  const nextColors = existingId
                    ? allColorPresets.map((c) => (c.id === existingId ? { id: name, label: name, defaultRate: 0 } : c))
                    : [...allColorPresets.filter((c) => c.label.toLowerCase() !== name.toLowerCase()), { id, label: name, defaultRate: 0 }];
                  writeConnStorage({ ...customConn, colors: nextColors });
                  update("color", name);
                  setIsCustomColorOpen(false);
                }}
                onDeleteConnector={(id) => {
                  const remaining = allColorPresets.filter((c) => c.id !== id);
                  if (remaining.length === 0) return;
                  writeConnStorage({ ...customConn, colors: remaining });
                  update("color", remaining[0].label);
                }}
              />
            </div>

            {input.cableSourceMode === "roll" ? (
              <div className="grid grid-cols-3 gap-2 items-end">
                <FieldInput
                  label="Roll Rate (₹)"
                  step={10}
                  value={input.rollPriceInr}
                  onChange={(v) => update("rollPriceInr", v)}
                  unit="₹"
                />
                <FieldInput
                  label="Roll Length"
                  step={10}
                  value={input.rollLengthMeters}
                  onChange={(v) => update("rollLengthMeters", v)}
                  unit="m"
                />
                <div className="px-2 py-1.5 rounded-lg bg-white border border-amber-200 text-center">
                  <div className="text-[9px] font-bold text-slate-400 uppercase">Per Meter</div>
                  <div className="text-xs font-black text-amber-700">{formatInr(result.cableRatePerMeter)}</div>
                </div>
              </div>
            ) : (
              <div className="px-3 py-2 rounded-xl bg-white border border-amber-200 flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Linked: {rawCableLabel}</span>
                <span className="font-black text-amber-700">{formatInr(autoWireRatePerMeter)} / meter</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 items-end">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className="text-[10px] font-bold text-slate-500 shrink-0">Cut</span>
                  <select
                    value={LENGTH_PRESETS.some((p) => p.mm === input.cuttingLengthMm) ? String(input.cuttingLengthMm) : "custom"}
                    onChange={(e) => {
                      if (e.target.value !== "custom") update("cuttingLengthMm", Number(e.target.value));
                    }}
                    aria-label="Quick Cut Length"
                    className="bg-transparent text-[10px] font-extrabold text-amber-700 focus:outline-none cursor-pointer"
                  >
                    {LENGTH_PRESETS.map((lp) => (
                      <option key={lp.mm} value={String(lp.mm)}>{lp.label}</option>
                    ))}
                    <option value="custom">Custom</option>
                  </select>
                </div>
                <FieldInput
                  step={5}
                  value={input.cuttingLengthMm}
                  onChange={(v) => update("cuttingLengthMm", v)}
                  unit="mm"
                />
              </div>
              <FieldInput
                label="Stripping"
                step={1}
                value={input.strippingMm ?? 16}
                onChange={(v) => update("strippingMm", v)}
                unit="mm"
              />
              <div className="px-2 py-1 rounded-lg bg-white border border-amber-200 text-center">
                <div className="text-[9px] font-bold text-slate-400 truncate">
                  Net {result.netFinishedMm}mm
                </div>
                <div className="text-xs font-black text-amber-700 truncate">
                  {result.piecesPerBundle} pcs
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: USB Connectors */}
          <div className="p-3 rounded-2xl border border-blue-200/80 bg-blue-50/40 space-y-2">
            <span className="text-xs font-black text-blue-950 uppercase tracking-wide flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-md bg-blue-600 text-white inline-flex items-center justify-center text-[11px] font-black">2</span>
              USB Connectors (₹/pc)
            </span>

            <div className="grid grid-cols-[1fr_88px] sm:grid-cols-[1fr_108px] gap-2">
              <ConnectorSelector
                label="USB Side (A)"
                presetId={input.sideAPresetId}
                customLabel={input.sideALabel}
                currentRate={input.sideACost}
                presets={allSideAPresets}
                placeholder="e.g. USB-A 2.5A"
                onSelectPreset={(nextId) => {
                  const p = allSideAPresets.find((x) => x.id === nextId);
                  const currentName = allSideAPresets.find((x) => x.id === input.sideAPresetId)?.label ?? "";
                  writeStorage({
                    ...input,
                    sideAPresetId: nextId,
                    sideALabel: nextId === "custom" ? (input.sideALabel || currentName) : input.sideALabel,
                    sideACost: p ? p.defaultRate : input.sideACost,
                  });
                }}
                onChangeCustomLabel={(val) => update("sideALabel", val)}
                onSaveConnector={(name, rate, existingId) => {
                  const id = existingId || `cc_a_${Date.now()}`;
                  const nextList = existingId
                    ? allSideAPresets.map((c) => (c.id === existingId ? { ...c, label: name, defaultRate: rate } : c))
                    : [...allSideAPresets, { id, label: name, defaultRate: rate }];
                  writeConnStorage({ ...customConn, sideA: nextList });
                  writeStorage({ ...input, sideAPresetId: id, sideALabel: name });
                }}
                onDeleteConnector={(id) => {
                  const remaining = allSideAPresets.filter((c) => c.id !== id);
                  if (remaining.length === 0) return;
                  writeConnStorage({ ...customConn, sideA: remaining });
                  writeStorage({ ...input, sideAPresetId: remaining[0].id, sideACost: remaining[0].defaultRate });
                }}
              />
              <FieldInput
                label="Rate (₹)"
                value={input.sideACost}
                onChange={(v) => update("sideACost", v)}
                unit="₹"
              />
            </div>

            <div className="grid grid-cols-[1fr_88px] sm:grid-cols-[1fr_108px] gap-2">
              <ConnectorSelector
                label="Device Side (B)"
                presetId={input.sideBPresetId}
                customLabel={input.sideBLabel}
                currentRate={input.sideBCost}
                presets={allSideBPresets}
                placeholder="e.g. Type-C 65W / DC Pin"
                onSelectPreset={(nextId) => {
                  const p = allSideBPresets.find((x) => x.id === nextId);
                  const currentName = allSideBPresets.find((x) => x.id === input.sideBPresetId)?.label ?? "";
                  writeStorage({
                    ...input,
                    sideBPresetId: nextId,
                    sideBLabel: nextId === "custom" ? (input.sideBLabel || currentName) : input.sideBLabel,
                    sideBCost: p ? p.defaultRate : input.sideBCost,
                  });
                }}
                onChangeCustomLabel={(val) => update("sideBLabel", val)}
                onSaveConnector={(name, rate, existingId) => {
                  const id = existingId || `cc_b_${Date.now()}`;
                  const nextList = existingId
                    ? allSideBPresets.map((c) => (c.id === existingId ? { ...c, label: name, defaultRate: rate } : c))
                    : [...allSideBPresets, { id, label: name, defaultRate: rate }];
                  writeConnStorage({ ...customConn, sideB: nextList });
                  writeStorage({ ...input, sideBPresetId: id, sideBLabel: name });
                }}
                onDeleteConnector={(id) => {
                  const remaining = allSideBPresets.filter((c) => c.id !== id);
                  if (remaining.length === 0) return;
                  writeConnStorage({ ...customConn, sideB: remaining });
                  writeStorage({ ...input, sideBPresetId: remaining[0].id, sideBCost: remaining[0].defaultRate });
                }}
              />
              <FieldInput
                label="Rate (₹)"
                value={input.sideBCost}
                onChange={(v) => update("sideBCost", v)}
                unit="₹"
              />
            </div>
          </div>

          {/* Card 3: Soldering, Moulding & Packing */}
          <div className="p-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-emerald-950 uppercase tracking-wide flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-emerald-600 text-white inline-flex items-center justify-center text-[11px] font-black">3</span>
                Soldering, Moulding &amp; Packing
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="flex items-center gap-1 px-2 py-0.5 bg-white border border-emerald-200 rounded-lg focus-within:ring-2 focus-within:ring-emerald-500/30">
                  <span className="text-[9px] font-extrabold text-emerald-700 uppercase">Total</span>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={input.directMouldPackTotal ?? ""}
                    placeholder={result.autoMouldPackTotal.toFixed(2)}
                    onWheel={(e) => (e.currentTarget as HTMLInputElement).blur()}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "") {
                        update("directMouldPackTotal", null);
                        return;
                      }
                      const parsed = Number(raw);
                      if (Number.isFinite(parsed) && parsed >= 0) {
                        update("directMouldPackTotal", parsed);
                      }
                    }}
                    className="w-12 bg-transparent text-xs font-black text-slate-900 placeholder:text-slate-400 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    title="Enter direct total Soldering+Moulding+Packing ₹ (leave blank for Auto)"
                  />
                  <span className="text-[10px] font-bold text-slate-400">₹</span>
                  {result.isDirectMouldPack && (
                    <button
                      type="button"
                      onClick={() => update("directMouldPackTotal", null)}
                      className="text-slate-400 hover:text-red-600"
                      title="Clear direct total & use Auto"
                      aria-label="Use Auto Total"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => writeStorage(DEFAULT_DATA_CABLE_INPUT)}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-slate-800"
                  title="Reset default assembly rates"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>

            {result.isDirectMouldPack && (
              <div className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800 flex items-center justify-between gap-2">
                <span>Direct Total Override Active ({formatInr(result.effectiveMouldPackTotal)}/pc)</span>
                <button
                  type="button"
                  onClick={() => update("directMouldPackTotal", null)}
                  className="underline hover:text-amber-950 shrink-0"
                >
                  Use Auto
                </button>
              </div>
            )}

            {/* Compact Moulding Table */}
            <div className={`space-y-1.5 ${result.isDirectMouldPack ? "opacity-50" : ""}`}>
              <div className="grid grid-cols-[50px_1fr_1fr_1fr_68px] gap-1.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-400 px-0.5">
                <span>Mould</span>
                <span>Gram</span>
                <span>Dana ₹/kg</span>
                <span>Labour</span>
                <span className="text-right">Total</span>
              </div>

              <div className="grid grid-cols-[50px_1fr_1fr_1fr_68px] gap-1.5 items-center">
                <div className="leading-tight">
                  <div className="text-[11px] font-extrabold text-slate-800">Inner</div>
                  <div className="text-[9px] font-bold text-slate-400">LD</div>
                </div>
                <FieldInput label="" value={input.innerMouldGrams} onChange={(v) => update("innerMouldGrams", v)} unit="g" />
                <FieldInput label="" step={5} value={input.innerDanaRatePerKg} onChange={(v) => update("innerDanaRatePerKg", v)} unit="₹" />
                <FieldInput label="" value={input.innerMouldLabour} onChange={(v) => update("innerMouldLabour", v)} unit="₹" />
                <div className="px-1.5 py-1 rounded-lg bg-white border border-emerald-200 text-center">
                  <div className="text-[8px] font-bold text-slate-400 truncate">
                    {result.innerMouldMaterialCost.toFixed(2)}+{input.innerMouldLabour.toFixed(2)}
                  </div>
                  <div className="text-[11px] font-black text-emerald-700 truncate">{formatInr(result.innerMouldTotalCost)}</div>
                </div>
              </div>

              <div className="grid grid-cols-[50px_1fr_1fr_1fr_68px] gap-1.5 items-center">
                <div className="leading-tight">
                  <div className="text-[11px] font-extrabold text-slate-800">Outer</div>
                  <div className="text-[9px] font-bold text-slate-400">PVC</div>
                </div>
                <FieldInput label="" value={input.outerMouldGrams} onChange={(v) => update("outerMouldGrams", v)} unit="g" />
                <FieldInput label="" step={5} value={input.outerDanaRatePerKg} onChange={(v) => update("outerDanaRatePerKg", v)} unit="₹" />
                <FieldInput label="" value={input.outerMouldLabour} onChange={(v) => update("outerMouldLabour", v)} unit="₹" />
                <div className="px-1.5 py-1 rounded-lg bg-white border border-emerald-200 text-center">
                  <div className="text-[8px] font-bold text-slate-400 truncate">
                    {result.outerMouldMaterialCost.toFixed(2)}+{input.outerMouldLabour.toFixed(2)}
                  </div>
                  <div className="text-[11px] font-black text-emerald-700 truncate">{formatInr(result.outerMouldTotalCost)}</div>
                </div>
              </div>
            </div>

            {/* Process & Packing 4-Col Row */}
            <div className={`grid grid-cols-4 gap-1.5 pt-2 border-t border-emerald-200/70 items-end ${result.isDirectMouldPack ? "opacity-50" : ""}`}>
              <FieldInput label="Solder" value={input.solderingCost} onChange={(v) => update("solderingCost", v)} unit="₹" />
              <FieldInput label="Test (QC)" value={input.testingCost} onChange={(v) => update("testingCost", v)} unit="₹" />
              <FieldInput label="Banding" value={input.bandingCost} onChange={(v) => update("bandingCost", v)} unit="₹" />
              <FieldInput label="Box / Pkg" value={input.packingCost} onChange={(v) => update("packingCost", v)} unit="₹" />
            </div>
          </div>

          {/* Separate Reject % & Selling Margin Card */}
          <div className="p-3 rounded-2xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Selling Margin &amp; QC
              </div>
              <div className="text-[11px] font-semibold text-emerald-700 truncate">
                Profit: +{formatInr(result.profitPerPiece)}/pc • Quote {formatInr(result.sellingPricePerPiece)}
              </div>
            </div>
            <div className="flex items-end gap-2 shrink-0">
              <div className="w-[74px]">
                <FieldInput label="Reject %" step={0.5} value={input.rejectionPct} onChange={(v) => update("rejectionPct", v)} unit="%" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Margin</label>
                <div className="flex items-center gap-1 w-24 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus-within:ring-2 focus-within:ring-emerald-500/30">
                  <input
                    type="number"
                    min={0}
                    step={input.profitMarginMode === "per_piece" ? 0.5 : 1}
                    value={input.profitMarginPct}
                    onWheel={(e) => (e.currentTarget as HTMLInputElement).blur()}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      if (Number.isFinite(parsed) && parsed >= 0) update("profitMarginPct", parsed);
                    }}
                    aria-label="Selling Margin"
                    className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-black text-slate-900 text-left focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <select
                    value={input.profitMarginMode === "per_piece" ? "per_piece" : "percent"}
                    onChange={(e) =>
                      update("profitMarginMode", e.target.value === "per_piece" ? "per_piece" : "percent")
                    }
                    aria-label="Margin Type"
                    className="bg-transparent text-xs font-extrabold text-emerald-700 focus:outline-none cursor-pointer shrink-0"
                  >
                    <option value="percent">%</option>
                    <option value="per_piece">₹</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT BREAKDOWN & QUOTE */}
        <div className="lg:col-span-6 space-y-2.5">
          {/* Cost Share Bar */}
          <div className="p-3 rounded-2xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-800">
              <span>1 Piece Cost Share</span>
              <button
                type="button"
                onClick={handleCopyQuote}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied" : "Copy Quote"}
              </button>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100">
              {shareSegments.map((seg) => (
                <div key={seg.label} style={{ width: `${seg.pct}%` }} className={seg.colorClass} />
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-bold text-slate-600">
              {shareSegments.map((seg) => (
                <span key={seg.label} className="flex items-center gap-1 truncate">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${seg.colorClass}`} />
                  {seg.label}: {seg.pct.toFixed(0)}%
                </span>
              ))}
            </div>
          </div>

          {/* Breakdown Table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase text-[10px]">
                    <th className="py-2.5 px-3">Process / Material</th>
                    <th className="py-2.5 px-2.5 text-right">1 Piece</th>
                    <th className="py-2.5 px-3 text-right">100 Pcs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.title}>
                      <td className="py-2 px-3">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${r.dot}`} />
                          {r.title}
                        </div>
                        <div className="text-[10px] text-slate-400 pl-3.5">{r.sub}</div>
                      </td>
                      <td className="py-2 px-2.5 text-right font-extrabold text-slate-900">
                        {formatInr(r.cost)}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-slate-600">
                        {formatInr(r.cost * 100)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-900 text-white">
                    <td className="py-2.5 px-3 font-black">TOTAL READY COST</td>
                    <td className="py-2.5 px-2.5 text-right font-black text-amber-400">
                      {formatInr(result.totalCostPerPiece)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black text-amber-400">
                      {formatInr(result.cost100Pcs)}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50 text-emerald-950 border-t border-emerald-200">
                    <td className="py-2 px-3 font-extrabold">
                      Selling Price ({input.profitMarginMode === "per_piece" ? `+${formatInr(result.profitPerPiece)}/pc` : `+${input.profitMarginPct}% / +${formatInr(result.profitPerPiece)} profit`})
                    </td>
                    <td className="py-2 px-2.5 text-right font-black text-emerald-700">
                      {formatInr(result.sellingPricePerPiece)}
                    </td>
                    <td className="py-2 px-3 text-right font-black text-emerald-700">
                      {formatInr(result.sellingPricePerPiece * 100)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      <div className="h-14 lg:hidden" />

      {/* Fixed Bottom KPI Strip on Mobile/App, Top Strip on Desktop */}
      <div className="fixed bottom-1.5 inset-x-[3px] lg:static lg:order-first lg:inset-x-auto z-30 grid grid-cols-3 rounded-2xl border border-slate-200 bg-white/95 lg:bg-slate-50/70 backdrop-blur-md lg:backdrop-blur-none shadow-[0_-4px_20px_rgba(15,23,42,0.12)] lg:shadow-none divide-x divide-slate-200 overflow-hidden">
        <div className="px-2.5 sm:px-3 py-2 flex flex-col justify-center">
          <div className="text-[10px] font-extrabold text-slate-500 uppercase truncate">1 Ready Piece</div>
          <div className="text-base sm:text-xl font-black text-amber-600 leading-tight">
            {formatInr(result.totalCostPerPiece)}
          </div>
        </div>
        <div className="px-2.5 sm:px-3 py-2 flex flex-col justify-center bg-emerald-50/70">
          <div className="text-[10px] font-extrabold text-emerald-700 uppercase truncate">
            Quote ({input.profitMarginMode === "per_piece" ? `+₹${input.profitMarginPct}/pc` : `+${input.profitMarginPct}%`})
          </div>
          <div className="text-base sm:text-xl font-black text-emerald-700 leading-tight">
            {formatInr(result.sellingPricePerPiece)}
          </div>
        </div>
        <div className="px-2.5 sm:px-3 py-2 flex flex-col justify-center bg-blue-50/70">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-extrabold text-blue-800 uppercase truncate">With GST</span>
            <select
              value={result.gstPct}
              onChange={(e) => update("gstPct", Number(e.target.value))}
              aria-label="GST Percentage"
              className="bg-transparent text-[10px] font-black text-blue-700 focus:outline-none cursor-pointer shrink-0"
            >
              <option value={0}>0%</option>
              <option value={5}>5%</option>
              <option value={9}>9%</option>
              <option value={12}>12%</option>
              <option value={18}>18%</option>
              <option value={28}>28%</option>
            </select>
          </div>
          <div className="text-base sm:text-xl font-black text-blue-700 leading-tight">
            {formatInr(result.priceWithGstPerPiece)}
          </div>
        </div>
      </div>
      <div className="h-14 lg:hidden" />
        </div>
      )}
    </div>
  );
}
