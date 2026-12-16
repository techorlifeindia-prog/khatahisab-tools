// [TL-ADMIN-F-CM: Portaled User Actions Menu & User View Modal]
"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { signIn } from "next-auth/react";
import {
  AlertTriangle,
  ClipboardList,
  Crown,
  Edit2,
  Eye,
  LogIn,
  MoreVertical,
  Power,
  Trash2,
  Users,
  X,
} from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import { deleteUserAction, editUserAction } from "./actions";

interface UserInfo {
  _id: string;
  name: string;
  email: string;
  mobile: string;
  isInactive: boolean;
}

interface UserViewData {
  user: {
    name: string;
    email: string;
    mobile: string;
    plan: string;
    proExpiresAt: string | null;
    status: string;
  } | null;
  rawPresetsCount: number;
  readyItems: {
    id: string;
    customerName: string;
    cableTitle: string;
    quotedPrice: number;
    costPrice: number;
  }[];
  orders: {
    id: string;
    customerName: string;
    cableTitle: string;
    qtyPcs: number;
    readyPcs: number;
    status: string;
    dueDate: string;
  }[];
  staff: {
    id: string;
    name: string;
    username: string;
    active: boolean;
  }[];
}

export default function UserActionsMenu({
  user,
  toggleUserStatus,
}: {
  user: UserInfo;
  toggleUserStatus: (formData: FormData) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; right: number; openUp: boolean } | null>(null);
  const [showView, setShowView] = useState(false);
  const [viewData, setViewData] = useState<UserViewData | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState(user.name);
  const [editMobile, setEditMobile] = useState(user.mobile);
  const [showDelete, setShowDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current && !btnRef.current.contains(t) && (!menuRef.current || !menuRef.current.contains(t))) {
        setOpen(false);
      }
    };
    const close = () => setOpen(false);
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const handleToggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const openUp = window.innerHeight - rect.bottom < 190;
      setCoords({
        top: openUp ? rect.top - 4 : rect.bottom + 4,
        right: Math.max(8, window.innerWidth - rect.right),
        openUp,
      });
    }
    setOpen(true);
  };

  const openInspector = async () => {
    setOpen(false);
    setShowView(true);
    setViewLoading(true);
    try {
      const res = await fetch(`/api/admin/user-view?email=${encodeURIComponent(user.email)}`);
      if (res.ok) setViewData((await res.json()) as UserViewData);
    } finally {
      setViewLoading(false);
    }
  };

  const handleLoginAsClient = async () => {
    setOpen(false);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetEmail: user.email }),
      });
      const data = (await res.json()) as { token?: string };
      if (!res.ok || !data.token) {
        setBusy(false);
        return;
      }
      await signIn("credentials", {
        email: user.email,
        impersonateToken: data.token,
        redirect: false,
      });
      window.location.href = "/cable-calculator?tab=ready";
    } catch {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={handleToggle}
        className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
        title="Actions"
        aria-label={`Actions for ${user.name || user.email}`}
      >
        <MoreVertical className="w-5 h-5" />
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              top: coords.top,
              right: coords.right,
              transform: coords.openUp ? "translateY(-100%)" : undefined,
            }}
            className="fixed z-[120] w-40 bg-white rounded-2xl border border-slate-200 shadow-xl flex flex-col p-1.5 gap-0.5"
          >
            <button
              type="button"
              onClick={handleLoginAsClient}
              disabled={busy}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-extrabold text-amber-700 hover:bg-amber-50 rounded-xl"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login as Client</span>
            </button>

            <button
              type="button"
              onClick={openInspector}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50 rounded-xl"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View / Inspect</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setEditName(user.name);
                setEditMobile(user.mobile);
                setShowEdit(true);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 rounded-xl"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>

            <form action={toggleUserStatus} onSubmit={() => setOpen(false)}>
              <input type="hidden" name="userId" value={user._id} />
              <input type="hidden" name="currentStatus" value={user.isInactive ? "inactive" : "active"} />
              <button
                type="submit"
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-bold rounded-xl ${
                  user.isInactive
                    ? "text-emerald-600 hover:bg-emerald-50"
                    : "text-amber-600 hover:bg-amber-50"
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{user.isInactive ? "Activate" : "Suspend"}</span>
              </button>
            </form>

            <div className="h-px bg-slate-100 my-0.5 mx-1.5" />

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setShowDelete(true);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      {/* User View / Impersonation Inspector Modal */}
      {showView && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
            onClick={() => setShowView(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 bg-indigo-50/70 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-black text-indigo-900 uppercase tracking-wide flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-indigo-600" />
                    Client View / Inspector
                  </div>
                  <div className="text-xs font-bold text-slate-600 truncate">
                    {user.name || "User"} • {user.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowView(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
                {viewLoading || !viewData ? (
                  <div className="py-10 text-center text-xs font-bold text-slate-400">
                    Loading client workspace...
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-100">
                        <div className="text-[10px] font-bold text-amber-700 uppercase">Saved Items</div>
                        <div className="text-lg font-black text-amber-800">{viewData.readyItems.length}</div>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-blue-50 border border-blue-100">
                        <div className="text-[10px] font-bold text-blue-700 uppercase">Orders</div>
                        <div className="text-lg font-black text-blue-800">{viewData.orders.length}</div>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-100">
                        <div className="text-[10px] font-bold text-emerald-700 uppercase">Staff IDs</div>
                        <div className="text-lg font-black text-emerald-800">{viewData.staff.length}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                        <Crown className="w-3.5 h-3.5 text-amber-500" />
                        Plan: {viewData.user?.plan?.toUpperCase() || "FREE"}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                        Raw Presets: {viewData.rawPresetsCount}
                      </span>
                    </div>

                    {viewData.readyItems.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-extrabold text-slate-500 uppercase">
                          Saved Party Cables
                        </div>
                        <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 max-h-40 overflow-y-auto">
                          {viewData.readyItems.map((it) => (
                            <div key={it.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <div className="font-extrabold text-slate-900 truncate">{it.customerName}</div>
                                <div className="text-[11px] text-slate-500 truncate">{it.cableTitle}</div>
                              </div>
                              <div className="font-black text-emerald-700 shrink-0">₹{it.quotedPrice}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {viewData.orders.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-extrabold text-slate-500 uppercase flex items-center gap-1">
                          <ClipboardList className="w-3.5 h-3.5" /> Production Orders
                        </div>
                        <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 max-h-36 overflow-y-auto">
                          {viewData.orders.map((o) => (
                            <div key={o.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <div className="font-extrabold text-slate-900 truncate">
                                  {o.customerName} • {o.cableTitle}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {o.readyPcs}/{o.qtyPcs} pcs • {o.dueDate}
                                </div>
                              </div>
                              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                                {o.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {viewData.staff.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-extrabold text-slate-500 uppercase flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" /> Supervisor Staff
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {viewData.staff.map((s) => (
                            <span
                              key={s.id}
                              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
                                s.active
                                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                  : "bg-slate-50 border-slate-200 text-slate-500"
                              }`}
                            >
                              {s.name} ({s.username})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Edit User Modal */}
      {showEdit && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setShowEdit(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
                <h3 className="font-bold text-base text-slate-900">Edit User Details</h3>
                <button
                  type="button"
                  onClick={() => setShowEdit(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  await editUserAction(user._id, { name: editName, mobile: editMobile });
                  setBusy(false);
                  setShowEdit(false);
                }}
                className="p-5 space-y-3"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={editMobile}
                    onChange={(e) => setEditMobile(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-semibold"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEdit(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold disabled:opacity-50"
                  >
                    {busy ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Delete Confirm Modal */}
      {showDelete && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setShowDelete(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-red-50 text-red-600 shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-900">Delete User?</div>
                  <div className="text-xs font-semibold text-slate-600 mt-0.5 break-words">
                    Permanently remove {user.email}?
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDelete(false)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await deleteUserAction(user._id);
                    setBusy(false);
                    setShowDelete(false);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-extrabold text-white"
                >
                  {busy ? "..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
