// [TL-ERP-P-PG: Dedicated ERP Parties Directory Page]
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Copy, Phone, Plus, Users } from "lucide-react";
import { PageBackButton } from "@/components/PageBackButton";
import { MobileMenu } from "@/components/MobileMenu";
import ProUpgradeModal from "@/components/ProUpgradeModal";
import { useCableCalculator } from "@/app/cable-calculator/useCableCalculator";
import { formatInr } from "@/app/cable-calculator/cableMath";
import { DEFAULT_DATA_CABLE_INPUT, calculateDataCableAssembly } from "@/app/cable-calculator/dataCableMath";
import { formatSpecWithOd, partyFilterStore, toTitleCase } from "@/app/cable-calculator/dataCableStores";

export default function ErpPartiesPage() {
  const router = useRouter();
  const { spec, result, currentCodeLabel, isLoggedIn, isPro, refreshProStatus, readyCablePresets, saveReadyCablePreset } = useCableCalculator();
  const [erpParties, setErpParties] = useState<{ id: number; name: string; mobile?: string }[]>([]);
  const [search, setSearch] = useState("");
  const [copiedName, setCopiedName] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newMobile, setNewMobile] = useState("");
  const [showProModal, setShowProModal] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    fetch("/api/erp-parties")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { parties?: { id: number; name: string; mobile?: string }[] } | null) => {
        if (!cancelled && data && Array.isArray(data.parties)) setErpParties(data.parties);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isLoggedIn]);

  const parties = useMemo(() => {
    const visible = isLoggedIn ? (isPro ? readyCablePresets : readyCablePresets.slice(0, 1)) : [];
    const map = new Map<string, { name: string; mobile: string; count: number; items: typeof visible }>();
    visible.forEach((p) => {
      const key = p.customerName.trim().toLowerCase();
      if (!key) return;
      const cur = map.get(key) || { name: p.customerName.trim(), mobile: "", count: 0, items: [] };
      if (!cur.mobile && p.customerMobile?.trim()) cur.mobile = p.customerMobile.trim();
      cur.count += 1;
      cur.items.push(p);
      map.set(key, cur);
    });
    if (isPro) {
      erpParties.forEach((ep) => {
        const key = ep.name.trim().toLowerCase();
        if (!key) return;
        const cur = map.get(key) || { name: ep.name.trim(), mobile: "", count: 0, items: [] };
        if (!cur.mobile && ep.mobile?.trim()) cur.mobile = ep.mobile.trim();
        map.set(key, cur);
      });
    }
    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.mobile.includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }));
  }, [isLoggedIn, isPro, readyCablePresets, erpParties, search]);

  const copyPartyList = (party: (typeof parties)[number]) => {
    const lines = [
      `*${toTitleCase(party.name)} — Rate List*`,
      ...party.items.map((it, i) => `${i + 1}. ${it.cableTitle} — ${formatInr(it.quotedPrice)}`),
    ];
    navigator.clipboard?.writeText(lines.join("\n")).catch(() => {});
    setCopiedName(party.name);
    setTimeout(() => setCopiedName((c) => (c === party.name ? "" : c)), 1600);
  };

  const openPartyItems = (partyName: string) => {
    partyFilterStore.write(partyName);
    router.push("/cable-calculator?tab=ready");
  };

  const handleAddParty = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (!isLoggedIn || (!isPro && parties.length >= 1)) {
      setShowProModal(true);
      return;
    }
    const dcResult = calculateDataCableAssembly(DEFAULT_DATA_CABLE_INPUT, result.per1m.totalCost);
    const wireSpec = formatSpecWithOd(currentCodeLabel, `${spec.outerOdMm}mm`);
    saveReadyCablePreset({
      id: `dc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      customerName: name,
      ...(newMobile.trim() ? { customerMobile: newMobile.trim() } : {}),
      cableTitle: `${wireSpec} • ${DEFAULT_DATA_CABLE_INPUT.cuttingLengthMm}mm`,
      wireSpec,
      color: DEFAULT_DATA_CABLE_INPUT.color,
      quotedPrice: Number(dcResult.sellingPricePerPiece.toFixed(2)),
      costPrice: Number(dcResult.totalCostPerPiece.toFixed(2)),
      specSummary: `${wireSpec} • ${DEFAULT_DATA_CABLE_INPUT.cuttingLengthMm}mm`,
      input: { ...DEFAULT_DATA_CABLE_INPUT, wireSpec },
      updatedAt: new Date().toISOString(),
    });
    setNewName("");
    setNewMobile("");
    setShowAdd(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-0 sm:px-4 pt-0 pb-8 space-y-3">
      <div className="sticky top-0 z-30 -mx-[2px] sm:mx-0 px-2 sm:px-0 py-2.5 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/70 md:static md:mx-0 md:px-0 md:pt-4 md:pb-0 md:bg-transparent md:border-0 md:backdrop-blur-none flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <PageBackButton onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} ariaLabel="Back" />
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black text-slate-900 leading-tight truncate">ERP Parties</h1>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                {parties.length} Parties • Tap Items to view &amp; edit rates
              </p>
            </div>
          </div>
        </div>
        <MobileMenu />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 shadow-xs space-y-2.5">
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search party name or mobile..."
            className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Party
          </button>
        </div>

        {showAdd && (
          <form onSubmit={handleAddParty} className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 grid grid-cols-1 sm:grid-cols-[1fr_140px_auto] gap-2">
            <input type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Party / Customer Name *" className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-white text-xs font-bold outline-none" />
            <input type="tel" value={newMobile} onChange={(e) => setNewMobile(e.target.value)} placeholder="WhatsApp / Mobile" className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-white text-xs font-bold outline-none" />
            <button type="submit" className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
              Save
            </button>
          </form>
        )}

        {parties.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-xs font-bold text-slate-400">No parties saved yet.</p>
            <button type="button" onClick={() => setShowAdd(true)} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold">
              + Add Party
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {parties.map((p) => (
              <div key={p.name} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-slate-900 truncate">{toTitleCase(p.name)}</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
                      {p.count} Items
                    </span>
                  </div>
                  {p.mobile && (
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mt-0.5">
                      <Phone className="w-3 h-3" /> {p.mobile}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {p.items.length > 0 && (
                    <button type="button" onClick={() => copyPartyList(p)} className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-extrabold text-slate-700 hover:bg-slate-100">
                      {copiedName === p.name ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedName === p.name ? "Copied" : "List"}</span>
                    </button>
                  )}
                  <button type="button" onClick={() => openPartyItems(p.name)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-extrabold">
                    <span>Items</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <ProUpgradeModal open={showProModal} onClose={() => setShowProModal(false)} onUpgraded={refreshProStatus} />
    </div>
  );
}
