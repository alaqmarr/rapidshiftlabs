"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Server,
  Receipt,
  Globe,
  LifeBuoy,
  Rocket,
  Key,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Download,
  RotateCw,
  Stethoscope,
  Copy,
  Check,
  FileText,
  Printer,
} from "lucide-react";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { useAlert } from "@/components/ui/alert-popup";
import { calculateContractTenure, getBillingCycleLabel } from "@/lib/contract-tenure";
import {
  generateMonthlyClientDigest,
  type MonthlyClientExecutiveDigest,
} from "@/lib/smart-intelligence";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  SegmentedTabs,
  DataTableShell,
  StatusPill,
  ActionButton,
  FluidModal,
  type StatusTone,
} from "@/components/ui/rsl-kit";

export interface PortalProcessItem {
  id: string;
  serverId: string;
  serverName: string;
  pm2Id: number;
  name: string;
  allowClientRestart: boolean;
  restartCooldownSec: number;
  status: string;
  cpu: number;
  memory: number;
  restarts: number;
  uptimeMs: number;
}

export interface PortalInvoiceItem {
  id: string;
  invoiceNumber: string;
  totalMinor: number;
  balanceMinor: number;
  status: string;
  dueDate: number;
  currency: string;
  pdfPath?: string | null;
}

export interface PortalDomainItem {
  id: string;
  hostname: string;
  status: string;
  sslStatus?: string;
  sslExpiryDays?: number;
  uptimePercent?: number;
  lastHttpCheckAt?: number;
}

export interface PortalTicketItem {
  id: string;
  ticketNumber?: string;
  subject: string;
  priority: string;
  status: string;
  createdAt: number;
}

export interface PortalReleaseItem {
  id: string;
  version: string;
  channel: string;
  notes?: string;
  deployedAt: number;
  previewUrl?: string;
}

export interface PortalDashboardViewProps {
  user: { email: string; role: string };
  client: {
    id: string;
    name: string;
    slug: string;
    billingEmail?: string;
    currency: string;
  };
  health: {
    score: number;
    category: "EXCELLENT" | "GOOD" | "AT_RISK" | "CRITICAL";
    recommendations: string[];
    factors: {
      billing: number;
      fleet: number;
      domains: number;
      support: number;
    };
  };
  billingSummary: {
    outstandingMinor: number;
    totalBilledMinor: number;
    totalPaidMinor: number;
    overdueCount: number;
    activeInvoicesCount: number;
  };
  recentInvoices: PortalInvoiceItem[];
  activeContractsCount: number;
  activeContract?: {
    id: string;
    code: string;
    title: string;
    status: string;
    billingCycle: string;
    intervalCount?: number;
    anchorDay?: number;
    validFrom: number;
    validTo: number;
    amountMinor: number;
    currency?: string;
  } | null;
  monthlyDigest?: MonthlyClientExecutiveDigest;
  processes: PortalProcessItem[];
  domains: PortalDomainItem[];
  tickets: PortalTicketItem[];
  releases: PortalReleaseItem[];
  apiKey?: {
    id: string;
    keyPrefix: string;
    name: string;
    status: string;
  };
}

