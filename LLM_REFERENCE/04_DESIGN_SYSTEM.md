# 04_DESIGN_SYSTEM.md — Design System, Tokens & Visual Aesthetics

> **Context:** The Matte Manga Collage × Editorial Scrapbook visual design system, semantic CSS tokens, 60-25-10-5 distribution, 3 themes, and WCAG AA accessibility standards.

---

## 1. Visual Direction & Aesthetic Philosophy

The interface of **Revision Brain Map** harmonizes three design philosophies:

1. **Editorial Magazine:** Generous breathing room, structured typographic hierarchy, elegant serif display headings, and high-contrast ink legibility.
2. **Matte Manga Collage & Vintage Scrapbook:** Tactile layered paper cards, physical hairline borders (`border border-[var(--border)]`), offset backing cards (`.collage-offset`), subtle paper halftone textures (`.paper-dot-bg`), and chapter badges (`CH. 01`, `VOL. 02`).
3. **Physical Paper Terminal:** Clean code blocks, monospace metadata, Big-O badges, and quick-toggle revision ticks without blinding neon or cybernetic glows.

Elevation is achieved purely through tactile paper borders and soft tinted paper shadows (`var(--shadow-paper)`, `var(--shadow-card)`, `var(--shadow-float)`), **never harsh pitch-black drop shadows**.

---

## 2. The 60-25-10-5 Color Distribution Rule

Every screen and card adheres strictly to a 4-tier color ratio:

```
┌────────────────────────────────────────────────────────────────────────┐
│ 60% TINTED NEUTRAL CANVAS                                             │
│ Warm cream (--bg-paper: #FAF8F5) and frost canvas (--bg: #F1F7F7)      │
├───────────────────────────────────┬────────────────────────────────────┤
│ 25% PASTEL SURFACES               │ 10% EXPRESSIVE ACCENTS             │
│ Blush pink, mint mist, lavender,  │ Dusty rose, glacier aqua,          │
│ peach blush, and sage stone       │ butter yellow, and lilac           │
├───────────────────────────────────┴────────────────────────────────────┤
│ 5% STRUCTURAL ANCHORS                                                 │
│ Deep sage (--anchor-sage), charcoal, and dark ink (--text: #181A1F)   │
└────────────────────────────────────────────────────────────────────────┘
```

- **60% Tinted Neutral Canvas:** Soft backgrounds that eliminate screen glare during marathon study sessions (`--bg`, `--bg-paper`, `--surface`).
- **25% Pastel Card Surfaces:** Tactile card fills (`--pastel-blush`, `--pastel-mint`, `--pastel-lavender`, `--pastel-peach`, `--pastel-sage`).
- **10% Expressive Semantic Accents:** Chapter tags, active tabs, progress bars, and focus indicators (`--part-1-accent` through `--part-4-accent`).
- **5% Structural Anchors:** High-contrast text ink (`--text`), divider lines, and primary call-to-action buttons.

---

## 3. The Three Distinct Theme Modes

Themes switch instantly by toggling `document.documentElement.dataset.theme`:

| Theme Mode | Identifier | Visual Mood | Canvas (`--bg`) | Surface (`--surface`) | Text Ink (`--text`) | Signature Accent |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Light** | `[data-theme="light"]` | Frost White & Blush Editorial | `#F1F7F7` | `#FAF8F5` | `#181A1F` | Dusty Rose (`#9B485F`) |
| **Warm** | `[data-theme="warm"]` | Matte Manga Collage & Vintage Sepia | `#FAF8F5` | `#FFFDF9` | `#181A1F` | Terracotta Rose (`#8F3D54`) |
| **Dark** | `[data-theme="dark"]` | Muted Aubergine & Charcoal Studio | `#1E1E1E` | `#26232B` | `#EFEAE2` | Rose Quartz (`#E8AEBA`) |

> [!NOTE]
> **Dark Mode is Zero-Neon:** Dark mode uses deep charcoal slate (`#1E1E1E`) and quiet aubergine surfaces (`#26232B`) with luminous pastel text (`#F2B6B8`, `#9FD2DC`, `#B7DDD0`, `#D6C1E8`). It explicitly forbids blinding neon or cyberpunk colors.

---

## 4. Complete Semantic CSS Token Inventory

