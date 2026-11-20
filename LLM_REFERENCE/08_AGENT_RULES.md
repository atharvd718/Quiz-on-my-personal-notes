# 08_AGENT_RULES.md — Portable Repository Constitution & Agent Rulebook

> **AUTHORITY NOTICE:**  
> This document is the **portable reference copy** of the authoritative root file [AGENTS.md](file:///c:/Users/Atharv/Downloads/my%20projects%20and%20github%20repos/revision-brain-map/AGENTS.md).  
> The root `AGENTS.md` remains in the repository root for automatic discovery by local AI coding environments.  
> If any discrepancies arise, the root `AGENTS.md` is the primary authority.

---

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Global AI Agent Rulebook & Repository Constitution

> **Scope:** Mandatory rulebook for all AI coding agents (Google Antigravity, Claude Code, Cursor, Gemini, GitHub Copilot, and autonomous LLMs) operating on the `revision-brain-map` repository.
> **Operational Protocol:** This document defines non-negotiable architectural constraints, coding standards, design tokens, and acceptance criteria. For the sequential step-by-step execution protocol, refer to and follow `ENGINE.md` (or [09_ENGINE_WORKFLOW.md](09_ENGINE_WORKFLOW.md)).

---

## 01.00 GLOBAL PRIORITIES

### 01.01 Mobile-First Design (HIGHEST REPOSITORY PRIORITY)
1. **Primary Design Reference (9:16 Portrait):** The application is fundamentally architected as a mobile-first placement preparation companion. The primary design baseline is a modern smartphone held in portrait orientation (approximately 9:16 aspect ratio, e.g., 390 × 844 / 360 × 800).
2. **Adaptive Reference vs. Rigid Container:** 9:16 is the *primary design thinking reference*, NOT a rigid CSS container restriction. Never force screens into an artificial fixed-width iframe or letterbox wrapper on mobile. Layouts must adapt fluidly to varying device dimensions (from 320px narrow phones to 430px phablets).
3. **Viewport Priority Hierarchy:**
   - **Tier 1 (Highest):** Mobile smartphone in portrait orientation (360px–430px width).
   - **Tier 2:** Compact/narrow smartphone viewports (320px–359px width).
   - **Tier 3:** Mobile landscape orientation.
   - **Tier 4:** Tablet viewports (768px–1023px width).
   - **Tier 5:** Laptop viewports (1024px–1366px width).
   - **Tier 6:** Desktop and ultra-wide displays (1440px+ width).
4. **Mobile Implementation Rules:**
   - Design mobile interfaces first; larger screen adaptations are secondary enhancements.
   - All essential features, buttons, drawers, search, memory recall, and tree navigations must be 100% usable on mobile devices. Never hide essential functionality to achieve responsiveness.
   - Guarantee zero horizontal window scroll (`overflow-x: clip` or `overflow-x: hidden` on root viewports).
   - Respect mobile safe-area insets (`env(safe-area-inset-bottom)`, `env(safe-area-inset-top)`) across fixed bars and drawers.
   - Enforce thumb-friendly tap targets: minimum 44px × 44px (prefer 48px on primary actions).
   - Complex visualizations (React Flow graphs, SVG charts, revision tables) must remain operable on mobile via pan-lock controls or local horizontal scrolling containers (`.revision-content table`).

### 01.02 Responsive Ergonomics & One-Handed Usability
1. **Thumb Zone Architecture:** Place primary interactive controls (bottom navigation tabs, drawer drag-handles, revised checkboxes, back-to-top triggers) within the natural bottom half of the mobile viewport.
2. **Modal & Drawer Adaptation:** Large desktop modal windows must adapt on mobile into bottom-sheet drawers (`rounded-t-3xl`, max height `88dvh`, drag handle indicator, thumb-accessible CTA row).
3. **Typography Scaling:** Body text must not drop below 14px on mobile to prevent automatic iOS zoom. Code snippets and badges use 11px–12px with explicit line-height (`leading-relaxed`).

### 01.03 Accessibility & Performance Invariants
1. **Contrast Standard:** Maintain WCAG AA contrast standards across all themes:
   - Normal text: minimum 4.5:1.
   - Large text ($\ge 18\text{pt}$ or $\ge 14\text{pt}$ bold) and UI boundaries: minimum 3:1.
   - Use high-contrast ink text (`#181A1F` in Light/Warm; `#EFEAE2` in Dark) on pastel surfaces.
2. **Motion Preference:** Obey `prefers-reduced-motion: reduce`. All custom animations (`.animate-fade-in`, `.animate-slide-up`, `.world-screen-enter`, `.world-transition`) must disable translation transforms and execute instantly when reduced motion is preferred.
3. **Touch Manipulation:** Set `touch-action: manipulation` and `-webkit-tap-highlight-color: transparent` globally to eliminate mobile tap latency.

---

## 02.00 REPOSITORY ARCHITECTURE & SOURCE MAP

### 02.01 Directory Organization & Single Sources of Truth
The codebase follows a modular Next.js 16 App Router architecture:
```
revision-brain-map/
├── app/                        # Next.js App Router (pages, layouts, API routes, middleware)
│   ├── api/                    # Serverless endpoints (ai, auth, flows, perfect-revision)
│   ├── login/                  # Passcode & Supabase authentication gate
│   ├── globals.css             # Tailwind v4 engine, CSS variable theme token definitions
│   ├── layout.tsx              # Root HTML shell, Google Fonts, theme injection script
│   └── page.tsx                # Master client controller & shallow query router
├── components/                 # React UI Components organized by domain
│   ├── boards/                 # Subject cards & chapter overviews (SubjectCardGrid, DSAOverview)
│   ├── detail/                 # Node detail slide-out drawer (NodeDetailDrawer)
│   ├── ds-arena/               # Active-recall gamification engine (DSMemoryArena, voice recognition)
│   ├── ds-flow/                # Foundation flowchart & topic cards (DataStructuresFlowView, DSTopicCard)
│   ├── flowchart/              # React Flow knowledge map engine (FlowchartView, CustomTreeNode)
│   ├── home/                   # Dashboard cards (MasterTrackerCard, ReviseTodayQueue, PartCard)
│   ├── layout/                 # Global header, theme toggles, sync modal (Header, SyncModal)
│   ├── navigation/             # Global & board navigation (GlobalNavigation, FloatingBoardNav, MobileBoardNav)
│   ├── perfect-revision/       # 2-step unfold revision workspace (PerfectRevisionView, UnfoldCardView, modals)
│   ├── revision-plan/          # FlowChart and rich text renderers for flow documentation
│   ├── search/                 # Fast search modal with tag filtering (SearchModal)
│   ├── tree/                   # Hierarchical syllabus drill-down (BranchView, NodeListItem, BreadcrumbNav)
│   └── worlds/                 # Domain World architecture (DomainWorldShell, OopWorld, FlowLibrary)
├── content/                    # Markdown revision plan specifications
│   └── flows/                  # Domain revision flows (e.g. oop.md, data-structures.md)
├── data/                       # Canonical application JSON data
│   ├── tree.json               # Primary Single Source of Truth for syllabus hierarchy (81 nodes)
│   └── perfect-revision.json   # Seed cards and index items for 2-step perfect revision
├── domains/                    # Domain World registry, types, and loaders (dsa, oop, registry)
├── hooks/                      # Custom React hooks (useRevisionState, useAuth)
├── lib/                        # Core utilities, schemas, and service integrations
│   ├── flows/                  # Flow markdown parser, loader, and types
│   ├── supabase/               # Supabase browser/server clients and offline sync queue
│   ├── schema.ts               # Zod validation schemas for TreeNode, RootTree, and UserProgress
│   ├── theme-config.ts         # Part themes, chapter tags, and color token utilities
│   └── tree-helpers.ts         # Normalized node tree indexing and search algorithms
├── public/                     # Static assets (icon.svg, manifest.json, sw.js)
└── scripts/                    # Validation & test scripts (validate-tree.ts, validate-flows.ts)
```

### 02.02 Single Source of Truth Invariants
1. **Tree Data (`data/tree.json`):** Any modification or addition to syllabus notes, folders, or problem trackers MUST happen in `data/tree.json` and conform strictly to `TreeNodeSchema` in `lib/schema.ts`.
2. **Never Store Progress in `tree.json`:** User progress state (`revised`, `lastRevisedAt`, `personalNote`) is strictly isolated to client storage (`rbm_revision_state_v1` in `localStorage` and Supabase sync) and must NEVER be saved into `tree.json`.
3. **Validation Rule:** Whenever `data/tree.json` or `content/flows/` is touched, the agent MUST run `npm run validate` and `npm run validate:flows`.

---

## 03.00 TECHNOLOGY STACK & FRAMEWORK RULES

### 03.01 Next.js 16 & Turbopack Rules
1. **Modern Next.js Architecture:** The application runs on Next.js 16.4.5 with Turbopack, Partial Prefetching (PPR), and Cache Components enabled.
2. **Heed Framework Breaking Changes:** Respect the warning in the header. Do NOT use deprecated Next.js patterns.
3. **No Dynamic Root Tracing:** In App Routes (e.g., `app/api/flows/route.ts`), avoid unbounded `fs.readFileSync(path.join(process.cwd(), ...))` that causes whole-project static tracing. Scope filesystem queries to specific subdirectories (e.g., `path.join(process.cwd(), 'content', 'flows')`).
4. **Middleware & Proxy:** Route protection is enforced via `proxy.ts` using Web Crypto HMAC-SHA256 tokens (`APP_PASSCODE`). Do not replace this with Node.js crypto libraries that break edge runtimes.

### 03.02 React 19 Client & Server Boundaries
1. **Directive Enforcement:** Add `"use client";` at the top of any component utilizing React hooks (`useState`, `useEffect`, `useCallback`, `useMemo`), DOM listeners, or browser APIs.
2. **Suspense Boundaries:** Any client component reading `useSearchParams()` (such as `app/page.tsx` and `app/login/page.tsx`) MUST be wrapped in a `<Suspense>` boundary to allow static pre-rendering of root shells.
3. **React Compiler / Cascading Render Rules:** Avoid calling state setters synchronously within effect bodies where they cause cascading render warnings. Use event handlers, functional updates, or lazy initializers (`useState(() => readInitial())`).

### 03.03 Tailwind CSS v4 Engine Rules
1. **CSS-First Theme Configuration:** Tailwind v4 is imported via `@import "tailwindcss";` in `app/globals.css`. There is NO `tailwind.config.js` or `tailwind.config.ts`.
2. **No Tailwind v3 Syntax Injections:** Never create a `tailwind.config.js` file or attempt to inject Tailwind v3 configuration objects.
3. **Theme Variables via `@theme inline`:** Custom fonts and utility tokens are exposed in `@theme inline` inside `app/globals.css`.
4. **Zero Hardcoded Color Utility Classes:** Do not use hardcoded Tailwind color utilities (e.g., `text-white`, `bg-white`, `text-emerald-700`, `bg-zinc-800`). All colors must resolve through semantic CSS variables (e.g., `bg-[var(--surface)]`, `text-[var(--text)]`, `text-[var(--text-on-accent)]`).

---

## 04.00 DESIGN SYSTEM & COLOR TOKEN STANDARDS

### 04.01 Matte Manga Collage × Editorial Scrapbook Aesthetic
1. **Visual Direction:** The interface blends three design worlds:
   - *Editorial Magazine:* Elegant serif mastheads, generous breathing room, structured grids, and strong typographic contrast.
   - *Matte Manga Scrapbook:* Layered paper elements, offset backing cards (`.collage-offset`), tactile borders, chapter stamps (`CH. 01`, `VOL. 02`), and paper halftone textures (`.paper-dot-bg`).
   - *Modern Productivity Workspace:* Fluid cards, interactive revision toggles, deep-linked drawers, and active recall gamification.
2. **Tactile Elevation:** Elevation is achieved via physical paper borders (`border border-[var(--border)]`) and soft tinted shadows (`var(--shadow-paper)`, `var(--shadow-card)`, `var(--shadow-float)`), never harsh black drop shadows.

### 04.02 Semantic Color System & 60-25-10-5 Distribution
Follow this distribution across all screens:
- **60% Tinted Neutral Backgrounds:** Warm cream (`--bg-paper: #FAF8F5`) and cool frost canvas (`--bg: #F1F7F7`).
- **25% Pastel Surfaces:** Blush pink (`--pastel-blush: #F7CBCA`), mint mist (`--pastel-mint: #DAEBE3`), soft lavender (`--pastel-lavender: #F1EBFF`), peach blush (`--pastel-peach: #F3C3B2`), sage stone (`--pastel-sage: #CFD6C4`).
- **10% Expressive Accents:** Dusty rose (`--pastel-rose: #B8667C`), glacier aqua (`--pastel-aqua: #99CDD8`), butter yellow (`--pastel-yellow: #FFE39A`), lilac (`--pastel-lilac: #D6C1E8`).
- **5% Structural Anchors:** Deep sage (`--anchor-sage: #657166`), charcoal (`--anchor-charcoal: #1E1E1E`), and dark ink (`--text: #181A1F`).

### 04.03 Three Theme Modes (Light, Warm, Dark)
The application provides three distinct themes via `[data-theme="..."]`:
1. **Light Mode (`[data-theme="light"]`):** Frost White and Blush Editorial. Clean, airy, cool-frost canvas with warm paper card overlays and dusty rose signature accents.
2. **Warm Mode (`[data-theme="warm"]`):** Matte Manga Collage and Vintage Scrapbook. The purest expression of warm cream paper, soft sepia borders, and terracotta accents.
3. **Dark Mode (`[data-theme="dark"]`):** Muted Aubergine and Charcoal Studio. Zero neon or cyberpunk colors. Uses deep charcoal slate (`#1E1E1E`), quiet aubergine surfaces (`#26232B`), and luminous pastel text (`#F2B6B8`, `#9FD2DC`, `#B7DDD0`, `#D6C1E8`) with WCAG AA compliance.

### 04.04 Typography Hierarchy
- **Display Headings (`font-display`):** `Playfair_Display` for page titles, chapter introductions, and prominent numerical milestones.
- **Body & UI Elements (`font-sans`):** `Plus_Jakarta_Sans` for body paragraphs, buttons, navigation labels, and interactive cards.
- **Metadata & Identifiers (`font-mono`):** `JetBrains_Mono` for chapter tags (`CH. 01`), syllabus codes (`1.5.1-D1`), Big-O complexity, and timestamps.

---

## 05.00 TASK REVISION & PROGRESS DATA MODEL

### 05.01 6-State Color-Coded Status System
Every task, syllabus document, and topic item must map to one of six semantic states:

| Status Key | Meaning & Semantic Token | Light / Warm Surface | Dark Surface | Text / Indicator |
| :--- | :--- | :--- | :--- | :--- |
| `completed` | Marked revised by user (`--status-completed-*`) | Dusty Pink (`#F7CBCA`) | Tinted Rose (`rgba(247,203,202,0.16)`) | Deep Rose (`#8F3D54` / `#F2B6B8`) |
| `not-done` | Unrevised active topic (`--status-not-done-*`) | Soft Aqua (`#CFE7E9`) | Tinted Aqua (`rgba(153,205,216,0.16)`) | Slate Cyan (`#21555E` / `#9FD2DC`) |
| `incomplete` | To create / missing note (`--status-incomplete-*`) | Soft Peach (`#F3C3B2`) | Tinted Peach (`rgba(243,195,178,0.16)`) | Terracotta (`#6E3523` / `#F0BEA9`) |
| `in-progress` | In active study / linked shortcut (`--status-in-progress-*`) | Lavender (`#E6DAFA`) | Tinted Lavender (`rgba(214,193,232,0.17)`) | Rich Violet (`#482D6B` / `#D6C1E8`) |
| `pending` | Spaced recall queue item (`--status-pending-*`) | Butter Yellow (`#FFE39A`) | Tinted Gold (`rgba(255,227,154,0.16)`) | Deep Amber (`#5C4105` / `#FFE39A`) |
| `reviewed` | Verified / ready for recall (`--status-reviewed-*`) | Mint Sage (`#DAEBE3`) | Tinted Mint (`rgba(218,235,227,0.16)`) | Pine Forest (`#2F4032` / `#B7DDD0`) |

### 05.02 Canonical ID Binding & Anti-Double-Counting Invariant
1. **Canonical ID Principle:** When a topic appears as a shortcut (e.g. `2.1 Data Structures` shortcutting to `1.5 DS`), progress toggles MUST bind exclusively to the target node's `canonicalId`.
2. **Stat Integrity:** Global progress calculations in `Header.tsx` and `PartCard.tsx` compute progress strictly over canonical documents (`canonicalDocIds`). Shortcuts must NEVER artificially inflate total completion statistics.

### 05.03 Dual Storage Architecture: LocalStorage + Supabase Queue
1. **Primary Local Ledger:** Progress mutations write synchronously to `localStorage` under `rbm_revision_state_v1` and trigger `window.dispatchEvent(new Event("rbm-progress-updated"))` for cross-component and cross-tab synchronization.
2. **Background Cloud Sync:** Mutations simultaneously enqueue changes via `enqueueChange("user_revisions", canonicalId, updatedNode)` in `lib/supabase/sync.ts`. If offline, changes remain stored in the local queue and auto-flush upon reconnection.

---

## 06.00 COMPONENT ARCHITECTURE & CODING STANDARDS

### 06.01 Component Organization & Reuse
1. **Atomic & Domain Boundaries:** Keep domain components inside their respective subfolders (`components/boards/`, `components/perfect-revision/`, `components/ds-arena/`, etc.).
2. **No Duplicate Components:** Reuse existing shared components (`BreadcrumbNav.tsx`, `CopyButton.tsx`, `RichText.tsx`) rather than writing ad-hoc duplicates.
3. **Card Corner Radii:** All primary cards utilize `rounded-2xl` (16px) or `rounded-3xl` (24px) corners with clean 1px or 1.5px hairline borders.

### 06.02 Touch Ergonomics & Thumb Zones
1. **Touch Targets:** All interactive buttons, icon buttons, checkboxes, and tabs must satisfy a minimum height/width of 44px (with 48px preferred for bottom navigation and primary drawer actions).
2. **Touch Press Feedback:** Apply `.touch-press` or `active:scale-[0.985]` with `transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1)` for immediate tactile responsiveness.

### 06.03 Modals, Drawers & Scrims
1. **Backdrop Token:** Modal scrims must use `style={{ backgroundColor: "var(--backdrop-scrim)" }}` with `backdrop-blur-[3px]`, avoiding opaque black fills.
2. **Portal Rendering:** Complex dialogs (`CardEditorModal.tsx`, `QuizModal.tsx`) must render into `document.body` via `createPortal` to avoid CSS stacking-context clipping.

### 06.04 World Quick Search (WQS) & Immersive World Mode (IWM)
1. **Global Mode Exclusivity:** The World Quick Search launcher appears ONLY on the global application dashboard (outside all active Worlds).
2. **Immediate Transition:** Selecting a suggested or recent world directly engages the Immersive World Shell via `openWorld(worldId)`. All global headers, breadcrumbs, search launchers, and global navigation disappear completely.
3. **Dynamic Autocomplete Invariant:** World suggestions must NEVER be hardcoded. They are derived exclusively from `enabledDomains` in the Domain Registry (`domains/registry.ts`).
4. **Recent Searches Persistence:** Recent world selections persist across sessions in local storage (`rbm_recent_worlds_v1`), allowing fast 1-tap re-entry and individual deletion.

---

## 07.00 STATE MANAGEMENT & URL ROUTING

### 07.01 Deep-Linkable Shallow Query Routing
1. **URL Parameter Coordination:** Navigation state is synchronized with URL search params via `window.history.pushState` or `window.history.replaceState` in `app/page.tsx`:
   - `?tab=home|tree|flowchart|search`
   - `?board=core|dsa|tech`
   - `?section=overview|subject|tree|ds-flow|arena|flowchart`
   - `?subject=ds|oop|dbms|os|cn`
   - `?branch=<nodeId>`
   - `?doc=<nodeId>`
   - `?world=oop&screen=overview|concepts|documents|revision`
2. **Hardware Back Button Support:** Because state updates the browser history stack, Android hardware back buttons and mobile gesture back swipes naturally close drawers, exit sub-branches, or return home without refreshing or exiting the application.

---

## 08.00 SECURITY, AUTH & PERFORMANCE

### 08.01 Edge Passcode & Cryptographic Signing
1. **Passcode Protection:** Authenticated access is secured via a signed cookie (`rbm_auth` / `rbm_session`) validated in `proxy.ts`.
2. **Safe Crypto:** Use the standard Web Crypto API (`crypto.subtle.sign`, `crypto.subtle.digest`) for edge-runtime compatibility. Never import Node.js-only `crypto` modules into client or proxy code.

### 08.02 Supabase Client Isolation
1. **Browser Client Safety:** Supabase browser client initialization in `lib/supabase/client.ts` safely handles missing environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) by failing gracefully into offline local-storage mode.
2. **Never Expose Secrets:** Service role keys must NEVER be prefixed with `NEXT_PUBLIC_` and must only reside in server-side API routes.

