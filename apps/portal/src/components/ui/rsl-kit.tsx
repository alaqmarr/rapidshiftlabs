"use client";

import React, { useEffect, useId, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { IosSpinner } from "./ios-spinner";

/**
 * Elevated workspace page header with cobalt corner ambient wash, crisp accent bar, and responsive actions.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  backHref,
  backLabel = "Back",
  meta,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  meta?: React.ReactNode;
}) {
  return (
    <header className="rsl-surface-card relative overflow-hidden p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full bg-blue-500/10 dark:bg-blue-500/15 blur-2xl"
      />
      <div className="relative min-w-0 space-y-1.5">
        {backHref && (
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-signal)] hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>{backLabel}</span>
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="w-1 h-6 rounded-full bg-gradient-to-b from-blue-500 to-cyan-500 shrink-0"
          />
          <h1 className="text-fluid-title font-bold tracking-tight text-[var(--ink-primary)] [overflow-wrap:break-word]">
            {title}
          </h1>
          {meta}
        </div>
        {subtitle && (
          <p className="text-sm text-[var(--ink-secondary)] max-w-2xl leading-relaxed pl-4 [overflow-wrap:anywhere]">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="relative flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </header>
  );
}

/**
 * Spaced Bento KPI card grid with tone-coded top borders and luminous hover contrast.
 */
export function MetricStrip({
  children,
  columns = 4,
  className = "",
}: {
  children: React.ReactNode;
  columns?: 2 | 3 | 4 | 5;
  className?: string;
}) {
  const colClass =
    columns === 2
      ? "grid-cols-1 sm:grid-cols-2"
      : columns === 3
        ? "grid-cols-1 sm:grid-cols-3"
        : columns === 5
          ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
          : "grid-cols-2 lg:grid-cols-4";

  return <section className={`grid gap-4 ${colClass} ${className}`}>{children}</section>;
}

export function MetricItem({
  label,
  value,
  hint,
  tone = "neutral",
  action,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger" | "accent";
  action?: React.ReactNode;
}) {
  const toneStyles =
    tone === "success"
      ? {
          topBorder: "border-t-2 border-t-emerald-500",
          dot: "bg-emerald-500",
          glow: "bg-emerald-500/10",
          valueColor: "text-emerald-600 dark:text-emerald-400",
        }
      : tone === "warning"
        ? {
            topBorder: "border-t-2 border-t-amber-500",
            dot: "bg-amber-500",
            glow: "bg-amber-500/10",
            valueColor: "text-amber-600 dark:text-amber-400",
          }
        : tone === "danger"
          ? {
              topBorder: "border-t-2 border-t-rose-500",
              dot: "bg-rose-500",
              glow: "bg-rose-500/10",
              valueColor: "text-rose-600 dark:text-rose-400",
            }
          : tone === "accent"
            ? {
                topBorder: "border-t-2 border-t-blue-500",
                dot: "bg-blue-500",
                glow: "bg-blue-500/12",
                valueColor: "text-blue-600 dark:text-blue-400",
              }
            : {
                topBorder: "border-t-2 border-t-sky-500/80",
                dot: "bg-sky-500",
                glow: "bg-sky-500/10",
                valueColor: "text-[var(--ink-primary)]",
              };

  return (
    <div
      className={`rsl-surface-card hover-lift relative overflow-hidden p-4 sm:p-5 flex flex-col justify-between gap-2.5 min-w-0 ${toneStyles.topBorder}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-8 -right-8 w-24 h-24 rounded-full blur-xl ${toneStyles.glow}`}
      />
      <div className="relative flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${toneStyles.dot}`} aria-hidden="true" />
          <span className="text-xs font-semibold text-[var(--ink-secondary)] truncate">
            {label}
          </span>
        </div>
        {action}
      </div>
      <div className={`relative text-fluid-kpi font-bold font-mono tabular-nums tracking-tight truncate ${toneStyles.valueColor}`}>
        {value}
      </div>
      {hint && (
        <div className="relative text-xs text-[var(--ink-muted)] truncate">
          {hint}
        </div>
      )}
    </div>
  );
}

/**
 * Elevated surface panel with cool-tinted chrome header bar and distinct canvas contrast.
 */
export function SurfacePanel({
  title,
  subtitle,
  headerActions,
  footer,
  padded = true,
  className = "",
  children,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  padded?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`rsl-surface-card overflow-hidden ${className}`}>
      {(title || headerActions) && (
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-bold text-[var(--ink-primary)] [overflow-wrap:break-word]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5 [overflow-wrap:anywhere]">
                {subtitle}
              </p>
            )}
          </div>
          {headerActions && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {headerActions}
            </div>
          )}
        </div>
      )}

      <div className={padded ? "p-4 sm:p-5" : ""}>{children}</div>

      {footer && (
        <div className="px-4 sm:px-5 py-3 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/45">
          {footer}
        </div>
      )}
    </section>
  );
}

/**
 * High-contrast semantic status pill.
 */
export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";

