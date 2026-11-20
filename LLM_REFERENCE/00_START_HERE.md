# 00_START_HERE.md — Master Project Entry Point & Knowledge Manifest

> **PRIMARY DIRECTIVE FOR ALL AI AGENTS & LLMS:**  
> **"Read this entire reference library before making significant architectural or implementation recommendations. Do not assume missing information. Ask for clarification when necessary."**

---

## 1. Document Metadata

| Attribute | Details |
| :--- | :--- |
| **Document ID** | `LLM_REFERENCE/00_START_HERE.md` |
| **System Version** | `1.0.0` |
| **Date of Verification** | `15 November 2026` |
| **Author / Chief Architect** | Atharv |
| **Repository Root** | `c:\Users\Atharv\Downloads\my projects and github repos\revision-brain-map` |
| **Primary Framework** | Next.js 16.4.5 (App Router, Turbopack, React 19.3.0, Tailwind CSS v4) |
| **Target Role** | Autonomous AI Coding Agents (Google Antigravity, Claude Code, Cursor, Gemini, ChatGPT, Copilot) |

---

## 2. What This Repository Contains

This repository houses **Revision Brain Map** (also known as **DS Arena**), a high-retention, mobile-first computer science revision and active recall platform authored by **Atharv** for off-campus product company placement preparation.

