"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  AlertOctagon,
  RefreshCw,
  Activity,
  ShieldCheck,
  LifeBuoy,
  CheckCircle2,
  Home,
} from "lucide-react";
import { SystemStateShell } from "@/components/system/system-state-shell";

export default function DowntimePage() {
  const [probing, setProbing] = useState(false);
  const [healthState, setHealthState] = useState<{
    reachable: boolean;
    latencyMs: number | null;
    checkedAt: string;
  }>({
    reachable: false,
    latencyMs: null,
    checkedAt: "Pending probe...",
  });

  const runLiveHealthProbe = useCallback(async () => {
    setProbing(true);
    const start = performance.now();
    try {
      const res = await fetch("/api/v1/health", { cache: "no-store" });
      const latency = Math.round(performance.now() - start);
      setHealthState({
        reachable: res.ok,
        latencyMs: latency,
        checkedAt: new Date().toLocaleTimeString(),
      });
    } catch {
      setHealthState({
        reachable: false,
        latencyMs: null,
        checkedAt: new Date().toLocaleTimeString(),
      });
    } finally {
      setProbing(false);
    }
  }, []);

  useEffect(() => {
    const immediate = setTimeout(() => {
      void runLiveHealthProbe();
    }, 0);
    const timer = setInterval(() => {
      void runLiveHealthProbe();
    }, 15_000);
    return () => {
      clearTimeout(immediate);
      clearInterval(timer);
    };
  }, [runLiveHealthProbe]);

  return (
    <SystemStateShell
      httpCode="503"
      badgeLabel={
        healthState.reachable
          ? "Service Recovered — Online"
          : "Service Outage — Fail-Open Active"
      }
      tone={healthState.reachable ? "emerald" : "rose"}
      title={
        healthState.reachable
          ? "Control Plane Connectivity Restored"
          : "Temporary Control Plane Service Interruption"
      }
      subtitle="Our PM2 self-healing daemon and SRE team are resolving a service interruption. Client applications using @rapidshift/sdk fail open automatically and remain accessible."
      icon={healthState.reachable ? CheckCircle2 : AlertOctagon}
      metrics={[
        {
          label: "Live Health Probe",
          value: healthState.reachable ? "200 OK (Online)" : "Degraded / Recovering",
          status: healthState.reachable ? "ok" : "err",
        },
        {
          label: "Probe Latency",
          value: healthState.latencyMs != null ? `${healthState.latencyMs} ms` : "Timeout",
          status: healthState.reachable ? "ok" : "warn",
        },
        {
          label: "Client SDK Mode",
          value: "Fail-Open Guaranteed",
          status: "ok",
        },
        {
          label: "Last Checked",
          value: healthState.checkedAt,
          status: "neutral",
        },
      ]}
      actions={[
        {
          label: probing ? "Probing /api/v1/health..." : "Run Live Health Probe Now",
          onClick: runLiveHealthProbe,
          variant: "primary",
          icon: RefreshCw,
        },
        {
          label: "Return to Control Plane",
          href: "/admin",
          variant: "secondary",
          icon: Home,
        },
        {
          label: "Global Status Page",
          href: "/status/system",
          variant: "ghost",
          icon: Activity,
        },
        {
          label: "P1 Incident Desk",
          href: "/portal/support",
          variant: "ghost",
          icon: LifeBuoy,
        },
      ]}
    >
      {/* Fail-Open Architectural Guarantee Banner */}
      <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 flex items-start gap-3.5 text-xs">
        <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <div className="font-semibold text-[var(--ink-primary)]">
            Zero-Downtime Client SDK Fail-Open Architecture
          </div>
          <p className="text-[var(--ink-secondary)] leading-relaxed">
            The RapidShift Access Gate SDK (<code className="font-mono">@rapidshift/sdk</code>) caches Ed25519 access
            passes locally and fails open (<code className="font-mono">allowed: true</code>) whenever the Control
            Plane is unreachable, keeping client production traffic online.
          </p>
        </div>
      </div>
    </SystemStateShell>
  );
}
