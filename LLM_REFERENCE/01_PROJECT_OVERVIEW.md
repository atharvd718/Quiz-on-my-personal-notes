# 01_PROJECT_OVERVIEW.md — Executive Summary & Project Overview

> **Context:** High-level project summary, target user profile, pedagogical principles, and system feature matrix for the Revision Brain Map platform.

---

## 1. Project Identity & Purpose

| Attribute | Specification |
| :--- | :--- |
| **Project Name** | **Revision Brain Map** (internally configured and titled **DS Arena**) |
| **Owner & Author** | **Atharv** (Computer Science & Engineering) |
| **Primary Goal** | High-retention placement preparation for off-campus Tier-1 product companies |
| **Target Audience** | Atharv himself (and other serious CS placement candidates studying algorithms, systems, and core subjects) |
| **Core Mantra** | *Concept $\rightarrow$ Pattern $\rightarrow$ Trigger $\rightarrow$ Practice* (Active retrieval over passive consumption) |
| **Primary Interaction Medium** | Modern smartphone in portrait orientation (9:16 aspect ratio, one-handed thumb navigation) |

---

## 2. Executive Summary

Traditional placement preparation materials suffer from three fundamental flaws:
1. **Passive Information Bloat:** Massive 1,000-page textbooks, lengthy YouTube playlists, and endless bulleted lists cause illusion-of-competence without real retrieval speed.
2. **Context Switching & Disorganization:** Notes, Google Drive links, LeetCode problem trackers, and handwritten cheat sheets are scattered across disparate tools.
3. **Desktop-Biased UX:** Most coding dashboards are designed exclusively for large monitors, making mobile review during transit, between lectures, or before bed clunky and frustrating.

**Revision Brain Map** solves these problems by providing a unified, low-eye-strain, mobile-first progressive learning environment. It integrates hierarchical syllabus navigation, relational visual mind maps, cognitive two-step flashcard unfolding, and a voice-enabled active recall gauntlet into a single, cohesive PWA.

---

## 3. Core Architectural Pillars

```
+---------------------------------------------------------------------------------------------------+
|                                      REVISION BRAIN MAP                                           |
|                                                                                                   |
|  [ 1. Structured Knowledge ]       [ 2. Progressive Cognitive ]        [ 3. High-Pressure Recall ]|
|  - Dashboard (Stats & Heatmap)     - DS Active Perfect Revision        - DS Memory Arena          |
|  - Drill-down Tree (81 Nodes)        * 2-Step Unfold System              * High-Level Inventory   |
|  - Interactive Flowcharts            * Mental Anchor & Index             * Blind Recall Gauntlet  |
|    (@xyflow/react DAG)               * Full Code & Self-Test             * Voice Dictation & STT  |
|  - Domain Worlds (OOP, DSA, etc.)    * In-Place Card Customizer          * Concept Match Scoring  |
+---------------------------------------------------------------------------------------------------+
```

### Pillar 1: Structured Knowledge Navigation
- **Drill-down Tree:** A lightning-fast, zero-lag hierarchical browser with sticky breadcrumbs (`Core > 1.1 OOP > 1.1.1-D1`), 48px+ touch targets, and instant Google Drive launchers.
- **Interactive Flowcharts:** Visual Directed Acyclic Graphs (DAGs) powered by `@xyflow/react` and Dagre layout with 5 specialized flowchart modes (Core, DSA, Tech, Prompts, Master Map), collapsible branches (`[+ N items]`), and pan-lock controls.
- **Domain Worlds:** Immersive dedicated subject environments (such as **OOP World**) featuring localized tabs (Overview, Concepts, Documents, Revision), progress tracking, and custom renderers.

### Pillar 2: Progressive Cognitive Unfolding
- **DS Active Perfect Revision:** A two-step progressive study interface that eliminates passive reading:
  - **Step 0 (Folded):** Title, time estimate, status chip, and launch action.
  - **Step 1 (Mental Anchor):** The core conceptual hook, memory shortcut, and section index. Students are prompted to recall the details before advancing.
  - **Step 2 (Deep Dive):** Complete explanation, verified code snippets, and active self-test questions.

### Pillar 3: High-Pressure Active Retrieval
- **DS Memory Arena:** A zero-hint recall gauntlet that tests whether concepts have truly been committed to long-term memory.
- Includes blind inventory counting, multi-round document recall prompts, speech-to-text voice recognition (`useVoiceRecognition.ts`), and algorithmic keyword matching (`arena-evaluator.ts`) that scores accuracy objectively.

---

## 4. Key Feature Matrix

