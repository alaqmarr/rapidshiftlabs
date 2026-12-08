import Link from "next/link";
import {
  ArrowRight,
  Terminal,
  ExternalLink,
  ShieldCheck,
  Activity,
} from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";
import { ControlPlaneShowcase } from "@/components/landing/control-plane-showcase";

const CAPABILITIES = [
  {
    name: "Sub-10ms Access Gating",
    summary:
      "Enforce Active, Grace Period, and Payment Required states across client apps using Ed25519 signed passes with automatic fail-open resilience.",
    spec: "Ed25519 / 300s TTL / Fail-open cache",
  },
  {
    name: "SSH, PM2 & Nginx Operations",
    summary:
      "Open a live browser SSH terminal, inspect outdated OS and npm packages, edit remote .env files, and issue Let's Encrypt SSL certificates directly.",
    spec: "Web PTY / SFTP / Certbot SSL",
  },
  {
    name: "Automated GST Billing & Retainers",
    summary:
      "Track retainer tenures, issue SAC 998311 invoices with IGST/CGST/SGST calculation, issue credit notes, and generate audit-ready PDF vouchers.",
    spec: "SAC 998311 / PDF / Auto-dunning",
  },
  {
    name: "23 Embeddable Widgets & Web Vitals",
    summary:
      "Mount billing, server telemetry, domain uptime, and support widgets inside external apps via one rpk_live key alongside cookieless Core Web Vitals.",
    spec: "Shadow DOM / iFrame / t.js telemetry",
  },
];

