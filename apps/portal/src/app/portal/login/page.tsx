"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { Lock, Mail, AlertCircle, ArrowRight, Eye, EyeOff } from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";
import { IosSpinner } from "@/components/ui/ios-spinner";

export default function ClientPortalLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await fetch("/api/auth/logout?realm=client", {
        method: "POST",
        cache: "no-store",
      }).catch(() => {});

      const res = await signIn("client-credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (!res || res.error || !res.ok) {
        setError("Invalid client credentials. Please check your email and password.");
        setLoading(false);
        return;
      }

      window.location.replace("/portal");
    } catch {
      setError("Could not reach the client portal authentication service. Please retry.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Left Tenant Service Overview (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-6 rsl-grid-surface bg-zinc-950 text-white border-r border-zinc-800 p-10 xl:p-14 flex-col justify-between">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-2.5 rounded-xl focus:outline-none">
            <RapidShiftLogo size={34} showWordmark={true} />
          </Link>
          <span className="px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-xs font-medium text-blue-300">
            Isolated Tenant Workspace
          </span>
        </div>

        <div className="max-w-lg space-y-8">
          <div className="space-y-3">
            <h1 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight text-white">
              RapidShift<span className="text-blue-400">Labs</span> Client Portal
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Inspect active retainers and tax invoices, restart mapped PM2 services with live logs, retrieve encrypted vault secrets, and track SLA support tickets.
            </p>
          </div>

          <div className="border-t border-b border-zinc-800 divide-y divide-zinc-800">
            {[
              { title: "Organization Isolation", detail: "Tenant queries verified against signed client credentials" },
              { title: "Live Fleet, Uptime & SSL", detail: "Real-time process telemetry, diagnostics, and domain checks" },
              { title: "SLA Support & Audit Trail", detail: "Ticket escalation with direct diagnostic context and exports" },
            ].map((item) => (
              <div key={item.title} className="py-3.5 flex items-baseline justify-between gap-4">
                <span className="text-xs font-semibold text-zinc-100 shrink-0">{item.title}</span>
                <span className="text-xs text-zinc-400 text-right">{item.detail}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-500">
          <span>Session cookies scoped to /portal</span>
          <Link href="/docs" className="text-zinc-300 hover:text-white transition-colors">
            Integration Docs
          </Link>
        </div>
      </aside>

      {/* Right Sign-In Form */}
      <main className="lg:col-span-6 flex flex-col justify-center items-center px-4 py-10 pt-safe pb-safe">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden text-center flex flex-col items-center space-y-2">
            <Link href="/" className="mb-1 rounded-xl focus:outline-none">
              <RapidShiftLogo size={42} />
            </Link>
            <div className="text-2xl font-extrabold tracking-tight text-[var(--ink-primary)]">
              RapidShift<span className="text-[var(--accent-signal)]">Labs</span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              Client Service Layer and Operations Portal
            </p>
          </div>

          <div className="rsl-surface-card p-6 sm:p-8 shadow-lg">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                Client Portal Sign In
              </h2>
              <p className="text-xs text-[var(--ink-secondary)] mt-1">
                Access your contracts, invoices, server operations, and support desk.
              </p>
            </div>

            {error && (
              <div
                id="client-login-error"
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 flex items-start gap-2.5 text-xs font-medium leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                <div className="flex-1 min-w-0 [overflow-wrap:anywhere]">{error}</div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="client-email"
                  className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5"
                >
                  Account email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--ink-muted)]">
                    <Mail className="w-4 h-4 shrink-0" />
                  </div>
                  <input
                    id="client-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-describedby={error ? "client-login-error" : undefined}
                    placeholder="client@company.com"
                    className="w-full pl-10 pr-3.5 min-h-11 py-2.5 text-sm rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] focus:border-transparent transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="client-password"
                  className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--ink-muted)]">
                    <Lock className="w-4 h-4 shrink-0" />
                  </div>
                  <input
                    id="client-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-describedby={error ? "client-login-error" : undefined}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-11 min-h-11 py-2.5 text-sm rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] focus:border-transparent transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4 shrink-0" /> : <Eye className="w-4 h-4 shrink-0" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 min-h-11 py-2.5 text-sm font-semibold rounded-xl text-white bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] shadow-xs transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? (
                  <>
                    <IosSpinner size="sm" className="text-white" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Portal</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[var(--border-hairline)] text-center">
              <p className="text-xs text-[var(--ink-secondary)]">
                RapidShift staff member?{" "}
                <Link
                  href="/admin/login"
                  className="font-semibold text-[var(--accent-signal)] hover:underline py-1"
                >
                  Go to Admin Console Login
                </Link>
              </p>
            </div>
          </div>

          <p className="text-center text-xs text-[var(--ink-muted)]">
            Session protected by isolated client credentials and encrypted storage.
          </p>
        </div>
      </main>
    </div>
  );
}
