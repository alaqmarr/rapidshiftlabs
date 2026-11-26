# RapidShift Labs Control Panel — Design System (`DESIGN.md`)

## Identity & Visitor Mode
- **Mode:** **Operate** across Admin Control Plane (`/admin/*`) and Client Portal (`/portal/*`); **Read** across `/docs/*` and `/resources`; **Persuade / Trust** across `/`, `/status/*`, and embedded widgets (`/embed/*`).
- **Aesthetic Direction:** **Precision Steel & Electric Cobalt** — tactile industrial clarity with strict tabular metrics (`JetBrains Mono`), grotesk structural headings (`Space Grotesk`), and clean Geist sans prose.

## Color Tokens
- **Brand Primary (Electric Cobalt):** `#2563eb` (light) / `#3b82f6` (dark). Avoid violet/indigo/purple drifting across controls.
- **Surfaces:** `#f8fafc` canvas + `#ffffff` cards + `#e2e8f0` borders in Light mode; `#09090b` canvas + `#111113` cards + `#27272a` borders in Dark mode.
- **Semantics:** `emerald` (healthy / active / settled), `amber` (grace period / expiring / attention), `rose` (overdue / breached / outage), `zinc` (neutral / metadata).

## Interaction & Motion Rules
- **Keyboard shortcuts (Command Palette `⌘K`):** `0ms` instant mount/unmount — never animate high-frequency keyboard surfaces.
- **Buttons & Controls:** `140ms` `--ease-out` with subtle `:active { transform: scale(0.98) }`. Hover motion gated behind `@media (hover: hover) and (pointer: fine)`.
- **Modals & Drawers:** `@starting-style` from `scale(0.96)` (modals) or `translateX(100%)` (drawers), never `scale(0)`. Always support `Escape` close and accessible `aria-modal`.
- **Notifications:** Unified root `<Toaster />` (`sonner`, `richColors`, `theme="system"`) for ephemeral feedback; `useAlert()` modal reserved for high-signal diagnostic results or copyable credentials.
- **Mobile-Native Floor:** `viewportFit: "cover"`, `interactiveWidget: "resizes-content"`, `100dvh` / `min-h-dvh`, `16px` coarse-pointer inputs, `overscroll-behavior: contain` on drawers/lists, and minimum 44px touch targets on navigation controls.