All variables are defined in [app/globals.css](file:///c:/Users/Atharv/Downloads/my%20projects%20and%20github%20repos/revision-brain-map/app/globals.css):

### 4.1 Part / Section Identities
- **Part 1 (Core Fundamentals):** Accent `--part-1-accent`, Badge `--part-1-badge`, Tint `--part-1-tint`, Border `--part-1-border`.
- **Part 2 (DSA & Algorithmic Patterns):** Accent `--part-2-accent`, Badge `--part-2-badge`, Tint `--part-2-tint`, Border `--part-2-border`.
- **Part 3 (Technical & Systems):** Accent `--part-3-accent`, Badge `--part-3-badge`, Tint `--part-3-tint`, Border `--part-3-border`.
- **Part 4 (Prompts & Behavioral):** Accent `--part-4-accent`, Badge `--part-4-badge`, Tint `--part-4-tint`, Border `--part-4-border`.

### 4.2 6-State Task & Revision Status Tokens
Used for checkboxes, badges, and progress cards:

| Status Key | Semantic Token Group | Light / Warm Surface | Dark Surface | Text Token |
| :--- | :--- | :--- | :--- | :--- |
| `completed` | `--status-completed-*` | Dusty Pink (`#F7CBCA`) | `rgba(247, 203, 202, 0.16)` | `#8F3D54` / `#F2B6B8` |
| `not-done` | `--status-not-done-*` | Soft Aqua (`#CFE7E9`) | `rgba(153, 205, 216, 0.16)` | `#21555E` / `#9FD2DC` |
| `incomplete` | `--status-incomplete-*` | Soft Peach (`#F3C3B2`) | `rgba(243, 195, 178, 0.16)` | `#6E3523` / `#F0BEA9` |
| `in-progress` | `--status-in-progress-*` | Lavender (`#E6DAFA`) | `rgba(214, 193, 232, 0.17)` | `#482D6B` / `#D6C1E8` |
| `pending` | `--status-pending-*` | Butter Gold (`#FFE39A`) | `rgba(255, 227, 154, 0.16)` | `#5C4105` / `#FFE39A` |
| `reviewed` | `--status-reviewed-*` | Mint Sage (`#DAEBE3`) | `rgba(218, 235, 227, 0.16)` | `#2F4032` / `#B7DDD0` |

### 4.3 Content Block Markers
For study notes and structured callout boxes:
- `[IMP]` (Important Anchor): `--marker-imp-bg`, `--marker-imp-text`, `--marker-imp-border`.
- `[DEF]` (Definition): `--marker-def-bg`, `--marker-def-text`, `--marker-def-border`.
- `[TRICK]` (Exam / Interview Trick): `--marker-trick-bg`, `--marker-trick-text`, `--marker-trick-border`.
- `[TODO]` (Planned Topic): `--marker-todo-bg`, `--marker-todo-text`, `--marker-todo-border`.

### 4.4 React Flow & Flowchart Tokens
- Canvas background: `--xy-canvas-bg`
- Grid dots: `--xy-grid-dot`
- Connecting edges: `--xy-edge-stroke`, `--xy-edge-active`
- Node containers: `--xy-node-bg`, `--xy-node-border`
- Floating controls: `--xy-controls-bg`, `--xy-controls-text`
- Minimap: `--xy-minimap-bg`, `--xy-minimap-mask`
- Scrim backdrops: `--backdrop-scrim`

---

## 5. Typography Scale & Font Pairing

```
Playfair Display (Serif)      Plus Jakarta Sans (Sans-Serif)      JetBrains Mono (Monospace)
Page titles, chapter heads,   Body text, card summaries,        Syllabus codes, Big-O,
and milestone statistics      buttons, and drawer labels         code blocks, and timestamps
```

1. **`font-display` (`Playfair_Display`):** Used for chapter mastheads, section introductions, and large numbers (`text-3xl`, `text-4xl`).
2. **`font-sans` (`Plus_Jakarta_Sans`):** Standard user interface text, navigation labels, and card descriptions (`text-sm`, `text-base`). Minimum 14px on mobile to prevent iOS auto-zoom.
3. **`font-mono` (`JetBrains_Mono`):** Code snippets, Big-O tags (`O(n log n)`), hierarchical node codes (`1.5.1-D1`), and metadata badges (`text-xs`).

---

## 6. Tactile Utility Classes

- `.collage-card`: Background `--surface`, 1px solid `--border`, soft paper shadow.
- `.collage-offset`: Adds a physical offset shadow (`--shadow-collage`) mimicking physical paper pasted onto cardboard.
- `.paper-dot-bg`: Subtle halftone dot texture overlay.
- `.touch-press`: Immediate tactile press feedback (`transform: scale(0.985)` with spring transition).
- `.border-1\.5`: Crisp 1.5px hairline border.

---

## 7. Zero Hardcoded Colors Invariant

> [!CAUTION]
> **Zero Hardcoded Colors Rule:**  
> Never write raw hex (`#ffffff`, `#1e1e1e`), RGB/RGBA, or Tailwind utility colors (`text-white`, `bg-white`, `bg-zinc-900`, `text-emerald-600`) in any component.
> Every color must use semantic CSS variable references:
> ```tsx
> // WRONG:
> <div className="bg-white text-zinc-900 border-zinc-200" />
>
> // CORRECT:
> <div className="bg-[var(--surface)] text-[var(--text)] border-[var(--border)]" />
> ```

---

## 8. WCAG AA Contrast Compliance

All text and boundary pairs satisfy WCAG 2.2 AA standards across all three themes:
- **Normal body text ($\mathbf{< 18\text{pt}}$):** Minimum contrast ratio of **4.5:1** against underlying surface.
- **Large text ($\mathbf{\ge 18\text{pt}}$ or bold $\mathbf{\ge 14\text{pt}}$):** Minimum contrast ratio of **3.0:1**.
- **Interactive UI components & borders:** Minimum contrast ratio of **3.0:1** against adjacent background.
