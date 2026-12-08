"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Server,
  Clock,
  Cpu,
  HardDrive,
  RefreshCw,
  AlertTriangle,
  Terminal,
  RotateCw,
  ShieldAlert,
  Layers,
  Activity,
  Gauge,
  Search,
  Copy,
  Check,
  Download,
  Stethoscope,
  Sparkles,
  LayoutGrid,
  Table as TableIcon,
  ArrowUpDown,
  Info,
} from "lucide-react";
import { IosSpinner } from "@/components/ui/ios-spinner";
import { useAlert } from "@/components/ui/alert-popup";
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

export interface ServerHostingStats {
  serverId: string;
  serverName: string;
  status: "online" | "offline" | "unreachable" | "degraded";
  cpuUsagePercent: number;
  cpuCores: number;
  load1: number;
  load5: number;
  load15: number;
  activeThreads: number;
  totalThreads: number;
  memoryTotalMb: number;
  memoryUsedMb: number;
  memoryFreeMb: number;
  memoryAvailableMb: number;
  memoryUsagePercent: number;
  swapTotalMb: number;
  swapUsedMb: number;
  diskTotalGb: number;
  diskUsedGb: number;
  diskFreeGb: number;
  diskUsagePercent: number;
  diskMount: string;
  osPrettyName: string;
  kernelVersion: string;
  architecture: string;
  uptimeSeconds: number;
  uptimeFormatted: string;
  pm2ProcessCount: number;
  pm2OnlineCount: number;
  pm2TotalMemoryMb: number;
  pm2TotalCpuPercent: number;
  collectedAt: number;
}

export interface PortalProcess {
  id: string;
  serverId: string;
  serverName: string;
  pm2Id: number;
  name: string;
  clientId: string | null;
  allowClientRestart: boolean;
  restartCooldownSec: number;
  status: string;
  cpu: number;
  memory: number;
  restarts: number;
  uptimeMs: number;
  lastDiscoveredAt: number;
}

interface DiagnosticResultPayload {
  diagnostic: {
    processId: string;
    pm2Id: number;
    processName: string;
    status: string;
    restarts: number;
    uptimeMs: number;
    severity: "HEALTHY" | "WARNING" | "CRITICAL";
    category: string;
    title: string;
    summary: string;
    recommendation: string;
    extractedError?: string;
    recoveryAction: string;
    isCrashLoop: boolean;
    timestamp: number;
  };
  healAttempted: boolean;
  healSuccess?: boolean;
  healMessage?: string;
  ticketCreatedId?: string;
}

interface PortalFleetViewProps {
  clientId: string;
  processes: PortalProcess[];
}

type StatusFilterTab = "all" | "online" | "crashing_down";
type SortField = "pm2Id" | "name" | "cpu" | "memory" | "uptime" | "restarts";
type ViewMode = "grid" | "table";

function isProcessCrashing(proc: {
  status: string;
  restarts: number;
  uptimeMs: number;
}): boolean {
  const status = String(proc.status || "").toLowerCase();
  if (status === "errored") return true;
  if (status === "online" && proc.uptimeMs > 0 && proc.uptimeMs < 30_000 && (proc.restarts || 0) >= 8) {
    return true;
  }
  return false;
}

