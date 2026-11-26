"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Check, Copy, AlertTriangle, ShieldAlert, X } from "lucide-react";
import { sileo } from "sileo";

function triggerLightHaptic(pattern: number | number[] = 10) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported environments
    }
  }
}

/**
 * Stateful Copy Button with SVG checkmark morph & Sileo feedback.
 */
export function StatefulCopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied",
  toastTitle,
  className = "",
  size = "sm",
  title,
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  toastTitle?: string;
  className?: string;
  size?: "xs" | "sm";
  title?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      triggerLightHaptic(8);
      if (toastTitle) {
        sileo.success({ title: toastTitle });
      }
      setTimeout(() => setCopied(false), 1800);
    } catch {
      sileo.error({ title: "Could not copy to clipboard" });
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={title || `Copy ${label.toLowerCase()}`}
      className={`inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer select-none ${
        size === "xs" ? "px-2 py-1 text-[11px] rounded-lg" : "px-3 py-1.5 text-xs rounded-xl"
      } ${className}`}
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-500 rsl-check-draw shrink-0" />
          <span>{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5 opacity-80 shrink-0" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

/**
 * Asymmetric Hold-to-Confirm Button:
 * Linear progress fill while held (honest time passage), snappy ease-out reset on early release.
 * Also supports keyboard confirmation via holding Space/Enter.
 */
export function HoldToConfirmButton({
  label,
  holdingLabel = "Keep holding to confirm...",
  holdDurationMs = 1350,
  disabled = false,
  loading = false,
  tone = "danger",
  onConfirm,
  className = "",
  testId,
}: {
  label: string;
  holdingLabel?: string;
  holdDurationMs?: number;
  disabled?: boolean;
  loading?: boolean;
  tone?: "danger" | "warning" | "primary";
  onConfirm: () => void | Promise<void>;
  className?: string;
  testId?: string;
}) {
  const [isHolding, setIsHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const committedRef = useRef(false);

  const cancelHold = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsHolding(false);
  }, []);

  useEffect(() => cancelHold, [cancelHold]);

  const startHold = useCallback(() => {
    if (disabled || loading || timerRef.current) return;
    committedRef.current = false;
    setIsHolding(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      committedRef.current = true;
      setIsHolding(false);
      triggerLightHaptic([12, 30, 18]);
      void onConfirm();
    }, holdDurationMs);
  }, [disabled, loading, holdDurationMs, onConfirm]);

  const baseTone =
    tone === "danger"
      ? "bg-rose-600/95 hover:bg-rose-600 text-white border-rose-500/40"
      : tone === "warning"
        ? "bg-amber-600 hover:bg-amber-500 text-white border-amber-500/40"
        : "bg-blue-600 hover:bg-blue-500 text-white border-blue-500/40";

  const fillTone =
    tone === "danger"
      ? "bg-rose-800/80"
      : tone === "warning"
        ? "bg-amber-800/75"
        : "bg-blue-800/80";

  return (
    <button
      type="button"
      disabled={disabled || loading}
      data-testid={testId}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          cancelHold();
        }
      }}
      onBlur={cancelHold}
      aria-label={`${label} (press and hold to confirm)`}
      className={`relative overflow-hidden inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2.5 rounded-xl text-xs font-semibold border shadow-sm select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-transform duration-150 active:scale-[0.98] ${baseTone} ${className}`}
      style={{ touchAction: "none" }}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 pointer-events-none ${fillTone}`}
        style={{
          clipPath: isHolding ? "inset(0 0% 0 0)" : "inset(0 100% 0 0)",
          transition: isHolding
            ? `clip-path ${holdDurationMs}ms linear`
            : "clip-path 200ms var(--ease-out)",
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {loading ? "Processing..." : isHolding ? holdingLabel : label}
      </span>
    </button>
  );
}

/**
 * Unified 1:1 Pointer-Trackable Modal / Mobile Bottom-Sheet Shell.
 * Tracks pointer movement directly on DOM styles (zero React re-renders per frame),
 * rubber-bands upward drag past 0, and dismisses cleanly on distance OR velocity flick.
 */
export function SwipeableModalShell({
  open,
  onClose,
  titleId,
  descriptionId,
  maxWidthClass = "max-w-lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  titleId?: string;
  descriptionId?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    currentY: number;
  }>({
    active: false,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    currentY: 0,
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("[data-rsl-no-drag]")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: performance.now(),
      velocityY: 0,
      currentY: 0,
    };
    if (sheetRef.current) {
      sheetRef.current.style.transition = "none";
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = "none";
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active || !sheetRef.current) return;
    const rawDelta = e.clientY - st.startY;
    const now = performance.now();
    const dt = Math.max(1, now - st.lastTime);
    st.velocityY = ((e.clientY - st.lastY) / dt) * 1000;
    st.lastY = e.clientY;
    st.lastTime = now;

    // Rubber-band resistance when dragging upward (< 0)
    const offset =
      rawDelta < 0
        ? -((Math.abs(rawDelta) * 120 * 0.35) / (120 + 0.35 * Math.abs(rawDelta)))
        : rawDelta;
    st.currentY = offset;
    sheetRef.current.style.transform = `translateY(${offset}px)`;

    if (backdropRef.current && offset >= 0) {
      const progress = Math.max(0.15, 1 - offset / 380);
      backdropRef.current.style.opacity = String(progress);
    }
  };

  const handlePointerEnd = () => {
    const st = dragStateRef.current;
    if (!st.active) return;
    st.active = false;
    const sheetEl = sheetRef.current;
    const backdropEl = backdropRef.current;
    const shouldDismiss = st.currentY > 110 || st.velocityY > 520;

    if (sheetEl) {
      sheetEl.style.transition = "transform 280ms var(--ease-drawer)";
      if (shouldDismiss) {
        sheetEl.style.transform = "translateY(100%)";
      } else {
        sheetEl.style.transform = "translateY(0px)";
      }
    }
    if (backdropEl) {
      backdropEl.style.transition = "opacity 240ms var(--ease-out)";
      backdropEl.style.opacity = shouldDismiss ? "0" : "1";
    }
    if (shouldDismiss) {
      setTimeout(onClose, 200);
    }
  };

  if (!open) return null;

  return (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        ref={sheetRef}
        className={`rsl-dialog-panel w-full ${maxWidthClass} max-h-[90dvh] rounded-t-2xl sm:rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col pb-safe`}
      >
        {/* Mobile Swipe-to-Dismiss Handle */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          style={{ touchAction: "pan-x" }}
          className="sm:hidden flex items-center justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing shrink-0"
          aria-hidden="true"
        >
          <span className="w-10 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Tactile Confirmation Modal replacing native window.confirm().
 * Supports standard click-confirm or hold-to-confirm for destructive actions.
 */
export function ConfirmActionDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  holdToConfirm = false,
  tone = "danger",
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  holdToConfirm?: boolean;
  tone?: "danger" | "warning" | "primary";
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const titleId = useId();
  const descId = useId();

  return (
    <SwipeableModalShell
      open={open}
      onClose={onCancel}
      titleId={titleId}
      descriptionId={descId}
      maxWidthClass="max-w-md"
    >
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                tone === "danger"
                  ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                  : tone === "warning"
                    ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                    : "bg-blue-500/10 text-blue-500 border-blue-500/20"
              }`}
            >
              {tone === "danger" ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div className="space-y-1 min-w-0">
              <h3 id={titleId} className="text-base font-bold text-zinc-900 dark:text-white leading-snug">
                {title}
              </h3>
              <p
                id={descId}
                className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed [overflow-wrap:anywhere]"
              >
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 border-t border-zinc-200/80 dark:border-zinc-800">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="min-h-11 px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            Cancel
          </button>

          {holdToConfirm ? (
            <HoldToConfirmButton
              label={`Hold to ${confirmLabel}`}
              holdingLabel="Keep holding..."
              tone={tone}
              loading={loading}
              onConfirm={onConfirm}
            />
          ) : (
            <button
              type="button"
              disabled={loading}
              onClick={() => void onConfirm()}
              className={`min-h-11 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 ${
                tone === "danger"
                  ? "bg-rose-600 hover:bg-rose-500"
                  : tone === "warning"
                    ? "bg-amber-600 hover:bg-amber-500"
                    : "bg-blue-600 hover:bg-blue-500"
              }`}
            >
              {loading ? "Processing..." : confirmLabel}
            </button>
          )}
        </div>
      </div>
    </SwipeableModalShell>
  );
}
