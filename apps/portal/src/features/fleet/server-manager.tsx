"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Server as ServerIcon,
  Plus,
  RefreshCw,
  Trash2,
  Cpu,
  HardDrive,
  Play,
  Activity,
  Shield,
  Gauge,
  Layers,
  Terminal,
  Search,
  Copy,
  Check,
  Download,
  SlidersHorizontal,
  Stethoscope,
  Sparkles,
  ArrowUpDown,
  Users,
  RotateCw,
  Filter,
  ChevronRight,
  Pencil,
  Globe,
  KeyRound,
  Zap,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { IosSpinner } from "@/components/ui/ios-spinner";
import { ConfirmActionDialog } from "@/components/ui/motion-primitives";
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
  FluidDrawer,
} from "@/components/ui/rsl-kit";
import { NginxSslManager } from "./nginx-ssl-manager";
import { ServerSshTerminal } from "./server-ssh-terminal";
import { ServerFileManager } from "./server-file-manager";
import {
  ServerPackagesPanel,
  OutdatedPackagesSummaryStrip,
  type ServerOutdatedPackagesReport,
} from "./server-packages-panel";

const SERVER_NAME_PRESETS = [
  "RSL Control Plane Host",
  "Production Oracle VM 01",
  "Client Apps Cluster 01",
  "Staging & Beta Host",
  "Background Worker Node",
  "Primary Application Server",
];

