// [TL-CABLE-F-HK: useCableCalculator Custom Hook]
"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useSession } from "next-auth/react";
import {
  CABLE_PRESETS,
  DEFAULT_CABLE_SPEC,
  SWG_TABLE,
  CablePreset,
  CableSpecInput,
  StrandMixItem,
  calculateCableMetrics,
  formatInr,
  formatWeight,
} from "./cableMath";
import type { ProductionOrder, SavedReadyCablePreset } from "./dataCableMath";

export interface SavedCablePreset extends CablePreset {
  isCustom?: boolean;
}

type FactoryPrefs = Pick<
  CableSpecInput,
  | "conductorDensity"
  | "conductorRatePerKg"
  | "ccaDensity"
  | "ccaRatePerKg"
  | "innerDensity"
  | "innerRatePerKg"
  | "outerDensity"
  | "outerRatePerKg"
  | "copperLayPercent"
  | "copperWastagePercent"
  | "danaWastagePercent"
  | "labourMode"
  | "labourValue"
>;

const DEFAULT_FACTORY_PREFS: FactoryPrefs = {
  conductorDensity: DEFAULT_CABLE_SPEC.conductorDensity,
  conductorRatePerKg: DEFAULT_CABLE_SPEC.conductorRatePerKg,
  ccaDensity: DEFAULT_CABLE_SPEC.ccaDensity,
  ccaRatePerKg: DEFAULT_CABLE_SPEC.ccaRatePerKg,
  innerDensity: DEFAULT_CABLE_SPEC.innerDensity,
  innerRatePerKg: DEFAULT_CABLE_SPEC.innerRatePerKg,
  outerDensity: DEFAULT_CABLE_SPEC.outerDensity,
  outerRatePerKg: DEFAULT_CABLE_SPEC.outerRatePerKg,
  copperLayPercent: DEFAULT_CABLE_SPEC.copperLayPercent,
  copperWastagePercent: DEFAULT_CABLE_SPEC.copperWastagePercent,
  danaWastagePercent: DEFAULT_CABLE_SPEC.danaWastagePercent,
  labourMode: DEFAULT_CABLE_SPEC.labourMode,
  labourValue: DEFAULT_CABLE_SPEC.labourValue,
};

const FACTORY_PREF_KEYS = new Set<string>(Object.keys(DEFAULT_FACTORY_PREFS));

const ADMIN_EMAILS = new Set(["techorlifeindia@gmail.com", "demo@khatahisab.in"]);

function createStorageStore<T>(
  storageKey: string,
  eventName: string,
  fallback: T,
  normalize: (raw: unknown) => T
) {
  let cachedRaw: string | null = null;
  let cachedValue: T = fallback;

  return {
    subscribe: (onStoreChange: () => void): (() => void) => {
      if (typeof window === "undefined") return () => {};
      window.addEventListener("storage", onStoreChange);
      window.addEventListener(eventName, onStoreChange);
      return () => {
        window.removeEventListener("storage", onStoreChange);
        window.removeEventListener(eventName, onStoreChange);
      };
    },
    getSnapshot: (): T => {
      if (typeof window === "undefined") return fallback;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw === cachedRaw) return cachedValue;
        cachedRaw = raw;
        if (!raw) {
          cachedValue = fallback;
          return cachedValue;
        }
        cachedValue = normalize(JSON.parse(raw));
        return cachedValue;
      } catch {
        return fallback;
      }
    },
    getServerSnapshot: (): T => fallback,
    write: (next: T) => {
      try {
        const serialized = JSON.stringify(next);
        window.localStorage.setItem(storageKey, serialized);
        cachedRaw = serialized;
        cachedValue = next;
        window.dispatchEvent(new Event(eventName));
      } catch {
        // Ignore storage quota errors
      }
    },
  };
}

const EMPTY_PRESETS: SavedCablePreset[] = [];
const presetsStore = createStorageStore<SavedCablePreset[]>(
  "khatahisab_cable_custom_presets_v1",
  "khatahisab-cable-presets-changed",
  EMPTY_PRESETS,
  (parsed) => (Array.isArray(parsed) ? parsed.map((p) => ({ ...p, isCustom: true })) : EMPTY_PRESETS)
);

