// [TL-SEARCH-F-CM: Compact Mobile Header Search Toggle]
"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { GlobalSearch } from "@/components/GlobalSearch";

export function MobileSearchToggle() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Search tools"
        className="md:hidden w-8 h-8 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-600 transition"
      >
        {open ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
      </button>
      {open && (
        <div className="md:hidden fixed top-12 inset-x-2 z-50 pt-1.5">
          <GlobalSearch className="w-full shadow-lg" />
        </div>
      )}
    </>
  );
}