export interface SerializedProcess {
  id: string;
  serverId: string;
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

export interface ServerStatsData {
  serverId: string;
  serverName: string;
  host: string;
  port: number;
  username: string;
  status: string;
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
  recentMetrics?: Array<{
    cpuPercent: number;
    memoryUsedMb: number;
    timestamp: number;
  }>;
}

export interface SerializedServer {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  hostFingerprint: string | null;
  status: "online" | "offline" | "unreachable" | "degraded" | "pending";
  lastCheckedAt: number | null;
  errorMessage: string | null;
  createdAt: number;
  processes: SerializedProcess[];
}

export interface ClientOption {
  id: string;
  name: string;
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

export type ServerWorkspaceTab = "pm2" | "nginx" | "terminal" | "files" | "packages";

interface ServerManagerProps {
  initialServers: SerializedServer[];
  clients: ClientOption[];
  initialTab?: ServerWorkspaceTab;
  initialServerId?: string;
}

type ProcessFilterTab = "all" | "online" | "stopped" | "unstable" | "mapped" | "unassigned";
type ProcessSortKey = "pm2Id" | "name" | "status" | "memory" | "cpu" | "restarts" | "uptime";

function formatProcessUptime(uptimeMs: number, status: string): string {
  if (status !== "online" || !uptimeMs || uptimeMs <= 0) return "—";
  const totalSec = Math.floor(uptimeMs / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function isProcessCrashing(proc: { status: string; restarts: number; uptimeMs: number }): boolean {
  const status = String(proc.status || "").toLowerCase();
  if (status === "errored") return true;
  if (status !== "online" && status !== "stopped" && (proc.restarts || 0) >= 3) return true;
  if (status === "online" && proc.uptimeMs > 0 && proc.uptimeMs < 30_000 && (proc.restarts || 0) >= 8) {
    return true;
  }
  return false;
}

function MiniSparkline({
  values,
  colorClass = "stroke-blue-500",
}: {
  values: number[];
  colorClass?: string;
}) {
  if (!values || values.length < 2) return null;
  const max = Math.max(100, ...values);
  const min = 0;
  const width = 96;
  const height = 24;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((Math.min(max, Math.max(min, v)) - min) / (max - min || 1)) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} className="overflow-visible shrink-0 opacity-85">
      <polyline
        fill="none"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={colorClass}
        points={points}
      />
    </svg>
  );
}

export function ServerManager({
  initialServers,
  clients,
  initialTab = "pm2",
  initialServerId,
}: ServerManagerProps) {
  const { showSuccess, showError } = useAlert();
  const [servers, setServers] = useState<SerializedServer[]>(initialServers);
  const [selectedServerId, setSelectedServerId] = useState<string | null>(
    initialServerId && initialServers.some((s) => s.id === initialServerId)
      ? initialServerId
      : initialServers[0]?.id ?? null
  );
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<ServerWorkspaceTab>(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState<ServerWorkspaceTab>(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setActiveWorkspaceTab(initialTab);
  }
  const [fileManagerInitialPath, setFileManagerInitialPath] = useState<string | null>(null);
  const [outdatedPackagesByServer, setOutdatedPackagesByServer] = useState<
    Record<string, ServerOutdatedPackagesReport>
  >({});
  const [scannedPackageServerIds, setScannedPackageServerIds] = useState<Record<string, boolean>>(
    {}
  );
  const [serverSearch, setServerSearch] = useState("");
  const [serverStats, setServerStats] = useState<Record<string, ServerStatsData>>({});
  const [loadingStatsId, setLoadingStatsId] = useState<string | null>(null);
  const [discoveringId, setDiscoveringId] = useState<string | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [autoPollEnabled, setAutoPollEnabled] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const [processFilter, setProcessFilter] = useState<ProcessFilterTab>("all");
  const [processSearch, setProcessSearch] = useState("");
  const [tenantFilter, setTenantFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<ProcessSortKey>("pm2Id");
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [selectedProcessIds, setSelectedProcessIds] = useState<string[]>([]);

  const [restartingProcIds, setRestartingProcIds] = useState<Record<string, boolean>>({});
  const [isBulkRestarting, setIsBulkRestarting] = useState(false);

  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isMappingOpen, setIsMappingOpen] = useState(false);
  const [mappingProcess, setMappingProcess] = useState<SerializedProcess | null>(null);
  const [isBulkMappingOpen, setIsBulkMappingOpen] = useState(false);
  const [pendingDeleteServer, setPendingDeleteServer] = useState<SerializedServer | null>(null);
  const [deletingServer, setDeletingServer] = useState(false);

  const [logsTarget, setLogsTarget] = useState<SerializedProcess | null>(null);
  const [logsContent, setLogsContent] = useState<string>("");
  const [logsLines, setLogsLines] = useState<number>(100);
  const [logsSearch, setLogsSearch] = useState<string>("");
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [autoRefreshLogs, setAutoRefreshLogs] = useState<boolean>(false);

  const [diagTarget, setDiagTarget] = useState<SerializedProcess | null>(null);
  const [diagReport, setDiagReport] = useState<DiagnosticResultPayload | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState<boolean>(false);
  const [isHealing, setIsHealing] = useState<boolean>(false);

  const [formName, setFormName] = useState("");
  const [formHost, setFormHost] = useState("");
  const [formPort, setFormPort] = useState("22");
  const [formUsername, setFormUsername] = useState("ubuntu");
  const [formPrivateKey, setFormPrivateKey] = useState("");
  const [formPassphrase, setFormPassphrase] = useState("");
  const [formFingerprint, setFormFingerprint] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingServer, setEditingServer] = useState<SerializedServer | null>(null);
  const [editName, setEditName] = useState("");
  const [editHost, setEditHost] = useState("");
  const [editPort, setEditPort] = useState("22");
  const [editUsername, setEditUsername] = useState("ubuntu");
  const [editFingerprint, setEditFingerprint] = useState("");
  const [editPrivateKey, setEditPrivateKey] = useState("");
  const [editPassphrase, setEditPassphrase] = useState("");
  const [editError, setEditError] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [inlineRenameServerId, setInlineRenameServerId] = useState<string | null>(null);
  const [inlineRenameValue, setInlineRenameValue] = useState<string>("");
  const [isInlineSaving, setIsInlineSaving] = useState<boolean>(false);

  const [mapClientId, setMapClientId] = useState<string>("");
  const [mapAllowRestart, setMapAllowRestart] = useState(true);
  const [mapCooldown, setMapCooldown] = useState("60");
  const [isSavingMap, setIsSavingMap] = useState(false);

  const selectedServer = useMemo(
    () => servers.find((s) => s.id === selectedServerId) ?? null,
    [servers, selectedServerId]
  );
  const selectedStats = selectedServerId ? serverStats[selectedServerId] : null;
  const selectedPackagesReport = selectedServerId
    ? outdatedPackagesByServer[selectedServerId] ?? null
    : null;
  const isScanningSelectedPackages = Boolean(
    selectedServerId &&
      !outdatedPackagesByServer[selectedServerId] &&
      !scannedPackageServerIds[selectedServerId]
  );

  const handleSelectServer = useCallback((id: string | null) => {
    setSelectedServerId(id);
    setSelectedProcessIds([]);
  }, []);

  const switchWorkspaceTab = useCallback((tab: ServerWorkspaceTab, targetPath?: string) => {
    if (targetPath !== undefined) {
      setFileManagerInitialPath(targetPath);
    } else if (tab !== "files") {
      setFileManagerInitialPath(null);
    }
    setActiveWorkspaceTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (tab === "pm2") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", tab);
      }
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  useEffect(() => {
    if (!selectedServerId) return;
    if (outdatedPackagesByServer[selectedServerId] || scannedPackageServerIds[selectedServerId]) {
      return;
    }
    let cancelled = false;
    fetch(`/api/v1/admin/servers/${selectedServerId}/packages`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.report) {
          setOutdatedPackagesByServer((prev) => ({
            ...prev,
            [selectedServerId]: data.report,
          }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setScannedPackageServerIds((prev) => ({ ...prev, [selectedServerId]: true }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedServerId, outdatedPackagesByServer, scannedPackageServerIds]);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 1800);
  };

  const fetchStats = useCallback(async (serverId: string, force = false) => {
    if (!serverId) return;
    setLoadingStatsId(serverId);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/stats`, {
        method: force ? "POST" : "GET",
      });
      if (res.ok) {
        const data = await res.json();
        if (data.stats) {
          setServerStats((prev) => ({ ...prev, [serverId]: data.stats }));
        }
      }
    } catch (err) {
      console.error("Failed to load server stats:", err);
    } finally {
      setLoadingStatsId((prev) => (prev === serverId ? null : prev));
    }
  }, []);

  useEffect(() => {
    servers.forEach((srv) => {
      if (!serverStats[srv.id]) {
        fetch(`/api/v1/admin/servers/${srv.id}/stats`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.stats) {
              setServerStats((prev) => ({ ...prev, [srv.id]: data.stats }));
            }
          })
          .catch(() => {});
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [servers.length]);

  useEffect(() => {
    if (!autoPollEnabled || !selectedServerId) return;
    const interval = setInterval(() => {
      void fetchStats(selectedServerId, true);
    }, 30_000);
    return () => clearInterval(interval);
  }, [autoPollEnabled, selectedServerId, fetchStats]);

  const fetchProcessLogs = useCallback(
    async (proc: SerializedProcess, linesCount: number) => {
      setIsLoadingLogs(true);
      try {
        const res = await fetch(
          `/api/v1/admin/servers/processes/${proc.id}/logs?lines=${linesCount}`
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to fetch process logs");
        }
        setLogsContent(data.logs || "No log output returned by PM2.");
      } catch (err: any) {
        setLogsContent(`[Error loading logs]: ${err.message}`);
      } finally {
        setIsLoadingLogs(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!logsTarget || !autoRefreshLogs) return;
    const timer = setInterval(() => {
      void fetchProcessLogs(logsTarget, logsLines);
    }, 5000);
    return () => clearInterval(timer);
  }, [logsTarget, autoRefreshLogs, logsLines, fetchProcessLogs]);

  const fleetSummary = useMemo(() => {
    const totalServers = servers.length;
    const onlineServers = servers.filter((s) => s.status === "online").length;
    const allProcs = servers.flatMap((s) => s.processes);
    const totalProcs = allProcs.length;
    const onlineProcs = allProcs.filter((p) => p.status === "online").length;
    const stoppedProcs = totalProcs - onlineProcs;
    const mappedProcs = allProcs.filter((p) => Boolean(p.clientId)).length;
    const totalMemMb = Math.round(
      allProcs.reduce((acc, p) => acc + (p.memory || 0), 0) / (1024 * 1024)
    );
    return {
      totalServers,
      onlineServers,
      totalProcs,
      onlineProcs,
      stoppedProcs,
      mappedProcs,
      unassignedProcs: totalProcs - mappedProcs,
      totalMemMb,
    };
  }, [servers]);

  const filteredServers = useMemo(() => {
    const q = serverSearch.trim().toLowerCase();
    if (!q) return servers;
    return servers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.host.toLowerCase().includes(q) ||
        s.processes.some((p) => p.name.toLowerCase().includes(q))
    );
  }, [servers, serverSearch]);

  const serverProcessCounts = useMemo(() => {
    const list = selectedServer?.processes ?? [];
    return {
      all: list.length,
      online: list.filter((p) => p.status === "online").length,
      stopped: list.filter((p) => p.status !== "online").length,
      unstable: list.filter((p) => isProcessCrashing(p)).length,
      mapped: list.filter((p) => Boolean(p.clientId)).length,
      unassigned: list.filter((p) => !p.clientId).length,
    };
  }, [selectedServer]);

  const displayedProcesses = useMemo(() => {
    if (!selectedServer) return [];
    let list = [...selectedServer.processes];

    if (processFilter === "online") {
      list = list.filter((p) => p.status === "online");
    } else if (processFilter === "stopped") {
      list = list.filter((p) => p.status !== "online");
    } else if (processFilter === "unstable") {
      list = list.filter((p) => isProcessCrashing(p));
    } else if (processFilter === "mapped") {
      list = list.filter((p) => Boolean(p.clientId));
    } else if (processFilter === "unassigned") {
      list = list.filter((p) => !p.clientId);
    }

    if (tenantFilter !== "all") {
      if (tenantFilter === "__unassigned__") {
        list = list.filter((p) => !p.clientId);
      } else {
        list = list.filter((p) => p.clientId === tenantFilter);
      }
    }

    const q = processSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => {
        const clientName = clients.find((c) => c.id === p.clientId)?.name?.toLowerCase() ?? "";
        return (
          p.name.toLowerCase().includes(q) ||
          String(p.pm2Id).includes(q) ||
          clientName.includes(q)
        );
      });
    }

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "pm2Id":
          cmp = a.pm2Id - b.pm2Id;
          break;
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "status":
          cmp = a.status.localeCompare(b.status);
          break;
        case "memory":
          cmp = (a.memory || 0) - (b.memory || 0);
          break;
        case "cpu":
          cmp = (a.cpu || 0) - (b.cpu || 0);
          break;
        case "restarts":
          cmp = (a.restarts || 0) - (b.restarts || 0);
          break;
        case "uptime":
          cmp = (a.uptimeMs || 0) - (b.uptimeMs || 0);
          break;
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [selectedServer, processFilter, tenantFilter, processSearch, sortKey, sortAsc, clients]);

  const toggleSort = (key: ProcessSortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === "pm2Id" || key === "name");
    }
  };

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/v1/admin/servers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName,
          host: formHost,
          port: Number(formPort),
          username: formUsername,
          privateKey: formPrivateKey,
          keyPassphrase: formPassphrase || undefined,
          hostFingerprint: formFingerprint || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to register server");
      }

      const newServer: SerializedServer = {
        id: data.server.id,
        name: data.server.name,
        host: data.server.host,
        port: data.server.port,
        username: data.server.username,
        hostFingerprint: data.server.hostFingerprint,
        status: data.server.status,
        lastCheckedAt: data.server.lastCheckedAt
          ? new Date(data.server.lastCheckedAt).getTime()
          : null,
        errorMessage: null,
        createdAt: Date.now(),
        processes: [],
      };

      setServers((prev) => [...prev, newServer]);
      setSelectedServerId(newServer.id);
      setIsRegisterOpen(false);
      showSuccess(
        "Server Registered in Fleet Vault",
        `Server '${data.server.name}' (${data.server.host}:${data.server.port}) is securely registered. Private key is encrypted at rest using AES-256-GCM.`,
        [
          { label: "Server Name", value: data.server.name },
          { label: "Host Address", value: `${data.server.host}:${data.server.port}`, copyable: true },
          { label: "SSH Username", value: data.server.username },
          { label: "Encryption", value: "AES-256-GCM at rest" },
        ]
      );
      resetRegisterForm();
    } catch (err: any) {
      setFormError(err.message);
      showError("Server Registration Failed", err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function resetRegisterForm() {
    setFormName("");
    setFormHost("");
    setFormPort("22");
    setFormUsername("ubuntu");
    setFormPrivateKey("");
    setFormPassphrase("");
    setFormFingerprint("");
    setFormError("");
  }

  function openEditServerModal(srv: SerializedServer) {
    setEditingServer(srv);
    setEditName(srv.name);
    setEditHost(srv.host);
    setEditPort(String(srv.port || 22));
    setEditUsername(srv.username || "ubuntu");
    setEditFingerprint(srv.hostFingerprint || "");
    setEditPrivateKey("");
    setEditPassphrase("");
    setEditError("");
  }

  async function handleUpdateServer(e: React.FormEvent) {
    e.preventDefault();
    if (!editingServer) return;
    setEditError("");
    setIsSavingEdit(true);

    try {
      const payload: Record<string, any> = {
        name: editName.trim(),
        host: editHost.trim(),
        port: Number(editPort) || 22,
        username: editUsername.trim() || "ubuntu",
        hostFingerprint: editFingerprint.trim() || null,
      };
      if (editPrivateKey.trim()) {
        payload.privateKey = editPrivateKey.trim();
        if (editPassphrase.trim()) {
          payload.passphrase = editPassphrase.trim();
        }
      }

      const res = await fetch(`/api/v1/admin/servers/${editingServer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update server details");
      }

      const updatedSrv = data.server;
      setServers((prev) =>
        prev.map((s) =>
          s.id === editingServer.id
            ? {
                ...s,
                name: updatedSrv?.name ?? editName.trim(),
                host: updatedSrv?.host ?? editHost.trim(),
                port: updatedSrv?.port ?? (Number(editPort) || 22),
                username: updatedSrv?.username ?? (editUsername.trim() || "ubuntu"),
                hostFingerprint:
                  updatedSrv?.hostFingerprint !== undefined
                    ? updatedSrv.hostFingerprint
                    : editFingerprint.trim() || null,
              }
            : s
        )
      );

      setServerStats((prev) => {
        if (!prev[editingServer.id]) return prev;
        return {
          ...prev,
          [editingServer.id]: {
            ...prev[editingServer.id],
            serverName: updatedSrv?.name ?? editName.trim(),
            host: updatedSrv?.host ?? editHost.trim(),
            port: updatedSrv?.port ?? (Number(editPort) || 22),
            username: updatedSrv?.username ?? (editUsername.trim() || "ubuntu"),
          },
        };
      });

      setEditingServer(null);
      showSuccess(
        "Server Updated",
        `Server '${updatedSrv?.name ?? editName.trim()}' configuration has been updated.`,
        [
          { label: "Server Name", value: updatedSrv?.name ?? editName.trim() },
          {
            label: "Endpoint",
            value: `${updatedSrv?.username ?? editUsername.trim()}@${updatedSrv?.host ?? editHost.trim()}:${updatedSrv?.port ?? editPort}`,
          },
        ]
      );
    } catch (err: any) {
      setEditError(err.message);
      showError("Update Server Failed", err.message);
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleInlineRename(serverId: string, newName: string) {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setIsInlineSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to rename server");
      }

      setServers((prev) =>
        prev.map((s) => (s.id === serverId ? { ...s, name: trimmed } : s))
      );
      setServerStats((prev) => {
        if (!prev[serverId]) return prev;
        return {
          ...prev,
          [serverId]: {
            ...prev[serverId],
            serverName: trimmed,
          },
        };
      });
      setInlineRenameServerId(null);
      showSuccess("Server Renamed", `Server name updated to '${trimmed}'.`);
    } catch (err: any) {
      showError("Rename Failed", err.message);
    } finally {
      setIsInlineSaving(false);
    }
  }

  async function handleDiscover(serverId: string, silent = false) {
    setDiscoveringId(serverId);
    const targetServer = servers.find((s) => s.id === serverId);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/discover`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to discover PM2 processes");
      }

      const mappedProcesses: SerializedProcess[] = (data.processes || []).map((p: any) => ({
        id: p.id,
        serverId: p.serverId,
        pm2Id: p.pm2Id,
        name: p.name,
        clientId: p.clientId,
        allowClientRestart: p.allowClientRestart,
        restartCooldownSec: p.restartCooldownSec,
        status: p.status,
        cpu: p.cpu,
        memory: p.memory,
        restarts: p.restarts,
        uptimeMs: p.uptimeMs,
        lastDiscoveredAt: Date.now(),
      }));

      setServers((prev) =>
        prev.map((s) =>
          s.id === serverId
            ? { ...s, status: "online", lastCheckedAt: Date.now(), processes: mappedProcesses }
            : s
        )
      );

      void fetchStats(serverId, true);

      if (!silent) {
        showSuccess(
          "PM2 Discovery Complete",
          `Scanned ${targetServer?.name || "Server"}. Synced ${mappedProcesses.length} active PM2 process(es) and pruned any stale entries.`,
          [
            { label: "Server", value: targetServer?.name || "Server" },
            { label: "Processes Synced", value: `${mappedProcesses.length} processes` },
            { label: "Server Status", value: "Online" },
          ]
        );
      }
    } catch (err: any) {
      if (!silent) {
        showError("PM2 Discovery Failed", err.message, [{ label: "Server ID", value: serverId }]);
      }
    } finally {
      setDiscoveringId(null);
    }
  }

  async function handleSyncEntireFleet() {
    if (servers.length === 0) return;
    setIsSyncingAll(true);
    try {
      await Promise.all(
        servers.map(async (srv) => {
          await handleDiscover(srv.id, true);
        })
      );
      showSuccess(
        "Fleet Sync Complete",
        `Refreshed PM2 process tables and procfs telemetry across all ${servers.length} registered servers.`
      );
    } catch (err: any) {
      showError("Fleet Sync Error", err.message);
    } finally {
      setIsSyncingAll(false);
    }
  }

  async function executeDeleteServer() {
    if (!pendingDeleteServer) return;
    const targetServer = pendingDeleteServer;
    setDeletingServer(true);

    try {
      const res = await fetch(`/api/v1/admin/servers/${targetServer.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete server");
      }

      setServers((prev) => prev.filter((s) => s.id !== targetServer.id));
      if (selectedServerId === targetServer.id) {
        setSelectedServerId(servers.find((s) => s.id !== targetServer.id)?.id ?? null);
      }
      setPendingDeleteServer(null);
      showSuccess(
        "Server Removed",
        `Server '${targetServer.name}' was removed from the fleet.`
      );
    } catch (err: any) {
      showError("Delete Server Failed", err.message);
    } finally {
      setDeletingServer(false);
    }
  }

  async function handleRestartProcess(proc: SerializedProcess, silent = false) {
    setRestartingProcIds((prev) => ({ ...prev, [proc.id]: true }));
    try {
      const res = await fetch(`/api/v1/admin/servers/processes/${proc.id}/restart`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to restart process");
      }

      setServers((prev) =>
        prev.map((s) =>
          s.id === proc.serverId
            ? {
                ...s,
                processes: s.processes.map((p) =>
                  p.id === proc.id
                    ? { ...p, status: "online", restarts: (p.restarts || 0) + 1 }
                    : p
                ),
              }
            : s
        )
      );

      if (!silent) {
        showSuccess(
          proc.status === "online" ? "Process Restarted" : "Process Started",
          `Executed 'pm2 restart ${proc.pm2Id}' for '${proc.name}'. Refreshing live PM2 state...`,
          [
            { label: "Process", value: `${proc.name} (pm2_id: ${proc.pm2Id})` },
            { label: "Status", value: "Online" },
          ]
        );
        void handleDiscover(proc.serverId, true);
      }
    } catch (err: any) {
      if (!silent) {
        showError("Process Action Failed", err.message);
      }
      throw err;
    } finally {
      setRestartingProcIds((prev) => ({ ...prev, [proc.id]: false }));
    }
  }

  async function handleBulkRestart(targetProcs: SerializedProcess[]) {
    if (targetProcs.length === 0 || !selectedServer) return;
    setIsBulkRestarting(true);
    let succeeded = 0;
    let failed = 0;

    for (const proc of targetProcs) {
      try {
        await handleRestartProcess(proc, true);
        succeeded++;
      } catch {
        failed++;
      }
    }

    await handleDiscover(selectedServer.id, true);
    setIsBulkRestarting(false);
    setSelectedProcessIds([]);

    if (failed === 0) {
      showSuccess(
        "Batch Restart Complete",
        `Successfully restarted ${succeeded} PM2 process(es) on ${selectedServer.name}.`
      );
    } else {
      showError(
        "Batch Restart Partially Completed",
        `Restarted ${succeeded} process(es), ${failed} failed (check cooldown or SSH status).`
      );
    }
  }

  async function handleQuickAssignTenant(proc: SerializedProcess, newClientId: string) {
    const resolvedClientId = newClientId || null;
    try {
      const res = await fetch(`/api/v1/admin/servers/processes/${proc.id}/map`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: resolvedClientId,
          allowClientRestart: proc.allowClientRestart,
          restartCooldownSec: proc.restartCooldownSec || 60,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to assign tenant");
      }

      setServers((prev) =>
        prev.map((s) => ({
          ...s,
          processes: s.processes.map((p) =>
            p.id === proc.id ? { ...p, clientId: resolvedClientId } : p
          ),
        }))
      );
    } catch (err: any) {
      showError("Tenant Mapping Failed", err.message);
    }
  }

  async function handleSaveMapping(e: React.FormEvent) {
    e.preventDefault();
    if (!mappingProcess) return;
    setIsSavingMap(true);

    try {
      const res = await fetch(`/api/v1/admin/servers/processes/${mappingProcess.id}/map`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: mapClientId || null,
          allowClientRestart: mapAllowRestart,
          restartCooldownSec: Number(mapCooldown) || 60,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to map process");
      }

      setServers((prev) =>
        prev.map((s) => ({
          ...s,
          processes: s.processes.map((p) =>
            p.id === mappingProcess.id
              ? {
                  ...p,
                  clientId: mapClientId || null,
                  allowClientRestart: mapAllowRestart,
                  restartCooldownSec: Number(mapCooldown) || 60,
                }
              : p
          ),
        }))
      );

      const targetClient = clients.find((c) => c.id === mapClientId);
      showSuccess(
        "Process Mapping Updated",
        `PM2 process '${mappingProcess.name}' (ID: ${mappingProcess.pm2Id}) configuration saved.`,
        [
          { label: "Process Name", value: mappingProcess.name },
          { label: "PM2 Process ID", value: String(mappingProcess.pm2Id) },
          { label: "Mapped Client", value: targetClient?.name || "Unassigned" },
          {
            label: "Client Restart",
            value: mapAllowRestart ? `Allowed (Cooldown: ${mapCooldown}s)` : "Disabled",
          },
        ]
      );

      setIsMappingOpen(false);
      setMappingProcess(null);
    } catch (err: any) {
      showError("Process Mapping Failed", err.message);
    } finally {
      setIsSavingMap(false);
    }
  }

  async function handleSaveBulkMapping(e: React.FormEvent) {
    e.preventDefault();
    if (selectedProcessIds.length === 0) return;
    setIsSavingMap(true);

    try {
      await Promise.all(
        selectedProcessIds.map((procId) =>
          fetch(`/api/v1/admin/servers/processes/${procId}/map`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clientId: mapClientId || null,
              allowClientRestart: mapAllowRestart,
              restartCooldownSec: Number(mapCooldown) || 60,
            }),
          })
        )
      );

      const idSet = new Set(selectedProcessIds);
      setServers((prev) =>
        prev.map((s) => ({
          ...s,
          processes: s.processes.map((p) =>
            idSet.has(p.id)
              ? {
                  ...p,
                  clientId: mapClientId || null,
                  allowClientRestart: mapAllowRestart,
                  restartCooldownSec: Number(mapCooldown) || 60,
                }
              : p
          ),
        }))
      );

      const targetClient = clients.find((c) => c.id === mapClientId);
      showSuccess(
        "Bulk Tenant Mapping Complete",
        `Assigned ${selectedProcessIds.length} PM2 processes to ${targetClient?.name || "Unassigned"}.`
      );
      setIsBulkMappingOpen(false);
      setSelectedProcessIds([]);
    } catch (err: any) {
      showError("Bulk Mapping Failed", err.message);
    } finally {
      setIsSavingMap(false);
    }
  }

  function openLogsDrawer(proc: SerializedProcess) {
    setLogsTarget(proc);
    setLogsContent("");
    setLogsSearch("");
    void fetchProcessLogs(proc, logsLines);
  }

  async function runDiagnostics(proc: SerializedProcess, autoHeal = false) {
    setDiagTarget(proc);
    if (autoHeal) {
      setIsHealing(true);
    } else {
      setIsDiagnosing(true);
      setDiagReport(null);
    }

    try {
      const res = await fetch(`/api/v1/admin/servers/processes/${proc.id}/diagnose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoHeal }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Diagnostics failed");
      }
      setDiagReport(data);
      if (autoHeal && data.healSuccess) {
        void handleDiscover(proc.serverId, true);
      }
    } catch (err: any) {
      showError("Diagnostics Error", err.message);
    } finally {
      setIsDiagnosing(false);
      setIsHealing(false);
    }
  }

  function getStatusPill(status: string) {
    switch (status) {
      case "online":
        return <StatusPill tone="success">Online</StatusPill>;
      case "degraded":
        return <StatusPill tone="warning">Degraded</StatusPill>;
      case "unreachable":
      case "errored":
        return <StatusPill tone="danger">Unreachable</StatusPill>;
      default:
        return <StatusPill tone="neutral">{status}</StatusPill>;
    }
  }

  const filteredLogLines = useMemo(() => {
    if (!logsContent) return [];
    const lines = logsContent.split("\n");
    const q = logsSearch.trim().toLowerCase();
    if (!q) return lines;
    return lines.filter((line) => line.toLowerCase().includes(q));
  }, [logsContent, logsSearch]);

  const allDisplayedSelected =
    displayedProcesses.length > 0 &&
    displayedProcesses.every((p) => selectedProcessIds.includes(p.id));

  const toggleSelectAllDisplayed = () => {
    if (allDisplayedSelected) {
      const displayedSet = new Set(displayedProcesses.map((p) => p.id));
      setSelectedProcessIds((prev) => prev.filter((id) => !displayedSet.has(id)));
    } else {
      const merged = new Set([...selectedProcessIds, ...displayedProcesses.map((p) => p.id)]);
      setSelectedProcessIds(Array.from(merged));
    }
  };

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 space-y-5">
        <PageHeader
          title="Fleet Operations & PM2 Control Suite"
          subtitle="Real-time procfs telemetry, multi-tenant PM2 process orchestration, live log streaming & autonomous diagnostics."
          meta={<StatusPill tone="info">AES-256-GCM SSH Vault</StatusPill>}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                variant={autoPollEnabled ? "primary" : "secondary"}
                onClick={() => setAutoPollEnabled(!autoPollEnabled)}
                title="Automatically poll live server stats every 30 seconds"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    autoPollEnabled ? "bg-emerald-300" : "bg-[var(--ink-muted)]"
                  }`}
                />
                <span>Auto-Poll {autoPollEnabled ? "ON (30s)" : "OFF"}</span>
              </ActionButton>

              <ActionButton
                variant="secondary"
                onClick={handleSyncEntireFleet}
                disabled={isSyncingAll || servers.length === 0}
                loading={isSyncingAll}
              >
                {!isSyncingAll && <RefreshCw className="w-3.5 h-3.5" />}
                <span>{isSyncingAll ? "Syncing Fleet..." : "Sync All Hosts"}</span>
              </ActionButton>

              <ActionButton
                variant="primary"
                onClick={() => setIsRegisterOpen(true)}
              >
                <Plus className="w-4 h-4" />
                <span>Register Server</span>
              </ActionButton>
            </div>
          }
        />

        <MetricStrip columns={4}>
          <MetricItem
            label="Fleet Hosts"
            value={`${fleetSummary.onlineServers} / ${fleetSummary.totalServers}`}
            tone={fleetSummary.onlineServers === fleetSummary.totalServers ? "success" : "warning"}
            hint="Registered SSH nodes online"
          />
          <MetricItem
            label="PM2 Processes"
            value={`${fleetSummary.onlineProcs} up`}
            tone={fleetSummary.stoppedProcs > 0 ? "danger" : "success"}
            hint={
              fleetSummary.stoppedProcs > 0
                ? `${fleetSummary.stoppedProcs} stopped or errored`
                : "All workers healthy"
            }
          />
          <MetricItem
            label="Tenant Mapped"
            value={`${fleetSummary.mappedProcs} / ${fleetSummary.totalProcs}`}
            tone="accent"
            hint={`${fleetSummary.unassignedProcs} unassigned`}
          />
          <MetricItem
            label="PM2 Memory Footprint"
            value={`${(fleetSummary.totalMemMb / 1024).toFixed(2)} GB`}
            hint="Aggregated across all hosts"
          />
        </MetricStrip>

        {servers.length > 0 && (
          <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {servers.map((srv) => {
              const isSelected = srv.id === selectedServerId;
              const onlineCount = srv.processes.filter((p) => p.status === "online").length;
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => setSelectedServerId(srv.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs font-mono shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[var(--accent-signal)] text-white border-[var(--accent-signal)] shadow-xs"
                      : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-primary)]"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      srv.status === "online" ? "bg-emerald-400" : "bg-rose-400"
                    }`}
                  />
                  <span className="font-bold">{srv.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] tabular-nums ${
                      isSelected ? "bg-white/20 text-white" : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    {onlineCount}/{srv.processes.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-col lg:flex-row items-start gap-6">
          {/* LEFT RAIL: Sticky Registered Servers Panel */}
          <aside className="w-full lg:w-80 xl:w-96 shrink-0 lg:sticky lg:top-[7.5rem] lg:max-h-[calc(100dvh-8.5rem)] flex flex-col rsl-surface-card overflow-hidden">
            <div className="p-4 border-b border-[var(--border-hairline)] space-y-3 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Registered Servers ({servers.length})
                </span>
                <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                  {fleetSummary.onlineServers} Active
                </span>
              </div>

              {servers.length > 1 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={serverSearch}
                    onChange={(e) => setServerSearch(e.target.value)}
                    placeholder="Filter servers or processes..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-signal)] font-mono"
                  />
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto scroll-contain p-3 space-y-2.5 max-h-[380px] lg:max-h-none">
              {filteredServers.length === 0 ? (
                <div className="p-6 text-center text-[var(--ink-muted)]">
                  <ServerIcon className="w-7 h-7 mx-auto mb-2 opacity-40" />
                  <p className="text-xs">No matching servers found.</p>
                </div>
              ) : (
                filteredServers.map((s) => {
                  const isSelected = selectedServerId === s.id;
                  const st = serverStats[s.id];
                  const onlineCount = s.processes.filter((p) => p.status === "online").length;
                  const stoppedCount = s.processes.length - onlineCount;

                  return (
                    <div
                      key={s.id}
                      onClick={() => handleSelectServer(s.id)}
                      className={`group rounded-xl p-3.5 border transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[var(--accent-signal-soft)] border-[var(--accent-signal)] ring-1 ring-[var(--accent-signal-ring)]"
                          : "bg-[var(--bg-subtle)]/40 border-[var(--border-hairline)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3
                              className="font-semibold text-sm text-[var(--ink-primary)] truncate"
                              title={s.name}
                            >
                              {s.name}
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
                            {s.username}@{s.host}:{s.port}
                          </p>
                        </div>
                        {getStatusPill(s.status)}
                      </div>

                      {st && (
                        <div className="mt-3 grid grid-cols-3 gap-2 pt-2.5 border-t border-[var(--border-hairline)] text-[11px] font-mono tabular-nums">
                          <div>
                            <div className="flex justify-between text-[var(--ink-muted)] mb-1">
                              <span>CPU</span>
                              <span
                                className={
                                  st.cpuUsagePercent > 80
                                    ? "text-rose-500 font-bold"
                                    : "text-[var(--ink-primary)] font-semibold"
                                }
                              >
                                {st.cpuUsagePercent}%
                              </span>
                            </div>
                            <div className="h-1 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  st.cpuUsagePercent > 85
                                    ? "bg-rose-500"
                                    : st.cpuUsagePercent > 70
                                      ? "bg-amber-500"
                                      : "bg-[var(--accent-signal)]"
                                }`}
                                style={{ width: `${Math.max(3, st.cpuUsagePercent)}%` }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-[var(--ink-muted)] mb-1">
                              <span>RAM</span>
                              <span className="text-[var(--ink-primary)] font-semibold">
                                {st.memoryUsagePercent}%
                              </span>
                            </div>
                            <div className="h-1 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  st.memoryUsagePercent > 85
                                    ? "bg-rose-500"
                                    : st.memoryUsagePercent > 70
                                      ? "bg-amber-500"
                                      : "bg-[var(--accent-signal)]"
                                }`}
                                style={{ width: `${Math.max(3, st.memoryUsagePercent)}%` }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-[var(--ink-muted)] mb-1">
                              <span>DISK</span>
                              <span
                                className={
                                  st.diskUsagePercent > 80
                                    ? "text-amber-500 font-bold"
                                    : "text-[var(--ink-primary)] font-semibold"
                                }
                              >
                                {st.diskUsagePercent}%
                              </span>
                            </div>
                            <div className="h-1 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  st.diskUsagePercent > 90
                                    ? "bg-rose-500"
                                    : st.diskUsagePercent > 75
                                      ? "bg-amber-500"
                                      : "bg-emerald-500"
                                }`}
                                style={{ width: `${Math.max(3, st.diskUsagePercent)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] font-mono">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {onlineCount} online
                          </span>
                          {stoppedCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-500 font-semibold text-[10px]">
                              {stoppedCount} stopped
                            </span>
                          )}
                          {outdatedPackagesByServer[s.id]?.totalCount > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded font-semibold text-[10px] inline-flex items-center gap-1 ${
                                outdatedPackagesByServer[s.id]!.securityCount > 0
                                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                  : "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]"
                              }`}
                              title={`${outdatedPackagesByServer[s.id]!.totalCount} outdated packages (${outdatedPackagesByServer[s.id]!.securityCount} security)`}
                            >
                              {outdatedPackagesByServer[s.id]!.totalCount} upd
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditServerModal(s);
                            }}
                            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--accent-signal)] transition-colors cursor-pointer"
                            title="Edit Server Name & Options"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDiscover(s.id);
                            }}
                            disabled={discoveringId === s.id}
                            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--accent-signal)] transition-colors cursor-pointer"
                            title="Discover PM2 Processes & Poll Stats"
                          >
                            {discoveringId === s.id ? (
                              <IosSpinner size="xs" className="text-[var(--accent-signal)]" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDeleteServer(s);
                            }}
                            className="p-1.5 rounded-lg hover:bg-rose-500/10 text-[var(--ink-muted)] hover:text-rose-500 transition-colors cursor-pointer"
                            title="Remove Server from Fleet"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* RIGHT WORKSPACE: Selected Server Telemetry + PM2 Suite */}
          <section className="flex-1 min-w-0 w-full space-y-5">
            {selectedServer ? (
              <>
                <SurfacePanel
                  title={
                    <div className="flex flex-wrap items-center gap-2.5">
                      {inlineRenameServerId === selectedServer.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={inlineRenameValue}
                            onChange={(e) => setInlineRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                void handleInlineRename(selectedServer.id, inlineRenameValue);
                              } else if (e.key === "Escape") {
                                setInlineRenameServerId(null);
                              }
                            }}
                            autoFocus
                            placeholder="Enter server name..."
                            className="px-3 py-1 text-sm font-bold rounded-lg border border-[var(--accent-signal)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                          />
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                setInlineRenameValue(e.target.value);
                              }
                            }}
                            className="px-2 py-1 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                          >
                            <option value="">Quick Name Options...</option>
                            {SERVER_NAME_PRESETS.map((preset) => (
                              <option key={preset} value={preset}>
                                {preset}
                              </option>
                            ))}
                          </select>
                          <ActionButton
                            variant="primary"
                            size="sm"
                            disabled={isInlineSaving || !inlineRenameValue.trim()}
                            loading={isInlineSaving}
                            onClick={() =>
                              void handleInlineRename(selectedServer.id, inlineRenameValue)
                            }
                          >
                            {isInlineSaving ? "Saving..." : "Save"}
                          </ActionButton>
                          <ActionButton
                            variant="ghost"
                            size="sm"
                            onClick={() => setInlineRenameServerId(null)}
                          >
                            Cancel
                          </ActionButton>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-bold">{selectedServer.name}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setInlineRenameServerId(selectedServer.id);
                              setInlineRenameValue(selectedServer.name);
                            }}
                            className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--accent-signal)] transition-colors cursor-pointer"
                            title="Quick Edit Server Name"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      {getStatusPill(selectedServer.status)}
                      <StatusPill tone="info">Zero-Load Procfs</StatusPill>
                    </div>
                  }
                  subtitle={
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono mt-1">
                      <span>
                        Host: <strong className="text-[var(--ink-primary)]">{selectedServer.host}</strong>
                      </span>
                      <span>Port: {selectedServer.port}</span>
                      <span>User: {selectedServer.username}</span>
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            `ssh -p ${selectedServer.port} ${selectedServer.username}@${selectedServer.host}`,
                            `ssh-${selectedServer.id}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[11px] text-[var(--ink-secondary)] transition-colors cursor-pointer"
                        title="Copy SSH command"
                      >
                        {copiedText === `ssh-${selectedServer.id}` ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" /> Copied SSH
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy SSH
                          </>
                        )}
                      </button>
                    </div>
                  }
                  headerActions={
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedStats?.collectedAt && (
                        <span className="text-[11px] font-mono text-[var(--ink-muted)] mr-1">
                          Polled{" "}
                          {Math.max(1, Math.round((Date.now() - selectedStats.collectedAt) / 1000))}s
                          ago
                        </span>
                      )}

                      <ActionButton
                        variant={activeWorkspaceTab === "terminal" ? "primary" : "secondary"}
                        size="sm"
                        onClick={() => switchWorkspaceTab("terminal")}
                        title="Open Interactive SSH Terminal"
                      >
                        <Terminal className="w-3.5 h-3.5" />
                        <span>SSH</span>
                      </ActionButton>

                      <ActionButton
                        variant={activeWorkspaceTab === "files" ? "primary" : "secondary"}
                        size="sm"
                        onClick={() => switchWorkspaceTab("files")}
                        title="Open SFTP File Manager & .env Studio"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                        <span>Files &amp; .env</span>
                      </ActionButton>

                      <ActionButton
                        variant={activeWorkspaceTab === "nginx" ? "primary" : "secondary"}
                        size="sm"
                        onClick={() => switchWorkspaceTab("nginx")}
                        title="Visual Nginx Domain Linker & Direct Certbot SSL"
                      >
                        <Globe className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                        <span>Nginx &amp; SSL</span>
                      </ActionButton>

                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditServerModal(selectedServer)}
                        title="Edit Server Name, Host & SSH Options"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </ActionButton>

                      {serverProcessCounts.stopped > 0 && (
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          disabled={isBulkRestarting}
                          loading={isBulkRestarting}
                          onClick={() =>
                            handleBulkRestart(
                              selectedServer.processes.filter((p) => p.status !== "online")
                            )
                          }
                        >
                          {!isBulkRestarting && <Play className="w-3.5 h-3.5 text-amber-500" />}
                          <span>Start Stopped ({serverProcessCounts.stopped})</span>
                        </ActionButton>
                      )}

                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={() => handleDiscover(selectedServer.id)}
                        disabled={discoveringId === selectedServer.id}
                        loading={discoveringId === selectedServer.id}
                      >
                        {discoveringId !== selectedServer.id && <RefreshCw className="w-3.5 h-3.5" />}
                        <span>{discoveringId === selectedServer.id ? "Discovering..." : "Discover PM2"}</span>
                      </ActionButton>

                      <ActionButton
                        variant="primary"
                        size="sm"
                        onClick={() => fetchStats(selectedServer.id, true)}
                        disabled={loadingStatsId === selectedServer.id}
                        loading={loadingStatsId === selectedServer.id}
                      >
                        {loadingStatsId !== selectedServer.id && <Activity className="w-3.5 h-3.5" />}
                        <span>{loadingStatsId === selectedServer.id ? "Probing..." : "Poll Stats"}</span>
                      </ActionButton>
                    </div>
                  }
                >
                  <div className="space-y-4">
                    {selectedServer.errorMessage && (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-mono">
                        {selectedServer.errorMessage}
                      </div>
                    )}

                    {selectedStats ? (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-300">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="inline-flex items-center gap-2 font-semibold text-zinc-100">
                              <Terminal className="w-4 h-4 text-blue-400 shrink-0" />
                              {selectedStats.osPrettyName || "Ubuntu Linux"}
                            </span>
                            <span className="text-zinc-400">Kernel {selectedStats.kernelVersion}</span>
                            <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 text-[11px]">
                              {selectedStats.architecture}
                            </span>
                            {selectedServer.hostFingerprint && (
                              <span className="hidden sm:inline-flex items-center gap-1 text-zinc-400 text-[11px]">
                                <Shield className="w-3 h-3 text-blue-400" />
                                {selectedServer.hostFingerprint.slice(0, 24)}...
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-zinc-400">
                            <span>Uptime:</span>
                            <strong className="text-emerald-400 tabular-nums">
                              {selectedStats.uptimeFormatted}
                            </strong>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                          <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] flex flex-col justify-between space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-[var(--ink-secondary)] flex items-center gap-1.5">
                                <Cpu className="w-4 h-4 text-[var(--accent-signal)]" /> CPU Usage
                              </span>
                              <span className="text-xs font-mono text-[var(--ink-muted)]">
                                {selectedStats.cpuCores} Cores
                              </span>
                            </div>
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[var(--ink-primary)]">
                                  {selectedStats.cpuUsagePercent}%
                                </span>
                                {selectedStats.recentMetrics &&
                                  selectedStats.recentMetrics.length > 1 && (
                                    <MiniSparkline
                                      values={selectedStats.recentMetrics.map((m) => m.cpuPercent)}
                                      colorClass={
                                        selectedStats.cpuUsagePercent > 80
                                          ? "stroke-rose-500"
                                          : "stroke-blue-500"
                                      }
                                    />
                                  )}
                              </div>
                              <div className="w-full bg-[var(--border-hairline)] h-2 rounded-full overflow-hidden mt-2">
                                <div
                                  className={`h-full transition-[width] duration-500 ${
                                    selectedStats.cpuUsagePercent > 85
                                      ? "bg-rose-500"
                                      : selectedStats.cpuUsagePercent > 70
                                        ? "bg-amber-500"
                                        : "bg-[var(--accent-signal)]"
                                  }`}
                                  style={{
                                    width: `${Math.max(2, Math.min(100, selectedStats.cpuUsagePercent))}%`,
                                  }}
                                />
                              </div>
                            </div>
                            <div className="pt-2.5 border-t border-[var(--border-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] space-y-1">
                              <div className="flex justify-between">
                                <span>Load (1/5/15m):</span>
                                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {selectedStats.load1.toFixed(2)} / {selectedStats.load5.toFixed(2)} /{" "}
                                  {selectedStats.load15.toFixed(2)}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Threads:</span>
                                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {selectedStats.activeThreads} / {selectedStats.totalThreads}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] flex flex-col justify-between space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-[var(--ink-secondary)] flex items-center gap-1.5">
                                <Layers className="w-4 h-4 text-sky-500" /> RAM Memory
                              </span>
                              <span className="text-xs font-mono text-[var(--ink-muted)]">
                                {(selectedStats.memoryTotalMb / 1024).toFixed(1)} GB
                              </span>
                            </div>
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[var(--ink-primary)]">
                                  {selectedStats.memoryUsagePercent}%
                                </span>
                                {selectedStats.recentMetrics &&
                                  selectedStats.recentMetrics.length > 1 && (
                                    <MiniSparkline
                                      values={selectedStats.recentMetrics.map((m) =>
                                        Math.round(
                                          (m.memoryUsedMb / Math.max(1, selectedStats.memoryTotalMb)) *
                                            100
                                        )
                                      )}
                                      colorClass="stroke-sky-400"
                                    />
                                  )}
                              </div>
                              <div className="w-full bg-[var(--border-hairline)] h-2 rounded-full overflow-hidden mt-2">
                                <div
                                  className={`h-full transition-[width] duration-500 ${
                                    selectedStats.memoryUsagePercent > 90
                                      ? "bg-rose-500"
                                      : selectedStats.memoryUsagePercent > 75
                                        ? "bg-amber-500"
                                        : "bg-sky-500"
                                  }`}
                                  style={{
                                    width: `${Math.max(2, Math.min(100, selectedStats.memoryUsagePercent))}%`,
                                  }}
                                />
                              </div>
                            </div>
                            <div className="pt-2.5 border-t border-[var(--border-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] space-y-1">
                              <div className="flex justify-between">
                                <span>Used / Avail:</span>
                                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {(selectedStats.memoryUsedMb / 1024).toFixed(2)} /{" "}
                                  {(selectedStats.memoryAvailableMb / 1024).toFixed(2)} GB
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Swap Used:</span>
                                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {selectedStats.swapUsedMb} / {selectedStats.swapTotalMb} MB
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] flex flex-col justify-between space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-[var(--ink-secondary)] flex items-center gap-1.5">
                                <HardDrive className="w-4 h-4 text-amber-500" /> Storage ({selectedStats.diskMount || "/"})
                              </span>
                              <span className="text-xs font-mono text-[var(--ink-muted)]">
                                {selectedStats.diskTotalGb.toFixed(0)} GB
                              </span>
                            </div>
                            <div>
                              <span className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[var(--ink-primary)]">
                                {selectedStats.diskUsagePercent}%
                              </span>
                              <div className="w-full bg-[var(--border-hairline)] h-2 rounded-full overflow-hidden mt-2">
                                <div
                                  className={`h-full transition-[width] duration-500 ${
                                    selectedStats.diskUsagePercent > 90
                                      ? "bg-rose-500"
                                      : selectedStats.diskUsagePercent > 75
                                        ? "bg-amber-500"
                                        : "bg-emerald-500"
                                  }`}
                                  style={{
                                    width: `${Math.max(2, Math.min(100, selectedStats.diskUsagePercent))}%`,
                                  }}
                                />
                              </div>
                            </div>
                            <div className="pt-2.5 border-t border-[var(--border-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] space-y-1">
                              <div className="flex justify-between">
                                <span>Used Space:</span>
                                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {selectedStats.diskUsedGb.toFixed(1)} GB
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Free Space:</span>
                                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {selectedStats.diskFreeGb.toFixed(1)} GB
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] flex flex-col justify-between space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-[var(--ink-secondary)] flex items-center gap-1.5">
                                <Gauge className="w-4 h-4 text-emerald-500" /> PM2 Footprint
                              </span>
                              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                                {serverProcessCounts.online}/{serverProcessCounts.all} Online
                              </span>
                            </div>
                            <div>
                              <span className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[var(--ink-primary)]">
                                {Math.round(
                                  selectedServer.processes.reduce(
                                    (acc, p) => acc + (p.memory || 0),
                                    0
                                  ) /
                                    (1024 * 1024)
                                )}{" "}
                                <span className="text-xs font-normal text-[var(--ink-muted)]">MB</span>
                              </span>
                              <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                                Aggregated PM2 process memory
                              </p>
                            </div>
                            <div className="pt-2.5 border-t border-[var(--border-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] space-y-1">
                              <div className="flex justify-between">
                                <span>Mapped Tenants:</span>
                                <span className="tabular-nums font-semibold text-[var(--accent-signal)]">
                                  {serverProcessCounts.mapped} assigned
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>PM2 CPU Sum:</span>
                                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {selectedServer.processes
                                    .reduce((acc, p) => acc + (p.cpu || 0), 0)
                                    .toFixed(0)}
                                  % total
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-6 text-center rounded-xl bg-[var(--bg-subtle)]/50 border border-dashed border-[var(--border-hairline)]">
                        <IosSpinner size="sm" className="mx-auto mb-2 text-[var(--accent-signal)]" />
                        <p className="text-xs font-mono text-[var(--ink-muted)]">
                          Loading live procfs telemetry for {selectedServer.name}...
                        </p>
                      </div>
                    )}

