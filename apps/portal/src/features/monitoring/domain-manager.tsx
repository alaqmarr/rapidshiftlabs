"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Globe,
  Plus,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldAlert,
  ExternalLink,
  Activity,
  Search,
  Download,
  Copy,
  Check,
  Radio,
  ArrowUpDown,
  ChevronRight,
  Lock,
  Network,
  Calendar,
  Building2,
  SlidersHorizontal,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { IosSpinner } from "@/components/ui/ios-spinner";
import { ConfirmActionDialog } from "@/components/ui/motion-primitives";
import { formatDate } from "@/lib/format";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  DataTableShell,
  StatusPill,
  SegmentedTabs,
  ActionButton,
  FluidModal,
} from "@/components/ui/rsl-kit";

export interface SerializedDomain {
  id: string;
  clientId: string;
  name: string;
  hostname: string;
  targetUrl: string;
  port: number;
  status: "up" | "degraded" | "down" | "paused" | "pending";
  consecutiveFailures: number;
  lastHttpCheckAt: number | null;
  lastHttpStatus: number | null;
  lastLatencyMs: number | null;
  lastHttpError: string | null;
  lastSslCheckAt: number | null;
  sslStatus: "valid" | "expiring_soon" | "expired" | "invalid" | "unreachable" | null;
  sslExpiresAt: number | null;
  sslDaysRemaining: number | null;
  sslIssuer: string | null;
  lastDnsCheckAt: number | null;
  dnsStatus: "healthy" | "drift_detected" | "resolution_failed" | null;
  dnsDriftDetails: string | null;
  resolvedIp: string | null;
  lastRdapCheckAt: number | null;
  domainExpiresAt: number | null;
  domainRegistrar: string | null;
  createdAt: number;
}

export interface ClientOption {
  id: string;
  name: string;
  slug?: string;
}

interface DomainManagerProps {
  initialDomains: SerializedDomain[];
  clients: ClientOption[];
}

type SidebarFilterPill = "all" | "up" | "down" | "ssl_expiring";
type WorkspaceMode = "inspector" | "matrix";
type MatrixSortKey = "name" | "client" | "status" | "latency" | "sslDays" | "dns" | "expires";

