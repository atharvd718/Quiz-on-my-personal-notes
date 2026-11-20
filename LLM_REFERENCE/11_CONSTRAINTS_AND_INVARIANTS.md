# 11_CONSTRAINTS_AND_INVARIANTS.md — Constraints & Non-Negotiable Invariants

> **Context:** Complete catalog of architectural, styling, data integrity, security, and operational constraints that must never be bypassed by any coding agent or developer.

---

## 1. Architectural & Layout Invariants

### INV-01: Mobile-First 9:16 Portrait Benchmark
The primary benchmark for every layout, button, drawer, and card is a smartphone in portrait orientation (360px–430px width, e.g. 390 × 844). Mobile layouts must be built and tested first; tablet and desktop viewports are progressive enhancements.

### INV-02: Zero Horizontal Window Scroll
The application shell must never produce horizontal window scrolling. Root viewports enforce `overflow-x: clip`. Wide Markdown tables and code snippets must be wrapped in local scrolling containers (`.revision-content table`).

### INV-03: Thumb Zone & 44px Touch Targets
Primary interactive controls (bottom navigation tabs, drawer drag-handles, revised checkboxes, back-to-top triggers) must reside in the lower 50% of the mobile viewport. All clickable targets must measure at least **$44\text{px} \times 44\text{px}$** (with **$48\text{px}$** preferred on mobile action bars).

### INV-04: Bottom-Sheet Drawer Pattern
Desktop modal windows must adapt on mobile viewports into bottom-sheet drawers (`rounded-t-3xl`, max height `88dvh`, drag handle indicator, thumb-accessible CTA row).

---

## 2. Design System & Theming Invariants

### INV-05: Zero Hardcoded Colors
Never use hardcoded hex (`#ffffff`, `#000000`), RGB/RGBA, or Tailwind utility colors (`text-white`, `bg-white`, `bg-zinc-800`, `text-emerald-700`) in TSX/JSX. All colors must resolve through semantic CSS variables (e.g. `bg-[var(--surface)]`, `text-[var(--text)]`, `border-[var(--border)]`).

### INV-06: 60-25-10-5 Color Distribution
Every screen must respect the 60% neutral canvas, 25% pastel surfaces, 10% expressive accents, and 5% structural anchors ratio.

### INV-07: Three Themes Maintained with WCAG AA Compliance
Visual contrast must satisfy WCAG 2.2 AA standards ($\ge 4.5:1$ for normal text; $\ge 3:1$ for large text and UI boundaries) across all three themes:
1. Light (`[data-theme="light"]`)
2. Warm (`[data-theme="warm"]`)
3. Dark (`[data-theme="dark"]`)

### INV-08: Zero-Neon in Dark Mode
Dark mode must use quiet charcoal slate (`#1E1E1E`), muted aubergine (`#26232B`), and luminous pastel text (`#F2B6B8`, `#9FD2DC`, `#B7DDD0`, `#D6C1E8`). Blinding neon or cyberpunk color accents are strictly forbidden.

### INV-09: Motion Accessibility
The system must strictly honor `prefers-reduced-motion: reduce`. When reduced motion is requested, all CSS animations (`.animate-fade-in`, `.animate-slide-up`, `.world-screen-enter`, `.world-transition`) must disable translation transforms and execute instantly.

---

## 3. Data Integrity & Persistence Invariants

### INV-10: Single Source of Truth for Syllabus
All syllabus hierarchy, codes, problem trackers, and folder structures live strictly in `data/tree.json` and must satisfy `TreeNodeSchema` in `lib/schema.ts`.

### INV-11: Isolation of User Progress State
User progress (`revised`, `lastRevisedAt`, `personalNote`, `updatedAt`) lives exclusively in client storage (`localStorage` key `rbm_revision_state_v1` and Supabase sync). **User progress must NEVER be written into `data/tree.json`**.

### INV-12: Canonical ID Binding & Anti-Double-Counting
Shortcuts must bind progress toggles to their target node's `canonicalId`. Global completion statistics must be calculated strictly across canonical document IDs (`canonicalDocIds`). Shortcuts must never artificially inflate completion counts.

### INV-13: 6-State Task Status Mapping
All progress-related badges, cards, and checkboxes must map to one of six semantic states: `completed`, `not-done`, `incomplete`, `in-progress`, `pending`, `reviewed`.

---

## 4. Content & Authorial Invariants

### INV-14: Authorial Integrity Mandate
AI Coding Agents must **NEVER invent Atharv's personalized revision content**. If a document or note has not been written yet, render a clean empty state chip (e.g. `[TODO]`, `"✍️ To be written by Atharv"`, or a dashed planned node). Never fabricate generic textbook summaries claiming to be Atharv's notes.

### INV-15: Canonical Pedagogical Anchors
Atharv's core teaching anchors must be preserved verbatim in educational modules:
- DS-01: `string name = "Atharv";` (4 parts + semicolon; 1LL integer overflow prevention).
- DS-02: Time complexity definition (*shape of N vs number of steps*), $N = 10$ sequence rhythm trick (`1 – 3 – 10 – 30 – 100 – 1000 – 1024 – 3.6M`).
- DS-03: The 6 Universal Operations Decoder (Read, Visit, Add, Remove, Find, Arrange).

---

## 5. Framework & Security Invariants

### INV-16: Suspense Boundaries for `useSearchParams()`
Any client component calling `useSearchParams()` (including `app/page.tsx` and `app/login/page.tsx`) must be wrapped in a `<Suspense>` boundary in its parent layout or component shell to allow static prerendering of root HTML.

### INV-17: Scoped Filesystem Access
API routes must avoid unbounded `fs.readFileSync(path.join(process.cwd(), ...))` that causes whole-project static tracing. Scope filesystem queries to specific subdirectories (e.g., `path.join(process.cwd(), 'content', 'flows')`).

### INV-18: Edge Web Crypto Middleware
Route authentication in `proxy.ts` must use standard Web Crypto APIs (`crypto.subtle`). Never import Node.js-only `crypto` modules that break Edge runtimes.

### INV-19: Secret Isolation
Server-side secrets (`GEMINI_API_KEY`, `GROQ_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) must **NEVER** be prefixed with `NEXT_PUBLIC_` and must never be exposed to client browser bundles.

### INV-20: Domain World Navigation Structure
Every Domain World must provide **exactly 4** mobile navigation items (`overview`, `concepts`, `documents`, `revision`) to preserve the 4-column mobile bottom dock layout (`grid-cols-4`).

---

## 6. Procedural & Operational Invariants

### INV-21: Mandatory Validation Pipeline
Before declaring any coding task complete, the agent MUST run:
```bash
npm run validate        # Tree schema validation
npm run validate:flows  # Markdown flow validation
npm run build           # Next.js compilation & TypeScript check
```
All commands must exit with code 0.

### INV-22: Explicit Approval Before Commit/Push/Deploy
Never run `git commit`, `git push`, or deploy commands without Atharv's explicit, prior approval.

### INV-23: Honesty in Verification
An agent must NEVER report that a test or verification command was executed unless it was actually executed and observed in the command output.