                    <OutdatedPackagesSummaryStrip
                      report={selectedPackagesReport}
                      loading={isScanningSelectedPackages}
                      onOpenPackagesTab={() => switchWorkspaceTab("packages")}
                    />
                  </div>
                </SurfacePanel>

                <div className="overflow-x-auto no-scrollbar">
                  <SegmentedTabs
                    value={activeWorkspaceTab}
                    onChange={(tab) => switchWorkspaceTab(tab)}
                    items={[
                      { id: "pm2", label: "PM2 Processes", count: serverProcessCounts.all },
                      { id: "nginx", label: "Nginx & Direct SSL" },
                      { id: "terminal", label: "Interactive SSH" },
                      { id: "files", label: "File Manager & .env" },
                      {
                        id: "packages",
                        label: "Outdated Packages",
                        count:
                          selectedPackagesReport && selectedPackagesReport.totalCount > 0
                            ? selectedPackagesReport.totalCount
                            : undefined,
                      },
                    ]}
                  />
                </div>

                {activeWorkspaceTab === "nginx" && (
                  <NginxSslManager
                    key={selectedServer.id}
                    serverId={selectedServer.id}
                    serverName={selectedServer.name}
                    serverHost={selectedServer.host}
                    processes={selectedServer.processes}
                    clients={clients}
                  />
                )}

