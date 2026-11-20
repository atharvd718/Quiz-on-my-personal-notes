# 15_CHANGELOG.md — Historical Evolution & Milestone Changelog

> **Context:** Reverse-chronological log of significant architecture decisions, feature rollouts, design refactors, and milestones in the Revision Brain Map project.

---

## [2026-11-15] — PWA Resilient Installation & Literal Desktop Download Suite
- **Fix:** Fixed service worker installation failure in `public/sw.js` caused by missing `/favicon.ico` in pre-cache list and unhandled 404s. Migrated cache to `rbm-cache-v4` and added `Promise.allSettled` resilient caching so individual missing assets never abort SW installation.
- **Feature:** Added literal desktop app download options in `components/pwa/PWAInstallButton.tsx`:
  - One-click download for Windows Standalone App Launcher (`Launch-RevisionBrainMap-App.cmd`) running Chrome/Edge in `--app` standalone mode.
  - One-click download for Desktop Internet Shortcut (`Revision Brain Map.url`).
  - One-click download for Offline Study Companion (`Revision-Brain-Map-Offline-Guide.html`).
- **PWA Manifest:** Upgraded `public/manifest.json` with `display_override`, `categories`, `shortcuts`, and wide + narrow app screenshots (`public/screenshots/`).
- **Prompt Timing:** Added early `beforeinstallprompt` capture in `app/layout.tsx` inline head script (`window.__rbm_install_prompt`) so early browser install events are never dropped prior to React 19 hydration.
- **Routing:** Updated `proxy.ts` to allow `/screenshots` through edge proxy without authentication redirect.

## [2026-11-15] — Self-Updating LLM Reference & One-Click Context Engine
- **Feature:** Built the integrated LLM Reference Center (`components/llm-reference/LLMReferenceCenter.tsx`, `tab=reference`) with the prominent **COPY ALL LLM CONTEXT** one-click button and `.md` file exporter.
- **Engine:** Built server-side Markdown context bundler (`lib/llm-reference/bundle.ts`) with table of contents, document boundary markers, and instructions for incoming AI agents.
- **Validation:** Implemented 30-point reference validation engine (`lib/llm-reference/validate.ts`) and CLI runner (`scripts/validate-llm-reference.ts`, `npm run validate:llm`).
- **Git Bridge:** Implemented safe Git inspection and remote push bridge (`lib/llm-reference/git.ts`, `/api/llm-reference/push`) with pre-push validation gating.
- **Agent Governance:** Added mandatory rule 09.03 to `AGENTS.md` and `08_AGENT_RULES.md` requiring AI coding agents to maintain reference documentation whenever features or architecture are modified.
- **Manifest & History:** Created `manifest.json` and `history.json` tracking document versions, content hashes, and structured technical change records.

---

## [2026-11-15] — Centralized Portable LLM Reference Library
- **Architecture:** Created the centralized `LLM_REFERENCE/` portable knowledge library containing 16 comprehensive reference documents.
- **Agent Governance:** Preserved authoritative root files (`AGENTS.md` and `ENGINE.md`) while generating complete portable copies in `08_AGENT_RULES.md` and `09_ENGINE_WORKFLOW.md`.
- **Audit & Synthesis:** Consolidated information from `docs/01` through `11`, `design-audit.md`, `README.md`, and `anti-gravity.md`.
- **Verification:** Verified zero source code, zero environment files, and zero secrets inside the reference library. Verified schema and flow validators pass with code 0.

---

## [2026-11-14] — World Quick Search (WQS) & Stubs Rollout
- **Feature:** Added `WorldQuickSearch.tsx` to the master dashboard. Provides instant 1-tap transition into Immersive World Mode with dynamic autocomplete derived from `domains/registry.ts`.
- **Persistence:** Recent world selections persist across sessions in `localStorage` under `rbm_recent_worlds_v1`.
- **Domain Worlds:** Enabled configuration stubs for `dsa.domain.ts`, `web.domain.ts`, and `ai.domain.ts`.

