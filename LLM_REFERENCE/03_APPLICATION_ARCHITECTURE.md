# 03_APPLICATION_ARCHITECTURE.md — System Architecture & Technical Blueprint

> **Context:** Comprehensive technical architecture, Next.js 16 App Router configuration, React 19 boundaries, API routes, Edge middleware, and PWA integration.

---

## 1. System Technology Stack

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js (App Router) | `16.4.5` | Modern hybrid server/client application shell with Turbopack |
| **UI Library** | React & React DOM | `19.3.0` | Component composition, hooks, client-side state |
| **Language** | TypeScript | `5.8.2` | Static typing, interface contracts, compile-time safety |
| **CSS Engine** | Tailwind CSS | `v4.0.0` | CSS-first configuration via `@import "tailwindcss";` |
| **Graphing** | `@xyflow/react` | `12.12.1` | Interactive React Flow canvas, node drag, pan, zoom |
| **Layout Engine** | `@dagrejs/dagre` | `3.1.3` | Hierarchical DAG layout calculation for mind map nodes |
| **Icons** | `lucide-react` | `1.70.0` | Accessible SVG UI icons across navigation and cards |
| **Validation** | `zod` | `4.6.7` | Runtime data validation for tree nodes and schemas |
| **Cloud DB** | `@supabase/supabase-js` | `2.119.0` | Remote PostgreSQL persistence with Row Level Security |
| **Speech** | Web Speech API | Native | Speech-to-text dictation in DS Memory Arena |
| **PWA Cache** | Custom Service Worker | Native | Offline application shell caching (`public/sw.js`) |

---

## 2. Next.js 16 & React 19 Framework Invariants

