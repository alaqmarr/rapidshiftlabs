import Link from "next/link";
import {
  ArrowRight,
  Terminal,
  ExternalLink,
  ShieldCheck,
  Activity,
  Lock,
  Server,
  Receipt,
  Code2,
} from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";
import { ControlPlaneShowcase } from "@/components/landing/control-plane-showcase";

const BENTO_CAPABILITIES = [
  {
    name: "Sub-10ms Access Gating",
    summary:
      "Enforce Active, Grace Period, and Payment Required states across client apps using Ed25519 signed passes with automatic fail-open resilience.",
    spec: "Ed25519 / 300s TTL",
    icon: Lock,
    iconStyle: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    glowStyle: "bg-blue-500/15",
    topBorder: "border-t-2 border-t-blue-500",
    spanClass: "lg:col-span-7",
  },
  {
    name: "SSH, PM2 & Nginx Ops",
    summary:
      "Stream a browser SSH terminal, inspect OS & npm updates, edit remote .env files, and issue Let's Encrypt SSL certificates directly.",
    spec: "Web PTY / SFTP / SSL",
    icon: Server,
    iconStyle: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
    glowStyle: "bg-cyan-500/15",
    topBorder: "border-t-2 border-t-cyan-500",
    spanClass: "lg:col-span-5",
  },
  {
    name: "Automated GST Billing",
    summary:
      "Track retainer tenures, generate SAC 998311 invoices with IGST/CGST/SGST calculation, issue credit notes, and export PDF vouchers.",
    spec: "SAC 998311 / Auto-dunning",
    icon: Receipt,
    iconStyle: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    glowStyle: "bg-emerald-500/15",
    topBorder: "border-t-2 border-t-emerald-500",
    spanClass: "lg:col-span-5",
  },
  {
    name: "23 Live Embeddable Widgets & Telemetry",
    summary:
      "Mount billing, server telemetry, domain uptime, and support widgets inside client apps via one rpk_live key alongside Core Web Vitals.",
    spec: "Shadow DOM / t.js",
    icon: Code2,
    iconStyle: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    glowStyle: "bg-sky-500/15",
    topBorder: "border-t-2 border-t-sky-500",
    spanClass: "lg:col-span-7",
  },
];

