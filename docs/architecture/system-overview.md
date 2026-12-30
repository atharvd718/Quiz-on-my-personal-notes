# System Overview

`Quiz on Notes` is a single-page React 19 + TypeScript application bundled with Vite 6. It runs entirely in the browser with no backend server, combining client-side persistence (`localStorage` + `IndexedDB`) with optional direct calls to the Gemini REST API.

## High-Level Component & Service Map

```mermaid
flowchart LR
  subgraph Shell["Shell & Global UI"]
    Main["src/main.tsx"] --> App["src/App.tsx"]
    App --> Header["Header.tsx"]
    App --> Toast["Toast.tsx"]
    App --> Settings["SettingsModal.tsx"]
  end

  subgraph Views["Primary Tab Views"]
    App --> Studio["StudioView.tsx"]
    App --> Player["QuizPlayer.tsx"]
    App --> Summary["SessionSummary.tsx"]
    App --> Vault["KeepsVault.tsx"]
  end

  subgraph Helpers["Domain Helpers & Services"]
    Player --> Timing["utils/quizTiming.ts"]
    Player --> Recorder["VoiceKeepRecorder.tsx"]
    Recorder --> Audio["services/audioService.ts"]
    Studio --> Parser["utils/parseQuizPayload.ts"]
    Studio --> Samples["data/sampleDecks.ts"]
    Studio --> Gemini["services/geminiService.ts"]
    Summary --> Gemini
    Gemini --> Parser
  end

  subgraph Storage["Browser Storage"]
    Store["services/storageService.ts"]
    LS[("localStorage")]
    IDB[("IndexedDB")]
    Store --> LS
    Store --> IDB
  end

  App --> Store
  Studio --> Store
  Recorder --> Store
  Summary --> Store
  Vault --> Store
  Settings --> Store
  Gemini --> Store
```

## Module Responsibilities

| Module | Owns | Must NOT Own |
| :--- | :--- | :--- |
| `src/App.tsx` | Active tab state (`studio`, `quiz`, `vault`), display mode state, lazy `SearchEngine` + partition sync, global search shortcuts (`Ctrl+K`/`Cmd+K`/`/`), `activeDeck`, `sessionReport`, toast timer queue, and modals. | Direct `localStorage` serialization, quiz timer logic, audio recording. |
| `src/components/DisplayModeSwitcher.tsx` | Persistent `48×48px` display-mode trigger and accessible `role="radiogroup"` popover (`eye-protection`, `light`, `dark`). | Theme storage internals. |
| `src/components/SearchModal.tsx` | Accessible global hybrid search dialog (scopes, recent searches, grouped results, highlights, focus trap, scroll lock, browser Back `popstate` dismissal). | Index construction or ranking logic. |
| `src/services/searchService.ts` | Partition-cached `SearchEngine` (static app index + dynamic deck/question/keep/report slices), bounded fuzzy matcher, XSS-safe highlighter, recent searches. | UI state or indexing binary audio/API keys. |
| `src/utils/displayMode.ts` | `DisplayMode` validation, `site-display-mode` persistence, DOM `data-theme` / `colorScheme` / `theme-color` sync. | React hooks. |
| `src/components/StudioView.tsx` | External LLM JSON paste flow, Direct AI note-to-quiz form, saved deck gallery, sample deck loading. | JSON regex parsing, Gemini HTTP details. |
| `src/components/QuizPlayer.tsx` | Per-question progression, `activeSeconds` ticker, pause stopwatch, anti-hint curtain, keyboard shortcuts, session report assembly. | Direct storage writes (delegates keep persistence to `VoiceKeepRecorder` and report persistence to `SessionSummary`). |
| `src/components/VoiceKeepRecorder.tsx` | Modal recording UI, transcript editing, double-save guard, immediate audio blob + keep metadata persistence. | Long-lived object URL caches outside the modal. |
| `src/components/SessionSummary.tsx` | Telemetry display, fresh-completion confetti, idempotent report save, AI Gap Analysis trigger, question review. | Prop mutation of `report`, inline JSON parsing. |
| `src/components/KeepsVault.tsx` | Vault search, tag filtering, durable audio playback resolution, Markdown export, keep deletion. | Deck editing or quiz execution. |
| `src/components/SettingsModal.tsx` | Runtime Gemini key override, browser capability indicators, JSON backup export/import. | Hardcoded capability assumptions. |
| `src/services/storageService.ts` | All `localStorage` keys (`quiz_on_notes_*_v1`), cached `IDBDatabase` handle (`QuizOnNotes_AudioDB`), `blob:` sanitization, backup validation, Markdown formatting. | React state or UI toasts. |
| `src/services/audioService.ts` | `VoiceRecognitionManager` (Web Speech API) and `AudioCaptureManager` (`MediaRecorder` + `MediaStream`). | Persistence or UI rendering. |
| `src/services/geminiService.ts` | REST `fetch` to Gemini `v1beta`, 45s abort timeout, error formatting, fast-fail status handling, strict `parseAISynthesisResponse()`. | UI loading states. |
| `src/utils/parseQuizPayload.ts` | `extractJSONString()` (objects and top-level arrays) and `parseQuizPayload()` schema normalization. | Network calls or storage. |
| `src/utils/quizTiming.ts` | Pure `computeQuestionTiming()` calculation. | Timers or React hooks. |
| `src/types/quiz.ts` | Shared TypeScript interfaces (`QuizDeck`, `QuizQuestion`, `RecallKeep`, `QuestionAttempt`, `SessionReport`, `AISynthesis`). | Runtime logic. |

## Critical Execution Paths

1. **Cold Start:** `index.html` → `src/main.tsx` → `App.tsx` loads decks via `getStoredDecks()` (seeds `SAMPLE_DECKS` on first run) and selects `getActiveDeckId()`.
2. **Quiz Ingestion:** `StudioView` → `parseQuizPayload()` (or `generateQuizFromRawNotes()`) → `saveDeck()` → `App.handleSelectDeck()` → mounts `<QuizPlayer key={activeDeck.id} />`.
3. **Mid-Quiz Voice Capture:** `QuizPlayer` opens `VoiceKeepRecorder` → captures audio + transcript → `saveAudioBlob()` → `saveKeep()` (immediate durability) → notifies `QuizPlayer` state.
4. **Completion & Synthesis:** `QuizPlayer.finishSession()` → `SessionSummary` upserts `SessionReport` via `saveReport()` → optional `compareKeepsVsNotes()` → immutable `saveReport({ ...report, aiSynthesis })`.

## Documentation Ownership
- `README.md`: Human-facing overview, quickstart, features, limitations.
- `AGENTS.md`: Concise AI coding agent rules, boundaries, and commands.
- `docs/`: Deep architecture, lifecycle diagrams, security/ADRs, and setup guides.
- `LLM_REFERENCE/`: External pedagogical reference library from `revision-brain-map` (not this app's source documentation).
