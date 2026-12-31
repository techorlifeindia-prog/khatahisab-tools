// [TL-NAV-F-MM: Compact Mobile Hamburger Menu]
"use client";

import { useState, useEffect, useRef } from "react";
import { BarChart3, Home, IndianRupee, Menu, Package, Settings2, Users, X } from "lucide-react";
import Link from "next/link";

const CONTROL_LINKS = [
  { label: "1. ERP Stock", sub: "Live Qty & Reorder", href: "/erp-stock", icon: Package, tone: "bg-indigo-50/80 border-indigo-200/70 text-indigo-900", iconCls: "text-indigo-600" },
  { label: "2. ERP Parties", sub: "Party Rates & Quote", href: "/erp-parties", icon: Users, tone: "bg-emerald-50/80 border-emerald-200/70 text-emerald-900", iconCls: "text-emerald-600" },
  { label: "3. Salary", sub: "Pay, OT & Advance", href: "/salary", icon: IndianRupee, tone: "bg-amber-50/80 border-amber-200/70 text-amber-900", iconCls: "text-amber-600" },
  { label: "4. Settings", sub: "Staff & ERP Setup", href: "/settings", icon: Settings2, tone: "bg-slate-50 border-slate-200 text-slate-900", iconCls: "text-slate-600" },
  { label: "5. Report", sub: "Daily Live Output", href: "/live", icon: BarChart3, tone: "bg-blue-50/80 border-blue-200/70 text-blue-900", iconCls: "text-blue-600" },
];

const UTILITY_LINKS = [
  { label: "AI Business Booster", href: "/business-booster" },
  { label: "PDF Magic", href: "/pdf-magic" },
  { label: "Image Compressor", href: "/image-compressor" },
  { label: "Smart QR Generator", href: "/qr-generator" },
];

const LEGAL_LINKS = [
  { label: "Privacy", href: "/privacy-policy" },
  { label: "Terms", href: "/terms-of-service" },
  { label: "Refund", href: "/refund-policy" },
  { label: "Contact", href: "/contact" },
];

export function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  return (
    <div className="md:hidden" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Toggle Menu"
        className="w-8 h-8 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-600 transition"
      >
        {isOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>

      {isOpen && (
        <div className="fixed top-12 inset-x-2 rounded-2xl bg-white border border-slate-200 shadow-2xl p-3.5 space-y-3 z-50">
          <div>
            <div className="flex items-center justify-between mb-1.5 px-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                ERP &amp; Factory Controls
              </span>
              <div className="flex items-center gap-1.5">
                <Link href="/" onClick={() => setIsOpen(false)} className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[10px] font-extrabold text-slate-700">
                  <Home className="w-3 h-3" /> Home
                </Link>
                <button type="button" onClick={() => setIsOpen(false)} aria-label="Close Menu" className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {CONTROL_LINKS.map((l) => {
                const Icon = l.icon;
                return (
                  <Link
                    key={l.label}
                    href={l.href}
                    onClick={() => setIsOpen(false)}
                    className={`px-2.5 py-2 rounded-xl border flex items-center gap-2 transition hover:brightness-95 ${l.tone}`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${l.iconCls}`} />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold leading-tight truncate">{l.label}</div>
                      <div className="text-[10px] font-semibold opacity-70 truncate">{l.sub}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5 px-1">
              Business Tools
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {UTILITY_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setIsOpen(false)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-50/70 hover:bg-slate-100 text-[11px] font-bold text-slate-600"
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-400 px-1">
            <span>&copy; {new Date().getFullYear()} KhataHisab</span>
            <div className="flex items-center gap-2.5">
              {LEGAL_LINKS.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setIsOpen(false)} className="hover:text-slate-700">
                  {l.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