const prefsStore = createStorageStore<FactoryPrefs>(
  "khatahisab_cable_factory_prefs_v1",
  "khatahisab-cable-prefs-changed",
  DEFAULT_FACTORY_PREFS,
  (parsed) =>
    parsed && typeof parsed === "object"
      ? { ...DEFAULT_FACTORY_PREFS, ...(parsed as Partial<FactoryPrefs>) }
      : DEFAULT_FACTORY_PREFS
);

const readyPresetsStore = createStorageStore<SavedReadyCablePreset[]>(
  "khatahisab_ready_cable_presets_v1",
  "khatahisab-ready-presets-changed",
  [],
  (parsed) => (Array.isArray(parsed) ? (parsed as SavedReadyCablePreset[]) : [])
);

const productionOrdersStore = createStorageStore<ProductionOrder[]>(
  "khatahisab_cable_orders_v1",
  "khatahisab-cable-orders-changed",
  [],
  (parsed) => (Array.isArray(parsed) ? (parsed as ProductionOrder[]) : [])
);

function isSpecMatchingPreset(spec: CableSpecInput, preset: CablePreset): boolean {
  const s = preset.spec;
  if (Boolean(spec.isMixMode) !== Boolean(s.isMixMode)) return false;
  if (spec.isMixMode) {
    return (
      spec.powerCores === s.powerCores &&
      spec.dataCores === s.dataCores &&
      Math.abs(spec.outerOdMm - (s.outerOdMm ?? spec.outerOdMm)) < 0.001 &&
      JSON.stringify(spec.powerMixItems) === JSON.stringify(s.powerMixItems) &&
      JSON.stringify(spec.dataMixItems) === JSON.stringify(s.dataMixItems)
    );
  }
  return (
    (s.powerCores === undefined || spec.powerCores === s.powerCores) &&
    (s.powerStrands === undefined || spec.powerStrands === s.powerStrands) &&
    (s.powerInnerOdMm === undefined || Math.abs(spec.powerInnerOdMm - s.powerInnerOdMm) < 0.001) &&
    (s.dataCores === undefined || spec.dataCores === s.dataCores) &&
    (s.dataStrands === undefined || spec.dataStrands === s.dataStrands) &&
    (s.dataInnerOdMm === undefined || Math.abs(spec.dataInnerOdMm - s.dataInnerOdMm) < 0.001) &&
    (s.wireDiameterMm === undefined || Math.abs(spec.wireDiameterMm - s.wireDiameterMm) < 0.001) &&
    (s.outerOdMm === undefined || Math.abs(spec.outerOdMm - s.outerOdMm) < 0.001)
  );
}

export type CloudSyncStatus = "local" | "syncing" | "synced" | "error";

