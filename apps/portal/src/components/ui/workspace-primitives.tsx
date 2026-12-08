"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, Inbox } from "lucide-react";

/**
 * Clean structural empty state aligned with Alabaster & Obsidian tokens.
 */
export function WorkspaceEmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/40 ${
        compact ? "px-4 py-8" : "px-6 py-12"
      }`}
    >
      <div className="w-11 h-11 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--accent-signal)] flex items-center justify-center shadow-2xs mb-3.5 shrink-0">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-bold text-[var(--ink-primary)] [overflow-wrap:break-word]">
        {title}
      </h3>
      <p className="text-xs text-[var(--ink-secondary)] mt-1.5 max-w-md leading-relaxed [overflow-wrap:anywhere]">
        {description}
      </p>

      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && actionHref && (
            <Link
              href={actionHref}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-10 rounded-xl bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <span>{actionLabel}</span>
            </Link>
          )}
          {actionLabel && onAction && !actionHref && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-10 rounded-xl bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <span>{actionLabel}</span>
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>{secondaryActionLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Inline error alert banner with retry action.
 */
export function WorkspaceErrorBanner({
  title = "Unable to load data",
  message,
  onRetry,
  retrying = false,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div
      role="alert"
      className="p-4 rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/90 dark:bg-rose-950/35 text-rose-900 dark:text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0" />
        </div>
        <div className="text-xs min-w-0">
          <div className="font-bold [overflow-wrap:anywhere]">{title}</div>
          <p className="text-rose-700 dark:text-rose-300 mt-0.5 leading-relaxed [overflow-wrap:anywhere]">
            {message}
          </p>
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-10 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${retrying ? "animate-spin" : ""}`} />
          <span>{retrying ? "Retrying..." : "Retry"}</span>
        </button>
      )}
    </div>
  );
}

/**
 * Structural workspace skeleton aligned with PageHeader + MetricStrip + SurfacePanel layout.
 */
export function WorkspaceRouteSkeleton({
  rows = 5,
  cards = 4,
}: {
  rows?: number;
  cards?: number;
}) {
  return (
    <div
      role="status"
      aria-label="Loading workspace"
      className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 space-y-6 animate-pulse"
    >
      <div className="pb-5 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-6 w-52 rounded-lg bg-[var(--bg-subtle)]" />
          <div className="h-3.5 w-72 max-w-full rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-24 rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-9 w-32 rounded-xl bg-[var(--accent-signal-soft)]" />
        </div>
      </div>

      <div className="rsl-surface-card overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="p-5 space-y-2.5">
            <div className="h-3 w-20 rounded bg-[var(--bg-subtle)]" />
            <div className="h-7 w-28 rounded-md bg-[var(--bg-subtle)]" />
            <div className="h-2.5 w-24 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>

      <div className="rsl-surface-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
          <div className="h-9 w-64 max-w-full rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-8 w-24 rounded-lg bg-[var(--bg-subtle)]" />
        </div>
        <div className="divide-y divide-[var(--border-hairline)]">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 w-44 rounded bg-[var(--bg-subtle)]" />
                  <div className="h-2.5 w-28 rounded bg-[var(--bg-subtle)]" />
                </div>
              </div>
              <div className="hidden sm:block h-6 w-20 rounded-full bg-[var(--bg-subtle)]" />
              <div className="h-8 w-20 rounded-lg bg-[var(--bg-subtle)]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
