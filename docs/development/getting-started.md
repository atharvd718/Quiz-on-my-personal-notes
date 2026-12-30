# Getting Started & Troubleshooting

## Prerequisites
- **Node.js 22 LTS** (or 24+; `node:test` is required for `npm test`).
- **npm** (uses committed `package-lock.json`).
- **Optional:** A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/) for Direct AI Note-to-Quiz and AI Gap Analysis. (Manual JSON import, live quizzes, voice recording, and Keeps Vault work without an API key.)

## Local Setup
```bash
git clone https://github.com/atharvd718/Quiz-on-my-personal-notes.git
cd Quiz-on-my-personal-notes
npm ci
```

Optional `.env` file (gitignored):
```bash
cp .env.example .env
# Edit .env and set VITE_GEMINI_API_KEY=your_key_here
```

## Available Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on port `3000` (`host: true`). |
| `npm run typecheck` | Run strict TypeScript check (`--noEmit --noUnusedLocals --noUnusedParameters`). |
| `npm test` | Run automated regression suite (`tests/run.mjs` → `node --test`). |
| `npm run build` | Type-check (`tsc`) and build production bundle into `dist/`. |
| `npm run preview` | Serve `dist/` locally to verify production build. |

## Troubleshooting

### `npm ci` fails with `TAR_ENTRY_ERROR` on Google Drive / cloud-synced folders
Cloud virtual filesystems (such as `G:\My Drive\`) can fail when writing thousands of small files into `node_modules/`. Clone and develop from a local disk path (e.g. `C:\dev\Quiz-on-my-personal-notes`) and sync changes via Git instead.

### Speech-to-text dictation doesn't transcribe in Firefox / some browsers
The Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) is primarily supported in Chromium-based browsers and Safari. In unsupported browsers, `MediaRecorder` still records audio and you can type or edit the keep transcript manually.

### Gemini returns `401`, `403`, or `404`
- `401` / `403`: Verify `VITE_GEMINI_API_KEY` (or the override key in **Settings**) is valid and allowed for your origin if HTTP referrer restrictions are enabled. Requests fast-fail after 1 attempt.
- `404`: Check that the model names listed in `src/services/geminiService.ts` (`gemini-2.5-flash`, `gemini-1.5-flash`, `gemini-2.0-flash`) are still active on the Gemini `v1beta` endpoint.

### Audio missing after importing a JSON backup
JSON backups export metadata (`decks`, `reports`, `keeps`) only. Binary audio blobs live in browser-local `IndexedDB` (`QuizOnNotes_AudioDB`) and are not included in JSON exports.

### `localStorage` quota exceeded
Browser `localStorage` is typically ~5 MB per origin. Export a JSON backup and delete old custom decks or keeps if saves report storage errors.
