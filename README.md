# Quiz on Notes — Active Recall & Voice Synthesis Engine

> *"Quiz on your personalized notes with your tricks and keeps."*

`Quiz on Notes` is a high-speed active recall quiz studio designed for personal study notes containing custom semantic markers (`[IMP]`, `[DEF]`, `[TRICK]`, `[CONCEPT]`). It bridges external LLM workflows (ChatGPT, Claude, Gemini) and direct in-app AI generation using `VITE_GEMINI_API_KEY`.

---

## ⚡ Signature Mechanics

1. **Dual Ingestion Engine (Quiz Studio)**
   - **Tab 1: Paste LLM Script:** One-click copy master external prompt (`"Convert my study notes below into a strict JSON quiz object..."`), paste raw LLM output with fault-tolerant parsing (`parseQuizPayload.ts`) that strips code fences and conversational preamble.
   - **Tab 2: Direct AI Note-to-Quiz:** Paste raw notes with `[IMP]`, `[DEF]`, `[TRICK]` markers, select question count (`5`, `10`, `15`, `Auto`), and generate an active recall quiz via Gemini 2.5 Flash.
   - **Preloaded Atharv Reference Decks:** Includes DS-01 Variables, Memory & 1LL Overflow Trick, DS-02 Time Complexity & N=10 Rhythm, and Core OOP Principles.

2. **The Live Quiz Player (Timing & Anti-Hint Curtain)**
   - **Telemetry Bar:** Progress pill (`Q 03 / 10`), semantic tag badges (`[TRICK]`, `[IMP]`, `[DEF]`, `[CONCEPT]`), and dual-state clock (`tabular-nums`).
   - **Soft Overtime Mode:** When the countdown hits `00:00`, it cleanly transitions into red overtime (`+00:12`) without locking the user out mid-thought.
   - **Pause-to-Recall Mode (`Spacebar`):** Freezes the question timer, starts a recall stopwatch, and applies a frosted anti-hint curtain (`blur-md select-none`) over MCQ options so you reconstruct the concept purely from memory.
   - **Tactile Shortcuts:** `1-4` or `A-D` select options, `Space` toggles pause, `V` opens voice keep, `Enter` advances.

3. **Voice "Keeps" & Uniqueness Recorder (`V` Key / Mic Button)**
   - Capture spoken insights both **during pause** (thinking aloud before viewing options) and **post-answer** (capturing mental models & mnemonics).
   - Live speech-to-text dictation + real-time audio capture via `MediaRecorder`.
   - Audio blobs stored offline in `IndexedDB`, transcripts stored in `localStorage`.

4. **Post-Quiz AI Synthesis & Keeps Vault**
   - **Compare Keeps vs. Notes (Gemini 2.5 Flash):** Compares spoken voice transcripts against source questions and explanations to identify:
     1. *Unique Connections You Nailed*
     2. *Nuances or [TRICK] Steps Missed*
     3. *Polished Revision Snippet* (ready to paste back into study notes).
   - **Keeps Vault:** Search, filter by tag, listen to audio recordings, and export to Markdown or JSON backup.

---

## 🎨 Visual Design System (Warm Archival Paper)

- Canvas: `#F9F7F4` (Warm Archival Paper)
- Surface Cards: `#F2ECE1` (Aged Cream Stock)
- Ink: `#1A1917` (Deep Sumi Ink)
- Terracotta Seal / Accent: `#C84B31` (`[IMP]`, timers, recording wave)
- Forest Ink / Trick Accent: `#2D5A27` (`[TRICK]`, keeps, verified recall)
- Typography: Newsreader (Editorial Serif) + JetBrains Mono (Monospace) + Plus Jakarta Sans
- Layout: 9:16 mobile portrait benchmark with responsive desktop archival framing.

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Variables
Your `.env` contains:
```env
VITE_GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Start Development Server
```bash
npm run dev
```

### 4. Build for Production
```bash
npm run build
npm run preview
```

---

## 🛡️ Data Safety & Backups

See [BACKUP_RESTORE.md](./BACKUP_RESTORE.md) for the complete inventory of `localStorage` keys, IndexedDB audio storage (`QuizOnNotes_AudioDB`), SHA-256 backup verification, pre-restore undo snapshots, and emergency recovery steps.

> **Note:** IndexedDB voice audio blobs are not embedded in JSON, CSV, or Markdown exports.

