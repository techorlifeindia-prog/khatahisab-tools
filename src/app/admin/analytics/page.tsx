// [TL-ADMIN-F-PG: Admin Business Analytics Page]
import { redirect } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import clientPromise from "@/lib/mongodb";
import { isAdminEmail } from "@/lib/proPlanStore";
import { listFeedbackMessages } from "@/lib/feedbackStore";
import {
  ArrowLeft,
  BarChart3,
  Crown,
  ExternalLink,
  IndianRupee,
  Inbox,
  Layers,
  Users,
} from "lucide-react";

export const dynamic = "force-dynamic";

interface PaymentRow {
  id: string;
  userEmail: string;
  amountInr: number;
  durationDays: number;
  paymentId: string;
  source: string;
  createdAt: string;
}

interface PartyItemRecord {
  customerName?: string;
}

interface CableSettingsDoc {
  customPresets?: unknown[];
  readyCablePresets?: PartyItemRecord[];
}

interface PaymentDoc {
  userEmail?: string;
  amountInr?: number;
  durationDays?: number;
  paymentId?: string;
  source?: string;
  createdAt?: Date | string;
}

function formatDateTime(value: Date | string | undefined): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// [TL-ADMIN-F-PG-01: Analytics Dashboard Server Component]
export default async function AdminAnalyticsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    redirect("/login?callbackUrl=/admin/analytics");
  }
  if (!isAdminEmail(session.user.email)) {
    redirect("/");
  }

  let totalUsers = 0;
  let proUsers = 0;
  let totalRevenue = 0;
  let totalParties = 0;
  let totalPartyItems = 0;
  let totalRawPresets = 0;
  let recentPayments: PaymentRow[] = [];

  if (process.env.MONGODB_URI) {
    const client = await clientPromise;
    const db = client.db();

    const now = new Date();
    const [usersCount, activeProCount, paidDocs, settingsDocs] = await Promise.all([
      db.collection("users").countDocuments(),
      db.collection("users").countDocuments({
        plan: "pro",
        $or: [{ proExpiresAt: null }, { proExpiresAt: { $gt: now } }],
      }),
      db
        .collection<PaymentDoc>("payments")
        .find({ status: "paid" })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray(),
      db.collection<CableSettingsDoc>("cable_user_settings").find({}).toArray(),
    ]);

    totalUsers = usersCount;
    proUsers = activeProCount;

    totalRevenue = paidDocs.reduce(
      (sum, doc) => sum + (typeof doc.amountInr === "number" ? doc.amountInr : 0),
      0
    );

    recentPayments = paidDocs.slice(0, 12).map((doc, idx) => ({
      id: doc._id ? String(doc._id) : String(idx),
      userEmail: doc.userEmail || "unknown",
      amountInr: typeof doc.amountInr === "number" ? doc.amountInr : 0,
      durationDays: typeof doc.durationDays === "number" ? doc.durationDays : 30,
      paymentId: doc.paymentId || "—",
      source: doc.source || "razorpay",
      createdAt: formatDateTime(doc.createdAt),
    }));

    for (const s of settingsDocs) {
      totalRawPresets += Array.isArray(s.customPresets) ? s.customPresets.length : 0;
      if (Array.isArray(s.readyCablePresets)) {
        totalPartyItems += s.readyCablePresets.length;
        const uniqueParties = new Set(
          s.readyCablePresets
            .map((item) => (typeof item.customerName === "string" ? item.customerName.trim().toLowerCase() : ""))
            .filter(Boolean)
        );
        totalParties += uniqueParties.size;
      }
    }
  }

  const allFeedback = await listFeedbackMessages();
  const pendingFeedback = allFeedback.filter((m) => m.status === "pending").length;
  const freeUsers = Math.max(0, totalUsers - proUsers);
  const proConversion = totalUsers > 0 ? Math.round((proUsers / totalUsers) * 100) : 0;

  const kpis = [
    {
      label: "Total Users",
      value: totalUsers.toLocaleString("en-IN"),
      sub: `${freeUsers} Free · ${proUsers} PRO`,
      icon: Users,
      tone: "bg-indigo-50 text-indigo-600 border-indigo-100",
    },
    {
      label: "Pro Subscribers",
      value: proUsers.toLocaleString("en-IN"),
      sub: `${proConversion}% conversion rate`,
      icon: Crown,
      tone: "bg-amber-50 text-amber-600 border-amber-100",
    },
    {
      label: "Total Revenue",
      value: `₹${totalRevenue.toLocaleString("en-IN")}`,
      sub: `${recentPayments.length} verified payment${recentPayments.length === 1 ? "" : "s"}`,
      icon: IndianRupee,
      tone: "bg-emerald-50 text-emerald-600 border-emerald-100",
    },
    {
      label: "Cable & Inbox",
      value: `${totalParties} Parties`,
      sub: `${totalPartyItems} Items · ${pendingFeedback} Pending Inbox`,
      icon: Layers,
      tone: "bg-blue-50 text-blue-600 border-blue-100",
    },
  ];

  return (
    <div className="min-h-[82vh] px-3 py-4 sm:px-6 sm:py-6 max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white/85 backdrop-blur-md border border-slate-200/80 rounded-[24px] p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
            title="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="p-2.5 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-800 tracking-tight">
              Business Analytics
            </h1>
            <p className="text-xs text-slate-500">
              Live MongoDB metrics · Users, Revenue &amp; Cable Calculator usage
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/users"
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
          >
            Users Panel
          </Link>
          <a
            href="https://vercel.com/khata-hisab-s-projects/khatahisab-tools/analytics"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold transition-colors"
          >
            <span>Open Vercel Traffic</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 shadow-sm flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {kpi.label}
                </div>
                <div className="mt-1 text-2xl font-black text-slate-800 truncate">
                  {kpi.value}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-500 truncate">
                  {kpi.sub}
                </div>
              </div>
              <div className={`p-2.5 rounded-xl border shrink-0 ${kpi.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Plan & Adoption Summary */}
        <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-[24px] p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold text-slate-800">
            Plan &amp; Tool Adoption
          </h2>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                <span>PRO vs Free Users</span>
                <span>{proConversion}% PRO</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500"
                  style={{ width: `${Math.min(100, Math.max(proConversion, proUsers > 0 ? 6 : 0))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-[11px] font-semibold text-slate-400">Raw Presets</div>
                <div className="text-lg font-extrabold text-slate-800">{totalRawPresets}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-[11px] font-semibold text-slate-400">Saved Items</div>
                <div className="text-lg font-extrabold text-slate-800">{totalPartyItems}</div>
              </div>
            </div>

            <Link
              href="/admin/messages"
              className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 hover:bg-indigo-50 px-3.5 py-2.5 transition-colors"
            >
              <div className="flex items-center gap-2 text-indigo-700 text-xs font-bold">
                <Inbox className="w-4 h-4" />
                <span>Feedback Inbox</span>
              </div>
              <span className="text-xs font-extrabold text-indigo-700">
                {pendingFeedback} pending / {allFeedback.length} total
              </span>
            </Link>
          </div>
        </div>

        {/* Recent Payments Table */}
        <div className="lg:col-span-2 bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-[24px] p-5 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-extrabold text-slate-800">
              Recent Razorpay Payments
            </h2>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
              Live DB
            </span>
          </div>

          {recentPayments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 py-10 text-center text-xs text-slate-500">
              No paid Razorpay transactions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
                    <th className="py-2 pr-3">User Email</th>
                    <th className="py-2 px-3">Amount</th>
                    <th className="py-2 px-3">Validity</th>
                    <th className="py-2 px-3">Payment ID</th>
                    <th className="py-2 pl-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 pr-3 font-semibold text-slate-700 max-w-[180px] truncate">
                        {p.userEmail}
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-emerald-700">
                        ₹{p.amountInr}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{p.durationDays}d</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 max-w-[140px] truncate">
                        {p.paymentId}
                      </td>
                      <td className="py-2.5 pl-3 text-right text-slate-500 whitespace-nowrap">
                        {p.createdAt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