export function StatusPill({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: StatusTone;
  children: React.ReactNode;
  className?: string;
}) {
  const styles: Record<StatusTone, { pill: string; dot: string }> = {
    neutral: {
      pill: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700",
      dot: "bg-slate-400",
    },
    success: {
      pill: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/70",
      dot: "bg-emerald-500",
    },
    warning: {
      pill: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/70",
      dot: "bg-amber-500",
    },
    danger: {
      pill: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700/70",
      dot: "bg-rose-500",
    },
    info: {
      pill: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700/70",
      dot: "bg-blue-500",
    },
  };

  const s = styles[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${s.pill} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

/**
 * Tactile action button with luminous primary gradient and crisp secondary surface.
 */
export function ActionButton({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  children,
  type = "button",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  loading?: boolean;
}) {
  const variantClass =
    variant === "primary"
      ? "bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white border border-blue-600/30 shadow-sm shadow-blue-600/25"
      : variant === "danger"
        ? "bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-white border border-rose-600/30 shadow-sm shadow-rose-600/20"
        : variant === "secondary"
          ? "bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] hover:border-blue-500/40 text-[var(--ink-primary)] border border-[var(--border-hairline)] shadow-2xs"
          : "bg-transparent hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent";

  const sizeClass =
    size === "sm"
      ? "min-h-9 px-3 py-1.5 text-xs rounded-lg"
      : "min-h-10 px-4 py-2 text-xs sm:text-sm rounded-xl";

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${variantClass} ${sizeClass} ${className}`}
      {...rest}
    >
      {loading && <IosSpinner size={14} />}
      {children}
    </button>
  );
}

/**
 * Segmented control with vibrant cobalt active tab.
 */
export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  className = "",
}: {
  items: Array<{ id: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-1.5 px-3 min-h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              active
                ? "bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-sm shadow-blue-600/25 border border-blue-500/30"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
            }`}
          >
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={`font-mono text-[11px] tabular-nums px-1.5 py-0.2 rounded-full ${
                  active ? "bg-white/20 text-white" : "bg-[var(--bg-surface)] text-[var(--ink-muted)]"
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Responsive data table frame with tinted toolbar strip and clean empty state.
 */
export function DataTableShell({
  isEmpty = false,
  emptyState,
  toolbar,
  children,
}: {
  isEmpty?: boolean;
  emptyState?: React.ReactNode;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rsl-surface-card overflow-hidden">
      {toolbar && (
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 flex flex-wrap items-center justify-between gap-3">
          {toolbar}
        </div>
      )}
      {isEmpty && emptyState ? (
        <div className="p-4 sm:p-6">{emptyState}</div>
      ) : (
        <div className="w-full overflow-x-auto scroll-contain">{children}</div>
      )}
    </div>
  );
}

/**
 * Fluid Modal with @starting-style animation and swipe-down pointer dismissal on mobile.
 */
export function FluidModal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-lg",
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  maxWidthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, startY: 0, lastY: 0, lastT: 0, vy: 0, curY: 0 });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { active: true, startY: e.clientY, lastY: e.clientY, lastT: performance.now(), vy: 0, curY: 0 };
    if (sheetRef.current) sheetRef.current.style.transition = "none";
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st.active || !sheetRef.current) return;
    const raw = e.clientY - st.startY;
    const now = performance.now();
    st.vy = ((e.clientY - st.lastY) / Math.max(1, now - st.lastT)) * 1000;
    st.lastY = e.clientY;
    st.lastT = now;
    const dy = raw < 0 ? -((Math.abs(raw) * 100 * 0.3) / (100 + 0.3 * Math.abs(raw))) : raw;
    st.curY = dy;
    sheetRef.current.style.transform = `translateY(${dy}px)`;
  };

  const onPointerUp = () => {
    const st = dragRef.current;
    if (!st.active || !sheetRef.current) return;
    st.active = false;
    sheetRef.current.style.transition = "transform 260ms var(--ease-drawer)";
    if (st.curY > 110 || st.vy > 520) {
      sheetRef.current.style.transform = "translateY(100%)";
      setTimeout(onClose, 180);
    } else {
      sheetRef.current.style.transform = "translateY(0px)";
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-90 bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        ref={sheetRef}
        className={`rsl-dialog-panel w-full ${maxWidthClass} max-h-[90dvh] rounded-t-2xl sm:rounded-2xl bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-hairline)] shadow-2xl flex flex-col overflow-hidden pb-safe`}
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{ touchAction: "pan-x" }}
          className="sm:hidden flex items-center justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing shrink-0"
          aria-hidden="true"
        >
          <span className="w-10 h-1 rounded-full bg-[var(--border-strong)]" />
        </div>

        {(title || subtitle) && (
          <div className="px-5 py-4 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 flex items-start justify-between gap-4 shrink-0">
            <div className="min-w-0">
              {title && (
                <h3 id={titleId} className="text-base font-bold text-[var(--ink-primary)] [overflow-wrap:break-word]">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5 [overflow-wrap:anywhere]">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="p-5 overflow-y-auto scroll-contain flex-1">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Right-side slide-over inspector drawer.
 */
export function FluidDrawer({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-xl",
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  maxWidthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-90 bg-slate-950/65 backdrop-blur-xs flex items-center justify-end"
    >
      <div
        className={`rsl-drawer-panel w-full ${maxWidthClass} h-full bg-[var(--bg-surface)] text-[var(--ink-primary)] border-l border-[var(--border-hairline)] shadow-2xl flex flex-col pb-safe`}
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            {title && (
              <h3 id={titleId} className="text-base font-bold text-[var(--ink-primary)] [overflow-wrap:break-word]">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5 [overflow-wrap:anywhere]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto scroll-contain flex-1">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
