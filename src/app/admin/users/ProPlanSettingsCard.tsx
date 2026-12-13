// [TL-ADMIN-F-CM: Pro Plan & Razorpay Settings Card]
"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Crown, KeyRound, Save, CheckCircle2 } from "lucide-react";

interface AdminPlanState {
  planTitle: string;
  priceInr: number;
  originalPriceInr: number;
  durationDays: number;
  razorpayActive: boolean;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  hasSecret: boolean;
}

export default function ProPlanSettingsCard() {
  const [form, setForm] = useState<AdminPlanState>({
    planTitle: "Cable & Wire Pro Plan",
    priceInr: 49,
    originalPriceInr: 499,
    durationDays: 30,
    razorpayActive: true,
    razorpayKeyId: "",
    razorpayKeySecret: "",
    hasSecret: false,
  });
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/pro-plan")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.plan) return;
        setForm((prev) => ({
          ...prev,
          planTitle: data.plan.planTitle ?? prev.planTitle,
          priceInr: data.plan.priceInr ?? prev.priceInr,
          originalPriceInr: data.plan.originalPriceInr ?? prev.originalPriceInr,
          durationDays: data.plan.durationDays ?? prev.durationDays,
          razorpayActive: data.plan.razorpayActive ?? prev.razorpayActive,
          razorpayKeyId: data.admin?.razorpayKeyId ?? "",
          hasSecret: Boolean(data.admin?.hasSecret),
        }));
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/pro-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planTitle: form.planTitle,
          priceInr: Number(form.priceInr),
          originalPriceInr: Number(form.originalPriceInr),
          durationDays: Number(form.durationDays),
          razorpayActive: form.razorpayActive,
          razorpayKeyId: form.razorpayKeyId,
          razorpayKeySecret: form.razorpayKeySecret || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Failed to save settings");
      } else {
        setForm((prev) => ({
          ...prev,
          razorpayKeySecret: "",
          hasSecret: Boolean(data.admin?.hasSecret),
        }));
        setMsg("Saved! New price & Razorpay settings are live.");
      }
    } catch {
      setMsg("Network error while saving");
    } finally {
      setSaving(false);
    }
  };

  const validityLabel =
    form.durationDays === 0 ? "Lifetime" : `${form.durationDays}d`;

  return (
    <form
      onSubmit={handleSave}
      className="bg-white px-4 py-3 rounded-2xl border border-amber-200/80 shadow-xs space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="flex items-center gap-2.5 text-left min-w-0 flex-1"
        >
          <div className="p-1.5 bg-amber-100 text-amber-700 rounded-xl shrink-0">
            <Crown className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900">
                Pro Plan &amp; Razorpay
              </h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                {form.originalPriceInr > form.priceInr ? `₹${form.originalPriceInr} → ` : ""}₹{form.priceInr} / {validityLabel}
              </span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                  form.razorpayActive && form.razorpayKeyId
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {form.razorpayActive && form.razorpayKeyId ? "Razorpay Live ✓" : "Razorpay Setup"}
              </span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {expanded && (
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.razorpayActive}
                onChange={(e) => setForm((p) => ({ ...p, razorpayActive: e.target.checked }))}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600"
              />
              Enabled
            </label>
          )}
          <button
            type="button"
            onClick={() => setExpanded((p) => !p)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors"
          >
            <span>{expanded ? "Hide" : "Edit"}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2">
          <label className="block text-xs font-bold text-slate-600 mb-1">Plan Title</label>
          <input
            type="text"
            value={form.planTitle}
            onChange={(e) => setForm((p) => ({ ...p, planTitle: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">MRP (₹, 0 = Hide)</label>
          <input
            type="number"
            min={0}
            value={form.originalPriceInr}
            onChange={(e) => setForm((p) => ({ ...p, originalPriceInr: Math.max(0, Number(e.target.value) || 0) }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Offer Price (₹)</label>
          <input
            type="number"
            min={1}
            value={form.priceInr}
            onChange={(e) => setForm((p) => ({ ...p, priceInr: Number(e.target.value) || 1 }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-900"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Validity (Days, 0 = Life)</label>
          <input
            type="number"
            min={0}
            value={form.durationDays}
            onChange={(e) => setForm((p) => ({ ...p, durationDays: Math.max(0, Number(e.target.value) || 0) }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-900"
            required
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-sm font-bold transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Plan"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 mb-1">
            <KeyRound className="w-3.5 h-3.5 text-slate-400" />
            Razorpay Key ID (or set RAZORPAY_KEY_ID in .env)
          </label>
          <input
            type="text"
            placeholder="rzp_live_... or rzp_test_..."
            value={form.razorpayKeyId}
            onChange={(e) => setForm((p) => ({ ...p, razorpayKeyId: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-800"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 mb-1">
            <KeyRound className="w-3.5 h-3.5 text-slate-400" />
            Razorpay Key Secret {form.hasSecret ? "(Saved ✓ — leave blank to keep)" : ""}
          </label>
          <input
            type="password"
            placeholder={form.hasSecret ? "••••••••••••••••" : "Enter Razorpay Key Secret"}
            value={form.razorpayKeySecret}
            onChange={(e) => setForm((p) => ({ ...p, razorpayKeySecret: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-800"
          />
        </div>
      </div>

      {msg && (
        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
          <CheckCircle2 className="w-4 h-4" />
          <span>{msg}</span>
        </div>
      )}
        </>
      )}
    </form>
  );
}