function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return "Never checked";
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function DomainManager({ initialDomains, clients }: DomainManagerProps) {
  const { showSuccess, showError } = useAlert();
  const [domains, setDomains] = useState<SerializedDomain[]>(initialDomains);
  const [selectedDomainId, setSelectedDomainId] = useState<string | null>(
    initialDomains[0]?.id ?? null
  );
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("inspector");

  const [searchTerm, setSearchTerm] = useState("");
  const [tenantFilter, setTenantFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<SidebarFilterPill>("all");

  const [sortKey, setSortKey] = useState<MatrixSortKey>("name");
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [selectedDomainIds, setSelectedDomainIds] = useState<string[]>([]);

  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [checkingSubType, setCheckingSubType] = useState<string | null>(null);
  const [isRunningBulkCheck, setIsRunningBulkCheck] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pendingDeleteDomain, setPendingDeleteDomain] = useState<SerializedDomain | null>(null);
  const [deletingDomain, setDeletingDomain] = useState(false);

  const [formClientId, setFormClientId] = useState(clients[0]?.id || "");
  const [formName, setFormName] = useState("");
  const [formHostname, setFormHostname] = useState("");
  const [formTargetUrl, setFormTargetUrl] = useState("");
  const [formPort, setFormPort] = useState("443");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const telemetry = useMemo(() => {
    const total = domains.length;
    const healthyUp = domains.filter((d) => d.status === "up").length;
    const sslWarningOrCritical = domains.filter(
      (d) =>
        d.sslStatus === "expiring_soon" ||
        d.sslStatus === "expired" ||
        d.sslStatus === "invalid" ||
        (d.sslDaysRemaining != null && d.sslDaysRemaining <= 21)
    ).length;
    const activeIncidents = domains.filter(
      (d) =>
        d.status === "down" ||
        d.status === "degraded" ||
        d.dnsStatus === "resolution_failed" ||
        d.dnsStatus === "drift_detected" ||
        d.consecutiveFailures > 0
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
      healthyUp,
      sslWarningOrCritical,
      activeIncidents,
      avgLatency,
    };
  }, [domains]);

  const filteredDomains = useMemo(() => {
    return domains.filter((d) => {
      const clientName = clients.find((c) => c.id === d.clientId)?.name || "";
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.hostname.toLowerCase().includes(q) ||
        (d.resolvedIp || "").toLowerCase().includes(q) ||
        clientName.toLowerCase().includes(q);

      const matchesTenant = tenantFilter === "all" || d.clientId === tenantFilter;

      let matchesStatus = true;
      if (statusFilter === "up") {
        matchesStatus = d.status === "up";
      } else if (statusFilter === "down") {
        matchesStatus = d.status === "down" || d.status === "degraded";
      } else if (statusFilter === "ssl_expiring") {
        matchesStatus =
          d.sslStatus === "expiring_soon" ||
          d.sslStatus === "expired" ||
          d.sslStatus === "invalid" ||
          (d.sslDaysRemaining != null && d.sslDaysRemaining <= 30);
      }

      return matchesSearch && matchesTenant && matchesStatus;
    });
  }, [domains, clients, searchTerm, tenantFilter, statusFilter]);

  const sortedMatrixDomains = useMemo(() => {
    const list = [...filteredDomains];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") {
        cmp = a.name.localeCompare(b.name);
      } else if (sortKey === "client") {
        const ca = clients.find((c) => c.id === a.clientId)?.name || a.clientId;
        const cb = clients.find((c) => c.id === b.clientId)?.name || b.clientId;
        cmp = ca.localeCompare(cb);
      } else if (sortKey === "status") {
        cmp = a.status.localeCompare(b.status);
      } else if (sortKey === "latency") {
        cmp = (a.lastLatencyMs ?? 999999) - (b.lastLatencyMs ?? 999999);
      } else if (sortKey === "sslDays") {
        cmp = (a.sslDaysRemaining ?? 9999) - (b.sslDaysRemaining ?? 9999);
      } else if (sortKey === "dns") {
        cmp = (a.dnsStatus || "zzz").localeCompare(b.dnsStatus || "zzz");
      } else if (sortKey === "expires") {
        cmp = (a.domainExpiresAt ?? Number.MAX_SAFE_INTEGER) - (b.domainExpiresAt ?? Number.MAX_SAFE_INTEGER);
      }
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [filteredDomains, clients, sortKey, sortAsc]);

  const selectedDomain = useMemo(() => {
    if (!selectedDomainId) return filteredDomains[0] ?? domains[0] ?? null;
    return domains.find((d) => d.id === selectedDomainId) ?? filteredDomains[0] ?? domains[0] ?? null;
  }, [domains, filteredDomains, selectedDomainId]);

  function copyToClipboard(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  function handleSort(key: MatrixSortKey) {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  function toggleSelectDomain(id: string) {
    setSelectedDomainIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAllFiltered() {
    if (selectedDomainIds.length === sortedMatrixDomains.length) {
      setSelectedDomainIds([]);
    } else {
      setSelectedDomainIds(sortedMatrixDomains.map((d) => d.id));
    }
  }

  function handleExportData(format: "csv" | "json") {
    const targetList = filteredDomains.length > 0 ? filteredDomains : domains;
    if (format === "json") {
      const blob = new Blob([JSON.stringify(targetList, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rsl-domains-telemetry-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const headers = [
      "ID",
      "Name",
      "Hostname",
      "Port",
      "Client",
      "Status",
      "HTTP Code",
      "Latency (ms)",
      "SSL Status",
      "SSL Days Remaining",
      "SSL Issuer",
      "DNS Status",
      "Resolved IP",
      "Registrar",
      "Domain Expires At",
    ];
    const rows = targetList.map((d) => {
      const clientName = clients.find((c) => c.id === d.clientId)?.name || d.clientId;
      return [
        d.id,
        `"${d.name.replace(/"/g, '""')}"`,
        d.hostname,
        d.port,
        `"${clientName.replace(/"/g, '""')}"`,
        d.status,
        d.lastHttpStatus ?? "",
        d.lastLatencyMs ?? "",
        d.sslStatus ?? "",
        d.sslDaysRemaining ?? "",
        `"${(d.sslIssuer || "").replace(/"/g, '""')}"`,
        d.dnsStatus ?? "",
        d.resolvedIp ?? "",
        `"${(d.domainRegistrar || "").replace(/"/g, '""')}"`,
        d.domainExpiresAt ? new Date(d.domainExpiresAt).toISOString() : "",
      ].join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rsl-domains-telemetry-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/v1/admin/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: formClientId,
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
      setSelectedDomainId(data.domain.id);
      setIsRegisterOpen(false);
      const targetClient = clients.find((c) => c.id === formClientId);
      showSuccess(
        "Monitored Domain Enrolled",
        `Domain '${data.domain.name}' (${data.domain.hostname}) is enrolled into the automated daemon check cycle (HTTP uptime, SSL certificate validity, DNS drift, and RDAP registration).`,
        [
          { label: "Domain Name", value: data.domain.name },
          { label: "Hostname", value: data.domain.hostname, copyable: true },
          { label: "Client", value: targetClient?.name || "Client" },
          { label: "Port", value: String(data.domain.port || 443) },
        ]
      );
      resetForm();
    } catch (err: any) {
      setFormError(err.message);
      showError("Domain Registration Failed", err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function resetForm() {
    setFormName("");
    setFormHostname("");
    setFormTargetUrl("");
    setFormPort("443");
    setFormError("");
  }

  async function handleRunCheck(
    domainId: string,
    checkType: "all" | "http" | "ssl" | "dns" | "rdap" = "all",
    silent = false
  ) {
    setCheckingId(domainId);
    setCheckingSubType(checkType);
    const targetDomain = domains.find((d) => d.id === domainId);
    try {
      const res = await fetch(`/api/v1/admin/domains/${domainId}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkType }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Manual check execution failed");
      }

      if (data.domain) {
        setDomains((prev) => prev.map((d) => (d.id === domainId ? data.domain : d)));
        const d = data.domain as SerializedDomain;
        if (!silent) {
          showSuccess(
            "Diagnostics Check Complete",
            `Live ${checkType.toUpperCase()} inspection completed for '${d.hostname}'. Status: ${d.status}.`,
            [
              { label: "Hostname", value: d.hostname },
              {
                label: "HTTP Status",
                value: d.lastHttpStatus ? `${d.lastHttpStatus} (${d.lastLatencyMs ?? 0}ms)` : "N/A",
              },
              {
                label: "SSL Certificate",
                value: d.sslStatus
                  ? `${d.sslStatus} (${d.sslDaysRemaining ?? 0} days left)`
                  : "N/A",
              },
              {
                label: "DNS Resolution",
                value: d.dnsStatus
                  ? `${d.dnsStatus} (${d.resolvedIp ?? "No IP"})`
                  : "N/A",
              },
            ]
          );
        }
      }
    } catch (err: any) {
      if (!silent) {
        showError("Diagnostics Check Failed", err.message, [
          { label: "Domain", value: targetDomain?.hostname || domainId },
        ]);
      }
      throw err;
    } finally {
      setCheckingId(null);
      setCheckingSubType(null);
    }
  }

  async function handleBulkRunChecks(targetIds?: string[]) {
    const idsToCheck =
      targetIds && targetIds.length > 0 ? targetIds : filteredDomains.map((d) => d.id);
    if (idsToCheck.length === 0) return;

    setIsRunningBulkCheck(true);
    let completed = 0;
    let failed = 0;

    try {
      await Promise.all(
        idsToCheck.map(async (id) => {
          try {
            await handleRunCheck(id, "all", true);
            completed++;
          } catch {
            failed++;
          }
        })
      );

      if (failed === 0) {
        showSuccess(
          "Fleet Verification Complete",
          `Successfully executed HTTP, TLS/SSL, DNS, and RDAP probes across ${completed} domain(s).`
        );
      } else {
        showError(
          "Fleet Verification Partially Complete",
          `Completed ${completed} domain check(s); ${failed} encountered probe errors.`
        );
      }
      if (targetIds) setSelectedDomainIds([]);
    } finally {
      setIsRunningBulkCheck(false);
    }
  }

  async function executeDeleteDomain() {
    if (!pendingDeleteDomain) return;
    const targetDomain = pendingDeleteDomain;
    setDeletingDomain(true);

    try {
      const res = await fetch(`/api/v1/admin/domains/${targetDomain.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete domain");
      }

      setDomains((prev) => prev.filter((d) => d.id !== targetDomain.id));
      if (selectedDomainId === targetDomain.id) {
        const remaining = domains.filter((d) => d.id !== targetDomain.id);
        setSelectedDomainId(remaining[0]?.id ?? null);
      }
      setPendingDeleteDomain(null);
      showSuccess(
        "Domain Removed",
        `Domain '${targetDomain.hostname}' was removed from monitoring.`
      );
    } catch (err: any) {
      showError("Delete Failed", err.message);
    } finally {
      setDeletingDomain(false);
    }
  }

  function getStatusPill(status: string) {
    switch (status) {
      case "up":
        return <StatusPill tone="success">Up</StatusPill>;
      case "degraded":
        return <StatusPill tone="warning">Degraded</StatusPill>;
      case "down":
        return <StatusPill tone="danger">Down</StatusPill>;
      case "paused":
        return <StatusPill tone="neutral">Paused</StatusPill>;
      default:
        return <StatusPill tone="info">Pending</StatusPill>;
    }
  }

  function getSslBadge(status: string | null, days: number | null) {
    if (!status) return <StatusPill tone="neutral">Pending</StatusPill>;
    if (status === "valid") {
      return (
        <StatusPill tone="success">
          {days != null ? `${days}d left` : "Valid"}
        </StatusPill>
      );
    }
    if (status === "expiring_soon") {
      return <StatusPill tone="warning">Expiring ({days}d)</StatusPill>;
    }
    return <StatusPill tone="danger">{status.replace(/_/g, " ")}</StatusPill>;
  }

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 space-y-5">
        <PageHeader
          title="Domain & SSL Command Suite"
          subtitle="Continuous HTTP uptime probes, TLS/SSL certificate lifecycle, DNS drift detection, and RDAP registration telemetry."
          meta={<StatusPill tone="info">Multi-Probe Engine</StatusPill>}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedTabs
                value={workspaceMode}
                onChange={setWorkspaceMode}
                items={[
                  { id: "inspector", label: "Deep Inspector" },
                  { id: "matrix", label: "Fleet Matrix", count: filteredDomains.length },
                ]}
              />

              <div className="inline-flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => handleExportData("csv")}
                  className="inline-flex items-center gap-1.5 px-3 min-h-10 hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-semibold transition-colors cursor-pointer"
                  title="Export filtered domains to CSV"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                  <span>CSV</span>
                </button>
                <div className="w-px h-4 bg-[var(--border-hairline)]" />
                <button
                  type="button"
                  onClick={() => handleExportData("json")}
                  className="inline-flex items-center gap-1.5 px-2.5 min-h-10 hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-semibold transition-colors cursor-pointer"
                  title="Export filtered domains to JSON"
                >
                  <span>JSON</span>
                </button>
              </div>

              <ActionButton
                variant="secondary"
                onClick={() => void handleBulkRunChecks()}
                disabled={isRunningBulkCheck || domains.length === 0}
                loading={isRunningBulkCheck}
              >
                {!isRunningBulkCheck && (
                  <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                )}
                <span>{isRunningBulkCheck ? "Probing Fleet..." : "Run All Checks"}</span>
              </ActionButton>

              <ActionButton
                variant="primary"
                onClick={() => setIsRegisterOpen(true)}
              >
                <Plus className="w-4 h-4" />
                <span>Register Domain</span>
              </ActionButton>
            </div>
          }
        />

        <MetricStrip columns={5}>
          <MetricItem
            label="Total Monitored"
            value={telemetry.total}
            hint="Enrolled endpoints"
          />
          <MetricItem
            label="Healthy / Up"
            value={`${telemetry.healthyUp} (${
              telemetry.total > 0 ? Math.round((telemetry.healthyUp / telemetry.total) * 100) : 100
            }%)`}
            tone="success"
            hint="Nominal HTTP probes"
          />
          <MetricItem
            label="SSL Alert"
            value={telemetry.sslWarningOrCritical}
            tone={telemetry.sslWarningOrCritical > 0 ? "warning" : "neutral"}
            hint="Expiring within 21d or invalid"
          />
          <MetricItem
            label="Active Incidents"
            value={telemetry.activeIncidents}
            tone={telemetry.activeIncidents > 0 ? "danger" : "neutral"}
            hint="Down, degraded, or DNS drift"
          />
          <MetricItem
            label="Avg HTTP Latency"
            value={telemetry.avgLatency > 0 ? `${telemetry.avgLatency} ms` : "—"}
            tone="accent"
            hint="Across active domains"
          />
        </MetricStrip>

        {/* MASTER-DETAIL INDEPENDENT SCROLL WORKSPACE */}
        <div className="flex flex-col lg:flex-row items-stretch gap-6 lg:h-[calc(100dvh-16rem)] lg:overflow-hidden">
          <aside className="w-full lg:w-80 xl:w-96 shrink-0 flex flex-col rsl-surface-card overflow-hidden lg:h-full scroll-contain">
            <div className="p-4 border-b border-[var(--border-hairline)] space-y-3 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Domain Registry ({filteredDomains.length}/{domains.length})
                </span>
                {tenantFilter !== "all" || statusFilter !== "all" || searchTerm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      setTenantFilter("all");
                      setStatusFilter("all");
                    }}
                    className="text-xs font-medium text-[var(--accent-signal)] hover:underline cursor-pointer"
                  >
                    Reset Filters
                  </button>
                ) : null}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search hostname, IP, or client..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-signal)] font-mono"
                />
              </div>

              <select
                value={tenantFilter}
                onChange={(e) => setTenantFilter(e.target.value)}
                aria-label="Filter by organization"
                className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-signal)] text-[var(--ink-primary)]"
              >
                <option value="all">All Client Organizations ({clients.length})</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <SegmentedTabs
                className="w-full grid grid-cols-4"
                value={statusFilter}
                onChange={setStatusFilter}
                items={[
                  { id: "all", label: "All" },
                  { id: "up", label: "Up" },
                  { id: "down", label: "Down" },
                  { id: "ssl_expiring", label: "SSL" },
                ]}
              />
            </div>

            <div className="flex-1 overflow-y-auto scroll-contain p-3 space-y-2.5 max-h-[420px] lg:max-h-none">
              {filteredDomains.length === 0 ? (
                <div className="p-8 text-center text-[var(--ink-muted)]">
                  <Globe className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p className="text-xs">No domains match the current filter.</p>
                </div>
              ) : (
                filteredDomains.map((dom) => {
                  const isSelected = selectedDomain?.id === dom.id && workspaceMode === "inspector";
                  const client = clients.find((c) => c.id === dom.clientId);
                  const isChecking = checkingId === dom.id;

                  return (
                    <div
                      key={dom.id}
                      onClick={() => {
                        setSelectedDomainId(dom.id);
                        setWorkspaceMode("inspector");
                      }}
                      className={`group rounded-xl p-3.5 border transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[var(--accent-signal-soft)] border-[var(--accent-signal)] ring-1 ring-[var(--accent-signal-ring)]"
                          : "bg-[var(--bg-subtle)]/40 border-[var(--border-hairline)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                dom.status === "up"
                                  ? "bg-emerald-500"
                                  : dom.status === "degraded"
                                    ? "bg-amber-500"
                                    : dom.status === "down"
                                      ? "bg-rose-500"
                                      : "bg-zinc-400"
                              }`}
                            />
                            <h3 className="font-semibold text-sm text-[var(--ink-primary)] truncate" title={dom.name}>
                              {dom.name}
                            </h3>
                            <ChevronRight
                              className={`w-3.5 h-3.5 transition-transform shrink-0 ${
                                isSelected
                                  ? "text-[var(--accent-signal)] translate-x-0.5"
                                  : "text-[var(--ink-muted)] opacity-0 group-hover:opacity-100"
                              }`}
                            />
                          </div>
                          <p className="text-[11px] text-[var(--ink-muted)] font-mono truncate mt-0.5">
                            {dom.hostname}:{dom.port}
                          </p>
                        </div>
                        {getStatusPill(dom.status)}
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] truncate max-w-[110px]">
                            {client?.name || dom.clientId}
                          </span>

                          {dom.lastLatencyMs != null && (
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono tabular-nums font-semibold ${
                                dom.lastLatencyMs > 800
                                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              }`}
                            >
                              {dom.lastLatencyMs}ms
                            </span>
                          )}

                          {dom.sslDaysRemaining != null && (
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono tabular-nums font-semibold ${
                                dom.sslDaysRemaining <= 14
                                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                                  : dom.sslDaysRemaining <= 30
                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                    : "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]"
                              }`}
                            >
                              SSL {dom.sslDaysRemaining}d
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleRunCheck(dom.id, "all");
                          }}
                          disabled={isChecking}
                          className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--accent-signal)] transition-colors cursor-pointer shrink-0"
                          title="Run Live Probe Check"
                        >
                          {isChecking ? (
                            <IosSpinner size="xs" className="text-[var(--accent-signal)]" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          <section className="flex-1 min-w-0 w-full lg:h-full lg:overflow-y-auto scroll-contain space-y-5 pr-0.5">
            {workspaceMode === "matrix" ? (
              <DataTableShell
                toolbar={
                  <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                        Full Fleet Domain Matrix
                      </h2>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Sortable multi-tenant endpoint directory with batch verification controls
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {selectedDomainIds.length > 0 && (
                        <ActionButton
                          variant="primary"
                          size="sm"
                          onClick={() => void handleBulkRunChecks(selectedDomainIds)}
                          loading={isRunningBulkCheck}
                        >
                          {!isRunningBulkCheck && <RefreshCw className="w-3.5 h-3.5" />}
                          <span>Verify Selected ({selectedDomainIds.length})</span>
                        </ActionButton>
                      )}

                      <select
                        value={tenantFilter}
                        onChange={(e) => setTenantFilter(e.target.value)}
                        aria-label="Filter matrix by tenant"
                        className="px-3 py-1.5 bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--ink-primary)]"
                      >
                        <option value="all">All Tenants</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                }
                isEmpty={sortedMatrixDomains.length === 0}
                emptyState={
                  <div className="p-10 text-center text-[var(--ink-muted)] text-sm">
                    <Globe className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p>No monitored domains found matching your filter.</p>
                  </div>
                }
              >
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--bg-subtle)]/70 text-[var(--ink-secondary)] border-b border-[var(--border-hairline)] font-semibold">
                    <tr>
                      <th className="px-4 py-3.5 w-10">
                        <input
                          type="checkbox"
                          checked={
                            sortedMatrixDomains.length > 0 &&
                            selectedDomainIds.length === sortedMatrixDomains.length
                          }
                          onChange={toggleSelectAllFiltered}
                          className="rounded border-[var(--border-strong)]"
                        />
                      </th>
                      <th
                        onClick={() => handleSort("name")}
                        className="px-4 py-3.5 cursor-pointer hover:text-[var(--ink-primary)]"
                      >
                        <span className="inline-flex items-center gap-1">
                          Domain / Host <ArrowUpDown className="w-3 h-3" />
                        </span>
                      </th>
                      <th
                        onClick={() => handleSort("client")}
                        className="px-4 py-3.5 cursor-pointer hover:text-[var(--ink-primary)]"
                      >
                        <span className="inline-flex items-center gap-1">
                          Organization <ArrowUpDown className="w-3 h-3" />
                        </span>
                      </th>
                      <th
                        onClick={() => handleSort("latency")}
                        className="px-4 py-3.5 cursor-pointer hover:text-[var(--ink-primary)]"
                      >
                        <span className="inline-flex items-center gap-1">
                          HTTP / Latency <ArrowUpDown className="w-3 h-3" />
                        </span>
                      </th>
                      <th
                        onClick={() => handleSort("sslDays")}
                        className="px-4 py-3.5 cursor-pointer hover:text-[var(--ink-primary)]"
                      >
                        <span className="inline-flex items-center gap-1">
                          TLS / SSL <ArrowUpDown className="w-3 h-3" />
                        </span>
                      </th>
                      <th
                        onClick={() => handleSort("dns")}
                        className="px-4 py-3.5 cursor-pointer hover:text-[var(--ink-primary)]"
                      >
                        <span className="inline-flex items-center gap-1">
                          DNS Resolution <ArrowUpDown className="w-3 h-3" />
                        </span>
                      </th>
                      <th
                        onClick={() => handleSort("expires")}
                        className="px-4 py-3.5 cursor-pointer hover:text-[var(--ink-primary)]"
                      >
                        <span className="inline-flex items-center gap-1">
                          RDAP Expiry <ArrowUpDown className="w-3 h-3" />
                        </span>
                      </th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {sortedMatrixDomains.map((dom) => {
                      const client = clients.find((c) => c.id === dom.clientId);
                      const isChecked = selectedDomainIds.includes(dom.id);
                      return (
                        <tr
                          key={dom.id}
                          onClick={() => {
                            setSelectedDomainId(dom.id);
                            setWorkspaceMode("inspector");
                          }}
                          className="hover:bg-[var(--bg-subtle)]/45 cursor-pointer transition-colors"
                        >
                          <td
                            className="px-4 py-3.5"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelectDomain(dom.id);
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}}
                              className="rounded border-[var(--border-strong)]"
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                              {dom.name}
                              <a
                                href={dom.targetUrl || `https://${dom.hostname}`}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[var(--ink-muted)] hover:text-[var(--accent-signal)]"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)] font-mono mt-0.5">
                              {dom.hostname}:{dom.port}
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <span className="font-medium text-[var(--ink-secondary)]">
                              {client?.name || dom.clientId}
                            </span>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              {getStatusPill(dom.status)}
                              {dom.lastLatencyMs != null && (
                                <span className="text-[11px] text-[var(--ink-muted)] font-mono font-semibold tabular-nums">
                                  {dom.lastLatencyMs}ms
                                </span>
                              )}
                            </div>
                            {dom.lastHttpError && (
                              <div className="text-[11px] text-rose-500 mt-1 truncate max-w-xs font-mono">
                                {dom.lastHttpError}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            {getSslBadge(dom.sslStatus, dom.sslDaysRemaining)}
                            {dom.sslIssuer && (
                              <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 truncate max-w-[140px]">
                                {dom.sslIssuer}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            {dom.dnsStatus === "healthy" ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                Healthy
                              </span>
                            ) : dom.dnsStatus === "drift_detected" ? (
                              <span className="text-amber-600 dark:text-amber-400 font-medium">
                                Drift Detected
                              </span>
                            ) : dom.dnsStatus ? (
                              <span className="text-rose-600 dark:text-rose-400 font-medium">
                                {dom.dnsStatus.replace(/_/g, " ")}
                              </span>
                            ) : (
                              <span className="text-[var(--ink-muted)]">Pending</span>
                            )}
                            {dom.resolvedIp && (
                              <div className="text-[11px] text-[var(--ink-muted)] font-mono mt-0.5">
                                {dom.resolvedIp}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3.5 font-mono tabular-nums">
                            {dom.domainExpiresAt ? (
                              <div className="text-[var(--ink-primary)]">
                                {formatDate(dom.domainExpiresAt)}
                              </div>
                            ) : (
                              <span className="text-[var(--ink-muted)]">Not fetched</span>
                            )}
                            {dom.domainRegistrar && (
                              <div className="text-[11px] text-[var(--ink-muted)] truncate max-w-[120px] font-sans">
                                {dom.domainRegistrar}
                              </div>
                            )}
                          </td>

                          <td
                            className="px-4 py-3.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleRunCheck(dom.id, "all")}
                                disabled={checkingId === dom.id}
                                className="p-1.5 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                                title="Run Checks Now"
                              >
                                {checkingId === dom.id ? (
                                  <IosSpinner size="xs" className="text-[var(--accent-signal)]" />
                                ) : (
                                  <RefreshCw className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteDomain(dom)}
                                className="p-1.5 rounded-lg border border-[var(--border-hairline)] hover:bg-rose-500/10 text-rose-500 transition-colors cursor-pointer"
                                title="Delete Domain"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </DataTableShell>
            ) : selectedDomain ? (
              <>
                <SurfacePanel
                  title={
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-lg font-bold">{selectedDomain.name}</span>
                      {getStatusPill(selectedDomain.status)}
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                        <Building2 className="w-3 h-3 text-[var(--accent-signal)]" />
                        {clients.find((c) => c.id === selectedDomain.clientId)?.name ||
                          selectedDomain.clientId}
                      </span>
                    </div>
                  }
                  subtitle={
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono mt-1">
                      <span>
                        FQDN:{" "}
                        <strong className="text-[var(--ink-primary)]">
                          {selectedDomain.hostname}:{selectedDomain.port}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(selectedDomain.hostname, `host-${selectedDomain.id}`)
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[11px] text-[var(--ink-secondary)] transition-colors cursor-pointer"
                      >
                        {copiedKey === `host-${selectedDomain.id}` ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy Host
                          </>
                        )}
                      </button>
                      <a
                        href={selectedDomain.targetUrl || `https://${selectedDomain.hostname}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--accent-signal)] hover:underline"
                      >
                        <span>{selectedDomain.targetUrl || `https://${selectedDomain.hostname}`}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  }
                  headerActions={
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/status/${
                          clients.find((c) => c.id === selectedDomain.clientId)?.slug ||
                          selectedDomain.clientId
                        }`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3 min-h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
                      >
                        <Radio className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Public Status Page</span>
                        <ExternalLink className="w-3 h-3 text-[var(--ink-muted)]" />
                      </Link>

                      <ActionButton
                        variant="primary"
                        size="sm"
                        onClick={() => void handleRunCheck(selectedDomain.id, "all")}
                        disabled={checkingId === selectedDomain.id}
                        loading={checkingId === selectedDomain.id && checkingSubType === "all"}
                      >
                        {!(checkingId === selectedDomain.id && checkingSubType === "all") && (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>Run Full Probe Suite</span>
                      </ActionButton>

                      <button
                        type="button"
                        onClick={() => setPendingDeleteDomain(selectedDomain)}
                        className="p-2 min-w-9 min-h-9 inline-flex items-center justify-center rounded-xl border border-[var(--border-hairline)] hover:bg-rose-500/10 text-rose-500 transition-colors cursor-pointer"
                        title="Remove Domain from Monitoring"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[var(--ink-muted)] mr-1">Targeted Probes:</span>
                      {(
                        [
                          { type: "http", label: "HTTP Uptime" },
                          { type: "ssl", label: "TLS / SSL" },
                          { type: "dns", label: "DNS Drift" },
                          { type: "rdap", label: "RDAP WHOIS" },
                        ] as const
                      ).map((probe) => (
                        <button
                          key={probe.type}
                          type="button"
                          onClick={() => void handleRunCheck(selectedDomain.id, probe.type)}
                          disabled={checkingId === selectedDomain.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:border-[var(--accent-signal)] hover:text-[var(--accent-signal)] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {checkingId === selectedDomain.id && checkingSubType === probe.type ? (
                            <IosSpinner size="xs" className="text-[var(--accent-signal)]" />
                          ) : (
                            <RefreshCw className="w-3 h-3" />
                          )}
                          <span>{probe.label}</span>
                        </button>
                      ))}
                    </div>

                    <span className="text-xs font-mono text-[var(--ink-muted)]">
                      Last HTTP Check: {formatRelativeTime(selectedDomain.lastHttpCheckAt)}
                    </span>
                  </div>
                </SurfacePanel>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <SurfacePanel
                    title={
                      <span className="inline-flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-500" />
                        <span>HTTP Uptime &amp; Latency Probe</span>
                      </span>
                    }
                    subtitle={`Checked ${formatRelativeTime(selectedDomain.lastHttpCheckAt)}`}
                    headerActions={getStatusPill(selectedDomain.status)}
                  >
                    <div className="space-y-4">
                      <div className="grid grid-cols-3 gap-3 font-mono">
                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                          <span className="text-[11px] text-[var(--ink-muted)] block font-sans">Status Code</span>
                          <span
                            className={`text-base font-bold tabular-nums mt-0.5 block ${
                              selectedDomain.lastHttpStatus &&
                              selectedDomain.lastHttpStatus >= 200 &&
                              selectedDomain.lastHttpStatus < 400
                                ? "text-emerald-600 dark:text-emerald-400"
                                : selectedDomain.lastHttpStatus
                                  ? "text-rose-500"
                                  : "text-[var(--ink-muted)]"
                            }`}
                          >
                            {selectedDomain.lastHttpStatus ? `HTTP ${selectedDomain.lastHttpStatus}` : "—"}
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                          <span className="text-[11px] text-[var(--ink-muted)] block font-sans">Latency</span>
                          <span className="text-base font-bold tabular-nums text-[var(--ink-primary)] mt-0.5 block">
                            {selectedDomain.lastLatencyMs != null
                              ? `${selectedDomain.lastLatencyMs} ms`
                              : "—"}
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                          <span className="text-[11px] text-[var(--ink-muted)] block font-sans">Failures</span>
                          <span
                            className={`text-base font-bold tabular-nums mt-0.5 block ${
                              selectedDomain.consecutiveFailures > 0
                                ? "text-rose-500"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {selectedDomain.consecutiveFailures} streak
                          </span>
                        </div>
                      </div>

                      {selectedDomain.lastHttpError ? (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-mono">
                          <strong>Last HTTP Fault:</strong> {selectedDomain.lastHttpError}
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Endpoint responding within nominal SLA latency thresholds.</span>
                        </div>
                      )}
                    </div>
                  </SurfacePanel>

                  <SurfacePanel
                    title={
                      <span className="inline-flex items-center gap-2">
                        <Lock className="w-4 h-4 text-[var(--accent-signal)]" />
                        <span>TLS / SSL Certificate Lifecycle</span>
                      </span>
                    }
                    subtitle={`Checked ${formatRelativeTime(selectedDomain.lastSslCheckAt)}`}
                    headerActions={getSslBadge(selectedDomain.sslStatus, selectedDomain.sslDaysRemaining)}
                  >
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--ink-secondary)]">Certificate Validity Window (90d)</span>
                          <span className="font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                            {selectedDomain.sslDaysRemaining != null
                              ? `${selectedDomain.sslDaysRemaining} days remaining`
                              : "Awaiting TLS Handshake"}
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-[width] duration-500 ${
                              selectedDomain.sslDaysRemaining == null
                                ? "w-0"
                                : selectedDomain.sslDaysRemaining <= 14
                                  ? "bg-rose-500"
                                  : selectedDomain.sslDaysRemaining <= 30
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                            }`}
                            style={{
                              width:
                                selectedDomain.sslDaysRemaining != null
                                  ? `${Math.min(100, Math.max(5, Math.round((selectedDomain.sslDaysRemaining / 90) * 100)))}%`
                                  : "0%",
                            }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                          <span className="text-[11px] text-[var(--ink-muted)] block">Certificate Authority</span>
                          <span className="font-semibold text-[var(--ink-primary)] mt-0.5 block truncate">
                            {selectedDomain.sslIssuer || "Not inspected"}
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                          <span className="text-[11px] text-[var(--ink-muted)] block">Expiration Date</span>
                          <span className="font-semibold font-mono tabular-nums text-[var(--ink-primary)] mt-0.5 block">
                            {selectedDomain.sslExpiresAt
                              ? formatDate(selectedDomain.sslExpiresAt)
                              : "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </SurfacePanel>

                  <SurfacePanel
                    title={
                      <span className="inline-flex items-center gap-2">
                        <Network className="w-4 h-4 text-[var(--accent-signal)]" />
                        <span>DNS Resolution &amp; Drift Inspector</span>
                      </span>
                    }
                    subtitle={`Checked ${formatRelativeTime(selectedDomain.lastDnsCheckAt)}`}
                    headerActions={
                      <StatusPill
                        tone={
                          selectedDomain.dnsStatus === "healthy"
                            ? "success"
                            : selectedDomain.dnsStatus === "drift_detected"
                              ? "warning"
                              : selectedDomain.dnsStatus
                                ? "danger"
                                : "neutral"
                        }
                      >
                        {selectedDomain.dnsStatus
                          ? selectedDomain.dnsStatus.replace(/_/g, " ")
                          : "Pending"}
                      </StatusPill>
                    }
                  >
                    <div className="space-y-4">
                      <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[11px] text-[var(--ink-muted)] block">
                            Primary Resolved A/AAAA Record
                          </span>
                          <span className="text-sm font-bold text-[var(--ink-primary)] font-mono mt-0.5 block truncate">
                            {selectedDomain.resolvedIp || "Unresolved / Pending DNS query"}
                          </span>
                        </div>
                        {selectedDomain.resolvedIp && (
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              copyToClipboard(
                                selectedDomain.resolvedIp!,
                                `ip-${selectedDomain.id}`
                              )
                            }
                          >
                            {copiedKey === `ip-${selectedDomain.id}` ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-500" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> Copy IP
                              </>
                            )}
                          </ActionButton>
                        )}
                      </div>

                      {selectedDomain.dnsDriftDetails ? (
                        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 font-mono">
                          <strong>DNS Drift Alert:</strong> {selectedDomain.dnsDriftDetails}
                        </div>
                      ) : (
                        <div className="text-xs text-[var(--ink-secondary)]">
                          Authoritative nameserver records match expected baseline routing with zero IP drift detected.
                        </div>
                      )}
                    </div>
                  </SurfacePanel>

                  <SurfacePanel
                    title={
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[var(--accent-signal)]" />
                        <span>Domain Registration (RDAP)</span>
                      </span>
                    }
                    subtitle={`Checked ${formatRelativeTime(selectedDomain.lastRdapCheckAt)}`}
                    headerActions={<StatusPill tone="info">WHOIS / RDAP</StatusPill>}
                  >
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                          <span className="text-[11px] text-[var(--ink-muted)] block">
                            Sponsoring Registrar
                          </span>
                          <span className="font-semibold text-[var(--ink-primary)] mt-0.5 block truncate">
                            {selectedDomain.domainRegistrar || "Not queried"}
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                          <span className="text-[11px] text-[var(--ink-muted)] block">
                            Registration Expiry
                          </span>
                          <span className="font-semibold font-mono tabular-nums text-[var(--ink-primary)] mt-0.5 block">
                            {selectedDomain.domainExpiresAt
                              ? formatDate(selectedDomain.domainExpiresAt)
                              : "Not queried"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] font-mono pt-1">
                        <span>Enrolled: {formatDate(selectedDomain.createdAt)}</span>
                        <span>TLS Port: {selectedDomain.port}</span>
                      </div>
                    </div>
                  </SurfacePanel>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <SurfacePanel
                    className="lg:col-span-2"
                    title={
                      <span className="inline-flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                        <span>Incident &amp; Anomaly Timeline</span>
                      </span>
                    }
                    headerActions={
                      <span className="text-xs text-[var(--ink-muted)]">
                        Real-time fault correlation
                      </span>
                    }
                  >
                    {selectedDomain.status === "down" ||
                    selectedDomain.status === "degraded" ||
                    selectedDomain.lastHttpError ||
                    selectedDomain.dnsStatus === "drift_detected" ||
                    selectedDomain.sslStatus === "expiring_soon" ||
                    selectedDomain.sslStatus === "expired" ? (
                      <div className="space-y-3">
                        {selectedDomain.lastHttpError && (
                          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3">
                            <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                            <div className="text-xs space-y-1">
                              <div className="font-bold text-rose-700 dark:text-rose-300">
                                HTTP Probe Alert ({selectedDomain.consecutiveFailures} consecutive failure(s))
                              </div>
                              <p className="text-rose-600 dark:text-rose-400 font-mono">
                                {selectedDomain.lastHttpError}
                              </p>
                            </div>
                          </div>
                        )}

                        {(selectedDomain.sslStatus === "expiring_soon" ||
                          selectedDomain.sslStatus === "expired" ||
                          selectedDomain.sslStatus === "invalid") && (
                          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
                            <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                            <div className="text-xs space-y-1">
                              <div className="font-bold text-amber-800 dark:text-amber-300">
                                SSL Certificate Warning ({selectedDomain.sslStatus.replace(/_/g, " ")})
                              </div>
                              <p className="text-amber-700 dark:text-amber-400">
                                Certificate expires in {selectedDomain.sslDaysRemaining ?? 0} days (Issuer:{" "}
                                {selectedDomain.sslIssuer || "Unknown"}). Renew via Certbot/ACME.
                              </p>
                            </div>
                          </div>
                        )}

                        {selectedDomain.dnsDriftDetails && (
                          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
                            <Network className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                            <div className="text-xs space-y-1">
                              <div className="font-bold text-amber-800 dark:text-amber-300">
                                DNS Resolution Drift
                              </div>
                              <p className="text-amber-700 dark:text-amber-400 font-mono">
                                {selectedDomain.dnsDriftDetails}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-6 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-center space-y-2">
                        <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
                        <div className="text-xs font-semibold text-[var(--ink-primary)]">
                          Zero Active Incidents Detected
                        </div>
                        <p className="text-xs text-[var(--ink-secondary)] max-w-md mx-auto">
                          All HTTP availability probes, TLS certificate chains, and DNS A/AAAA records are operating normally.
                        </p>
                      </div>
                    )}
                  </SurfacePanel>

                  <SurfacePanel
                    title={
                      <span className="inline-flex items-center gap-2">
                        <SlidersHorizontal className="w-4 h-4 text-[var(--accent-signal)]" />
                        <span>Check Configuration</span>
                      </span>
                    }
                  >
                    <div className="space-y-2.5 text-xs font-mono">
                      <div className="flex justify-between py-1.5 border-b border-[var(--border-hairline)]">
                        <span className="text-[var(--ink-muted)] font-sans">Domain ID</span>
                        <span className="text-[var(--ink-primary)] truncate max-w-[150px]">
                          {selectedDomain.id}
                        </span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-[var(--border-hairline)]">
                        <span className="text-[var(--ink-muted)] font-sans">Target URL</span>
                        <span className="text-[var(--ink-primary)] truncate max-w-[160px]">
                          {selectedDomain.targetUrl || `https://${selectedDomain.hostname}`}
                        </span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-[var(--border-hairline)]">
                        <span className="text-[var(--ink-muted)] font-sans">TLS Socket Port</span>
                        <span className="text-[var(--ink-primary)] tabular-nums">{selectedDomain.port}</span>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span className="text-[var(--ink-muted)] font-sans">Daemon Schedule</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-sans">
                          60s HTTP / 6h SSL
                        </span>
                      </div>
                    </div>
                  </SurfacePanel>
                </div>
              </>
            ) : (
              <SurfacePanel className="p-12 text-center">
                <Globe className="w-12 h-12 mx-auto mb-3 text-[var(--ink-muted)] opacity-40" />
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  No Monitored Domain Selected
                </p>
                <p className="text-xs text-[var(--ink-secondary)] mt-1 mb-4">
                  Select a domain from the left registry sidebar or register a new endpoint to inspect live telemetry.
                </p>
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={() => setIsRegisterOpen(true)}
                >
                  Register First Domain
                </ActionButton>
              </SurfacePanel>
            )}
          </section>
        </div>
      </main>

      <FluidModal
        open={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        maxWidthClass="max-w-md"
        title="Register Monitored Domain"
        subtitle="Enroll an endpoint for HTTP uptime, TLS certificate, DNS drift, and RDAP monitoring."
        footer={
          <>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => setIsRegisterOpen(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="register-domain-form"
              variant="primary"
              size="sm"
              loading={isSubmitting}
            >
              {isSubmitting ? "Registering..." : "Add Domain"}
            </ActionButton>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400 border border-rose-500/30 font-mono">
              {formError}
            </div>
          )}

          <form id="register-domain-form" onSubmit={handleRegister} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Organization *
              </label>
              <select
                required
                value={formClientId}
                onChange={(e) => setFormClientId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Display Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Production Web App"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Hostname (FQDN) *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. app.clientdomain.com"
                value={formHostname}
                onChange={(e) => setFormHostname(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                  Target URL
                </label>
                <input
                  type="text"
                  placeholder="https://app.clientdomain.com"
                  value={formTargetUrl}
                  onChange={(e) => setFormTargetUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                  TLS Port
                </label>
                <input
                  type="number"
                  value={formPort}
                  onChange={(e) => setFormPort(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
                />
              </div>
            </div>
          </form>
        </div>
      </FluidModal>

      <ConfirmActionDialog
        open={Boolean(pendingDeleteDomain)}
        title={
          pendingDeleteDomain
            ? `Remove '${pendingDeleteDomain.hostname}' from monitoring?`
            : "Remove Domain?"
        }
        description={
          pendingDeleteDomain
            ? `This stops HTTP, TLS, DNS, and RDAP checks for '${pendingDeleteDomain.name}' (${pendingDeleteDomain.hostname}).`
            : ""
        }
        confirmLabel="Remove Domain"
        holdToConfirm={true}
        tone="danger"
        loading={deletingDomain}
        onConfirm={executeDeleteDomain}
        onCancel={() => setPendingDeleteDomain(null)}
      />
    </div>
  );
}
