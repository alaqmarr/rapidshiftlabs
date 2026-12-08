"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { sileo } from "sileo";
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  X,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";

export type AlertType = "success" | "error" | "warning" | "info";

export interface AlertModalOptions {
  type?: AlertType;
  title: string;
  description: string;
  details?: Array<{ label: string; value: string; copyable?: boolean; isMonospace?: boolean }>;
  primaryAction?: {
    label: string;
    onClick?: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
  };
  rawCopyPayload?: string;
  copyPayloadLabel?: string;
}

interface AlertContextValue {
  showAlert: (options: AlertModalOptions) => void;
  showSuccess: (title: string, description: string, details?: AlertModalOptions["details"], copyPayload?: string) => void;
  showError: (title: string, description: string, details?: AlertModalOptions["details"]) => void;
  showWarning: (title: string, description: string) => void;
  showInfo: (title: string, description: string) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextValue | null>(null);

const fallbackAlert: AlertContextValue = {
  showAlert: (opts) => {
    if (opts.type === "error") {
      sileo.error({ title: opts.title, description: opts.description });
    } else if (opts.type === "warning") {
      sileo.warning({ title: opts.title, description: opts.description });
    } else if (opts.type === "success") {
      sileo.success({ title: opts.title, description: opts.description });
    } else {
      sileo.info({ title: opts.title, description: opts.description });
    }
  },
  showSuccess: (title, description) => {
    sileo.success({ title, description });
  },
  showError: (title, description) => {
    sileo.error({ title, description });
  },
  showWarning: (title, description) => {
    sileo.warning({ title, description });
  },
  showInfo: (title, description) => {
    sileo.info({ title, description });
  },
  hideAlert: () => {},
};

export function useAlert() {
  const context = useContext(AlertContext);
  return context || fallbackAlert;
}

export function AlertProvider({ children }: { children: React.ReactNode }) {
  const [modalOptions, setModalOptions] = useState<AlertModalOptions | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const hideAlert = useCallback(() => {
    setModalOptions(null);
    setCopiedKey(null);
  }, []);

  const showAlert = useCallback((options: AlertModalOptions) => {
    setModalOptions(options);
  }, []);

  const showSuccess = useCallback((title: string, description: string, details?: AlertModalOptions["details"], copyPayload?: string) => {
    showAlert({
      type: "success",
      title,
      description,
      details,
      rawCopyPayload: copyPayload,
      copyPayloadLabel: "Copy All Details",
      primaryAction: { label: "Done", onClick: () => setModalOptions(null) },
    });
  }, [showAlert]);

  const showError = useCallback((title: string, description: string, details?: AlertModalOptions["details"]) => {
    showAlert({
      type: "error",
      title,
      description,
      details,
      primaryAction: { label: "Acknowledge", onClick: () => setModalOptions(null) },
    });
  }, [showAlert]);

  const showWarning = useCallback((title: string, description: string) => {
    showAlert({
      type: "warning",
      title,
      description,
      primaryAction: { label: "Understood", onClick: () => setModalOptions(null) },
    });
  }, [showAlert]);

  const showInfo = useCallback((title: string, description: string) => {
    showAlert({
      type: "info",
      title,
      description,
      primaryAction: { label: "OK", onClick: () => setModalOptions(null) },
    });
  }, [showAlert]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      sileo.success({ title: "Copied to clipboard" });
      setTimeout(() => setCopiedKey(null), 2500);
    } catch (err) {
      console.error("Clipboard copy failed:", err);
      sileo.error({ title: "Failed to copy to clipboard" });
    }
  };

  useEffect(() => {
    if (!modalOptions) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hideAlert();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOptions, hideAlert]);

  const alertType = modalOptions?.type || "info";

