# 14_KNOWN_ISSUES.md — Forensic Defect Analysis, Limitations & Workarounds

> **Context:** Detailed forensic documentation of known bugs, platform edge cases, browser limitations, and technical workarounds.

---

## 1. Active Limitations & Technical Edge Cases

### ISSUE-01: React Flow Touch Gesture Collision on Mobile
- **Severity:** Medium (Ergonomic Friction)
- **Component:** `components/flowchart/FlowchartView.tsx` (`@xyflow/react`)
- **Symptoms:** When swiping vertically down a long mobile page, entering the interactive flowchart canvas can intercept the gesture as a canvas pan or pinch-zoom, temporarily trapping the user inside the diagram.
- **Root Cause:** Touch event listeners on `@xyflow/react` viewport container claim touch gestures by default.
- **Mitigation / Workaround:** A dedicated **Pan-Lock button (`🔒 / 🔓`)** was implemented in the floating controls bar. When locked, touch gestures pass through to the page scroll container, preventing accidental canvas traps.

---

### ISSUE-02: Card Editor Lacks Separate "Original Seed" vs. "Custom" Buffering
- **Severity:** Low (Feature Limitation)
- **Component:** `components/perfect-revision/CardEditorModal.tsx`
- **Symptoms:** Once a user edits a card in DS Active Perfect Revision, the customized card overwrites `rbm_perfect_revision_v1` in `localStorage`. There is no single-card "Revert to Default" button.
- **Root Cause:** Storage stores customized card objects directly by card ID without retaining the pristine factory seed copy in a separate namespace.
- **Mitigation / Workaround:** Users can restore all default cards by using the "Reset to Default Seeds" action in `SyncModal.tsx`, or manually re-importing `data/perfect-revision.json`. A per-card reset buffer is slated for Phase 1.3 of the roadmap.

---

### ISSUE-03: Web Speech API Browser Compatibility in DS Memory Arena
- **Severity:** Low (Platform Limitation)
- **Component:** `components/ds-arena/useVoiceRecognition.ts`
- **Symptoms:** The voice dictation microphone button is disabled or unavailable on Mozilla Firefox and certain Linux desktop browsers.
- **Root Cause:** The `webkitSpeechRecognition` interface is a proprietary Blink/WebKit extension not implemented natively in standard Gecko/Firefox desktop builds.
- **Mitigation / Workaround:** `useVoiceRecognition.ts` inspects `window.webkitSpeechRecognition || window.SpeechRecognition`. If unsupported, the voice button gracefully hides or disables, and the user can type answers into the text prompt with zero loss of evaluation functionality.

---

### ISSUE-04: Next.js Auto-Regenerated Header Block in `AGENTS.md`
- **Severity:** Low (Developer Workflow Friction)
- **Component:** `AGENTS.md` (root)
- **Symptoms:** Running `next dev` continuously re-injects the comment block `<!-- BEGIN:nextjs-agent-rules --> ... <!-- END:nextjs-agent-rules -->` at the top of `AGENTS.md`. If removed in a git commit, `next dev` recreates it as an unstaged modification.
- **Root Cause:** Next.js 16 internal development server executes `generate-agent-files.js` on startup to warn agents about framework breaking changes.
- **Mitigation / Workaround:** Never remove or fight this block in `AGENTS.md`. Committing it once into version control keeps the Git tree clean and satisfies Next.js's internal generator.

---

### ISSUE-05: Legacy Flow Format in `content/flows/data-structures.md`
- **Severity:** Low (Technical Debt)
- **Component:** `content/flows/data-structures.md` / `scripts/validate-flows.ts`
- **Symptoms:** Running `npm run validate:flows` outputs:  
  `– skipped data-structures.md (not the revision-plan format)`.
- **Root Cause:** `data-structures.md` was authored during an earlier phase using a custom markdown heading format before the standardized `oop.md` revision-plan schema was established.
- **Mitigation / Workaround:** The content loader reads `data-structures.md` cleanly for data extraction, but the file should be migrated to the new schema format before connecting it to `domains/dsa.domain.ts`.

---

## 2. Resolved Historical Defects (Archive)

### ISSUE-HIST-01: OOP Subject Tab in Perfect Revision Displayed Empty State
- **Resolved Date:** 13 November 2026
- **Symptoms:** Selecting "1) OOP" in `PerfectRevisionView.tsx` rendered an empty screen with "No cards found for OOP".
- **Forensic Diagnosis:** `data/perfect-revision.json` originally contained seed cards only for Data Structures (`subject_id: "ds"`). OOP topics existed only in `data/tree.json`.
- **Resolution:** Implemented the Domain World Architecture (`DomainWorldShell.tsx` and `OopWorld.tsx`). Created `domains/oop.domain.ts` and `content/flows/oop.md` which resolves OOP concepts dynamically through `domains/content-loader.ts`.
