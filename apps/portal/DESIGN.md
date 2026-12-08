# RapidShift Labs Control Panel — Design System (`DESIGN.md`)

## 1. Visual World: Alabaster & Obsidian Precision
- **Visitor Modes:**
  - **Operate** (`/admin/*`, `/portal/*`): Editorial calm paired with hairline instrument density. High scanability, instant interactions, zero visual clutter.
  - **Read** (`/docs/*`, `/resources`): Comfortable `68ch` prose measure, crisp code blocks, clear typographic hierarchy.
  - **Persuade / Trust** (`/`, `/status/*`, `/embed/*`, `/admin/login`, `/portal/login`): Single-section-per-screen clarity, capped `1280px` measure, real product surfaces.
- **Typography:**
  - **Primary UI & Display:** `Plus Jakarta Sans` (`--font-sans`) across headings, navigation, tables, forms, and body prose. Tight optical tracking (`-0.028em` to `-0.035em` on headings), balanced line wrapping.
  - **Telemetry & Code:** `JetBrains Mono` (`--font-mono`, `font-variant-numeric: tabular-nums`) strictly for figures, currencies, IDs, hashes, latency readouts, and code blocks.

## 2. Color & Surface Hierarchy
All colors flow through semantic tokens in [globals.css](file:///c:/Users/DELL/Downloads/rapidshiftlabs/apps/portal/src/app/globals.css):
- **Light Mode (Alabaster Paper):**
  - `--bg-canvas: #f6f6f3` · `--bg-surface: #ffffff` · `--bg-subtle: #efeee9`
  - `--border-hairline: #e4e2dc` · `--border-strong: #d1cec5`
  - `--ink-primary: #111113` · `--ink-secondary: #52525b` · `--ink-muted: #71717a`
  - `--accent: #1d4ed8` · `--accent-soft: rgba(29, 78, 216, 0.08)`
- **Dark Mode (Obsidian Slate):**
  - `--bg-canvas: #09090b` · `--bg-surface: #111114` · `--bg-subtle: #18181c`
  - `--border-hairline: #232329` · `--border-strong: #32323b`
  - `--ink-primary: #fafafa` · `--ink-secondary: #a1a1aa` · `--ink-muted: #71717a`
  - `--accent: #3b82f6` · `--accent-soft: rgba(59, 130, 246, 0.14)`
- **Semantic States:** Emerald (healthy/paid/online), Amber (grace/warning/expiring), Rose (overdue/breached/down). Zero purple or indigo drifts.

## 3. Shared UI Kit (`rsl-kit.tsx`)
Every page and feature view is composed from [rsl-kit.tsx](file:///c:/Users/DELL/Downloads/rapidshiftlabs/apps/portal/src/components/ui/rsl-kit.tsx):
- `PageHeader` — Title, concise subtitle, actions slot, hairline divider. Zero cluttered eyebrow pills.
- `MetricStrip` / `MetricItem` — Unified hairline-divided KPI band replacing fragmented box grids.
- `SurfacePanel` — Single-level surface container (no nested cards inside cards).
- `DataTableShell` — Crisp sticky hairline table frame with responsive overflow and built-in empty state.
- `StatusPill` — Restrained semantic status badge (static 6px indicator, never pulsing).
- `SegmentedTabs` — Instant segmented switcher with pointer-down tactile feedback.
- `ActionButton` — 40px/44px hit targets, crisp hover & `:active { transform: scale(0.975) }`, inline spinner support.
- `FluidModal` & `FluidDrawer` — Composite `@starting-style` motion, `Escape` & backdrop dismissal, `scroll-contain`, `pb-safe`, and 1:1 Pointer Events swipe-down dismissal on mobile sheets.

## 4. Non-Negotiable Craft Floor
- Zero `transition-all` (animate only composite `transform`/`opacity` or discrete `colors`).
- Zero `100vh`/`min-h-screen` (use `dvh` + `env(safe-area-inset-*)`).
- Zero decorative pulsing dots, eyebrow kickers, tracked uppercase body labels, or bullet/middot-joined metadata strings.
- Zero animation (`0ms`) on high-frequency keyboard toggles (`⌘K` Command Palette).
- All interactive metrics carry `tabular-nums`, and truncated text includes `title` attributes with `min-w-0` / `overflow-wrap: anywhere` resilience.
