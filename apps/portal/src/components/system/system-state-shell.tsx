"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { sileo } from "sileo";
import {
  ArrowLeft,
  Home,
  Shield,
  Activity,
  LifeBuoy,
  BookOpen,
  Terminal,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";

export type SystemStateTone = "blue" | "amber" | "rose" | "purple" | "emerald";

export interface SystemStateAction {
  label: string;
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  icon?: React.ComponentType<{ className?: string }>;
  external?: boolean;
}

export interface SystemStateMetric {
  label: string;
  value: string;
  status?: "ok" | "warn" | "err" | "neutral";
}

export interface SystemStateShellProps {
  httpCode: string;
  badgeLabel: string;
  tone?: SystemStateTone;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  actions?: SystemStateAction[];
  metrics?: SystemStateMetric[];
  traceId?: string;
  technicalDetail?: string;
  children?: React.ReactNode;
  compact?: boolean;
  showHeader?: boolean;
}

const TONE_STYLES: Record<
  SystemStateTone,
  {
    pill: string;
    iconBox: string;
    codeColor: string;
  }
> = {
  blue: {
    pill: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/80",
    iconBox: "bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-800/80",
    codeColor: "text-[var(--accent-signal)]",
  },
  amber: {
    pill: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/80",
    iconBox: "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800/80",
    codeColor: "text-amber-600 dark:text-amber-400",
  },
  rose: {
    pill: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/80",
    iconBox: "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800/80",
    codeColor: "text-rose-600 dark:text-rose-400",
  },
  purple: {
    pill: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/80",
    iconBox: "bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-800/80",
    codeColor: "text-[var(--accent-signal)]",
  },
  emerald: {
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/80",
    iconBox: "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/80",
    codeColor: "text-emerald-600 dark:text-emerald-400",
  },
};

export function SystemStateShell({
  httpCode,
  badgeLabel,
  tone = "blue",
  title,
  subtitle,
  icon: Icon,
  actions,
  metrics,
  traceId,
  technicalDetail,
  children,
  compact = false,
  showHeader = true,
}: SystemStateShellProps) {
  const rawPathname = usePathname() || "/";
  const router = useRouter();
  const [copiedTrace, setCopiedTrace] = useState(false);
  const [timestampStr, setTimestampStr] = useState<string>("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setMounted(true);
      setTimestampStr(new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC");
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const pathname = mounted ? rawPathname : "/";
  const resolvedTraceId =
    traceId || `RSL-${httpCode}-${Math.abs(hashCode(pathname)).toString(16).toUpperCase().slice(0, 6)}`;

  const style = TONE_STYLES[tone];

  const isAdminRealm = pathname.startsWith("/admin");
  const isPortalRealm = pathname.startsWith("/portal");
  const primaryHomeHref = isAdminRealm ? "/admin" : isPortalRealm ? "/portal" : "/";
  const primaryHomeLabel = isAdminRealm
    ? "Admin Command Center"
    : isPortalRealm
      ? "Client Portal Overview"
      : "Control Plane Home";

  const resolvedActions: SystemStateAction[] =
    actions && actions.length > 0
      ? actions
      : [
          { label: primaryHomeLabel, href: primaryHomeHref, variant: "primary", icon: Home },
          { label: "Go Back", onClick: () => router.back(), variant: "secondary", icon: ArrowLeft },
          { label: "System Status", href: "/status/system", variant: "ghost", icon: Activity },
        ];

  const handleCopyTrace = async () => {
    try {
      await navigator.clipboard.writeText(
        `Trace: ${resolvedTraceId} | Code: ${httpCode} | Path: ${pathname} | Time: ${timestampStr}`,
      );
      setCopiedTrace(true);
      sileo.success({ title: "Diagnostic trace copied" });
      setTimeout(() => setCopiedTrace(false), 2000);
    } catch {
      sileo.error({ title: "Could not copy diagnostic trace" });
    }
  };

  return (
    <div
      className={`${
        compact ? "min-h-[calc(100dvh-5rem)]" : "min-h-dvh"
      } relative flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] antialiased overflow-x-clip pt-safe pb-safe`}
    >
      <div className="pointer-events-none absolute inset-0 rsl-grid-surface opacity-70" />

      {showHeader && (
        <header className="relative z-20 border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <Link href={primaryHomeHref} className="flex items-center gap-2.5 group min-w-0">
              <RapidShiftLogo size={30} />
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-sm tracking-tight text-[var(--ink-primary)] leading-none truncate">
                  RapidShift<span className="text-[var(--accent-signal)]">Labs</span>
                </span>
                <span className="text-[11px] font-medium text-[var(--ink-muted)] mt-0.5 truncate">
                  Control Plane
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <Link
                href="/status/system"
                className="inline-flex items-center gap-1.5 px-2.5 min-h-9 py-1.5 rounded-lg text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span className="hidden sm:inline">Platform Status</span>
              </Link>
              <Link
                href="/docs"
                className="inline-flex items-center gap-1.5 px-2.5 min-h-9 py-1.5 rounded-lg text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
                <span className="hidden sm:inline">Docs</span>
              </Link>
              <Link
                href={isAdminRealm ? "/admin/support" : "/portal/support"}
                className="inline-flex items-center gap-1.5 px-3 min-h-9 py-1.5 rounded-xl text-xs font-semibold bg-[var(--ink-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity"
              >
                <LifeBuoy className="w-3.5 h-3.5 shrink-0" />
                <span>Support Desk</span>
              </Link>
            </div>
          </div>
        </header>
      )}

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="w-full max-w-3xl space-y-6">
          <div className="rsl-section-enter rsl-surface-card p-6 sm:p-10 shadow-xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${style.pill}`}>
                <span className="font-mono">{badgeLabel}</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] bg-[var(--bg-subtle)] px-2.5 py-1 rounded-lg border border-[var(--border-hairline)]">
                  HTTP {httpCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyTrace}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-subtle)] px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] transition-colors cursor-pointer"
                  title="Copy diagnostic reference"
                >
                  {copiedTrace ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500 rsl-check-draw shrink-0" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 shrink-0" />
                      <span>{resolvedTraceId}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
              <div className="flex items-start gap-4 sm:gap-5 min-w-0">
                <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${style.iconBox}`}>
                  <Icon className="w-7 h-7 shrink-0" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] [overflow-wrap:break-word]">
                    {title}
                  </h1>
                  <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-xl [overflow-wrap:anywhere]">
                    {subtitle}
                  </p>
                </div>
              </div>

              <div className={`hidden md:block text-5xl font-black font-mono tabular-nums tracking-tighter ${style.codeColor} select-none shrink-0`}>
                {httpCode}
              </div>
            </div>

            {/* Unified Hairline Metric Strip */}
            {metrics && metrics.length > 0 && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] overflow-hidden">
                {metrics.map((m, idx) => {
                  const statusDot =
                    m.status === "ok"
                      ? "bg-emerald-500"
                      : m.status === "warn"
                        ? "bg-amber-500"
                        : m.status === "err"
                          ? "bg-rose-500"
                          : "bg-blue-500";
                  return (
                    <div key={idx} className="p-3 space-y-1 min-w-0">
                      <div className="text-[11px] font-medium text-[var(--ink-muted)] truncate">
                        {m.label}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold tabular-nums text-[var(--ink-primary)] truncate">
                        {m.status && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot}`} />}
                        <span className="truncate" title={m.value}>{m.value}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {children && <div className="pt-1">{children}</div>}

            <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--ink-secondary)]">
              <div className="flex items-center gap-2 min-w-0">
                <Terminal className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
                <span className="truncate" title={technicalDetail || `Requested route: ${pathname}`}>
                  {technicalDetail || `Requested route: ${pathname}`}
                </span>
              </div>
              {timestampStr && (
                <span className="text-[11px] tabular-nums text-[var(--ink-muted)] shrink-0">
                  {timestampStr}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {resolvedActions.map((act, idx) => {
                const ActIcon = act.icon;
                const btnClasses =
                  act.variant === "primary"
                    ? "bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white border-transparent shadow-xs"
                    : act.variant === "danger"
                      ? "bg-rose-600 hover:bg-rose-500 text-white border-transparent shadow-xs"
                      : act.variant === "secondary"
                        ? "bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]"
                        : "bg-transparent hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]";

                if (act.href) {
                  return (
                    <Link
                      key={idx}
                      href={act.href}
                      target={act.external ? "_blank" : undefined}
                      rel={act.external ? "noopener noreferrer" : undefined}
                      className={`inline-flex items-center gap-2 px-4 min-h-11 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${btnClasses}`}
                    >
                      {ActIcon && <ActIcon className="w-4 h-4 shrink-0" />}
                      <span>{act.label}</span>
                      {act.external && <ExternalLink className="w-3.5 h-3.5 opacity-70 shrink-0" />}
                    </Link>
                  );
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={act.onClick}
                    className={`inline-flex items-center gap-2 px-4 min-h-11 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${btnClasses}`}
                  >
                    {ActIcon && <ActIcon className="w-4 h-4 shrink-0" />}
                    <span>{act.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {[
              { href: "/admin", title: "Admin Console", sub: "Control Plane", icon: Shield },
              { href: "/portal", title: "Client Portal", sub: "Tenant Workspace", icon: Home },
              { href: "/status/system", title: "Live Status", sub: "Uptime & SLA", icon: Activity },
              { href: "/docs", title: "Developer Docs", sub: "SDK & Embeds", icon: BookOpen },
            ].map((item) => {
              const NavIcon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--accent-signal)] transition-colors flex items-center justify-between group"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent-signal)] transition-colors truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">{item.sub}</div>
                  </div>
                  <NavIcon className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent-signal)] transition-colors shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
