// [TL-SEARCH-F-CM: Compact Mobile Header Search Toggle]
"use client";

import { useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { GlobalSearch } from "@/components/GlobalSearch";

export function MobileSearchToggle() {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) inputRef.current?.focus();
        }}
        aria-label="Search tools"
        className="md:hidden w-8 h-8 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-600 transition"
      >
        {open ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
      </button>
      <div className={`md:hidden fixed top-12 inset-x-2 z-50 pt-1 ${open ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
        <GlobalSearch className="w-full" inputRef={inputRef} />
      </div>
    </>
  );
}
