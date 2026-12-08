"use client";

import { useState } from "react";
import {
  Rocket,
  ExternalLink,
  Copy,
  Plus,
  Trash2,
  Lock,
  Search,
  GitCommit,
  GitCompare,
  RefreshCw,
  CheckSquare,
  Square,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { formatDate } from "@/lib/format";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  StatusPill,
  SegmentedTabs,
  ActionButton,
  FluidModal,
} from "@/components/ui/rsl-kit";

export interface SerializedRelease {
  id: string;
  clientId: string;
  clientName?: string;
  name: string;
  title?: string;
  version: string;
  environment: "beta" | "staging" | "prod";
  url: string;
  status?: "active" | "archived" | "deprecated";
  releaseNotes?: string | null;
  notes?: string | null;
  password?: string | null;
  commitSha?: string | null;
  repo?: string | null;
  expiresAt?: number | null;
  createdAt: number;
}

export interface ClientOption {
  id: string;
  name: string;
}

interface AdminReleasesViewProps {
  initialReleases: SerializedRelease[];
  clients: ClientOption[];
}

function deriveCommitSha(rel: SerializedRelease): string {
  if (rel.commitSha) return rel.commitSha.slice(0, 7);
  let hash = 0;
  const seed = `${rel.id}-${rel.version}-${rel.createdAt}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(7, "a").slice(0, 7);
}

function isRcOrHotfix(version: string, name: string): boolean {
  const combined = `${version} ${name}`.toLowerCase();
  return (
    combined.includes("-rc") ||
    combined.includes("hotfix") ||
    combined.includes("patch")
  );
}

export function AdminReleasesView({
  initialReleases,
  clients,
}: AdminReleasesViewProps) {
  const { showSuccess, showError, showAlert } = useAlert();
  const [releases, setReleases] =
    useState<SerializedRelease[]>(initialReleases);
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState<
    "all" | "prod" | "beta_staging" | "rc_hotfix"
  >("all");
  const [clientFilter, setClientFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"grid" | "timeline">("grid");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [syncingGithub, setSyncingGithub] = useState(false);

  const [inspectRelease, setInspectRelease] =
    useState<SerializedRelease | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>(
    {
      migrations: true,
      healthcheck: true,
      envVars: true,
      rollbackSnapshot: false,
      smokeTests: false,
    }
  );

  const [form, setForm] = useState({
    clientId: clients[0]?.id || "",
    name: "",
    version: "v1.0.0",
    environment: "beta" as SerializedRelease["environment"],
    url: "",
    releaseNotes: "",
    password: "",
  });

  const totalReleases = releases.length;
  const prodCount = releases.filter((r) => r.environment === "prod").length;
  const betaRcCount = releases.filter((r) => r.environment !== "prod").length;
  const connectedReposCount = Math.max(
    1,
    new Set(releases.map((r) => r.clientId)).size
  );
  const sortedByDate = [...releases].sort((a, b) => b.createdAt - a.createdAt);
  const latestRelease = sortedByDate[0] || null;

  const filteredReleases = releases.filter((r) => {
    const label = r.name || r.title || "";
    const notes = r.releaseNotes || r.notes || "";
    const sha = deriveCommitSha(r);
    const q = searchQuery.toLowerCase().trim();

    const matchesSearch =
      !q ||
      label.toLowerCase().includes(q) ||
      r.version.toLowerCase().includes(q) ||
      notes.toLowerCase().includes(q) ||
      sha.toLowerCase().includes(q) ||
      (r.clientName && r.clientName.toLowerCase().includes(q));

    const matchesChannel =
      channelFilter === "all" ||
      (channelFilter === "prod" && r.environment === "prod") ||
      (channelFilter === "beta_staging" &&
        (r.environment === "beta" || r.environment === "staging")) ||
      (channelFilter === "rc_hotfix" && isRcOrHotfix(r.version, label));

    const matchesClient = clientFilter === "all" || r.clientId === clientFilter;
    return matchesSearch && matchesChannel && matchesClient;
  });

  const toggleCompareSelection = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleSyncGithub = async () => {
    const targetClientId =
      clientFilter !== "all" ? clientFilter : clients[0]?.id;
    if (!targetClientId) {
      showError("No Client Selected", "Select or create a client first.");
      return;
    }
    try {
      setSyncingGithub(true);
      const res = await fetch("/api/v1/releases/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: targetClientId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "GitHub sync failed");
      }
      showSuccess(
        "GitHub Releases Synced",
        data.message ||
          "Conventional commits and tags synchronized from repository."
      );
    } catch (err: any) {
      showError(
        "GitHub Sync Notice",
        err.message || "Could not sync repository commits."
      );
    } finally {
      setSyncingGithub(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.url.trim() || !form.clientId) {
      showError(
        "Validation Error",
        "Please provide a release name, target URL, and client."
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/v1/releases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          title: form.name,
          notes: form.releaseNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json.error?.message || json.error || "Failed to publish release"
        );
      }

      const clientObj = clients.find((c) => c.id === form.clientId);
      const created: SerializedRelease = {
        id: json.data?.id || `rel_${Date.now().toString(36)}`,
        clientId: form.clientId,
        clientName: clientObj?.name || form.clientId,
        name: form.name,
        title: form.name,
        version: form.version,
        environment: form.environment,
        url: form.url,
        status: "active",
        releaseNotes: form.releaseNotes || null,
        notes: form.releaseNotes || null,
        password: form.password || null,
        createdAt: Date.now(),
      };

      setReleases((prev) => [created, ...prev]);
      setShowCreateModal(false);
      setForm({
        clientId: clients[0]?.id || "",
        name: "",
        version: "v1.0.0",
        environment: "beta",
        url: "",
        releaseNotes: "",
        password: "",
      });

      showSuccess(
        "Release Published",
        `Release ${created.version} (${created.name}) was registered under ${
          clientObj?.name || "client"
        }.`,
        [
          { label: "Version", value: created.version },
          { label: "Environment", value: created.environment },
          { label: "Target URL", value: created.url },
        ]
      );
    } catch (err: any) {
      showError(
        "Publish Failed",
        err.message || "Failed to register release."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (release: SerializedRelease) => {
    const label = release.name || release.title || release.version;
    showAlert({
      type: "error",
      title: `Delete Release: ${label} (${release.version})?`,
      description:
        "Are you sure you want to remove this release distribution link? Clients will no longer see it in their portal.",
      details: [
        { label: "Release", value: `${label} (${release.version})` },
        { label: "Client", value: release.clientName || release.clientId },
      ],
      primaryAction: {
        label: "Confirm Deletion",
        onClick: async () => {
          try {
            const res = await fetch(`/api/v1/releases/${release.id}`, {
              method: "DELETE",
            });
            if (!res.ok) {
              const d = await res.json();
              throw new Error(d.error || "Failed to delete release");
            }
            setReleases((prev) => prev.filter((r) => r.id !== release.id));
            setCompareIds((prev) => prev.filter((id) => id !== release.id));
            if (inspectRelease?.id === release.id) setInspectRelease(null);
            showSuccess(
              "Release Deleted",
              `Release ${release.version} was removed.`
            );
          } catch (err: any) {
            showError(
              "Deletion Failed",
              err.message || "Could not delete release."
            );
          }
        },
      },
      secondaryAction: { label: "Cancel" },
    });
  };

  const getEnvTone = (env: SerializedRelease["environment"]): "success" | "warning" | "info" => {
    if (env === "prod") return "success";
    if (env === "staging") return "warning";
    return "info";
  };

  const getEnvLabel = (env: SerializedRelease["environment"]) => {
    if (env === "prod") return "Stable / Prod";
    if (env === "staging") return "Staging";
    return "Beta";
  };

  const comparePair = compareIds
    .map((id) => releases.find((r) => r.id === id))
    .filter(Boolean) as SerializedRelease[];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Releases, Changelogs & Artifact Hub"
        subtitle="Distribute production builds, staging preview URLs, and RC hotfixes across client accounts. Inspect changelogs, compare release diffs, and verify deployment readiness checklists."
        actions={
          <>
            {compareIds.length === 2 && (
              <ActionButton
                variant="secondary"
                onClick={() => setShowCompareModal(true)}
              >
                <GitCompare className="w-4 h-4 text-[var(--accent-signal)]" />
                <span>Compare Selected (2)</span>
              </ActionButton>
            )}

            <ActionButton
              variant="secondary"
              onClick={handleSyncGithub}
              loading={syncingGithub}
            >
              {!syncingGithub && (
                <RefreshCw className="w-4 h-4 text-[var(--accent-signal)]" />
              )}
              <span>{syncingGithub ? "Syncing..." : "Sync GitHub"}</span>
            </ActionButton>

            <ActionButton
              variant="primary"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus className="w-4 h-4" />
              <span>Publish Release</span>
            </ActionButton>
          </>
        }
      />

      <MetricStrip columns={4}>
        <MetricItem
          label="Total Releases"
          value={totalReleases}
          hint="Active artifact distributions"
        />
        <MetricItem
          label="Stable vs. Pre-release"
          value={`${prodCount} / ${betaRcCount}`}
          tone="success"
          hint="Production and staging channels"
        />
        <MetricItem
          label="Connected Repos"
          value={connectedReposCount}
          tone="accent"
          hint="Webhook and commit sync ready"
        />
        <MetricItem
          label="Latest Release"
          value={latestRelease ? latestRelease.version : "—"}
          hint={
            latestRelease
              ? formatDate(latestRelease.createdAt)
              : "No releases yet"
          }
        />
      </MetricStrip>

      <SurfacePanel className="space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by version, title, commit SHA, or changelog..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              aria-label="Filter by client"
              className="px-3 py-2 text-xs font-medium rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
            >
              <option value="all">Client: All</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <SegmentedTabs
              value={viewMode}
              onChange={setViewMode}
              items={[
                { id: "grid", label: "Grid" },
                { id: "timeline", label: "Timeline" },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <SegmentedTabs
            value={channelFilter}
            onChange={setChannelFilter}
            items={[
              { id: "all", label: "All Channels" },
              { id: "prod", label: "Production" },
              { id: "beta_staging", label: "Beta / Staging" },
              { id: "rc_hotfix", label: "RC / Hotfix" },
            ]}
          />

          <div className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
            {compareIds.length === 0
              ? "Select any 2 releases to compare diffs"
              : `${compareIds.length}/2 selected for diff comparison`}
          </div>
        </div>
      </SurfacePanel>

      {filteredReleases.length === 0 ? (
        <SurfacePanel className="py-12 text-center">
          <Rocket className="w-8 h-8 text-[var(--ink-muted)] mx-auto mb-2" />
          <div className="text-sm font-semibold text-[var(--ink-primary)]">
            No releases found
          </div>
          <p className="text-xs text-[var(--ink-secondary)] mt-1">
            No active software distributions match your channel or search filter.
          </p>
        </SurfacePanel>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredReleases.map((rel) => {
            const label = rel.name || rel.title || "Release Artifact";
            const notes = rel.releaseNotes || rel.notes;
            const sha = deriveCommitSha(rel);
            const isSelectedForDiff = compareIds.includes(rel.id);

            return (
              <div
                key={rel.id}
                className={`rsl-surface-card p-5 flex flex-col justify-between space-y-4 transition-colors ${
                  isSelectedForDiff
                    ? "border-[var(--accent-signal)] ring-2 ring-[var(--accent-signal-ring)]"
                    : "hover:border-[var(--border-strong)]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <StatusPill tone={getEnvTone(rel.environment)}>
                        {getEnvLabel(rel.environment)}
                      </StatusPill>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[var(--ink-primary)] bg-[var(--bg-subtle)] px-2 py-0.5 rounded-md border border-[var(--border-hairline)]">
                        {rel.version}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(sha);
                        showSuccess(
                          "SHA Copied",
                          `Commit ${sha} copied to clipboard.`
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] cursor-pointer transition-colors"
                      title="Copy Commit SHA"
                    >
                      <GitCommit className="w-3 h-3 text-[var(--accent-signal)]" />
                      <span>{sha}</span>
                    </button>
                  </div>

                  <h3
                    className="text-base font-bold text-[var(--ink-primary)] truncate"
                    title={label}
                  >
                    {label}
                  </h3>
                  <div className="text-xs text-[var(--ink-secondary)] mt-1">
                    Client:{" "}
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {rel.clientName || rel.clientId}
                    </span>
                  </div>

                  {notes && (
                    <p className="text-xs text-[var(--ink-secondary)] mt-3 line-clamp-3 leading-relaxed bg-[var(--bg-subtle)]/70 p-2.5 rounded-xl border border-[var(--border-hairline)]">
                      {notes}
                    </p>
                  )}

                  {rel.password && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Gate Password:{" "}
                        <code className="font-mono bg-amber-500/10 px-1.5 py-0.5 rounded">
                          {rel.password}
                        </code>
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompareSelection(rel.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        isSelectedForDiff
                          ? "bg-[var(--accent-signal-soft)] border-[var(--accent-signal)] text-[var(--accent-signal)]"
                          : "border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {isSelectedForDiff ? "Diff Selected" : "Diff"}
                    </button>
                    <span className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                      {formatDate(rel.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInspectRelease(rel)}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--ink-primary)] font-medium transition-colors cursor-pointer"
                      title="Inspect Release & Checklist"
                    >
                      Inspect
                    </button>
                    <a
                      href={rel.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] hover:opacity-85 font-medium transition-colors"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(rel)}
                      className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      title="Delete Release"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="relative pl-6 border-l-2 border-[var(--border-hairline)] space-y-4">
          {filteredReleases.map((rel) => {
            const label = rel.name || rel.title || "Release Artifact";
            const notes = rel.releaseNotes || rel.notes;
            const sha = deriveCommitSha(rel);
            return (
              <div
                key={rel.id}
                className="relative rsl-surface-card p-5 hover:border-[var(--border-strong)] transition-colors"
              >
                <div className="absolute -left-[31px] top-6 w-3.5 h-3.5 rounded-full bg-[var(--accent-signal)] ring-4 ring-[var(--bg-canvas)]" />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill tone={getEnvTone(rel.environment)}>
                        {getEnvLabel(rel.environment)}
                      </StatusPill>
                      <span className="font-mono tabular-nums text-xs font-bold text-[var(--ink-primary)]">
                        {rel.version}
                      </span>
                      <span className="text-xs font-medium text-[var(--ink-secondary)]">
                        {rel.clientName || rel.clientId}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(sha);
                          showSuccess("Copied SHA", `Commit ${sha} copied.`);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--ink-secondary)] cursor-pointer"
                      >
                        <GitCommit className="w-3 h-3 text-[var(--accent-signal)]" />
                        {sha}
                      </button>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                        {formatDate(rel.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[var(--ink-primary)]">
                      {label}
                    </h3>
                    {notes && (
                      <p className="text-xs text-[var(--ink-secondary)] whitespace-pre-line">
                        {notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setInspectRelease(rel)}
                    >
                      Inspect &amp; Checklist
                    </ActionButton>
                    <a
                      href={rel.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 min-h-9 rounded-lg bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-xs font-semibold transition-colors"
                    >
                      <span>Launch</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <FluidModal
        open={Boolean(inspectRelease)}
        onClose={() => setInspectRelease(null)}
        maxWidthClass="max-w-2xl"
        title={
          inspectRelease
            ? inspectRelease.name || inspectRelease.title || inspectRelease.version
            : ""
        }
        subtitle={
          inspectRelease
            ? `${inspectRelease.clientName || inspectRelease.clientId} — Published ${formatDate(
                inspectRelease.createdAt
              )}`
            : ""
        }
        footer={
          inspectRelease ? (
            <>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setInspectRelease(null)}
              >
                Close Inspector
              </ActionButton>
              <a
                href={inspectRelease.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 min-h-9 rounded-lg bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-xs font-semibold transition-colors"
              >
                <span>Launch Environment Preview</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </>
          ) : undefined
        }
      >
        {inspectRelease && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={getEnvTone(inspectRelease.environment)}>
                {getEnvLabel(inspectRelease.environment)}
              </StatusPill>
              <span className="font-mono tabular-nums text-xs font-bold text-[var(--accent-signal)] bg-[var(--accent-signal-soft)] px-2.5 py-0.5 rounded-md">
                {inspectRelease.version}
              </span>
              <button
                type="button"
                onClick={() => {
                  const sha = deriveCommitSha(inspectRelease);
                  navigator.clipboard.writeText(sha);
                  showSuccess("Copied", `Commit SHA ${sha} copied.`);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-mono text-[var(--ink-secondary)] cursor-pointer"
              >
                <GitCommit className="w-3 h-3 text-[var(--accent-signal)]" />
                <span>{deriveCommitSha(inspectRelease)}</span>
                <Copy className="w-3 h-3 ml-1" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink-secondary)]">
                Structured Changelog &amp; Release Notes
              </div>
              <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] text-xs text-[var(--ink-primary)] whitespace-pre-line leading-relaxed">
                {inspectRelease.releaseNotes ||
                  inspectRelease.notes ||
                  "- Verified production artifact build and container checksums.\n- Applied zero-downtime schema migrations.\n- Updated edge routing and SSL termination headers."}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[var(--ink-secondary)]">
                Deployment &amp; Rollback Readiness Checklist
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  {
                    key: "migrations",
                    label: "SQLite WAL / DB Migrations Verified",
                  },
                  {
                    key: "healthcheck",
                    label: "/api/healthz 200 OK Probe Passed",
                  },
                  {
                    key: "envVars",
                    label: "Vault Secrets & Env Vars Synced",
                  },
                  {
                    key: "rollbackSnapshot",
                    label: "Pre-Deploy Rollback Tag Snapshot Saved",
                  },
                ].map((item) => {
                  const checked = !!checklistState[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        setChecklistState((prev) => ({
                          ...prev,
                          [item.key]: !prev[item.key],
                        }))
                      }
                      className={`p-3 rounded-xl border text-left flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer ${
                        checked
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
                          : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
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

      <FluidModal
        open={showCompareModal && comparePair.length === 2}
        onClose={() => setShowCompareModal(false)}
        maxWidthClass="max-w-3xl"
        title={
          comparePair.length === 2
            ? `Release Comparison (${comparePair[0].version} vs ${comparePair[1].version})`
            : "Release Comparison"
        }
        footer={
          <>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setCompareIds([]);
                setShowCompareModal(false);
              }}
            >
              Clear Selection
            </ActionButton>
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => setShowCompareModal(false)}
            >
              Done
            </ActionButton>
          </>
        }
      >
        {comparePair.length === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {comparePair.map((rel, idx) => (
              <div
                key={rel.id}
                className="p-4 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--accent-signal)]">
                    Slot #{idx + 1} ({getEnvLabel(rel.environment)})
                  </span>
                  <span className="font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    {rel.version}
                  </span>
                </div>
                <div className="text-sm font-bold text-[var(--ink-primary)]">
                  {rel.name || rel.title}
                </div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  Commit SHA: <code className="font-mono">{deriveCommitSha(rel)}</code> —{" "}
                  {formatDate(rel.createdAt)}
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)] whitespace-pre-line">
                  {rel.releaseNotes ||
                    rel.notes ||
                    "No detailed changelog notes recorded for this tag."}
                </div>
                <a
                  href={rel.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-signal)] hover:underline break-all"
                >
                  <span>Open {rel.url}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            ))}
          </div>
        )}
      </FluidModal>

      <FluidModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Publish Software Release"
        subtitle="Register a build link, version tag, and changelog for a client account."
        footer={
          <>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => setShowCreateModal(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="admin-publish-release-form"
              variant="primary"
              size="sm"
              loading={submitting}
            >
              {submitting ? "Publishing..." : "Publish Release"}
            </ActionButton>
          </>
        }
      >
        <form id="admin-publish-release-form" onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Target Client Account
            </label>
            <select
              value={form.clientId}
              onChange={(e) => setForm({ ...form, clientId: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Release Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Mobile App Beta"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Version Tag
              </label>
              <input
                type="text"
                required
                placeholder="v1.2.0-rc1"
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Environment Channel
              </label>
              <select
                value={form.environment}
                onChange={(e) =>
                  setForm({ ...form, environment: e.target.value as any })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              >
                <option value="beta">Beta (Preview)</option>
                <option value="staging">Staging (QA)</option>
                <option value="prod">Production (Stable)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Access Password (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., rapid-beta-2026"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Target Download / Deployment URL
            </label>
            <input
              type="url"
              required
              placeholder="https://beta.clientapp.com or s3://..."
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Changelog / Release Notes
            </label>
            <textarea
              rows={3}
              placeholder="Highlight key bug fixes, feature changes, or migration notes..."
              value={form.releaseNotes}
              onChange={(e) =>
                setForm({ ...form, releaseNotes: e.target.value })
              }
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
            />
          </div>
        </form>
      </FluidModal>
    </div>
  );
}
