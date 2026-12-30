# Engineering Decisions, Security & Testing Strategy

## Key Architectural Decisions

| Decision | Rationale | Trade-off |
| :--- | :--- | :--- |
| **Keep flat `src/components/` (8 files)** | Every component is directly visible in one directory listing; grouping into 5–6 single-file folders would add nesting, lengthen imports, and complicate merges with existing branches. | Revisit if `src/components/` grows past ~15–20 components. |
| **No router or global state library** | Only 3 top-level views (`studio`, `quiz`, `vault`) share minimal state in `App.tsx`. Adding Redux/Zustand/React Router would introduce unnecessary dependencies. | If deep linking or multi-tab sync is needed later, evaluate a lightweight router. |
| **Native `fetch` for Gemini REST API** | Avoids adding an SDK bundle for two straightforward POST calls. | Manual timeout, status, and response validation handled in `src/services/geminiService.ts`. |
| **Keep `?key=` query param (URL-encoded)** | Direct browser requests with `x-goog-api-key` trigger CORS preflight requests that can fail inconsistently across browsers/endpoints and cannot be verified without a live key. | Key appears in request URL in browser DevTools. |
| **Zero-dependency test runner (`node:test` + Vite's `esbuild`)** | Reuses `node:test` (built into Node) and `esbuild` (already installed via Vite) so `npm test` runs in ~130ms with zero added devDependencies. | Component DOM/browser interactions require manual or Playwright-style smoke tests. |
| **Retain `LLM_REFERENCE/` untouched** | Carries Atharv's shared pedagogical anchors from `revision-brain-map`. Documented explicitly in `README.md` and `AGENTS.md` so AI agents do not confuse the two repos. | Large static docs folder remains in repo unless moved elsewhere later. |
| **Add lightweight GitHub Actions CI only** | Runs `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` on Node 22. No deploy automation added until hosting target is chosen. | Does not run live Gemini or microphone tests. |

## Security Model (BYOK Static SPA)

- **No committed secrets:** `.env` and `.env.*` (except `.env.example`) are ignored by `.gitignore`.
- **Client-side key exposure:** Because this is a static frontend SPA with no server, `VITE_GEMINI_API_KEY` is bundled into client JS if set at build time, and any runtime override key is stored in `localStorage` and sent directly from the browser.
- **Recommended usage:**
  - **Personal / local use:** Safe to use with `.env` or the in-app Settings override.
  - **Public hosting:** Do **not** embed an unrestricted billing key in `VITE_GEMINI_API_KEY`. Either leave it unset (users bring their own key via Settings), apply strict HTTP referrer restrictions in Google AI Studio, or route Gemini calls through a small authenticated backend proxy with rate limiting.

## Testing Strategy

### Automated (`npm test` — `tests/regression.test.mjs`)
Focuses on actual failure modes with fast deterministic tests (25 tests across 7 suites):
1. `parseQuizPayload & extractJSONString`: fenced JSON, preamble, trailing commas, top-level arrays, float `correct_index`, non-string metadata, malformed inputs.
2. `computeQuestionTiming`: countdown boundary, immediate `+1` overtime transition without `+00:00` flicker, invalid/negative inputs.
3. `storageService`: `blob:` URL stripping, durable `data:` preservation, `saveReport` idempotent upsert, nested keep sanitization, `QuotaExceededError` handling, strict backup import validation.
4. `geminiService`: fenced `AISynthesis` parsing, explicit errors on malformed/incomplete responses, 0-keep guidance, `401` and `SAFETY` `blockReason` fast-fail (single `fetch` call).
5. `audioService`: non-browser safety guards for `VoiceRecognitionManager` and `AudioCaptureManager`.
6. `displayMode`: default `eye-protection`, invalid value fallback, persistence, and `theme-color` metadata mapping.
7. `searchService`: ranking across decks/questions/keeps/reports, `diamond inheritance`/`1ll`/`time complexity`, bounded fuzzy typo (`trikc`), scopes, special chars/unicode, secret & binary exclusion, partition invalidation, duplicate IDs, highlight segmentation, and capped recent searches.

### Manual / Real-Browser Smoke Checklist
Automated tests cannot verify real browser hardware APIs. After significant UI, audio, or storage changes, manually verify:
1. Paste a top-level JSON quiz array in **Studio → Tab 1** and launch Live Quiz.
2. Press `Space` to pause, confirm blurred options have `aria-hidden="true"`, resume, and verify `Ctrl+V` / `Cmd+A` do not trigger quiz shortcuts.
3. Record a Voice Keep → switch to **Keeps Vault** mid-quiz → reload the page → confirm audio plays back → delete the keep.
4. Answer all questions → verify **Session Summary** loads and switching tabs back doesn't replay confetti.
5. Open **Settings**, verify `Escape` closes the modal, and confirm importing `{}` shows an error without reloading.
6. With a real `VITE_GEMINI_API_KEY`, run both **Direct AI Note-to-Quiz** and **Gap Analysis** (also confirming active Gemini model names).

## Deployment Notes
- Output is a static bundle in `dist/` (`npm run build`), compatible with any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages).
- If hosted under a subpath rather than domain root, configure `base` in `vite.config.ts` and update `public/manifest.json` `start_url`.
- `public/manifest.json` currently uses inline SVG icons marked `any maskable` and has **no service worker** — full offline installable PWA support is not yet implemented.
