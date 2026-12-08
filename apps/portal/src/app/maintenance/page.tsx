"use client";

import React, { useState } from "react";
import {
  Wrench,
  RefreshCw,
  Activity,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Database,
  Server,
  Radio,
} from "lucide-react";
import { SystemStateShell } from "@/components/system/system-state-shell";
import { StatusPill, type StatusTone } from "@/components/ui/rsl-kit";

export default function MaintenancePage() {
  const [probing, setProbing] = useState(false);
  const [probeStatus, setProbeStatus] = useState<string | null>(null);

  const handleCheckStatus = async () => {
    setProbing(true);
    setProbeStatus(null);
    try {
      const res = await fetch("/api/v1/health", { cache: "no-store" });
      if (res.ok) {
        setProbeStatus("Control Plane API responded 200 OK — Services are coming back online.");
      } else {
        setProbeStatus(`Maintenance window still active (HTTP ${res.status}).`);
      }
    } catch {
      setProbeStatus("Maintenance window still active. Please check again shortly.");
    } finally {
      setProbing(false);
    }
  };

  const subsystems: Array<{
    name: string;
    detail: string;
    status: string;
    tone: StatusTone;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      name: "Edge Access Gate & SDK Verification",
      detail: "Fail-open active — client production apps remain online",
      status: "Operational",
      tone: "success",
      icon: ShieldCheck,
    },
    {
      name: "SQLite WAL Storage & Schema Engine",
      detail: "Online checkpoint and non-blocking migration",
      status: "Upgrading",
      tone: "warning",
      icon: Database,
    },
    {
      name: "PM2 Fleet & SSH Command Broker",
      detail: "Background monitoring active",
      status: "Standby",
      tone: "info",
      icon: Server,
    },
    {
      name: "Cookieless Telemetry & SSE Bus",
      detail: "Events buffered without packet loss",
      status: "Buffered",
      tone: "success",
      icon: Radio,
    },
  ];

  return (
    <SystemStateShell
      httpCode="503"
      badgeLabel="Scheduled Maintenance Window"
      tone="amber"
      title="RapidShift Control Plane is Undergoing Scheduled Maintenance"
      subtitle="We are running a scheduled infrastructure upgrade and WAL database checkpoint. Client applications using the RapidShift SDK continue operating normally in fail-open mode."
      icon={Wrench}
      metrics={[
        { label: "Client App Traffic", value: "100% Uninterrupted", status: "ok" },
        { label: "SDK Fail-Open", value: "Active & Verified", status: "ok" },
        { label: "Database Integrity", value: "WAL Online Backup", status: "warn" },
        { label: "Estimated Window", value: "< 15 Minutes", status: "neutral" },
      ]}
      actions={[
        {
          label: probing ? "Checking Control Plane..." : "Check Maintenance Completion",
          onClick: handleCheckStatus,
          variant: "primary",
          icon: RefreshCw,
        },
        {
          label: "Live Platform Status Page",
          href: "/status/system",
          variant: "secondary",
          icon: Activity,
        },
      ]}
    >
      <div className="space-y-4">
        {/* Progress Bar */}
        <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] space-y-2.5">
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="font-semibold text-[var(--ink-primary)] flex items-center gap-1.5 min-w-0">
              <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="truncate">Upgrade Progress: Rolling Deployment &amp; WAL Checkpoint</span>
            </span>
            <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400 font-bold shrink-0">
              78%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--border-hairline)] overflow-hidden">
            <div className="h-full w-[78%] rounded-full bg-amber-500 transition-[width]" />
          </div>
        </div>

        {/* Hairline Subsystem Matrix */}
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-2 gap-px overflow-hidden">
          {subsystems.map((sub, i) => {
            const SubIcon = sub.icon;
            return (
              <div
                key={i}
                className="p-3.5 bg-[var(--bg-surface)] flex items-start justify-between gap-3 min-w-0"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <SubIcon className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--ink-primary)] truncate" title={sub.name}>
                      {sub.name}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 [overflow-wrap:anywhere]">
                      {sub.detail}
                    </div>
                  </div>
                </div>
                <StatusPill tone={sub.tone} className="shrink-0">
                  {sub.status}
                </StatusPill>
              </div>
            );
          })}
        </div>

        {probeStatus && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{probeStatus}</span>
          </div>
        )}
      </div>
    </SystemStateShell>
  );
}
