# AGENTS.md — AI Coding Agent Entry Point

Read this file before modifying `Quiz on Notes`. It is the authoritative engineering map for this repository.

> **Important:** The `LLM_REFERENCE/` directory contains pedagogical/authorial notes carried over from the companion `revision-brain-map` repository (Next.js 16 + Supabase). It does **not** describe this repository's Vite + React SPA architecture. Never assume Next.js, Supabase, `data/tree.json`, or `proxy.ts` exist here.

## 1. Application Purpose
`Quiz on Notes` is a client-side active-recall quiz studio for personal study notes tagged with `[IMP]`, `[DEF]`, `[TRICK]`, and `[CONCEPT]`. It supports:
- External LLM JSON quiz ingestion and direct Gemini REST quiz generation.
- Timed quizzes with soft overtime, Pause-to-Recall anti-hint blurring (`Space`), and keyboard shortcuts (`1-4`/`A-D`, `Space`, `V`, `Enter`).
- Spoken Voice "Keeps" recording (`MediaRecorder` + Web Speech API) stored locally in `IndexedDB` + `localStorage`.
- Post-quiz AI gap analysis, searchable Keeps Vault, Markdown export, and JSON backup/restore.

## 2. Actual Technical Stack
- **Runtime / UI:** React 19, TypeScript 5 (`strict: true`), Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `canvas-confetti`.
- **Build:** Vite 6 (`vite.config.ts`). No router, no state library, no backend server.
- **Persistence:** `localStorage` (decks, reports, keeps metadata, active deck ID, optional API key override) + `IndexedDB` (`QuizOnNotes_AudioDB`, store `audio_blobs`).
- **AI Integration:** Native `fetch` to Gemini REST `v1beta` (`VITE_GEMINI_API_KEY` or Settings override).
- **Testing:** Zero-dependency Node.js test runner (`node:test`) bundled via Vite's existing `esbuild` (`tests/run.mjs`).

## 3. Repository Map
- `index.html`, `src/main.tsx` — Entry HTML and React root (`<React.StrictMode>`).
- `src/App.tsx` — Top-level shell, tab state (`studio` / `quiz` / `vault`), toast lifecycle, Settings modal.
- `src/components/` — Flat by design (8 focused components; do not create single-file subfolders):
  - `Header.tsx`, `Toast.tsx`, `SettingsModal.tsx` — Shell chrome, notifications, settings & backup/restore.
  - `StudioView.tsx` — Dual ingestion UI (paste LLM JSON or direct Gemini note-to-quiz) and deck gallery.
  - `QuizPlayer.tsx` — Timed quiz runner, Pause-to-Recall curtain, keyboard shortcuts.
  - `VoiceKeepRecorder.tsx` — Audio + speech-to-text capture modal; saves blob & keep metadata immediately.
  - `SessionSummary.tsx` — Score telemetry, Gemini gap analysis, question breakdown.
  - `KeepsVault.tsx` — Search/tag-filter archive, audio playback, Markdown export.
- `src/services/`:
  - `storageService.ts` — All `localStorage` and `IndexedDB` access, `getDurableAudioUrl()`, backup validation.
  - `audioService.ts` — `VoiceRecognitionManager` and `AudioCaptureManager` browser media wrappers.
  - `geminiService.ts` — Gemini REST client (timeout, fast-fail error handling) and `parseAISynthesisResponse()`.
- `src/utils/`:
  - `parseQuizPayload.ts` — `extractJSONString()` and fault-tolerant quiz payload normalizer.
  - `quizTiming.ts` — Pure `computeQuestionTiming()` countdown/overtime calculation.
- `src/types/quiz.ts` — Single source of truth for shared TypeScript interfaces.
- `src/data/sampleDecks.ts` — Preloaded authorial study decks (preserve content verbatim).
- `tests/` — `run.mjs` (bundler/runner) and `regression.test.mjs` (16 automated tests).
- `docs/` — Deeper architecture, lifecycle, security/ADR, and setup documentation.

## 4. Architecture Boundaries & Invariants
1. **Keep persistence contract:** Never persist ephemeral `blob:` URLs into `localStorage`. Always strip them via `storageService.ts` and resolve playback through `getDurableAudioUrl()` → `getAudioBlob(keep.audioBlobId)`.
2. **Idempotent writes & boolean status:** `saveDeck`, `saveKeep`, `saveReport`, and `saveAudioBlob` return booleans; callers must not report success or attach dangling `audioBlobId` refs when writes fail. `saveReport` upserts by `report.id` — never append blindly.
3. **Single timing source:** Derive `timeRemaining`, `isOvertime`, and `overtimeSeconds` from `activeSeconds` via `computeQuestionTiming()`. Never mutate overtime state inside a `setTimeRemaining` updater.
4. **Shortcut safety:** Ignore `metaKey`, `ctrlKey`, and `altKey` in `QuizPlayer`'s `keydown` handler so browser shortcuts (`Ctrl+V`, `Cmd+A`, etc.) keep working.
5. **AI response honesty:** Parse Gemini replies via `extractJSONString()` and validate expected schema via `parseAISynthesisResponse()`. Never fabricate positive feedback when JSON parsing fails.
6. **Resource cleanup:** Always release `MediaStream` tracks (`audioManager.cancel()`), revoke `URL.createObjectURL()` handles, and clear intervals/timeouts on unmount.
7. **BYOK security model:** There is no backend proxy. Never commit real `.env` keys; document referrer restrictions or a backend proxy before public hosting.

## 5. Standard Commands
```bash
npm ci              # Install locked dependencies
npm run dev         # Local dev server (port 3000)
npm run typecheck   # tsc --noEmit --noUnusedLocals --noUnusedParameters
npm test            # Zero-dependency Node regression suite (tests/run.mjs)
npm run build       # tsc && vite build
npm run preview     # Preview production dist/ bundle
```

## 6. Rules for Future Changes
- Read the target source file and its direct callers before editing.
- Do not duplicate `extractJSONString`, `getDurableAudioUrl`, or storage helpers.
- Do not add dependencies (state managers, routers, test frameworks, animation libraries) without a real requirement.
- Do not break existing `localStorage` key names (`quiz_on_notes_*_v1`) or `IndexedDB` schema (`QuizOnNotes_AudioDB` v1) without an explicit migration path.
- Do not modify `src/data/sampleDecks.ts` content unless asked; preserve Atharv's authorial notes verbatim.
- Always run `npm run typecheck`, `npm test`, and `npm run build` before finishing and report exact results. Never claim live browser, microphone, or Gemini API verification unless actually executed.

## 7. Deeper Docs
- Architecture & dependency map: [docs/architecture/system-overview.md](docs/architecture/system-overview.md)
- Data, audio, quiz & Gemini lifecycles: [docs/architecture/lifecycles.md](docs/architecture/lifecycles.md)
- Decisions, security & testing strategy: [docs/engineering/decisions-and-security.md](docs/engineering/decisions-and-security.md)
- Setup & troubleshooting: [docs/development/getting-started.md](docs/development/getting-started.md)
