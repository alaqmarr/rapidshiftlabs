"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Package,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  ArrowUpCircle,
  Search,
  AlertTriangle,
  Terminal,
  X,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { IosSpinner } from "@/components/ui/ios-spinner";
import {
  MetricStrip,
  MetricItem,
  SurfacePanel,
  DataTableShell,
  StatusPill,
  SegmentedTabs,
  ActionButton,
} from "@/components/ui/rsl-kit";

export interface OutdatedPackageItem {
  name: string;
  ecosystem: "apt" | "dnf" | "apk" | "npm-global" | "project-npm";
  currentVersion: string;
  latestVersion: string;
  wantedVersion?: string;
  architecture?: string;
  repository?: string;
  isSecurity: boolean;
  severity: "critical" | "major" | "minor" | "patch";
  projectPath?: string;
}

export interface ServerOutdatedPackagesReport {
  serverId: string;
  collectedAt: number;
  packageManager: "apt" | "dnf" | "apk" | "unknown";
  rebootRequired: boolean;
  totalCount: number;
  securityCount: number;
  osCount: number;
  globalNodeCount: number;
  projectCount: number;
  packages: OutdatedPackageItem[];
  simulatedFallback?: boolean;
}

interface ServerPackagesPanelProps {
  serverId: string;
  serverName: string;
  initialReport?: ServerOutdatedPackagesReport | null;
  onReportUpdated?: (report: ServerOutdatedPackagesReport) => void;
}

export function OutdatedPackagesSummaryStrip({
  report,
  loading,
  onOpenPackagesTab,
}: {
  report: ServerOutdatedPackagesReport | null;
  loading: boolean;
  onOpenPackagesTab: () => void;
}) {
  if (loading && !report) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)]">
        <div className="flex items-center gap-2">
          <IosSpinner size="xs" className="text-[var(--accent-signal)]" />
          <span>Scanning system &amp; runtime packages for updates...</span>
        </div>
      </div>
    );
  }

  if (!report) return null;

  if (report.totalCount === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs">
        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="font-semibold">All OS &amp; global Node packages are up to date</span>
        </div>
        <button
          type="button"
          onClick={onOpenPackagesTab}
          className="text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] underline cursor-pointer"
        >
          Inspect Package Scanner →
        </button>
      </div>
    );
  }

  const hasSecurity = report.securityCount > 0;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs transition-colors ${
        hasSecurity
          ? "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
          : "bg-[var(--accent-signal-soft)] border-[var(--accent-signal)]/25 text-[var(--ink-primary)]"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <Package
          className={`w-4 h-4 shrink-0 ${
            hasSecurity ? "text-amber-500" : "text-[var(--accent-signal)]"
          }`}
        />
        <span className="font-semibold">
          {report.totalCount} Outdated Package{report.totalCount === 1 ? "" : "s"} Detected
        </span>
        {hasSecurity && (
          <StatusPill tone="danger">{report.securityCount} Security Critical</StatusPill>
        )}
        <span className="text-[var(--ink-secondary)] font-mono tabular-nums text-[11px]">
          {report.osCount} {report.packageManager.toUpperCase()} / {report.globalNodeCount} Global NPM
        </span>
        {report.rebootRequired && (
          <StatusPill tone="warning">Kernel Reboot Pending</StatusPill>
        )}
      </div>

      <ActionButton
        variant="secondary"
        size="sm"
        onClick={onOpenPackagesTab}
      >
        <span>View &amp; Upgrade Packages</span>
        <ArrowUpCircle className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
      </ActionButton>
    </div>
  );
}

