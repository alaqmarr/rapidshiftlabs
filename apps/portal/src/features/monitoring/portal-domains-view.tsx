"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Globe,
  Plus,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Radio,
  RefreshCw,
  Search,
  LayoutGrid,
  Table as TableIcon,
  Lock,
  Copy,
  Check,
  ArrowUpRight,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { formatDate } from "@/lib/format";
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
  FluidDrawer,
} from "@/components/ui/rsl-kit";

export interface PortalDomain {
  id: string;
  name: string;
  hostname: string;
  targetUrl: string;
  port: number;
  status: "up" | "degraded" | "down" | "paused" | "pending";
  lastHttpCheckAt: number | null;
  lastLatencyMs: number | null;
  lastHttpError: string | null;
  sslStatus: "valid" | "expiring_soon" | "expired" | "invalid" | "unreachable" | null;
  sslDaysRemaining: number | null;
  sslIssuer: string | null;
  dnsStatus: "healthy" | "drift_detected" | "resolution_failed" | null;
  domainExpiresAt: number | null;
  domainRegistrar: string | null;
}

export interface PortalIncident {
  id: string;
  domainId: string;
  type: string;
  status: string;
  severity: string;
  title: string | null;
  reason: string;
  startedAt: number;
}

const formatTime = (ms: number | string | undefined | null) => {
  if (!ms) return "—";
  const d = new Date(ms);
  if (isNaN(d.getTime())) return "—";
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  return `${hours}:${mins}`;
};

function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return "Pending first check";
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

interface PortalDomainsViewProps {
  clientId: string;
  clientSlug: string;
  clientName: string;
  domains: PortalDomain[];
  incidents: PortalIncident[];
}

type DomainFilterTab = "all" | "operational" | "degraded_down" | "ssl_warning";
type ViewMode = "cards" | "table";

