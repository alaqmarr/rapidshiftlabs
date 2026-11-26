import Link from "next/link";
import { ArrowRight, ShieldCheck, Activity, Terminal, ExternalLink, Server, Lock, BarChart3 } from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";

export default function Home() {
  return (
    <div className="min-h-dvh flex flex-col justify-between bg-zinc-950 text-white antialiased">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      {/* Top Navigation */}
      <header className="border-b border-zinc-800/75 bg-zinc-950/75 backdrop-blur-xl backdrop-saturate-150 sticky top-0 z-50 pt-safe">
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 group shrink-0">
            <RapidShiftLogo size={34} showWordmark={true} />
          </Link>

          <nav className="flex items-center gap-1.5 sm:gap-2.5 overflow-x-auto no-scrollbar" aria-label="Primary navigation">
            <Link
              href="/resources"
              className="hidden sm:inline-flex items-center px-3 min-h-10 text-xs font-semibold rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors whitespace-nowrap"
            >
              Resources
            </Link>
            <Link
              href="/docs"
              className="inline-flex items-center px-3 min-h-10 text-xs font-semibold rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors whitespace-nowrap"
            >
              Docs
            </Link>
            <Link
              href="/admin/login"
              className="inline-flex items-center px-3 min-h-10 text-xs font-semibold rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors whitespace-nowrap"
            >
              Admin
            </Link>
            <Link
              href="/portal/login"
              className="inline-flex items-center px-3.5 sm:px-4 min-h-10 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-500 text-white shadow-sm shadow-blue-600/25 transition-colors whitespace-nowrap"
            >
              Client Portal
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 xl:px-10 py-12 sm:py-20 text-center w-full space-y-8 focus:outline-none"
      >
        {/* Decoration: opacity-only synchronous pill */}
        <div className="rsl-fade-only inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-blue-500/10 border border-blue-500/30 text-blue-300">
          <span className="w-2 h-2 rounded-full bg-blue-400" />
          <span className="font-tech">RapidShift Labs Control Panel • Production Node</span>
        </div>

        {/* Lead & Support with non-uniform shrinking choreography (0ms -> 55ms -> 95ms) */}
        <div className="space-y-4 max-w-4xl">
          <h1
            className="rsl-hero-enter text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.08] text-white"
            style={{ "--rsl-delay": "0ms", "--rsl-y": "12px" } as React.CSSProperties}
          >
            Reliable Operations &bull;{" "}
            <span className="text-blue-400">
              Access Gating &bull; Fleet Control
            </span>
          </h1>

          <p
            className="rsl-hero-enter text-sm sm:text-lg text-zinc-400 leading-relaxed max-w-2xl mx-auto pt-1"
            style={{ "--rsl-delay": "55ms", "--rsl-y": "8px" } as React.CSSProperties}
          >
            The unified control panel for internal business operations and client service delivery.
            Automated GST billing, 3-stage access gates, live PM2 &amp; SSH fleet control, 24&times;7 SLA support, and cookieless telemetry.
          </p>
        </div>

        {/* Capability Strip */}
        <div
          className="rsl-hero-enter grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-3xl text-left"
          style={{ "--rsl-delay": "95ms", "--rsl-y": "6px" } as React.CSSProperties}
        >
          <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-zinc-100">Sub-10ms Access Gate</div>
              <div className="text-[11px] text-zinc-400 font-tech">Ed25519 Passes &bull; Fail-Open</div>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-zinc-100">SSH, PM2 &amp; Nginx Ops</div>
              <div className="text-[11px] text-zinc-400 font-tech">Web PTY, SFTP &amp; Direct SSL</div>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800/80 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-zinc-100">23 Embeddable Widgets</div>
              <div className="text-[11px] text-zinc-400 font-tech">Single Universal Key (rpk_live)</div>
            </div>
          </div>
        </div>

        {/* Portals CTA Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 w-full max-w-3xl pt-2">
          <Link
            href="/admin/login"
            className="hover-lift group relative p-6 sm:p-7 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-blue-500/50 text-left flex flex-col justify-between shadow-sm"
          >
            <div>
              <div className="w-11 h-11 rounded-xl bg-blue-950/60 text-blue-400 border border-blue-800/60 flex items-center justify-center mb-4 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white group-hover:text-blue-400 transition-colors flex items-center justify-between">
                Admin Console
                <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-transform" />
              </h2>
              <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                Manage clients, contracts, GST invoicing, PM2 servers, Nginx SSL certificates, and RBAC team members.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-zinc-800/80 flex items-center justify-between text-xs font-semibold text-zinc-300 group-hover:text-blue-400 transition-colors">
              <span>Sign In to Admin Console</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>

          <Link
            href="/portal/login"
            className="hover-lift group relative p-6 sm:p-7 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-blue-500/50 text-left flex flex-col justify-between shadow-sm"
          >
            <div>
              <div className="w-11 h-11 rounded-xl bg-blue-950/60 text-blue-400 border border-blue-800/60 flex items-center justify-center mb-4 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <Activity className="w-5 h-5" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white group-hover:text-blue-400 transition-colors flex items-center justify-between">
                Client Portal
                <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-transform" />
              </h2>
              <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                View live dues, contracts, mapped PM2 fleet controls, shared vault secrets, releases, and 24&times;7 SLA tickets.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-zinc-800/80 flex items-center justify-between text-xs font-semibold text-blue-400 group-hover:text-blue-300 transition-colors">
              <span>Sign In to Client Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>
        </div>

        {/* Documentation Hub Prompt */}
        <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/docs"
            className="inline-flex items-center gap-2 text-xs text-zinc-300 hover:text-white transition-colors group border border-zinc-800 rounded-full px-5 min-h-10 bg-zinc-900/70 hover:border-blue-500/40"
          >
            <Terminal className="w-3.5 h-3.5 text-blue-400" />
            <span>Explore Integration Guides, SDKs &amp; OpenAPI 3.1 Spec</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform text-blue-400" />
          </Link>
          <Link
            href="/status/system"
            className="inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-white transition-colors border border-zinc-800/80 rounded-full px-4 min-h-10 bg-zinc-900/50 hover:border-emerald-500/40"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>System Status</span>
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800/80 py-5 pb-safe px-4 sm:px-6 lg:px-8 xl:px-10 w-full flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
        <div className="flex items-center gap-2">
          <RapidShiftLogo size={18} />
          <span>&copy; {new Date().getFullYear()} RapidShift Labs. All rights reserved.</span>
        </div>
        <div className="flex items-center gap-4 text-zinc-400">
          <Link href="/docs" className="hover:text-white transition-colors py-1">Docs</Link>
          <Link href="/docs/api" className="hover:text-white transition-colors py-1">API Reference</Link>
          <Link href="/resources" className="hover:text-white transition-colors py-1">Resources</Link>
          <Link href="/openapi.json" target="_blank" className="hover:text-white transition-colors flex items-center gap-1 py-1">
            <span>OpenAPI Spec</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
