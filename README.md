# Quiz on Notes — Active Recall & Voice Synthesis Studio

> *"Quiz on your personalized notes with your tricks and keeps."*

`Quiz on Notes` is a client-side active recall quiz studio for personal study notes annotated with custom semantic markers (`[IMP]`, `[DEF]`, `[TRICK]`, `[CONCEPT]`). It works with external LLM JSON outputs (ChatGPT, Claude, Gemini) and optionally connects directly to the Gemini REST API.

## Table of Contents
- [Features](#features)
- [Technical Stack](#technical-stack)
- [Repository Structure](#repository-structure)
- [Quick Start](#quick-start)
- [Gemini Configuration & Security](#gemini-configuration--security)
- [Storage & Data Persistence](#storage--data-persistence)
- [Current Limitations](#current-limitations)
- [Documentation](#documentation)

## Features

1. **Dual Quiz Ingestion (`StudioView`)**
   - **Paste LLM Script:** One-click master prompt for ChatGPT/Claude/Gemini, plus fault-tolerant parsing (`parseQuizPayload.ts`) that strips code fences, preamble, and trailing commas and supports top-level JSON arrays.
   - **Direct AI Note-to-Quiz:** Paste raw notes with semantic markers, pick a target count (`5`, `10`, `15`, `Auto`), and generate quizzes via Gemini.
   - **Preloaded Study Decks:** Includes `DS-01` (Variables, Memory & `1LL` Overflow Trick), `DS-02` (Time Complexity & `N=10` Rhythm), and `Core OOP`.
2. **Live Quiz Player (`QuizPlayer`)**
   - Single-source-of-truth countdown timer that transitions cleanly into soft overtime (`+00:01 Overtime`) without locking you out.
   - **Pause-to-Recall (`Space`):** Freezes the timer, blurs options with an anti-hint curtain, and tracks recall pause duration.
   - **Keyboard Shortcuts:** `1–4` / `A–D` select options, `Space` pauses/resumes, `V` opens Voice Keep recorder, `Enter` advances. Browser modifier shortcuts (`Ctrl`/`Cmd`/`Alt`) are respected.
3. **Voice "Keeps" Recorder (`VoiceKeepRecorder`)**
   - Records spoken insights pre-answer or post-answer using `MediaRecorder` + live Web Speech API transcription (editable before saving).
   - Persists audio blobs to `IndexedDB` and metadata immediately to `localStorage` so switching tabs or reloading mid-quiz does not lose keeps.
4. **Post-Quiz AI Synthesis & Keeps Vault (`SessionSummary`, `KeepsVault`)**
   - Compares spoken keeps against source questions/tricks via Gemini to surface nailed connections, missed nuances, and a copyable revision snippet.
   - Search and tag-filter saved keeps, replay stored audio, export Markdown, and export/import validated JSON backups.
5. **Hybrid Search & Three-Mode Display System**
   - **Global Search (`Ctrl+K` / `Cmd+K` / `/`):** Searches app views/workflows, decks, questions, options, answers, explanations, semantic tags, keeps transcripts, and reports/AI synthesis with weighted deterministic ranking, bounded typo tolerance, scopes, match highlighting, up to 5 recent searches, and browser Back dismissal.
   - **Display Modes (`site-display-mode`):** Persistent **Eye Protection** (default warm archival paper), **Light**, and **Dark** modes with synchronous `<head>` initialization and live `theme-color` sync. Both `[ Search ]` and `[ Display Mode ]` controls stay pinned in the utility header (`48×48px` targets, `8px` gap).

## Technical Stack

| Layer | Technology |
| :--- | :--- |
| Framework & Language | React 19, TypeScript 5 (`strict: true`) |
| Build & Styling | Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`) |
| UI & Effects | `lucide-react`, `canvas-confetti`, Google Fonts (`Newsreader`, `JetBrains Mono`, `Plus Jakarta Sans`) |
| Storage | Browser `localStorage` (JSON metadata) + `IndexedDB` (audio blobs) |
| Audio / Speech | `MediaRecorder` API + Web Speech API (`SpeechRecognition`) |
| AI Integration | Native `fetch` against Gemini REST `v1beta` (no SDK) |
| Testing & CI | Zero-dependency `node:test` + Vite's `esbuild` (`tests/run.mjs`), GitHub Actions (`.github/workflows/ci.yml`) |

## Repository Structure

```text
Quiz-on-my-personal-notes/
├── .github/                  # CI workflow (typecheck, test, build) & PR template
├── docs/
│   ├── architecture/         # System overview & end-to-end lifecycle diagrams
│   ├── engineering/          # Decisions, security model, testing & deployment
│   └── development/          # Getting started & troubleshooting
├── public/
│   └── manifest.json         # Web app manifest (no service worker yet)
├── src/
│   ├── App.tsx               # App shell, tab state, toast lifecycle, Settings modal
│   ├── main.tsx              # React entry point
│   ├── index.css             # 3-mode display tokens, responsive & reduced-motion rules
│   ├── components/           # 10 UI views & modals (Header, DisplayModeSwitcher,
│   │                         # SearchModal, StudioView, QuizPlayer, VoiceKeepRecorder,
│   │                         # SessionSummary, KeepsVault, SettingsModal, Toast)
│   ├── services/             # storageService, searchService, audioService, geminiService
│   ├── utils/                # parseQuizPayload, quizTiming, displayMode
│   ├── types/                # Shared TypeScript interfaces (quiz.ts, search.ts)
│   └── data/                 # Preloaded sample decks (sampleDecks.ts)
├── tests/
│   ├── run.mjs               # Bundles TS modules via esbuild & runs node:test
│   └── regression.test.mjs   # 25 automated regression tests
├── LLM_REFERENCE/            # External pedagogical reference from revision-brain-map*
├── AGENTS.md                 # Authoritative guide for AI coding agents
├── .env.example              # Optional VITE_GEMINI_API_KEY template
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

*\*`LLM_REFERENCE/` holds authorial CS study references from the companion `revision-brain-map` repo (Next.js 16 + Supabase). It does **not** document this Vite/React application's code.*

## Quick Start

Requires **Node.js 22 LTS** (or newer).

```bash
npm ci
npm run dev        # Dev server on http://localhost:3000
npm run typecheck  # Strict TypeScript + unused symbol check
npm test           # Run 25 automated regression tests
npm run build      # Type-check & build dist/
npm run preview    # Preview production bundle locally
```

## Gemini Configuration & Security

Gemini features are optional. To enable them, either:
1. Copy `.env.example` to `.env` and set `VITE_GEMINI_API_KEY=your_key_here`, or
2. Paste a key at runtime via the **Settings** modal (stored in browser `localStorage`).

**Security note (BYOK architecture):** Because there is no backend server, `VITE_GEMINI_API_KEY` is bundled into static builds and requests are sent directly from the browser. This is fine for local/personal use; before public hosting, apply strict HTTP referrer restrictions in Google AI Studio or move Gemini calls behind an authenticated backend proxy.

## Storage & Data Persistence

- **Metadata (`localStorage`):** `quiz_on_notes_decks_v1`, `quiz_on_notes_reports_v1`, `quiz_on_notes_keeps_v1`, `quiz_on_notes_active_deck_v1`, `quiz_on_notes_recent_searches_v1`, `site-display-mode`, and optional `quiz_on_notes_gemini_key_override`.
- **Audio recordings (`IndexedDB`):** `QuizOnNotes_AudioDB` (v1), object store `audio_blobs`. Ephemeral `blob:` URLs are stripped before saving metadata and resolved from `IndexedDB` on playback.
- **Backups:** JSON export/import in **Settings** backs up metadata only (decks, reports, keeps) — binary audio blobs remain browser-local in `IndexedDB`.

## Current Limitations

- **Partial PWA:** Includes `public/manifest.json` with inline SVG icons, but **no service worker** is registered (full offline app-shell caching is not implemented).
- **Browser speech compatibility:** Live dictation depends on Web Speech API support (best in Chromium/Safari; Firefox falls back to audio recording + manual editing).
- **Client-side API key:** No backend proxy exists for hiding Gemini API keys in public deployments.
- **Manual browser smoke testing needed:** Automated tests verify core logic and mocked `fetch` flows, not live microphone capture or live Gemini API calls.

## Documentation

- **For AI coding agents:** [AGENTS.md](AGENTS.md)
- **System architecture & module map:** [docs/architecture/system-overview.md](docs/architecture/system-overview.md)
- **Runtime lifecycles (timing, audio, storage, Gemini):** [docs/architecture/lifecycles.md](docs/architecture/lifecycles.md)
- **Decisions, security & testing:** [docs/engineering/decisions-and-security.md](docs/engineering/decisions-and-security.md)
- **Setup & troubleshooting:** [docs/development/getting-started.md](docs/development/getting-started.md)