---

## 09.00 TESTING, VALIDATION & DEFINITION OF DONE

### 09.01 Script-Based Validation Invariant
Before declaring any task complete, the coding agent MUST execute:
```bash
npm run validate        # Validates data/tree.json schema, canonical links, shortcuts, and fields
npm run validate:flows  # Validates content/flows/*.md syntax and node bindings
npm run validate:llm    # Validates LLM_REFERENCE documentation links, files, and manifest
npm run build           # Compiles Next.js with Turbopack, checks TypeScript and static generation
```

### 09.02 Definition of Done (DoD) Checklist
Every AI agent must ensure the following DoD criteria are met:
- [ ] **Mobile-First Verified:** Tested and confirmed fully functional on mobile portrait (360px–390px width) with zero horizontal overflow.
- [ ] **Ergonomics & Touch:** All interactive elements have $\ge 44\text{px}$ touch targets.
- [ ] **Semantic Tokens Only:** Zero hardcoded hex colors, `rgb()`, `text-white`, or `bg-white` classes in TSX/JSX code.
- [ ] **Three Themes Maintained:** Visual presentation verified across Light, Warm, and Dark modes.
- [ ] **Task Status Integrity:** Revisions bind to `canonicalId`; persistence survives page refreshes and tab switching.
- [ ] **LLM Reference Updated:** Whenever architecture, features, tokens, or rules change, corresponding documents in `LLM_REFERENCE/` and `manifest.json` are updated.
- [ ] **Clean Compilation:** `npm run build` exits with code 0.
- [ ] **Zero Regressions:** Existing features, domain worlds, and flowchart navigations remain operational.

### 09.03 Continuous LLM Reference Maintenance Rule (MANDATORY)
> **Mandatory Rule for All AI Coding Agents:**  
> Whenever you implement a significant feature, change architecture, modify design conventions, or alter application behaviour, you **MUST** evaluate and update the corresponding `LLM_REFERENCE` documents.  
> Do not finish a development task while leaving relevant project documentation outdated.  
> Before committing and pushing, validate both application changes and reference documentation.  
> The next AI agent must be able to understand the updated project without depending on previous conversation history.
