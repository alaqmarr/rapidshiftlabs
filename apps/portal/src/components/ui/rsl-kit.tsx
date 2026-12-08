"use client";

import React, { useEffect, useId, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { IosSpinner } from "./ios-spinner";

/**
 * Editorial page header with clean hierarchy, optional back link, and responsive action slot.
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
    <header className="pb-5 border-b border-[var(--border-hairline)] flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        {backHref && (
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>{backLabel}</span>
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h1 className="text-fluid-title font-bold tracking-tight text-[var(--ink-primary)] [overflow-wrap:break-word]">
            {title}
          </h1>
          {meta}
        </div>
        {subtitle && (
          <p className="text-sm text-[var(--ink-secondary)] max-w-2xl leading-relaxed [overflow-wrap:anywhere]">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </header>
  );
}

/**
 * Unified hairline-divided KPI band replacing fragmented 4-box stat grids.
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

  return (
    <section
      className={`rsl-surface-card overflow-hidden grid ${colClass} divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] ${className}`}
    >
      {children}
    </section>
  );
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
  const toneColor =
    tone === "success"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "warning"
        ? "text-amber-600 dark:text-amber-400"
        : tone === "danger"
          ? "text-rose-600 dark:text-rose-400"
          : tone === "accent"
            ? "text-[var(--accent-signal)]"
            : "text-[var(--ink-primary)]";

  return (
    <div className="p-4 sm:p-5 flex flex-col justify-between gap-2 min-w-0">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-xs font-medium text-[var(--ink-secondary)] truncate">
          {label}
        </span>
        {action}
      </div>
      <div className={`text-fluid-kpi font-bold font-mono tabular-nums tracking-tight truncate ${toneColor}`}>
        {value}
      </div>
      {hint && (
        <div className="text-xs text-[var(--ink-muted)] truncate">
          {hint}
        </div>
      )}
    </div>
  );
}

/**
 * Single-level elevated paper/obsidian container with hairline border and optional chrome.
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
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-[var(--ink-primary)] [overflow-wrap:break-word]">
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
        <div className="px-4 sm:px-5 py-3 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50">
          {footer}
        </div>
      )}
    </section>
  );
}

/**
 * Restrained semantic status pill with static 6px indicator dot.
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
      pill: "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]",
      dot: "bg-zinc-400",
    },
    success: {
      pill: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/80",
      dot: "bg-emerald-500",
    },
    warning: {
      pill: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/80",
      dot: "bg-amber-500",
    },
    danger: {
      pill: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/80",
      dot: "bg-rose-500",
    },
    info: {
      pill: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/80",
      dot: "bg-blue-500",
    },
  };

  const s = styles[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${s.pill} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

/**
 * Tactile action button honoring Apple press physics, focus ring, and min 40px target height.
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
      ? "bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white border border-transparent shadow-xs"
      : variant === "danger"
        ? "bg-rose-600 hover:bg-rose-500 text-white border border-transparent shadow-xs"
        : variant === "secondary"
          ? "bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)]"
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
 * Instant Segmented Tabs (0ms instant switch for high-frequency controls).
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
            className={`inline-flex items-center gap-1.5 px-3 min-h-8 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              active
                ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
            }`}
          >
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span className="font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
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
 * Hairline Data Table Shell with responsive horizontal scrolling and clean empty slot.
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
        <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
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
 * Apple-style Fluid Modal with @starting-style animation and 1:1 pointer swipe-down dismissal on mobile.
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
      className="fixed inset-0 z-90 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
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
          <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-4 shrink-0">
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
          <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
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
      className="fixed inset-0 z-90 bg-black/55 backdrop-blur-xs flex items-center justify-end"
    >
      <div
        className={`rsl-drawer-panel w-full ${maxWidthClass} h-full bg-[var(--bg-surface)] text-[var(--ink-primary)] border-l border-[var(--border-hairline)] shadow-2xl flex flex-col pb-safe`}
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-4 shrink-0">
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
          <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
