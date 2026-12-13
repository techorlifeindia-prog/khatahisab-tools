---
description: Master Workspace Rules and Project Logic (Niyam) — Synced with AGENTS.md
---

# 📜 KhataHisab Tools — Master Rules (Sabhi Niyam)

> **Single Source of Truth:** Always follow [AGENTS.md](../../AGENTS.md) at the repository root. This workflow summary mirrors those core rules.

### 1. 🔒 Hybrid Security Architecture (Zone 1 vs Zone 2)
- **Zone 1 (100% Offline & Local)**: Calculators, PDF, Image, QR, JSON, and Word utilities MUST execute completely inside the browser without uploading user files.
- **Zone 2 (Cloud / Server-Powered)**: Only use server API routes for heavy AI, OAuth, or database persistence, with clear privacy disclosure.

### 2. 🎯 KISS Principle, Logic Co-location & `TL-` Tagging
- Keep each tool in **1–3 cohesive files** (`page.tsx`, `use<ToolName>.ts`, optional pure math helper).
- Keep files compact (150–350 lines target, 500–700 max) with zero duplicated JSX/logic.
- Always declare `// [TL-<TOOL>-F-...]` tags on Line 1 and key sections.
- Use strict TypeScript (no `any`), `lucide-react` icons, and `npx tsc --noEmit` (`0` errors).

### 3. 🔍 Strict Scope & DB Safety
- Do not modify unrelated tools without permission.
- Protect `.env.local`, NextAuth sessions, and database integrity (MongoDB / PostgreSQL).
