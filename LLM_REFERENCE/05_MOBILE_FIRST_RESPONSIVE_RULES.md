# 05_MOBILE_FIRST_RESPONSIVE_RULES.md — Mobile-First Design & Ergonomics

> **Context:** The non-negotiable 9:16 portrait smartphone baseline, Thumb Zone ergonomics, touch target standards, and responsive viewport testing matrix.

---

## 1. Mobile-First Primacy (Highest Repository Priority)

In **Revision Brain Map**, mobile-first is not a secondary responsive consideration—it is the **primary design baseline**:

1. **Primary Design Reference (9:16 Portrait):** The application is architected from the perspective of a student holding a smartphone in portrait orientation with one hand (e.g. 390 × 844 or 360 × 800).
2. **Adaptive Reference vs. Rigid Container:** 9:16 is a *design thinking model*, NOT a rigid CSS container constraint. Never wrap mobile views in artificial fixed-width iframes or letterbox frames. Layouts must adapt fluidly from 320px narrow phones up to 430px phablets.
3. **Mobile Implementation Rules:**
   - Design mobile interfaces first; tablet and desktop layouts are progressive enhancements.
   - All essential features—search, drawers, memory recall, flashcard unfolding, and flowchart inspection—must be 100% operational on mobile. **Never hide essential features to fit smaller viewports.**

---

## 2. Viewport Priority Hierarchy

When designing, testing, and verifying interfaces, follow this strict priority order:

| Tier | Category | Viewport Resolution | Design Priority & Strategy |
| :---: | :--- | :--- | :--- |
| **Tier 1** | **Modern Smartphone** | `360px – 430px` width (9:16) | **Highest Priority.** Full single-column layout, thumb-accessible bottom navigation. |
| **Tier 2** | **Compact Mobile** | `320px – 359px` width | Strict space conservation, zero horizontal overflow, compact badges. |
| **Tier 3** | **Mobile Landscape** | $\sim 800\text{px} \times 360\text{px}$ | Compressed vertical padding, scrollable drawers, auto-collapsing headers. |
| **Tier 4** | **Tablet** | `768px – 1023px` width | 2-column card grids, expanded side rail navigation, wider modals. |
| **Tier 5** | **Laptop** | `1024px – 1366px` width | Full notebook layout, multi-column subject grids, split tree browser. |
| **Tier 6** | **Desktop & Ultra-wide** | `1440px+` width | Max-width centered container (`max-w-7xl`), generous breathing room. |

---

## 3. Responsive Ergonomics & The "Thumb Zone"

Most mobile interactions occur one-handed using the thumb. Interface elements are positioned accordingly:

```
┌─────────────────────────────────────────┐
│              SMARTPHONE VIEWPORT        │
│                                         │
│   [ Hard to Reach (Top 25%) ]           │  <- Breadcrumb labels, chapter tags,
│   Metadata & Non-Interactive Reading    │     status indicators
│                                         │
├─────────────────────────────────────────┤
│                                         │
│   [ Natural Reach (Middle 25%) ]        │  <- Reading cards, code blocks,
│   Content Scroll Area                   │     flowchart canvas
│                                         │
├─────────────────────────────────────────┤
│                                         │
│   [ THE THUMB ZONE (Bottom 50%) ]       │  <- PRIMARY INTERACTION ZONE:
│   Primary Buttons, Drawer Drag-Handles, │     • Next / Prev Step buttons
│   Revision Checkboxes, Bottom Nav Docks │     • Voice dictation microphone
│                                         │     • "Mark Revised" checkboxes
└─────────────────────────────────────────┘
```

1. **Primary Actions in the Thumb Zone:** Bottom navigation bars, drawer drag handles, audio recording triggers, and card unfold toggles must sit in the lower 50% of the mobile viewport.
2. **Modal to Bottom-Sheet Adaptation:** Desktop centered modal dialogs must adapt on mobile viewports into **bottom-sheet drawers**:
   - `rounded-t-3xl` top corners.
   - Max height capped at `88dvh` (preserving visible background context).
   - Prominent tactile drag handle indicator at the top center.
   - Sticky thumb-accessible CTA button row pinned to the bottom.
3. **Safe-Area Insets:** Fixed header and bottom navigation bars must respect device safe areas:
   - `padding-bottom: env(safe-area-inset-bottom)`
   - `padding-top: env(safe-area-inset-top)`

---

## 4. Touch Targets & Interaction Latency

1. **44px Minimum Touch Target Rule:** All interactive buttons, icon buttons, checkbox toggles, and navigation pills must satisfy a minimum touch boundary of **$44\text{px} \times 44\text{px}$** (preferring **$48\text{px}$** on bottom navigation docks and primary drawers).
2. **Touch Latency Elimination:** Global CSS enforces immediate tap responsiveness:
   ```css
   html {
     touch-action: manipulation;
     -webkit-tap-highlight-color: transparent;
   }
   ```
3. **Tactile Feedback:** Apply `.touch-press` or `active:scale-[0.985]` with GPU-accelerated spring curves (`transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1)`) so every tap gives instant physical confirmation.
4. **Text Selection Ergonomics:** Note content and code blocks must remain selectable (`select-text`) for copy-pasting, while UI navigation pills and buttons must be unhighlightable (`select-none`) to prevent accidental blue highlight flashes during rapid tapping.

---

## 5. Zero Horizontal Window Scroll Invariant

> [!CAUTION]
> **Zero Horizontal Window Scroll:**  
> The root viewport must NEVER produce horizontal scroll bars. The application shell enforces `overflow-x: clip` or `overflow-x: hidden` on root containers.
>
> When rendering wide Markdown tables or preformatted code blocks:
> - Wrap tables in `.revision-content table` which enables local horizontal scrolling with `-webkit-overflow-scrolling: touch`.
> - Code snippets must wrap or use local `pre` scroll containers without pushing the outer card beyond the screen width.

---

## 6. Viewport Testing Matrix

Before declaring any feature complete, verify layout integrity across the following test resolutions:

| Viewport | Dimensions | Key Verification Checks |
| :--- | :---: | :--- |
| **Narrow Mobile** | `320 × 568` | Zero horizontal scroll; text wraps without clipping; buttons do not collide. |
| **Standard Mobile** | `360 × 800` | Header progress fits; bottom nav pills readable; drawers open cleanly. |
| **Modern Smartphone** | `390 × 844` | Natural 9:16 proportions; card margins balanced; safe-area insets respected. |
| **Large Smartphone** | `430 × 932` | Fluid font scaling; touch targets comfortably reachable. |
| **Tablet Viewport** | `768 × 1024` | 2-column card layout activates; drawers convert smoothly to wide panels. |
| **Laptop Viewport** | `1366 × 768` | Left notebook nav strip visible; multi-column subject grid; balanced whitespace. |
| **Desktop / Monitor** | `1920 × 1080` | Max-width shell (`max-w-7xl`); centered layout; crisp typography. |
