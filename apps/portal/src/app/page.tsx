import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Activity,
  Terminal,
  ExternalLink,
  Server,
  Lock,
  Receipt,
  Code2,
} from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";
import { ControlPlaneShowcase } from "@/components/landing/control-plane-showcase";

const CORE_PILLARS = [
  {
    icon: Lock,
    title: "Sub-10ms Access Gating",
    description:
      "Enforce Active, Overdue, and Payment Required states across client apps using Ed25519 signed passes with automatic fail-open resilience.",
    accent: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  },
  {
    icon: Server,
    title: "SSH, PM2 and Nginx Ops",
    description:
      "Stream a live browser SSH terminal, inspect outdated OS and npm packages, edit remote .env files, and issue Let's Encrypt SSL certificates without manual Nginx syntax.",
    accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  {
    icon: Receipt,
    title: "Automated GST Billing and Contracts",
    description:
      "Track retainer tenures, issue SAC 998311 invoices with IGST/CGST/SGST calculation, issue credit notes, and generate audit-ready PDF vouchers.",
    accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
  {
    icon: Code2,
    title: "Embeddable Widgets and Telemetry",
    description:
      "Embed 23 live billing, fleet, status, and support widgets inside external apps via one rpk_live key, alongside cookieless Core Web Vitals tracking.",
    accent: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  },
];

export default function Home() {
  return (
    <div className="min-h-dvh flex flex-col bg-zinc-950 text-white antialiased">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      {/* Top Navigation */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-xl backdrop-saturate-150 sticky top-0 z-50 pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 group shrink-0">
            <RapidShiftLogo size={30} showWordmark={false} />
            <span className="font-steel font-bold text-sm sm:text-base tracking-tight text-white">
              RapidShift<span className="text-blue-400 hidden min-[360px]:inline">Labs</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2 shrink-0" aria-label="Primary navigation">
            <Link
              href="/docs"
              className="inline-flex items-center px-2.5 sm:px-3 min-h-10 text-xs font-medium rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors whitespace-nowrap shrink-0"
            >
              Docs
            </Link>
            <Link
              href="/resources"
              className="hidden md:inline-flex items-center px-3 min-h-10 text-xs font-medium rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors whitespace-nowrap shrink-0"
            >
              Resources
            </Link>
            <Link
              href="/status/system"
              className="hidden lg:inline-flex items-center px-3 min-h-10 text-xs font-medium rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors whitespace-nowrap shrink-0"
            >
              System Status
            </Link>
            <Link
              href="/admin/login"
              className="hidden sm:inline-flex items-center px-3 min-h-10 text-xs font-medium rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors whitespace-nowrap shrink-0"
            >
              Admin
            </Link>
            <Link
              href="/portal/login"
              className="inline-flex items-center px-3 sm:px-4 min-h-10 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-500 text-white shadow-sm shadow-blue-600/25 transition-colors whitespace-nowrap shrink-0"
            >
              Client Portal
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 w-full focus:outline-none">
        {/* Section 1: Split Workbench Hero (visible at 1280x800 without scroll) */}
        <section className="rsl-grid-surface border-b border-zinc-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5 text-left space-y-5 min-w-0">
              <h1
                className="rsl-hero-enter font-steel text-3xl sm:text-5xl xl:text-[3.25rem] font-extrabold tracking-tight leading-[1.06] text-white [overflow-wrap:break-word]"
                style={{ "--rsl-delay": "0ms", "--rsl-y": "12px" } as React.CSSProperties}
              >
                One control plane for client operations.
              </h1>

              <p
                className="rsl-hero-enter text-sm sm:text-base text-zinc-300 leading-relaxed max-w-xl"
                style={{ "--rsl-delay": "55ms", "--rsl-y": "8px" } as React.CSSProperties}
              >
                Unify GST billing, Ed25519 access gating, SSH and PM2 server ops, Nginx SSL provisioning, SLA ticketing, and embeddable widgets.
              </p>

              <div
                className="rsl-hero-enter flex flex-wrap items-center gap-3 pt-1"
                style={{ "--rsl-delay": "95ms", "--rsl-y": "6px" } as React.CSSProperties}
              >
                <Link
                  href="/portal/login"
                  className="inline-flex items-center gap-2 px-5 min-h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-sm shadow-blue-600/25 transition-colors shrink-0"
                >
                  <span>Open Client Portal</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-2 px-4 min-h-11 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-sm font-semibold transition-colors shrink-0"
                >
                  <span>Admin Console</span>
                </Link>
              </div>

              <div className="pt-1">
                <Link
                  href="/docs"
                  className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors py-1"
                >
                  <Terminal className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>Read SDK guides and OpenAPI 3.1 reference</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <ControlPlaneShowcase />
            </div>
          </div>
        </section>

        {/* Section 2: Core Platform Pillars */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-steel text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Built for operators who run client infrastructure end to end
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Every commercial, runtime, and support workflow shares a single source of truth backed by WAL-mode SQLite.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {CORE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-6 space-y-3"
                >
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${pillar.accent}`}>
                    <Icon className="w-5 h-5 shrink-0" />
                  </div>
                  <h3 className="font-steel text-lg font-bold text-white">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 3: Dual Workspace Entry */}
        <section className="border-t border-zinc-800/80 bg-zinc-900/25">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-steel text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Two dedicated workspaces, strict role isolation
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Operators manage the fleet, billing, and entitlement overrides; client tenants access only their own infrastructure and commercial records.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Link
                href="/admin/login"
                className="hover-lift group rounded-2xl border border-zinc-800 bg-zinc-900 hover:border-blue-500/50 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/25 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                  </div>
                  <h3 className="font-steel text-xl font-bold text-white group-hover:text-blue-400 transition-colors">
                    Admin Console
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Manage organizations, contract autopilots, GST invoicing, Oracle SSH nodes, Nginx SSL certificates, vault credentials, and RBAC staff roles.
                  </p>
                </div>
                <div className="pt-4 border-t border-zinc-800 flex items-center justify-between text-xs font-semibold text-zinc-200 group-hover:text-blue-400 transition-colors">
                  <span>Sign In to Admin Console</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </div>
              </Link>

              <Link
                href="/portal/login"
                className="hover-lift group rounded-2xl border border-zinc-800 bg-zinc-900 hover:border-blue-500/50 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/25 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <Activity className="w-5 h-5 shrink-0" />
                  </div>
                  <h3 className="font-steel text-xl font-bold text-white group-hover:text-blue-400 transition-colors">
                    Client Portal
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Review active contracts, download GST invoices, restart mapped PM2 services, reveal audited vault secrets, and track SLA support threads.
                  </p>
                </div>
                <div className="pt-4 border-t border-zinc-800 flex items-center justify-between text-xs font-semibold text-blue-400 group-hover:text-blue-300 transition-colors">
                  <span>Sign In to Client Portal</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* Section 4: Developer & API Integration Band */}
        <section className="border-t border-zinc-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-6 space-y-3 min-w-0">
              <h2 className="font-steel text-xl sm:text-2xl font-bold tracking-tight text-white">
                TypeScript SDK, Webhooks and OpenAPI 3.1
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Integrate access verification into Next.js or Express middleware and embed client widgets with minimal setup.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  href="/docs"
                  className="inline-flex items-center px-3.5 min-h-10 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-xs font-semibold text-zinc-100 transition-colors"
                >
                  Integration Guides
                </Link>
                <Link
                  href="/docs/api"
                  className="inline-flex items-center px-3.5 min-h-10 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-xs font-medium text-zinc-300 transition-colors"
                >
                  API Reference
                </Link>
                <Link
                  href="/resources"
                  className="inline-flex items-center px-3.5 min-h-10 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-xs font-medium text-zinc-300 transition-colors"
                >
                  Runbooks
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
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

      {/* Footer */}
      <footer className="border-t border-zinc-800/80 py-6 pb-safe px-4 sm:px-6 lg:px-8 w-full">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <RapidShiftLogo size={18} />
            <span>&copy; {new Date().getFullYear()} RapidShift Labs. All rights reserved.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/docs" className="hover:text-white transition-colors py-1">Docs</Link>
            <Link href="/docs/api" className="hover:text-white transition-colors py-1">API Reference</Link>
            <Link href="/resources" className="hover:text-white transition-colors py-1">Resources</Link>
            <Link href="/status/system" className="hover:text-white transition-colors py-1">System Status</Link>
            <Link href="/openapi.json" target="_blank" className="hover:text-white transition-colors inline-flex items-center gap-1 py-1">
              <span>OpenAPI Spec</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
