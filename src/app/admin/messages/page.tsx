// [TL-ADMIN-F-PG: Admin Complaints, Suggestions & Inbox Page]
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { Mail, Calendar, User, Phone, AlertCircle, Lightbulb, Wrench } from "lucide-react";
import DeleteMessageButton from "@/app/admin/messages/DeleteMessageButton";
import MessageStatusControl from "@/app/admin/messages/MessageStatusControl";
import { listFeedbackMessages } from "@/lib/feedbackStore";
import { BackButton } from "@/components/BackButton";

export const dynamic = "force-dynamic";

export default async function AdminMessagesPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  const messages = await listFeedbackMessages();

  const stats = [
    { label: "Total", count: messages.length, color: "bg-slate-100 text-slate-800" },
    {
      label: "Complaints",
      count: messages.filter((m) => m.type === "complaint").length,
      color: "bg-rose-50 text-rose-700 border-rose-200",
    },
    {
      label: "Suggestions",
      count: messages.filter((m) => m.type === "suggestion").length,
      color: "bg-blue-50 text-blue-700 border-blue-200",
    },
    {
      label: "Pending",
      count: messages.filter((m) => m.status === "pending" || m.status === "unread").length,
      color: "bg-amber-50 text-amber-700 border-amber-200",
    },
    {
      label: "Fixed ✓",
      count: messages.filter((m) => m.status === "resolved").length,
      color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
  ];

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
              Complaints, Suggestions &amp; Inbox
            </h1>
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              Track user issues, mark fixes as Resolved, and save notes
            </p>
          </div>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-6">
        {stats.map((s) => (
          <div key={s.label} className={`p-3 rounded-2xl border border-slate-200 ${s.color}`}>
            <div className="text-xs font-bold opacity-80">{s.label}</div>
            <div className="text-2xl font-black mt-0.5">{s.count}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {messages.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center">
            <Mail className="w-12 h-12 text-slate-300 mb-4" />
            <h3 className="text-lg font-bold text-slate-700">No Complaints or Messages Yet</h3>
            <p className="text-slate-500 mt-1">
              When users send feedback or complaints, they will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {messages.map((msg) => (
              <div key={msg._id} className="p-4 sm:p-6 hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                      {msg.type === "complaint" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-extrabold">
                          <AlertCircle className="w-3.5 h-3.5" /> Complaint
                        </span>
                      ) : msg.type === "suggestion" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 font-extrabold">
                          <Lightbulb className="w-3.5 h-3.5" /> Suggestion
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-extrabold">
                          <Mail className="w-3.5 h-3.5" /> Contact
                        </span>
                      )}

                      {msg.toolName && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                          <Wrench className="w-3 h-3" /> {msg.toolName}
                        </span>
                      )}

                      <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg text-slate-700">
                        <User className="w-3.5 h-3.5 text-blue-500" />
                        <strong>{msg.name}</strong>
                      </span>

                      {msg.mobile && msg.mobile !== "-" && (
                        <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg text-slate-700">
                          <Phone className="w-3.5 h-3.5 text-emerald-500" />
                          <strong>{msg.mobile}</strong>
                        </span>
                      )}

                      <span className="flex items-center gap-1 text-slate-400">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(msg.createdAt).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-800 mb-1">{msg.subject}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                        {msg.message}
                      </p>
                    </div>

                    <MessageStatusControl
                      id={msg._id}
                      currentStatus={msg.status}
                      currentNote={msg.adminNote}
                    />
                  </div>

                  <div className="flex items-center md:items-start shrink-0">
                    <DeleteMessageButton id={msg._id} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
