// [TL-FOOTER-F-CM: Compact Light App Footer]
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LEGAL_LINKS = [
  { name: "Privacy", path: "/privacy-policy" },
  { name: "Terms", path: "/terms-of-service" },
  { name: "Refund", path: "/refund-policy" },
  { name: "Contact", path: "/contact" },
];

export function Footer() {
  const pathname = usePathname();
  if (pathname !== "/") return null;

  return (
    <footer className="hidden md:block w-full border-t border-slate-200/80 bg-white/80 mt-auto relative z-10">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
        <span>
          &copy; {new Date().getFullYear()} <strong className="text-slate-700">Madhav Mayur Mart LLP</strong> • KhataHisab
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.path} href={l.path} className="hover:text-slate-900 transition-colors">
              {l.name}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
