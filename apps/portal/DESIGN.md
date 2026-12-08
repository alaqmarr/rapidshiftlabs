# RapidShift Labs Control Panel — Design System (`DESIGN.md`)

## Identity & Visitor Mode
- **Mode:** **Operate** across Admin Control Plane (`/admin/*`) and Client Portal (`/portal/*`); **Read** across `/docs/*` and `/resources`; **Persuade / Trust** across `/`, `/status/*`, and embedded widgets (`/embed/*`).
- **Aesthetic Direction:** **Precision Steel & Electric Cobalt** — tactile industrial clarity with strict tabular metrics (`JetBrains Mono`), grotesk structural headings (`Space Grotesk`), and clean Geist sans prose (`data-type="software"`).

## Color & Surface Tokens
- **Brand Primary (Electric Cobalt):** `#2563eb` (light) / `#3b82f6` (dark). Avoid violet/indigo/purple drifting across controls.
- **Surfaces:** `#f8fafc` canvas + `#ffffff` cards + `#f1f5f9` elevated (`--surface-elevated`) + `#e2e8f0` subtle / `#cbd5e1` strong borders in Light mode; `#09090b` canvas + `#111113` cards + `#18181b` elevated + `#27272a` subtle / `#3f3f46` strong borders in Dark mode.
- **Container Measure:** Capped and centered `--container-max: 1280px` (`max-w-7xl mx-auto`) on marketing/docs/status shells so wide `1920px` displays grow gutters cleanly.
- **Semantics:** `emerald` (healthy / active / settled), `amber` (grace period / expiring / attention), `rose` (overdue / breached / outage), `zinc` (neutral / metadata).

## Floor, Choreography & Break-UI Rules
- **Hallmark Floor:** No decorative eyebrow pills, no tracked uppercase micro-labels on body/nav controls, no middle-dot-joined metadata strings, no arrows glued inline to link text, no decorative pulsing dots, no card-inside-card stacks, no purple-to-blue gradients, `overflow-x: clip` on `html` and `body`, visible `:focus-visible`, zero invented stats.
- **Keyboard & Control Shortcuts:** Command Palette (`⌘K`) and tab switchers mount at `0ms` instant latency — never animate high-frequency keyboard surfaces.
- **Buttons & Controls:** `140ms` `--ease-out` with `:active { transform: scale(0.98) }`. Hover lift gated behind `@media (hover: hover) and (pointer: fine)`.
- **Hero & Modal Motion:** One-shot `.rsl-hero-enter` (`0ms` → `55ms` → `95ms`) and `.rsl-section-enter` composite-only transforms (`transform`, `opacity`), zero `transition-all`, `@starting-style` dialogs/drawers with `Escape` close, and full `prefers-reduced-motion: reduce` + `prefers-reduced-transparency: reduce` fallbacks.
- **Break-UI Resilience:** `min-w-0` on flex/grid text columns, `shrink-0` on avatars/icons/actions, `overflow-wrap: anywhere` on long emails/IDs, `title` tooltips on truncated strings, and `tabular-nums` on all metrics/amounts/timestamps.
- **Notifications:** Unified root `<Toaster />` (`sileo`) for ephemeral feedback; `ConfirmActionDialog` / `HoldToConfirmButton` replacing native `window.confirm()`, and `useAlert()` reserved for diagnostic output and credentials.
- **Mobile-Native Floor:** `viewportFit: "cover"`, `interactiveWidget: "resizes-content"`, `100dvh` / `min-h-dvh`, `16px` coarse-pointer inputs, `overscroll-behavior: contain` on drawers/lists, and minimum 44px touch targets on navigation controls.