                {activeWorkspaceTab === "terminal" && (
                  <ServerSshTerminal
                    key={selectedServer.id}
                    serverId={selectedServer.id}
                    serverName={selectedServer.name}
                    serverHost={selectedServer.host}
                    serverPort={selectedServer.port}
                    serverUsername={selectedServer.username}
                    onOpenFileManagerAt={(targetPath) =>
                      switchWorkspaceTab("files", targetPath)
                    }
                  />
                )}

                {activeWorkspaceTab === "files" && (
                  <ServerFileManager
                    key={`${selectedServer.id}:${fileManagerInitialPath || ""}`}
                    serverId={selectedServer.id}
                    serverName={selectedServer.name}
                    processes={selectedServer.processes}
                    initialPath={fileManagerInitialPath}
                    onRestartPm2Process={(proc) => handleRestartProcess(proc)}
                  />
                )}

                {activeWorkspaceTab === "packages" && (
                  <ServerPackagesPanel
                    key={selectedServer.id}
                    serverId={selectedServer.id}
                    serverName={selectedServer.name}
                    initialReport={selectedPackagesReport}
                    onReportUpdated={(updatedReport) =>
                      setOutdatedPackagesByServer((prev) => ({
                        ...prev,
                        [selectedServer.id]: updatedReport,
                      }))
                    }
                  />
                )}