Rather than acting as a passive encyclopedia or a generic syllabus viewer, this application is a high-speed cognitive workspace structured around:
1. **Hierarchical Syllabus Tree:** 81 nodes across 5 core parts (Core, DSA, Technical, Prompts, Master Trackers) defined strictly in [data/tree.json](file:///c:/Users/Atharv/Downloads/my%20projects%20and%20github%20repos/revision-brain-map/data/tree.json).
2. **Interactive Flowchart Mind Maps:** Relational Directed Acyclic Graphs auto-arranged using Dagre layout and `@xyflow/react`.
3. **2-Step Progressive Unfolding ("DS Active Perfect Revision"):** Cognitive flashcards that force mental retrieval of structural anchors and indexes before showing full code solutions.
4. **Active Recall Arena ("DS Memory Arena"):** A high-pressure, zero-hint testing gauntlet with speech-to-text dictation and real-time concept matching evaluators.
5. **Domain Worlds Architecture:** Modular subject environments (e.g. OOP World, DSA World) with dedicated navigation, concept loaders, and transition engines.
6. **Matte Manga Collage × Editorial Scrapbook Aesthetic:** A low-eye-strain, physical-paper design system featuring 3 WCAG AA themes (Light, Warm, Dark) with zero hardcoded colors.

---

## 3. What the Portable Reference Library Is

The `LLM_REFERENCE/` directory is a **self-contained, portable knowledge library**. It is designed so that the repository owner can hand this single folder to any external LLM or AI coding agent, giving the model complete context on:
- Product identity, philosophy, and learning methodology.
- Application architecture, data flow, and directory boundaries.
- Design tokens, aesthetic rules, and mobile ergonomics.
- Mandatory agent rules, execution phases, and verification gates.
- Architectural decisions, invariants, current status, known issues, and roadmap.

This folder contains **zero application source code** and **zero secrets or credentials**. It represents the authoritative conceptual brain of the project.

---

## 4. Reference Library Map & Reading Order

The library is organized in a strict logical sequence from 00 to 15. Follow the recommended reading paths based on your objective:

| Index | File Name | Primary Subject | Mandatory For |
| :---: | :--- | :--- | :--- |
| **00** | [00_START_HERE.md](00_START_HERE.md) | Entry point, reading paths, non-negotiable rules | **All agents** |
| **01** | [01_PROJECT_OVERVIEW.md](01_PROJECT_OVERVIEW.md) | Project identity, user profile, core feature matrix | **All agents** |
| **02** | [02_PRODUCT_VISION.md](02_PRODUCT_VISION.md) | Cognitive 3-layer unfold, Atharv's pedagogical scripts | Content & feature work |
| **03** | [03_APPLICATION_ARCHITECTURE.md](03_APPLICATION_ARCHITECTURE.md) | Next.js 16, React 19, Turbopack, route boundaries | Architecture & full-stack work |
| **04** | [04_DESIGN_SYSTEM.md](04_DESIGN_SYSTEM.md) | Matte Manga Collage aesthetic, color tokens, 3 themes | UI/UX & styling work |
| **05** | [05_MOBILE_FIRST_RESPONSIVE_RULES.md](05_MOBILE_FIRST_RESPONSIVE_RULES.md) | 9:16 portrait benchmark, touch targets, Thumb Zone | UI/UX & layout work |
| **06** | [06_FEATURES_AND_MODULES.md](06_FEATURES_AND_MODULES.md) | Detailed breakdown of each feature and subcomponent | Feature development |
| **07** | [07_DATA_AND_STATE_MANAGEMENT.md](07_DATA_AND_STATE_MANAGEMENT.md) | `tree.json` schema, localStorage, Supabase queue | Data & state work |
| **08** | [08_AGENT_RULES.md](08_AGENT_RULES.md) | Portable copy of `AGENTS.md` (Constitutional rules) | **All agents** |
| **09** | [09_ENGINE_WORKFLOW.md](09_ENGINE_WORKFLOW.md) | Portable copy of `ENGINE.md` (Sequential 7 phases) | **All agents** |
| **10** | [10_ARCHITECTURAL_DECISIONS.md](10_ARCHITECTURAL_DECISIONS.md) | Record of architectural tradeoffs and decisions | Architecture & refactoring |
| **11** | [11_CONSTRAINTS_AND_INVARIANTS.md](11_CONSTRAINTS_AND_INVARIANTS.md) | Non-negotiable system rules & boundaries | **All agents** |
| **12** | [12_CURRENT_PROJECT_STATUS.md](12_CURRENT_PROJECT_STATUS.md) | Real-time status, completed modules, data stats | Planning & verification |
| **13** | [13_ROADMAP_AND_PENDING_WORK.md](13_ROADMAP_AND_PENDING_WORK.md) | Prioritized backlog, future worlds, planned features | Project planning |
| **14** | [14_KNOWN_ISSUES.md](14_KNOWN_ISSUES.md) | SQA defect reports, limitations, workarounds | Debugging & QA |
| **15** | [15_CHANGELOG.md](15_CHANGELOG.md) | Historical record of updates and milestones | Auditing & history |

---

## 5. Tailored Reading Paths

### Path A: General Autonomous Coding Agent (Starting a Task)
1. Read [00_START_HERE.md](00_START_HERE.md) (this file).
2. Read [08_AGENT_RULES.md](08_AGENT_RULES.md) (mandatory constraints).
3. Read [09_ENGINE_WORKFLOW.md](09_ENGINE_WORKFLOW.md) (execution steps).
4. Read [11_CONSTRAINTS_AND_INVARIANTS.md](11_CONSTRAINTS_AND_INVARIANTS.md) (invariants to uphold).
5. Read the domain-specific doc for your task ([03](03_APPLICATION_ARCHITECTURE.md), [04](04_DESIGN_SYSTEM.md), [06](06_FEATURES_AND_MODULES.md), or [07](07_DATA_AND_STATE_MANAGEMENT.md)).

### Path B: UI / Frontend Styling Agent
1. Read [00_START_HERE.md](00_START_HERE.md).
2. Read [04_DESIGN_SYSTEM.md](04_DESIGN_SYSTEM.md) (60-25-10-5 rule, CSS variables, typography).
3. Read [05_MOBILE_FIRST_RESPONSIVE_RULES.md](05_MOBILE_FIRST_RESPONSIVE_RULES.md) (9:16 portrait, touch zones, drawer patterns).
4. Read [11_CONSTRAINTS_AND_INVARIANTS.md](11_CONSTRAINTS_AND_INVARIANTS.md) (zero hardcoded colors rule).

### Path C: Syllabus & Content Expansion Agent
1. Read [00_START_HERE.md](00_START_HERE.md).
2. Read [02_PRODUCT_VISION.md](02_PRODUCT_VISION.md) (Atharv's voice and pedagogical style).
3. Read [07_DATA_AND_STATE_MANAGEMENT.md](07_DATA_AND_STATE_MANAGEMENT.md) (`tree.json` and flow schemas).
4. Read Section 6 of this document regarding the Content Authoring Invariant.

---

## 6. Ten Non-Negotiable System Invariants

These ten rules must **NEVER** be violated under any circumstances:

1. **Mobile-First Primacy (9:16 Portrait):** Every UI feature must be designed, implemented, and verified on a vertical mobile smartphone viewport (360px–430px width) before larger screens.
2. **Zero Hardcoded Colors:** Never write raw `#hex`, `rgb()`, `text-white`, or `bg-white` in TSX/JSX. Every color must resolve through semantic CSS variables (e.g. `bg-[var(--surface)]`, `text-[var(--text)]`).
3. **Three Themes Maintained:** Every UI view must be verified and legible across Light, Warm, and Dark themes with WCAG AA contrast ($\ge 4.5:1$).
4. **Single Source of Truth for Tree Data:** Syllabus items live strictly in `data/tree.json`. Never duplicate syllabus hierarchy elsewhere.
5. **Isolation of User Progress:** User progress (`revised`, `lastRevisedAt`, `personalNote`) lives exclusively in client storage (`localStorage` and Supabase sync). **NEVER write progress into `tree.json`**.
6. **Canonical ID Binding & Anti-Double-Counting:** Shortcuts must bind progress toggles to their target node's `canonicalId`. Shortcuts must never artificially inflate completion counts.
7. **Thumb-Zone Ergonomics:** Interactive controls must have a touch target of at least 44px × 44px (prefer 48px on mobile action bars) and sit within the lower half of the viewport.
8. **Never Invent Revision Content:** If revision notes or code snippets are missing, output an honest empty state chip (e.g. `[TODO]` or "✍️ To be written by Atharv"). Never generate placeholder theory that claims to be Atharv's notes.
9. **Zero Horizontal Window Scroll:** Viewports must remain strictly within screen boundaries using `overflow-x: clip`. Long tables or code blocks must use local scrolling containers.
10. **Validation Before Completion:** Before completing any task, execute:
    ```bash
    npm run validate
    npm run validate:flows
    npm run build
    ```

---

## 7. Authoritative Files vs. Portable Reference Copies

To ensure seamless operation across different AI tools, the repository maintains two special root files:
- `AGENTS.md` in repository root $\rightarrow$ Authoritative master rulebook.
- `ENGINE.md` in repository root $\rightarrow$ Authoritative sequential execution engine.

In `LLM_REFERENCE/`, their exact counterparts are:
- `08_AGENT_RULES.md` $\rightarrow$ Complete portable reference copy of `AGENTS.md`.
- `09_ENGINE_WORKFLOW.md` $\rightarrow$ Complete portable reference copy of `ENGINE.md`.

> [!IMPORTANT]
> The root files must remain in the repository root for automatic discovery by local AI coding tools. If the root files are edited, the portable copies in `LLM_REFERENCE/` must be synchronized immediately.

---

## 8. How to Interpret Conflicts and Report Missing Context

- If a conflict appears between older documentation in `docs/` and the code in `app/globals.css` or `AGENTS.md`, **`AGENTS.md` and current code take precedence**. (Older docs from 13 Nov 2026 reflect an earlier stage before the Matte Manga Collage design system was adopted).
- If an architectural detail is not explicitly documented, do not guess. Inspect the source file, verify its behavior, and label any unverified assumptions clearly in your response.
- If you find a missing file or broken reference, report it immediately to Atharv.