  return (
    <AlertContext.Provider value={{ showAlert, showSuccess, showError, showWarning, showInfo, hideAlert }}>
      {children}

      {/* Global Alert Modal */}
      {modalOptions && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rsl-alert-title"
          aria-describedby="rsl-alert-desc"
          onClick={hideAlert}
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-6 pb-safe"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="rsl-dialog-panel bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl max-w-lg w-full overflow-hidden max-h-[85dvh] flex flex-col"
          >
            {/* Top Accent Strip */}
            <div
              className={`h-1.5 w-full shrink-0 ${
                alertType === "success"
                  ? "bg-emerald-500"
                  : alertType === "error"
                  ? "bg-rose-500"
                  : alertType === "warning"
                  ? "bg-amber-500"
                  : "bg-blue-600"
              }`}
            />

            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto scroll-contain">
              {/* Header Icon + Title */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      alertType === "success"
                        ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                        : alertType === "error"
                        ? "bg-rose-50 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                        : alertType === "warning"
                        ? "bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400 border border-amber-200 dark:border-amber-800"
                        : "bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400 border border-blue-200 dark:border-blue-800"
                    }`}
                  >
                    {alertType === "success" && <CheckCircle2 className="w-5 h-5" />}
                    {alertType === "error" && <AlertCircle className="w-5 h-5" />}
                    {alertType === "warning" && <AlertTriangle className="w-5 h-5" />}
                    {alertType === "info" && <Info className="w-5 h-5" />}
                  </div>

                  <div className="min-w-0">
                    <h3 id="rsl-alert-title" className="font-bold text-base sm:text-lg text-zinc-900 dark:text-white leading-tight [overflow-wrap:anywhere]">
                      {modalOptions.title}
                    </h3>
                    <p id="rsl-alert-desc" className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed [overflow-wrap:anywhere]">
                      {modalOptions.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={hideAlert}
                  className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Key/Value Details Card */}
              {modalOptions.details && modalOptions.details.length > 0 && (
                <div className="bg-zinc-50 dark:bg-zinc-800/60 rounded-xl p-3.5 border border-zinc-200 dark:border-zinc-700/60 space-y-2.5 text-xs">
                  {modalOptions.details.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 py-1 border-b last:border-b-0 border-zinc-200/60 dark:border-zinc-700/40"
                    >
                      <span className="text-zinc-500 dark:text-zinc-400 font-medium shrink-0">
                        {item.label}:
                      </span>
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          title={item.value}
                          className={`truncate text-zinc-900 dark:text-zinc-100 font-semibold ${
                            item.isMonospace ? "font-mono tabular-nums bg-zinc-200/80 dark:bg-zinc-700/80 px-2 py-0.5 rounded text-[11px]" : ""
                          }`}
                        >
                          {item.value}
                        </span>
                        {item.copyable && (
                          <button
                            type="button"
                            onClick={() => handleCopy(item.value, `item-${idx}`)}
                            className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer shrink-0"
                            title={`Copy ${item.label}`}
                          >
                            {copiedKey === `item-${idx}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500 rsl-check-draw" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Raw Copy Payload Banner */}
              {modalOptions.rawCopyPayload && (
                <button
                  type="button"
                  onClick={() => handleCopy(modalOptions.rawCopyPayload!, "raw-payload")}
                  className="w-full flex items-center justify-center gap-2 min-h-10 py-2.5 px-4 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 transition-colors cursor-pointer"
                >
                  {copiedKey === "raw-payload" ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-500 rsl-check-draw shrink-0" />
                      <span className="text-emerald-600 dark:text-emerald-400">Copied to Clipboard</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" />
                      <span>{modalOptions.copyPayloadLabel || "Copy All Details"}</span>
                    </>
                  )}
                </button>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                {modalOptions.secondaryAction && (
                  <button
                    type="button"
                    onClick={() => {
                      modalOptions.secondaryAction?.onClick?.();
                      hideAlert();
                    }}
                    className="px-4 min-h-10 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    {modalOptions.secondaryAction.label}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    modalOptions.primaryAction?.onClick?.();
                    hideAlert();
                  }}
                  className={`px-5 min-h-10 py-2.5 rounded-xl text-xs font-semibold text-white shadow-sm transition-colors cursor-pointer ${
                    alertType === "success"
                      ? "bg-emerald-600 hover:bg-emerald-500"
                      : alertType === "error"
                      ? "bg-rose-600 hover:bg-rose-500"
                      : alertType === "warning"
                      ? "bg-amber-600 hover:bg-amber-500"
                      : "bg-blue-600 hover:bg-blue-500"
                  }`}
                >
                  {modalOptions.primaryAction?.label || "Done"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AlertContext.Provider>
  );
}