---

## [2026-11-13] — Domain Worlds Architecture & OOP World Reference
- **Architecture:** Introduced the modular Domain Worlds architecture. Created `DomainWorldShell.tsx` with responsive layout, sticky breadcrumbs, and a 4-item mobile bottom navigation dock.
- **Feature:** Created `OopWorld.tsx` and `domains/oop.domain.ts` as the reference implementation, linking directly to `content/flows/oop.md`.
- **Skill & Governance:** Created `.agent/skills/domain-world-builder/SKILL.md` and `.agent/rules/domain-world.md` defining the authorized procedure for creating and maintaining subject worlds.

---

## [2026-11-12] — Matte Manga Collage × Editorial Scrapbook Design Overhaul
- **Design System:** Evolved visual identity into a tactile "Matte Manga Collage × Editorial Scrapbook" aesthetic.
- **Theming:** Implemented the 60-25-10-5 color distribution across three distinct themes in `app/globals.css`:
  - Mode 1 (Light): Frost White & Blush Editorial (`#F1F7F7` / `#FAF8F5`).
  - Mode 2 (Warm): Matte Manga Collage & Vintage Sepia (`#FAF8F5` / `#FFFDF9`).
  - Mode 3 (Dark): Muted Aubergine & Charcoal Studio (`#1E1E1E` / `#26232B` — zero neon).
- **Tactile UI:** Added `.collage-card`, `.collage-offset`, `.paper-dot-bg`, and `.touch-press` utility classes.
- **Accessibility:** Completed comprehensive WCAG 2.2 AA contrast audit across all typography and border tokens. Strictly banned hardcoded color utility classes in TSX/JSX.

---

## [2026-11-10] — 6-State Task Status System & Canonical ID Anti-Double-Counting
- **State Model:** Unified task and revision states into a 6-state color-coded system: `completed`, `not-done`, `incomplete`, `in-progress`, `pending`, `reviewed`.
- **Data Integrity:** Enforced canonical ID resolution for shortcuts. Toggling "Mark Revised" on shortcuts binds strictly to `targetNode.canonicalId`, guaranteeing that shortcuts never artificially inflate global completion statistics.

---

## [2026-11-08] — DS Memory Arena Active Recall Gauntlet
- **Feature:** Created `DSMemoryArena.tsx` featuring a 4-stage active recall gauntlet (Start, Inventory Recall, Deep Document Recall, Scorecard).
- **Audio / STT:** Integrated browser Web Speech API (`webkitSpeechRecognition`) via `useVoiceRecognition.ts` for real-time speech-to-text dictation.
- **Evaluation Engine:** Implemented algorithmic concept keyword matching in `arena-evaluator.ts` for objective scoring and gap identification.

---

## [2026-11-05] — DS Active Perfect Revision (2-Step Cognitive Unfolding)
- **Feature:** Launched DS Active Perfect Revision (`PerfectRevisionView.tsx`).
- **Cognitive UX:** Designed 2-step unfolding cards (`UnfoldCardView.tsx`) requiring mental review of structural anchors and indexes (Step 1) before displaying full implementation code (Step 2).
- **Customization:** Built in-place card editor (`CardEditorModal.tsx`) and active self-test challenge popup (`QuizModal.tsx`) mounted via `createPortal`.

---

## [2026-11-01] — Initial Next.js 16 Architecture & Edge Passcode Auth
- **Framework:** Initialized Next.js 16.4.5 with App Router, Turbopack, React 19, and TypeScript.
- **Security:** Built Edge proxy middleware (`proxy.ts`) using Web Crypto HMAC-SHA256 and 1-year persistent cookie authentication (`APP_PASSCODE`).
- **Visualization:** Integrated `@xyflow/react` and `@dagrejs/dagre` for automated Directed Acyclic Graph mind mapping.
- **Offline PWA:** Implemented custom Service Worker caching (`public/sw.js`) with Network-First navigation and Stale-While-Revalidate static asset caching.
