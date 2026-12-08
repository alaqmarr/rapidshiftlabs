"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  Receipt,
  Server,
  Globe,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Stethoscope,
  CreditCard,
  History,
  TrendingUp,
  Zap,
  ArrowUpRight,
  Calendar,
  FileText,
  Sparkles,
  Layers,
} from "lucide-react";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { useAlert } from "@/components/ui/alert-popup";
import { IosSpinner } from "@/components/ui/ios-spinner";
import {
  ActionButton,
  MetricItem,
  MetricStrip,
  PageHeader,
  SegmentedTabs,
  StatusPill,
  SurfacePanel,
  type StatusTone,
} from "@/components/ui/rsl-kit";
import type {
  SmartActionItem,
  CashflowForecastMetrics,
  CorrelatedIncidentItem,
} from "@/lib/smart-intelligence";

export interface AtRiskClientItem {
  id: string;
  name: string;
  slug: string;
  tier: string;
  healthScore: number;
  healthCategory: "EXCELLENT" | "GOOD" | "AT_RISK" | "CRITICAL";
  primaryRisk: string;
  factors: {
    billing: number;
    fleet: number;
    domains: number;
    support: number;
  };
  outstandingPaise: number;
}

export interface AdminInvoiceItem {
  id: string;
  invoiceNumber: string;
  clientName: string;
  clientId: string;
  totalMinor: number;
  balanceMinor: number;
  status: string;
  dueDate: number;
  currency: string;
}

export interface AdminFleetProcessItem {
  id: string;
  serverId: string;
  serverName: string;
  pm2Id: number;
  name: string;
  clientId: string | null;
  clientName?: string;
  status: string;
  cpu: number;
  memory: number;
  restarts: number;
  uptimeMs: number;
}

export interface AdminMonitoredDomainItem {
  id: string;
  hostname: string;
  clientName?: string;
  status: string;
  sslStatus?: string;
  sslExpiryDays?: number;
  uptimePercent?: number;
  lastHttpCheckAt?: number;
}

export interface AdminUrgentTicketItem {
  id: string;
  ticketNumber?: string;
  subject: string;
  clientId: string;
  clientName?: string;
  priority: string;
  status: string;
  createdAt: number;
}

export interface AdminAuditRecordItem {
  id: string;
  action: string;
  actorEmail?: string | null;
  actorType: string;
  entityType: string;
  entityId: string;
  timestamp: number;
}

export interface AdminDashboardViewProps {
  user: { email: string; role: string };
  kpis: {
    clientCount: number;
    contractCount: number;
    outstandingPaise: number;
    totalBilledPaise: number;
    serverCount: number;
    domainCount: number;
    ticketCount: number;
    releaseCount: number;
    vaultCount: number;
    onlineProcesses: number;
    totalProcesses: number;
    erroredProcesses: number;
    atRiskClientsCount: number;
  };
  atRiskClients: AtRiskClientItem[];
  recentInvoices: AdminInvoiceItem[];
  fleetProcesses: AdminFleetProcessItem[];
  monitoredDomains: AdminMonitoredDomainItem[];
  urgentTickets: AdminUrgentTicketItem[];
  recentAuditLogs: AdminAuditRecordItem[];
  smartActions?: SmartActionItem[];
  cashflowForecast?: CashflowForecastMetrics;
  correlatedIncidents?: CorrelatedIncidentItem[];
}

