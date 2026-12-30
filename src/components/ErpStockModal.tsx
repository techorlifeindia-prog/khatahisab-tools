// [TL-ERP-F-CM: KhataHisab ERP Live Stock & Quick In/Out Modal]
"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Package, RefreshCw, Settings2, X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";

export interface ErpInventoryItem {
  id: number;
  name: string;
  sku: string;
  unit: string;
  currentStock: number;
  minLevel: number;
  reorderLevel: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function ErpStockModal({ open, onClose }: Props) {
  const [items, setItems] = useState<ErpInventoryItem[]>([]);
  const [configured, setConfigured] = useState(true);
  const [showConfig, setShowConfig] = useState(false);
  const [erpUrl, setErpUrl] = useState("http://localhost:5000");
  const [erpApiKey, setErpApiKey] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadStock = useCallback(async (q = "") => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/erp-stock?search=${encodeURIComponent(q)}`);
      const data = (await res.json()) as {
        configured?: boolean;
        erpUrl?: string;
        items?: ErpInventoryItem[];
        error?: string;
      };
      setConfigured(Boolean(data.configured));
      if (data.erpUrl) setErpUrl(data.erpUrl);
      if (data.error) setError(data.error);
      if (Array.isArray(data.items)) setItems(data.items);
    } catch {
      setError("Failed to load ERP stock");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch(`/api/erp-stock?search=${encodeURIComponent(search)}`)
      .then((res) => res.json())
      .then(
        (data: {
          configured?: boolean;
          erpUrl?: string;
          items?: ErpInventoryItem[];
          error?: string;
        }) => {
          if (cancelled) return;
          setConfigured(Boolean(data.configured));
          if (data.erpUrl) setErpUrl(data.erpUrl);
          setError(data.error || "");
          if (Array.isArray(data.items)) setItems(data.items);
        }
      )
      .catch(() => {
        if (!cancelled) setError("Failed to load ERP stock");
      });
    return () => {
      cancelled = true;
    };
  }, [open, search]);

  if (!open) return null;

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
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
      await loadStock(search);
    } finally {
      setLoading(false);
    }
  };

  const isItemLow = (i: ErpInventoryItem) => {
    const threshold = i.reorderLevel > 0 ? i.reorderLevel : i.minLevel;
    return threshold > 0 && i.currentStock <= threshold;
  };
  const lowCount = items.filter(isItemLow).length;

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4" onClick={onClose}>
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full h-full sm:h-auto sm:max-w-2xl sm:max-h-[90vh] bg-white sm:rounded-2xl border-0 sm:border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-black text-slate-900">KhataHisab ERP Stock</h2>
                <p className="text-[11px] font-semibold text-slate-500">
                  Live Raw Material &amp; Finished Stock {lowCount > 0 ? `• ⚠️ ${lowCount} Low Stock` : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowConfig((v) => !v)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                title="ERP Connection Settings"
              >
                <Settings2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => loadStock(search)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
              <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {(!configured || showConfig) && (
            <form onSubmit={handleSaveConfig} className="p-3 bg-indigo-50/70 border-b border-indigo-100 space-y-2">
              <div className="text-xs font-extrabold text-indigo-900">Connect KhataHisab ERP</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={erpUrl}
                  onChange={(e) => setErpUrl(e.target.value)}
                  placeholder="ERP URL (e.g. http://localhost:5000)"
                  className="px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs font-bold outline-none"
                />
                <input
                  type="text"
                  autoComplete="off"
                  value={erpApiKey}
                  onChange={(e) => setErpApiKey(e.target.value)}
                  placeholder="External API Key (ORL-CL1-...)"
                  className="px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs font-bold outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !erpUrl.trim() || !erpApiKey.trim()}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold disabled:opacity-50"
              >
                Save &amp; Sync Stock
              </button>
            </form>
          )}

          {error && (
            <div className="mx-4 mt-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <div className="px-4 py-2 border-b border-slate-100">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Wire, Type-C, V8, Soldering Lead..."
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-indigo-500"
            />
          </div>

          <div className="p-3 overflow-y-auto space-y-2">
            {items.length === 0 ? (
              <p className="py-8 text-center text-xs font-bold text-slate-400">
                {loading ? "Loading ERP inventory..." : configured ? "No items found." : "Enter ERP URL & API Key above to connect."}
              </p>
            ) : (
              items.map((item) => {
                const isLow = isItemLow(item);
                return (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                      isLow ? "bg-red-50/70 border-red-200" : "bg-slate-50/70 border-slate-200"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-slate-900 truncate">{item.name}</span>
                        {isLow && (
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
                    <div
                      className={`px-2.5 py-1 rounded-xl border text-xs font-black shrink-0 ${
                        isLow
                          ? "bg-red-100/80 border-red-200 text-red-700"
                          : "bg-white border-slate-200 text-slate-900"
                      }`}
                    >
                      {item.currentStock} {item.unit}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
