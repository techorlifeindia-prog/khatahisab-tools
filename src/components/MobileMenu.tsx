// [TL-NAV-F-MM: Compact Mobile Hamburger Menu]
"use client";

import { useState, useEffect, useRef } from "react";
import { Menu, X } from "lucide-react";
import Link from "next/link";

const FACTORY_LINKS = [
  { label: "1. Cable Costing", href: "/cable-calculator" },
  { label: "2. Production Orders", href: "/orders" },
  { label: "3. Live Machines", href: "/live" },
  { label: "4. Staff Attendance", href: "/attendance" },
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
        <div className="fixed top-12 inset-x-2 rounded-2xl bg-white/90 backdrop-blur-2xl border border-white/90 shadow-xl p-3.5 space-y-3 z-50">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5 px-1">
              Factory Suite
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {FACTORY_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setIsOpen(false)}
                  className="px-2.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-extrabold text-slate-800"
                >
                  {l.label}
                </Link>
              ))}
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