export function useCableCalculator() {
  const { data: session, status: authStatus } = useSession();
  const [cableSpec, setCableSpec] = useState<CableSpecInput>(DEFAULT_CABLE_SPEC);
  const [lastCustomPresetId, setLastCustomPresetId] = useState<string | null>(null);
  const customPresets = useSyncExternalStore(
    presetsStore.subscribe,
    presetsStore.getSnapshot,
    presetsStore.getServerSnapshot
  );
  const factoryPrefs = useSyncExternalStore(
    prefsStore.subscribe,
    prefsStore.getSnapshot,
    prefsStore.getServerSnapshot
  );
  const readyCablePresets = useSyncExternalStore(
    readyPresetsStore.subscribe,
    readyPresetsStore.getSnapshot,
    readyPresetsStore.getServerSnapshot
  );
  const productionOrders = useSyncExternalStore(
    productionOrdersStore.subscribe,
    productionOrdersStore.getSnapshot,
    productionOrdersStore.getServerSnapshot
  );
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [showSwgChart, setShowSwgChart] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>("local");
  const [isPro, setIsPro] = useState(false);

  const refreshProStatus = () => {
    fetch("/api/pro-plan")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (typeof data?.user?.isPro === "boolean") {
          setIsPro(data.user.isPro);
        }
      })
      .catch(() => {});
  };

  const loadedEmailRef = useRef<string | null>(null);
  const skipNextCloudSaveRef = useRef(false);

  const spec: CableSpecInput = useMemo(
    () => ({ ...cableSpec, ...factoryPrefs }),
    [cableSpec, factoryPrefs]
  );

  const persistCustomPresets = (next: SavedCablePreset[]) => {
    presetsStore.write(next.map((p) => ({ ...p, isCustom: true })));
  };

  // Load user settings from MongoDB when logged in
  useEffect(() => {
    const email = session?.user?.email?.toLowerCase().trim() || null;
    if (authStatus !== "authenticated" || !email) {
      loadedEmailRef.current = null;
      return;
    }
    if (loadedEmailRef.current === email) return;

    let cancelled = false;
    fetch("/api/cable-settings")
      .then(async (res) => {
        if (!res.ok) throw new Error("Sync load failed");
        return (await res.json()) as {
          factoryPrefs: Partial<FactoryPrefs> | null;
          customPresets: SavedCablePreset[];
          readyCablePresets?: SavedReadyCablePreset[];
          productionOrders?: ProductionOrder[];
          isPro?: boolean;
        };
      })
      .then((cloud) => {
        if (cancelled) return;
        loadedEmailRef.current = email;
        setIsPro(Boolean(cloud.isPro));

        const hasCloudPrefs = Boolean(cloud.factoryPrefs);
        const cloudPresets = Array.isArray(cloud.customPresets) ? cloud.customPresets : [];
        const cloudReadyPresets = Array.isArray(cloud.readyCablePresets) ? cloud.readyCablePresets : [];
        const cloudOrders = Array.isArray(cloud.productionOrders) ? cloud.productionOrders : [];

        const prevSyncedEmail =
          typeof window !== "undefined" ? window.localStorage.getItem("khatahisab_sync_user_v1") : null;
        const isAccountSwitch = Boolean(prevSyncedEmail && prevSyncedEmail !== email);
        if (typeof window !== "undefined") {
          window.localStorage.setItem("khatahisab_sync_user_v1", email);
        }

        if (isAccountSwitch) {
          skipNextCloudSaveRef.current = true;
          prefsStore.write(
            cloud.factoryPrefs ? { ...DEFAULT_FACTORY_PREFS, ...cloud.factoryPrefs } : DEFAULT_FACTORY_PREFS
          );
          presetsStore.write(cloudPresets.map((p) => ({ ...p, isCustom: true })));
          readyPresetsStore.write(cloudReadyPresets);
          productionOrdersStore.write(cloudOrders);
          setSyncStatus("synced");
          return;
        }

        if (hasCloudPrefs || cloudPresets.length > 0 || cloudReadyPresets.length > 0 || cloudOrders.length > 0) {
          const localOnlyOrders = productionOrdersStore
            .getSnapshot()
            .filter((o) => !new Set(cloudOrders.map((c) => c.id)).has(o.id));
          skipNextCloudSaveRef.current = localOnlyOrders.length === 0;
          if (cloud.factoryPrefs) {
            prefsStore.write({ ...DEFAULT_FACTORY_PREFS, ...cloud.factoryPrefs });
          }
          if (cloudPresets.length > 0) {
            const existingCodes = new Set(cloudPresets.map((p) => p.code.toLowerCase()));
            const localOnly = presetsStore
              .getSnapshot()
              .filter((p) => !existingCodes.has(p.code.toLowerCase()));
            presetsStore.write([...cloudPresets, ...localOnly].map((p) => ({ ...p, isCustom: true })));
          }
          if (cloudReadyPresets.length > 0) {
            const existingIds = new Set(cloudReadyPresets.map((p) => p.id));
            const localOnlyReady = readyPresetsStore
              .getSnapshot()
              .filter((p) => !existingIds.has(p.id));
            readyPresetsStore.write([...cloudReadyPresets, ...localOnlyReady]);
          }
          if (cloudOrders.length > 0 || localOnlyOrders.length > 0) {
            productionOrdersStore.write([...cloudOrders, ...localOnlyOrders]);
          }
          setSyncStatus("synced");
          return;
        }

        // First-time login: push existing local prefs & allowed presets to MongoDB
        const currentPrefs = prefsStore.getSnapshot();
        const currentPresets = cloud.isPro ? presetsStore.getSnapshot() : [];
        const currentReadyPresets = cloud.isPro
          ? readyPresetsStore.getSnapshot()
          : readyPresetsStore.getSnapshot().slice(0, 1);
        fetch("/api/cable-settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            factoryPrefs: currentPrefs,
            customPresets: currentPresets,
            readyCablePresets: currentReadyPresets,
            productionOrders: productionOrdersStore.getSnapshot(),
          }),
        })
          .then((r) => {
            if (!cancelled) setSyncStatus(r.ok ? "synced" : "error");
          })
          .catch(() => {
            if (!cancelled) setSyncStatus("error");
          });
      })
      .catch(() => {
        if (!cancelled) {
          setSyncStatus("error");
          refreshProStatus();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authStatus, session?.user?.email]);

  // Auto-save Rates, Labour, Densities & Custom Presets to MongoDB when logged in
  useEffect(() => {
    const email = session?.user?.email?.toLowerCase().trim() || null;
    if (authStatus !== "authenticated" || !email || loadedEmailRef.current !== email) {
      return;
    }
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      setSyncStatus("syncing");
      fetch("/api/cable-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          factoryPrefs,
          customPresets: isPro ? customPresets : [],
          readyCablePresets: isPro ? readyCablePresets : readyCablePresets.slice(0, 1),
          productionOrders,
        }),
      })
        .then((res) => setSyncStatus(res.ok ? "synced" : "error"))
        .catch(() => setSyncStatus("error"));
    }, 600);

    return () => window.clearTimeout(timer);
  }, [authStatus, session?.user?.email, factoryPrefs, customPresets, readyCablePresets, productionOrders, isPro]);

  const result = useMemo(() => calculateCableMetrics(spec), [spec]);

  const currentCodeLabel = useMemo(() => {
    const gaugeTag = result.nearestSwg ? `${result.nearestSwg.swg}` : `${result.microns}μm`;
    const mixSuffix = spec.isMixMode ? " Mix" : "";
    if (spec.dataCores > 0 && result.dataTotalStrands > 0) {
      const coreSuffix = spec.powerCores === 2 && spec.dataCores === 2 ? "" : ` (${result.totalCores}C)`;
      return `${result.powerTotalStrands}/${result.dataTotalStrands}/${gaugeTag}${mixSuffix}${coreSuffix}`;
    }
    return `${spec.powerCores}C × ${result.powerTotalStrands}/${gaugeTag}${mixSuffix}`;
  }, [spec.powerCores, spec.dataCores, spec.isMixMode, result.powerTotalStrands, result.dataTotalStrands, result.totalCores, result.nearestSwg, result.microns]);

  const allPresets: SavedCablePreset[] = useMemo(
    () => [...CABLE_PRESETS, ...customPresets],
    [customPresets]
  );

  const activePresetId = useMemo(
    () => allPresets.find((p) => isSpecMatchingPreset(spec, p))?.id ?? null,
    [allPresets, spec]
  );

  const updateField = <K extends keyof CableSpecInput>(
    key: K,
    value: CableSpecInput[K]
  ) => {
    if (FACTORY_PREF_KEYS.has(String(key))) {
      prefsStore.write({ ...factoryPrefs, [key]: value });
      return;
    }
    setCableSpec((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (presetId: string) => {
    const found = allPresets.find((p) => p.id === presetId);
    if (!found) return;
    setLastCustomPresetId(found.isCustom ? found.id : null);
    setCableSpec((prev) => ({
      ...prev,
      isMixMode: false,
      ...found.spec,
      actualBundleWeightKg: null,
    }));
    if (found.spec.labourMode !== undefined || found.spec.labourValue !== undefined) {
      prefsStore.write({
        ...factoryPrefs,
        ...(found.spec.labourMode !== undefined ? { labourMode: found.spec.labourMode } : {}),
        ...(found.spec.labourValue !== undefined ? { labourValue: found.spec.labourValue } : {}),
      });
    }
  };

  const buildSpecSnapshot = (label: string): SavedCablePreset["spec"] => ({
    presetName: `Custom ${label}`,
    powerCores: spec.powerCores,
    powerStrands: spec.powerStrands,
    powerInnerOdMm: spec.powerInnerOdMm,
    dataCores: spec.dataCores,
    dataStrands: spec.dataStrands,
    dataInnerOdMm: spec.dataInnerOdMm,
    isMixMode: spec.isMixMode,
    powerMixItems: spec.powerMixItems,
    dataMixItems: spec.dataMixItems,
    wireDiameterMm: spec.wireDiameterMm,
    outerOdMm: spec.outerOdMm,
    labourMode: spec.labourMode,
    labourValue: spec.labourValue,
  });

  const toggleMixMode = () => {
    setCableSpec((prev) => {
      if (!prev.isMixMode) {
        return {
          ...prev,
          isMixMode: true,
          powerMixItems: [{ id: `p-${Date.now()}`, strands: prev.powerStrands, metal: "copper", wireDiameterMm: prev.wireDiameterMm }],
          dataMixItems:
            prev.dataCores > 0
              ? [{ id: `d-${Date.now()}`, strands: prev.dataStrands, metal: "copper", wireDiameterMm: prev.wireDiameterMm }]
              : [],
        };
      }
      const sumP = prev.powerMixItems.reduce((s, x) => s + Math.max(0, x.strands), 0);
      const sumD = prev.dataMixItems.reduce((s, x) => s + Math.max(0, x.strands), 0);
      return {
        ...prev,
        isMixMode: false,
        powerStrands: sumP || prev.powerStrands,
        dataStrands: sumD || prev.dataStrands,
      };
    });
  };

  const updateMixList = (
    group: "power" | "data",
    updater: (items: StrandMixItem[]) => StrandMixItem[]
  ) => {
    const key = group === "power" ? "powerMixItems" : "dataMixItems";
    setCableSpec((prev) => ({ ...prev, [key]: updater(prev[key]) }));
  };

  const addMixItem = (group: "power" | "data") => {
    updateMixList(group, (items) => [
      ...items,
      {
        id: `${group[0]}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        strands: 10,
        metal: "cca",
        wireDiameterMm: spec.wireDiameterMm,
      },
    ]);
  };

  const updateMixItem = (group: "power" | "data", id: string, patch: Partial<StrandMixItem>) => {
    updateMixList(group, (items) => items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeMixItem = (group: "power" | "data", id: string) => {
    updateMixList(group, (items) => (items.length <= 1 ? items : items.filter((it) => it.id !== id)));
  };

  const splitMixItemHalf = (group: "power" | "data", id: string) => {
    updateMixList(group, (items) => {
      const idx = items.findIndex((it) => it.id === id);
      if (idx === -1) return items;
      const target = items[idx];
      if (target.strands < 2) return items;
      const firstHalf = Math.ceil(target.strands / 2);
      const secondHalf = target.strands - firstHalf;
      const next = [...items];
      next.splice(
        idx,
        1,
        { ...target, strands: firstHalf },
        {
          id: `${group[0]}-${Date.now()}-split`,
          strands: secondHalf,
          metal: target.metal === "copper" ? "cca" : "copper",
          wireDiameterMm: target.wireDiameterMm,
        }
      );
      return next;
    });
  };

  const saveCurrentAsPreset = (customLabel?: string) => {
    const code = (customLabel || currentCodeLabel).trim();
    if (!code) return;
    const newPreset: SavedCablePreset = {
      id: `custom-${Date.now()}`,
      code,
      name: `Custom ${code}`,
      subtitle: `${spec.powerCores}C×${spec.powerStrands} + ${spec.dataCores}C×${spec.dataStrands}, ${spec.outerOdMm}mm OD`,
      isCustom: true,
      spec: buildSpecSnapshot(code),
    };
    const filtered = customPresets.filter((p) => p.code.toLowerCase() !== code.toLowerCase());
    persistCustomPresets([...filtered, newPreset]);
    setLastCustomPresetId(newPreset.id);
    setCableSpec((prev) => ({ ...prev, presetName: newPreset.name }));
  };

  const updateCustomPreset = (id: string) => {
    const code = currentCodeLabel.trim();
    const updated = customPresets.map((p) =>
      p.id === id
        ? {
            ...p,
            code,
            name: `Custom ${code}`,
            subtitle: `${spec.powerCores}C×${spec.powerStrands} + ${spec.dataCores}C×${spec.dataStrands}, ${spec.outerOdMm}mm OD`,
            spec: buildSpecSnapshot(code),
          }
        : p
    );
    persistCustomPresets(updated);
    setCableSpec((prev) => ({ ...prev, presetName: `Custom ${code}` }));
  };

  const deleteCustomPreset = (id: string) => {
    if (lastCustomPresetId === id) setLastCustomPresetId(null);
    persistCustomPresets(customPresets.filter((p) => p.id !== id));
  };

  /**
   * Parses shorthand like "30/8/42" (Power/Data/SWG) or "30/8/100" (microns) or "24/40" (uniform).
   */
  const applyQuickCode = (rawInput: string, alsoSave: boolean): boolean => {
    const parts = rawInput
      .trim()
      .split(/[/\-xX×\s]+/)
      .map((s) => parseFloat(s))
      .filter((n) => Number.isFinite(n) && n >= 0);

    if (parts.length < 2) return false;

    let powerStrands = spec.powerStrands;
    let dataStrands = spec.dataStrands;
    let dataCores = spec.dataCores;
    let gaugeNumber = 42;

    if (parts.length >= 3) {
      powerStrands = Math.round(parts[0]);
      dataStrands = Math.round(parts[1]);
      dataCores = dataStrands > 0 ? Math.max(2, spec.dataCores || 2) : 0;
      gaugeNumber = parts[2];
    } else {
      powerStrands = Math.round(parts[0]);
      dataStrands = 0;
      dataCores = 0;
      gaugeNumber = parts[1];
    }

    const swgMatch = SWG_TABLE.find((s) => s.swg === Math.round(gaugeNumber));
    const wireDiameterMm = swgMatch
      ? swgMatch.mm
      : gaugeNumber >= 50
        ? gaugeNumber / 1000
        : spec.wireDiameterMm;

    const codeLabel = rawInput.trim();
    const nextSpec: CableSpecInput = {
      ...spec,
      presetName: `Custom ${codeLabel}`,
      powerCores: Math.max(1, spec.powerCores || 2),
      powerStrands,
      dataCores,
      dataStrands,
      wireDiameterMm,
      isMixMode: false,
    };

    setCableSpec(nextSpec);

    if (alsoSave) {
      const newPreset: SavedCablePreset = {
        id: `custom-${Date.now()}`,
        code: codeLabel,
        name: `Custom ${codeLabel}`,
        subtitle: `${nextSpec.powerCores}C×${powerStrands} + ${dataCores}C×${dataStrands}, ${nextSpec.outerOdMm}mm OD`,
        isCustom: true,
        spec: {
          presetName: `Custom ${codeLabel}`,
          powerCores: nextSpec.powerCores,
          powerStrands,
          powerInnerOdMm: nextSpec.powerInnerOdMm,
          dataCores,
          dataStrands,
          dataInnerOdMm: nextSpec.dataInnerOdMm,
          wireDiameterMm,
          outerOdMm: nextSpec.outerOdMm,
        },
      };
      const filtered = customPresets.filter((p) => p.code.toLowerCase() !== codeLabel.toLowerCase());
      persistCustomPresets([...filtered, newPreset]);
    }

    return true;
  };

  const applyMaterialPreset = (
    updates: Partial<
      Pick<
        CableSpecInput,
        | "conductorDensity"
        | "conductorRatePerKg"
        | "innerDensity"
        | "innerRatePerKg"
        | "outerDensity"
        | "outerRatePerKg"
      >
    >
  ) => {
    prefsStore.write({ ...factoryPrefs, ...updates });
  };

  const resetSpec = () => {
    setLastCustomPresetId(null);
    setCableSpec(DEFAULT_CABLE_SPEC);
    prefsStore.write(DEFAULT_FACTORY_PREFS);
  };
  const toggleSwgChart = () => setShowSwgChart((prev) => !prev);

  const handleCopySummary = async () => {
    const swgLabel = result.nearestSwg ? ` / ${result.nearestSwg.swg} SWG` : "";
    const bundleNote = result.isBundleWeightOverridden
      ? `Scale Match: ${spec.bundleLengthMeters}m Bundle = ${spec.actualBundleWeightKg?.toFixed(2)} kg (Outer PVC ${result.outerWeightDiffKg >= 0 ? "+" : ""}${result.outerWeightDiffKg.toFixed(2)} kg)`
      : `Mode: Formula (${spec.bundleLengthMeters}m = ${result.theoreticalBundleWeightKg.toFixed(2)} kg)`;
    const lines = [
      `*${spec.presetName || "Cable Costing Report"}*`,
      `Spec: ${spec.powerCores}C×${spec.powerStrands} + ${spec.dataCores}C×${spec.dataStrands} | ${result.microns}μm (${spec.wireDiameterMm.toFixed(3)}mm${swgLabel}) | Outer OD ${spec.outerOdMm}mm`,
      bundleNote,
      `Rates: Copper ₹${spec.conductorRatePerKg}/kg${result.hasCca ? ` | CCA ₹${spec.ccaRatePerKg}/kg` : ""} | Inner Dana ₹${spec.innerRatePerKg}/kg | Outer Dana ₹${spec.outerRatePerKg}/kg`,
      ``,
      `--- *1 Meter* ---`,
      `Copper: ${formatWeight(result.per1m.totalCopperGrams)} (${formatInr(result.per1m.copperCost)})`,
      ...(result.hasCca
        ? [`CCA: ${formatWeight(result.per1m.totalCcaGrams)} (${formatInr(result.per1m.ccaCost)})`]
        : []),
      `Inner Dana (LD/Hard): ${formatWeight(result.per1m.innerDanaGrams)} (${formatInr(result.per1m.innerDanaCost)})`,
      `Outer Dana (DOP PVC): ${formatWeight(result.per1m.outerDanaGrams)} (${formatInr(result.per1m.outerDanaCost)})`,
      ...(result.per1m.overheadCost > 0
        ? [
            `Labour/OH (${
              spec.labourMode === "percent"
                ? `${spec.labourValue}%`
                : `₹${spec.labourValue}/m`
            }): ${formatInr(result.per1m.overheadCost)}`,
          ]
        : []),
      `*Total 1m Cost: ${formatInr(result.per1m.totalCost)}* (Wt: ${formatWeight(result.per1m.totalCableGrams)})`,
      ``,
      `--- *100 Meters (1 Coil)* ---`,
      `*Total 100m Cost: ${formatInr(result.per100m.totalCost)}* (Wt: ${formatWeight(result.per100m.totalCableGrams)})`,
      ``,
      `--- *${result.perBundle.label}* ---`,
      `Copper: ${formatWeight(result.perBundle.totalCopperGrams)} (${formatInr(result.perBundle.copperCost)})`,
      ...(result.hasCca
        ? [`CCA: ${formatWeight(result.perBundle.totalCcaGrams)} (${formatInr(result.perBundle.ccaCost)})`]
        : []),
      `Inner Dana: ${formatWeight(result.perBundle.innerDanaGrams)} (${formatInr(result.perBundle.innerDanaCost)})`,
      `Outer Dana: ${formatWeight(result.perBundle.outerDanaGrams)} (${formatInr(result.perBundle.outerDanaCost)})`,
      `*Total ${result.perBundle.label} Cost: ${formatInr(result.perBundle.totalCost)}* (Wt: ${formatWeight(result.perBundle.totalCableGrams)})`,
      ``,
      `--- *1000 Meters (1 km)* ---`,
      `*Total 1000m Cost: ${formatInr(result.per1000m.totalCost)}* (Wt: ${formatWeight(result.per1000m.totalCableGrams)})`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const effectiveSyncStatus: CloudSyncStatus =
    authStatus === "authenticated" ? syncStatus : "local";

  const isAdminSession = Boolean(
    session?.user?.email && ADMIN_EMAILS.has(session.user.email.toLowerCase().trim())
  );

  return {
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
    isLoggedIn: authStatus === "authenticated",
    isPro: authStatus === "authenticated" && (isPro || isAdminSession),
    userEmail: session?.user?.email ?? null,
    syncStatus: effectiveSyncStatus,
    refreshProStatus,
    updateField,
    applyPreset,
    saveCurrentAsPreset,
    updateCustomPreset,
    deleteCustomPreset,
    saveReadyCablePreset: (preset: SavedReadyCablePreset) => {
      const next = [preset, ...readyCablePresets.filter((p) => p.id !== preset.id)];
      readyPresetsStore.write(next);
    },
    deleteReadyCablePreset: (id: string) => {
      readyPresetsStore.write(readyCablePresets.filter((p) => p.id !== id));
    },
    saveProductionOrder: (order: ProductionOrder) => {
      const next = [order, ...productionOrders.filter((o) => o.id !== order.id)];
      productionOrdersStore.write(next);
    },
    deleteProductionOrder: (id: string) => {
      productionOrdersStore.write(productionOrders.filter((o) => o.id !== id));
    },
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
  };
}
