// [TL-DATACABLE-F-LIB: LocalStorage Stores & Format Helpers]
import { useSyncExternalStore } from "react";
import {
  ConnectorPreset,
  DataCableAssemblyInput,
  DEFAULT_DATA_CABLE_INPUT,
  SIDE_A_PRESETS,
  SIDE_B_PRESETS,
} from "./dataCableMath";

export interface CustomConnectorsStore {
  sideA: ConnectorPreset[];
  sideB: ConnectorPreset[];
  colors?: ConnectorPreset[];
  initialized?: boolean;
}

export const DEFAULT_COLORS: ConnectorPreset[] = [
  { id: "Black", label: "Black", defaultRate: 0 },
  { id: "Blue", label: "Blue", defaultRate: 0 },
  { id: "Grey", label: "Grey", defaultRate: 0 },
  { id: "Red", label: "Red", defaultRate: 0 },
  { id: "Red TP", label: "Red TP", defaultRate: 0 },
  { id: "White", label: "White", defaultRate: 0 },
];

const DEFAULT_CONN_STORE: CustomConnectorsStore = {
  sideA: SIDE_A_PRESETS,
  sideB: SIDE_B_PRESETS,
  colors: DEFAULT_COLORS,
  initialized: true,
};

function createLocalStore<T>(
  key: string,
  fallback: T,
  parse: (raw: string) => T,
  serialize: (val: T) => string = (v) => JSON.stringify(v)
) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedVal: T = fallback;

  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  };

  const getSnapshot = (): T => {
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === cachedRaw) return cachedVal;
      cachedRaw = raw;
      cachedVal = raw ? parse(raw) : fallback;
      return cachedVal;
    } catch {
      return fallback;
    }
  };

  const write = (next: T) => {
    if (typeof window !== "undefined") {
      try {
        const raw = serialize(next);
        window.localStorage.setItem(key, raw);
        cachedRaw = raw;
        cachedVal = next;
      } catch {
        // Ignore storage quota errors
      }
    }
    listeners.forEach((cb) => cb());
  };

  return {
    useValue: () => useSyncExternalStore(subscribe, getSnapshot, () => fallback),
    write,
  };
}

export const assemblyInputStore = createLocalStore<DataCableAssemblyInput>(
  "kh_data_cable_assembly_v1",
  DEFAULT_DATA_CABLE_INPUT,
  (raw) => ({ ...DEFAULT_DATA_CABLE_INPUT, ...(JSON.parse(raw) as Partial<DataCableAssemblyInput>) })
);

export const partyFilterStore = createLocalStore<string>(
  "kh_data_cable_party_v1",
  "all",
  (raw) => raw || "all",
  (v) => v
);

export const editSessionStore = createLocalStore<string>(
  "kh_data_cable_edit_v1",
  "",
  (raw) => raw,
  (v) => v
);

export const customConnStore = createLocalStore<CustomConnectorsStore>(
  "kh_custom_connectors_v1",
  DEFAULT_CONN_STORE,
  (raw) => {
    const p = JSON.parse(raw) as Partial<CustomConnectorsStore>;
    if (p.initialized) {
      return {
        sideA: Array.isArray(p.sideA) && p.sideA.length > 0 ? p.sideA : SIDE_A_PRESETS,
        sideB: Array.isArray(p.sideB) && p.sideB.length > 0 ? p.sideB : SIDE_B_PRESETS,
        colors: Array.isArray(p.colors) && p.colors.length > 0 ? p.colors : DEFAULT_COLORS,
        initialized: true,
      };
    }
    return {
      sideA: [...SIDE_A_PRESETS, ...(Array.isArray(p.sideA) ? p.sideA : [])],
      sideB: [...SIDE_B_PRESETS, ...(Array.isArray(p.sideB) ? p.sideB : [])],
      colors: DEFAULT_COLORS,
      initialized: true,
    };
  },
  (v) => JSON.stringify({ ...v, initialized: true })
);

export function normalizeWaPhone(raw?: string): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11) return digits;
  return "";
}

export function toTitleCase(str: string): string {
  return str
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const OD_OPTIONS = ["3.0mm", "3.5mm", "4mm", "4.5mm", "5mm", "5.5mm", "6mm"];

export function formatSpecWithOd(rawSpec: string, od?: string): string {
  const cleanSpec = rawSpec.replace(/\s+/g, " ").trim();
  const cleanOd = (od || "4mm").trim();
  if (!cleanSpec) return cleanOd;
  if (/\d+(?:\.\d+)?\s*mm\b/i.test(cleanSpec)) return cleanSpec;
  return `${cleanSpec} • ${cleanOd}`;
}

export function splitSpecAndOd(rawSpec: string, existingOd?: string): { spec: string; od: string } {
  const clean = rawSpec.replace(/\s+/g, " ").trim();
  const m = clean.match(/^(.*?)\s*[•·-]?\s*(\d+(?:\.\d+)?\s*mm)$/i);
  if (m && m[1].trim()) {
    return { spec: m[1].trim(), od: existingOd || m[2].replace(/\s+/g, "") };
  }
  return { spec: clean, od: existingOd || "4mm" };
}

export function compressMouldPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 360;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Invalid image"));
    };
    img.src = url;
  });
}
