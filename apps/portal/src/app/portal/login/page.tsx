"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { Lock, Mail, AlertCircle, ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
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
    <div className="min-h-dvh flex flex-col justify-center items-center px-4 py-10 pt-safe pb-safe bg-slate-50 dark:bg-zinc-950">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-7 flex flex-col items-center">
          <Link href="/" className="mb-4 rounded-xl focus:outline-none">
            <RapidShiftLogo size={48} />
          </Link>
          <h1 className="text-2xl font-extrabold steel-heading tracking-tight text-zinc-900 dark:text-white">
            RapidShift<span className="text-blue-600 dark:text-blue-400">Labs</span>
          </h1>
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-1">
            Client Service Layer &amp; Operations Portal
          </p>
          <div className="inline-flex items-center gap-1.5 mt-2.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800">
            <ShieldCheck className="w-3 h-3" />
            <span>Isolated Tenant Workspace</span>
          </div>
        </div>

        {/* Card */}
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
              <div className="flex-1">{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="client-email"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1.5"
              >
                Account Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
                  <Mail className="w-4 h-4" />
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
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
                  <Lock className="w-4 h-4" />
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
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-zinc-100 dark:border-zinc-800 text-center">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              RapidShift staff member?{" "}
              <Link
                href="/admin/login"
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 py-1"
              >
                Go to Admin Console Login
              </Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-zinc-500 dark:text-zinc-500 mt-6">
          &copy; {new Date().getFullYear()} RapidShift Labs. Client Access Secured.
        </p>
      </div>
    </div>
  );
}
