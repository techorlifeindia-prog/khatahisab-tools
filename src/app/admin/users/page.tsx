import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import clientPromise from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { Mail, Phone, ShieldCheck, Calendar, Shield, CheckCircle2, XCircle } from "lucide-react";
import SearchForm from "./SearchForm";
import Pagination from "./Pagination";
import ProPlanSettingsCard from "./ProPlanSettingsCard";
import ToggleProButton from "./ToggleProButton";
import UserActionsMenu from "./UserActionsMenu";
import { BackButton } from "@/components/BackButton";

import { authOptions } from "@/app/api/auth/[...nextauth]/route";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const session = await getServerSession(authOptions);
  
  // Security Check: Only allow techorlifeindia@gmail.com and demo account
  if (!session || (session.user?.email !== "techorlifeindia@gmail.com" && session.user?.email !== "demo@khatahisab.in")) {
    redirect("/");
  }

  // Resolve search parameters
  const resolvedParams = await searchParams;
  const search = typeof resolvedParams.search === 'string' ? resolvedParams.search : "";
  const pageParam = typeof resolvedParams.page === 'string' ? parseInt(resolvedParams.page) : 1;
  const page = isNaN(pageParam) || pageParam < 1 ? 1 : pageParam;
  const limit = 10;

  // Toggle User Status Server Action
  async function toggleUserStatus(formData: FormData) {
    "use server";
    const userId = formData.get("userId") as string;
    const currentStatus = formData.get("currentStatus") as string;
    if (!userId) return;

    const currentSession = await getServerSession(authOptions);
    if (!currentSession || (currentSession.user?.email !== "techorlifeindia@gmail.com" && currentSession.user?.email !== "demo@khatahisab.in")) {
      return;
    }

    const client = await clientPromise;
    const db = client.db();
    
    // Prevent toggling admin accounts
    const targetUser = await db.collection("users").findOne({ _id: new ObjectId(userId) });
    if (targetUser && (targetUser.email === "techorlifeindia@gmail.com" || targetUser.email === "demo@khatahisab.in")) {
      return; 
    }

    const newStatus = currentStatus === "inactive" ? "active" : "inactive";
    await db.collection("users").updateOne(
      { _id: new ObjectId(userId) },
      { $set: { status: newStatus } }
    );
    revalidatePath("/admin/users");
  }

  // Build MongoDB query
  const query: any = {};
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { mobile: { $regex: search, $options: "i" } }
    ];
  }

  // Fetch users from MongoDB
  const client = await clientPromise;
  const db = client.db();
  
  const totalUsers = await db.collection("users").countDocuments(query);
  const totalPages = Math.ceil(totalUsers / limit);
  
  const users = await db.collection("users")
    .find(query)
    .sort({ _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .toArray();

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-3">
          <BackButton />
          <div className="p-2 bg-blue-100 text-blue-600 rounded-xl shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">Admin Dashboard</h1>
            <p className="text-xs text-slate-500">Manage registered users ({totalUsers} total)</p>
          </div>
        </div>
        
        {/* Search Form */}
        <SearchForm />
      </div>

      <ProPlanSettingsCard />

      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        <div className="w-full overflow-x-auto max-h-[calc(100vh-190px)] overflow-y-auto">
          <table className="w-full text-left border-collapse min-w-[780px] relative">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50 shadow-sm border-b border-slate-200">
                <th className="p-3 font-semibold text-slate-600 text-xs uppercase tracking-wide">User</th>
                <th className="p-3 font-semibold text-slate-600 text-xs uppercase tracking-wide">Contact</th>
                <th className="p-3 font-semibold text-slate-600 text-xs uppercase tracking-wide">Role</th>
                <th className="p-3 font-semibold text-slate-600 text-xs uppercase tracking-wide">Plan</th>
                <th className="p-3 font-semibold text-slate-600 text-xs uppercase tracking-wide">Status</th>
                <th className="p-3 font-semibold text-slate-600 text-xs uppercase tracking-wide">Joined</th>
                <th className="p-3 font-semibold text-slate-600 text-xs uppercase tracking-wide text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {users.map((user) => {
                const isAdmin = user.email === "techorlifeindia@gmail.com" || user.email === "demo@khatahisab.in";
                const status = user.status || "active";
                const isInactive = status === "inactive";
                const joinedDate = user._id.getTimestamp().toLocaleDateString("en-IN", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                });
                
                return (
                  <tr key={user._id.toString()} className="hover:bg-slate-50/50 transition-colors group/row">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img 
                          src={user.image || "/logo.svg"} 
                          alt={user.name || "User"} 
                          className="w-10 h-10 rounded-full bg-slate-100 object-cover border border-slate-200" 
                        />
                        <div>
                          <span className="font-medium text-slate-900 block">{user.name || "Unknown"}</span>
                          <span className="text-xs font-mono text-slate-400" title={user._id.toString()}>
                            ID: {user._id.toString().substring(0, 8)}...
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col gap-1.5 text-slate-600 text-sm">
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="truncate">{user.email}</span>
                        </div>
                        {user.mobile && (
                          <div className="flex items-center gap-2">
                            <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{user.mobile}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      {isAdmin ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                          <Shield className="w-3 h-3" /> Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-50 text-slate-700 border border-slate-200">
                          User
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      {isAdmin ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          PRO (Admin)
                        </span>
                      ) : (
                        <ToggleProButton
                          userId={user._id.toString()}
                          isPro={user.plan === "pro"}
                          userEmail={typeof user.email === "string" ? user.email : undefined}
                          proExpiresAt={typeof user.proExpiresAt === "string" ? user.proExpiresAt : null}
                        />
                      )}
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                        isInactive 
                          ? 'bg-rose-50 text-rose-700 border border-rose-100' 
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                      }`}>
                        {isInactive ? <XCircle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                        {isInactive ? 'Inactive' : 'Active'}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2 text-slate-600 text-sm">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        {joinedDate}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      {!isAdmin && (
                        <UserActionsMenu
                          user={{
                            _id: user._id.toString(),
                            name: user.name || "",
                            email: user.email || "",
                            mobile: user.mobile || "",
                            isInactive,
                          }}
                          toggleUserStatus={toggleUserStatus}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
              
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    No users found matching your search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <Pagination totalPages={totalPages} currentPage={page} />
        </div>
      </div>
    </div>
  );
}
