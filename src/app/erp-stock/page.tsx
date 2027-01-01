// [TL-ERP-F-PG: KhataHisab ERP Items & Live Stock Page]
"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Camera, Loader2, Package, RefreshCw, Settings2 } from "lucide-react";
import { PageBackButton } from "@/components/PageBackButton";
import { MobileMenu } from "@/components/MobileMenu";
import { useCableCalculator } from "@/app/cable-calculator/useCableCalculator";
import { formatInr } from "@/app/cable-calculator/cableMath";

interface ErpInventoryItem {
  id: number;
  name: string;
  sku: string;
  unit: string;
  currentStock: number;
  minLevel: number;
  reorderLevel: number;
}

const CACHE_KEY = "kh_erp_stock_cache_v1";
const emptySubscribe = () => () => {};

function readCache(): ErpInventoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(CACHE_KEY) || "[]") as unknown;
    return Array.isArray(parsed) ? (parsed as ErpInventoryItem[]) : [];
  } catch {
    return [];
  }
}

export default function ErpStockPage() {
  const router = useRouter();
  const { readyCablePresets } = useCableCalculator();
  const [syncedId, setSyncedId] = useState("");
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const cachedItems = useMemo(() => (hydrated ? readCache() : []), [hydrated]);
  const [items, setItems] = useState<ErpInventoryItem[]>([]);
  const [configured, setConfigured] = useState(true);
  const [showConfig, setShowConfig] = useState(false);
  const [erpUrl, setErpUrl] = useState("https://khatahisab.in");
  const [erpApiKey, setErpApiKey] = useState("");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [settledKey, setSettledKey] = useState("");
  const [error, setError] = useState("");

  const queryKey = `${search}::${refreshTick}`;
  const syncing = settledKey !== queryKey;
  const displayItems = items.length > 0 ? items : syncing ? cachedItems : items;

  // [TL-ERP-F-PG-01: Stale-while-revalidate fetch — keep cached cards visible while syncing live values]
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/erp-stock?search=${encodeURIComponent(search)}`)
      .then((res) => res.json())
      .then((data: { configured?: boolean; erpUrl?: string; items?: ErpInventoryItem[]; error?: string }) => {
        if (cancelled) return;
        setConfigured(Boolean(data.configured));
        if (data.erpUrl) setErpUrl(data.erpUrl);
        setError(data.error || "");
        if (Array.isArray(data.items)) {
          setItems(data.items);
          if (!search.trim()) {
            try {
              window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(data.items));
            } catch { /* ignore quota errors */ }
          }
        }
      })
      .catch(() => { if (!cancelled) setError("Failed to load ERP stock"); })
      .finally(() => { if (!cancelled) setSettledKey(queryKey); });
    return () => { cancelled = true; };
  }, [search, queryKey]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/erp-stock", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ erpUrl, erpApiKey }),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        setError(d.error || "Failed to save ERP settings");
        return;
      }
      setShowConfig(false);
      setRefreshTick((t) => t + 1);
    } finally {
      setSaving(false);
    }
  };

  const isLow = (i: ErpInventoryItem) => {
    const threshold = i.reorderLevel > 0 ? i.reorderLevel : i.minLevel;
    return threshold > 0 && i.currentStock <= threshold;
  };
  const lowCount = displayItems.filter(isLow).length;

  const filteredCable = useMemo(() => {
    const q = search.trim().toLowerCase();
    return readyCablePresets.filter(
      (p) => !q || p.cableTitle.toLowerCase().includes(q) || p.customerName.toLowerCase().includes(q)
    );
  }, [readyCablePresets, search]);

  const syncCableItem = async (id: string, name: string, salePrice: number, gstRate: number) => {
    setSyncedId(id);
    try {
      await fetch("/api/erp-parties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, salePrice, gstRate, unit: "Pcs" }),
      });
    } finally {
      setTimeout(() => setSyncedId((cur) => (cur === id ? "" : cur)), 1500);
    }
  };

  const totalCount = displayItems.length + filteredCable.length;

  return (
    <div className="max-w-4xl mx-auto px-0 sm:px-4 pt-0 pb-8 space-y-3">
      <div className="sticky top-0 z-30 -mx-[2px] sm:mx-0 px-2 sm:px-0 py-2.5 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/70 md:static md:mx-0 md:px-0 md:pt-4 md:pb-0 md:bg-transparent md:border-0 md:backdrop-blur-none flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <PageBackButton onClick={() => (window.history.length > 1 ? router.back() : router.push("/orders"))} ariaLabel="Back" />
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black text-slate-900 leading-tight truncate">ERP Items &amp; Stock</h1>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                {totalCount} Items • Live Stock &amp; Rates {lowCount > 0 ? `• ⚠️ ${lowCount} Low Stock` : ""}
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button type="button" onClick={() => setShowConfig((v) => !v)} className={`p-2 rounded-xl transition-colors ${showConfig ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 hover:bg-slate-200 text-slate-700"}`} title="ERP Connection Settings">
            <Settings2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => setRefreshTick((t) => t + 1)} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700" title="Refresh">
            <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
          </button>
          <MobileMenu />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 shadow-xs space-y-2.5">
        {showConfig && (
          <form onSubmit={handleSaveConfig} className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 space-y-2">
            <div className="text-xs font-extrabold text-indigo-900">Connect KhataHisab ERP</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" value={erpUrl} onChange={(e) => setErpUrl(e.target.value)} placeholder="ERP URL (e.g. http://localhost:5000)" className="px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs font-bold outline-none" />
              <input type="text" autoComplete="off" value={erpApiKey} onChange={(e) => setErpApiKey(e.target.value)} placeholder="External API Key (ORL-CL1-...)" className="px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs font-bold outline-none" />
            </div>
            <button type="submit" disabled={saving || !erpUrl.trim() || !erpApiKey.trim()} className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold disabled:opacity-50">
              {saving ? "Saving..." : "Save & Sync Stock"}
            </button>
          </form>
        )}

        {error && <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">{error}</div>}

        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search all items, SKU, Wire, Type-C..." className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-indigo-500" />

        <div className="space-y-2">
          {displayItems.length === 0 && syncing && (
            <div className="space-y-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 animate-pulse">
                  <div className="space-y-1.5 flex-1"><div className="h-3.5 w-36 rounded bg-slate-200" /><div className="h-2.5 w-24 rounded bg-slate-200/80" /></div>
                  <div className="h-6 w-16 rounded-xl bg-slate-200 shrink-0" />
                </div>
              ))}
            </div>
          )}

          {displayItems.map((item) => {
            const low = isLow(item);
            return (
              <div key={`erp-${item.id}`} className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${low ? "bg-red-50/70 border-red-200" : "bg-slate-50/70 border-slate-200"}`}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-slate-900 truncate">{item.name}</span>
                    {low && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-extrabold shrink-0">
                        <AlertTriangle className="w-2.5 h-2.5" /> Reorder
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {item.sku ? `SKU: ${item.sku}` : "Live ERP Item"}
                    {item.minLevel > 0 && ` • Min: ${item.minLevel}`}
                    {item.reorderLevel > 0 && ` • Reorder: ${item.reorderLevel}`}
                  </div>
                </div>
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-black shrink-0 ${low ? "bg-red-100/80 border-red-200 text-red-700" : "bg-white border-slate-200 text-slate-900"} ${syncing ? "animate-pulse opacity-80" : ""}`}>
                  {syncing && <Loader2 className="w-3 h-3 animate-spin text-indigo-500" />}
                  <span>{item.currentStock} {item.unit}</span>
                </div>
              </div>
            );
          })}

          {filteredCable.map((p) => {
            const gst = typeof p.input?.gstPct === "number" ? p.input.gstPct : 18;
            const withGst = p.quotedPrice * (1 + gst / 100);
            return (
              <div key={p.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
                    {p.mouldImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.mouldImage} alt={p.cableTitle} className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{p.cableTitle}</div>
                    <div className="text-[11px] font-semibold text-slate-500 truncate">
                      Quote {formatInr(p.quotedPrice)} • Incl. {gst}% GST {formatInr(withGst)}
                    </div>
                  </div>
                </div>
                {configured && (
                  <button type="button" onClick={() => syncCableItem(p.id, p.cableTitle, p.quotedPrice, gst)} className="px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-extrabold text-indigo-700 shrink-0">
                    {syncedId === p.id ? "Synced ✓" : "Sync ERP"}
                  </button>
                )}
              </div>
            );
          })}

          {!syncing && totalCount === 0 && (
            <p className="py-8 text-center text-xs font-bold text-slate-400">
              {configured ? "No items found." : "Enter ERP URL & API Key above to connect."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
