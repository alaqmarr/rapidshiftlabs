# RapidShift Labs Control Panel — Design System (`DESIGN.md`)

## 1. Visual World: Midnight Sapphire & Crisp Studio Slate
Inspired by Dribbble DevOps/Cloud Admin control planes, Linear, Raycast, and Stripe:
- **Canvas & Surface Depth:**
  - **Light Mode (Crisp Studio Slate):** `--bg-canvas: #edf2f8` with subtle top cobalt atmospheric spotlight, elevated `--bg-surface: #ffffff` panels with multi-layer ambient shadow (`0 1px 2px rgba(15, 23, 42, 0.06), 0 10px 26px -14px rgba(15, 23, 42, 0.14)`), `--bg-subtle: #e4ebf5` tinted wells, and crisp `--border-hairline: #d4deec` borders.
  - **Dark Mode (Midnight Sapphire-Obsidian):** `--bg-canvas: #060a14` with subtle radial sapphire/cyan spotlight, elevated `--bg-surface: #0e1526` surfaces with specular inner top border (`inset 0 1px 0 rgba(255, 255, 255, 0.06)`), `--bg-subtle: #152038`, and crisp `--border-hairline: #1e2d4a` borders.
- **Persistent Midnight Command Sidebars:** Both Admin Console (`/admin/*`) and Client Portal (`/portal/*`) anchor the workspace inside a crisp dark midnight-navy navigation rail (`#0b1120`) with domain color-coded icons (Blue/Cobalt = Overview, Emerald = Commercial, Cyan = Infrastructure, Amber/Sky = Platform Services) and luminous cobalt gradient active nav pills.
- **Bento KPI Metrics & Functional Color:** `MetricStrip` renders spaced elevated KPI cards with colored top accent strips (`blue` accent, `emerald` healthy, `amber` warning, `rose` critical, `sky` neutral) and `font-mono tabular-nums` figures.
- **Interactive Motion & Ergonomics:** Apple `:active { transform: scale(0.975) }` feedback, `@starting-style` modal/drawer motion, swipe-down pointer dismissal on mobile sheets, `0ms` latency on `⌘K` Quick Search, and `prefers-reduced-motion` support.
