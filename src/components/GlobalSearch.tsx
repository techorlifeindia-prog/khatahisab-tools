"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, Suspense } from "react";

function SearchInput({ className, autoFocus, inputRef }: { className?: string; autoFocus?: boolean; inputRef?: React.RefObject<HTMLInputElement | null> }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQ = searchParams.get("q") || "";
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  const [query, setQuery] = useState(urlQ);

  if (urlQ !== prevUrlQ) {
    setPrevUrlQ(urlQ);
    setQuery(urlQ);
  }

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);

    // If not on homepage, redirect to homepage with query
    if (window.location.pathname !== "/") {
      router.push(`/?q=${encodeURIComponent(val)}`);
    } else {
      router.replace(`/?q=${encodeURIComponent(val)}`);
    }
  };

  return (
    <div className={`relative group w-full ${className || ""}`}>
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <Search className="h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
      </div>
      <input
        ref={inputRef}
        type="text"
        autoFocus={autoFocus}
        value={query}
        onChange={handleSearch}
        placeholder="Search for tools..."
        className="block w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 shadow-md transition-all font-medium"
      />
    </div>
  );
}

export function GlobalSearch({ className, autoFocus, inputRef }: { className?: string; autoFocus?: boolean; inputRef?: React.RefObject<HTMLInputElement | null> }) {
  return (
    <Suspense fallback={<div className={`w-full h-9 bg-slate-100/80 rounded-full animate-pulse ${className || ""}`}></div>}>
      <SearchInput className={className} autoFocus={autoFocus} inputRef={inputRef} />
    </Suspense>
  );
}