export default function Home() {
  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] antialiased">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      {/* Top Navigation */}
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl sticky top-0 z-50 pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <RapidShiftLogo size={30} showWordmark={false} />
            <span className="font-bold text-sm sm:text-base tracking-tight text-[var(--ink-primary)]">
              RapidShift<span className="text-[var(--accent-signal)] hidden min-[360px]:inline">Labs</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2 shrink-0" aria-label="Primary navigation">
            <Link
              href="/docs"
              className="inline-flex items-center px-2.5 sm:px-3 min-h-10 text-xs font-medium rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0"
            >
              Docs
            </Link>
            <Link
              href="/resources"
              className="hidden md:inline-flex items-center px-3 min-h-10 text-xs font-medium rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0"
            >
              Resources
            </Link>
            <Link
              href="/status/system"
              className="hidden lg:inline-flex items-center px-3 min-h-10 text-xs font-medium rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0"
            >
              System Status
            </Link>
            <Link
              href="/admin/login"
              className="hidden sm:inline-flex items-center px-3 min-h-10 text-xs font-medium rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0"
            >
              Admin
            </Link>
            <Link
              href="/portal/login"
              className="inline-flex items-center px-3.5 sm:px-4 min-h-10 text-xs font-semibold rounded-xl bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              Client Portal
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 w-full focus:outline-none">
        {/* Hero Band — Single Workbench Screen */}
        <section className="rsl-grid-surface border-b border-[var(--border-hairline)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-18 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5 text-left space-y-5 min-w-0">
              <h1
                className="rsl-hero-enter text-fluid-hero font-extrabold text-[var(--ink-primary)] [overflow-wrap:break-word]"
                style={{ "--rsl-delay": "0ms", "--rsl-y": "10px" } as React.CSSProperties}
              >
                One control plane for client operations.
              </h1>

              <p
                className="rsl-hero-enter text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-lg"
                style={{ "--rsl-delay": "50ms", "--rsl-y": "8px" } as React.CSSProperties}
              >
                Unify GST billing, Ed25519 access gating, SSH and PM2 fleet operations, Nginx SSL provisioning, SLA ticketing, and embeddable widgets.
              </p>

              <div
                className="rsl-hero-enter flex flex-wrap items-center gap-3 pt-1"
                style={{ "--rsl-delay": "90ms", "--rsl-y": "6px" } as React.CSSProperties}
              >
                <Link
                  href="/portal/login"
                  className="inline-flex items-center gap-2 px-5 min-h-11 rounded-xl bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-sm font-semibold shadow-xs transition-colors shrink-0"
                >
                  <span>Open Client Portal</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-2 px-4 min-h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-sm font-semibold transition-colors shrink-0"
                >
                  <span>Admin Console</span>
                </Link>
              </div>

              <div className="pt-1">
                <Link
                  href="/docs"
                  className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors py-1"
                >
                  <Terminal className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
                  <span>Read SDK guides and OpenAPI 3.1 reference</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <ControlPlaneShowcase />
            </div>
          </div>
        </section>

        {/* Architecture Index — Editorial Hairline Rows */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 space-y-3 min-w-0">
              <h2 className="text-fluid-title font-bold text-[var(--ink-primary)]">
                Built for teams managing client systems end to end.
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                Every billing event, process state, domain check, and support ticket shares one WAL-mode SQLite database with strict tenant isolation.
              </p>
            </div>

            <div className="lg:col-span-8 min-w-0 border-t border-b border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
              {CAPABILITIES.map((cap) => (
                <div
                  key={cap.name}
                  className="py-5 sm:py-6 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 sm:gap-6"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <h3 className="text-base font-bold text-[var(--ink-primary)]">
                      {cap.name}
                    </h3>
                    <p className="text-sm text-[var(--ink-secondary)] leading-relaxed max-w-2xl">
                      {cap.summary}
                    </p>
                  </div>
                  <div className="text-xs font-mono text-[var(--ink-muted)] shrink-0 tabular-nums">
                    {cap.spec}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Workspace Entry Strip — Dual Segregated Realms */}
        <section className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-fluid-title font-bold text-[var(--ink-primary)]">
                Two dedicated workspaces, separated at login
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                Staff operators manage servers, contracts, and billing rules; client teams inspect their own services, invoices, and support SLA queue.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Link
                href="/admin/login"
                className="hover-lift group rsl-surface-card p-6 sm:p-8 flex flex-col justify-between gap-6 hover:border-[var(--accent-signal)] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-xl font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent-signal)] transition-colors">
                      Admin Console
                    </h3>
                    <ShieldCheck className="w-5 h-5 text-[var(--accent-signal)] shrink-0" />
                  </div>
                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                    Onboard client organizations, manage retainers and GST invoicing, inspect Oracle SSH nodes, provision Nginx SSL certificates, and assign RBAC staff roles.
                  </p>
                </div>
                <div className="pt-4 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent-signal)] transition-colors">
                  <span>Sign in to Admin Console</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </div>
              </Link>

              <Link
                href="/portal/login"
                className="hover-lift group rsl-surface-card p-6 sm:p-8 flex flex-col justify-between gap-6 hover:border-[var(--accent-signal)] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-xl font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent-signal)] transition-colors">
                      Client Portal
                    </h3>
                    <Activity className="w-5 h-5 text-[var(--accent-signal)] shrink-0" />
                  </div>
                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                    Review active contracts, download GST invoices, restart mapped PM2 services with live log inspection, reveal audited vault secrets, and track SLA tickets.
                  </p>
                </div>
                <div className="pt-4 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs font-semibold text-[var(--accent-signal)]">
                  <span>Sign in to Client Portal</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* SDK & OpenAPI Strip */}
        <section className="border-t border-[var(--border-hairline)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-3 min-w-0">
              <h2 className="text-fluid-h2 font-bold text-[var(--ink-primary)]">
                TypeScript SDK, Webhooks and OpenAPI 3.1
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                Verify client entitlements inside Next.js or Express middleware and mount shadow DOM widgets with a single API key.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  href="/docs"
                  className="inline-flex items-center px-3.5 min-h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                >
                  Integration Guides
                </Link>
                <Link
                  href="/docs/api"
                  className="inline-flex items-center px-3.5 min-h-10 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-xs font-medium text-[var(--ink-secondary)] transition-colors"
                >
                  API Reference
                </Link>
                <Link
                  href="/resources"
                  className="inline-flex items-center px-3.5 min-h-10 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-xs font-medium text-[var(--ink-secondary)] transition-colors"
                >
                  Runbooks
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0 rounded-2xl border border-zinc-800 bg-zinc-950 p-4 sm:p-5 text-zinc-100 shadow-lg">
              <div className="text-xs font-mono text-zinc-400 mb-2">
                @rapidshift/sdk middleware verification
              </div>
              <pre className="text-xs font-mono text-blue-300 overflow-x-auto leading-relaxed">
                <code>{`import { createAccessGate } from "@rapidshift/sdk";

const gate = createAccessGate({
  baseUrl: "https://rsl.alaqmar.dev",
  apiKey: process.env.RAPIDSHIFT_API_KEY!,
});

const status = await gate.verify(clientId);`}</code>
              </pre>
            </div>
          </div>
        </section>
      </main>

      {/* Single-line Grounded Footer */}
      <footer className="border-t border-[var(--border-hairline)] py-6 pb-safe px-4 sm:px-6 lg:px-8 w-full bg-[var(--bg-surface)]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--ink-secondary)]">
          <div className="flex items-center gap-2">
            <RapidShiftLogo size={18} />
            <span>&copy; {new Date().getFullYear()} RapidShift Labs. All rights reserved.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/docs" className="hover:text-[var(--ink-primary)] transition-colors py-1">Docs</Link>
            <Link href="/docs/api" className="hover:text-[var(--ink-primary)] transition-colors py-1">API Reference</Link>
            <Link href="/resources" className="hover:text-[var(--ink-primary)] transition-colors py-1">Resources</Link>
            <Link href="/status/system" className="hover:text-[var(--ink-primary)] transition-colors py-1">System Status</Link>
            <Link
              href="/openapi.json"
              target="_blank"
              className="hover:text-[var(--ink-primary)] transition-colors inline-flex items-center gap-1 py-1"
            >
              <span>OpenAPI Spec</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
