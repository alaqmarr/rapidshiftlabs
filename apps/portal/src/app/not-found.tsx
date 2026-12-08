"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  Home,
  ArrowLeft,
  Activity,
  Users,
  Receipt,
  Server,
  Globe,
} from "lucide-react";
import { SystemStateShell } from "@/components/system/system-state-shell";

const emptySubscribe = () => () => {};

export default function GlobalNotFoundPage() {
  const rawPathname = usePathname() || "/";
  const router = useRouter();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const pathname = mounted ? rawPathname : "/";

  const isAdmin = pathname.startsWith("/admin");
  const isPortal = pathname.startsWith("/portal");
  const isStatus = pathname.startsWith("/status");
  const isDocs = pathname.startsWith("/docs");

  const contextHint = isStatus
    ? "The requested organization slug or client ID does not match an active public status page."
    : isAdmin
      ? "The requested Admin Control Plane resource or identifier could not be located."
      : isPortal
        ? "The requested Client Portal page or resource does not exist in your tenant workspace."
        : isDocs
          ? "The documentation guide or API endpoint reference you requested has moved or does not exist."
          : "The route, resource identifier, or endpoint you requested could not be found on the RapidShift Control Plane.";

  return (
    <SystemStateShell
      httpCode="404"
      badgeLabel="Resource Not Found"
      tone="blue"
      title="We couldn't find that page or resource"
      subtitle={contextHint}
      icon={Compass}
      metrics={[
        { label: "Control Plane", value: "Online (WAL)", status: "ok" },
        { label: "Access Gate", value: "Operational", status: "ok" },
        {
          label: "Detected Realm",
          value: isAdmin ? "Admin Console" : isPortal ? "Client Portal" : isStatus ? "Public Status" : "Public",
          status: "neutral",
        },
        { label: "Resolution", value: "Route Unmatched", status: "warn" },
      ]}
      actions={[
        {
          label: isAdmin ? "Admin Command Center" : isPortal ? "Client Portal Overview" : "Return to Dashboard",
          href: isAdmin ? "/admin" : isPortal ? "/portal" : "/admin",
          variant: "primary",
          icon: Home,
        },
        {
          label: "Go Back",
          onClick: () => router.back(),
          variant: "secondary",
          icon: ArrowLeft,
        },
        {
          label: "System Status Page",
          href: "/status/system",
          variant: "ghost",
          icon: Activity,
        },
      ]}
    >
      {/* Contextual Suggested Destinations */}
      <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden">
        <div className="px-4 py-2.5 bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-xs font-mono text-[var(--ink-secondary)]">
          Recommended Destinations
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[var(--border-hairline)] text-xs">
          <Link
            href={isPortal ? "/portal/billing" : "/admin/clients"}
            className="p-3 bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]/60 transition-colors flex items-center gap-2.5 min-w-0"
          >
            {isPortal ? (
              <Receipt className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
            ) : (
              <Users className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
            )}
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ink-primary)] truncate">
                {isPortal ? "Billing & Invoices" : "Clients Directory"}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                {isPortal ? "Invoices & Contract Tenure" : "Manage Tenants & Contracts"}
              </div>
            </div>
          </Link>

          <Link
            href={isPortal ? "/portal/infrastructure" : "/admin/servers"}
            className="p-3 bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]/60 transition-colors flex items-center gap-2.5 min-w-0"
          >
            <Server className="w-4 h-4 text-emerald-500 shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ink-primary)] truncate">
                Fleet &amp; PM2 Suite
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                Live Processes &amp; Logs
              </div>
            </div>
          </Link>

          <Link
            href={isPortal ? "/portal/domains" : "/admin/domains"}
            className="p-3 bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]/60 transition-colors flex items-center gap-2.5 min-w-0"
          >
            <Globe className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ink-primary)] truncate">
                Domains &amp; SSL Health
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                Uptime &amp; TLS Expiry
              </div>
            </div>
          </Link>
        </div>
      </div>
    </SystemStateShell>
  );
}
