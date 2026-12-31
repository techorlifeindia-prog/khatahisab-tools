// [TL-NAV-F-CM: Apple-Style Liquid Glass Mobile Bottom Dock]
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cable, ClipboardList, Clock, Home, Users } from "lucide-react";

const APP_PATHS = new Set(["/", "/cable-calculator", "/orders", "/live", "/attendance"]);

const NAV_ITEMS = [
  { label: "Home", href: "/", icon: Home },
  { label: "Costing", href: "/cable-calculator", icon: Cable },
  { label: "Orders", href: "/orders", icon: ClipboardList },
  { label: "Live", href: "/live", icon: Clock },
  { label: "Check-In", href: "/attendance", icon: Users },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  if (!APP_PATHS.has(pathname)) return null;

  return (
    <nav
      aria-label="Mobile App Navigation"
      className="md:hidden fixed bottom-2.5 inset-x-3 z-50 rounded-full border border-white/90 ring-1 ring-slate-900/5 bg-white/70 backdrop-blur-2xl saturate-150 shadow-[0_12px_40px_rgba(15,23,42,0.14)] p-1 flex items-center justify-around gap-0.5"
    >
      {NAV_ITEMS.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full text-[10px] font-bold tracking-tight transition-all duration-200 active:scale-90 ${
              active
                ? "bg-blue-600/12 text-blue-600 ring-1 ring-blue-500/20 shadow-2xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.25 : 1.75} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
