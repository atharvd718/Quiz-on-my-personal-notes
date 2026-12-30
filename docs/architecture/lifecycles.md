# Core Lifecycles

This document captures the four interconnected runtime lifecycles enforced by the application.

## 1. Quiz Timing & Session Lifecycle

`QuizPlayer` keeps a single `activeSeconds` counter while unpaused and unanswered. Countdown, overtime state, and overtime elapsed seconds are derived purely via `computeQuestionTiming(recommendedSeconds, activeSeconds)` in `src/utils/quizTiming.ts`.

- At `activeSeconds === recommendedSeconds`: `timeRemaining = 0`, `isOvertime = false`, `overtimeSeconds = 0` (displays `00:00`).
- At `activeSeconds === recommendedSeconds + 1`: `isOvertime = true`, `overtimeSeconds = 1` (immediately displays `+00:01 Overtime` — no `+00:00` flicker).
- Pausing (`Space` or Pause button) halts `activeSeconds`, increments `recallPauseSeconds`, blurs options with `aria-hidden={true}`, and lets the user dictate a pre-answer keep.
- Keyboard shortcuts use a `shortcutRef` so the `window` `keydown` listener attaches once with zero stale closures, and ignore `metaKey`, `ctrlKey`, and `altKey` so browser shortcuts (`Ctrl+V`, `Cmd+A`, etc.) remain intact.
- `hasFinishedRef` prevents duplicate session completion on rapid double-clicks or double `Enter` presses, and `<QuizPlayer key={activeDeck.id} />` guarantees clean state reset across deck switches.

## 2. Voice Keep & Audio Persistence Lifecycle

```mermaid
sequenceDiagram
  participant User
  participant Modal as VoiceKeepRecorder
  participant Audio as AudioCaptureManager / Speech
  participant IDB as IndexedDB (audio_blobs)
  participant LS as localStorage (keeps_v1)
  participant Vault as KeepsVault / SessionSummary

  User->>Modal: Open (V key / Mic button)
  Modal->>Audio: start() media + speech recognition
  User->>Modal: Click "Save Keep to Vault"
  Modal->>Modal: Guard with isSaving = true
  Modal->>Audio: stop() (if still recording)
  Modal->>IDB: saveAudioBlob(audioBlobId, blob)
  IDB-->>Modal: true / false
  Note over Modal: Attach audioBlobId only if IDB write returned true
  Modal->>LS: saveKeep(keep without blob: URL)
  LS-->>Modal: true / false
  Modal-->>User: Surface error if saveKeep fails; otherwise close & release mic
  Vault->>LS: Read keep metadata
  Vault->>Vault: getDurableAudioUrl(keep)
  Vault->>IDB: getAudioBlob(audioBlobId) (if no durable URL)
  IDB-->>Vault: Blob -> URL.createObjectURL(blob)
  Vault->>Vault: URL.revokeObjectURL() on reload / unmount
```

Key guarantees:
- **No lost mid-quiz keeps:** `saveKeep()` runs immediately when saving in the modal, not lazily at end-of-quiz.
- **No dead `blob:` URLs persisted:** `sanitizeKeepForStorage()` strips `blob:` URLs before writing to `localStorage`; `getDurableAudioUrl()` also ignores legacy `blob:` URLs loaded from older backups/sessions.
- **Safe hardware cleanup:** `AudioCaptureManager.cancel()` stops active `MediaRecorder` instances and releases all `MediaStream` tracks on unmount, codec failure, or React `StrictMode` double-mount.
- **Orphan blob cleanup:** `deleteKeep(keepId)` also calls `deleteAudioBlob(keep.audioBlobId)`.
- **Browser compatibility:** `VoiceRecognitionManager` stops retrying on fatal errors (`not-allowed`, `service-not-allowed`, `audio-capture`); `AudioCaptureManager` falls back to the browser's default MIME type when preferred codecs aren't supported.

## 3. Storage, Report Upsert & Backup/Restore Lifecycle

### Storage Keys
| Store | Key / Name | Contents |
| :--- | :--- | :--- |
| `localStorage` | `quiz_on_notes_decks_v1` | `QuizDeck[]` (auto-seeded from `SAMPLE_DECKS` if empty/missing) |
| `localStorage` | `quiz_on_notes_reports_v1` | `SessionReport[]` (upserted by `report.id`) |
| `localStorage` | `quiz_on_notes_keeps_v1` | `RecallKeep[]` (sanitized; upserted by `keep.id`) |
| `localStorage` | `quiz_on_notes_active_deck_v1` | Active `deck.id` string |
| `localStorage` | `quiz_on_notes_gemini_key_override` | Optional user-entered Gemini API key |
| `IndexedDB` | `QuizOnNotes_AudioDB` v1 / `audio_blobs` | Binary `Blob` audio recordings keyed by `audioBlobId` |

### Report Save & Idempotency
- `saveReport(report)` sanitizes nested keeps in `allKeeps` and `attempts[].keepsRecorded`, upserts by `report.id`, and batch-upserts `allKeeps` into `quiz_on_notes_keeps_v1` in a single read/write.
- `SessionSummary` passes `{ ...report, aiSynthesis: result }` instead of mutating props, and only plays confetti when `Date.now() - report.completedAt < 5000`.

### Backup Export & Import
- **Export:** Downloads JSON containing `decks`, `reports`, and `keeps` (audio blobs stored in `IndexedDB` are not embedded in the JSON backup).
- **Import:** `importFullBackupJSON()` requires at least one valid section and checks entry shapes (`decks`: `id`, `title`, `questions[]`; `reports`: `id`, `deckId`, `attempts[]`; `keeps`: `id`, `transcriptText`). Imported keeps are sanitized to strip legacy `blob:` URLs before saving.

## 4. Gemini Request & Response Lifecycle

```mermaid
flowchart TD
  Start["generateQuizFromRawNotes / compareKeepsVsNotes"] --> Key{"API key present?"}
  Key -- No --> ErrKey["Throw missing key error"]
  Key -- Yes --> Loop["Try model in ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.0-flash']"]
  Loop --> Fetch["POST with 45s AbortController timeout & encoded ?key="]
  Fetch -- AbortError --> Timeout["Throw timeout error (stop loop)"]
  Fetch -- "400 / 401 / 403" --> FastFail["Format error message & break"]
  Fetch -- "Other non-OK" --> Loop
  Fetch -- "200 OK" --> Block{"blockReason or SAFETY/RECITATION?"}
  Block -- Yes --> BlockFail["Throw explicit error & break"]
  Block -- No --> Parse["extractJSONString() + schema validation"]
  Parse -- Invalid --> ThrowParse["Throw explicit error (never fabricate feedback)"]
  Parse -- Valid --> Done["Return QuizDeck / AISynthesis"]
```

Note: Gemini error messages are compacted via `formatGeminiErrorMessage()` so mobile error banners stay readable.