export function PortalFleetView({
  clientId,
  processes: initialProcesses,
}: PortalFleetViewProps) {
  const { showSuccess, showError, showWarning } = useAlert();
  const [processes, setProcesses] = useState<PortalProcess[]>(initialProcesses);
  const [restartingId, setRestartingId] = useState<string | null>(null);
  const [cooldownTimers, setCooldownTimers] = useState<Record<string, number>>({});
  const [serverStats, setServerStats] = useState<ServerHostingStats[]>([]);
  const [isLoadingStats, setIsLoadingStats] = useState<boolean>(true);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(false);

  // Filter, Search, Sort, View Mode
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterTab>("all");
  const [sortField, setSortField] = useState<SortField>("pm2Id");
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  // Enhanced Logs Modal State
  const [activeLogProcess, setActiveLogProcess] = useState<PortalProcess | null>(null);
  const [logLines, setLogLines] = useState<number>(100);
  const [logsContent, setLogsContent] = useState<string>("");
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [logSearchQuery, setLogSearchQuery] = useState<string>("");
  const [copiedLogs, setCopiedLogs] = useState<boolean>(false);

  // AI Diagnostics & Self-Healing Drawer State
  const [activeDiagProcess, setActiveDiagProcess] = useState<PortalProcess | null>(null);
  const [diagResult, setDiagResult] = useState<DiagnosticResultPayload | null>(null);
  const [isRunningDiag, setIsRunningDiag] = useState<boolean>(false);
  const [isAutoHealing, setIsAutoHealing] = useState<boolean>(false);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/v1/portal/fleet/stats?clientId=${encodeURIComponent(clientId)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.stats) {
          setServerStats(data.stats);
        }
      }
    } catch (err) {
      console.error("Failed to load server stats", err);
    } finally {
      setIsLoadingStats(false);
    }
  }, [clientId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadStats();
    }, 0);
    return () => clearTimeout(id);
  }, [loadStats]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      void loadStats();
    }, 15000);
    return () => clearInterval(interval);
  }, [autoRefresh, loadStats]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCooldownTimers((prev) => {
        const next: Record<string, number> = {};
        let changed = false;
        for (const [id, sec] of Object.entries(prev)) {
          if (sec > 1) {
            next[id] = sec - 1;
            changed = true;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const fleetTelemetry = useMemo(() => {
    const total = processes.length;
    const crashingCount = processes.filter(
      (p) => isProcessCrashing(p) || p.status !== "online"
    ).length;
    const onlineStableCount = processes.filter(
      (p) => p.status === "online" && !isProcessCrashing(p)
    ).length;
    const aggregateCpu = processes.reduce((sum, p) => sum + (p.cpu || 0), 0);
    const aggregateRamMb = processes.reduce(
      (sum, p) => sum + (p.memory || 0) / 1024 / 1024,
      0
    );

    return {
      total,
      onlineStableCount,
      crashingCount,
      aggregateCpu: Number(aggregateCpu.toFixed(1)),
      aggregateRamMb: Number(aggregateRamMb.toFixed(1)),
    };
  }, [processes]);

  const filteredAndSortedProcesses = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    const list = processes.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.serverName.toLowerCase().includes(q) ||
        String(p.pm2Id).includes(q);

      let matchesStatus = true;
      if (statusFilter === "online") {
        matchesStatus = p.status === "online" && !isProcessCrashing(p);
      } else if (statusFilter === "crashing_down") {
        matchesStatus = isProcessCrashing(p) || p.status !== "online";
      }

      return matchesSearch && matchesStatus;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === "pm2Id") cmp = a.pm2Id - b.pm2Id;
      else if (sortField === "name") cmp = a.name.localeCompare(b.name);
      else if (sortField === "cpu") cmp = (a.cpu || 0) - (b.cpu || 0);
      else if (sortField === "memory") cmp = (a.memory || 0) - (b.memory || 0);
      else if (sortField === "uptime") cmp = (a.uptimeMs || 0) - (b.uptimeMs || 0);
      else if (sortField === "restarts") cmp = (a.restarts || 0) - (b.restarts || 0);
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [processes, searchTerm, statusFilter, sortField, sortAsc]);

  const displayedLogLines = useMemo(() => {
    if (!logsContent) return [];
    const lines = logsContent.split("\n");
    const q = logSearchQuery.toLowerCase().trim();
    if (!q) return lines;
    return lines.filter((line) => line.toLowerCase().includes(q));
  }, [logsContent, logSearchQuery]);

  async function handleRestart(process: PortalProcess) {
    if (!process.allowClientRestart) {
      showError(
        "Restart Not Permitted",
        "Self-service restart is not permitted for this process. Contact your RapidShift account manager to request authorization.",
        [
          { label: "Process Name", value: process.name },
          { label: "PM2 ID", value: String(process.pm2Id), isMonospace: true },
        ]
      );
      return;
    }

    if (cooldownTimers[process.id] && cooldownTimers[process.id] > 0) {
      showWarning(
        "Restart Cooldown Active",
        `Please wait ${cooldownTimers[process.id]}s before restarting "${process.name}" again. RapidShift enforces a cooldown window to protect against restart thrashing.`
      );
      return;
    }

    setRestartingId(process.id);

    try {
      const res = await fetch(`/api/v1/portal/fleet/processes/${process.id}/restart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to restart process");
      }

      setProcesses((prev) =>
        prev.map((p) =>
          p.id === process.id
            ? {
                ...p,
                status: "online",
                restarts: (p.restarts || 0) + 1,
                uptimeMs: 5000,
              }
            : p
        )
      );

      setCooldownTimers((prev) => ({
        ...prev,
        [process.id]: process.restartCooldownSec || 60,
      }));

      showSuccess(
        "PM2 Process Restarted",
        `Process "${process.name}" (PM2 ID: ${process.pm2Id}) was restarted on ${process.serverName}. Cooldown window is active.`,
        [
          { label: "Process Name", value: process.name },
          { label: "Server", value: process.serverName },
          { label: "PM2 Process ID", value: String(process.pm2Id), isMonospace: true },
          { label: "Cooldown", value: `${process.restartCooldownSec || 60} seconds` },
        ]
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to restart process";
      showError("Process Restart Failed", msg, [
        { label: "Process", value: process.name },
        { label: "Server", value: process.serverName },
      ]);
    } finally {
      setRestartingId(null);
    }
  }

  async function fetchLogs(process: PortalProcess, lines: number = 100) {
    setActiveLogProcess(process);
    setIsLoadingLogs(true);
    setLogsContent("");

    try {
      const res = await fetch(
        `/api/v1/portal/fleet/processes/${process.id}/logs?lines=${lines}&clientId=${clientId}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch logs");
      }

      setLogsContent(data.logs || "(No log output returned)");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setLogsContent(`Error retrieving process logs: ${msg}`);
    } finally {
      setIsLoadingLogs(false);
    }
  }

  async function runDiagnostics(process: PortalProcess, autoHeal: boolean = false) {
    setActiveDiagProcess(process);
    if (autoHeal) {
      setIsAutoHealing(true);
    } else {
      setIsRunningDiag(true);
      setDiagResult(null);
    }

    try {
      const res = await fetch(`/api/v1/portal/fleet/processes/${process.id}/diagnose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, autoHeal }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to run process diagnostics");
      }

      setDiagResult(data as DiagnosticResultPayload);

      if (autoHeal && data.healSuccess) {
        setProcesses((prev) =>
          prev.map((p) =>
            p.id === process.id
              ? { ...p, status: "online", restarts: (p.restarts || 0) + 1 }
              : p
          )
        );
        showSuccess(
          "Auto-Heal Recovery Executed",
          data.healMessage || `Successfully restarted and verified '${process.name}'.`
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to run diagnostics";
      showError("Diagnostics Failed", msg);
    } finally {
      setIsRunningDiag(false);
      setIsAutoHealing(false);
    }
  }

  function handleCopyLogs() {
    if (!logsContent) return;
    navigator.clipboard.writeText(displayedLogLines.join("\n"));
    setCopiedLogs(true);
    setTimeout(() => setCopiedLogs(false), 1800);
  }

  function handleDownloadLogs() {
    if (!activeLogProcess || !logsContent) return;
    const blob = new Blob([displayedLogLines.join("\n")], {
      type: "text/plain;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeLogProcess.name}-pm2-${activeLogProcess.pm2Id}.log`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function formatUptime(uptimeMs: number, status?: string) {
    if (status && status !== "online") return "—";
    if (!uptimeMs || uptimeMs <= 0) return "0s";
    const seconds = Math.floor(uptimeMs / 1000);
    if (seconds < 60) return `${seconds}s`;
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  }

  function getLogLineStyle(line: string): string {
    const upper = line.toUpperCase();
    if (
      upper.includes("ERROR") ||
      upper.includes("FATAL") ||
      upper.includes("EXCEPTION") ||
      upper.includes("EADDRINUSE") ||
      upper.includes("ECONNREFUSED")
    ) {
      return "text-rose-400 bg-rose-950/30 px-1.5 py-0.5 rounded border-l-2 border-rose-500";
    }
    if (upper.includes("WARN") || upper.includes("TIMEOUT") || upper.includes("DEPRECATED")) {
      return "text-amber-300 bg-amber-950/20 px-1.5 py-0.5 rounded border-l-2 border-amber-500";
    }
    if (upper.includes("INFO") || upper.includes("READY") || upper.includes("LISTENING")) {
      return "text-emerald-300";
    }
    return "text-zinc-300";
  }

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
        <PageHeader
          title="Infrastructure & PM2 Operations"
          meta={<StatusPill tone="info">Tenant: {clientId}</StatusPill>}
          subtitle="Live PM2 telemetry, isolated self-service process controls, root-cause diagnostics, and real-time logs."
          actions={
            <>
              <ActionButton
                variant={autoRefresh ? "primary" : "secondary"}
                size="sm"
                onClick={() => setAutoRefresh((prev) => !prev)}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    autoRefresh ? "bg-emerald-300" : "bg-[var(--ink-muted)]"
                  }`}
                />
                <span>Auto-refresh {autoRefresh ? "ON (15s)" : "OFF"}</span>
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                loading={isLoadingStats}
                onClick={() => void loadStats()}
              >
                {!isLoadingStats && <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-signal)]" />}
                <span>Refresh telemetry</span>
              </ActionButton>
            </>
          }
        />

        <MetricStrip columns={5}>
          <MetricItem label="Total processes" value={fleetTelemetry.total} tone="neutral" />
          <MetricItem label="Online & stable" value={fleetTelemetry.onlineStableCount} tone="success" />
          <MetricItem
            label="Crashing / down"
            value={fleetTelemetry.crashingCount}
            tone={fleetTelemetry.crashingCount > 0 ? "danger" : "neutral"}
          />
          <MetricItem label="Aggregate CPU" value={`${fleetTelemetry.aggregateCpu}%`} tone="accent" />
          <MetricItem label="Aggregate RAM" value={`${fleetTelemetry.aggregateRamMb} MB`} tone="accent" />
        </MetricStrip>

        {/* Security Isolation Notice */}
        <div className="p-4 rounded-2xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] text-xs text-[var(--ink-primary)] flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-[var(--accent-signal)] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="font-semibold">Scoped Multi-Tenant Isolation:</span>{" "}
            <span className="text-[var(--ink-secondary)]">
              You can access, diagnose, and restart only processes explicitly mapped to your organization. SSH command templates are strictly allowlisted.
            </span>
          </div>
        </div>

        {/* Hosting Infrastructure Telemetry */}
        {serverStats.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[var(--accent-signal)]" />
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Hosting Infrastructure Telemetry
                </h2>
                <StatusPill tone="info">Zero-load procfs</StatusPill>
              </div>
              <span className="text-xs font-mono text-[var(--ink-muted)]">
                Live hardware metrics from kernel /proc space
              </span>
            </div>

            <div className="space-y-4">
              {serverStats.map((srv) => (
                <SurfacePanel
                  key={srv.serverId}
                  title={
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span title={srv.serverName} className="truncate">
                        {srv.serverName}
                      </span>
                      <StatusPill tone={srv.status === "online" ? "success" : "warning"}>
                        {srv.status}
                      </StatusPill>
                    </span>
                  }
                  subtitle={
                    <span className="font-mono text-xs">
                      {srv.osPrettyName} / Kernel {srv.kernelVersion} / {srv.architecture}
                    </span>
                  }
                  headerActions={
                    <div className="text-right">
                      <span className="text-[11px] text-[var(--ink-muted)] block">System uptime</span>
                      <span className="font-mono tabular-nums font-semibold text-xs text-[var(--ink-primary)]">
                        {srv.uptimeFormatted}
                      </span>
                    </div>
                  }
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* CPU */}
                    <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] flex flex-col justify-between space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--ink-secondary)] flex items-center gap-1.5">
                          <Cpu className="w-4 h-4 text-[var(--accent-signal)]" /> CPU usage
                        </span>
                        <span className="font-mono text-[var(--ink-muted)]">
                          {srv.cpuCores} cores
                        </span>
                      </div>
                      <div>
                        <div className="text-2xl font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                          {srv.cpuUsagePercent}%
                        </div>
                        <div className="w-full bg-[var(--border-hairline)] h-2 rounded-full overflow-hidden mt-2">
                          <div
                            className={`h-full transition-[width] duration-500 ${
                              srv.cpuUsagePercent > 85
                                ? "bg-rose-500"
                                : srv.cpuUsagePercent > 70
                                  ? "bg-amber-500"
                                  : "bg-[var(--accent-signal)]"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(2, srv.cpuUsagePercent))}%` }}
                          />
                        </div>
                      </div>
                      <div className="pt-2.5 border-t border-[var(--border-hairline)] text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] space-y-1">
                        <div>
                          Load: <span className="font-semibold text-[var(--ink-primary)]">{srv.load1.toFixed(2)} / {srv.load5.toFixed(2)} / {srv.load15.toFixed(2)}</span>
                        </div>
                        <div>
                          Threads: <span className="font-semibold text-[var(--ink-primary)]">{srv.activeThreads} active / {srv.totalThreads}</span>
                        </div>
                      </div>
                    </div>

                    {/* RAM */}
                    <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] flex flex-col justify-between space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--ink-secondary)] flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-[var(--accent-signal)]" /> RAM memory
                        </span>
                        <span className="font-mono text-[var(--ink-muted)]">
                          {(srv.memoryTotalMb / 1024).toFixed(1)} GB
                        </span>
                      </div>
                      <div>
                        <div className="text-2xl font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                          {srv.memoryUsagePercent}%
                        </div>
                        <div className="w-full bg-[var(--border-hairline)] h-2 rounded-full overflow-hidden mt-2">
                          <div
                            className={`h-full transition-[width] duration-500 ${
                              srv.memoryUsagePercent > 90
                                ? "bg-rose-500"
                                : srv.memoryUsagePercent > 75
                                  ? "bg-amber-500"
                                  : "bg-[var(--accent-signal)]"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(2, srv.memoryUsagePercent))}%` }}
                          />
                        </div>
                      </div>
                      <div className="pt-2.5 border-t border-[var(--border-hairline)] text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] space-y-1">
                        <div>
                          Used: <span className="font-semibold text-[var(--ink-primary)]">{(srv.memoryUsedMb / 1024).toFixed(2)} GB</span>
                        </div>
                        <div>
                          Avail: <span className="font-semibold text-[var(--ink-primary)]">{(srv.memoryAvailableMb / 1024).toFixed(2)} GB</span>
                        </div>
                      </div>
                    </div>

                    {/* Disk */}
                    <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] flex flex-col justify-between space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--ink-secondary)] flex items-center gap-1.5">
                          <HardDrive className="w-4 h-4 text-amber-500" /> Storage ({srv.diskMount || "/"})
                        </span>
                        <span className="font-mono text-[var(--ink-muted)]">
                          {srv.diskTotalGb.toFixed(0)} GB
                        </span>
                      </div>
                      <div>
                        <div className="text-2xl font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                          {srv.diskUsagePercent}%
                        </div>
                        <div className="w-full bg-[var(--border-hairline)] h-2 rounded-full overflow-hidden mt-2">
                          <div
                            className={`h-full transition-[width] duration-500 ${
                              srv.diskUsagePercent > 90
                                ? "bg-rose-500"
                                : srv.diskUsagePercent > 70
                                  ? "bg-amber-500"
                                  : "bg-[var(--accent-signal)]"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(2, srv.diskUsagePercent))}%` }}
                          />
                        </div>
                      </div>
                      <div className="pt-2.5 border-t border-[var(--border-hairline)] text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] space-y-1">
                        <div>
                          Used: <span className="font-semibold text-[var(--ink-primary)]">{srv.diskUsedGb.toFixed(1)} GB</span>
                        </div>
                        <div>
                          Free: <span className="font-semibold text-[var(--ink-primary)]">{srv.diskFreeGb.toFixed(1)} GB</span>
                        </div>
                      </div>
                    </div>

                    {/* PM2 Footprint */}
                    <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] flex flex-col justify-between space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--ink-secondary)] flex items-center gap-1.5">
                          <Gauge className="w-4 h-4 text-emerald-500" /> PM2 footprint
                        </span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                          {srv.pm2OnlineCount} online
                        </span>
                      </div>
                      <div>
                        <div className="text-2xl font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                          {srv.pm2TotalMemoryMb} <span className="text-xs font-normal text-[var(--ink-muted)]">MB</span>
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                          Aggregated PM2 memory
                        </p>
                      </div>
                      <div className="pt-2.5 border-t border-[var(--border-hairline)] text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] space-y-1">
                        <div>
                          Total proc: <span className="font-semibold text-[var(--ink-primary)]">{srv.pm2ProcessCount} registered</span>
                        </div>
                        <div>
                          CPU footprint: <span className="font-semibold text-[var(--ink-primary)]">{srv.pm2TotalCpuPercent}% total</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </SurfacePanel>
              ))}
            </div>
          </div>
        )}

        {/* Filter, Search, Sort & View Controls */}
        <SurfacePanel>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search process name, server, PM2 ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 min-h-9 bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
                />
              </div>

              <SegmentedTabs
                value={statusFilter}
                onChange={setStatusFilter}
                items={[
                  { id: "all", label: "All", count: fleetTelemetry.total },
                  { id: "online", label: "Online", count: fleetTelemetry.onlineStableCount },
                  { id: "crashing_down", label: "Crashing / Down", count: fleetTelemetry.crashingCount },
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[var(--ink-muted)]">Sort:</span>
                <select
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as SortField)}
                  className="px-2.5 min-h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-xs font-mono text-[var(--ink-primary)]"
                >
                  <option value="pm2Id">PM2 ID</option>
                  <option value="name">Process Name</option>
                  <option value="cpu">CPU Load</option>
                  <option value="memory">Memory Usage</option>
                  <option value="uptime">Uptime</option>
                  <option value="restarts">Deploys / Restarts</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortAsc((prev) => !prev)}
                  className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                  title={sortAsc ? "Ascending" : "Descending"}
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />
                </button>
              </div>

              <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`inline-flex items-center gap-1 px-2.5 min-h-8 rounded-lg font-medium transition-colors cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`inline-flex items-center gap-1 px-2.5 min-h-8 rounded-lg font-medium transition-colors cursor-pointer ${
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
          </div>
        </SurfacePanel>

        {/* Processes Display */}
        {filteredAndSortedProcesses.length === 0 ? (
          <SurfacePanel>
            <div className="py-12 text-center text-[var(--ink-muted)] space-y-2">
              <Server className="w-10 h-10 mx-auto opacity-40" />
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                {processes.length === 0 ? "No Mapped Services Found" : "No Matching Processes"}
              </h3>
              <p className="text-xs text-[var(--ink-secondary)] max-w-md mx-auto">
                {processes.length === 0
                  ? "Your account currently has no PM2 applications mapped. Please contact RapidShift Labs support to assign your application services."
                  : "No processes match your current search or status filter."}
              </p>
            </div>
          </SurfacePanel>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredAndSortedProcesses.map((proc) => {
              const cooldown = cooldownTimers[proc.id] || 0;
              const isRestarting = restartingId === proc.id;
              const crashing = isProcessCrashing(proc);

              return (
                <SurfacePanel
                  key={proc.id}
                  className={crashing ? "border-rose-500/70" : ""}
                >
                  <div className="flex flex-col justify-between space-y-4 h-full">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 title={proc.name} className="font-bold text-base text-[var(--ink-primary)] truncate">
                            {proc.name}
                          </h3>
                          <p title={`${proc.serverName} — pm2_id: ${proc.pm2Id}`} className="text-xs text-[var(--ink-muted)] font-mono mt-0.5 truncate">
                            {proc.serverName} / pm2_id: {proc.pm2Id}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {crashing && <StatusPill tone="danger">Crash loop</StatusPill>}
                          <StatusPill tone={proc.status === "online" && !crashing ? "success" : "danger"}>
                            {proc.status}
                          </StatusPill>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--border-hairline)]">
                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)]">
                          <div className="flex items-center gap-1.5 text-[var(--ink-muted)] text-[11px]">
                            <Cpu className="w-3.5 h-3.5" />
                            <span>CPU load</span>
                          </div>
                          <div className="text-sm font-bold text-[var(--ink-primary)] mt-1 font-mono tabular-nums">
                            {proc.cpu}%
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)]">
                          <div className="flex items-center gap-1.5 text-[var(--ink-muted)] text-[11px]">
                            <HardDrive className="w-3.5 h-3.5" />
                            <span>Memory</span>
                          </div>
                          <div className="text-sm font-bold text-[var(--ink-primary)] mt-1 font-mono tabular-nums">
                            {(proc.memory / 1024 / 1024).toFixed(1)} MB
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)]">
                          <div className="flex items-center gap-1.5 text-[var(--ink-muted)] text-[11px]">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Uptime</span>
                          </div>
                          <div className="text-sm font-bold text-[var(--ink-primary)] mt-1 font-mono tabular-nums">
                            {formatUptime(proc.uptimeMs, proc.status)}
                          </div>
                        </div>

                        <div
                          className="p-3 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)]"
                          title="Cumulative restarts reflect routine project deployments and updates across the process lifecycle."
                        >
                          <div className="flex items-center gap-1 text-[var(--ink-muted)] text-[11px]">
                            <RotateCw className="w-3.5 h-3.5" />
                            <span>Lifecycle</span>
                            <Info className="w-3 h-3 opacity-60" />
                          </div>
                          <div
                            className={`text-xs font-bold mt-1 font-mono tabular-nums ${
                              crashing ? "text-rose-500" : "text-[var(--ink-primary)]"
                            }`}
                          >
                            {proc.restarts} deploys
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[var(--border-hairline)] flex items-center gap-2">
                      <ActionButton
                        variant="primary"
                        size="sm"
                        className="flex-1"
                        loading={isRestarting}
                        disabled={!proc.allowClientRestart || cooldown > 0}
                        onClick={() => void handleRestart(proc)}
                        title={
                          !proc.allowClientRestart
                            ? "Self-service restart disabled"
                            : cooldown > 0
                              ? `Cooldown active (${cooldown}s)`
                              : "Restart process"
                        }
                      >
                        {!isRestarting && <RotateCw className="w-3.5 h-3.5" />}
                        <span>
                          {isRestarting ? "Restarting..." : cooldown > 0 ? `Wait ${cooldown}s` : "Restart"}
                        </span>
                      </ActionButton>

                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={() => void runDiagnostics(proc, false)}
                        title="Run AI Root-Cause Diagnostics & Self-Healing"
                      >
                        <Stethoscope className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                        <span>Diagnose</span>
                      </ActionButton>

                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={() => void fetchLogs(proc, logLines)}
                      >
                        <Terminal className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                        <span>Logs</span>
                      </ActionButton>
                    </div>
                  </div>
                </SurfacePanel>
              );
            })}
          </div>
        ) : (
          <DataTableShell>
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-subtle)]/60 text-[var(--ink-secondary)] border-b border-[var(--border-hairline)]">
                <tr>
                  <th className="px-5 py-3.5 font-medium">PM2 ID / Process</th>
                  <th className="px-5 py-3.5 font-medium">Server host</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium">CPU / Memory</th>
                  <th className="px-5 py-3.5 font-medium">Uptime</th>
                  <th className="px-5 py-3.5 font-medium">Restarts</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] font-mono tabular-nums">
                {filteredAndSortedProcesses.map((proc) => {
                  const crashing = isProcessCrashing(proc);
                  const cooldown = cooldownTimers[proc.id] || 0;
                  const isRestarting = restartingId === proc.id;

                  return (
                    <tr key={proc.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                      <td className="px-5 py-4 min-w-0">
                        <div title={proc.name} className="font-bold text-[var(--ink-primary)] truncate max-w-[200px]">
                          {proc.name}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)]">pm2_id: {proc.pm2Id}</div>
                      </td>
                      <td title={proc.serverName} className="px-5 py-4 text-[var(--ink-secondary)] truncate max-w-[180px]">
                        {proc.serverName}
                      </td>
                      <td className="px-5 py-4">
                        <StatusPill tone={proc.status === "online" && !crashing ? "success" : "danger"}>
                          {crashing ? "crash-loop" : proc.status}
                        </StatusPill>
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-semibold text-[var(--ink-primary)]">{proc.cpu}%</span>{" "}
                        <span className="text-[var(--ink-muted)]">/</span>{" "}
                        <span className="text-[var(--ink-secondary)]">
                          {(proc.memory / 1024 / 1024).toFixed(1)} MB
                        </span>
                      </td>
                      <td className="px-5 py-4 text-[var(--ink-secondary)]">
                        {formatUptime(proc.uptimeMs, proc.status)}
                      </td>
                      <td
                        className="px-5 py-4"
                        title="Cumulative restarts reflect routine deployments and updates."
                      >
                        <span className={crashing ? "text-rose-500 font-bold" : "text-[var(--ink-secondary)]"}>
                          {proc.restarts} deploys
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <ActionButton
                            variant="primary"
                            size="sm"
                            loading={isRestarting}
                            disabled={!proc.allowClientRestart || cooldown > 0}
                            onClick={() => void handleRestart(proc)}
                          >
                            <span>
                              {isRestarting ? "..." : cooldown > 0 ? `${cooldown}s` : "Restart"}
                            </span>
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => void runDiagnostics(proc, false)}
                          >
                            Diagnose
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => void fetchLogs(proc, logLines)}
                          >
                            Logs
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
      </main>

      {/* Live Log Viewer Modal */}
      <FluidModal
        open={Boolean(activeLogProcess)}
        onClose={() => setActiveLogProcess(null)}
        title={
          activeLogProcess ? (
            <span className="inline-flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[var(--accent-signal)]" />
              <span>
                Logs: {activeLogProcess.name} (pm2_id: {activeLogProcess.pm2Id})
              </span>
            </span>
          ) : (
            ""
          )
        }
        subtitle={
          activeLogProcess ? (
            <span className="font-mono tabular-nums">
              Host: {activeLogProcess.serverName} / Showing {displayedLogLines.length} line(s)
            </span>
          ) : undefined
        }
        maxWidthClass="max-w-4xl"
        footer={
          activeLogProcess && (
            <div className="flex items-center justify-between w-full gap-2">
              <span className="text-[11px] font-mono text-[var(--ink-muted)] truncate">
                pm2 logs --nostream --lines {logLines}
              </span>
              <ActionButton variant="secondary" size="sm" onClick={() => setActiveLogProcess(null)}>
                Close
              </ActionButton>
            </div>
          )
        }
      >
        {activeLogProcess && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter log output (e.g. ERROR, WARN, ECONNREFUSED)..."
                  value={logSearchQuery}
                  onChange={(e) => setLogSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-1.5 min-h-9 bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={logLines}
                  onChange={(e) => {
                    const l = Number(e.target.value);
                    setLogLines(l);
                    void fetchLogs(activeLogProcess, l);
                  }}
                  className="px-2.5 min-h-9 bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--ink-primary)] font-mono"
                >
                  <option value={50}>50 lines</option>
                  <option value={100}>100 lines</option>
                  <option value={250}>250 lines</option>
                  <option value={500}>500 lines</option>
                </select>

                <ActionButton variant="secondary" size="sm" onClick={handleCopyLogs}>
                  {copiedLogs ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500 rsl-check-draw" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </ActionButton>

                <ActionButton variant="secondary" size="sm" onClick={handleDownloadLogs}>
                  <Download className="w-3.5 h-3.5" />
                  <span>.log</span>
                </ActionButton>

                <ActionButton
                  variant="secondary"
                  size="sm"
                  loading={isLoadingLogs}
                  onClick={() => void fetchLogs(activeLogProcess, logLines)}
                  title="Refresh Logs"
                >
                  {!isLoadingLogs && <RefreshCw className="w-3.5 h-3.5" />}
                </ActionButton>
              </div>
            </div>

            <div className="bg-zinc-950 rounded-xl p-4 font-mono text-xs border border-[var(--border-hairline)] leading-relaxed space-y-1 max-h-[55dvh] overflow-y-auto select-text">
              {isLoadingLogs ? (
                <div className="text-zinc-400 py-10 text-center flex flex-col items-center gap-2">
                  <IosSpinner size="sm" className="text-zinc-400" />
                  <span>Streaming logs from remote host over SSH...</span>
                </div>
              ) : displayedLogLines.length === 0 ? (
                <div className="text-zinc-500 py-8 text-center">
                  No log lines match your filter.
                </div>
              ) : (
                displayedLogLines.map((line, idx) => (
                  <div key={idx} className={`whitespace-pre-wrap break-all ${getLogLineStyle(line)}`}>
                    {line}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </FluidModal>

      {/* AI Diagnostics & Self-Healing Drawer */}
      <FluidDrawer
        open={Boolean(activeDiagProcess)}
        onClose={() => setActiveDiagProcess(null)}
        title={
          <span className="inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-signal)]" />
            <span>Root-Cause Diagnostics</span>
          </span>
        }
        subtitle={
          activeDiagProcess ? (
            <span className="font-mono">
              {activeDiagProcess.name} (pm2_id: {activeDiagProcess.pm2Id})
            </span>
          ) : undefined
        }
        maxWidthClass="max-w-lg"
        footer={
          <ActionButton variant="secondary" size="sm" onClick={() => setActiveDiagProcess(null)}>
            Close diagnostics
          </ActionButton>
        }
      >
        {activeDiagProcess && (
          <div className="space-y-4">
            {isRunningDiag ? (
              <div className="p-10 text-center space-y-3">
                <IosSpinner size="md" className="text-[var(--accent-signal)] mx-auto" />
                <div className="text-sm font-semibold text-[var(--ink-primary)]">
                  Analyzing process telemetry &amp; stderr tail...
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Inspecting exit codes, memory footprint, and log signatures over SSH.
                </p>
              </div>
            ) : diagResult ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <StatusPill
                      tone={
                        diagResult.diagnostic.severity === "HEALTHY"
                          ? "success"
                          : diagResult.diagnostic.severity === "WARNING"
                            ? "warning"
                            : "danger"
                      }
                    >
                      {diagResult.diagnostic.severity}
                    </StatusPill>
                    <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                      Category: {diagResult.diagnostic.category}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--ink-primary)] pt-1">
                    {diagResult.diagnostic.title}
                  </h3>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                    {diagResult.diagnostic.summary}
                  </p>
                </div>

                {diagResult.diagnostic.extractedError && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      Extracted error signature
                    </span>
                    <pre className="p-3.5 rounded-xl bg-zinc-950 text-rose-300 border border-rose-900/50 font-mono text-xs overflow-x-auto whitespace-pre-wrap">
                      {diagResult.diagnostic.extractedError}
                    </pre>
                  </div>
                )}

                <div className="p-4 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--accent-signal)]">
                    Recommended remediation
                  </span>
                  <p className="text-xs text-[var(--ink-primary)] leading-relaxed">
                    {diagResult.diagnostic.recommendation}
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 flex items-center justify-between gap-3">
                  <div className="text-xs min-w-0">
                    <div className="font-bold text-[var(--ink-primary)]">
                      Autonomous Self-Healing Restart
                    </div>
                    <div className="text-[var(--ink-secondary)] mt-0.5">
                      Executes verified PM2 recovery and opens a support ticket if recovery fails.
                    </div>
                  </div>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    loading={isAutoHealing}
                    disabled={!activeDiagProcess.allowClientRestart}
                    onClick={() => void runDiagnostics(activeDiagProcess, true)}
                  >
                    {!isAutoHealing && <RotateCw className="w-3.5 h-3.5" />}
                    <span>{isAutoHealing ? "Healing..." : "Auto-heal restart"}</span>
                  </ActionButton>
                </div>

                {diagResult.healAttempted && (
                  <div
                    className={`p-3 rounded-xl text-xs font-mono border ${
                      diagResult.healSuccess
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                        : "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {diagResult.healMessage}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
      </FluidDrawer>
    </div>
  );
}