| Feature | Primary Component | Storage / Data Source | Mobile Ergonomics |
| :--- | :--- | :--- | :--- |
| **Master Dashboard** | `MasterTrackerCard`, `ReviseTodayQueue`, `PartCard` | `data/tree.json`, `localStorage` | Stacked cards, thumb-friendly actions |
| **Syllabus Drill-down** | `BranchView`, `NodeListItem`, `BreadcrumbNav` | `data/tree.json` (81 nodes) | Sticky breadcrumbs, $\ge 44\text{px}$ rows |
| **Interactive Flowcharts** | `FlowchartView`, `CustomTreeNode` | `data/tree.json` $\rightarrow$ React Flow | Pan-lock toggle, collapsible clusters |
| **2-Step Perfect Revision**| `PerfectRevisionView`, `UnfoldCardView` | `data/perfect-revision.json` | Smooth accordion unfold, in-place edit |
| **DS Memory Arena** | `DSMemoryArena`, `arena-evaluator.ts` | `lib/ds-registry.ts` | Native voice dictation, clean step wizard |
| **Domain Worlds** | `DomainWorldShell`, `OopWorld` | `domains/*.domain.ts`, `content/flows/` | 4-item bottom dock, full-screen shell |
| **World Quick Search** | `WorldQuickSearch`, `SearchModal` | `domains/registry.ts`, `data/tree.json` | Instant 1-tap transition, recent history |
| **LLM Reference Center** | `LLMReferenceCenter`, `CopyContextModal` | `LLM_REFERENCE/`, `lib/llm-reference/` | 1-click context copy, live validator, Git push |
| **Cloud Synchronization** | `SyncModal`, `lib/supabase/sync.ts` | `localStorage` + Supabase queue | Offline badge, auto-reconnect flush |
| **Edge Passcode Auth** | `proxy.ts`, `app/login/page.tsx` | Signed cookie (`rbm_session`) | 1-year persistent session, clean login |

---

## 5. Technology Stack Summary

- **Core Framework:** Next.js 16.4.5 (App Router, Turbopack, React 19.3.0, TypeScript 5.8.2).
- **Styling Engine:** Tailwind CSS v4 (`@import "tailwindcss";` in `app/globals.css`, no `tailwind.config.js`).
- **Graph Visualization:** `@xyflow/react` v12.12.1, `@dagrejs/dagre` v3.1.3.
- **Icons:** `lucide-react` v1.70.0.
- **Validation:** `zod` v4.6.7 (schema definition in `lib/schema.ts`).
- **Cloud Database:** `@supabase/supabase-js` v2.119.0 (with local-first offline queue).
- **Audio / Voice:** Web Speech API (`webkitSpeechRecognition` with fallback).
- **Security:** Next.js Edge proxy middleware (`proxy.ts`) with Web Crypto HMAC-SHA256 tokens.

---

## 6. High-Level Directory Map

```
revision-brain-map/
├── app/                  # Next.js App Router (pages, layout, API routes, middleware)
├── components/           # React UI components partitioned by domain
│   ├── boards/           # Subject overview grids and chapter cards
│   ├── detail/           # Slide-out node drawer (NodeDetailDrawer)
│   ├── ds-arena/         # Active recall engine, voice dictation, and scoring
│   ├── ds-flow/          # Foundation flowcharts and topic cards
│   ├── flowchart/        # React Flow graph canvas and custom nodes
│   ├── home/             # Dashboard widgets, master progress, revise queue
│   ├── layout/           # Sticky header, theme controls, sync modal
│   ├── navigation/       # Top navigation bar, mobile bottom dock
│   ├── perfect-revision/ # 2-step unfolding cards and modal editors
│   ├── revision-plan/    # RichText and markdown renderers
│   ├── search/           # Global search and World Quick Search
│   ├── tree/             # Syllabus drill-down and breadcrumb bars
│   └── worlds/           # Domain world shell and world renderers
├── content/              # Markdown specifications
│   └── flows/            # Revision flow documents (e.g. oop.md, data-structures.md)
├── data/                 # Canonical data sources
│   ├── tree.json         # Master 81-node syllabus hierarchy
│   └── perfect-revision.json # Unfold cards seed data
├── domains/              # Domain world definitions and content loader
├── hooks/                # React state and auth hooks
├── lib/                  # Schemas, crypto, theme config, and Supabase client
├── public/               # Static assets, PWA manifest, and service worker
└── scripts/              # Automated validation and test suites
```

---

## 7. Cross-References

- For the underlying pedagogical principles and personalized voice, see [02_PRODUCT_VISION.md](02_PRODUCT_VISION.md).
- For the full Next.js 16 and React 19 architecture, see [03_APPLICATION_ARCHITECTURE.md](03_APPLICATION_ARCHITECTURE.md).
- For design tokens and aesthetic rules, see [04_DESIGN_SYSTEM.md](04_DESIGN_SYSTEM.md).
- For mobile layout guidelines, see [05_MOBILE_FIRST_RESPONSIVE_RULES.md](05_MOBILE_FIRST_RESPONSIVE_RULES.md).
