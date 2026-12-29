# Backup, Restore & Data Preservation Guide

Quiz on Notes is an offline-first, local-storage web application. All personal decks, recall keeps, session reports, preferences, and voice recordings live inside your browser on the device you use.

---

## 1. Storage Inventory

### `localStorage` Keys

| Key | Contents | Included in JSON Backup? |
| --- | --- | --- |
| `quiz_on_notes_decks_v1` | All quiz decks (sample + custom) | Yes |
| `quiz_on_notes_reports_v1` | Session telemetry reports & AI synthesis | Yes |
| `quiz_on_notes_keeps_v1` | Spoken keep transcripts, metadata, and `audioBlobId` references | Yes |
| `quiz_on_notes_active_deck_v1` | Currently selected deck ID | Yes (`preferences.activeDeckId`) |
| `quiz_on_notes_display_mode_v1` | Theme mode (`light` \| `dark` \| `eye`) | Yes (`preferences.displayMode`) |
| `quiz_on_notes_recent_searches_v1` | Last 12 Universal Search queries | Yes (`preferences.recentSearches`) |
| `quiz_on_notes_usage_v1` | Frequency/recency signals for search ranking | Yes (`preferences.usageSignals`) |
| `quiz_on_notes_gemini_key_override` | User-entered Gemini API key override | **No** (excluded for security) |
| `quiz_on_notes_pre_restore_v1` | Automatic safety snapshot saved right before any restore | **No** (local undo buffer) |

### `IndexedDB` Database

- **Database:** `QuizOnNotes_AudioDB` (version `1`)
- **Object Store:** `audio_blobs`
- **Keys:** `audio-<keepId>`
- **Values:** Raw recorded `Blob` objects (`audio/webm`, `audio/ogg`, or `audio/mp4` depending on browser support).

> **Important Audio Limitation:** IndexedDB voice audio blobs are **NOT** embedded in JSON, CSV, or Markdown exports. Keep transcripts, question anchors, tags, timestamps, and duration metadata are always exported. Deleting a keep removes its IndexedDB audio blob after the 6-second Undo toast expires.

---

## 2. Export Formats

Open **Settings → Lifetime Backup & Export**:

1. **JSON Backup (`quiz-on-notes-backup-YYYY-MM-DD.json`)**
   - Schema version `2` (`schemaVersion: 2`, `audioIncluded: false`).
   - Includes `exportedAt`, `recordCounts`, `decks`, `reports`, `keeps`, and companion `preferences`.
   - Includes `checksumSha256` (computed with Web Crypto `crypto.subtle.digest('SHA-256', ...)` over the canonical JSON payload without the checksum field).
   - Never exports `quiz_on_notes_gemini_key_override`.
2. **Keeps Markdown (`quiz-on-notes-keeps-YYYY-MM-DD.md`)**
   - Human-readable keeps grouped by deck, ready for Notion or Google Docs.
3. **Keeps CSV (`quiz-on-notes-keeps-YYYY-MM-DD.csv`)**
   - RFC 4180 escaped spreadsheet export of all recall keeps.
4. **Decks CSV (`quiz-on-notes-decks-YYYY-MM-DD.csv`)**
   - RFC 4180 escaped spreadsheet export of all decks and questions.

---

## 3. Restore Safety, Validation & Checksum Verification

When importing a backup via **Choose File (`.json`)** or pasting JSON in Settings:

1. **Structure Validation:** Rejects `{}`, `[]`, primitives, unrecognized payloads missing `decks`/`reports`/`keeps`, and malformed items inside those arrays.
2. **Checksum Verification:**
   - **Schema v2 with `checksumSha256`:** Recomputes SHA-256 in the browser. Displays **`SHA-256 OK`** on match, or warns on mismatch so you can confirm before overwriting data.
   - **Legacy v1 backups (no checksum):** Accepted with a warning after structural validation.
3. **Preview & Confirmation:** Displays detected record counts (`Decks`, `Reports`, `Keeps`, `+Prefs`) and any warnings before anything is written.
4. **Pre-Restore Snapshot:** Before modifying any key, the app writes the exact previous raw values to `quiz_on_notes_pre_restore_v1`. If saving the snapshot fails (e.g. `QuotaExceededError`), the restore aborts with zero changes.
5. **Atomic Write & Rollback:** Writes all backup keys inside a `try/catch`. If any write fails (for example due to storage quota), every key is rolled back to its exact pre-restore value.
6. **Undo Last Restore:** Whenever `quiz_on_notes_pre_restore_v1` exists, an **Undo Last Restore** button appears in Settings to revert immediately.

---

## 4. Recovery Steps

### If a deck or keep is accidentally deleted
- Click **Undo** on the toast notification within **6 seconds**. For keeps, permanent deletion of the IndexedDB audio blob is deferred until the undo window expires.

### If a restore replaced the wrong data
1. Open **Settings**.
2. Click **Undo Last Restore** and wait for the page to reload.

### If the app encounters an unexpected crash
- The **ErrorBoundary** recovery screen provides:
  - **Download Raw JSON Backup** (captures raw non-secret `localStorage` keys even when the main UI cannot render).
  - **Reload** to retry rendering cleanly.

### Verifying a JSON Backup Manually
You can inspect `recordCounts` and `schemaVersion` directly in any text editor. Because `checksumSha256` is calculated over `JSON.stringify(payloadWithoutChecksum)` (compact JSON without pretty-print whitespace), external edits will trigger a mismatch warning in Settings while still allowing manual recovery if you trust the file.
