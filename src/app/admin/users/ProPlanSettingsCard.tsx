// [TL-ADMIN-F-CM: Pro Plan & Razorpay Settings Card]
"use client";

import { useEffect, useState } from "react";
import { Crown, KeyRound, Save, CheckCircle2 } from "lucide-react";

interface AdminPlanState {
  planTitle: string;
  priceInr: number;
  durationDays: number;
  razorpayActive: boolean;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  hasSecret: boolean;
}

export default function ProPlanSettingsCard() {
  const [form, setForm] = useState<AdminPlanState>({
    planTitle: "Cable & Wire Pro Plan",
    priceInr: 199,
    durationDays: 365,
    razorpayActive: true,
    razorpayKeyId: "",
    razorpayKeySecret: "",
    hasSecret: false,
  });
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

  return (
    <form
      onSubmit={handleSave}
      className="bg-white p-5 rounded-3xl border border-amber-200/80 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-amber-100 text-amber-700 rounded-xl">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Pro Plan &amp; Razorpay Settings
            </h2>
            <p className="text-xs text-slate-500">
              Change Pro amount, validity &amp; Razorpay keys anytime (9 presets stay free; 10th+ requires Pro).
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.razorpayActive}
            onChange={(e) => setForm((p) => ({ ...p, razorpayActive: e.target.checked }))}
            className="w-4 h-4 rounded border-slate-300 text-blue-600"
          />
          Razorpay Enabled
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
          <label className="block text-xs font-bold text-slate-600 mb-1">Price (₹ INR)</label>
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
          <label className="block text-xs font-bold text-slate-600 mb-1">Validity (Days, 0 = Lifetime)</label>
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
    </form>
  );
}
