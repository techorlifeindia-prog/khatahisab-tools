import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Crop, Wand2, Code, Image as ImageIcon, Type, Sparkles, Rocket, ShieldCheck, BarChart3, Mail, Cable } from "lucide-react";
import Link from "next/link";
import "./globals.css";
import { GlobalSearch } from "@/components/GlobalSearch";
import { Analytics } from "@vercel/analytics/react";
import { MobileMenu } from "@/components/MobileMenu";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { MobileSearchToggle } from "@/components/MobileSearchToggle";
import { UserMenu } from "@/components/UserMenu";
import { Footer } from "@/components/Footer";
import { AuthProvider } from "@/components/AuthProvider";
import { RouteHideOnPaths } from "@/components/RouteHideOnPaths";
import { FeedbackBox } from "@/components/FeedbackBox";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    template: '%s | KhataHisab Tools',
    default: 'KhataHisab Tools - Superfast Free Online Utilities',
  },
  description: 'A premium collection of high-performance, free online tools. Including PDF Magic, Background Remover, QR Generator, and more. 100% Secure & Local Processing.',
  keywords: ['free online tools', 'pdf tools', 'background remover', 'qr code generator', 'json formatter', 'age calculator', 'image compressor', 'khatahisab tools'],
  authors: [{ name: 'KhataHisab' }],
  creator: 'KhataHisab',
  publisher: 'KhataHisab',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://tools.khatahisab.in',
    siteName: 'KhataHisab Tools',
    title: 'KhataHisab Tools - Superfast Free Online Utilities',
    description: 'A premium collection of high-performance, free online tools. No ads, 100% secure.',
    images: [
      {
        url: 'https://tools.khatahisab.in/logo.svg', // Fallback, usually an actual image works best
        width: 800,
        height: 600,
        alt: 'KhataHisab Tools Logo',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KhataHisab Tools - Free Online Utilities',
    description: 'A premium collection of free online tools. 100% Secure & Local Processing.',
    creator: '@khatahisab',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#0B0F19',
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-full flex flex-col font-sans antialiased bg-slate-50 text-slate-900 relative overflow-x-hidden`}
      >
        <AuthProvider>
          {/* Animated Background Blobs */}
          <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-400/20 blur-[100px] animate-pulse"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-pink-400/20 blur-[100px] animate-pulse" style={{ animationDelay: '2s' }}></div>
            <div className="absolute top-[20%] right-[10%] w-[30%] h-[30%] rounded-full bg-emerald-400/10 blur-[100px] animate-pulse" style={{ animationDelay: '1s' }}></div>
          </div>

          <ImpersonationBanner />

          {/* Header (hidden on mobile for all sub-pages except homepage, visible on desktop) */}
          <RouteHideOnPaths exceptPaths={["/"]} mobileOnly>
            <header className="sticky top-0 z-50 w-full border-b border-white/50 bg-white/75 backdrop-blur-xl shadow-xs">
              <div className="w-full px-2.5 md:px-4 h-12 sm:h-14 flex items-center justify-between gap-2 lg:gap-4">
                <Link href="/" className="flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity shrink-0">
                  <img src="/logo.svg" alt="KhataHisab Logo" className="w-7 h-7 sm:w-9 sm:h-9 object-contain drop-shadow-sm" />
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-lg sm:text-2xl tracking-tight text-slate-900">Khata<span className="text-red-600">Hisab</span></span>
                    <span className="bg-blue-600 text-white px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider shadow-xs">Tools</span>
                  </div>
                </Link>

                <GlobalSearch className="flex-1 max-w-xs xl:max-w-md hidden md:block" />

                <div className="flex items-center gap-2 lg:gap-3 xl:gap-4 shrink-0">
                  <nav className="hidden md:flex items-center gap-1.5 shrink-0">
                    {[
                      { label: "Costing", href: "/cable-calculator" },
                      { label: "Orders", href: "/orders" },
                      { label: "Live", href: "/live" },
                      { label: "Attendance", href: "/attendance" },
                      { label: "Salary", href: "/salary" },
                      { label: "Stock", href: "/erp-stock" },
                      { label: "Parties", href: "/erp-parties" },
                      { label: "Settings", href: "/settings" },
                    ].map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="px-3 py-1.5 rounded-full bg-white/70 hover:bg-white border border-slate-200/80 text-xs font-extrabold text-slate-700 hover:text-blue-600 shadow-2xs transition-all whitespace-nowrap"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </nav>
                  <MobileSearchToggle />
                  <UserMenu />
                  <MobileMenu />
                </div>
              </div>
            </header>
          </RouteHideOnPaths>

          {/* Main Content Area (no z-index stacking context so tool modals stay above Footer) */}
          <div className="flex-1 w-full px-[2px] pt-0 pb-2 md:py-2 relative flex gap-[2px] md:gap-1.5 lg:gap-2">
            {/* Left Sidebar - Quick Links (hidden on dedicated /supervisor board) */}
            <RouteHideOnPaths paths={["/supervisor"]}>
            <aside className="hidden lg:block lg:w-60 xl:w-64 shrink-0">
              <div className="sticky top-20 bg-white/60 backdrop-blur-xl border border-white/80 rounded-3xl p-3 xl:p-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5 px-2">Featured Tools</h3>
                <nav className="space-y-0.5">
                  <Link href="/business-booster" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-blue-600 group">
                    <div className="p-1.5 rounded-lg bg-blue-100 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0"><Rocket className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">AI Business Booster</span>
                  </Link>
                  <Link href="/cable-calculator" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-amber-600 group">
                    <div className="p-1.5 rounded-lg bg-amber-100 text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors shrink-0"><Cable className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">Cable &amp; Wire Calculator</span>
                  </Link>
                  <Link href="/cable-calculator?tab=ready" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-emerald-600 group">
                    <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors shrink-0"><Cable className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">Data Cable Costing</span>
                  </Link>
                  <Link href="/pdf-magic" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-orange-600 group">
                    <div className="p-1.5 rounded-lg bg-orange-100 text-orange-600 group-hover:bg-orange-500 group-hover:text-white transition-colors shrink-0"><Crop className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">Label Crop Pro</span>
                  </Link>
                  <Link href="/pdf-magic" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-rose-600 group">
                    <div className="p-1.5 rounded-lg bg-rose-100 text-rose-600 group-hover:bg-rose-500 group-hover:text-white transition-colors shrink-0"><Wand2 className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">PDF Magic</span>
                  </Link>
                  <Link href="/json-formatter" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-green-600 group">
                    <div className="p-1.5 rounded-lg bg-green-100 text-green-600 group-hover:bg-green-500 group-hover:text-white transition-colors shrink-0"><Code className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">JSON Formatter</span>
                  </Link>
                  <Link href="/image-compressor" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-purple-600 group">
                    <div className="p-1.5 rounded-lg bg-purple-100 text-purple-600 group-hover:bg-purple-500 group-hover:text-white transition-colors shrink-0"><ImageIcon className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">Image Compressor</span>
                  </Link>
                  <Link href="/word-counter" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-indigo-600 group">
                    <div className="p-1.5 rounded-lg bg-indigo-100 text-indigo-600 group-hover:bg-indigo-500 group-hover:text-white transition-colors shrink-0"><Type className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">Word Counter</span>
                  </Link>
                  <Link href="/bg-remover" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-pink-600 group">
                    <div className="p-1.5 rounded-lg bg-pink-100 text-pink-600 group-hover:bg-pink-500 group-hover:text-white transition-colors shrink-0"><Sparkles className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">Background Remover</span>
                  </Link>
                </nav>

                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5 px-2 mt-5">Admin</h3>
                <nav className="space-y-0.5">
                  <Link href="/admin/users" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-emerald-600 group">
                    <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white transition-colors shrink-0"><ShieldCheck className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">Users Panel</span>
                  </Link>
                  <Link href="/admin/messages" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-indigo-600 group">
                    <div className="p-1.5 rounded-lg bg-indigo-100 text-indigo-600 group-hover:bg-indigo-500 group-hover:text-white transition-colors shrink-0"><Mail className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">Inbox</span>
                  </Link>
                  <Link href="/admin/analytics" className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-100 transition-all text-slate-600 hover:text-blue-600 group">
                    <div className="p-1.5 rounded-lg bg-blue-100 text-blue-600 group-hover:bg-blue-500 group-hover:text-white transition-colors shrink-0"><BarChart3 className="w-3.5 h-3.5" /></div>
                    <span className="font-semibold text-[13px] truncate">View Analytics</span>
                  </Link>
                </nav>

                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5 px-2 mt-5">Categories</h3>
                <nav className="space-y-0.5">
                  <a href="#" className="flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-white text-slate-600 hover:text-blue-600 transition-all text-[13px] font-semibold">
                    <span>Document Tools</span>
                    <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full text-xs">1</span>
                  </a>
                  <a href="#" className="flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-white text-slate-600 hover:text-blue-600 transition-all text-[13px] font-semibold">
                    <span>Developer Tools</span>
                    <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full text-xs">1</span>
                  </a>
                  <a href="#" className="flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-white text-slate-600 hover:text-blue-600 transition-all text-[13px] font-semibold">
                    <span>Media Tools</span>
                    <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full text-xs">2</span>
                  </a>
                  <a href="#" className="flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-white text-slate-600 hover:text-blue-600 transition-all text-[13px] font-semibold">
                    <span>Utilities</span>
                    <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full text-xs">2</span>
                  </a>
                </nav>
              </div>
            </aside>
            </RouteHideOnPaths>

            <main className="flex-1 min-w-0 overflow-x-clip w-full max-w-full pb-20 md:pb-2">
              {children}
            </main>
          </div>

          {/* Footer */}
          <Footer />
          <MobileBottomNav />
          <FeedbackBox />
          <Analytics />
        </AuthProvider>
      </body>
    </html>
  );
}
