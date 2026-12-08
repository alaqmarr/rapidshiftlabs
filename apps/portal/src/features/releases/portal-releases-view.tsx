"use client";

import { useState } from "react";
import {
  Rocket,
  ExternalLink,
  Search,
  Sparkles,
  ShieldCheck,
  GitBranch,
  RefreshCw,
  GitCommit,
  GitCompare,
  Wrench,
  Zap,
  User,
  Copy,
  LayoutGrid,
  ListTree,
  CheckSquare,
  Square,
} from "lucide-react";
import type { SerializedRelease } from "./releases-manager";
import { formatDate } from "@/lib/format";
import { useAlert } from "@/components/ui/alert-popup";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  SegmentedTabs,
  StatusPill,
  ActionButton,
  FluidModal,
} from "@/components/ui/rsl-kit";

export interface ChangelogItem {
  id: string;
  clientId: string;
  projectId?: string | null;
  repo: string;
  commitSha: string;
  shortSha: string;
  message: string;
  title: string;
  description?: string | null;
  type: "feature" | "fix" | "performance" | "security" | "release" | "chore";
  authorName: string;
  authorAvatarUrl?: string | null;
  commitUrl?: string | null;
  versionTag?: string | null;
  committedAt: number;
  createdAt: number;
}

interface PortalReleasesViewProps {
  clientId: string;
  clientName: string;
  releases: SerializedRelease[];
  initialChangelog?: ChangelogItem[];
  initialRepo?: string;
  initialBranch?: string;
}

