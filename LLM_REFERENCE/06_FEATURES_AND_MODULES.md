# 06_FEATURES_AND_MODULES.md — Functional Modules & Component Catalog

> **Context:** Exhaustive inventory of user-facing features, component breakdown, interactive behaviors, and functional capabilities across Revision Brain Map.

---

## 1. Master Dashboard (`view === "home"`)

The application landing screen provides high-level orientation, daily spaced repetition, and quick entry into syllabus domains:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        MASTER DASHBOARD                                │
│                                                                        │
│  [ MasterTrackerCard ]         [ WorldQuickSearch ]                    │
│  • Total Progress: 12/48 (25%) • Fast jump to OOP, DSA, Web Dev, etc. │
│  • Streak Counter              • Recent Worlds 1-tap re-entry          │
│                                                                        │
│  [ PartCards Grid ]                                                    │
│  • Part 1: Core Fundamentals (OOP, OS, DBMS, Networks)                 │
│  • Part 2: Data Structures & Algorithms (Patterns, Flow, Arena)        │
│  • Part 3: Technical Skills (Web Dev, AI/ML, Cloud)                    │
│  • Part 4: Behavioral & AI Prompts                                     │
│                                                                        │
│  [ ReviseTodayQueue ]                                                  │
│  • Spaced Repetition Queue (Unrevised & Oldest Revised Topics)         │
│  • Direct 1-tap launch into Drill-Down Tree or Drawer                  │
└────────────────────────────────────────────────────────────────────────┘
```

### Components:
- **`MasterTrackerCard.tsx`:** Aggregates revised canonical document count against total canonical documents (preventing shortcut inflation). Displays circular milestone progress and active revision streak.
- **`PartCard.tsx`:** Renders tactile cards for each of the 4 syllabus parts, displaying chapter count, document count, and color-coded progress bars.
- **`ReviseTodayQueue.tsx`:** Surfaces topics prioritized by spaced repetition rules (unrevised items first, followed by items revised furthest in the past).
- **`WorldQuickSearch.tsx`:** Instant launcher allowing 1-tap jump into Immersive World Mode for enabled domains, persisting recent selections in `rbm_recent_worlds_v1`.

---

## 2. Hierarchical Syllabus Drill-Down (`view === "tree"`)

A zero-lag, hierarchical syllabus navigator optimized for one-handed thumb drill-down:

### Components & Mechanics:
- **`BranchView.tsx`:** Main container rendering the active level of the syllabus tree.
- **`NodeListItem.tsx`:** Individual syllabus row satisfying the $\ge 44\text{px}$ touch target requirement. Displays hierarchical code (`1.5.1-D1`), document title, status chip (`EXISTS`, `TO_CREATE`, `SHORTCUT`), and action buttons.
- **`BreadcrumbNav.tsx`:** Sticky breadcrumb bar showing full ancestry path (e.g., `Home > Core > 1.1 OOP > 1.1.1-D1`). Tapping any ancestor returns immediately to that branch level without full page reloads.
- **`NodeDetailDrawer.tsx`:** Slide-out drawer displaying full topic notes, Google Drive launch triggers, prerequisites (`related`), and a personal notes textarea.

---

## 3. Interactive Flowchart Mind Map (`view === "flowchart"`)

A high-visibility visual graph diagram powered by `@xyflow/react` and `@dagrejs/dagre` for understanding relational dependencies across topics:

```
┌────────────────────────────────────────────────────────────────────────┐
│                      FLOWCHART CANVAS (React Flow)                     │
│                                                                        │
│  [ Mode Switcher ]  [ Orientation: ↕ TB / ↔ LR ]  [ 🔒 Pan-Lock ]      │
│  Modes: Core (1) | DSA (2) | Technical (3) | Prompts (4) | Master Map  │
│                                                                        │
│      [ Node 1.1 OOP ] ───────► [ Node 1.5 Data Structures ]            │
│             │                               │                          │
│             ▼                               ▼                          │
│      [ OOP-01 Notes ]               [ 1.5.1-D1 Variables ]             │
│                                             │                          │
│                                             ▼                          │
│                                    [ 1.5.1-D2 Big-O ]                  │
│                                                                        │
│  • In-Canvas Branch Collapse: "[+ 4 items]"                            │
│  • MiniMap & Zoom Controls                                             │
└────────────────────────────────────────────────────────────────────────┘
```

### Components & Key Features:
- **`FlowchartView.tsx`:** Master canvas orchestrating Dagre layout calculation and node relationships.
- **`CustomTreeNode.tsx`:** Custom React Flow node rendering status chips, difficulty badges, and touch-friendly expansion buttons.
- **5 Flowchart Modes:** Specialized views for Part 1 (Core), Part 2 (DSA), Part 3 (Tech), Part 4 (Prompts), and Master Overview.
- **Orientation Switcher:** Instant toggle between Top-to-Bottom (`TB`) and Left-to-Right (`LR`) layouts.
- **Pan-Lock Control:** Crucial for mobile viewports—locks canvas panning so users can scroll past the diagram without getting trapped inside the canvas gesture boundaries.

---

## 4. DS Active Perfect Revision (`view === "perfect"`)

A progressive two-step unfolding study system designed to eliminate passive reading:

```
┌────────────────────────────────────────────────────────────────────────┐
│                    DS ACTIVE PERFECT REVISION CARD                     │
│                                                                        │
│  [ STEP 0: FOLDED CARD ]                                               │
│  • Title: 1.5.1-D1 Variable Declaration & Memory Lifecycle             │
│  • Status: Revised (Dusty Pink) | Est. Time: 4 mins                    │
│  • CTA: "Unfold Step 1: Mental Anchor"                                 │
│                                                                        │
│  ▼ (Tapped)                                                            │
│                                                                        │
│  [ STEP 1: MENTAL ANCHOR & STRUCTURAL INDEX ]                          │
│  • Core Anchor: "string name = 'Atharv'; (4 parts + semicolon)"        │
│  • Index Checklist: [ ] Declaration vs Init  [ ] 1LL Overflow Trap    │
│  • CTA: "Unfold Step 2: Implementation & Challenge"                    │
│                                                                        │
│  ▼ (Tapped)                                                            │
│                                                                        │
│  [ STEP 2: FULL IMPLEMENTATION & CODE ]                                │
│  • Complete code walkthrough, compiler speed table                     │
│  • Self-Test Challenge button (Opens QuizModal)                        │
└────────────────────────────────────────────────────────────────────────┘
```

### Components:
- **`PerfectRevisionView.tsx`:** Subject switcher tab strip (OOP, DS, DBMS, OS, CN) and card list container.
- **`UnfoldCardView.tsx`:** Accordion card with smooth transitions across Steps 0, 1, and 2.
- **`CardEditorModal.tsx`:** In-place editor allowing Atharv to customize context and index items directly in the browser (saved to `localStorage` and synced to Supabase).
- **`QuizModal.tsx`:** Modal rendering active-recall questions, rendered into `document.body` via `createPortal`.

---

## 5. DS Memory Arena (`view === "arena"`)

A high-pressure active recall testing engine that evaluates long-term retention without hints:

### Screen Mechanics:
1. **Screen 1 (Start & Select):** Displays the 6 registered foundation modules (Variable Lifecycle, Time Complexity, Universal Operations, etc.). The user selects target documents and launches the gauntlet.
2. **Screen 2 (High-Level Inventory Recall):** Blind count and name matching. Users must name the registered documents from memory without looking at notes.
3. **Screen 3 (Deep Document Recall):** 6 sequential rounds presenting specific conceptual recall challenges.
   - Includes **Speech-to-Text Voice Dictation** via `useVoiceRecognition.ts` (Web Speech API).
   - Real-time transcript preview with instant clear and retry actions.
4. **Screen 4 (Score & Performance Report):**
   - Evaluated by `arena-evaluator.ts` using algorithmic keyword concept matching.
   - Outputs objective accuracy score, identified conceptual gaps, and recommended revision topics.

---

## 6. Domain Worlds Architecture (`components/worlds/`)

Domain Worlds are self-contained, immersive subject spaces designed for deep study:

- **`DomainWorldShell.tsx`:** Reusable outer shell providing:
  - Sticky breadcrumb header (`Home > Core > OOP > Concepts`).
  - Desktop left side rail navigation.
  - Mobile sticky bottom navigation dock (strictly 4 items: Overview, Concepts, Documents, Revision).
  - Back-to-top floating button and smooth screen transitions.
- **`OopWorld.tsx`:** Reference implementation of a Domain World renderer. Provides tabbed views for OOP overview, concepts drill-down (`classes-objects`, `constructors`, `inheritance`, `polymorphism`), document registries, and quick revision.
- **`FlowLibrary.tsx`:** Renders markdown flow charts and documentation plans.

---

## 7. Search & Discovery Modules

- **`SearchModal.tsx`:** Global fast-search dialog opened via `Cmd/Ctrl + K` or the search header button. Performs instant title, code, and tag matching across all 81 syllabus nodes.
- **`WorldQuickSearch.tsx`:** Dashboard launcher with auto-complete derived dynamically from `enabledDomains` in `domains/registry.ts`. Persists recent searches in `localStorage` (`rbm_recent_worlds_v1`).

---

## 8. Authentication & Synchronization

- **`app/login/page.tsx`:** Clean, distraction-free passcode entry form with visual tactile keypad feedback.
- **`components/layout/SyncModal.tsx`:** Cloud backup and sync manager showing:
  - Online / offline network status indicator.
  - Pending offline mutation count in `rbm_sync_queue_v1`.
  - Manual 1-click JSON Export & Import backup buttons.
  - Manual "Sync Now" trigger to flush the local queue to Supabase.

---

## 9. LLM Reference Center & One-Click Context Engine (`view === "reference"`)

A fully integrated project knowledge management center that maintains an authoritative, continuously synchronized technical memory for autonomous AI coding agents:

### Components & Subsystems:
- **`LLMReferenceCenter.tsx`:** Master responsive interface displaying document inventory (16 verified documents), real-time validation health, context byte size (~146 KB / ~40k tokens), and GitHub synchronization state.
- **`CopyContextModal.tsx`:** Fallback and preview dialog mounted via `createPortal` with zero-loss text selection and instant file download triggers.
- **`lib/llm-reference/bundle.ts`:** Automated context compilation engine. Combines all 16 reference documents into a structured master Markdown document with table of contents, document boundary markers, and mandatory incoming agent instructions.
- **`lib/llm-reference/validate.ts`:** 30-point reference validation engine checking file existence, content bounds, internal link integrity, root rulebook synchronization (`AGENTS.md` & `ENGINE.md`), and core implementation dependencies.
- **`lib/llm-reference/git.ts`:** Safe Git synchronization bridge providing branch detection, commit logging, pre-push validation gating, and automated remote publishing.

### Key Actions:
1. **ONE-CLICK COPY ALL CONTEXT:** Compiles all 16 knowledge documents into clipboard memory with 0ms delay.
2. **Export Master Bundle:** Directly downloads `REVISION_BRAIN_MAP_LLM_CONTEXT.md` for large-context offline sharing.
3. **Run Validation:** Executes the 30-check automated validation suite and surfaces defects in real time.
4. **Sync References:** Refreshes manifest timestamps and synchronizes portable rulebook copies.
5. **Sync & Push to GitHub:** Runs validation, stages reference changes, commits with meaningful metadata, and pushes to `origin/master`.

---

## 10. PWA Installation & Literal Download Suite

- **`PWAInstallButton.tsx`:** Universal installation and download control surfaced in the global header and `SyncModal.tsx`. Provides:
  - **1-Click Native PWA Install:** Directly triggers browser native install prompt (`beforeinstallprompt`) on Chrome, Edge, and Android (WebAPK package download).
  - **Literal Windows Desktop App Launcher (`.cmd`):** Generates and downloads a dedicated script launching Revision Brain Map in standalone application window mode (using Chrome or Edge `--app` flags) without browser tabs or address bar.
  - **Desktop Internet Shortcut (`.url`):** Generates and downloads a standard desktop `.url` shortcut with favicon icon.
  - **Offline Single-File Study Companion (`.html`):** Downloads a self-contained offline emergency guide.
  - **Mobile Platform-Aware Guidance:** Detects Android vs. iOS Safari vs. Windows PC and surfaces tailored installation instructions.
- **`hooks/usePWAInstall.ts`:** React hook supporting early `beforeinstallprompt` capture, standalone window state (`display-mode: standalone`), and OS platform detection (Windows, Android, iOS, macOS).
- **`lib/pwa-download.ts`:** Client-side blob generation utilities for instant, zero-latency desktop file downloads.
- **`public/sw.js` (`rbm-cache-v4`):** Resilient Service Worker caching with `Promise.allSettled` to prevent single asset 404s from aborting SW installation, Network-First navigation with offline fallback, and Stale-While-Revalidate static asset caching.
- **`public/manifest.json`:** Comprehensive PWA manifest featuring 192px/512px icons, maskable icons, wide and narrow screenshots (`public/screenshots/`), and app shortcuts.
