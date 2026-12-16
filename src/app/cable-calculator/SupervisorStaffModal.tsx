// [TL-SUP-F-CM: Owner Supervisor Account Manager Modal]
"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Power, Trash2, UserPlus, Users, X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";

interface StaffRow {
  id: string;
  username: string;
  name: string;
  active: boolean;
}

export default function SupervisorStaffModal({ onClose }: { onClose: () => void }) {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [lastCreated, setLastCreated] = useState<{ username: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/supervisor-staff")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { staff?: StaffRow[] } | null) => {
        if (!cancelled && Array.isArray(data?.staff)) {
          setStaff(data.staff);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/supervisor-staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, password }),
      });
      const data = (await res.json()) as { staff?: StaffRow; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not create account");
        return;
      }
      if (data.staff) {
        setStaff((prev) => [data.staff!, ...prev]);
        setLastCreated({ username: data.staff.username, password });
        setName("");
        setUsername("");
        setPassword("");
      }
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (row: StaffRow) => {
    const nextActive = !row.active;
    setStaff((prev) => prev.map((s) => (s.id === row.id ? { ...s, active: nextActive } : s)));
    await fetch("/api/supervisor-staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, active: nextActive }),
    });
  };

  const handleDelete = async (id: string) => {
    setStaff((prev) => prev.filter((s) => s.id !== id));
    await fetch(`/api/supervisor-staff?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  };

  const copyCredentials = () => {
    if (!lastCreated) return;
    const loginUrl = `${window.location.origin}/login`;
    const msg = `Supervisor Login:\nLink: ${loginUrl}\nStaff ID: ${lastCreated.username}\nPassword: ${lastCreated.password}`;
    navigator.clipboard.writeText(msg).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-black text-slate-900">Supervisor Staff Login</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 max-h-[80vh] overflow-y-auto">
          <form onSubmit={handleCreate} className="p-3 rounded-xl bg-blue-50/60 border border-blue-200 space-y-2">
            <div className="text-[11px] font-extrabold text-blue-900 uppercase flex items-center gap-1">
              <UserPlus className="w-3.5 h-3.5" /> Create Supervisor ID &amp; Password
            </div>
            {error && (
              <div className="px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-[11px] font-bold text-red-700">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name (e.g. Ram)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-900"
              />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Staff ID (e.g. sup_ram)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-900"
              />
              <input
                type="text"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (4+ chars)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
              <span>Generate Supervisor Login</span>
            </button>
          </form>

          {lastCreated && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-emerald-900 min-w-0">
                <div>Created: <span className="font-mono">{lastCreated.username}</span></div>
                <div className="text-[11px]">Pass: <span className="font-mono">{lastCreated.password}</span></div>
              </div>
              <button
                type="button"
                onClick={copyCredentials}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold text-slate-500 uppercase">
              Active Staff Accounts ({staff.length})
            </div>
            {loading ? (
              <div className="text-xs text-slate-400 py-3 text-center">Loading...</div>
            ) : staff.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-xl">
                No supervisor accounts created yet.
              </div>
            ) : (
              staff.map((row) => (
                <div
                  key={row.id}
                  className="px-3 py-2 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate">{row.name}</div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">{row.username}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggle(row)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-extrabold border ${
                        row.active
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-slate-100 text-slate-500 border-slate-200"
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      {row.active ? "Active" : "Paused"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(row.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      title="Delete staff"
                      aria-label="Delete staff"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