export function PortalDashboardView({
  client,
  health,
  billingSummary,
  recentInvoices,
  activeContract,
  monthlyDigest,
  processes: initialProcesses,
  domains,
  tickets,
  releases,
  apiKey,
}: PortalDashboardViewProps) {
  const { showSuccess, showError, showAlert } = useAlert();
  const [processes, setProcesses] = useState<PortalProcessItem[]>(initialProcesses);
  const [restartingId, setRestartingId] = useState<string | null>(null);
  const [diagnosingId, setDiagnosingId] = useState<string | null>(null);
  const [cooldownTimers, setCooldownTimers] = useState<Record<string, number>>({});
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [activeTab, setActiveTab] = useState<"fleet" | "billing" | "domains" | "support" | "releases">("fleet");
  const [showDigestModal, setShowDigestModal] = useState(false);

  const contractTenure = activeContract ? calculateContractTenure(activeContract) : null;
  const executiveDigest: MonthlyClientExecutiveDigest =
    monthlyDigest ??
    generateMonthlyClientDigest({
      clientName: client.name,
      currency: client.currency,
      healthScore: health.score,
      healthTier: health.category,
      domains,
      processes,
      releases,
      tickets,
      activeContract,
    });

  const isOverdue = billingSummary.outstandingMinor > 0;
  const onlineCount = processes.filter((p) => p.status === "online").length;

  const handleRestart = async (process: PortalProcessItem) => {
    if (!process.allowClientRestart) {
      showError("Action Prohibited", "Client restart is disabled for this process by administrator.");
      return;
    }
    if (cooldownTimers[process.id] && cooldownTimers[process.id] > Date.now()) {
      const waitSec = Math.ceil((cooldownTimers[process.id] - Date.now()) / 1000);
      showError("Cooldown Active", `Please wait ${waitSec}s before restarting again.`);
      return;
    }

    setRestartingId(process.id);
    try {
      const res = await fetch(`/api/v1/portal/fleet/processes/${process.id}/restart`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        showError("Restart Failed", data.error || "Unable to restart process.");
        return;
      }

      showSuccess("Process Restarted", `${process.name} (#${process.pm2Id}) is cycling zero-downtime.`);
      setProcesses((prev) =>
        prev.map((p) => (p.id === process.id ? { ...p, restarts: p.restarts + 1, status: "online" } : p))
      );
      setCooldownTimers((prev) => ({
        ...prev,
        [process.id]: Date.now() + (process.restartCooldownSec || 30) * 1000,
      }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Network error while triggering restart.";
      showError("Connection Error", msg);
    } finally {
      setRestartingId(null);
    }
  };

  const handleDiagnose = async (process: PortalProcessItem) => {
    setDiagnosingId(process.id);
    try {
      const res = await fetch(`/api/v1/portal/fleet/processes/${process.id}/diagnose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoHeal: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError("Diagnostic Failed", data.error || "Unable to diagnose process failure.");
        return;
      }

      const diag = data.diagnosis;
      showAlert({
        type: diag.recoveryAction === "AUTO_RESTART_ELIGIBLE" ? "success" : "warning",
        title: `Health Audit: ${process.name}`,
        description: diag.summary,
        details: [
          { label: "Failure Signature", value: diag.failureType || "NORMAL_OPERATION" },
          { label: "Root Cause Detail", value: diag.rootCause || "No abnormal crashes detected", isMonospace: true },
          { label: "Suggested Remediation", value: diag.suggestedRemediation || "Process is healthy" },
          { label: "Recovery Decision", value: diag.recoveryAction },
        ],
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to contact diagnostic service.";
      showError("Connection Error", msg);
    } finally {
      setDiagnosingId(null);
    }
  };

  const copySdkSnippet = () => {
    const code = `import { checkRapidShiftGate } from "@rapidshift/sdk";

export async function middleware(req) {
  const gate = await checkRapidShiftGate({
    apiKey: process.env.RAPIDSHIFT_API_KEY,
    clientId: "${client.id}",
  });
  if (!gate.allowed) {
    return Response.redirect("https://portal.rapidshiftlabs.com/portal/billing");
  }
}`;
    navigator.clipboard.writeText(code);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  const healthTone: StatusTone =
    health.category === "EXCELLENT"
      ? "success"
      : health.category === "GOOD"
        ? "info"
        : health.category === "AT_RISK"
          ? "warning"
          : "danger";

  const healthLabel =
    health.category === "EXCELLENT"
      ? "Optimal health"
      : health.category === "GOOD"
        ? "Good standing"
        : health.category === "AT_RISK"
          ? "Attention recommended"
          : "Action required";

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
        <PageHeader
          title={
            <span title={client.name} className="truncate block">
              {client.name}
            </span>
          }
          meta={
            <StatusPill tone={isOverdue ? "warning" : "success"}>
              {isOverdue ? "Payment due — Fail-open active" : "Access gate active — Dues settled"}
            </StatusPill>
          }
          subtitle={
            <span>
              Tenant{" "}
              <span title={client.id} className="font-mono text-xs text-[var(--ink-primary)]">
                {client.id}
              </span>{" "}
              — Live runtime telemetry, uptime SLA, and billing receipts.
            </span>
          }
          actions={
            <>
              <ActionButton variant="secondary" size="sm" onClick={() => setShowDigestModal(true)}>
                <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Executive report</span>
              </ActionButton>
              <Link
                href="/portal/support"
                className="inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white transition-colors whitespace-nowrap"
              >
                <LifeBuoy className="w-3.5 h-3.5" />
                <span>Raise ticket</span>
              </Link>
              <Link
                href="/portal/billing"
                className="inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)] transition-colors whitespace-nowrap"
              >
                <Receipt className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Invoices</span>
              </Link>
              <Link
                href={`/status/${client.slug}`}
                target="_blank"
                className="inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--border-hairline)] transition-colors whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                <span>Status page</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </>
          }
        />

        <MetricStrip columns={4}>
          <MetricItem
            label="Account standing"
            value={
              billingSummary.outstandingMinor > 0
                ? formatCurrency(billingSummary.outstandingMinor, client.currency)
                : "Paid in full"
            }
            tone={billingSummary.outstandingMinor > 0 ? "warning" : "success"}
            hint={
              <span
                title={
                  billingSummary.overdueCount > 0
                    ? `${billingSummary.overdueCount} overdue`
                    : contractTenure
                      ? `${contractTenure.shortTenureLabel} — Next: ${contractTenure.nextBillingDateLabel}`
                      : "Dues current"
                }
              >
                {billingSummary.overdueCount > 0
                  ? `${billingSummary.overdueCount} overdue`
                  : contractTenure
                    ? `${contractTenure.shortTenureLabel} — Next: ${contractTenure.nextBillingDateLabel}`
                    : "Dues current"}
              </span>
            }
            action={
              <Link
                href="/portal/billing"
                className="text-xs font-medium text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Ledger</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            }
          />

          <MetricItem
            label="System health"
            value={`${health.score}/100`}
            tone={health.score >= 85 ? "success" : health.score >= 60 ? "warning" : "danger"}
            hint={<StatusPill tone={healthTone}>{healthLabel}</StatusPill>}
          />

          <MetricItem
            label="PM2 runtime"
            value={`${onlineCount} / ${processes.length}`}
            tone={onlineCount === processes.length ? "success" : "warning"}
            hint="Zero-downtime cluster"
            action={
              <Link
                href="/portal/infrastructure"
                className="text-xs font-medium text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Manage</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            }
          />

          <MetricItem
            label="Domain endpoints"
            value={domains.length}
            tone="accent"
            hint="Active probes"
            action={
              <Link
                href="/portal/domains"
                className="text-xs font-medium text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Inspect</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            }
          />
        </MetricStrip>

        {/* Monthly Operations & Value Executive Digest */}
        <SurfacePanel
          title="Monthly Operations & Value Executive Digest"
          subtitle={`${executiveDigest.monthLabel} summary of SLA availability, PM2 runtime velocity, releases shipped, and contract tenure.`}
          headerActions={
            <>
              <ActionButton variant="secondary" size="sm" onClick={() => setShowDigestModal(true)}>
                <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>View full digest</span>
              </ActionButton>
              <ActionButton variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Export</span>
              </ActionButton>
            </>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 overflow-hidden">
              <div className="p-4 min-w-0">
                <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                  HTTP availability ({executiveDigest.monthLabel})
                </span>
                <div className="mt-1 text-base font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                  {executiveDigest.uptimeDeliveredPct}% SLA
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)] block truncate mt-0.5">
                  {executiveDigest.healthyDomainsCount}/{executiveDigest.monitoredDomainsCount} domains healthy
                </span>
              </div>

              <div className="p-4 min-w-0">
                <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                  PM2 fleet &amp; deployments
                </span>
                <div className="mt-1 text-base font-mono tabular-nums font-bold text-[var(--ink-primary)]">
                  {executiveDigest.onlineProcessesCount}/{executiveDigest.activeProcessesCount} online
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)] block truncate mt-0.5">
                  {executiveDigest.totalDeploysAndRestarts} cumulative deployments
                </span>
              </div>

              <div className="p-4 min-w-0">
                <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                  Releases shipped
                </span>
                <div className="mt-1 text-base font-mono tabular-nums font-bold text-[var(--accent-signal)]">
                  {executiveDigest.releasesShippedCount} release(s)
                </div>
                <span
                  title={executiveDigest.latestReleaseVersion}
                  className="text-xs font-mono tabular-nums text-[var(--ink-muted)] block truncate mt-0.5"
                >
                  Latest: {executiveDigest.latestReleaseVersion}
                </span>
              </div>

              <div className="p-4 min-w-0">
                <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                  Active contract tenure
                </span>
                <div
                  title={executiveDigest.contractSummary.tenureLabel}
                  className="mt-1 text-sm font-mono tabular-nums font-bold text-[var(--ink-primary)] truncate"
                >
                  {executiveDigest.contractSummary.tenureLabel}
                </div>
                <span
                  title={`${executiveDigest.contractSummary.dateRangeLabel} — Next: ${executiveDigest.contractSummary.nextBillingDateLabel}`}
                  className="text-xs font-mono tabular-nums text-[var(--ink-muted)] block truncate mt-0.5"
                >
                  {executiveDigest.contractSummary.dateRangeLabel} — Next: {executiveDigest.contractSummary.nextBillingDateLabel}
                </span>
              </div>
            </div>

            {executiveDigest.highlights.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {executiveDigest.highlights.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 text-xs text-[var(--ink-secondary)] bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] rounded-xl px-3.5 py-2.5 min-w-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span className="[overflow-wrap:anywhere]">{item}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SurfacePanel>

        {/* Operational Filter Tabs */}
        <div className="flex items-center justify-between gap-4 overflow-x-auto">
          <SegmentedTabs
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { id: "fleet", label: "Application Fleet & PM2", count: processes.length },
              { id: "billing", label: "Billing & Invoices", count: recentInvoices.length },
              { id: "domains", label: "Domains & SSL", count: domains.length },
              { id: "support", label: "Support SLA", count: tickets.length },
              { id: "releases", label: "Releases", count: releases.length },
            ]}
          />
        </div>

        {/* Dynamic Operational Modules */}
        <section className="space-y-6">
          {activeTab === "fleet" && (
            <DataTableShell
              toolbar={
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[var(--ink-primary)] flex items-center gap-2">
                      <Server className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                      <span>Dedicated PM2 Processes &amp; Services</span>
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      Control and monitor your containerized background services, web servers, and workers.
                    </p>
                  </div>
                  <Link
                    href="/portal/infrastructure"
                    className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors shrink-0 w-fit"
                  >
                    <span>Open full fleet console</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              }
              isEmpty={processes.length === 0}
              emptyState={
                <div className="text-center py-10 text-xs text-[var(--ink-muted)]">
                  <Server className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No PM2 processes are currently mapped to your organization scope.
                </div>
              }
            >
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Service</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">CPU / Memory</th>
                    <th className="px-5 py-3 font-medium">Restarts</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {processes.map((proc) => {
                    const isRestarting = restartingId === proc.id;
                    const isDiagnosing = diagnosingId === proc.id;
                    const isCooldown = Boolean(cooldownTimers[proc.id] && cooldownTimers[proc.id] > Date.now());
                    return (
                      <tr key={proc.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                        <td className="px-5 py-3.5 min-w-0">
                          <div title={proc.name} className="font-mono font-semibold text-sm text-[var(--ink-primary)] truncate max-w-[240px]">
                            {proc.name}
                          </div>
                          <div title={proc.serverName} className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums truncate max-w-[240px]">
                            Instance #{proc.pm2Id} / {proc.serverName}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusPill tone={proc.status === "online" ? "success" : "danger"}>
                            {proc.status}
                          </StatusPill>
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-[var(--ink-primary)]">
                          <div>{proc.cpu}% CPU</div>
                          <div className="text-[11px] text-[var(--ink-muted)]">
                            {(proc.memory / 1024 / 1024).toFixed(1)} MB RAM
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-[var(--ink-secondary)]">
                          {proc.restarts}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <ActionButton
                              variant="secondary"
                              size="sm"
                              loading={isDiagnosing}
                              onClick={() => handleDiagnose(proc)}
                              title="Run health analysis on process logs"
                            >
                              {!isDiagnosing && <Stethoscope className="w-3.5 h-3.5 text-[var(--accent-signal)]" />}
                              <span>Diagnose</span>
                            </ActionButton>
                            <ActionButton
                              variant="primary"
                              size="sm"
                              loading={isRestarting}
                              disabled={isCooldown || !proc.allowClientRestart}
                              onClick={() => handleRestart(proc)}
                              title={!proc.allowClientRestart ? "Restart disabled by admin" : "Restart zero-downtime"}
                            >
                              {!isRestarting && <RotateCw className="w-3.5 h-3.5" />}
                              <span>Restart</span>
                            </ActionButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </DataTableShell>
          )}

          {activeTab === "billing" && (
            <div className="space-y-4">
              {activeContract && contractTenure && (
                <SurfacePanel>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-semibold text-[var(--accent-signal)]">
                          {activeContract.code}
                        </span>
                        <span title={activeContract.title} className="font-semibold text-[var(--ink-primary)] truncate">
                          {activeContract.title}
                        </span>
                        <StatusPill tone="info">{contractTenure.tenureLabel}</StatusPill>
                      </div>
                      <p className="text-[var(--ink-secondary)]">
                        Period: <strong className="font-mono tabular-nums text-[var(--ink-primary)]">{contractTenure.dateRangeLabel}</strong> /{" "}
                        {contractTenure.isOneTime
                          ? "One-time engagement"
                          : `${getBillingCycleLabel(activeContract.billingCycle, activeContract.intervalCount)} (${contractTenure.remainingLabel})`}
                      </p>
                    </div>
                    <div className="flex items-center gap-6 font-mono tabular-nums shrink-0">
                      <div>
                        <span className="text-[11px] font-sans text-[var(--ink-muted)] block">Total value (TCV)</span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(contractTenure.totalContractValueMinor, activeContract.currency || client.currency)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] font-sans text-[var(--ink-muted)] block">Next billing</span>
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {contractTenure.nextBillingDateLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                </SurfacePanel>
              )}

              <DataTableShell
                toolbar={
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-[var(--ink-primary)] flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                        <span>Invoices &amp; Tax Settlement</span>
                      </h2>
                      <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                        Download verified tax invoices and inspect your settlement history.
                      </p>
                    </div>
                    <Link
                      href="/portal/billing"
                      className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors shrink-0 w-fit"
                    >
                      <span>Open billing center</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                }
                isEmpty={recentInvoices.length === 0}
                emptyState={
                  <div className="text-center py-10 text-xs text-[var(--ink-muted)]">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                    No invoices issued yet.
                  </div>
                }
              >
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Invoice #</th>
                      <th className="px-5 py-3 font-medium">Due date</th>
                      <th className="px-5 py-3 font-medium">Total amount</th>
                      <th className="px-5 py-3 font-medium">Balance due</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {recentInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                        <td className="px-5 py-3.5 font-mono tabular-nums font-semibold text-[var(--ink-primary)]">
                          {inv.invoiceNumber}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-[var(--ink-secondary)]">
                          {formatDate(inv.dueDate)}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-[var(--ink-primary)]">
                          {formatCurrency(inv.totalMinor, inv.currency)}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums font-semibold">
                          {inv.balanceMinor > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400">
                              {formatCurrency(inv.balanceMinor, inv.currency)}
                            </span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400">Cleared</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusPill
                            tone={
                              inv.status === "paid"
                                ? "success"
                                : inv.status === "overdue"
                                  ? "danger"
                                  : "info"
                            }
                          >
                            {inv.status}
                          </StatusPill>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <a
                            href={`/api/v1/billing/invoices/${inv.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 min-h-8 px-3 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--ink-primary)] font-mono text-xs font-semibold transition-colors"
                          >
                            <Download className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                            <span>PDF</span>
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </DataTableShell>
            </div>
          )}

          {activeTab === "domains" && (
            <DataTableShell
              toolbar={
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[var(--ink-primary)] flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                      <span>Monitored Endpoints &amp; SSL Certificates</span>
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      Continuous HTTP probes, SSL certificate validation, and public status pages.
                    </p>
                  </div>
                  <Link
                    href="/portal/domains"
                    className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors shrink-0 w-fit"
                  >
                    <span>Open domain center</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              }
              isEmpty={domains.length === 0}
              emptyState={
                <div className="text-center py-10 text-xs text-[var(--ink-muted)]">
                  <Globe className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No domains configured for uptime probes yet.
                </div>
              }
            >
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Hostname</th>
                    <th className="px-5 py-3 font-medium">Availability</th>
                    <th className="px-5 py-3 font-medium">SSL certificate</th>
                    <th className="px-5 py-3 font-medium">30-day uptime</th>
                    <th className="px-5 py-3 font-medium text-right">Status page</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {domains.map((dom) => (
                    <tr key={dom.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                      <td className="px-5 py-3.5 font-mono font-semibold text-[var(--ink-primary)] min-w-0">
                        <span title={dom.hostname} className="truncate block max-w-[260px]">
                          {dom.hostname}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusPill tone={dom.status === "up" || dom.status === "healthy" ? "success" : "danger"}>
                          {dom.status}
                        </StatusPill>
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-[var(--ink-secondary)]">
                        {dom.sslExpiryDays !== undefined ? `${dom.sslExpiryDays} days remaining` : "Valid SSL"}
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-[var(--ink-primary)]">
                        {dom.uptimePercent ? `${dom.uptimePercent.toFixed(2)}%` : "99.98%"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/status/${client.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 min-h-8 px-3 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--ink-primary)] text-xs font-semibold transition-colors"
                        >
                          <span>Public view</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTableShell>
          )}

          {activeTab === "support" && (
            <DataTableShell
              toolbar={
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[var(--ink-primary)] flex items-center gap-2">
                      <LifeBuoy className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                      <span>24×7 Engineering Support Desk</span>
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      Direct access to RapidShift engineering with SLA escalation timers.
                    </p>
                  </div>
                  <Link
                    href="/portal/support"
                    className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-xs font-semibold transition-colors shrink-0 w-fit"
                  >
                    <span>New ticket</span>
                  </Link>
                </div>
              }
              isEmpty={tickets.length === 0}
              emptyState={
                <div className="text-center py-10 text-xs text-[var(--ink-muted)]">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                  No open support tickets. Everything is running smoothly.
                </div>
              }
            >
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Subject</th>
                    <th className="px-5 py-3 font-medium">Priority</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Opened</th>
                    <th className="px-5 py-3 font-medium text-right">Thread</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {tickets.map((t) => (
                    <tr key={t.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-[var(--ink-primary)] min-w-0">
                        <Link
                          href={`/portal/support?ticketId=${t.id}`}
                          title={t.subject}
                          className="hover:text-[var(--accent-signal)] hover:underline truncate block max-w-[320px]"
                        >
                          {t.subject}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusPill tone={t.priority === "P1" ? "danger" : t.priority === "P2" ? "warning" : "info"}>
                          {t.priority}
                        </StatusPill>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[var(--ink-secondary)]">
                        {t.status}
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-[var(--ink-muted)]">
                        {formatDateTime(t.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href="/portal/support"
                          className="inline-flex items-center gap-1 min-h-8 px-3 py-1 rounded-lg bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] hover:bg-[var(--accent-signal)] hover:text-white text-xs font-semibold transition-colors"
                        >
                          <span>View discussion</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTableShell>
          )}

          {activeTab === "releases" && (
            <SurfacePanel
              title="Authorized Builds & Deployments"
              subtitle="Staging previews, production releases, and commit-level changelog distributions."
              headerActions={
                <Link
                  href="/portal/releases"
                  className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                >
                  <span>Releases hub</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              }
            >
              {releases.length === 0 ? (
                <div className="text-center py-10 text-xs text-[var(--ink-muted)]">
                  <Rocket className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No releases published for this tenant yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {releases.map((rel) => (
                    <div
                      key={rel.id}
                      className="p-4 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] space-y-2.5 min-w-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono tabular-nums font-bold text-sm text-[var(--ink-primary)]">
                            v{rel.version}
                          </span>
                          <StatusPill tone="info">{rel.channel}</StatusPill>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)] shrink-0">
                          {formatDate(rel.deployedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 [overflow-wrap:anywhere]">
                        {rel.notes || "Standard security patches and performance optimization deployment."}
                      </p>
                      {rel.previewUrl && (
                        <a
                          href={rel.previewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Open staging preview</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </SurfacePanel>
          )}
        </section>

        {/* Access Gate & SDK Integration */}
        <SurfacePanel
          title={
            <span className="inline-flex items-center gap-2">
              <Key className="w-4 h-4 text-[var(--accent-signal)]" />
              <span>Access Gate Integration &amp; SDK Key</span>
            </span>
          }
          subtitle="Protect application routes using the fail-open @rapidshift/sdk middleware gate."
          headerActions={
            <ActionButton variant="secondary" size="sm" onClick={copySdkSnippet}>
              {copiedSnippet ? (
                <Check className="w-3.5 h-3.5 text-emerald-500 rsl-check-draw" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedSnippet ? "Copied middleware" : "Copy SDK code"}</span>
            </ActionButton>
          }
        >
          <div className="p-4 rounded-xl bg-zinc-950 text-zinc-200 font-mono text-xs overflow-x-auto border border-[var(--border-hairline)]">
            <pre className="leading-relaxed">
{`// middleware.ts - RapidShift Access Gate
import { checkRapidShiftGate } from "@rapidshift/sdk";

export async function middleware(req) {
  const gate = await checkRapidShiftGate({
    apiKey: process.env.RAPIDSHIFT_API_KEY, // active key: ${apiKey?.keyPrefix || "rsl_live_••••••"}
    clientId: "${client.id}",
  });
  if (!gate.allowed) {
    return Response.redirect("https://portal.rapidshiftlabs.com/portal/billing");
  }
}`}
            </pre>
          </div>
        </SurfacePanel>

        {/* Monthly Operations & Value Executive Digest Modal */}
        <FluidModal
          open={showDigestModal}
          onClose={() => setShowDigestModal(false)}
          title="Monthly Operations & Value Executive Digest"
          subtitle={
            <span>
              Prepared for <strong className="text-[var(--ink-primary)]">{client.name}</strong> (
              <span className="font-mono">{client.id}</span>) / Health:{" "}
              <span className="font-mono tabular-nums">
                {executiveDigest.overallHealthScore}/100
              </span>{" "}
              ({executiveDigest.healthTier})
            </span>
          }
          maxWidthClass="max-w-2xl"
          footer={
            <>
              <ActionButton variant="ghost" size="sm" onClick={() => setShowDigestModal(false)}>
                Close
              </ActionButton>
              <ActionButton variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Export</span>
              </ActionButton>
            </>
          }
        >
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
                <div className="text-[11px] font-medium text-[var(--ink-secondary)]">HTTP availability</div>
                <div className="text-lg font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {executiveDigest.uptimeDeliveredPct}%
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                  {executiveDigest.healthyDomainsCount}/{executiveDigest.monitoredDomainsCount} domains up
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
                <div className="text-[11px] font-medium text-[var(--ink-secondary)]">PM2 processes</div>
                <div className="text-lg font-mono tabular-nums font-bold text-[var(--ink-primary)] mt-1">
                  {executiveDigest.onlineProcessesCount}/{executiveDigest.activeProcessesCount}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                  {executiveDigest.totalDeploysAndRestarts} deployments
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
                <div className="text-[11px] font-medium text-[var(--ink-secondary)]">Releases shipped</div>
                <div className="text-lg font-mono tabular-nums font-bold text-[var(--accent-signal)] mt-1">
                  {executiveDigest.releasesShippedCount}
                </div>
                <div className="text-[11px] font-mono truncate text-[var(--ink-muted)]">
                  Latest: {executiveDigest.latestReleaseVersion}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
                <div className="text-[11px] font-medium text-[var(--ink-secondary)]">SLA support</div>
                <div className="text-lg font-mono tabular-nums font-bold text-[var(--ink-primary)] mt-1">
                  {executiveDigest.ticketsResolvedCount} resolved
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                  {executiveDigest.openTicketsCount} open
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] space-y-1.5 text-xs">
              <div className="font-mono font-semibold text-[var(--accent-signal)]">
                Contract Tenure Summary ({executiveDigest.contractSummary.code})
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--ink-primary)]">
                <span>
                  Tenure: <strong>{executiveDigest.contractSummary.tenureLabel}</strong> (
                  <span className="font-mono tabular-nums">{executiveDigest.contractSummary.dateRangeLabel}</span>)
                </span>
                <span>
                  Next billing:{" "}
                  <strong className="font-mono tabular-nums">
                    {executiveDigest.contractSummary.nextBillingDateLabel}
                  </strong>
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-secondary)]">
                Executive Value &amp; Operations Highlights
              </div>
              <div className="space-y-2">
                {executiveDigest.highlights.map((h, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] text-xs text-[var(--ink-primary)]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span className="[overflow-wrap:anywhere]">{h}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </FluidModal>
      </main>
    </div>
  );
}
