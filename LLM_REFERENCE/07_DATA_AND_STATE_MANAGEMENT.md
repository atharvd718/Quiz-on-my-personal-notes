# 07_DATA_AND_STATE_MANAGEMENT.md — Data Models, State & Persistence

> **Context:** Single sources of truth, syllabus Zod schemas, canonical ID resolution, dual-tier persistence (LocalStorage + Supabase offline queue), and shallow query routing.

---

## 1. Single Sources of Truth

The repository enforces strict separation between static syllabus specifications and dynamic user progress:

```
┌──────────────────────────────────────┐     ┌──────────────────────────────────────┐
│       STATIC SYLLABUS DATA           │     │         USER PROGRESS STATE          │
│                                      │     │                                      │
│  • data/tree.json (81 nodes)         │     │  • localStorage (rbm_revision_state) │
│  • data/perfect-revision.json        │     │  • Supabase Cloud (user_revisions)   │
│  • content/flows/*.md                │     │  • Synchronized via offline queue    │
│                                      │     │                                      │
│  * NEVER modified by user ticks *    │     │  * NEVER saved into tree.json *      │
└──────────────────────────────────────┘     └──────────────────────────────────────┘
```

1. **`data/tree.json`:** The master, single source of truth for all syllabus topics, chapter folders, and problem trackers. Validated strictly by `TreeNodeSchema` in `lib/schema.ts`.
2. **`data/perfect-revision.json`:** Seed cards and index checklists for the 2-step unfolding system.
3. **`content/flows/*.md`:** Rich markdown specifications with YAML frontmatter for domain worlds and learning paths.

---

## 2. Tree Data Schema (`lib/schema.ts`)

Every syllabus entry in `data/tree.json` conforms to the `TreeNode` interface:

```typescript
export interface TreeNode {
  id: string;                         // Permanent, kebab-case identifier (e.g. "core-oop", "1.5.1-d1")
  code: string;                       // Hierarchical display code (e.g. "1.1", "1.5.1-D1")
  title: string;                      // Display title
  type: "part" | "folder" | "doc" | "shortcut" | "problem";
  status: "EXISTS" | "EMPTY" | "TO_CREATE" | "SHORTCUT";
  url?: string;                       // Google Drive or document link
  summary: string;                    // 1-2 line summary answering "what is inside?"
  targetId?: string;                  // Required when status === 'SHORTCUT' or type === 'shortcut'
  related?: string[];                 // Bidirectional prerequisite/complement links
  tags?: string[];                    // Fast search tags (e.g. ["polymorphism", "memory", "vtable"])
  patternMeta?: {                     // Pattern recognition details for DSA/placement questions
    concept?: string;
    pattern?: string;
    trigger?: string;
    difficulty?: "Easy" | "Medium" | "Hard";
  };
  children?: TreeNode[];              // Nested child nodes
}
```

### Schema Invariants:
- `id` must be globally unique, kebab-case, and permanent.
- `code` must strictly follow hierarchical prefix notation (`2.2.1` extends parent `2.2`).
- If `status === "SHORTCUT"`, `targetId` must exist and point to an existing canonical node in `tree.json`.
- Validated via `npm run validate` (`scripts/validate-tree.ts`).

---

## 3. Canonical ID Binding & Anti-Double-Counting Invariant

To keep syllabus browsing intuitive while preserving statistical integrity:

1. **Shortcuts in the Tree:** A topic may appear in multiple syllabus branches as a shortcut (for example, `2.1 Data Structures` under DSA points directly to `1.5 Data Structures` under Core Fundamentals).
2. **Canonical ID Binding:** When a user checks "Mark as Revised" on a shortcut node, the mutation binds strictly to `targetNode.canonicalId`.
3. **Anti-Double-Counting:** Global progress ratios (e.g. in `Header.tsx` and `MasterTrackerCard.tsx`) are calculated strictly across **canonical document IDs (`canonicalDocIds`)**:
   $$\text{Total Progress} = \frac{\sum \text{Revised Canonical Documents}}{\text{Total Canonical Documents}}$$
   Shortcuts never artificially inflate total completion statistics.

---

## 4. The 6-State Task & Revision Status Model

Every syllabus node and task card maps to one of six semantic states:

| Status Key | Meaning & Criteria | Semantic CSS Group |
| :--- | :--- | :--- |
| `completed` | Marked revised by the user in `localStorage` | `--status-completed-*` |
| `not-done` | Active syllabus topic that has not yet been revised | `--status-not-done-*` |
| `incomplete` | Missing note or document (`status: "TO_CREATE"`) | `--status-incomplete-*` |
| `in-progress` | In active study / linked shortcut reference | `--status-in-progress-*` |
| `pending` | Surfaced in the "Revise Today" spaced recall queue | `--status-pending-*` |
| `reviewed` | Verified and ready for active recall in DS Arena | `--status-reviewed-*` |

---

## 5. Dual Storage Architecture: LocalStorage + Supabase Queue

Progress persistence uses a **local-first, cloud-synchronized** architecture:

```
 User checks "Mark Revised"
            │
            ├───────────────────────────────────────────┐
            ▼                                           ▼
 1. Synchronous LocalStorage                2. Background Cloud Sync Queue
    • Key: rbm_revision_state_v1                • Key: rbm_sync_queue_v1
    • Dispatches rbm-progress-updated           • Enqueues mutation
    • Zero UI latency (0ms response)            • Pushes to Supabase if online
                                                • Auto-flushes upon reconnect
```

### Storage Keys Reference Matrix:

| Key Name | Storage Medium | Type / Content | Description |
| :--- | :--- | :--- | :--- |
| `rbm_revision_state_v1` | `localStorage` | `Record<string, UserNodeState>` | Master local ledger of revised nodes, timestamps, and personal notes |
| `rbm_perfect_revision_v1` | `localStorage` | `Record<string, PerfectRevisionCard>` | Customized cards and edited index items from CardEditorModal |
| `rbm_theme` | `localStorage` | `"light" \| "warm" \| "dark"` | User-selected visual theme mode |
| `rbm_sync_queue_v1` | `localStorage` | `Array<SyncMutation>` | Offline mutation queue awaiting transmission to Supabase |
| `rbm_recent_worlds_v1` | `localStorage` | `string[]` | Recent Domain World IDs for 1-tap re-entry |
| `rbm_session` | Signed Cookie | HMAC-SHA256 Token | 1-year authenticated Edge session (`HttpOnly`, `SameSite: Lax`) |

---

## 6. Supabase Database Schema

When cloud synchronization is configured, mutations sync to two PostgreSQL tables:

### 6.1 `user_revisions` Table
```sql
create table user_revisions (
  id uuid default gen_random_uuid() primary key,
  user_id text not null,
  canonical_id text not null,
  revised boolean default false,
  last_revised_at timestamp with time zone,
  personal_note text default '',
  updated_at timestamp with time zone default now(),
  created_at timestamp with time zone default now(),
  unique(user_id, canonical_id)
);
```

### 6.2 `perfect_revision_cards` Table
```sql
create table perfect_revision_cards (
  id text primary key,
  user_id text not null,
  subject_id text not null,
  step_num text not null,
  code text not null,
  title text not null,
  drive_url text,
  short_context text,
  long_context text,
  index_items jsonb default '[]'::jsonb,
  updated_at timestamp with time zone default now(),
  created_at timestamp with time zone default now()
);
```

- **Graceful Offline Fallback:** If `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are missing from the environment, `lib/supabase/client.ts` logs an informational notice and operates entirely in local-storage mode with zero errors.

---

## 7. Deep-Linkable Shallow Query Routing

Application view state is mapped directly to URL query parameters via `window.history.pushState` and `window.history.replaceState`:

```
https://revision-brain-map.vercel.app/?tab=tree&branch=core-oop&doc=core-oop--d1
https://revision-brain-map.vercel.app/?world=oop&screen=concepts&item=constructors
```

### Supported Parameters:
- `tab`: Root view (`home`, `tree`, `flowchart`, `perfect`, `arena`, `search`).
- `board`: Subject board category (`core`, `dsa`, `tech`, `prompts`).
- `branch`: Active syllabus folder ID in Tree View.
- `doc`: Open document ID for NodeDetailDrawer.
- `world`: Active Domain World ID (`oop`, `dsa`, `web`, `ai`).
- `screen`: Active screen within a world (`overview`, `concepts`, `documents`, `revision`).
- `item`: Focused concept ID inside a world.

### Hardware Back Button Invariant:
Because navigation updates the browser history stack without causing full-page reloads, Android hardware back buttons and swipe-back mobile gestures naturally close drawers, step up branch levels, or return to the dashboard without refreshing or exiting the PWA.