export function ServerPackagesPanel({
  serverId,
  serverName,
  initialReport,
  onReportUpdated,
}: ServerPackagesPanelProps) {
  const { showSuccess, showError } = useAlert();
  const [report, setReport] = useState<ServerOutdatedPackagesReport | null>(initialReport || null);
  const [loading, setLoading] = useState(!initialReport);
  const [upgradingKey, setUpgradingKey] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<"all" | "security" | "os" | "npm">("all");
  const [search, setSearch] = useState("");
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [upgradeLog, setUpgradeLog] = useState<string | null>(null);

  const scanPackages = useCallback(
    async (refresh = false) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/v1/admin/servers/${serverId}/packages${refresh ? "?refresh=1" : ""}`
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to scan outdated packages");
        setReport(data.report);
        onReportUpdated?.(data.report);
      } catch (err: any) {
        showError("Package Scan Failed", err.message);
      } finally {
        setLoading(false);
      }
    },
    [serverId, onReportUpdated, showError]
  );

  useEffect(() => {
    if (initialReport && initialReport.serverId === serverId) {
      return;
    }
    let active = true;
    fetch(`/api/v1/admin/servers/${serverId}/packages`)
      .then((res) => res.json().then((d) => ({ ok: res.ok, d })))
      .then(({ ok, d }) => {
        if (!active) return;
        if (!ok) throw new Error(d.error || "Failed to scan outdated packages");
        setReport(d.report);
        onReportUpdated?.(d.report);
      })
      .catch((err: any) => {
        if (active) showError("Package Scan Failed", err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serverId, initialReport, onReportUpdated, showError]);

  const filteredPackages = useMemo(() => {
    if (!report) return [];
    const q = search.trim().toLowerCase();
    return report.packages.filter((pkg) => {
      if (filterTab === "security" && !pkg.isSecurity) return false;
      if (filterTab === "os" && pkg.ecosystem !== "apt" && pkg.ecosystem !== "dnf") return false;
      if (filterTab === "npm" && !pkg.ecosystem.includes("npm")) return false;
      if (
        q &&
        !pkg.name.toLowerCase().includes(q) &&
        !(pkg.repository || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [report, filterTab, search]);

  async function handleUpgrade(params: {
    ecosystem: "apt" | "dnf" | "npm-global";
    packages?: string[];
    securityOnly?: boolean;
    label: string;
  }) {
    setUpgradingKey(params.label);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/packages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ecosystem: params.ecosystem,
          packages: params.packages,
          securityOnly: params.securityOnly,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upgrade failed");

      if (data.result?.output) {
        setUpgradeLog(`$ ${data.result.commandSummary}\n\n${data.result.output}`);
      }
      if (data.report) {
        setReport(data.report);
        onReportUpdated?.(data.report);
      }
      setSelectedNames([]);
      showSuccess("Packages Upgraded", data.result?.commandSummary || "Upgrade completed.");
    } catch (err: any) {
      showError("Package Upgrade Failed", err.message);
    } finally {
      setUpgradingKey(null);
    }
  }

  const securityAptNames = useMemo(
    () =>
      (report?.packages || [])
        .filter((p) => p.ecosystem === "apt" && p.isSecurity)
        .map((p) => p.name),
    [report]
  );

  return (
    <div className="space-y-4">
      <SurfacePanel
        title={
          <div className="flex flex-wrap items-center gap-2">
            <Package className="w-4 h-4 text-[var(--accent-signal)]" />
            <span>Outdated Server Packages &amp; Security Advisory ({serverName})</span>
            {report?.simulatedFallback && (
              <StatusPill tone="warning">Sandbox Preview</StatusPill>
            )}
            {report?.rebootRequired && (
              <StatusPill tone="warning">
                <AlertTriangle className="w-3 h-3 inline mr-1" />
                Reboot Required
              </StatusPill>
            )}
          </div>
        }
        subtitle={
          <>
            Live audit of upgradable OS packages (<code className="font-mono">apt</code>) and global runtime tools (
            <code className="font-mono">npm -g</code>) with non-interactive safe patching.
          </>
        }
        headerActions={
          <div className="flex flex-wrap items-center gap-2">
            {securityAptNames.length > 0 && (
              <ActionButton
                variant="danger"
                size="sm"
                disabled={Boolean(upgradingKey)}
                loading={upgradingKey === "security-all"}
                onClick={() =>
                  handleUpgrade({
                    ecosystem: "apt",
                    packages: securityAptNames,
                    securityOnly: true,
                    label: "security-all",
                  })
                }
              >
                {upgradingKey !== "security-all" && <ShieldAlert className="w-3.5 h-3.5" />}
                <span>Patch Security Updates ({securityAptNames.length})</span>
              </ActionButton>
            )}

            {(report?.osCount || 0) > 0 && (
              <ActionButton
                variant="primary"
                size="sm"
                disabled={Boolean(upgradingKey)}
                loading={upgradingKey === "apt-all"}
                onClick={() =>
                  handleUpgrade({
                    ecosystem: "apt",
                    label: "apt-all",
                  })
                }
              >
                {upgradingKey !== "apt-all" && <ArrowUpCircle className="w-3.5 h-3.5" />}
                <span>Upgrade All APT ({report?.osCount})</span>
              </ActionButton>
            )}

            <ActionButton
              variant="secondary"
              size="sm"
              disabled={loading || Boolean(upgradingKey)}
              loading={loading}
              onClick={() => scanPackages(true)}
            >
              {!loading && <RefreshCw className="w-3.5 h-3.5" />}
              <span>Refresh apt update</span>
            </ActionButton>
          </div>
        }
      >
        {report && (
          <MetricStrip columns={4}>
            <MetricItem
              label="Total Outdated"
              value={report.totalCount}
              hint="All detected ecosystems"
            />
            <MetricItem
              label="Security Advisories"
              value={report.securityCount}
              tone={report.securityCount > 0 ? "danger" : "success"}
              hint={report.securityCount > 0 ? "Immediate patch advised" : "Zero CVEs pending"}
            />
            <MetricItem
              label="OS Packages (APT)"
              value={report.osCount}
              tone="accent"
              hint="System libraries & binaries"
            />
            <MetricItem
              label="Global Node / CLI"
              value={report.globalNodeCount}
              hint="npm global packages"
            />
          </MetricStrip>
        )}
      </SurfacePanel>

      {upgradeLog && (
        <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-emerald-400">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <Terminal className="w-3.5 h-3.5" /> Last Upgrade Output
            </span>
            <button
              type="button"
              onClick={() => setUpgradeLog(null)}
              className="text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <pre className="font-mono text-[11px] text-zinc-300 max-h-40 overflow-y-auto whitespace-pre-wrap">
            {upgradeLog}
          </pre>
        </div>
      )}

      <DataTableShell
        toolbar={
          <div className="w-full space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SegmentedTabs
                value={filterTab}
                onChange={setFilterTab}
                items={[
                  { id: "all", label: "All Outdated", count: report?.totalCount ?? 0 },
                  { id: "security", label: "Security", count: report?.securityCount ?? 0 },
                  { id: "os", label: "OS / APT", count: report?.osCount ?? 0 },
                  { id: "npm", label: "Global Node", count: report?.globalNodeCount ?? 0 },
                ]}
              />

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter package name or repo..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] font-mono focus:outline-none focus:ring-1 focus:ring-[var(--accent-signal)]"
                />
              </div>
            </div>

            {selectedNames.length > 0 && (
              <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--accent-signal)]/30 text-xs">
                <span className="text-[var(--accent-signal)] font-semibold">
                  {selectedNames.length} APT package(s) selected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedNames([])}
                    className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] underline cursor-pointer"
                  >
                    Clear
                  </button>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    disabled={Boolean(upgradingKey)}
                    onClick={() =>
                      handleUpgrade({
                        ecosystem: "apt",
                        packages: selectedNames,
                        label: "selected-apt",
                      })
                    }
                  >
                    Upgrade Selected
                  </ActionButton>
                </div>
              </div>
            )}
          </div>
        }
        isEmpty={(loading && !report) || filteredPackages.length === 0}
        emptyState={
          loading && !report ? (
            <div className="py-10 text-center space-y-2">
              <IosSpinner size="md" className="mx-auto text-[var(--accent-signal)]" />
              <p className="text-xs font-mono text-[var(--ink-muted)]">
                Querying server package manager &amp; npm registry...
              </p>
            </div>
          ) : (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500" />
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                No outdated packages match this filter
              </p>
              <p className="text-xs text-[var(--ink-secondary)]">
                {serverName} is clean and up to date.
              </p>
            </div>
          )
        }
      >
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--bg-subtle)]/70 text-[var(--ink-secondary)] border-b border-[var(--border-hairline)] font-semibold">
            <tr>
              <th className="pl-5 pr-2 py-3 w-8" />
              <th className="px-4 py-3">Package</th>
              <th className="px-4 py-3">Ecosystem / Repo</th>
              <th className="px-4 py-3">Installed → Available</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {filteredPackages.map((pkg) => {
              const rowKey = `${pkg.ecosystem}:${pkg.name}`;
              const isUpgradingThis = upgradingKey === rowKey;
              const isApt = pkg.ecosystem === "apt";
              const checked = selectedNames.includes(pkg.name);

              return (
                <tr
                  key={rowKey}
                  className="hover:bg-[var(--bg-subtle)]/45 transition-colors"
                >
                  <td className="pl-5 pr-2 py-3">
                    {isApt && (
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedNames((prev) => [...prev, pkg.name]);
                          } else {
                            setSelectedNames((prev) => prev.filter((n) => n !== pkg.name));
                          }
                        }}
                        className="rounded border-[var(--border-strong)] text-[var(--accent-signal)] cursor-pointer"
                      />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[var(--ink-primary)] text-sm">
                      {pkg.name}
                    </div>
                    {pkg.architecture && (
                      <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                        arch: {pkg.architecture}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill tone={pkg.ecosystem === "apt" ? "info" : "neutral"}>
                      {pkg.ecosystem}
                    </StatusPill>
                    {pkg.repository && (
                      <span className="ml-2 text-[11px] font-mono text-[var(--ink-muted)]">
                        {pkg.repository}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    <span className="text-[var(--ink-muted)] line-through mr-1.5">
                      {pkg.currentVersion}
                    </span>
                    <span className="text-[var(--ink-muted)] mr-1.5">→</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      {pkg.latestVersion}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {pkg.isSecurity ? (
                      <StatusPill tone="danger">Security</StatusPill>
                    ) : pkg.severity === "major" ? (
                      <StatusPill tone="warning">Major</StatusPill>
                    ) : pkg.severity === "minor" ? (
                      <StatusPill tone="info">Minor</StatusPill>
                    ) : (
                      <StatusPill tone="neutral">Patch</StatusPill>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      disabled={Boolean(upgradingKey)}
                      loading={isUpgradingThis}
                      onClick={() =>
                        handleUpgrade({
                          ecosystem: pkg.ecosystem === "npm-global" ? "npm-global" : "apt",
                          packages: [pkg.name],
                          label: rowKey,
                        })
                      }
                    >
                      {!isUpgradingThis && <ArrowUpCircle className="w-3.5 h-3.5" />}
                      <span>Upgrade</span>
                    </ActionButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}