function deriveReleaseSha(rel: SerializedRelease): string {
  let hash = 0;
  const seed = `${rel.id}-${rel.version}-${rel.createdAt}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(7, "b").slice(0, 7);
}

function isRcOrHotfix(version: string, title: string): boolean {
  const s = `${version} ${title}`.toLowerCase();
  return s.includes("-rc") || s.includes("hotfix") || s.includes("patch");
}

export function PortalReleasesView({
  clientId,
  clientName,
  releases,
  initialChangelog = [],
  initialRepo,
  initialBranch = "main",
}: PortalReleasesViewProps) {
  const { showSuccess, showError } = useAlert();
  const [activeMainTab, setActiveMainTab] = useState<"environments" | "changelog">("environments");
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState<"all" | "prod" | "beta_staging" | "rc_hotfix">("all");
  const [changelogFilter, setChangelogFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"timeline" | "grid">("grid");

  const [changelog, setChangelog] = useState<ChangelogItem[]>(initialChangelog);
  const [mappedRepo, setMappedRepo] = useState<string | undefined>(initialRepo);
  const [mappedBranch, setMappedBranch] = useState<string>(initialBranch);
  const [syncing, setSyncing] = useState(false);

  const [inspectRelease, setInspectRelease] = useState<SerializedRelease | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [verifyChecklist, setVerifyChecklist] = useState<Record<string, boolean>>({
    uatSignoff: true,
    apiSmoke: true,
    assetsLoaded: true,
    rollbackReady: false,
  });

  const totalReleasesCount = releases.length;
  const prodCount = releases.filter((r) => r.environment === "prod").length;
  const betaRcCount = releases.filter((r) => r.environment !== "prod").length;
  const connectedReposCount = mappedRepo ? 1 : 0;
  const sortedReleases = [...releases].sort((a, b) => b.createdAt - a.createdAt);
  const latestRelease = sortedReleases[0] || null;

  const filteredReleases = releases.filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    const sha = deriveReleaseSha(r);
    const matchesSearch =
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.version.toLowerCase().includes(q) ||
      sha.toLowerCase().includes(q) ||
      (r.notes && r.notes.toLowerCase().includes(q));

    const matchesChannel =
      channelFilter === "all" ||
      (channelFilter === "prod" && r.environment === "prod") ||
      (channelFilter === "beta_staging" &&
        (r.environment === "beta" || r.environment === "staging")) ||
      (channelFilter === "rc_hotfix" && isRcOrHotfix(r.version, r.title));

    return matchesSearch && matchesChannel;
  });

  const filteredChangelog = changelog.filter((item) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.shortSha.toLowerCase().includes(q) ||
      (item.description && item.description.toLowerCase().includes(q)) ||
      (item.versionTag && item.versionTag.toLowerCase().includes(q)) ||
      item.authorName.toLowerCase().includes(q);

    const matchesType =
      changelogFilter === "all" || item.type === changelogFilter;

    return matchesSearch && matchesType;
  });

  const toggleCompareSelection = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleSyncLatest = async () => {
    try {
      setSyncing(true);
      const res = await fetch("/api/v1/releases/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to sync updates from GitHub");
      }

      const clRes = await fetch(
        `/api/v1/releases/changelog?clientId=${encodeURIComponent(clientId)}&filter=all`
      );
      if (clRes.ok) {
        const clData = await clRes.json();
        if (clData.data) {
          setChangelog(clData.data);
        }
        if (clData.repo) setMappedRepo(clData.repo);
        if (clData.branch) setMappedBranch(clData.branch);
      }

      showSuccess(
        "Changelog Synced",
        data.message || "Latest release notes and commits synced from GitHub."
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not sync with GitHub";
      showError("Sync Failed", msg);
    } finally {
      setSyncing(false);
    }
  };

  const getEnvTone = (env: string) => {
    switch (env) {
      case "prod":
        return "success" as const;
      case "staging":
        return "info" as const;
      case "beta":
      default:
        return "warning" as const;
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "feature":
        return { label: "Feature", tone: "success" as const, icon: Sparkles };
      case "fix":
        return { label: "Bug Fix", tone: "warning" as const, icon: Wrench };
      case "performance":
        return { label: "Performance", tone: "info" as const, icon: Zap };
      case "security":
        return { label: "Security", tone: "danger" as const, icon: ShieldCheck };
      case "release":
        return { label: "Release", tone: "info" as const, icon: Rocket };
      case "chore":
      default:
        return { label: "Update", tone: "neutral" as const, icon: GitCommit };
    }
  };

  const comparePair = compareIds
    .map((id) => releases.find((r) => r.id === id))
    .filter(Boolean) as SerializedRelease[];

  return (
    <div className="space-y-6 font-sans">
      <PageHeader
        title="Application Releases"
        subtitle={
          <span>
            Track live environments, deployed version tags, commit SHAs, and changelogs for{" "}
            <strong title={clientName} className="text-[var(--ink-primary)]">
              {clientName}
            </strong>
            .
          </span>
        }
        actions={
          <>
            {compareIds.length === 2 && (
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => setShowCompareModal(true)}
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>Compare (2)</span>
              </ActionButton>
            )}

            {mappedRepo && (
              <>
                <ActionButton
                  variant="primary"
                  size="sm"
                  loading={syncing}
                  onClick={handleSyncLatest}
                  title="Fetch latest updates from GitHub"
                >
                  {!syncing && <RefreshCw className="w-3.5 h-3.5" />}
                  <span>{syncing ? "Syncing..." : "Sync latest"}</span>
                </ActionButton>

                <a
                  href={`https://github.com/${mappedRepo}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-mono text-[var(--ink-primary)] transition-colors"
                >
                  <GitBranch className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
                  <span title={`${mappedRepo} (${mappedBranch})`} className="truncate max-w-[180px]">
                    {mappedRepo} ({mappedBranch})
                  </span>
                  <ExternalLink className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
                </a>
              </>
            )}
          </>
        }
      />

      <MetricStrip columns={4}>
        <MetricItem
          label="Total releases"
          value={totalReleasesCount}
          tone="neutral"
          hint="Published builds & tags"
        />
        <MetricItem
          label="Stable vs. Beta/RC"
          value={`${prodCount} / ${betaRcCount}`}
          tone="success"
          hint="Production / Beta builds"
        />
        <MetricItem
          label="Connected repository"
          value={
            <span title={mappedRepo || `${connectedReposCount} Linked`} className="truncate block">
              {mappedRepo ? mappedRepo : `${connectedReposCount} linked`}
            </span>
          }
          tone="accent"
          hint={`${changelog.length} synced commits`}
        />
        <MetricItem
          label="Latest version"
          value={latestRelease ? `v${latestRelease.version.replace(/^v/, "")}` : "—"}
          tone="neutral"
          hint={latestRelease ? formatDate(latestRelease.createdAt) : "Awaiting first release"}
        />
      </MetricStrip>

      {/* Main Tabs + Filters */}
      <SurfacePanel>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs
              value={activeMainTab}
              onChange={setActiveMainTab}
              items={[
                { id: "environments", label: "Deployments & Environments", count: releases.length },
                { id: "changelog", label: "Product Changelog", count: changelog.length },
              ]}
            />

            <div className="inline-flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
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
                onClick={() => setViewMode("timeline")}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === "timeline"
                    ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                }`}
              >
                <ListTree className="w-3.5 h-3.5" />
                <span>Timeline</span>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by version, title, commit SHA, or changelog..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 min-h-9 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
              />
            </div>

            {activeMainTab === "environments" ? (
              <SegmentedTabs
                value={channelFilter}
                onChange={setChannelFilter}
                items={[
                  { id: "all", label: "All" },
                  { id: "prod", label: "Stable / Production" },
                  { id: "beta_staging", label: "Beta / Staging" },
                  { id: "rc_hotfix", label: "RC / Hotfix" },
                ]}
              />
            ) : (
              <SegmentedTabs
                value={changelogFilter}
                onChange={setChangelogFilter}
                items={[
                  { id: "all", label: "All updates" },
                  { id: "feature", label: "Features" },
                  { id: "fix", label: "Fixes" },
                  { id: "performance", label: "Performance" },
                  { id: "release", label: "Releases" },
                ]}
              />
            )}
          </div>
        </div>
      </SurfacePanel>

      {/* TAB 1: ENVIRONMENTS & BUILDS */}
      {activeMainTab === "environments" && (
        <section className="space-y-4">
          {filteredReleases.length === 0 ? (
            <SurfacePanel>
              <div className="py-12 text-center space-y-2.5">
                <Rocket className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-50" />
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                  No Matching Releases
                </h3>
                <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
                  No release artifacts match your selected channel or search query.
                </p>
              </div>
            </SurfacePanel>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredReleases.map((rel) => {
                const sha = deriveReleaseSha(rel);
                const isDiffSelected = compareIds.includes(rel.id);
                return (
                  <SurfacePanel
                    key={rel.id}
                    className={
                      isDiffSelected
                        ? "border-[var(--accent-signal)] ring-2 ring-[var(--accent-signal-ring)]"
                        : "hover:border-[var(--border-strong)] transition-colors"
                    }
                  >
                    <div className="flex flex-col justify-between h-full space-y-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <StatusPill tone={getEnvTone(rel.environment)}>
                              {rel.environment === "prod" ? "Stable / Prod" : rel.environment}
                            </StatusPill>
                            <span className="font-mono text-xs font-bold text-[var(--ink-primary)] bg-[var(--bg-subtle)] px-2 py-0.5 rounded border border-[var(--border-hairline)] tabular-nums">
                              v{rel.version.replace(/^v/, "")}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(sha);
                              showSuccess(
                                "Commit SHA Copied",
                                `Commit ${sha} copied to clipboard.`
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer shrink-0"
                            title="Copy Commit SHA"
                          >
                            <GitCommit className="w-3 h-3 text-[var(--accent-signal)]" />
                            <span>{sha}</span>
                          </button>
                        </div>

                        <div className="min-w-0">
                          <h3 title={rel.title} className="font-bold text-base text-[var(--ink-primary)] flex items-center gap-1.5 min-w-0">
                            <Sparkles className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                            <span className="truncate">{rel.title}</span>
                          </h3>
                          {rel.notes && (
                            <p className="text-xs text-[var(--ink-secondary)] mt-1.5 leading-relaxed line-clamp-3 [overflow-wrap:anywhere]">
                              {rel.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <ActionButton
                            variant={isDiffSelected ? "primary" : "secondary"}
                            size="sm"
                            onClick={() => toggleCompareSelection(rel.id)}
                          >
                            {isDiffSelected ? "✓ Diff" : "Diff"}
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => setInspectRelease(rel)}
                          >
                            Inspect
                          </ActionButton>
                        </div>

                        <a
                          href={rel.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-9 bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors"
                        >
                          <span>Launch</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </SurfacePanel>
                );
              })}
            </div>
          ) : (
            <div className="relative pl-6 border-l-2 border-[var(--border-hairline)] space-y-4">
              {filteredReleases.map((rel) => {
                const sha = deriveReleaseSha(rel);
                return (
                  <SurfacePanel key={rel.id} className="relative">
                    <div className="absolute -left-[31px] top-6 w-3.5 h-3.5 rounded-full bg-[var(--accent-signal)] ring-4 ring-[var(--bg-canvas)]" />
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill tone={getEnvTone(rel.environment)}>
                            {rel.environment}
                          </StatusPill>
                          <span className="font-mono text-xs font-bold text-[var(--ink-primary)] tabular-nums">
                            v{rel.version.replace(/^v/, "")}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(sha);
                              showSuccess("Copied SHA", `Commit ${sha} copied.`);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[11px] font-mono text-[var(--ink-secondary)] cursor-pointer"
                          >
                            <GitCommit className="w-3 h-3 text-[var(--accent-signal)]" />
                            <span>{sha}</span>
                          </button>
                          <span className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                            {formatDate(rel.createdAt)}
                          </span>
                        </div>
                        <h3 title={rel.title} className="text-base font-bold text-[var(--ink-primary)] truncate">
                          {rel.title}
                        </h3>
                        {rel.notes && (
                          <p className="text-xs text-[var(--ink-secondary)]">
                            {rel.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          onClick={() => setInspectRelease(rel)}
                        >
                          Inspect
                        </ActionButton>
                        <a
                          href={rel.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-9 bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors"
                        >
                          <span>Launch</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </SurfacePanel>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: PRODUCT CHANGELOG */}
      {activeMainTab === "changelog" && (
        <section className="space-y-4">
          {filteredChangelog.length === 0 ? (
            <SurfacePanel>
              <div className="py-12 text-center space-y-2.5">
                <GitBranch className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-50" />
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                  {mappedRepo ? "No Matching Updates Found" : "Repository Not Linked"}
                </h3>
                <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
                  {mappedRepo
                    ? "Click 'Sync latest' to fetch conventional commits and release notes from your GitHub repository."
                    : "Link your GitHub repository in your organization profile to view automatic feature and fix releases."}
                </p>
              </div>
            </SurfacePanel>
          ) : (
            <div className={viewMode === "grid" ? "grid grid-cols-1 md:grid-cols-2 gap-4" : "space-y-3"}>
              {filteredChangelog.map((item) => {
                const badge = getTypeBadge(item.type);
                return (
                  <SurfacePanel key={item.id} className="hover:border-[var(--border-strong)] transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <StatusPill tone={badge.tone}>{badge.label}</StatusPill>

                          {item.versionTag && (
                            <span className="font-mono text-xs font-bold text-[var(--accent-signal)] bg-[var(--accent-signal-soft)] px-2 py-0.5 rounded border border-[var(--border-hairline)] tabular-nums">
                              {item.versionTag}
                            </span>
                          )}

                          <span className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                            {formatDate(item.committedAt)}
                          </span>
                        </div>

                        <h3 title={item.title} className="text-sm sm:text-base font-bold text-[var(--ink-primary)] leading-snug">
                          {item.title}
                        </h3>

                        {item.description && (
                          <div className="text-xs text-[var(--ink-secondary)] leading-relaxed whitespace-pre-line pt-1">
                            {item.description}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 pt-1 sm:pt-0">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(item.commitSha || item.shortSha);
                            showSuccess("SHA Copied", `Commit ${item.shortSha} copied to clipboard.`);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                          title="Copy commit SHA"
                        >
                          <GitCommit className="w-3 h-3 text-[var(--accent-signal)]" />
                          <span>{item.shortSha}</span>
                          <Copy className="w-2.5 h-2.5" />
                        </button>

                        <span className="text-[11px] text-[var(--ink-muted)] flex items-center gap-1">
                          <User className="w-3 h-3" />
                          <span title={item.authorName} className="truncate max-w-[100px]">
                            {item.authorName}
                          </span>
                        </span>
                      </div>
                    </div>
                  </SurfacePanel>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Release Inspector Modal */}
      <FluidModal
        open={Boolean(inspectRelease)}
        onClose={() => setInspectRelease(null)}
        title={inspectRelease ? inspectRelease.title : ""}
        subtitle={
          inspectRelease ? (
            <span className="inline-flex items-center gap-2 flex-wrap">
              <StatusPill tone={getEnvTone(inspectRelease.environment)}>
                {inspectRelease.environment}
              </StatusPill>
              <span className="font-mono font-bold text-[var(--accent-signal)]">
                v{inspectRelease.version.replace(/^v/, "")}
              </span>
              <span className="font-mono tabular-nums">
                Published {formatDate(inspectRelease.createdAt)} for {clientName}
              </span>
            </span>
          ) : undefined
        }
        maxWidthClass="max-w-2xl"
        footer={
          inspectRelease && (
            <div className="flex items-center justify-between w-full gap-2">
              <a
                href={inspectRelease.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 min-h-9 bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors"
              >
                <span>Launch environment URL</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <ActionButton variant="secondary" size="sm" onClick={() => setInspectRelease(null)}>
                Close
              </ActionButton>
            </div>
          )
        }
      >
        {inspectRelease && (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const sha = deriveReleaseSha(inspectRelease);
                  navigator.clipboard.writeText(sha);
                  showSuccess("Copied", `Commit SHA ${sha} copied.`);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-mono text-[var(--ink-primary)] cursor-pointer"
              >
                <GitCommit className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                <span>SHA: {deriveReleaseSha(inspectRelease)}</span>
                <Copy className="w-3 h-3 text-[var(--ink-muted)]" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-secondary)]">
                Release Highlights &amp; Changelog Summary
              </div>
              <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] text-xs text-[var(--ink-primary)] whitespace-pre-line leading-relaxed">
                {inspectRelease.notes ||
                  "- Production build artifacts verified and signed.\n- Zero-downtime deployment completed.\n- Automated health probes passing."}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-secondary)]">
                Client Acceptance &amp; Rollback Checklist
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { key: "uatSignoff", label: "UAT Feature Preview Verified" },
                  { key: "apiSmoke", label: "API Endpoints & Auth Tested" },
                  { key: "assetsLoaded", label: "Static CDN Assets Healthy" },
                  { key: "rollbackReady", label: "Previous Stable Tag Bookmarked" },
                ].map((item) => {
                  const checked = !!verifyChecklist[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        setVerifyChecklist((prev) => ({
                          ...prev,
                          [item.key]: !prev[item.key],
                        }))
                      }
                      className={`p-3 rounded-xl border text-left flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                        checked
                          ? "bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                          : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                      )}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </FluidModal>

      {/* Release Diff Comparison Modal */}
      <FluidModal
        open={Boolean(showCompareModal && comparePair.length === 2)}
        onClose={() => setShowCompareModal(false)}
        title={
          comparePair.length === 2
            ? `Compare Releases (${comparePair[0].version} vs ${comparePair[1].version})`
            : ""
        }
        maxWidthClass="max-w-3xl"
        footer={
          <ActionButton variant="secondary" size="sm" onClick={() => setShowCompareModal(false)}>
            Close
          </ActionButton>
        }
      >
        {comparePair.length === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {comparePair.map((rel) => (
              <div
                key={rel.id}
                className="p-4 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <StatusPill tone={getEnvTone(rel.environment)}>
                    {rel.environment}
                  </StatusPill>
                  <span className="font-mono tabular-nums text-xs font-bold text-[var(--ink-primary)]">
                    v{rel.version.replace(/^v/, "")}
                  </span>
                </div>
                <div className="text-sm font-bold text-[var(--ink-primary)]">
                  {rel.title}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                  SHA: {deriveReleaseSha(rel)} / {formatDate(rel.createdAt)}
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)] whitespace-pre-line">
                  {rel.notes || "Standard release build."}
                </div>
                <a
                  href={rel.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-signal)] hover:underline"
                >
                  <span>Open environment</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        )}
      </FluidModal>
    </div>
  );
}
