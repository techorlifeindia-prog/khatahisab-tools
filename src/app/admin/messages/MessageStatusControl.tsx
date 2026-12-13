// [TL-ADMIN-F-MSG: Admin Feedback Status & Note Control]
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Wrench } from "lucide-react";

interface MessageStatusControlProps {
  id: string;
  currentStatus: string;
  currentNote: string;
}

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending", icon: Clock, activeClass: "bg-amber-100 text-amber-800 border-amber-300" },
  { value: "in_progress", label: "Working", icon: Wrench, activeClass: "bg-blue-100 text-blue-800 border-blue-300" },
  { value: "resolved", label: "Fixed ✓", icon: CheckCircle2, activeClass: "bg-emerald-100 text-emerald-800 border-emerald-300" },
];

export default function MessageStatusControl({
  id,
  currentStatus,
  currentNote,
}: MessageStatusControlProps) {
  const router = useRouter();
  const [status, setStatus] = useState(currentStatus === "unread" ? "pending" : currentStatus);
  const [note, setNote] = useState(currentNote || "");
  const [saving, setSaving] = useState(false);

  const saveUpdate = async (nextStatus: string, nextNote: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/contact/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, adminNote: nextNote }),
      });
      if (res.ok) {
        setStatus(nextStatus);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2 pt-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {STATUS_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isSelected = status === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={saving}
              onClick={() => saveUpdate(opt.value, note)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all disabled:opacity-50 ${
                isSelected
                  ? opt.activeClass
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Admin fix note (e.g. Fixed & deployed)..."
          className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
        <button
          type="button"
          disabled={saving}
          onClick={() => saveUpdate(status, note)}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold disabled:opacity-50"
        >
          Save Note
        </button>
      </div>
    </div>
  );
}
