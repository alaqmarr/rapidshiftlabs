"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { Lock, Mail, AlertCircle, ArrowRight, Eye, EyeOff, ShieldCheck, Activity, LifeBuoy } from "lucide-react";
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
      setError("An unexpected error occurred while connecting to the client portal service.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-zinc-950">
      {/* Left Tenant Service Overview (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-6 rsl-grid-surface bg-zinc-950 text-white border-r border-zinc-800/90 p-10 xl:p-14 flex-col justify-between">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-2.5 rounded-xl focus:outline-none">
            <RapidShiftLogo size={36} showWordmark={true} />
          </Link>
          <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/25 text-xs font-medium text-blue-300">
            Isolated Tenant Workspace
          </span>
        </div>

        <div className="max-w-lg space-y-6">
          <h1 className="font-steel text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight text-white">
            RapidShift<span className="text-blue-400">Labs</span> Client Portal
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Inspect active retainers and tax invoices, restart mapped PM2 services with live logs, retrieve encrypted vault secrets, and collaborate with engineering support.
          </p>

          <div className="space-y-3 pt-2">
            {[
              { icon: ShieldCheck, title: "Strict Organization Isolation", detail: "Tenant queries verified against signed client credentials" },
              { icon: Activity, title: "Live Fleet, Uptime & SSL", detail: "Real-time process telemetry, diagnostics, and domain checks" },
              { icon: LifeBuoy, title: "SLA Support & Audit Trail", detail: "Ticket escalation with direct diagnostic context and CSV/PDF exports" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3 p-3.5 rounded-xl bg-zinc-900/75 border border-zinc-800/80">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 shrink-0" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-100">{item.title}</div>
                    <div className="text-xs text-zinc-400 mt-0.5">{item.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-500">
          <span>Session cookies scoped strictly to /portal</span>
          <Link href="/docs" className="text-zinc-300 hover:text-white transition-colors">
            Integration Docs
          </Link>
        </div>
      </aside>

      {/* Right Sign-In Form */}
      <main className="lg:col-span-6 flex flex-col justify-center items-center px-4 py-10 pt-safe pb-safe">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="lg:hidden text-center flex flex-col items-center space-y-2">
            <Link href="/" className="mb-1 rounded-xl focus:outline-none">
              <RapidShiftLogo size={44} />
            </Link>
            <div className="text-2xl font-extrabold steel-heading tracking-tight text-zinc-900 dark:text-white">
              RapidShift<span className="text-blue-600 dark:text-blue-400">Labs</span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Client Service Layer and Operations Portal
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-lg border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Client Portal Sign In
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Access your contracts, live invoices, server operations, and support desk.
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
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  Account email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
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
                    className="w-full pl-10 pr-3.5 min-h-11 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="client-password"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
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
                    className="w-full pl-10 pr-11 min-h-11 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4 shrink-0" /> : <Eye className="w-4 h-4 shrink-0" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 min-h-11 py-2.5 text-sm font-semibold rounded-xl text-white bg-blue-600 hover:bg-blue-500 shadow-sm shadow-blue-600/20 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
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

            <div className="mt-6 pt-5 border-t border-zinc-100 dark:border-zinc-800 text-center">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                RapidShift staff member?{" "}
                <Link
                  href="/admin/login"
                  className="font-semibold text-blue-600 dark:text-blue-400 hover:underline py-1"
                >
                  Go to Admin Console Login
                </Link>
              </p>
            </div>
          </div>

          <p className="text-center text-xs text-zinc-500">
            Session protected by isolated client credentials and encrypted storage.
          </p>
        </div>
      </main>
    </div>
  );
}
