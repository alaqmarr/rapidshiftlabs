"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CreditCard,
  ShieldAlert,
  Lock,
  CheckCircle2,
  RefreshCw,
  LifeBuoy,
  Clock,
  ArrowRight,
} from "lucide-react";
import { SystemStateShell } from "@/components/system/system-state-shell";

function PaymentRequiredContent() {
  const searchParams = useSearchParams();
  const stage = (searchParams.get("stage") || "blocked").toLowerCase();
  const clientName = searchParams.get("client") || "Your Organization";
  const invoiceNumber = searchParams.get("invoice") || "Pending Settlement";
  const daysOverdue = Number(searchParams.get("daysOverdue") || (stage === "restricted" ? 5 : 8));
  const amountDueRaw = searchParams.get("amount");
  const returnUrl = searchParams.get("returnUrl") || searchParams.get("callbackUrl") || "/portal";

  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);

  const isRestrictedOnly = stage === "restricted";

  const formattedAmount = amountDueRaw
    ? amountDueRaw.startsWith("₹") || amountDueRaw.startsWith("$")
      ? amountDueRaw
      : `₹${Number(amountDueRaw).toLocaleString("en-IN")}`
    : "View in Billing Portal";

  const handleVerifyClearance = async () => {
    setVerifying(true);
    setVerifyMessage(null);
    try {
      const res = await fetch("/api/v1/health", { cache: "no-store" });
      if (res.ok) {
        setVerifyMessage(
          "Control Plane reachable. Once your payment is recorded in the Billing Ledger, the Access Gate unlocks within 5 seconds.",
        );
      }
    } catch {
      setVerifyMessage("Unable to reach Control Plane right now.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <SystemStateShell
      httpCode="402"
      badgeLabel={
        isRestrictedOnly
          ? "Stage 2 — Admin Routes Restricted"
          : "Stage 3 — Access Gate Locked (Payment Due)"
      }
      tone={isRestrictedOnly ? "amber" : "rose"}
      title={
        isRestrictedOnly
          ? "Administrative Routes Restricted Pending Invoice Settlement"
          : "Service Access Temporarily Paused — Payment Required"
      }
      subtitle={
        isRestrictedOnly
          ? `Public customer-facing routes for ${clientName} remain online, while administrative routes (/admin) are restricted until overdue receivables are cleared.`
          : `Access to ${clientName} is paused by the RapidShift Entitlement Engine due to an overdue invoice (${daysOverdue}+ days past due).`
      }
      icon={isRestrictedOnly ? ShieldAlert : Lock}
      metrics={[
        {
          label: "Gate Enforcement",
          value: isRestrictedOnly ? "Stage 2 (Restricted)" : "Stage 3 (Strict Lock)",
          status: isRestrictedOnly ? "warn" : "err",
        },
        {
          label: "Overdue Age",
          value: `${daysOverdue} Days Past Due`,
          status: isRestrictedOnly ? "warn" : "err",
        },
        {
          label: "Invoice Reference",
          value: invoiceNumber,
          status: "neutral",
        },
        {
          label: "Balance Due",
          value: formattedAmount,
          status: "warn",
        },
      ]}
      actions={[
        {
          label: "Settle Invoice in Client Portal",
          href: "/portal/billing",
          variant: "primary",
          icon: CreditCard,
        },
        {
          label: verifying ? "Checking Gate Status..." : "Re-Verify Clearance Status",
          onClick: handleVerifyClearance,
          variant: "secondary",
          icon: RefreshCw,
        },
        {
          label: "Contact Commercial & SLA Desk",
          href: "/portal/support",
          variant: "ghost",
          icon: LifeBuoy,
        },
      ]}
    >
      <div className="space-y-4">
        {/* 3-Stage Tiered Access Gate Progression */}
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[var(--ink-secondary)]">
              3-Stage Tiered Entitlement Policy
            </span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Instant unlock (&lt;5s) on settlement</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] text-xs">
            <div className="p-3.5 bg-[var(--bg-surface)] min-w-0">
              <div className="font-mono text-[11px] text-[var(--accent-signal)] font-semibold">
                Stage 1 — Days 1–3
              </div>
              <div className="font-semibold text-[var(--ink-primary)] mt-0.5">
                Grace Period Banner
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] mt-1 leading-relaxed">
                Full app and admin access allowed with a settlement notice.
              </div>
            </div>

            <div
              className={`p-3.5 min-w-0 ${
                isRestrictedOnly ? "bg-amber-50/70 dark:bg-amber-950/30" : "bg-[var(--bg-surface)]"
              }`}
            >
              <div className="font-mono text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                Stage 2 — Days 4–7
              </div>
              <div className="font-semibold text-[var(--ink-primary)] mt-0.5">
                Admin Restricted Mode
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] mt-1 leading-relaxed">
                Public traffic stays live; `/admin` routes redirect to settlement.
              </div>
            </div>

            <div
              className={`p-3.5 min-w-0 ${
                !isRestrictedOnly ? "bg-rose-50/70 dark:bg-rose-950/30" : "bg-[var(--bg-surface)]"
              }`}
            >
              <div className="font-mono text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                Stage 3 — Day 8+
              </div>
              <div className="font-semibold text-[var(--ink-primary)] mt-0.5">
                Strict Access Gate Lock
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] mt-1 leading-relaxed">
                Application routes paused until the overdue invoice is settled.
              </div>
            </div>
          </div>
        </div>

        {/* Fast Restoration Steps */}
        <div className="p-4 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--accent-signal)]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1 min-w-0">
            <div className="font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
              <span>Restore full access immediately</span>
            </div>
            <p className="text-[var(--ink-secondary)] leading-relaxed">
              Sign in to the{" "}
              <a href="/portal/billing" className="text-[var(--accent-signal)] font-semibold underline">
                Client Billing Portal
              </a>{" "}
              to download your invoice PDF and submit your UPI, NEFT, RTGS, or wire reference.
            </p>
          </div>
          {returnUrl && returnUrl !== "/portal" && (
            <a
              href={returnUrl}
              className="inline-flex items-center gap-1.5 px-3 min-h-9 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-signal)] transition-colors shrink-0"
            >
              <span>Return to App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {verifyMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            {verifyMessage}
          </div>
        )}
      </div>
    </SystemStateShell>
  );
}

export default function PaymentRequiredPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--bg-canvas)]" />}>
      <PaymentRequiredContent />
    </Suspense>
  );
}