                {activeWorkspaceTab === "pm2" && (
                  <DataTableShell
                    toolbar={
                      <div className="w-full space-y-3">
                        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                          <div className="overflow-x-auto no-scrollbar">
                            <SegmentedTabs
                              value={processFilter}
                              onChange={setProcessFilter}
                              items={[
                                { id: "all", label: "All", count: serverProcessCounts.all },
                                { id: "online", label: "Online", count: serverProcessCounts.online },
                                { id: "stopped", label: "Stopped", count: serverProcessCounts.stopped },
                                { id: "unstable", label: "Flapping", count: serverProcessCounts.unstable },
                                { id: "mapped", label: "Mapped", count: serverProcessCounts.mapped },
                                { id: "unassigned", label: "Unassigned", count: serverProcessCounts.unassigned },
                              ]}
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="relative flex-1 sm:w-60">
                              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={processSearch}
                                onChange={(e) => setProcessSearch(e.target.value)}
                                placeholder="Search process, pm2_id, tenant..."
                                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-signal)] font-mono"
                              />
                            </div>

                            <div className="relative">
                              <Filter className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <select
                                value={tenantFilter}
                                onChange={(e) => setTenantFilter(e.target.value)}
                                aria-label="Filter processes by tenant"
                                className="pl-8 pr-6 py-1.5 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-signal)]"
                              >
                                <option value="all">All Tenants</option>
                                <option value="__unassigned__">Unassigned Only</option>
                                {clients.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>

                        {selectedProcessIds.length > 0 && (
                          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--accent-signal)]/30 text-xs">
                            <div className="flex items-center gap-2 text-[var(--accent-signal)] font-semibold">
                              <span>{selectedProcessIds.length} process(es) selected</span>
                              <button
                                type="button"
                                onClick={() => setSelectedProcessIds([])}
                                className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] underline ml-2 cursor-pointer"
                              >
                                Clear
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <ActionButton
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  setMapClientId("");
                                  setMapAllowRestart(true);
                                  setMapCooldown("60");
                                  setIsBulkMappingOpen(true);
                                }}
                              >
                                <Users className="w-3.5 h-3.5" />
                                <span>Bulk Assign Tenant</span>
                              </ActionButton>
                              <ActionButton
                                variant="secondary"
                                size="sm"
                                disabled={isBulkRestarting}
                                loading={isBulkRestarting}
                                onClick={() => {
                                  const procs = selectedServer.processes.filter((p) =>
                                    selectedProcessIds.includes(p.id)
                                  );
                                  void handleBulkRestart(procs);
                                }}
                              >
                                {!isBulkRestarting && <RotateCw className="w-3.5 h-3.5" />}
                                <span>Restart Selected ({selectedProcessIds.length})</span>
                              </ActionButton>
                            </div>
                          </div>
                        )}
                      </div>
                    }
                    isEmpty={displayedProcesses.length === 0}
                    emptyState={
                      <div className="py-10 text-center text-[var(--ink-muted)] text-xs space-y-2">
                        <p>No PM2 processes match the active filter on {selectedServer.name}.</p>
                        {(processFilter !== "all" || processSearch || tenantFilter !== "all") && (
                          <button
                            type="button"
                            onClick={() => {
                              setProcessFilter("all");
                              setProcessSearch("");
                              setTenantFilter("all");
                            }}
                            className="text-[var(--accent-signal)] hover:underline font-semibold cursor-pointer"
                          >
                            Reset process filters
                          </button>
                        )}
                      </div>
                    }
                  >
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[var(--bg-subtle)]/70 text-[var(--ink-secondary)] border-b border-[var(--border-hairline)] select-none font-semibold">
                        <tr>
                          <th className="pl-5 pr-2 py-3 w-8">
                            <input
                              type="checkbox"
                              checked={allDisplayedSelected}
                              onChange={toggleSelectAllDisplayed}
                              className="rounded border-[var(--border-strong)] text-[var(--accent-signal)] cursor-pointer"
                            />
                          </th>
                          <th
                            onClick={() => toggleSort("name")}
                            className="px-4 py-3 cursor-pointer hover:text-[var(--ink-primary)]"
                          >
                            <span className="inline-flex items-center gap-1">
                              Process / PM2 ID <ArrowUpDown className="w-3 h-3 opacity-60" />
                            </span>
                          </th>
                          <th
                            onClick={() => toggleSort("status")}
                            className="px-4 py-3 cursor-pointer hover:text-[var(--ink-primary)]"
                          >
                            <span className="inline-flex items-center gap-1">
                              Status <ArrowUpDown className="w-3 h-3 opacity-60" />
                            </span>
                          </th>
                          <th
                            onClick={() => toggleSort("memory")}
                            className="px-4 py-3 cursor-pointer hover:text-[var(--ink-primary)]"
                          >
                            <span className="inline-flex items-center gap-1">
                              CPU / Memory <ArrowUpDown className="w-3 h-3 opacity-60" />
                            </span>
                          </th>
                          <th
                            onClick={() => toggleSort("restarts")}
                            className="px-4 py-3 cursor-pointer hover:text-[var(--ink-primary)]"
                          >
                            <span className="inline-flex items-center gap-1">
                              Uptime &amp; Deploys <ArrowUpDown className="w-3 h-3 opacity-60" />
                            </span>
                          </th>
                          <th className="px-4 py-3">Tenant Assignment</th>
                          <th className="px-5 py-3 text-right">Operations Suite</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {displayedProcesses.map((proc) => {
                          const memMb = proc.memory / (1024 * 1024);
                          const isOnline = proc.status === "online";
                          const isRestarting = Boolean(restartingProcIds[proc.id]);
                          const isChecked = selectedProcessIds.includes(proc.id);
                          const isCrashing = isProcessCrashing(proc);

                          return (
                            <tr
                              key={proc.id}
                              className={`transition-colors ${
                                isChecked
                                  ? "bg-[var(--accent-signal-soft)]"
                                  : "hover:bg-[var(--bg-subtle)]/45"
                              }`}
                            >
                              <td className="pl-5 pr-2 py-3.5">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedProcessIds((prev) => [...prev, proc.id]);
                                    } else {
                                      setSelectedProcessIds((prev) =>
                                        prev.filter((id) => id !== proc.id)
                                      );
                                    }
                                  }}
                                  className="rounded border-[var(--border-strong)] text-[var(--accent-signal)] cursor-pointer"
                                />
                              </td>

                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-[var(--ink-primary)] text-sm">
                                    {proc.name}
                                  </span>
                                  {isCrashing && (
                                    <StatusPill tone="danger">
                                      {proc.status === "errored" ? "Crashed" : `Flapping (${proc.restarts}x)`}
                                    </StatusPill>
                                  )}
                                </div>
                                <div className="text-[11px] text-[var(--ink-muted)] font-mono flex items-center gap-2 mt-0.5">
                                  <span>pm2_id: {proc.pm2Id}</span>
                                  {proc.allowClientRestart && proc.clientId && (
                                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                      Client Restart ON ({proc.restartCooldownSec}s)
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="px-4 py-3.5">
                                <StatusPill tone={isOnline ? "success" : "danger"}>
                                  {proc.status}
                                </StatusPill>
                              </td>

                              <td className="px-4 py-3.5 font-mono tabular-nums">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`font-bold ${
                                      proc.cpu > 50
                                        ? "text-amber-500"
                                        : "text-[var(--ink-primary)]"
                                    }`}
                                  >
                                    {proc.cpu}% CPU
                                  </span>
                                  <span className="text-[var(--ink-muted)]">/</span>
                                  <span className="text-[var(--ink-secondary)] font-semibold">
                                    {memMb.toFixed(1)} MB
                                  </span>
                                </div>
                                <div className="w-28 bg-[var(--bg-subtle)] h-1 rounded-full overflow-hidden mt-1.5">
                                  <div
                                    className={`h-full rounded-full ${
                                      memMb > 400
                                        ? "bg-amber-500"
                                        : isOnline
                                          ? "bg-[var(--accent-signal)]"
                                          : "bg-zinc-500"
                                    }`}
                                    style={{
                                      width: `${Math.min(100, Math.max(4, (memMb / 512) * 100))}%`,
                                    }}
                                  />
                                </div>
                              </td>

                              <td className="px-4 py-3.5 font-mono tabular-nums">
                                <div className="font-semibold text-[var(--ink-primary)]">
                                  {formatProcessUptime(proc.uptimeMs, proc.status)}
                                </div>
                                <div
                                  className={`text-[11px] ${
                                    isCrashing
                                      ? "text-rose-500 font-semibold"
                                      : "text-[var(--ink-muted)]"
                                  }`}
                                  title={
                                    isCrashing
                                      ? "Process is errored or flapping rapidly"
                                      : "Cumulative PM2 restarts (includes code updates & deployments) — process is stable"
                                  }
                                >
                                  {isCrashing
                                    ? `${proc.restarts} crash restarts`
                                    : `${proc.restarts} deploys / restarts`}
                                </div>
                              </td>

                              <td className="px-4 py-3.5">
                                <select
                                  value={proc.clientId || ""}
                                  onChange={(e) => handleQuickAssignTenant(proc, e.target.value)}
                                  className={`max-w-[175px] px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-[var(--accent-signal)] ${
                                    proc.clientId
                                      ? "bg-[var(--accent-signal-soft)] border-[var(--accent-signal)]/30 text-[var(--accent-signal)] font-semibold"
                                      : "bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-muted)] italic"
                                  }`}
                                >
                                  <option value="">Unassigned</option>
                                  {clients.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                              </td>

                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <ActionButton
                                    variant={isOnline ? "secondary" : "primary"}
                                    size="sm"
                                    disabled={isRestarting}
                                    loading={isRestarting}
                                    onClick={() => handleRestartProcess(proc)}
                                    title={
                                      isOnline
                                        ? `Restart ${proc.name} (pm2 restart ${proc.pm2Id})`
                                        : `Start ${proc.name} (pm2 restart ${proc.pm2Id})`
                                    }
                                  >
                                    {!isRestarting &&
                                      (isOnline ? (
                                        <RotateCw className="w-3.5 h-3.5" />
                                      ) : (
                                        <Play className="w-3.5 h-3.5" />
                                      ))}
                                    <span className="hidden sm:inline">
                                      {isOnline ? "Restart" : "Start"}
                                    </span>
                                  </ActionButton>

                                  <ActionButton
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => openLogsDrawer(proc)}
                                    title="View Live PM2 Process Logs"
                                  >
                                    <Terminal className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                                    <span className="hidden md:inline">Logs</span>
                                  </ActionButton>

                                  <ActionButton
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => runDiagnostics(proc, false)}
                                    title="Run Autonomous Diagnostics & Log Analysis"
                                  >
                                    <Stethoscope className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                                    <span className="hidden xl:inline">Diagnose</span>
                                  </ActionButton>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      switchWorkspaceTab("files", `/var/www/${proc.name}`)
                                    }
                                    className="p-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-600 dark:text-amber-400 transition-colors cursor-pointer"
                                    title={`Open project files & .env Studio for ${proc.name}`}
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMappingProcess(proc);
                                      setMapClientId(proc.clientId || "");
                                      setMapAllowRestart(proc.allowClientRestart);
                                      setMapCooldown(String(proc.restartCooldownSec));
                                      setIsMappingOpen(true);
                                    }}
                                    className="p-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                                    title="Configure Self-Service Restart & Cooldown Policy"
                                  >
                                    <SlidersHorizontal className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </DataTableShell>
                )}
              </>
            ) : (
              <SurfacePanel className="p-12 text-center text-[var(--ink-secondary)]">
                Select a server from the left rail to inspect live telemetry and manage PM2 processes.
              </SurfacePanel>
            )}
          </section>
        </div>
      </main>

      <FluidDrawer
        open={Boolean(logsTarget)}
        onClose={() => {
          setAutoRefreshLogs(false);
          setLogsTarget(null);
        }}
        maxWidthClass="max-w-3xl"
        title={
          logsTarget ? (
            <div className="flex items-center gap-2">
              <span>{logsTarget.name}</span>
              <span className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] font-mono text-xs">
                pm2_id: {logsTarget.pm2Id}
              </span>
            </div>
          ) : (
            "PM2 Logs"
          )
        }
        subtitle="Non-streaming stdout/stderr tail via sanitized SSH channel"
      >
        {logsTarget && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={logsSearch}
                    onChange={(e) => setLogsSearch(e.target.value)}
                    placeholder="Filter log lines (e.g. error, warn, port)..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-primary)] font-mono focus:outline-none focus:ring-1 focus:ring-[var(--accent-signal)]"
                  />
                </div>

                <select
                  value={logsLines}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setLogsLines(n);
                    void fetchProcessLogs(logsTarget, n);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-primary)] font-mono"
                >
                  <option value={50}>50 lines</option>
                  <option value={100}>100 lines</option>
                  <option value={250}>250 lines</option>
                  <option value={500}>500 lines</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <ActionButton
                  variant={autoRefreshLogs ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setAutoRefreshLogs(!autoRefreshLogs)}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      autoRefreshLogs ? "bg-emerald-300" : "bg-[var(--ink-muted)]"
                    }`}
                  />
                  <span>Live Tail (5s)</span>
                </ActionButton>

                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => fetchProcessLogs(logsTarget, logsLines)}
                  disabled={isLoadingLogs}
                  loading={isLoadingLogs}
                  title="Refresh Logs"
                >
                  {!isLoadingLogs && <RefreshCw className="w-3.5 h-3.5" />}
                </ActionButton>

                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => copyToClipboard(logsContent, "logs-copy")}
                >
                  {copiedText === "logs-copy" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </>
                  )}
                </ActionButton>

                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const blob = new Blob([logsContent], { type: "text/plain;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${logsTarget.name}-pm2-${logsTarget.pm2Id}.log`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  title="Download .log file"
                >
                  <Download className="w-3.5 h-3.5" />
                </ActionButton>
              </div>
            </div>

            <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-4 font-mono text-[11px] leading-relaxed text-zinc-300 selection:bg-blue-500/30 min-h-[420px] max-h-[68dvh] overflow-y-auto scroll-contain">
              {isLoadingLogs && !logsContent ? (
                <div className="py-24 flex flex-col items-center justify-center text-zinc-500 gap-2">
                  <IosSpinner size="md" className="text-blue-500" />
                  <span className="text-xs">
                    Fetching last {logsLines} lines from PM2 daemon...
                  </span>
                </div>
              ) : filteredLogLines.length === 0 ? (
                <div className="text-zinc-500 italic">No matching log lines found.</div>
              ) : (
                <div className="space-y-0.5">
                  {filteredLogLines.map((line, idx) => {
                    const lower = line.toLowerCase();
                    const isErr =
                      lower.includes("error") ||
                      lower.includes("exception") ||
                      lower.includes("fatal") ||
                      lower.includes("eaddrinuse");
                    const isWarn = lower.includes("warn");
                    return (
                      <div
                        key={idx}
                        className={`px-2 py-0.5 rounded whitespace-pre-wrap break-all ${
                          isErr
                            ? "bg-rose-500/10 text-rose-300"
                            : isWarn
                              ? "bg-amber-500/10 text-amber-300"
                              : "hover:bg-zinc-900/80"
                        }`}
                      >
                        {line}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </FluidDrawer>

      <FluidModal
        open={Boolean(diagTarget)}
        onClose={() => {
          setDiagTarget(null);
          setDiagReport(null);
        }}
        maxWidthClass="max-w-xl"
        title="Autonomous Process Diagnostics"
        subtitle={diagTarget ? `${diagTarget.name} (pm2_id: ${diagTarget.pm2Id})` : ""}
        footer={
          diagTarget && diagReport ? (
            <>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  const target = diagTarget;
                  setDiagTarget(null);
                  openLogsDrawer(target);
                }}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Open Full Terminal Logs</span>
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                disabled={isHealing}
                loading={isHealing}
                onClick={() => runDiagnostics(diagTarget, true)}
              >
                {!isHealing && <Zap className="w-3.5 h-3.5" />}
                <span>{isHealing ? "Healing..." : "Execute Auto-Heal & Restart"}</span>
              </ActionButton>
            </>
          ) : undefined
        }
      >
        {isDiagnosing ? (
          <div className="py-10 text-center space-y-3">
            <IosSpinner size="md" className="mx-auto text-[var(--accent-signal)]" />
            <p className="text-xs font-mono text-[var(--ink-secondary)]">
              Inspecting recent stdout/stderr streams, exit codes, and crash-loop signatures...
            </p>
          </div>
        ) : diagReport ? (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] gap-3">
              <div>
                <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                  Diagnostic Verdict
                </div>
                <div className="font-bold text-sm text-[var(--ink-primary)] mt-0.5">
                  {diagReport.diagnostic.title}
                </div>
              </div>
              <StatusPill
                tone={
                  diagReport.diagnostic.severity === "HEALTHY"
                    ? "success"
                    : diagReport.diagnostic.severity === "WARNING"
                      ? "warning"
                      : "danger"
                }
              >
                {diagReport.diagnostic.severity} ({diagReport.diagnostic.category})
              </StatusPill>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-[var(--ink-secondary)]">Summary Analysis</div>
              <p className="text-[var(--ink-primary)] leading-relaxed bg-[var(--bg-subtle)]/60 p-3 rounded-xl border border-[var(--border-hairline)]">
                {diagReport.diagnostic.summary}
              </p>
            </div>

            {diagReport.diagnostic.extractedError && (
              <div className="space-y-1.5">
                <div className="font-semibold text-rose-600 dark:text-rose-400">Extracted Error Signature</div>
                <pre className="p-3 rounded-xl bg-zinc-950 border border-rose-500/30 text-rose-300 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap">
                  {diagReport.diagnostic.extractedError}
                </pre>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="font-semibold text-[var(--accent-signal)]">Recommended Remediation</div>
              <p className="text-[var(--ink-primary)] bg-[var(--accent-signal-soft)] border border-[var(--accent-signal)]/25 p-3 rounded-xl">
                {diagReport.diagnostic.recommendation}
              </p>
            </div>

            {diagReport.healAttempted && (
              <div
                className={`p-3 rounded-xl border font-mono ${
                  diagReport.healSuccess
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300"
                }`}
              >
                {diagReport.healMessage || "Auto-heal executed."}
              </div>
            )}
          </div>
        ) : null}
      </FluidModal>

      <FluidModal
        open={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        maxWidthClass="max-w-lg"
        title="Register New Fleet Server"
        subtitle="SSH private keys are encrypted at rest with AES-256-GCM."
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
              form="register-server-form"
              variant="primary"
              size="sm"
              loading={isSubmitting}
            >
              {isSubmitting ? "Encrypting & Saving..." : "Register Server"}
            </ActionButton>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400 border border-rose-500/30">
              {formError}
            </div>
          )}

          <form id="register-server-form" onSubmit={handleRegister} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Server Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. prod-oracle-vm-01"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span className="text-[11px] text-[var(--ink-muted)]">Quick options:</span>
                {SERVER_NAME_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFormName(preset)}
                    className={`px-2 py-0.5 rounded-md text-[11px] border transition-colors cursor-pointer ${
                      formName === preset
                        ? "bg-[var(--accent-signal)] text-white border-[var(--accent-signal)]"
                        : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent-signal)]"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Host / IP *</label>
                <input
                  type="text"
                  required
                  placeholder="192.168.1.100 or fqdn"
                  value={formHost}
                  onChange={(e) => setFormHost(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">SSH Port</label>
                <input
                  type="number"
                  value={formPort}
                  onChange={(e) => setFormPort(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">SSH Username</label>
              <input
                type="text"
                value={formUsername}
                onChange={(e) => setFormUsername(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                SSH Private Key (OpenSSH RSA/Ed25519) *
              </label>
              <textarea
                required
                rows={4}
                placeholder="-----BEGIN OPENSSH PRIVATE KEY-----..."
                value={formPrivateKey}
                onChange={(e) => setFormPrivateKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Passphrase (optional)</label>
                <input
                  type="password"
                  value={formPassphrase}
                  onChange={(e) => setFormPassphrase(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Host Fingerprint (optional)</label>
                <input
                  type="text"
                  placeholder="SHA256:..."
                  value={formFingerprint}
                  onChange={(e) => setFormFingerprint(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                />
              </div>
            </div>
          </form>
        </div>
      </FluidModal>

      <FluidModal
        open={Boolean(isMappingOpen && mappingProcess)}
        onClose={() => setIsMappingOpen(false)}
        maxWidthClass="max-w-md"
        title="Configure Process Ownership & Policy"
        subtitle={
          mappingProcess ? `${mappingProcess.name} (pm2_id: ${mappingProcess.pm2Id})` : ""
        }
        footer={
          <>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => setIsMappingOpen(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="single-process-mapping-form"
              variant="primary"
              size="sm"
              loading={isSavingMap}
            >
              {isSavingMap ? "Saving..." : "Save Configuration"}
            </ActionButton>
          </>
        }
      >
        {mappingProcess && (
          <form id="single-process-mapping-form" onSubmit={handleSaveMapping} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Assign to Client Organization
              </label>
              <select
                value={mapClientId}
                onChange={(e) => setMapClientId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              >
                <option value="">-- No Client (Unassigned) --</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="allowRestart"
                checked={mapAllowRestart}
                onChange={(e) => setMapAllowRestart(e.target.checked)}
                className="rounded text-[var(--accent-signal)]"
              />
              <label htmlFor="allowRestart" className="font-medium cursor-pointer text-[var(--ink-primary)]">
                Allow Client Self-Service Restart in Portal
              </label>
            </div>

            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                Restart Cooldown (seconds)
              </label>
              <input
                type="number"
                min="10"
                max="3600"
                value={mapCooldown}
                onChange={(e) => setMapCooldown(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
              />
              <span className="text-[11px] text-[var(--ink-muted)] mt-1 block">
                Enforces rate-limiting on client restarts to prevent abuse.
              </span>
            </div>
          </form>
        )}
      </FluidModal>

      <FluidModal
        open={isBulkMappingOpen}
        onClose={() => setIsBulkMappingOpen(false)}
        maxWidthClass="max-w-md"
        title={`Bulk Assign ${selectedProcessIds.length} Processes`}
        footer={
          <>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => setIsBulkMappingOpen(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="bulk-process-mapping-form"
              variant="primary"
              size="sm"
              loading={isSavingMap}
            >
              {isSavingMap ? "Applying..." : `Apply to ${selectedProcessIds.length} Processes`}
            </ActionButton>
          </>
        }
      >
        <form id="bulk-process-mapping-form" onSubmit={handleSaveBulkMapping} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
              Assign to Client Organization
            </label>
            <select
              value={mapClientId}
              onChange={(e) => setMapClientId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
            >
              <option value="">-- Unassign All Selected --</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="bulkAllowRestart"
              checked={mapAllowRestart}
              onChange={(e) => setMapAllowRestart(e.target.checked)}
              className="rounded text-[var(--accent-signal)]"
            />
            <label htmlFor="bulkAllowRestart" className="font-medium cursor-pointer text-[var(--ink-primary)]">
              Allow Client Self-Service Restart
            </label>
          </div>

          <div>
            <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
              Restart Cooldown (seconds)
            </label>
            <input
              type="number"
              min="10"
              max="3600"
              value={mapCooldown}
              onChange={(e) => setMapCooldown(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
            />
          </div>
        </form>
      </FluidModal>

      <FluidModal
        open={Boolean(editingServer)}
        onClose={() => setEditingServer(null)}
        maxWidthClass="max-w-lg"
        title="Edit Server Name & Options"
        subtitle={editingServer ? `ID: ${editingServer.id} (${editingServer.host})` : ""}
        footer={
          <>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => setEditingServer(null)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="edit-server-form"
              variant="primary"
              size="sm"
              loading={isSavingEdit}
            >
              {isSavingEdit ? "Saving Changes..." : "Save Server Changes"}
            </ActionButton>
          </>
        }
      >
        {editingServer && (
          <div className="space-y-4">
            {editError && (
              <div className="p-3 rounded-xl bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400 border border-rose-500/30">
                {editError}
              </div>
            )}

            <form id="edit-server-form" onSubmit={handleUpdateServer} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                  Server Display Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. RSL Control Plane Host"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                />
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[11px] text-[var(--ink-muted)]">Name Presets:</span>
                  {SERVER_NAME_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEditName(preset)}
                      className={`px-2 py-0.5 rounded-md text-[11px] border transition-colors cursor-pointer ${
                        editName === preset
                          ? "bg-[var(--accent-signal)] text-white border-[var(--accent-signal)]"
                          : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent-signal)]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">Host / IP *</label>
                  <input
                    type="text"
                    required
                    value={editHost}
                    onChange={(e) => setEditHost(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">SSH Port</label>
                  <input
                    type="number"
                    value={editPort}
                    onChange={(e) => setEditPort(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">SSH Username</label>
                  <input
                    type="text"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                    Host Fingerprint (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="SHA256:..."
                    value={editFingerprint}
                    onChange={(e) => setEditFingerprint(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                <label className="block font-semibold text-[var(--ink-secondary)]">
                  Rotate SSH Private Key (optional — leave blank to keep existing encrypted key)
                </label>
                <textarea
                  rows={3}
                  placeholder="Leave blank to retain current AES-256-GCM encrypted key, or paste new OpenSSH key..."
                  value={editPrivateKey}
                  onChange={(e) => setEditPrivateKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono text-[11px]"
                />
                {editPrivateKey.trim() && (
                  <div>
                    <label className="block font-semibold text-[var(--ink-secondary)] mb-1">
                      New Key Passphrase (optional)
                    </label>
                    <input
                      type="password"
                      value={editPassphrase}
                      onChange={(e) => setEditPassphrase(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                    />
                  </div>
                )}
              </div>
            </form>
          </div>
        )}
      </FluidModal>

      <ConfirmActionDialog
        open={Boolean(pendingDeleteServer)}
        title={
          pendingDeleteServer
            ? `Remove '${pendingDeleteServer.name}' from Fleet Vault?`
            : "Remove Server?"
        }
        description={
          pendingDeleteServer
            ? `This removes '${pendingDeleteServer.name}' (${pendingDeleteServer.host}) and its encrypted SSH credentials from RapidShift Fleet.`
            : ""
        }
        confirmLabel="Remove Server"
        holdToConfirm={true}
        tone="danger"
        loading={deletingServer}
        onConfirm={executeDeleteServer}
        onCancel={() => setPendingDeleteServer(null)}
      />
    </div>
  );
}