export function AdminDashboardView({
  user,
  kpis,
  atRiskClients,
  recentInvoices,
  fleetProcesses,
  monitoredDomains,
  urgentTickets,
  recentAuditLogs,
  smartActions = [],
  cashflowForecast,
  correlatedIncidents = [],
}: AdminDashboardViewProps) {
  const router = useRouter();
  const { showSuccess, showError, showAlert } = useAlert();
  const [diagnosingProcessId, setDiagnosingProcessId] = useState<string | null>(null);
  const [executingActionId, setExecutingActionId] = useState<string | null>(null);
  const [completedActionIds, setCompletedActionIds] = useState<Record<string, boolean>>({});
  const [rollingContractId, setRollingContractId] = useState<string | null>(null);
  const [processes, setProcesses] = useState<AdminFleetProcessItem[]>(fleetProcesses);
  const [activeTab, setActiveTab] = useState<"radar" | "fleet" | "billing" | "domains" | "support">("radar");

  const handleExecuteSmartAction = async (action: SmartActionItem) => {
    if (!action.apiAction) return;
    setExecutingActionId(action.id);
    try {
      const res = await fetch(action.apiAction.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action.apiAction.payload || {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError("Autopilot Execution Failed", data.error || "Unable to complete automated action.");
        return;
      }
      setCompletedActionIds((prev) => ({ ...prev, [action.id]: true }));
      showSuccess(
        "Smart Autopilot Executed",
        data.message || data.diagnosis?.summary || `Completed action: ${action.actionLabel}`,
      );
      router.refresh();
    } catch (err: any) {
      showError("Execution Error", err.message || "Failed to execute smart action.");
    } finally {
      setExecutingActionId(null);
    }
  };

  const handleRollForwardContract = async (contractId: string, contractCode: string) => {
    setRollingContractId(contractId);
    try {
      const res = await fetch(`/api/v1/admin/contracts/${contractId}/autopilot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "roll_forward_renewal" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError("Roll-Forward Failed", data.error || "Unable to roll forward contract tenure.");
        return;
      }
      showSuccess(
        "Contract Tenure Rolled Forward",
        data.message || `Contract ${contractCode} has been rolled forward by its full tenure period.`,
      );
      router.refresh();
    } catch (err: any) {
      showError("Roll-Forward Error", err.message || "Failed to roll forward contract renewal.");
    } finally {
      setRollingContractId(null);
    }
  };

  const handleDiagnose = async (process: AdminFleetProcessItem, autoHeal: boolean) => {
    setDiagnosingProcessId(process.id);
    try {
      const res = await fetch(`/api/v1/admin/servers/processes/${process.id}/diagnose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoHeal }),
      });
      const data = await res.json();

      if (!res.ok) {
        showError("Diagnostic Failed", data.error || "Unable to diagnose process failure.");
        return;
      }

      const diag = data.diagnosis;
      showAlert({
        type: diag.recoveryAction === "AUTO_RESTART_ELIGIBLE" ? "success" : "warning",
        title: `AI Diagnosis: ${process.name} (#${process.pm2Id})`,
        description: diag.summary,
        details: [
          { label: "Detected Failure Pattern", value: diag.failureType || "UNKNOWN_ERROR" },
          { label: "Root Cause Signature", value: diag.rootCause || "None detected", isMonospace: true },
          { label: "Suggested Remediation", value: diag.suggestedRemediation || "Review application stdout logs" },
          { label: "Recovery Decision", value: diag.recoveryAction },
          { label: "Heal Action Executed", value: data.healResult?.actionTaken || (autoHeal ? "Attempted" : "Diagnosis Only") },
        ],
      });

      if (data.healResult?.actionTaken === "RESTARTED_PROCESS") {
        setProcesses((prev) =>
          prev.map((p) => (p.id === process.id ? { ...p, status: "online", restarts: p.restarts + 1 } : p)),
        );
      }
    } catch (err: any) {
      showError("Connection Error", err.message || "Failed to reach diagnostic agent.");
    } finally {
      setDiagnosingProcessId(null);
    }
  };

  const getHealthBadge = (category: string, score: number) => {
    const tone: StatusTone =
      category === "EXCELLENT"
        ? "success"
        : category === "GOOD"
          ? "info"
          : category === "AT_RISK"
            ? "warning"
            : "danger";
    const label =
      category === "EXCELLENT"
        ? "Excellent"
        : category === "GOOD"
          ? "Good"
          : category === "AT_RISK"
            ? "At Risk"
            : "Critical";
    return (
      <StatusPill tone={tone}>
        <span className="font-mono tabular-nums">{score}/100</span> {label}
      </StatusPill>
    );
  };

  const overdueCount = recentInvoices.filter((i) => i.status === "overdue").length;
  const sslExpiringCount = monitoredDomains.filter((d) => (d.sslExpiryDays ?? 99) < 30).length;

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
        <PageHeader
          title="Admin Mission Control"
          meta={<StatusPill tone="info">Live Telemetry</StatusPill>}
          subtitle={
            <span>
              Signed in as{" "}
              <span className="font-mono text-[var(--ink-primary)] font-medium">{user.email}</span> (
              <span className="capitalize">{user.role}</span>). Monitor client health, billing, fleet runtime, and
              endpoints.
            </span>
          }
          actions={
            <>
              <Link
                href="/admin/clients"
                className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 py-2 rounded-xl bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors whitespace-nowrap"
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>New Client</span>
              </Link>
              <Link
                href="/admin/invoices"
                className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Receipt className="w-4 h-4 shrink-0" />
                <span>Issue Invoice</span>
              </Link>
              <Link
                href="/admin/domains"
                className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--border-hairline)] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Globe className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                <span>Probes</span>
              </Link>
            </>
          }
        />

        {/* Unified KPI Band */}
        <MetricStrip columns={4}>
          <MetricItem
            label="Ledger Outstanding"
            value={formatCurrency(kpis.outstandingPaise, "INR")}
            tone={overdueCount > 0 ? "danger" : "neutral"}
            hint={`${overdueCount} overdue invoice${overdueCount === 1 ? "" : "s"}`}
            action={
              <Link
                href="/admin/invoices"
                className="text-xs font-medium text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Collect</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            }
          />
          <MetricItem
            label="Client Health Radar"
            value={kpis.clientCount}
            tone={kpis.atRiskClientsCount > 0 ? "warning" : "success"}
            hint={kpis.atRiskClientsCount > 0 ? `${kpis.atRiskClientsCount} at risk` : "All healthy"}
            action={
              <Link
                href="/admin/clients"
                className="text-xs font-medium text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Inspect</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            }
          />
          <MetricItem
            label="Fleet Integrity"
            value={`${kpis.onlineProcesses} / ${kpis.totalProcesses}`}
            tone={kpis.erroredProcesses > 0 ? "danger" : "success"}
            hint={
              kpis.erroredProcesses > 0
                ? `${kpis.erroredProcesses} errored across ${kpis.serverCount} hosts`
                : `${kpis.serverCount} hosts monitored`
            }
            action={
              <Link
                href="/admin/servers"
                className="text-xs font-medium text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Fleet</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            }
          />
          <MetricItem
            label="Endpoints & SSL"
            value={kpis.domainCount}
            tone={sslExpiringCount > 0 ? "warning" : "neutral"}
            hint={sslExpiringCount > 0 ? `${sslExpiringCount} SSL expiring soon` : "All certificates valid"}
            action={
              <Link
                href="/admin/domains"
                className="text-xs font-medium text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Probes</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            }
          />
        </MetricStrip>

        {/* Correlated Root-Cause Incidents */}
        {correlatedIncidents.length > 0 && (
          <SurfacePanel
            padded={false}
            title={
              <span className="inline-flex items-center gap-2">
                <Layers className="w-4 h-4 text-rose-500 shrink-0" />
                <span>Correlated Root-Cause Incidents</span>
              </span>
            }
            subtitle="Causal signals linked across PM2 fleet, domain probes, releases, and SLA tickets."
            headerActions={
              <StatusPill tone="danger">
                <span className="font-mono tabular-nums">{correlatedIncidents.length}</span> active
              </StatusPill>
            }
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
              {correlatedIncidents.map((inc) => (
                <div key={inc.id} className="p-4 sm:p-5 flex flex-col justify-between gap-3 min-w-0">
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <StatusPill tone={inc.severity === "critical" ? "danger" : "warning"}>
                          {inc.severity}
                        </StatusPill>
                        <span className="text-sm font-semibold text-[var(--ink-primary)] truncate" title={inc.title}>
                          {inc.title}
                        </span>
                      </div>
                      <Link
                        href={inc.actionHref}
                        className="text-xs font-semibold text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        <span>Client 360</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed [overflow-wrap:anywhere]">
                      {inc.rootCauseSummary}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {inc.signals.map((sig, idx) => (
                        <span
                          key={`${inc.id}_sig_${idx}`}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono border ${
                            sig.source === "fleet"
                              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/80"
                              : sig.source === "domain"
                                ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/80"
                                : "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border-[var(--accent-signal)]/25"
                          }`}
                        >
                          <strong className="font-semibold">{sig.source}:</strong> {sig.label} ({sig.detail})
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)]">
                    <span className="font-semibold text-[var(--ink-primary)]">Next step:</span> {inc.recommendation}
                  </div>
                </div>
              ))}
            </div>
          </SurfacePanel>
        )}

        {/* Operational Filter Switcher */}
        <div className="overflow-x-auto no-scrollbar pb-1">
          <SegmentedTabs
            value={activeTab}
            onChange={(val) => setActiveTab(val)}
            items={[
              { id: "radar", label: "Client Health Radar", count: atRiskClients.length },
              { id: "fleet", label: "Fleet Runtime", count: fleetProcesses.length },
              { id: "billing", label: "Overdue & Invoices", count: recentInvoices.length },
              { id: "domains", label: "Domains & SSL", count: monitoredDomains.length },
              { id: "support", label: "Urgent Support", count: urgentTickets.length },
            ]}
          />
        </div>

        {/* Tab Views */}
        <section className="space-y-6">
          {/* TAB 1: Client Health Radar */}
          {activeTab === "radar" && (
            <>
              <SurfacePanel
                padded={false}
                title={
                  <span className="inline-flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                    <span>Smart Autopilot Queue</span>
                  </span>
                }
                subtitle="Prioritized actions across fleet crashes, SSL renewals, contracts, billing, and P1 support."
                headerActions={
                  <StatusPill tone={smartActions.length > 0 ? "info" : "success"}>
                    <span className="font-mono tabular-nums">{smartActions.length}</span> queued
                  </StatusPill>
                }
              >
                {smartActions.length === 0 ? (
                  <div className="text-center py-10 px-4 text-xs text-[var(--ink-muted)]">
                    <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
                    No pending autopilot actions. Fleet, domains, contracts, and billing are nominal.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border-hairline)]">
                    {smartActions.map((act) => {
                      const isDone = Boolean(completedActionIds[act.id]);
                      const isRunning = executingActionId === act.id;
                      const priorityTone: StatusTone =
                        act.priority === "critical" ? "danger" : act.priority === "high" ? "warning" : "info";

                      return (
                        <div
                          key={act.id}
                          className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--bg-subtle)]/40 transition-colors"
                        >
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusPill tone={priorityTone}>{act.priority}</StatusPill>
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border border-[var(--border-hairline)]">
                                {act.category}
                              </span>
                              <span className="text-xs font-mono tabular-nums font-semibold text-[var(--ink-primary)]">
                                {act.metricBadge}
                              </span>
                              <span className="text-xs font-mono text-[var(--ink-muted)] truncate">
                                {act.clientName ? act.clientName : "Platform"}
                              </span>
                            </div>
                            <h3 className="text-sm font-semibold text-[var(--ink-primary)] [overflow-wrap:break-word]">
                              {act.title}
                            </h3>
                            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed [overflow-wrap:anywhere]">
                              {act.description}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {act.apiAction && (
                              <ActionButton
                                size="sm"
                                variant={isDone ? "secondary" : "primary"}
                                disabled={isRunning || isDone}
                                loading={isRunning}
                                onClick={() => handleExecuteSmartAction(act)}
                              >
                                {!isRunning &&
                                  (isDone ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                  ) : (
                                    <Sparkles className="w-3.5 h-3.5" />
                                  ))}
                                <span>{isDone ? "Executed" : act.actionLabel}</span>
                              </ActionButton>
                            )}
                            <Link
                              href={act.actionHref}
                              className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                            >
                              <span>{act.apiAction ? "Inspect" : act.actionLabel}</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </SurfacePanel>

              <SurfacePanel
                padded={false}
                title={
                  <span className="inline-flex items-center gap-2">
                    <Users className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                    <span>Customer 360 &amp; Health Radar</span>
                  </span>
                }
                subtitle="Weighted health scoring across Billing (35%), Fleet (25%), Domains (20%), and Support SLA (20%)."
                headerActions={
                  <Link
                    href="/admin/clients"
                    className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                  >
                    <span>Client Directory</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                }
              >
                {atRiskClients.length === 0 ? (
                  <div className="text-center py-12 px-4 text-xs text-[var(--ink-muted)]">
                    <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
                    No clients at risk. All organizations are in good standing.
                  </div>
                ) : (
                  <div className="overflow-x-auto scroll-contain">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-secondary)] font-semibold">
                          <th className="py-3 px-4 sm:px-5">Client Organization</th>
                          <th className="py-3 px-4">Health Score</th>
                          <th className="py-3 px-4">Factor Breakdown</th>
                          <th className="py-3 px-4">Primary Risk</th>
                          <th className="py-3 px-4 sm:px-5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {atRiskClients.map((client) => (
                          <tr key={client.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                            <td className="py-3.5 px-4 sm:px-5 min-w-0">
                              <Link
                                href={`/admin/clients/${client.id}`}
                                title={client.name}
                                className="font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1.5 max-w-[220px] truncate"
                              >
                                <span className="truncate">{client.name}</span>
                                <ArrowUpRight className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
                              </Link>
                              <div className="text-[11px] text-[var(--ink-muted)] font-mono truncate" title={client.id}>
                                {client.id}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {getHealthBadge(client.healthCategory, client.healthScore)}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] whitespace-nowrap">
                                <span title={`Billing: ${client.factors.billing}/100`}>
                                  Bill <strong className="text-[var(--ink-primary)]">{client.factors.billing}%</strong>
                                </span>
                                <span title={`Fleet: ${client.factors.fleet}/100`}>
                                  Fleet <strong className="text-[var(--ink-primary)]">{client.factors.fleet}%</strong>
                                </span>
                                <span title={`Domains: ${client.factors.domains}/100`}>
                                  Dom <strong className="text-[var(--ink-primary)]">{client.factors.domains}%</strong>
                                </span>
                                <span title={`Support: ${client.factors.support}/100`}>
                                  SLA <strong className="text-[var(--ink-primary)]">{client.factors.support}%</strong>
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-[240px]">
                              <span
                                title={client.primaryRisk}
                                className="inline-flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium truncate max-w-full"
                              >
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{client.primaryRisk}</span>
                              </span>
                            </td>
                            <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                              <Link
                                href={`/admin/clients/${client.id}`}
                                className="inline-flex items-center gap-1 min-h-8 px-3 py-1 rounded-lg bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] hover:bg-[var(--accent-signal)] hover:text-white font-semibold transition-colors"
                              >
                                <span>360° Profile</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </SurfacePanel>
            </>
          )}

          {/* TAB 2: Fleet Runtime & Healing */}
          {activeTab === "fleet" && (
            <SurfacePanel
              padded={false}
              title={
                <span className="inline-flex items-center gap-2">
                  <Server className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                  <span>PM2 Fleet &amp; Diagnostics</span>
                </span>
              }
              subtitle="Live process telemetry, CPU/memory load, restarts, and diagnostic auto-healing."
              headerActions={
                <Link
                  href="/admin/servers"
                  className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                >
                  <span>Fleet Manager</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              }
            >
              {processes.length === 0 ? (
                <div className="text-center py-12 px-4 text-xs text-[var(--ink-muted)]">
                  <Server className="w-7 h-7 mx-auto mb-2 opacity-50" />
                  No PM2 processes discovered yet. Run discovery in Fleet Manager.
                </div>
              ) : (
                <div className="overflow-x-auto scroll-contain">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-secondary)] font-semibold">
                        <th className="py-3 px-4 sm:px-5">Process / Host</th>
                        <th className="py-3 px-4">Client Tenant</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">CPU / Memory</th>
                        <th className="py-3 px-4">Restarts</th>
                        <th className="py-3 px-4 sm:px-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {processes.map((proc) => {
                        const isErrored = proc.status === "errored" || proc.status === "stopped";
                        const isDiagnosing = diagnosingProcessId === proc.id;
                        return (
                          <tr key={proc.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                            <td className="py-3.5 px-4 sm:px-5 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-semibold text-[var(--ink-primary)]" title={proc.name}>
                                  {proc.name}
                                </span>
                                <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                                  #{proc.pm2Id}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--ink-muted)] truncate" title={proc.serverName}>
                                {proc.serverName}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              {proc.clientName ? (
                                <span className="font-medium text-[var(--ink-primary)]">{proc.clientName}</span>
                              ) : (
                                <span className="text-[var(--ink-muted)]">Unmapped</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <StatusPill tone={proc.status === "online" ? "success" : "danger"}>
                                {proc.status}
                              </StatusPill>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-primary)] whitespace-nowrap">
                              <div>{proc.cpu}% CPU</div>
                              <div className="text-[11px] text-[var(--ink-muted)]">
                                {(proc.memory / 1024 / 1024).toFixed(1)} MB
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                              <span
                                className={
                                  isErrored && proc.restarts >= 3
                                    ? "text-rose-600 dark:text-rose-400 font-bold"
                                    : "text-[var(--ink-secondary)]"
                                }
                                title={
                                  isErrored
                                    ? `${proc.restarts} restarts before process halted`
                                    : `${proc.restarts} cumulative deployments / restarts`
                                }
                              >
                                {proc.restarts}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                              <ActionButton
                                size="sm"
                                variant={isErrored ? "danger" : "secondary"}
                                disabled={isDiagnosing}
                                loading={isDiagnosing}
                                onClick={() => handleDiagnose(proc, true)}
                                title="Run AI crash triage and auto-heal restart"
                              >
                                {!isDiagnosing && <Stethoscope className="w-3.5 h-3.5" />}
                                <span>{isErrored ? "Auto-Heal" : "Diagnose"}</span>
                              </ActionButton>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SurfacePanel>
          )}

          {/* TAB 3: Overdue Dues & Invoices */}
          {activeTab === "billing" && (
            <SurfacePanel
              padded={false}
              title={
                <span className="inline-flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                  <span>Overdue Invoices &amp; Collections</span>
                </span>
              }
              subtitle="Invoices pending payment reconciliation, dunning, or manual settlement."
              headerActions={
                <Link
                  href="/admin/invoices"
                  className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                >
                  <span>Billing Ledger</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              }
            >
              {recentInvoices.length === 0 ? (
                <div className="text-center py-12 px-4 text-xs text-[var(--ink-muted)]">
                  <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
                  All accounts are settled. No pending invoices.
                </div>
              ) : (
                <div className="overflow-x-auto scroll-contain">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-secondary)] font-semibold">
                        <th className="py-3 px-4 sm:px-5">Invoice</th>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4">Due Date</th>
                        <th className="py-3 px-4">Total</th>
                        <th className="py-3 px-4">Balance Due</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 sm:px-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {recentInvoices.map((inv) => {
                        const statusTone: StatusTone =
                          inv.status === "paid" ? "success" : inv.status === "overdue" ? "danger" : "info";
                        return (
                          <tr key={inv.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                            <td className="py-3.5 px-4 sm:px-5 font-mono font-semibold text-[var(--ink-primary)] whitespace-nowrap">
                              {inv.invoiceNumber}
                            </td>
                            <td className="py-3.5 px-4 text-[var(--ink-primary)] font-medium truncate max-w-[200px]" title={inv.clientName}>
                              {inv.clientName}
                            </td>
                            <td className="py-3.5 px-4 text-[var(--ink-secondary)] font-mono tabular-nums whitespace-nowrap">
                              {formatDate(inv.dueDate)}
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-primary)] whitespace-nowrap">
                              {formatCurrency(inv.totalMinor, inv.currency)}
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                              {formatCurrency(inv.balanceMinor, inv.currency)}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <StatusPill tone={statusTone}>{inv.status}</StatusPill>
                            </td>
                            <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                              <Link
                                href={`/admin/payments?invoiceId=${inv.id}`}
                                className="inline-flex items-center gap-1.5 min-h-8 px-3 py-1 rounded-lg bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white font-semibold transition-colors"
                              >
                                <CreditCard className="w-3 h-3" />
                                <span>Record Payment</span>
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SurfacePanel>
          )}

          {/* 30 / 60 / 90-Day Revenue & Contract Renewal Forecast */}
          {(activeTab === "radar" || activeTab === "billing") && cashflowForecast && (
            <SurfacePanel
              padded={false}
              title={
                <span className="inline-flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                  <span>30 / 60 / 90-Day Revenue &amp; Renewal Forecast</span>
                </span>
              }
              subtitle="Projected collections from open receivables, recurring retainers, and upcoming contract renewals."
              headerActions={
                <Link
                  href="/admin/contracts"
                  className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                  <span>Contracts &amp; Tenures</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              }
            >
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
                <div className="p-4 sm:p-5 min-w-0">
                  <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                    30-Day Collections
                  </span>
                  <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--ink-primary)] mt-1 block truncate">
                    {formatCurrency(cashflowForecast.expectedNext30DaysMinor, "INR")}
                  </span>
                  <span className="text-xs text-[var(--ink-muted)] mt-1 block truncate">
                    Includes {formatCurrency(cashflowForecast.overdueCollectibleMinor, "INR")} overdue
                  </span>
                </div>
                <div className="p-4 sm:p-5 min-w-0">
                  <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                    60-Day Collections
                  </span>
                  <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--accent-signal)] mt-1 block truncate">
                    {formatCurrency(cashflowForecast.expectedNext60DaysMinor, "INR")}
                  </span>
                  <span className="text-xs text-[var(--ink-muted)] mt-1 block truncate">
                    Cumulative 60d retainer velocity
                  </span>
                </div>
                <div className="p-4 sm:p-5 min-w-0">
                  <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                    90-Day Collections
                  </span>
                  <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1 block truncate">
                    {formatCurrency(cashflowForecast.expectedNext90DaysMinor, "INR")}
                  </span>
                  <span className="text-xs text-[var(--ink-muted)] mt-1 block truncate">
                    Quarterly projected pipeline
                  </span>
                </div>
                <div className="p-4 sm:p-5 min-w-0">
                  <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                    Scheduled Renewals (30d)
                  </span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                      {cashflowForecast.scheduledRenewals30DaysCount}
                    </span>
                    <span className="text-xs font-mono text-amber-600 dark:text-amber-400 font-semibold">
                      ({cashflowForecast.manualRenewalAtRiskCount} manual)
                    </span>
                  </div>
                  <span className="text-xs text-[var(--ink-muted)] mt-1 block truncate font-mono tabular-nums">
                    Value: {formatCurrency(cashflowForecast.scheduledRenewals30DaysMinor, "INR")}
                  </span>
                </div>
              </div>

              {cashflowForecast.upcomingBillingEvents.length > 0 && (
                <div className="overflow-x-auto scroll-contain border-t border-[var(--border-hairline)]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-secondary)] font-semibold">
                        <th className="py-3 px-4 sm:px-5">Contract</th>
                        <th className="py-3 px-4">Client Tenant</th>
                        <th className="py-3 px-4">Cycle</th>
                        <th className="py-3 px-4">Next Billing Date</th>
                        <th className="py-3 px-4">Cycle Amount</th>
                        <th className="py-3 px-4 sm:px-5 text-right">Renewal Autopilot</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {cashflowForecast.upcomingBillingEvents.map((ev) => (
                        <tr
                          key={`${ev.contractId}_${ev.billingDateMs}`}
                          className="hover:bg-[var(--bg-subtle)]/40 transition-colors"
                        >
                          <td className="py-3 px-4 sm:px-5 font-mono font-semibold text-[var(--accent-signal)] whitespace-nowrap">
                            {ev.contractCode}
                          </td>
                          <td className="py-3 px-4 font-medium text-[var(--ink-primary)] truncate max-w-[200px]" title={ev.clientName}>
                            {ev.clientName}
                          </td>
                          <td className="py-3 px-4 text-[var(--ink-secondary)] font-mono whitespace-nowrap">
                            {ev.cycleLabel}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-[var(--ink-primary)] whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                              {ev.billingDateLabel}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[var(--ink-primary)] whitespace-nowrap">
                            {formatCurrency(ev.amountMinor, ev.currency)}
                          </td>
                          <td className="py-3 px-4 sm:px-5 text-right whitespace-nowrap">
                            {ev.isRenewalBoundary ? (
                              <ActionButton
                                size="sm"
                                variant="secondary"
                                disabled={rollingContractId === ev.contractId}
                                loading={rollingContractId === ev.contractId}
                                onClick={() => handleRollForwardContract(ev.contractId, ev.contractCode)}
                              >
                                {rollingContractId !== ev.contractId && <RefreshCw className="w-3 h-3" />}
                                <span>Roll-Forward Renewal</span>
                              </ActionButton>
                            ) : (
                              <StatusPill tone="success">Active Tenure</StatusPill>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SurfacePanel>
          )}

          {/* TAB 4: Endpoint Security & SSL */}
          {activeTab === "domains" && (
            <SurfacePanel
              padded={false}
              title={
                <span className="inline-flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                  <span>Domain Probes &amp; SSL Watchdog</span>
                </span>
              }
              subtitle="HTTP uptime checks, TLS certificate expiry countdowns, and DNS verification."
              headerActions={
                <Link
                  href="/admin/domains"
                  className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                >
                  <span>Domain Watchdog</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              }
            >
              {monitoredDomains.length === 0 ? (
                <div className="text-center py-12 px-4 text-xs text-[var(--ink-muted)]">
                  <Globe className="w-7 h-7 mx-auto mb-2 opacity-50" />
                  No domains registered for monitoring yet.
                </div>
              ) : (
                <div className="overflow-x-auto scroll-contain">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-secondary)] font-semibold">
                        <th className="py-3 px-4 sm:px-5">Hostname</th>
                        <th className="py-3 px-4">Client Tenant</th>
                        <th className="py-3 px-4">HTTP Status</th>
                        <th className="py-3 px-4">SSL Expiry</th>
                        <th className="py-3 px-4">Uptime</th>
                        <th className="py-3 px-4 sm:px-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {monitoredDomains.map((domain) => {
                        const sslDays = domain.sslExpiryDays ?? 999;
                        const isSslExpiring = sslDays < 30;
                        const isUp = domain.status === "up" || domain.status === "healthy";
                        return (
                          <tr key={domain.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                            <td className="py-3.5 px-4 sm:px-5 font-mono font-semibold text-[var(--ink-primary)]">
                              {domain.hostname}
                            </td>
                            <td className="py-3.5 px-4 text-[var(--ink-secondary)]">
                              {domain.clientName || "Platform"}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <StatusPill tone={isUp ? "success" : "danger"}>{domain.status}</StatusPill>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                              <span
                                className={
                                  isSslExpiring
                                    ? "text-amber-600 dark:text-amber-400 font-semibold"
                                    : "text-[var(--ink-secondary)]"
                                }
                              >
                                {sslDays < 999 ? `${sslDays} days left` : "Valid"}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-primary)] whitespace-nowrap">
                              {domain.uptimePercent ? `${domain.uptimePercent.toFixed(2)}%` : "99.9%"}
                            </td>
                            <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                              <Link
                                href="/admin/domains"
                                className="inline-flex items-center gap-1 min-h-8 px-3 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--ink-primary)] font-semibold transition-colors"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Probe</span>
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SurfacePanel>
          )}

          {/* TAB 5: Urgent SLA Support */}
          {activeTab === "support" && (
            <SurfacePanel
              padded={false}
              title="Urgent SLA Support Queue"
              subtitle="Tickets with active 24×7 SLA timers, high priority, or pending replies."
              headerActions={
                <Link
                  href="/admin/support"
                  className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                >
                  <span>Support Desk</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              }
            >
              {urgentTickets.length === 0 ? (
                <div className="text-center py-12 px-4 text-xs text-[var(--ink-muted)]">
                  <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
                  Support inbox clear. No urgent or escalated tickets pending.
                </div>
              ) : (
                <div className="overflow-x-auto scroll-contain">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-secondary)] font-semibold">
                        <th className="py-3 px-4 sm:px-5">Ticket Subject</th>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4">Priority</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Created</th>
                        <th className="py-3 px-4 sm:px-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {urgentTickets.map((t) => {
                        const isHigh = t.priority === "urgent" || t.priority === "high" || t.priority === "p1";
                        return (
                          <tr key={t.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                            <td className="py-3.5 px-4 sm:px-5 font-medium text-[var(--ink-primary)] max-w-[280px]">
                              <Link
                                href={`/admin/support?ticketId=${t.id}`}
                                title={t.subject}
                                className="hover:text-[var(--accent-signal)] hover:underline block truncate"
                              >
                                {t.subject}
                              </Link>
                            </td>
                            <td className="py-3.5 px-4 text-[var(--ink-secondary)] font-medium">
                              {t.clientName || t.clientId}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <StatusPill tone={isHigh ? "danger" : "info"}>{t.priority}</StatusPill>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[var(--ink-secondary)] whitespace-nowrap">
                              {t.status}
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-muted)] whitespace-nowrap">
                              {formatDateTime(t.createdAt)}
                            </td>
                            <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                              <Link
                                href="/admin/support"
                                className="inline-flex items-center gap-1 min-h-8 px-3 py-1 rounded-lg bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] hover:bg-[var(--accent-signal)] hover:text-white font-semibold transition-colors"
                              >
                                <span>Reply</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SurfacePanel>
          )}
        </section>

        {/* Live System Audit Stream */}
        <SurfacePanel
          padded={false}
          title={
            <span className="inline-flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
              <span>Platform Audit Stream</span>
            </span>
          }
          subtitle="Append-only record of administrative and automated system actions."
          headerActions={
            <span className="font-mono text-xs text-[var(--ink-muted)]">Append Log</span>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--border-hairline)]">
            {recentAuditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col justify-between gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="font-semibold text-[var(--ink-primary)] truncate" title={log.action}>
                    {log.action}
                  </span>
                  <span className="text-[11px] tabular-nums text-[var(--ink-muted)] shrink-0">
                    {formatDate(log.timestamp)}
                  </span>
                </div>
                <div className="text-xs text-[var(--ink-secondary)] truncate" title={log.actorEmail || log.actorType}>
                  Actor:{" "}
                  <span className="font-mono font-medium text-[var(--ink-primary)]">
                    {log.actorEmail || log.actorType}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] font-mono truncate" title={`${log.entityType}:${log.entityId}`}>
                  {log.entityType} ({log.entityId.slice(0, 10)}...)
                </div>
              </div>
            ))}
          </div>
        </SurfacePanel>
      </main>
    </div>
  );
}
