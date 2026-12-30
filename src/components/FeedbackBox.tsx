// [TL-FEEDBACK-F-CM: Smart Expanding FAB Complaint & Suggestion Box]
"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Send, CheckCircle2, X, AlertCircle, Lightbulb } from "lucide-react";

const TOOL_LABELS: Record<string, string> = {
  "/": "Homepage",
  "/cable-calculator": "Cable & Wire Calculator",
  "/business-booster": "AI Business Booster",
  "/age-calculator": "Age Calculator",
  "/word-counter": "Word & Character",
  "/json-formatter": "JSON Formatter",
  "/image-compressor": "Image Compressor",
  "/pdf-magic": "PDF Magic",
  "/qr-generator": "Smart QR Generator",
  "/bg-remover": "Background Remover",
  "/ai-infographics": "AI Product Generator",
};

export function FeedbackBox() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState<"complaint" | "suggestion">("suggestion");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorText, setErrorText] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  if (pathname.startsWith("/admin") || pathname === "/login" || pathname === "/contact") {
    return null;
  }

  const toolName = TOOL_LABELS[pathname] || pathname;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setErrorText("Please enter your message.");
      return;
    }

    setStatus("submitting");
    setErrorText("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          toolName,
          name: name.trim() || session?.user?.name || "",
          mobile: mobile.trim() || "",
          message: message.trim(),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setStatus("success");
      setMessage("");
      setTimeout(() => {
        setStatus("idle");
        setIsOpen(false);
      }, 2200);
    } catch {
      setStatus("error");
      setErrorText("Failed to send feedback. Please try again.");
    }
  };

  const hasBottomBar =
    pathname === "/" ||
    pathname === "/orders" ||
    pathname === "/live" ||
    pathname === "/attendance" ||
    pathname === "/cable-calculator" ||
    pathname.startsWith("/cable-calculator/");

  return (
    <div
      ref={panelRef}
      className={`fixed right-3 lg:right-4 z-[60] ${
        hasBottomBar ? "bottom-[78px] md:bottom-4" : "bottom-4"
      }`}
    >
      {!isOpen ? (
        <button
          type="button"
          onClick={() => {
            setIsOpen(true);
            setStatus("idle");
            setErrorText("");
          }}
          aria-label="Open Complaint & Suggestion Box"
          className="group flex items-center justify-center h-12 min-w-12 px-3 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30 hover:shadow-xl hover:shadow-blue-600/40 hover:scale-105 active:scale-95 transition-all duration-300"
        >
          <Send className="w-5 h-5 shrink-0" />
          <span className="max-w-0 overflow-hidden whitespace-nowrap text-xs font-extrabold opacity-0 group-hover:max-w-[140px] group-hover:ml-2 group-hover:opacity-100 transition-all duration-300">
            Support
          </span>
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="w-[calc(100vw-2rem)] max-w-sm p-4 rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl space-y-3 animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-black text-slate-800 truncate">
                Complaint &amp; Suggestion
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 truncate">
                {toolName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 shrink-0"
              aria-label="Close Feedback Box"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setType("complaint")}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                type === "complaint"
                  ? "bg-rose-50 border-rose-300 text-rose-700"
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              Complaint
            </button>
            <button
              type="button"
              onClick={() => setType("suggestion")}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                type === "suggestion"
                  ? "bg-blue-50 border-blue-300 text-blue-700"
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              Suggestion
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={session?.user?.name ? session.user.name : "Name (Optional)"}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/25"
            />
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="Mobile (Optional)"
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/25"
            />
          </div>

          <textarea
            rows={3}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setErrorText("");
            }}
            placeholder={
              type === "complaint"
                ? "Describe the issue you faced..."
                : "Share your feature idea or improvement..."
            }
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/25"
          />

          {errorText && <p className="text-[11px] font-bold text-rose-600">{errorText}</p>}

          {status === "success" ? (
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Thank you! Your feedback has been submitted.
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={status === "submitting"}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-sm disabled:opacity-50 transition-all active:scale-95"
              >
                <Send className="w-3.5 h-3.5" />
                {status === "submitting" ? "Submitting..." : "Submit Feedback"}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
