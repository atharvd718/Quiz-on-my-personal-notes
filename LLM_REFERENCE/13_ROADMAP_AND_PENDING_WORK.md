# 13_ROADMAP_AND_PENDING_WORK.md — Engineering Roadmap & Future Milestones

> **Context:** Prioritized technical backlog, planned Domain Worlds, upcoming feature improvements, and content expansion roadmap.

---

## 1. Roadmap Overview & Phasing

```
┌─────────────────────────┐     ┌─────────────────────────┐     ┌─────────────────────────┐
│   PHASE 1: NEAR-TERM    │     │   PHASE 2: WORLD EXP.   │     │  PHASE 3: POLISH & SYNC │
│ • DSA World Flow Wiring │────►│ • OS, DBMS, CN Worlds   │────►│ • Mobile Pan/Zoom Polish│
│ • Card Editor Reset Buf │     │ • Web & AI Concepts     │     │ • SM-2 Spaced Recall    │
│ • Atharv TODO Filling   │     │ • LeetCode Link Bridge  │     │ • Background PWA Sync   │
└─────────────────────────┘     └─────────────────────────┘     └─────────────────────────┘
```

---

## 2. Phase 1: Near-Term Enhancements (Immediate Backlog)

### 1.1 Complete Data Structures World (`domains/dsa.domain.ts`)
- **Current State:** `domains/dsa.domain.ts` is enabled as an overview stub.
- **Objective:** Connect `content/flows/data-structures.md` and tree nodes under `dsa` into `domains/dsa.domain.ts`.
- **Tasks:**
  - Define concept nodes for C++ Foundations (`1.5.1-D1`), Time Complexity (`1.5.1-D2`), and 6 Universal Operations (`1.5.1-D3`).
  - Add algorithmic pattern concepts (Two Pointers, Sliding Window, Fast & Slow Pointers).
  - Bind DS Memory Arena directly to the DSA World Revision screen.

### 1.2 Authoring Missing Notes (Atharv's Tier C Items)
- **Current State:** `content/flows/oop.md` contains 11 `[TODO]` markers awaiting personal notes.
- **Objective:** Support Atharv in drafting the missing personal analogies for Unit 1 and Unit 2 without inventing content.
- **Tasks:**
  - Add personalized tricks and exam tips to `OOP-03` (Actual Notes: Unit 1).
  - Complete index codes in `OOP-05` (Inheritance).
  - Populate planned node `OOP-00` (Link Registry).

### 1.3 Dedicated "Original Seed" vs. "Custom Edits" Buffer in Card Editor
- **Current State:** Edits in `CardEditorModal.tsx` directly overwrite the card entry in `rbm_perfect_revision_v1`.
- **Objective:** Add an explicit `"Reset to Atharv's Default"` button that restores the factory seed card from `data/perfect-revision.json` without wiping other customized cards.

---

## 3. Phase 2: Domain Worlds Rollout

Following the standardized procedure in `.agent/skills/domain-world-builder/SKILL.md`, roll out dedicated worlds for remaining computer science subjects:

| Priority | Domain World | Target Domain File | Target Flow File | Sources (`tree.json`) |
| :---: | :--- | :--- | :--- | :--- |
| **P1** | **Operating Systems** | `domains/os.domain.ts` | `content/flows/os.md` | `core-os` (Processes, Threads, Memory, Locks) |
| **P2** | **DBMS & SQL** | `domains/dbms.domain.ts` | `content/flows/dbms.md` | `core-dbms` (Transactions, ACID, Indexing, SQL) |
| **P3** | **Computer Networks** | `domains/cn.domain.ts` | `content/flows/cn.md` | `core-cn` (OSI, TCP/IP, DNS, Sockets, HTTP) |
| **P4** | **Web Development** | `domains/web.domain.ts` | `content/flows/web.md` | `tech-web` (Frontend, Backend, APIs) |
| **P5** | **AI / Machine Learning**| `domains/ai.domain.ts` | `content/flows/ai.md` | `tech-ai` (Math, ML models, LLM architectures) |

*Rule:* Each new world must be preceded by Atharv's creation of the corresponding `content/flows/<id>.md` markdown specification.

---

## 4. Phase 3: Ergonomics & Mobile Polish

### 4.1 Flowchart Touch Gesture Damping
- Fine-tune touch gesture sensitivity in `@xyflow/react` to prevent accidental zooming during fast one-handed swipe navigation.
- Ensure the pan-lock toggle button remains prominent and high-contrast in mobile viewports.

### 4.2 SuperMemo SM-2 Interval Calculation
- Upgrade `ReviseTodayQueue.tsx` from simple oldest-revised ordering to a modified SM-2 spaced repetition algorithm that calculates optimal recall intervals (1 day, 3 days, 7 days, 14 days, 30 days) based on DS Memory Arena scores.

### 4.3 Background PWA Sync
- Register Background Sync API in `public/sw.js` (where supported by Android Chrome) so that offline mutations recorded in `rbm_sync_queue_v1` flush automatically even if the tab is closed before re-establishing a network connection.

---

## 5. Phase 4: Long-Term Horizons

- **Revision Analytics Dashboard:** Visual heatmaps showing daily recall consistency and topic mastery percentages.
- **Offline PDF/Markdown Cheat-Sheet Exporter:** 1-click generator compiling Atharv's personal notes into a pocket-sized revision cheat-sheet for interview day.
- **Direct LeetCode Integration:** Status sync tracking solved LeetCode problems linked to syllabus nodes (`2.2.2.1-P1`).
