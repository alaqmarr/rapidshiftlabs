"use client";

import React, { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ShieldAlert,
  Home,
  ArrowLeft,
  KeyRound,
  Users,
} from "lucide-react";
import { SystemStateShell } from "@/components/system/system-state-shell";

function UnauthorizedContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const reason = searchParams.get("reason") || "role_restricted";
  const role = searchParams.get("role") || "authenticated user";
  const targetPath = searchParams.get("path") || "";

  const isRealmMismatch = reason === "realm_mismatch";

  return (
    <SystemStateShell
      httpCode="403"
      badgeLabel={
        isRealmMismatch
          ? "Realm Isolation Enforced"
          : "RBAC Role Segregation — Access Restricted"
      }
      tone="blue"
      title={
        isRealmMismatch
          ? "Cross-Realm Session Access Denied"
          : "Insufficient Role Permissions for This Module"
      }
      subtitle={
        isRealmMismatch
          ? "Admin Control Plane sessions and Client Portal sessions are strictly separated. Sign in with an account for the target realm."
          : `Your current staff role (${role.toUpperCase()}) does not have permission to access ${
              targetPath || "this restricted administrative suite"
            }.`
      }
      icon={ShieldAlert}
      metrics={[
        { label: "Active Role", value: role.toUpperCase(), status: "warn" },
        { label: "Target Path", value: targetPath || "Restricted Suite", status: "err" },
        { label: "RBAC Policy", value: "Strict Enforcement", status: "ok" },
        { label: "Audit Trail", value: "Logged", status: "neutral" },
      ]}
      actions={[
        {
          label: "Return to Allowed Dashboard",
          href: targetPath.startsWith("/portal") ? "/portal" : "/admin",
          variant: "primary",
          icon: Home,
        },
        {
          label: "Sign In with Different Account",
          href: targetPath.startsWith("/portal") ? "/portal/login" : "/admin/login",
          variant: "secondary",
          icon: KeyRound,
        },
        {
          label: "Go Back",
          onClick: () => router.back(),
          variant: "ghost",
          icon: ArrowLeft,
        },
      ]}
    >
      <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden text-xs">
        <div className="px-4 py-2.5 bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] font-mono text-[var(--ink-secondary)] flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
          <span>Role-Based Access Control (RBAC) Matrix</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[var(--border-hairline)] text-[11px] text-[var(--ink-secondary)]">
          <div className="p-3 bg-[var(--bg-surface)]">
            <strong className="text-[var(--ink-primary)]">Owner / SuperAdmin:</strong> Full commercial, infrastructure,
            vault, team &amp; settings access.
          </div>
          <div className="p-3 bg-[var(--bg-surface)]">
            <strong className="text-[var(--ink-primary)]">Finance:</strong> Clients, Contracts, GST Invoices, Payments
            &amp; Analytics.
          </div>
          <div className="p-3 bg-[var(--bg-surface)]">
            <strong className="text-[var(--ink-primary)]">Operations (Ops):</strong> Fleet &amp; PM2, Domains &amp; SSL,
            Vault, Releases &amp; Support.
          </div>
          <div className="p-3 bg-[var(--bg-surface)]">
            <strong className="text-[var(--ink-primary)]">Support:</strong> 24×7 SLA Support Desk, Clients (Read)
            &amp; Domain Status.
          </div>
        </div>
      </div>
    </SystemStateShell>
  );
}

export default function UnauthorizedPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--bg-canvas)]" />}>
      <UnauthorizedContent />
    </Suspense>
  );
}
