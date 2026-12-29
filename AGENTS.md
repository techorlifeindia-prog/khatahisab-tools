<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# 🎯 KhataHisab Tools — Coding Rules & Standards

## 1. KISS Principle & Architecture (Keep It Simple & Smart)
- **Single Responsibility & Domain Cohesion**: Keep each tool self-contained under `src/app/<tool-name>/` within **1–3 meaningful files max** (`page.tsx` for UI, `use<ToolName>.ts` for state/hook logic, and optional pure math/helper file when complex).
- **File Size Standard (500–700 Lines Ceiling)**: Aim for **150–350 compact lines** per file; **500–700 lines** is an upper ceiling, not a target. Only split a file when it exceeds **700+ lines** (mixing unrelated domains) or when extracting a genuinely reusable component/hook needed across multiple screens — avoid creating single-use `utils/` or one-off micro component files.
- **Compact-First & Zero-Duplication**: Whenever **2+ inputs, cards, rows, tabs, stats items, or API actions** share the same pattern, use one local helper component or config array + `.map()`. Write concise **1–3 line JSX** for simple elements (`<button>`, `<input>`, badges) instead of stretching single props across 6–10 lines.
- **Minimum-Diff Hook & Handler Rule**: Never stretch simple `useEffect`, refs, handlers, or scroll/focus logic across 8–12 lines — keep simple hook/event logic to **1–3 compact lines**, avoid speculative wrapper timers unless strictly required, and aim for minimal line additions (`+1` to `+4` lines) for small UI fixes.
- **Reuse Before Adding**: Check existing shared components/helpers first (`ShareButton`, `GlobalSearch`, `ModalPortal`, `ConfirmDialog`, `ActionMenu`, etc.) before adding new ones.
- **Logic Co-location**: Keep stateful logic and calculations inside a custom hook (`use<ToolName>.ts`) or pure module so `page.tsx` remains cleanly presentational (`"use client"` on interactive tool pages).

## 2. Hybrid Security Architecture (Privacy First)
- **Zone 1 (100% Browser / Offline)**: Calculators, PDF, Image, QR, JSON, and Word tools MUST process locally in the browser with zero server uploads.
- **Zone 2 (Server / AI)**: Only use API routes (`src/app/api/`) when mathematically/logically required (AI generation, OAuth, DB persistence), and clearly inform the user when data is sent to a server.

## 3. Premium UI & Mobile Perfection
- **Glassmorphism & Card System**: Match the existing KhataHisab Tools aesthetic (`rounded-[24px]` / `rounded-3xl` main cards, `rounded-2xl` / `rounded-xl` inner blocks, `lucide-react` icons, subtle shadows and hover transitions).
- **Zero Horizontal Overflow**: Always build mobile-first (`w-full`, responsive grids/tables with `overflow-x-auto`) so mobile screens never scroll horizontally.
- **Bilingual Friendly (English + Hindi/Hinglish)**: For India-focused business/factory tools, keep labels clear in English with familiar Hindi/factory terms where helpful.

## 4. Code Quality & Strict TypeScript
- **Zero `any` & Clean Build**: Never use `any` unless unavoidable for binary/third-party blobs. Always define TypeScript interfaces for inputs, results, and props.
- **Verification**: Run `npx tsc --noEmit` (must pass with `0` errors) and ESLint on changed files before finishing.

## 5. Mandatory 100% Collision-Free `TL-` Series Code Tagging Standard
- **File Header Tag (Line 1)**: Every tool file MUST declare an absolute `TL-` namespace tag on Line 1:
  - UI Page: `// [TL-<TOOL>-F-PG: <Title>]` (e.g., `// [TL-CABLE-F-PG: Cable Factory Calculator Page]`)
  - Custom Hook: `// [TL-<TOOL>-F-HK: <Title>]`
  - Pure Logic/Lib: `// [TL-<TOOL>-F-LIB: <Title>]`
- **Numeric Section S.No (`-01`, `-02`)**: Organize larger sections with `// [TL-<TOOL>-F-PG-01: ...]` for fast navigation.
- **Alphabetic Sub-Block S.No (`-01.A`, `-01.B`)**: Sub-logic branches MUST use alphabetic serial numbers (e.g., `// [TL-CABLE-F-PG-01.A: ...]`).
- **No Semi/Short Abbreviations**: Abbreviated or ambiguous tags like `[TL-CABLE]` are strictly forbidden; always use full namespaces.

## 6. Strict Scope & Database Safety (KhataHisab Standard)
- **No Unrelated Cross-Tool Edits**: When building or fixing one tool, do not alter unrelated tools unless explicitly requested.
- **DB & Auth Safety**: Never expose secrets from `.env.local`, never break NextAuth session checks, never run destructive `DROP TABLE` / `DROP COLUMN` or blind schema pushes in production, and always take a backup/verify before any database schema or production data change.

## 7. Z-Index Layering & Modal Portal Standard
- **Strict Z-Index Scale**:
  - `z-10` — Page content & `<Footer />`
  - `z-30` — Sticky / Fixed tool summary bars (e.g., Cable Calculator bottom KPI bar)
  - `z-50` — Top Navbar (`<header>`) & Mobile Menu
  - `z-[60]` — Floating Support FAB (`FeedbackBox`)
  - `z-[120]` — Portaled dropdowns (`ActionMenu`)
  - `z-[130]` — All Modals & Confirmation Dialogs (`ProUpgradeModal`, `MouldPhotoModal`, `CreateOrderModal`, `SupervisorStaffModal`, etc.)
- **Mandatory `ModalPortal`**: Never render a `fixed inset-0` modal trapped inside `<main>` without `ModalPortal` (`createPortal(..., document.body)`), and never add a stacking-context `z-10` on the `<main>` wrapper in `layout.tsx`.

## 8. Data Persistence (DB-First Rule)
- **No `localStorage` for Core Business Data**: Never rely on `localStorage` alone to save core business data (Saved Parties/Items, Production Orders, Hourly Machine/Worker Logs, or User/Pro records). For logged-in users, all core business data MUST be persisted to the backend database via API routes so the Database, Admin Panel, and Supervisor Board remain the Single Source of Truth. `localStorage` is reserved for Zone 1 offline guest usage and UI preferences (selected tab/theme).
