"use client";

import { Image as ImageIcon, Clock, Search, Wand2, QrCode, Rocket, Cable, ClipboardList, Users, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

// [TL-HOME-F-01: Main Tool Hub Homepage]
function HomeContent() {
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("q") || "";
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const [liveAlerts, setLiveAlerts] = useState<{ idle: number; due: number }>({ idle: 0, due: 0 });

  useEffect(() => {
    let cancelled = false;
    const loadAlerts = () => {
      fetch("/api/supervisor-hourly")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { attendanceByDate?: Record<string, { workerId: string; outTime?: string; assignedMachineId?: string }[]>; logs?: { date: string; workerId: string; hourSlot: string }[] } | null) => {
          if (cancelled || !d) return;
          const now = new Date();
          const today = now.toISOString().slice(0, 10);
          const curHour = now.getHours();
          const att = d.attendanceByDate?.[today] || [];
          const dayLogs = (d.logs || []).filter((l) => l.date === today);
          const latestByWorker = new Map<string, number>();
          dayLogs.forEach((l) => {
            const hr = Number(l.hourSlot.slice(0, 2));
            if (Number.isFinite(hr)) latestByWorker.set(l.workerId, Math.max(latestByWorker.get(l.workerId) ?? -1, hr));
          });
          const idle = att.filter((a) => !a.outTime && !a.assignedMachineId && !latestByWorker.has(a.workerId)).length;
          const outSet = new Set(att.filter((a) => Boolean(a.outTime)).map((a) => a.workerId));
          let due = 0;
          latestByWorker.forEach((lastHr, wId) => {
            if (!outSet.has(wId) && curHour >= lastHr + 1) due += 1;
          });
          setLiveAlerts({ idle, due });
        })
        .catch(() => {});
    };
    loadAlerts();
    const id = setInterval(loadAlerts, 60000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      const el = sliderRef.current;
      if (!el || pausedRef.current) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;
      const next = el.scrollLeft + 210 >= maxScroll - 4 ? 0 : el.scrollLeft + 210;
      el.scrollTo({ left: next, behavior: "smooth" });
    }, 3500);
    return () => clearInterval(id);
  }, []);

  const factoryShortcuts = [
    {
      label: "1. Cable Costing",
      sub: "Raw SWG & Data Cable",
      href: "/cable-calculator",
      icon: <Cable className="w-4 h-4 text-white" />,
      iconBg: "bg-slate-900",
      cardCls: "bg-white/75 hover:bg-white border-slate-200/80 text-slate-900",
    },
    {
      label: "2. Production Orders",
      sub: "Orders & Stage WIP",
      href: "/orders",
      icon: <ClipboardList className="w-4 h-4 text-white" />,
      iconBg: "bg-emerald-600",
      cardCls: "bg-emerald-50/75 hover:bg-emerald-50 border-emerald-200/80 text-emerald-950",
    },
    {
      label: "3. Live Production",
      sub: "Hourly, Rework & Report",
      href: "/live",
      icon: <Clock className="w-4 h-4 text-white" />,
      iconBg: "bg-blue-600",
      cardCls: "bg-blue-50/75 hover:bg-blue-50 border-blue-200/80 text-blue-950",
    },
    {
      label: "4. Staff Attendance",
      sub: "Biometric Face In / Out",
      href: "/attendance",
      icon: <Users className="w-4 h-4 text-white" />,
      iconBg: "bg-amber-500",
      cardCls: "bg-amber-50/75 hover:bg-amber-50 border-amber-200/80 text-amber-950",
    },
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
  ];

  const filteredTools = tools.filter(tool =>
    tool.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tool.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tool.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-2.5 sm:gap-3 pt-1">
      {/* Main Featured Factory Suite (Glassmorphism Hero) */}
      {(!searchQuery || "cable wire data order live attendance".includes(searchQuery.toLowerCase())) && (
        <section className="relative overflow-hidden rounded-[20px] sm:rounded-[24px] border border-white/80 bg-white/65 backdrop-blur-xl p-1.5 sm:p-5 shadow-[0_10px_35px_rgba(15,23,42,0.06)] space-y-2.5 sm:space-y-3">
          <div className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full bg-amber-300/20 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 -left-12 w-40 h-40 rounded-full bg-blue-300/20 blur-2xl" />

          <div className="relative flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <Cable className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-sm sm:text-lg font-black text-slate-900 leading-tight">
                    <span className="sm:hidden">Factory Suite</span>
                    <span className="hidden sm:inline">KhataHisab Factory Suite</span>
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-100/90 text-amber-800 border border-amber-200 shrink-0">
                    Pro Workspace
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs font-medium text-slate-600 truncate">
                  Costing • Orders • Live • Attendance
                </p>
              </div>
            </div>
          </div>

          <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
            {factoryShortcuts.map((btn) => (
              <Link
                key={btn.href}
                href={btn.href}
                className={`group p-2.5 sm:p-3 rounded-2xl border backdrop-blur-md shadow-2xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 active:scale-95 flex flex-col justify-between gap-2 ${btn.cardCls}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className={`w-8 h-8 rounded-xl ${btn.iconBg} flex items-center justify-center shadow-xs`}>
                    {btn.icon}
                  </div>
                  <div className="flex items-center gap-1">
                    {btn.href === "/live" && liveAlerts.idle > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black leading-none">
                        ⚠️ {liveAlerts.idle} Idle
                      </span>
                    )}
                    {btn.href === "/live" && liveAlerts.due > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black leading-none">
                        ⏰ {liveAlerts.due} Due
                      </span>
                    )}
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-40 group-hover:opacity-90 transition-opacity" />
                  </div>
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-black leading-tight">{btn.label}</div>
                  <div className="text-[10px] font-semibold opacity-70 truncate mt-0.5">{btn.sub}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Other Tools Horizontal Slider (Auto + Manual Swipe) */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Business &amp; Utility Tools
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => sliderRef.current?.scrollBy({ left: -210, behavior: "smooth" })}
              className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-black text-slate-600"
              aria-label="Previous tool"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => sliderRef.current?.scrollBy({ left: 210, behavior: "smooth" })}
              className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-black text-slate-600"
              aria-label="Next tool"
            >
              ›
            </button>
          </div>
        </div>
        {filteredTools.length > 0 ? (
          <div
            ref={sliderRef}
            onMouseEnter={() => { pausedRef.current = true; }}
            onMouseLeave={() => { pausedRef.current = false; }}
            onTouchStart={() => { pausedRef.current = true; }}
            className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {filteredTools.map((tool, idx) => (
              <Link
                key={idx}
                href={tool.href}
                className={`group shrink-0 w-[185px] sm:w-[215px] snap-start flex flex-col p-2.5 sm:p-3 rounded-2xl border border-white/80 backdrop-blur-md shadow-2xs hover:shadow-md transition-all duration-200 active:scale-95 ${tool.cardBg}`}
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
