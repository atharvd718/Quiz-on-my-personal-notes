# 10_ARCHITECTURAL_DECISIONS.md — Architectural Decision Records (ADRs)

> **Context:** Formal records of architectural choices, technical tradeoffs, alternatives considered, and rationale across the Revision Brain Map platform.

---

## ADR-001: Next.js 16 App Router & Turbopack over Pages Router

- **Status:** Accepted & Enforced
- **Context:** The application requires fast client rendering, partial server-side pre-rendering (PPR), Edge proxy protection, and instantaneous hot-module replacement during development.
- **Decision:** Adopt Next.js 16 App Router (`app/` directory) with Turbopack and React 19.
- **Tradeoffs & Consequences:**
  - *Benefits:* First-class streaming, modern Suspense boundaries, Edge middleware compatibility, and zero-bundle server utilities.
  - *Constraints:* Must heed Next.js 16 breaking changes; must wrap `useSearchParams()` in `<Suspense>` boundaries; must avoid dynamic unbounded `fs` reads in API routes.

---

## ADR-002: Tailwind CSS v4 CSS-First Theming

- **Status:** Accepted & Enforced
- **Context:** Theming needs to support three distinct modes (Light, Warm, Dark) with instantaneous dataset switching (`document.documentElement.dataset.theme`) without flash of unstyled content or JS bundle bloat.
- **Decision:** Use Tailwind CSS v4 configured directly in [app/globals.css](file:///c:/Users/Atharv/Downloads/my%20projects%20and%20github%20repos/revision-brain-map/app/globals.css) via `@import "tailwindcss";` and `@theme inline`. No `tailwind.config.js` is used.
- **Tradeoffs & Consequences:**
  - *Benefits:* All tokens exist in native CSS variables; immediate theme switching via CSS cascade; zero JavaScript overhead for styling.
  - *Constraints:* Strict ban on hardcoded color classes (`text-white`, `bg-white`, `text-emerald-700`). All styles must reference semantic tokens (`bg-[var(--surface)]`).

---

## ADR-003: Local-First Storage with Offline Supabase Sync Queue

- **Status:** Accepted & Enforced
- **Context:** Students frequently revise on smartphones during daily transit, underground commutes, or spotty connectivity where cloud-dependent applications spin or fail.
- **Decision:** Implement a **Local-First** architecture. Progress updates write synchronously to `localStorage` (`rbm_revision_state_v1`), giving 0ms UI feedback. Simultaneously, mutations enqueue into `rbm_sync_queue_v1` and flush asynchronously to Supabase when online.
- **Tradeoffs & Consequences:**
  - *Benefits:* Immediate UI response, full offline capability, zero cloud subscription hard lock-in.
  - *Constraints:* Must handle offline queue flushes, conflict resolution, and graceful degradation if Supabase credentials are not provided.

---

## ADR-004: Strict Separation of Static Syllabus Data from User Progress

- **Status:** Accepted & Enforced
- **Context:** If user progress (`revised: true`, timestamps, personal notes) were saved directly into `data/tree.json`, every progress toggle would dirty the Git working directory and cause merge conflicts.
- **Decision:** Keep `data/tree.json` strictly read-only and static. All user mutations live strictly in client storage (`localStorage` and Supabase `user_revisions` table).
- **Tradeoffs & Consequences:**
  - *Benefits:* Clean Git status; syllabus updates can be pulled from upstream without overwriting personal study records; multi-device sync is possible.
  - *Constraints:* Progress calculation requires joining the static tree with client progress state in memory (`useRevisionState.ts`).

---

## ADR-005: Canonical ID Resolution & Anti-Double-Counting for Shortcuts

- **Status:** Accepted & Enforced
- **Context:** Certain topics naturally fit into multiple syllabus categories (e.g. `2.1 Data Structures` under DSA shortcuts to `1.5 Data Structures` under Core Fundamentals). Toggling a shortcut could artificially double the user's completion statistics.
- **Decision:** Shortcuts store a `targetId` pointing to the canonical node. Progress mutations resolve strictly to `targetNode.canonicalId`. Global progress ratios count only canonical document IDs (`canonicalDocIds`).
- **Tradeoffs & Consequences:**
  - *Benefits:* Students can explore the syllabus through multiple logical paths while maintaining 100% mathematical integrity in progress tracking.
  - *Constraints:* Tree traversal helpers (`lib/tree-helpers.ts`) must index both canonical nodes and shortcuts.

---

## ADR-006: Edge Passcode Authentication via Web Crypto HMAC-SHA256

- **Status:** Accepted & Enforced
- **Context:** The dashboard is a personal placement preparation tool that needs privacy protection against unauthorized access without the heavy overhead of third-party OAuth providers, user registration flows, or database lookups for session validation.
- **Decision:** Implement single-passcode Edge middleware in `proxy.ts`. Validating `APP_PASSCODE` sets an `HttpOnly` cookie (`rbm_session`) containing an HMAC-SHA256 signature generated via Web Crypto API.
- **Tradeoffs & Consequences:**
  - *Benefits:* Edge-compatible (runs on Vercel Edge with < 5ms latency); zero database queries on page navigation; 1-year persistent mobile session.
  - *Constraints:* Designed for single-user or small-team access; not a multi-tenant user identity provider.

---

## ADR-007: Domain Worlds Modular Architecture (`domains/*.domain.ts`)

- **Status:** Accepted & Enforced
- **Context:** Core subjects (OOP, DSA, OS, DBMS) need specialized sub-views, dedicated flowcharts, and custom navigation that would clutter the root navigation bar if built monolithically.
- **Decision:** Create modular Domain Worlds discovered dynamically via Turbopack (`import.meta.glob("./*.domain.ts")`). Each world specifies its title, accent token, navigation items, concepts, and markdown flow sources, rendered inside a shared `DomainWorldShell.tsx`.
- **Tradeoffs & Consequences:**
  - *Benefits:* Adding a new subject world requires only adding a `domains/<id>.domain.ts` config file and a `content/flows/<id>.md` markdown specification; zero modifications to the root router.
  - *Constraints:* Worlds must conform strictly to `DomainDefinition` in `domains/types.ts` and use exactly 4 mobile bottom nav items.

---

## ADR-008: React Flow + Dagre Automatic Layout for Knowledge Maps

- **Status:** Accepted & Enforced
- **Context:** Handcrafting $(x, y)$ pixel coordinates for 81+ relational syllabus nodes across multiple views is error-prone and unmaintainable.
- **Decision:** Use `@xyflow/react` integrated with `@dagrejs/dagre` graph layout engine to compute hierarchical DAG layouts automatically.
- **Tradeoffs & Consequences:**
  - *Benefits:* Adding or reordering topics in `data/tree.json` automatically re-layouts the flowchart; supports instant switching between Top-to-Bottom (`TB`) and Left-to-Right (`LR`) orientations.
  - *Constraints:* Must provide a pan-lock control on mobile devices so user swipe gestures do not get trapped in the canvas.

---

## ADR-009: Web Speech API for Active Recall Voice Dictation

- **Status:** Accepted & Enforced
- **Context:** In the DS Memory Arena, typing lengthy algorithmic explanations on a mobile keyboard is slow and creates friction during active recall practice.
- **Decision:** Integrate the native browser Web Speech API (`webkitSpeechRecognition`) via `useVoiceRecognition.ts`.
- **Tradeoffs & Consequences:**
  - *Benefits:* 100% free, zero external API keys required, immediate real-time transcription directly on device.
  - *Constraints:* Best supported on WebKit/Blink (mobile Chrome and Safari); non-supported desktop browsers gracefully fall back to standard text input.

---

## ADR-010: Matte Manga Collage × Editorial Scrapbook Aesthetic Evolution

- **Status:** Accepted & Enforced
- **Context:** Initial design iterations used a stark, high-contrast dark palette that caused visual fatigue during multi-hour revision sessions.
- **Decision:** Evolve the visual design into a tactile "Matte Manga Collage × Editorial Scrapbook" aesthetic with 3 WCAG AA themes (Light, Warm, Dark) adhering to the 60-25-10-5 color distribution rule.
- **Tradeoffs & Consequences:**
  - *Benefits:* Low eye strain, tactile physical paper feel, clear semantic part identities, zero neon glare in dark mode.
  - *Constraints:* Requires disciplined adherence to semantic tokens and zero hardcoded colors in all UI components.

---

## ADR-011: Integrated In-App LLM Reference Center & One-Click Context Engine

- **Status:** Accepted & Enforced
- **Context:** When working across different AI coding agents (ChatGPT, Claude, Gemini, Antigravity, Cursor), the user previously had to manually re-explain project architecture, design tokens, and development constraints repeatedly.
- **Decision:** Build an integrated LLM Reference Management System inside the application with:
  1. A dedicated UI view (`tab=reference`) in `LLMReferenceCenter.tsx` with a prominent **COPY ALL LLM CONTEXT** button.
  2. A server-side compiler (`lib/llm-reference/bundle.ts`) that bundles all 16 knowledge documents into a structured Markdown document.
  3. An automated 30-point validation engine (`lib/llm-reference/validate.ts`) and Git synchronization bridge (`lib/llm-reference/git.ts`).
  4. An enforced agent development rule in `AGENTS.md` (Rule 09.03) requiring agents to keep references updated whenever code changes.
- **Tradeoffs & Consequences:**
  - *Benefits:* Any incoming AI agent can receive complete, 100% accurate project context with a single click; prevents hallucination and architectural drift.
  - *Constraints:* Must ensure compilation never silently truncates context; must provide downloadable `.md` alternative; must run pre-push validation before publishing.
