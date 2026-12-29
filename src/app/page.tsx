"use client";

import { Image as ImageIcon, Code, Type, Clock, Search, Wand2, QrCode, Sparkles, Rocket, Cable, ClipboardList, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { GlobalSearch } from "@/components/GlobalSearch";

// [TL-HOME-F-01: Main Tool Hub Homepage]
function HomeContent() {
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("q") || "";

  const factoryShortcuts = [
    { label: "1. Raw Cable", href: "/cable-calculator", style: "bg-slate-900 text-white hover:bg-slate-800" },
    { label: "2. Data Cable", href: "/cable-calculator?tab=ready", style: "bg-emerald-600 text-white hover:bg-emerald-700" },
    { label: "3. Orders & Live", href: "/cable-calculator?tab=orders", style: "bg-blue-600 text-white hover:bg-blue-700" },
    { label: "Supervisor Board", href: "/supervisor", style: "bg-white text-slate-800 border border-amber-300 hover:bg-amber-100/60" },
  ];

  const tools = [
    {
      title: "AI Business Booster",
      description: "Automate your Local SEO, Google Profile, review replies, and social posts.",
      icon: <Rocket className="w-5 h-5 text-white" />,
      href: "/business-booster",
      category: "Marketing",
      color: "bg-blue-500 shadow-blue-500/20",
      cardBg: "bg-blue-50 border-blue-200",
      badgeColor: "text-blue-600 bg-blue-100/50 border-blue-200",
    },
    {
      title: "Age Calculator",
      description: "Calculate your exact age in days, months, and years instantly.",
      icon: <Clock className="w-5 h-5 text-white" />,
      href: "/age-calculator",
      category: "Utility",
      color: "bg-indigo-500 shadow-indigo-500/20",
      cardBg: "bg-indigo-50 border-indigo-200",
      badgeColor: "text-indigo-600 bg-indigo-100/50 border-indigo-200",
    },
    {
      title: "Word & Character",
      description: "Count words, characters, and check keyword density in real-time.",
      icon: <Type className="w-5 h-5 text-white" />,
      href: "/word-counter",
      category: "Text",
      color: "bg-violet-500 shadow-violet-500/20",
      cardBg: "bg-violet-50 border-violet-200",
      badgeColor: "text-violet-600 bg-violet-100/50 border-violet-200",
    },
    {
      title: "JSON Formatter",
      description: "Format, validate, and beautify your JSON data securely in the browser.",
      icon: <Code className="w-5 h-5 text-white" />,
      href: "/json-formatter",
      category: "Developer",
      color: "bg-emerald-500 shadow-emerald-500/20",
      cardBg: "bg-emerald-50 border-emerald-200",
      badgeColor: "text-emerald-700 bg-emerald-100/50 border-emerald-200",
    },
    {
      title: "Image Compressor",
      description: "Compress images locally without uploading to any server.",
      icon: <ImageIcon className="w-5 h-5 text-white" />,
      href: "/image-compressor",
      category: "Media",
      color: "bg-orange-500 shadow-orange-500/20",
      cardBg: "bg-orange-50 border-orange-200",
      badgeColor: "text-orange-700 bg-orange-100/50 border-orange-200",
    },
    {
      title: "PDF Magic",
      description: "Securely merge and organize PDF files locally without server uploads.",
      icon: <Wand2 className="w-5 h-5 text-white" />,
      href: "/pdf-magic",
      category: "Document",
      color: "bg-rose-500 shadow-rose-500/20",
      cardBg: "bg-rose-50 border-rose-200",
      badgeColor: "text-rose-600 bg-rose-100/50 border-rose-200",
    },
    {
      title: "Smart QR Generator",
      description: "Generate customized high-quality QR codes for Links, Wi-Fi, WhatsApp.",
      icon: <QrCode className="w-5 h-5 text-white" />,
      href: "/qr-generator",
      category: "Utility",
      color: "bg-pink-500 shadow-pink-500/20",
      cardBg: "bg-pink-50 border-pink-200",
      badgeColor: "text-pink-600 bg-pink-100/50 border-pink-200",
    },
    {
      title: "Background Remover",
      description: "Remove image backgrounds instantly and securely. 100% local AI processing.",
      icon: <Sparkles className="w-5 h-5 text-white" />,
      href: "/bg-remover",
      category: "Media",
      color: "bg-teal-500 shadow-teal-500/20",
      cardBg: "bg-teal-50 border-teal-200",
      badgeColor: "text-teal-700 bg-teal-100/50 border-teal-200",
    },
    {
      title: "AI Product Generator",
      description: "Generate 5 premium e-commerce infographic images from a single product photo.",
      icon: <Wand2 className="w-5 h-5 text-white" />,
      href: "/ai-infographics",
      category: "Media",
      color: "bg-amber-500 shadow-amber-500/20",
      cardBg: "bg-amber-50 border-amber-200",
      badgeColor: "text-amber-700 bg-amber-100/50 border-amber-200",
    },
  ];

  const filteredTools = tools.filter(tool =>
    tool.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tool.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tool.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-2 sm:gap-3">
      {/* Compact Hero & Mobile Search */}
      <section className="flex flex-col items-center text-center gap-1.5 px-1 w-full">
        <div className="w-full flex items-center justify-center gap-2">
          <h1 className="text-base sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Superfast{" "}
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 text-transparent bg-clip-text">Online Tools</span>
          </h1>
          <span className="hidden sm:inline text-xs text-slate-500 font-medium">
            • 100% Secure &amp; Local
          </span>
        </div>

        <div className="w-full md:hidden">
          <GlobalSearch className="w-full" />
        </div>
      </section>

      {/* Main Featured Factory Suite (Compact) */}
      {(!searchQuery || "cable wire data order supervisor".includes(searchQuery.toLowerCase())) && (
        <section className="rounded-2xl sm:rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50/70 p-3 sm:p-4 shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Cable className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-sm sm:text-lg font-black text-slate-900 leading-tight">Cable &amp; Wire Calculator</h2>
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-100 text-amber-800 border border-amber-200">
                    Factory Suite
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs font-medium text-slate-600 truncate">
                  Raw Wire SWG • Data Cable Rates • Orders &amp; Live Machines
                </p>
              </div>
            </div>
            <Link
              href="/cable-calculator"
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-xs font-extrabold text-amber-900 shrink-0"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Open</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
            {factoryShortcuts.map((btn) => (
              <Link
                key={btn.href}
                href={btn.href}
                className={`px-2 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-extrabold text-center transition shadow-2xs ${btn.style}`}
              >
                {btn.label}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Other Tools Grid */}
      <section>
        {filteredTools.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3 px-0">
            {filteredTools.map((tool, idx) => (
              <Link
                key={idx}
                href={tool.href}
                className={`group relative flex flex-col p-2.5 sm:p-3.5 rounded-2xl border shadow-2xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${tool.cardBg}`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <div className={`p-1.5 sm:p-2 rounded-lg sm:rounded-xl shadow-xs shrink-0 ${tool.color}`}>
                    {tool.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-extrabold text-[12px] sm:text-[14px] text-slate-800 leading-tight truncate">{tool.title}</h3>
                    <span className={`inline-block text-[8px] font-extrabold px-1.5 py-0.2 rounded border uppercase tracking-wider mt-0.5 ${tool.badgeColor}`}>
                      {tool.category}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 font-medium leading-snug line-clamp-1 sm:line-clamp-2">
                  {tool.description}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 bg-white/40 backdrop-blur-md rounded-3xl border border-dashed border-slate-300">
            <Search className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-700">No tools found</h3>
            <p className="text-slate-500 font-medium">Try searching for a different keyword.</p>
          </div>
        )}
      </section>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="max-w-5xl mx-auto py-20 text-center text-slate-500 font-medium animate-pulse">Loading Tools...</div>}>
      <HomeContent />
    </Suspense>
  );
}
