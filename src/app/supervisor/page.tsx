// [TL-SUP-F-PG: Factory Supervisor Production Orders Page]
"use client";

import { useCallback, useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ClipboardList, Clock, LogOut, RefreshCw } from "lucide-react";
import ActionMenu from "@/components/ActionMenu";
import { toTitleCase } from "@/app/cable-calculator/dataCableStores";
import ProductionOrdersView from "@/app/cable-calculator/ProductionOrdersView";
import HourlyProductionTab from "./HourlyProductionTab";
import type { ProductionOrder } from "@/app/cable-calculator/dataCableMath";

export default function SupervisorBoardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"orders" | "hourly">("orders");
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [ownerEmail, setOwnerEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/supervisor-orders");
      const data = (await res.json()) as {
        orders?: ProductionOrder[];
        ownerEmail?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to load orders");
        return;
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setOwnerEmail(data.ownerEmail || "");
    } catch {
      setErrorMsg("Network error loading production orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?callbackUrl=/supervisor");
      return;
    }
    if (status !== "authenticated") return;
    let cancelled = false;
    fetch("/api/supervisor-orders")
      .then(async (res) => ({
        ok: res.ok,
        data: (await res.json()) as {
          orders?: ProductionOrder[];
          ownerEmail?: string;
          error?: string;
        },
      }))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (!ok) {
          setErrorMsg(data.error || "Failed to load orders");
          return;
        }
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setOwnerEmail(data.ownerEmail || "");
        if (localStorage.getItem("kh_sup_main_tab") === "hourly") setActiveTab("hourly");
      })
      .catch(() => {
        if (!cancelled) setErrorMsg("Network error loading production orders");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, router]);

  const handleSaveOrder = async (nextOrder: ProductionOrder) => {
    setOrders((prev) => prev.map((o) => (o.id === nextOrder.id ? nextOrder : o)));
    try {
      const res = await fetch("/api/supervisor-orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: nextOrder.id,
          readyPcs: nextOrder.readyPcs,
          status: nextOrder.status,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { orders?: ProductionOrder[] };
        if (Array.isArray(data.orders)) setOrders(data.orders);
      }
    } catch {
      loadOrders();
    }
  };

  if (status === "loading" || (loading && orders.length === 0 && !errorMsg)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm font-bold text-slate-400">
        Loading Supervisor Board...
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 py-3 sm:py-5 space-y-3">
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 truncate">
              {toTitleCase(session?.user?.name || "Supervisor")}
            </h1>
            <p className="text-[11px] font-semibold text-slate-500 truncate">
              Supervisor Production Board{ownerEmail ? ` • ${ownerEmail}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <ActionMenu
            ariaLabel="Supervisor Account Menu"
            items={[
              {
                label: "Logout",
                icon: <LogOut className="w-3.5 h-3.5" />,
                danger: true,
                confirmText: "Logout from Supervisor Board?",
                onClick: () => signOut({ callbackUrl: "/login" }),
              },
            ]}
          />
        </div>
      </div>

      {errorMsg ? (
        <div className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs font-bold text-red-700 text-center">
          {errorMsg}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs space-y-3">
          <div className="flex gap-2 p-1 rounded-xl bg-slate-100">
            {[
              { id: "orders" as const, label: "1. Production Orders", icon: <ClipboardList className="w-3.5 h-3.5" /> },
              { id: "hourly" as const, label: "2. Hourly Machine Log", icon: <Clock className="w-3.5 h-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  localStorage.setItem("kh_sup_main_tab", t.id);
                }}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  activeTab === t.id ? "bg-slate-900 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {activeTab === "orders" ? (
            <ProductionOrdersView
              orders={orders}
              onSaveOrder={handleSaveOrder}
              onDeleteOrder={() => {}}
              supervisorMode
            />
          ) : (
            <HourlyProductionTab orders={orders} onOrdersSynced={setOrders} />
          )}
        </div>
      )}
    </div>
  );
}