export default function Home() {
  return (
    <div className="min-h-dvh flex flex-col bg-[#060a14] text-slate-100 antialiased relative overflow-x-clip">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      {/* Ambient Top Sapphire / Cyan Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[560px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(37,99,235,0.28),transparent_70%)]"
      />

      {/* Frosted Midnight Navigation */}
      <header className="border-b border-slate-800/80 bg-[#060a14]/80 backdrop-blur-xl sticky top-0 z-50 pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <RapidShiftLogo size={30} showWordmark={false} />
            <span className="font-bold text-sm sm:text-base tracking-tight text-white">
              RapidShift<span className="text-blue-400 hidden min-[360px]:inline">Labs</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2 shrink-0" aria-label="Primary navigation">
            <Link
              href="/docs"
              className="inline-flex items-center px-2.5 sm:px-3 min-h-10 text-xs font-medium rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
            >
              Docs
            </Link>
            <Link
              href="/resources"
              className="hidden md:inline-flex items-center px-3 min-h-10 text-xs font-medium rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
            >
              Resources
            </Link>
            <Link
              href="/status/system"
              className="hidden lg:inline-flex items-center px-3 min-h-10 text-xs font-medium rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
            >
              System Status
            </Link>
            <Link
              href="/admin/login"
              className="hidden sm:inline-flex items-center px-3 min-h-10 text-xs font-medium rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0"
            >
              Admin
            </Link>
            <Link
              href="/portal/login"
              className="inline-flex items-center px-3.5 sm:px-4 min-h-10 text-xs font-semibold rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white shadow-md shadow-blue-600/30 transition-colors whitespace-nowrap shrink-0"
            >
              Client Portal
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 w-full focus:outline-none">
        {/* Hero Band — Luminous Workbench */}
        <section className="rsl-grid-surface border-b border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-18 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5 text-left space-y-5 min-w-0">
              <h1
                className="rsl-hero-enter text-fluid-hero font-extrabold text-white [overflow-wrap:break-word]"
                style={{ "--rsl-delay": "0ms", "--rsl-y": "10px" } as React.CSSProperties}
              >
                One control plane for{" "}
                <span className="text-sky-400">client operations.</span>
              </h1>

              <p
                className="rsl-hero-enter text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg"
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
                  className="inline-flex items-center gap-2 px-5 min-h-11 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/30 transition-colors shrink-0"
                >
                  <span>Open Client Portal</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-2 px-4 min-h-11 rounded-xl border border-slate-700 bg-[#0e1526] hover:bg-slate-800 hover:border-slate-600 text-slate-100 text-sm font-semibold transition-colors shrink-0"
                >
                  <span>Admin Console</span>
                </Link>
              </div>

              <div className="pt-1">
                <Link
                  href="/docs"
                  className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-cyan-300 transition-colors py-1"
                >
                  <Terminal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>Read SDK guides and OpenAPI 3.1 reference</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <ControlPlaneShowcase />
            </div>
          </div>
        </section>

        {/* Asymmetric Color-Coded Bento Architecture Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-fluid-title font-bold text-white">
              Built for teams running client systems end to end.
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Billing, process telemetry, SSL status, and support workflows share one WAL-mode SQLite database with strict tenant isolation.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {BENTO_CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.name}
                  className={`${cap.spanClass} ${cap.topBorder} hover-lift relative overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0c1324] p-6 sm:p-7 flex flex-col justify-between gap-6`}
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none -top-10 -right-10 absolute w-40 h-40 rounded-full blur-2xl ${cap.glowStyle}`}
                  />
                  <div className="relative flex items-start justify-between gap-4">
                    <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${cap.iconStyle}`}>
                      <Icon className="w-5 h-5 shrink-0" />
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300 tabular-nums shrink-0">
                      {cap.spec}
                    </span>
                  </div>
                  <div className="relative space-y-1.5">
                    <h3 className="text-lg font-bold text-white">{cap.name}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{cap.summary}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Dual Workspace Entry — Distinct Contrast Cards */}
        <section className="border-t border-slate-800/80 bg-[#090f1d]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-fluid-title font-bold text-white">
                Two dedicated workspaces, isolated at login
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Operators manage servers, contracts, and billing rules; client organizations inspect their own infrastructure and SLA queue.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Link
                href="/admin/login"
                className="hover-lift group relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0e1526] hover:border-blue-500/60 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
              >
                <div aria-hidden="true" className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-blue-500/12 blur-2xl" />
                <div className="relative space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                  </div>
                  <h3 className="text-xl font-bold text-white group-hover:text-blue-400 transition-colors">
                    Admin Console
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Onboard client organizations, manage retainers and GST invoicing, inspect Oracle SSH nodes, provision Nginx SSL certificates, and assign RBAC staff roles.
                  </p>
                </div>
                <div className="relative pt-4 border-t border-slate-800/90 flex items-center justify-between text-xs font-semibold text-slate-200 group-hover:text-blue-400 transition-colors">
                  <span>Sign in to Admin Console</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </div>
              </Link>

              <Link
                href="/portal/login"
                className="hover-lift group relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0e1526] hover:border-emerald-500/60 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
              >
                <div aria-hidden="true" className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-emerald-500/12 blur-2xl" />
                <div className="relative space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                    <Activity className="w-5 h-5 shrink-0" />
                  </div>
                  <h3 className="text-xl font-bold text-white group-hover:text-emerald-400 transition-colors">
                    Client Portal
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Review active contracts, download GST invoices, restart mapped PM2 services with live logs, reveal audited vault secrets, and track SLA tickets.
                  </p>
                </div>
                <div className="relative pt-4 border-t border-slate-800/90 flex items-center justify-between text-xs font-semibold text-emerald-400">
                  <span>Sign in to Client Portal</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* Developer SDK & OpenAPI Band */}
        <section className="border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-3 min-w-0">
              <h2 className="text-fluid-h2 font-bold text-white">
                TypeScript SDK, Webhooks &amp; OpenAPI 3.1
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Verify client entitlements inside Next.js or Express middleware and mount shadow DOM widgets with a single API key.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  href="/docs"
                  className="inline-flex items-center px-3.5 min-h-10 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 text-xs font-semibold text-white shadow-sm shadow-blue-600/25 hover:from-blue-400 hover:to-blue-500 transition-colors"
                >
                  Integration Guides
                </Link>
                <Link
                  href="/docs/api"
                  className="inline-flex items-center px-3.5 min-h-10 rounded-xl bg-[#0e1526] border border-slate-800 hover:border-slate-600 text-xs font-medium text-slate-200 transition-colors"
                >
                  API Reference
                </Link>
                <Link
                  href="/resources"
                  className="inline-flex items-center px-3.5 min-h-10 rounded-xl bg-[#0e1526] border border-slate-800 hover:border-slate-600 text-xs font-medium text-slate-200 transition-colors"
                >
                  Runbooks
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-800 bg-[#0b1120] p-4 sm:p-5 text-slate-100 shadow-2xl">
              <div className="text-xs font-mono text-cyan-400 mb-2">
                @rapidshift/sdk middleware verification
              </div>
              <pre className="text-xs font-mono text-sky-300 overflow-x-auto leading-relaxed">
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

      <footer className="border-t border-slate-800/80 py-6 pb-safe px-4 sm:px-6 lg:px-8 w-full bg-[#060a14]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <RapidShiftLogo size={18} />
            <span>&copy; {new Date().getFullYear()} RapidShift Labs. All rights reserved.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/docs" className="hover:text-white transition-colors py-1">Docs</Link>
            <Link href="/docs/api" className="hover:text-white transition-colors py-1">API Reference</Link>
            <Link href="/resources" className="hover:text-white transition-colors py-1">Resources</Link>
            <Link href="/status/system" className="hover:text-white transition-colors py-1">System Status</Link>
            <Link
              href="/openapi.json"
              target="_blank"
              className="hover:text-white transition-colors inline-flex items-center gap-1 py-1"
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
