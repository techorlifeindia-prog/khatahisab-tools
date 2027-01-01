// [TL-PRO-F-CM: Pro Plan Upgrade & Razorpay Checkout Modal]
"use client";

import { useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { CheckCircle2, Crown, Lock, LogIn, ShieldCheck, X } from "lucide-react";
import ModalPortal from "./ModalPortal";

interface PublicPlan {
  planTitle: string;
  priceInr: number;
  originalPriceInr: number;
  durationDays: number;
  razorpayActive: boolean;
  razorpayConfigured: boolean;
}

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => {
    open: () => void;
    on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
  };
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    const win = window as RazorpayWindow;
    if (win.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatValidity(days: number): string {
  if (days === 0) return "Lifetime Access";
  if (days === 365) return "1 Year Access";
  if (days === 30) return "1 Month Access";
  return `${days} Days Access`;
}

export default function ProUpgradeModal({
  open,
  onClose,
  onUpgraded,
}: {
  open: boolean;
  onClose: () => void;
  onUpgraded: () => void;
}) {
  const { data: session, status: authStatus } = useSession();
  const [plan, setPlan] = useState<PublicPlan>({
    planTitle: "Factory Suite Pro Plan",
    priceInr: 49,
    originalPriceInr: 499,
    durationDays: 30,
    razorpayActive: true,
    razorpayConfigured: false,
  });
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [userPro, setUserPro] = useState<{ isPro: boolean; proExpiresAt?: string | null; daysLeft?: number } | null>(null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/pro-plan")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.plan) {
          setPlan(data.plan);
          setError(null);
        }
        if (!cancelled && data?.user) {
          const exp = data.user.proExpiresAt || null;
          const daysLeft = exp ? Math.max(0, Math.ceil((new Date(exp).getTime() - Date.now()) / 86400000)) : undefined;
          setUserPro({ isPro: Boolean(data.user.isPro), proExpiresAt: exp, daysLeft });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPlan(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const isLoggedIn = authStatus === "authenticated";

  const handlePayNow = async () => {
    setError(null);
    setPaying(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError("Failed to load Razorpay Checkout. Check internet connection.");
        setPaying(false);
        return;
      }

      const orderRes = await fetch("/api/razorpay/create-order", { method: "POST" });
      const orderData = (await orderRes.json()) as {
        orderId?: string;
        amountPaise?: number;
        currency?: string;
        keyId?: string;
        planTitle?: string;
        error?: string;
      };

      if (!orderRes.ok || !orderData.orderId || !orderData.keyId) {
        setError(orderData.error || "Unable to start payment.");
        setPaying(false);
        return;
      }

      const win = window as RazorpayWindow;
      if (!win.Razorpay) {
        setError("Razorpay SDK unavailable.");
        setPaying(false);
        return;
      }

      const rzp = new win.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || "INR",
        name: "KhataHisab Tools",
        description: orderData.planTitle || plan.planTitle,
        order_id: orderData.orderId,
        prefill: {
          name: session?.user?.name || "",
          email: session?.user?.email || "",
        },
        theme: { color: "#0f172a" },
        handler: async (resp: RazorpaySuccessResponse) => {
          try {
            const verifyRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(resp),
            });
            const verifyData = (await verifyRes.json()) as { ok?: boolean; error?: string };
            if (!verifyRes.ok || !verifyData.ok) {
              setError(verifyData.error || "Payment verification failed.");
              setPaying(false);
              return;
            }
            setPaying(false);
            onUpgraded();
            onClose();
          } catch {
            setError("Verification request failed.");
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });

      rzp.on("payment.failed", (resp) => {
        setError(resp?.error?.description || "Payment failed or cancelled.");
        setPaying(false);
      });

      rzp.open();
    } catch {
      setError("Something went wrong starting payment.");
      setPaying(false);
    }
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-3">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black leading-tight">
                {plan.planTitle === "Cable & Wire Pro Plan" ? "Factory Suite Pro Plan" : plan.planTitle}
              </h3>
              <p className="text-xs text-amber-50 font-semibold">
                {formatValidity(plan.durationDays)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {userPro?.isPro && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="text-xs font-extrabold text-emerald-900 truncate">
                  {userPro.proExpiresAt
                    ? `Pro Active • Till ${new Date(userPro.proExpiresAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} (${userPro.daysLeft ?? 0}d left)`
                    : "Pro Active • Lifetime"}
                </div>
              </div>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 bg-amber-50/70 border border-amber-200 rounded-2xl px-4 py-3">
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wide text-amber-800">
                  Full Factory Suite • Pro Access
                </span>
                {plan.originalPriceInr > plan.priceInr && (
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                    {Math.round(((plan.originalPriceInr - plan.priceInr) / plan.originalPriceInr) * 100)}% OFF
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold text-slate-600 mt-0.5">
                {formatValidity(plan.durationDays)}
              </div>
            </div>
            <div className="text-right shrink-0">
              {plan.originalPriceInr > plan.priceInr && (
                <div className="text-xs font-bold text-slate-400 line-through">
                  ₹{plan.originalPriceInr}
                </div>
              )}
              <div className="text-2xl font-black text-slate-900 leading-none">
                {loadingPlan ? "..." : `₹${plan.priceInr}`}
              </div>
            </div>
          </div>

          <ul className="space-y-2 text-xs font-semibold text-slate-700">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Unlimited Cable &amp; Charger Costing Presets</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Production Orders, Live Board &amp; AI Register Scan</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Face Attendance, Salary, ERP &amp; Cloud Sync</span>
            </li>
          </ul>

          {error && (
            <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          {!isLoggedIn ? (
            <button
              type="button"
              onClick={() => signIn()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold shadow-sm transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Login First to Upgrade
            </button>
          ) : !plan.razorpayConfigured ? (
            <div className="px-4 py-3 rounded-2xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-2">
              <Lock className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Razorpay keys are not configured yet. Please contact Admin.</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={paying || loadingPlan}
              onClick={handlePayNow}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-slate-900 hover:bg-emerald-600 text-white text-sm font-extrabold shadow-sm transition-colors disabled:opacity-60"
            >
              <Crown className="w-4 h-4 text-amber-400" />
              {paying ? "Opening Razorpay..." : userPro?.isPro ? `Extend +${plan.durationDays} Days (₹${plan.priceInr})` : `Pay ₹${plan.priceInr} & Unlock Pro`}
            </button>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>100% Secure Payment powered by Razorpay</span>
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