export function PortalDomainsView({
  clientId,
  clientSlug,
  clientName,
  domains: initialDomains,
  incidents: initialIncidents,
}: PortalDomainsViewProps) {
  const { showSuccess, showError } = useAlert();
  const [domains, setDomains] = useState<PortalDomain[]>(initialDomains);
  const [incidents] = useState<PortalIncident[]>(initialIncidents);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [isCheckingAll, setIsCheckingAll] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterTab, setFilterTab] = useState<DomainFilterTab>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [inspectedDomainId, setInspectedDomainId] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const [formName, setFormName] = useState("");
  const [formHostname, setFormHostname] = useState("");
  const [formTargetUrl, setFormTargetUrl] = useState("");
  const [formPort, setFormPort] = useState("443");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const telemetry = useMemo(() => {
    const total = domains.length;
    const healthyCount = domains.filter((d) => d.status === "up").length;
    const overallSlaPercent =
      total > 0 ? ((healthyCount / total) * 100).toFixed(total === healthyCount ? 1 : 2) : "100.0";

    const sslValidCount = domains.filter(
      (d) => d.sslStatus === "valid" && (d.sslDaysRemaining == null || d.sslDaysRemaining > 14)
    ).length;

    const sslWarningCount = domains.filter(
      (d) =>
        d.sslStatus === "expiring_soon" ||
        d.sslStatus === "expired" ||
        d.sslStatus === "invalid" ||
        (d.sslDaysRemaining != null && d.sslDaysRemaining <= 21)
    ).length;

    const latencies = domains
      .map((d) => d.lastLatencyMs)
      .filter((ms): ms is number => typeof ms === "number" && ms > 0);
    const avgLatency =
      latencies.length > 0
        ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
        : 0;

    return {
      total,
      healthyCount,
      overallSlaPercent,
      sslValidCount,
      sslWarningCount,
      activeIncidentCount: incidents.length,
      avgLatency,
    };
  }, [domains, incidents]);

  const filteredDomains = useMemo(() => {
    return domains.filter((d) => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.hostname.toLowerCase().includes(q) ||
        (d.sslIssuer || "").toLowerCase().includes(q);

      let matchesTab = true;
      if (filterTab === "operational") {
        matchesTab = d.status === "up";
      } else if (filterTab === "degraded_down") {
        matchesTab = d.status === "down" || d.status === "degraded";
      } else if (filterTab === "ssl_warning") {
        matchesTab =
          d.sslStatus === "expiring_soon" ||
          d.sslStatus === "expired" ||
          d.sslStatus === "invalid" ||
          (d.sslDaysRemaining != null && d.sslDaysRemaining <= 30);
      }

      return matchesSearch && matchesTab;
    });
  }, [domains, searchTerm, filterTab]);

  const inspectedDomain = useMemo(
    () => (inspectedDomainId ? domains.find((d) => d.id === inspectedDomainId) ?? null : null),
    [domains, inspectedDomainId]
  );

  const inspectedDomainIncidents = useMemo(
    () =>
      inspectedDomain
        ? incidents.filter((inc) => inc.domainId === inspectedDomain.id)
        : [],
    [incidents, inspectedDomain]
  );

  function copyToClipboard(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopiedText(key);
    setTimeout(() => setCopiedText(null), 1800);
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/v1/portal/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          name: formName,
          hostname: formHostname,
          targetUrl: formTargetUrl || undefined,
          port: Number(formPort) || 443,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to register domain");
      }

      setDomains((prev) => [data.domain, ...prev]);
      setIsRegisterOpen(false);
      showSuccess(
        "Domain Enrolled for Monitoring",
        `Endpoint '${data.domain.name}' (${data.domain.hostname}) is enrolled in your monitored fleet.`,
        [
          { label: "Domain Name", value: data.domain.name },
          { label: "Hostname", value: data.domain.hostname, copyable: true, isMonospace: true },
          {
            label: "Target URL",
            value: data.domain.targetUrl || `https://${data.domain.hostname}`,
          },
          { label: "Port", value: String(data.domain.port || 443), isMonospace: true },
        ]
      );
      resetForm();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to register domain";
      setFormError(msg);
      showError("Domain Registration Failed", msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRunCheck(domainId: string, silent = false) {
    setCheckingId(domainId);
    const targetDomain = domains.find((d) => d.id === domainId);
    try {
      const res = await fetch(`/api/v1/portal/domains/${domainId}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkType: "all" }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Diagnostics check execution failed");
      }

      if (data.domain) {
        setDomains((prev) => prev.map((d) => (d.id === domainId ? data.domain : d)));
        const d = data.domain as PortalDomain;
        if (!silent) {
          showSuccess(
            "Diagnostics Check Complete",
            `Live inspection completed for '${d.hostname}'. Status: ${d.status.toUpperCase()}.`,
            [
              { label: "Hostname", value: d.hostname, isMonospace: true },
              {
                label: "Latency",
                value: d.lastLatencyMs != null ? `${d.lastLatencyMs}ms` : "N/A",
                isMonospace: true,
              },
              {
                label: "SSL Certificate",
                value: d.sslStatus
                  ? `${d.sslStatus.toUpperCase()} (${d.sslDaysRemaining ?? 0}d left)`
                  : "N/A",
              },
              {
                label: "DNS Resolution",
                value: d.dnsStatus ? d.dnsStatus.toUpperCase() : "N/A",
              },
            ]
          );
        }
      }
    } catch (err: unknown) {
      if (!silent) {
        const msg = err instanceof Error ? err.message : "Check failed";
        showError("Diagnostics Check Failed", msg, [
          { label: "Domain", value: targetDomain?.hostname || domainId },
        ]);
      }
    } finally {
      setCheckingId(null);
    }
  }

  async function handleVerifyAll() {
    if (domains.length === 0) return;
    setIsCheckingAll(true);
    try {
      await Promise.all(domains.map((d) => handleRunCheck(d.id, true)));
      showSuccess(
        "All Endpoints Verified",
        `Completed live HTTP, SSL/TLS, and DNS verification across all ${domains.length} monitored endpoint(s).`
      );
    } finally {
      setIsCheckingAll(false);
    }
  }

  function resetForm() {
    setFormName("");
    setFormHostname("");
    setFormTargetUrl("");
    setFormPort("443");
    setFormError("");
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case "up":
        return <StatusPill tone="success">Operational</StatusPill>;
      case "degraded":
        return <StatusPill tone="warning">Degraded</StatusPill>;
      case "down":
        return <StatusPill tone="danger">Outage</StatusPill>;
      case "paused":
        return <StatusPill tone="neutral">Paused</StatusPill>;
      default:
        return <StatusPill tone="info">Pending</StatusPill>;
    }
  }

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col font-sans">
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
        <PageHeader
          title="Domains & SSL Health"
          meta={<StatusPill tone="success">{clientName}</StatusPill>}
          subtitle="Continuous endpoint availability probes, TLS certificate expiration tracking, and DNS integrity verification."
          actions={
            <>
              <Link
                href={`/status/${clientSlug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] border border-[var(--border-hairline)] transition-colors"
              >
                <Radio className="w-3.5 h-3.5 text-emerald-500" />
                <span>Public status page</span>
                <ExternalLink className="w-3 h-3 text-[var(--ink-muted)]" />
              </Link>
              <ActionButton
                variant="secondary"
                size="sm"
                loading={isCheckingAll}
                disabled={domains.length === 0}
                onClick={() => void handleVerifyAll()}
              >
                {!isCheckingAll && <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-signal)]" />}
                <span>{isCheckingAll ? "Probing all..." : "Verify all"}</span>
              </ActionButton>
              <ActionButton variant="primary" size="sm" onClick={() => setIsRegisterOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add domain</span>
              </ActionButton>
            </>
          }
        />

        <MetricStrip columns={5}>
          <MetricItem label="Overall uptime SLA" value={`${telemetry.overallSlaPercent}%`} tone="success" />
          <MetricItem
            label="Healthy endpoints"
            value={`${telemetry.healthyCount} / ${telemetry.total}`}
            tone="neutral"
          />
          <MetricItem
            label="SSL certificates valid"
            value={telemetry.sslValidCount}
            tone={telemetry.sslWarningCount > 0 ? "warning" : "success"}
            hint={telemetry.sslWarningCount > 0 ? `${telemetry.sslWarningCount} expiring` : "All healthy"}
          />
          <MetricItem
            label="Active incidents"
            value={telemetry.activeIncidentCount}
            tone={telemetry.activeIncidentCount > 0 ? "danger" : "neutral"}
          />
          <MetricItem
            label="Avg response time"
            value={telemetry.avgLatency > 0 ? `${telemetry.avgLatency} ms` : "—"}
            tone="accent"
          />
        </MetricStrip>

        {/* Active Incidents Banner */}
        {incidents.length > 0 && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Active Outage Incidents ({incidents.length})</span>
            </div>
            {incidents.map((inc) => (
              <div key={inc.id} className="pl-4 border-l-2 border-rose-400 font-mono">
                <span className="font-semibold">
                  {inc.title || `${inc.type.toUpperCase()} Failure`}:
                </span>{" "}
                {inc.reason} — Started: {formatTime(inc.startedAt)}
              </div>
            ))}
          </div>
        )}

        {/* Filter & View Switcher */}
        <SurfacePanel>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search domain or hostname..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 min-h-9 bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
                />
              </div>

              <SegmentedTabs
                value={filterTab}
                onChange={setFilterTab}
                items={[
                  { id: "all", label: "All", count: domains.length },
                  { id: "operational", label: "Operational", count: telemetry.healthyCount },
                  {
                    id: "degraded_down",
                    label: "Degraded / Down",
                    count: domains.filter((d) => d.status === "down" || d.status === "degraded").length,
                  },
                  { id: "ssl_warning", label: "SSL Warning", count: telemetry.sslWarningCount },
                ]}
              />
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs self-start md:self-auto">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`inline-flex items-center gap-1.5 px-3 min-h-8 rounded-lg font-medium transition-colors cursor-pointer ${
                  viewMode === "cards"
                    ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1.5 px-3 min-h-8 rounded-lg font-medium transition-colors cursor-pointer ${
                  viewMode === "table"
                    ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
            </div>
          </div>
        </SurfacePanel>

        {/* Domain Endpoints Display */}
        {filteredDomains.length === 0 ? (
          <SurfacePanel>
            <div className="py-12 text-center text-[var(--ink-muted)] space-y-2.5">
              <Globe className="w-10 h-10 mx-auto opacity-40" />
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                {domains.length === 0 ? "No Monitored Endpoints" : "No Matching Endpoints"}
              </h3>
              <p className="text-xs text-[var(--ink-secondary)] max-w-md mx-auto">
                {domains.length === 0
                  ? "You have not registered any web domains or API endpoints for monitoring yet."
                  : "No endpoints match your current search or filter criteria."}
              </p>
              {domains.length === 0 && (
                <div className="pt-2">
                  <ActionButton variant="primary" size="sm" onClick={() => setIsRegisterOpen(true)}>
                    Add first domain
                  </ActionButton>
                </div>
              )}
            </div>
          </SurfacePanel>
        ) : viewMode === "cards" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDomains.map((dom) => {
              const sslPct =
                dom.sslDaysRemaining != null
                  ? Math.min(100, Math.max(5, Math.round((dom.sslDaysRemaining / 90) * 100)))
                  : 0;
              return (
                <div
                  key={dom.id}
                  onClick={() => setInspectedDomainId(dom.id)}
                  className="rsl-surface-card hover-lift p-5 flex flex-col justify-between space-y-4 cursor-pointer"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3
                          className="font-bold text-base text-[var(--ink-primary)] flex items-center gap-1.5 min-w-0"
                          title={dom.name}
                        >
                          <span className="truncate">{dom.name}</span>
                          <a
                            href={dom.targetUrl || `https://${dom.hostname}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-[var(--ink-muted)] hover:text-[var(--accent-signal)] shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </h3>
                        <p title={`${dom.hostname}:${dom.port}`} className="text-xs text-[var(--ink-muted)] font-mono mt-0.5 truncate">
                          {dom.hostname}:{dom.port}
                        </p>
                      </div>
                      <div className="shrink-0">{getStatusBadge(dom.status)}</div>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--ink-secondary)] flex items-center gap-1">
                          <Lock className="w-3 h-3 text-[var(--accent-signal)]" /> TLS lifecycle
                        </span>
                        <span
                          className={`font-bold font-mono tabular-nums ${
                            dom.sslDaysRemaining == null
                              ? "text-[var(--ink-muted)]"
                              : dom.sslDaysRemaining <= 14
                                ? "text-rose-500"
                                : dom.sslDaysRemaining <= 30
                                  ? "text-amber-500"
                                  : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {dom.sslDaysRemaining != null
                            ? `${dom.sslDaysRemaining} days left`
                            : "Pending"}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[var(--border-hairline)] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            dom.sslDaysRemaining != null && dom.sslDaysRemaining <= 14
                              ? "bg-rose-500"
                              : dom.sslDaysRemaining != null && dom.sslDaysRemaining <= 30
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                          }`}
                          style={{ width: `${sslPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)]">
                        <span className="text-[var(--ink-muted)] block text-[11px]">Response time</span>
                        <span className="font-bold font-mono tabular-nums text-[var(--ink-primary)] mt-0.5 block">
                          {dom.lastLatencyMs != null ? `${dom.lastLatencyMs} ms` : "—"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] min-w-0">
                        <span className="text-[var(--ink-muted)] block text-[11px]">SSL authority</span>
                        <span
                          title={dom.sslIssuer || "Standard TLS"}
                          className="font-semibold mt-0.5 block font-mono truncate text-[var(--ink-primary)]"
                        >
                          {dom.sslIssuer || "Standard TLS"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)]">
                        <span className="text-[var(--ink-muted)] block text-[11px]">DNS health</span>
                        <span
                          className={`font-semibold mt-0.5 block capitalize font-mono ${
                            dom.dnsStatus === "healthy"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : dom.dnsStatus === "drift_detected"
                                ? "text-amber-500"
                                : "text-[var(--ink-primary)]"
                          }`}
                        >
                          {dom.dnsStatus ? dom.dnsStatus.replace("_", " ") : "Pending"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)]">
                        <span className="text-[var(--ink-muted)] block text-[11px]">Domain expiry</span>
                        <span className="font-semibold mt-0.5 block text-[var(--ink-primary)] font-mono tabular-nums">
                          {dom.domainExpiresAt ? formatDate(dom.domainExpiresAt) : "Not fetched"}
                        </span>
                      </div>
                    </div>

                    {dom.lastHttpError && (
                      <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-600 dark:text-rose-400 font-mono">
                        {dom.lastHttpError}
                      </div>
                    )}
                  </div>

                  <div
                    className="pt-3.5 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      loading={checkingId === dom.id}
                      onClick={() => void handleRunCheck(dom.id)}
                    >
                      {checkingId !== dom.id && <RefreshCw className="w-3 h-3" />}
                      <span>{checkingId === dom.id ? "Checking..." : "Live check"}</span>
                    </ActionButton>

                    <button
                      type="button"
                      onClick={() => setInspectedDomainId(dom.id)}
                      className="inline-flex items-center gap-1 text-[var(--accent-signal)] font-semibold hover:underline cursor-pointer"
                    >
                      <span>Inspect</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <DataTableShell>
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-subtle)]/60 text-[var(--ink-secondary)] border-b border-[var(--border-hairline)]">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Endpoint / Hostname</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium">HTTP latency</th>
                  <th className="px-5 py-3.5 font-medium">TLS / SSL</th>
                  <th className="px-5 py-3.5 font-medium">DNS status</th>
                  <th className="px-5 py-3.5 font-medium">Domain expiry</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] font-mono tabular-nums">
                {filteredDomains.map((dom) => (
                  <tr
                    key={dom.id}
                    onClick={() => setInspectedDomainId(dom.id)}
                    className="hover:bg-[var(--bg-subtle)]/40 cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-4 min-w-0">
                      <div title={dom.name} className="font-sans font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                        <span className="truncate max-w-[180px]">{dom.name}</span>
                        <a
                          href={dom.targetUrl || `https://${dom.hostname}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-[var(--ink-muted)] hover:text-[var(--accent-signal)] shrink-0"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div title={`${dom.hostname}:${dom.port}`} className="text-[11px] text-[var(--ink-muted)] mt-0.5 truncate max-w-[200px]">
                        {dom.hostname}:{dom.port}
                      </div>
                    </td>
                    <td className="px-5 py-4">{getStatusBadge(dom.status)}</td>
                    <td className="px-5 py-4">
                      {dom.lastLatencyMs != null ? (
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {dom.lastLatencyMs} ms
                        </span>
                      ) : (
                        <span className="text-[var(--ink-muted)]">—</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {dom.sslDaysRemaining != null ? (
                        <div>
                          <span
                            className={`font-semibold ${
                              dom.sslDaysRemaining <= 14
                                ? "text-rose-500"
                                : dom.sslDaysRemaining <= 30
                                  ? "text-amber-500"
                                  : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {dom.sslDaysRemaining} days left
                          </span>
                          {dom.sslIssuer && (
                            <div title={dom.sslIssuer} className="text-[11px] text-[var(--ink-muted)] truncate max-w-[140px]">
                              {dom.sslIssuer}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[var(--ink-muted)]">Pending</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`capitalize font-semibold ${
                          dom.dnsStatus === "healthy"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : dom.dnsStatus === "drift_detected"
                              ? "text-amber-500"
                              : "text-[var(--ink-muted)]"
                        }`}
                      >
                        {dom.dnsStatus ? dom.dnsStatus.replace("_", " ") : "Pending"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-[var(--ink-secondary)]">
                      {dom.domainExpiresAt ? formatDate(dom.domainExpiresAt) : "Not fetched"}
                    </td>
                    <td
                      className="px-5 py-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          loading={checkingId === dom.id}
                          onClick={() => void handleRunCheck(dom.id)}
                        >
                          {checkingId === dom.id ? "Checking..." : "Verify"}
                        </ActionButton>
                        <ActionButton
                          variant="ghost"
                          size="sm"
                          onClick={() => setInspectedDomainId(dom.id)}
                        >
                          Details
                        </ActionButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableShell>
        )}
      </main>

      {/* Interactive Domain Inspector Drawer */}
      <FluidDrawer
        open={Boolean(inspectedDomain)}
        onClose={() => setInspectedDomainId(null)}
        title={
          inspectedDomain ? (
            <span className="inline-flex items-center gap-2.5 flex-wrap">
              <span>{inspectedDomain.name}</span>
              {getStatusBadge(inspectedDomain.status)}
            </span>
          ) : (
            ""
          )
        }
        subtitle={
          inspectedDomain ? (
            <span className="inline-flex items-center gap-2 font-mono">
              <span>
                {inspectedDomain.hostname}:{inspectedDomain.port}
              </span>
              <button
                type="button"
                onClick={() =>
                  copyToClipboard(
                    inspectedDomain.hostname,
                    `drawer-host-${inspectedDomain.id}`
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                {copiedText === `drawer-host-${inspectedDomain.id}` ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-500 rsl-check-draw" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> Copy
                  </>
                )}
              </button>
            </span>
          ) : undefined
        }
        maxWidthClass="max-w-xl"
        footer={
          <div className="flex items-center justify-between w-full">
            <Link
              href={`/status/${clientSlug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-signal)] hover:underline"
            >
              <span>Open public status page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <ActionButton variant="secondary" size="sm" onClick={() => setInspectedDomainId(null)}>
              Close inspector
            </ActionButton>
          </div>
        }
      >
        {inspectedDomain && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div className="text-xs min-w-0">
                <div className="font-bold text-[var(--ink-primary)]">
                  On-Demand Socket &amp; TLS Inspection
                </div>
                <div className="text-[var(--ink-secondary)] mt-0.5 font-mono">
                  Last checked: {formatRelativeTime(inspectedDomain.lastHttpCheckAt)}
                </div>
              </div>
              <ActionButton
                variant="primary"
                size="sm"
                loading={checkingId === inspectedDomain.id}
                onClick={() => void handleRunCheck(inspectedDomain.id)}
              >
                {checkingId !== inspectedDomain.id && <RefreshCw className="w-3.5 h-3.5" />}
                <span>{checkingId === inspectedDomain.id ? "Probing..." : "Verify now"}</span>
              </ActionButton>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5 text-[var(--ink-primary)]">
                  <Lock className="w-4 h-4 text-[var(--accent-signal)]" /> SSL / TLS Certificate Lifecycle
                </span>
                <span
                  className={`text-xs font-bold font-mono tabular-nums ${
                    inspectedDomain.sslDaysRemaining != null &&
                    inspectedDomain.sslDaysRemaining <= 14
                      ? "text-rose-500"
                      : inspectedDomain.sslDaysRemaining != null &&
                          inspectedDomain.sslDaysRemaining <= 30
                        ? "text-amber-500"
                        : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {inspectedDomain.sslDaysRemaining != null
                    ? `${inspectedDomain.sslDaysRemaining} days remaining`
                    : "Pending TLS check"}
                </span>
              </div>

              <div className="w-full h-2 bg-[var(--border-hairline)] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    inspectedDomain.sslDaysRemaining != null &&
                    inspectedDomain.sslDaysRemaining <= 14
                      ? "bg-rose-500"
                      : inspectedDomain.sslDaysRemaining != null &&
                          inspectedDomain.sslDaysRemaining <= 30
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                  }`}
                  style={{
                    width:
                      inspectedDomain.sslDaysRemaining != null
                        ? `${Math.min(
                            100,
                            Math.max(5, Math.round((inspectedDomain.sslDaysRemaining / 90) * 100))
                          )}%`
                        : "0%",
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                <div>
                  <span className="text-[11px] text-[var(--ink-muted)] block">Certificate issuer</span>
                  <span className="font-semibold font-mono text-[var(--ink-primary)]">
                    {inspectedDomain.sslIssuer || "Automated TLS Authority"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--ink-muted)] block">SSL status</span>
                  <span className="font-semibold font-mono text-[var(--ink-primary)]">
                    {inspectedDomain.sslStatus || "Pending"}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40">
                <span className="text-[11px] text-[var(--ink-muted)] block">
                  HTTP response latency
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-[var(--ink-primary)] mt-0.5 block">
                  {inspectedDomain.lastLatencyMs != null
                    ? `${inspectedDomain.lastLatencyMs} ms`
                    : "—"}
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40">
                <span className="text-[11px] text-[var(--ink-muted)] block">
                  DNS verification
                </span>
                <span className="text-base font-bold capitalize font-mono text-[var(--ink-primary)] mt-0.5 block">
                  {inspectedDomain.dnsStatus
                    ? inspectedDomain.dnsStatus.replace("_", " ")
                    : "Pending"}
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 min-w-0">
                <span className="text-[11px] text-[var(--ink-muted)] block">
                  Domain registrar
                </span>
                <span title={inspectedDomain.domainRegistrar || "Not queried"} className="text-sm font-bold text-[var(--ink-primary)] mt-0.5 block truncate">
                  {inspectedDomain.domainRegistrar || "Not queried"}
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40">
                <span className="text-[11px] text-[var(--ink-muted)] block">
                  Registration expiry
                </span>
                <span className="text-sm font-bold font-mono tabular-nums text-[var(--ink-primary)] mt-0.5 block">
                  {inspectedDomain.domainExpiresAt
                    ? formatDate(inspectedDomain.domainExpiresAt)
                    : "Not fetched"}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">
                Endpoint Incident History
              </h3>
              {inspectedDomainIncidents.length > 0 || inspectedDomain.lastHttpError ? (
                <div className="space-y-2">
                  {inspectedDomain.lastHttpError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-600 dark:text-rose-400 font-mono">
                      <strong>HTTP Probe Fault:</strong> {inspectedDomain.lastHttpError}
                    </div>
                  )}
                  {inspectedDomainIncidents.map((inc) => (
                    <div
                      key={inc.id}
                      className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 font-mono"
                    >
                      <div className="font-bold">
                        {inc.title || `${inc.type.toUpperCase()} Incident`} ({inc.severity})
                      </div>
                      <div className="mt-0.5">{inc.reason}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 text-xs text-[var(--ink-secondary)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Zero active outage or certificate incidents recorded for this endpoint.</span>
                </div>
              )}
            </div>
          </div>
        )}
      </FluidDrawer>

      {/* Register Domain Modal */}
      <FluidModal
        open={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        title="Add Endpoint for Monitoring"
        subtitle="Enroll a web domain or API endpoint for continuous HTTP, SSL, and DNS probes."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-600 border border-rose-200 dark:border-rose-900 font-mono">
              {formError}
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-[var(--ink-secondary)] mb-1">
                Friendly name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Production Web App"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
            </div>

            <div>
              <label className="block font-medium text-[var(--ink-secondary)] mb-1">
                Hostname (FQDN) *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. app.mycompany.com"
                value={formHostname}
                onChange={(e) => setFormHostname(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block font-medium text-[var(--ink-secondary)] mb-1">Target URL</label>
                <input
                  type="text"
                  placeholder="https://app.mycompany.com"
                  value={formTargetUrl}
                  onChange={(e) => setFormTargetUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--ink-secondary)] mb-1">Port</label>
                <input
                  type="number"
                  value={formPort}
                  onChange={(e) => setFormPort(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] font-mono"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-hairline)] flex justify-end gap-2">
              <ActionButton variant="ghost" size="sm" onClick={() => setIsRegisterOpen(false)}>
                Cancel
              </ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" loading={isSubmitting}>
                {isSubmitting ? "Adding..." : "Add endpoint"}
              </ActionButton>
            </div>
          </form>
        </div>
      </FluidModal>
    </div>
  );
}
