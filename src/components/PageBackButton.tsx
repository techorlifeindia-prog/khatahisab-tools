// [TL-NAV-F-CM2: Common Reusable Back Button]
"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface Props {
  href?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

const BTN_CLS =
  "w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 shrink-0 transition";

export function PageBackButton({ href, onClick, ariaLabel = "Back" }: Props) {
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={BTN_CLS} aria-label={ariaLabel}>
        <ArrowLeft className="w-4 h-4" />
      </button>
    );
  }
  return (
    <Link href={href || "/"} className={BTN_CLS} aria-label={ariaLabel}>
      <ArrowLeft className="w-4 h-4" />
    </Link>
  );
}