### 2.1 Next.js 16 Turbopack & Breaking Changes
- The application runs on Next.js 16 with Partial Prerendering (PPR) and Turbopack enabled by default.
- **Header Block Invariant:** Next.js generates and rewrites an agent instruction block at the top of [AGENTS.md](file:///c:/Users/Atharv/Downloads/my%20projects%20and%20github%20repos/revision-brain-map/AGENTS.md). Do not delete this block; committing it preserves a clean git tree.
- **Scoped Filesystem Access:** In API routes (such as `/api/flows`), avoid broad `fs.readFileSync(path.join(process.cwd(), ...))` that triggers full-project static tracing. Scope filesystem queries to specific subdirectories (e.g., `path.join(process.cwd(), 'content', 'flows')`).

### 2.2 React 19 Client vs. Server Boundaries
- Components using React hooks (`useState`, `useEffect`, `useCallback`, `useMemo`), DOM listeners, or browser APIs must have `"use client";` as their very first line.
- **Suspense Boundary Requirement:** Any client component reading `useSearchParams()` (including [app/page.tsx](file:///c:/Users/Atharv/Downloads/my%20projects%20and%20github%20repos/revision-brain-map/app/page.tsx) and [app/login/page.tsx](file:///c:/Users/Atharv/Downloads/my%20projects%20and%20github%20repos/revision-brain-map/app/login/page.tsx)) MUST be wrapped in a `<Suspense>` boundary in the parent component or layout. This allows Next.js to prerender the surrounding static HTML shell without de-opting to client-only rendering.
- **Cascading Render Avoidance:** Never invoke state setters synchronously within effect bodies where they cause cascading render warnings. Use event handlers, functional updates, or lazy state initializers (`useState(() => readInitial())`).

---

## 3. Route Protection & Edge Middleware (`proxy.ts`)

Access to the entire application dashboard is guarded at the Edge using a Next.js proxy middleware:

```
                  ┌───────────────────────────────┐
                  │       Incoming Request        │
                  └──────────────┬────────────────┘
                                 │
                                 ▼
                  ┌───────────────────────────────┐
                  │      proxy.ts Middleware      │
                  │  (Edge Web Crypto HMAC-SHA256) │
                  └──────────────┬────────────────┘
                                 │
                     Has valid signed cookie?
                     ┌───────────┴───────────┐
                  YES│                     NO│
                     ▼                       ▼
          ┌─────────────────────┐  ┌───────────────────┐
          │ Allow to Dashboard  │  │ Redirect to /login│
          │     (app/page.tsx)  │  │                   │
          └─────────────────────┘  └───────────────────┘
```

### Authentication Mechanics:
1. **Passcode Validation:** The user submits their passcode at `/login`. The server verifies this against `APP_PASSCODE` (or `RBM_PASSCODE`) defined in `.env.local`.
2. **Cryptographic Signing:** The server signs a session token using Web Crypto HMAC-SHA256 (`crypto.subtle.sign`).
3. **Cookie Configuration:** The signed token is stored in an `HttpOnly` cookie:
   - Name: `rbm_session` (or `rbm_auth`)
   - `httpOnly: true` (inaccessible to malicious client scripts)
   - `sameSite: "lax"` (CSRF protection)
   - `maxAge: 31536000` (1-year persistent mobile session)
4. **Edge Compatibility Invariant:** The middleware uses standard Web Crypto APIs (`crypto.subtle`), completely eliminating Node.js-only `crypto` module dependencies that fail on Edge runtimes (Vercel Edge / Cloudflare Workers).

---

## 4. Complete Serverless API Route Map

All API routes live under [app/api/](file:///c:/Users/Atharv/Downloads/my%20projects%20and%20github%20repos/revision-brain-map/app/api):

| Endpoint | Method | File Path | Function & Security |
| :--- | :---: | :--- | :--- |
| `/api/auth/login` | `POST` | `app/api/auth/login/route.ts` | Verifies `APP_PASSCODE`, computes HMAC signature, sets 1-year `rbm_session` cookie |
| `/api/auth/logout` | `POST` | `app/api/auth/logout/route.ts` | Clears authentication cookie, terminates session |
| `/api/flows` | `GET` | `app/api/flows/route.ts` | Reads and parses markdown flow documents from `content/flows/` via `lib/flows/parse.ts` |
| `/api/perfect-revision` | `GET`, `POST` | `app/api/perfect-revision/route.ts` | Serves seed cards from `data/perfect-revision.json` and syncs custom user cards with Supabase |
| `/api/ai` | `POST` | `app/api/ai/route.ts` | Proxies AI revision prompts to Gemini (`GEMINI_API_KEY`) or Groq (`GROQ_API_KEY`) without exposing keys to browser |

---

## 5. Domain Worlds Registry & Dynamic Loading

Domain Worlds (such as **OOP World**) are self-contained modular environments discovered automatically by Turbopack:

```typescript
// domains/registry.ts
import type { DomainDefinition } from "./types";

// Turbopack / Vite-compatible dynamic glob discovery
const modules = import.meta.glob<{ domain: DomainDefinition }>("./*.domain.ts", { eager: true });
const definitions = Object.values(modules).map((module) => module.domain);

export const domainRegistry = new Map(definitions.map((domain) => [domain.id, domain]));
export const enabledDomains = definitions.filter((domain) => domain.enabled);
export const getDomain = (id: string | null | undefined) => (id ? domainRegistry.get(id) : undefined);
```

### Domain World Lifecycle:
1. **Definition:** Each subject world exports a `domain: DomainDefinition` from `domains/<id>.domain.ts`.
2. **Registration:** `domains/registry.ts` registers all domain configs with zero boilerplate.
3. **Content Resolution:** `domains/content-loader.ts` joins the domain's configured flow files (`sources.flowIds`) with syllabus tree items (`sources.treeRootIds`).
4. **Shell Execution:** `components/worlds/DomainWorldShell.tsx` renders the responsive layout with sticky breadcrumbs, a 4-item mobile bottom dock, and smooth screen transitions.

---

## 6. PWA & Service Worker Offline Strategy

The progressive web app architecture ensures the revision dashboard remains accessible offline (e.g., during transit without cellular data):

- **Service Worker Location:** `public/sw.js` (registered in `app/layout.tsx`).
- **Cache Name:** `rbm-cache-v2`.
- **Navigation Requests:** **Network-First with Cache Fallback**. Fetches fresh server HTML when online; falls back to cached app shell when offline.
- **Static Assets (JS, CSS, SVGs, Fonts):** **Stale-While-Revalidate**. Serves cached assets instantly for zero-latency screen transitions while fetching updates in the background.

---

## 7. Cross-References

- For styling, tokens, and themes, see [04_DESIGN_SYSTEM.md](04_DESIGN_SYSTEM.md).
- For mobile responsive layout rules, see [05_MOBILE_FIRST_RESPONSIVE_RULES.md](05_MOBILE_FIRST_RESPONSIVE_RULES.md).
- For data schemas, storage keys, and Supabase sync, see [07_DATA_AND_STATE_MANAGEMENT.md](07_DATA_AND_STATE_MANAGEMENT.md).
- For known architectural edge cases and defects, see [14_KNOWN_ISSUES.md](14_KNOWN_ISSUES.md).
