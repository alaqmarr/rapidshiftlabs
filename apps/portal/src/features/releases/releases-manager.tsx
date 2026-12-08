"use client";

import { useState } from "react";
import {
  Rocket,
  Plus,
  ExternalLink,
  Trash2,
  Search,
  Sparkles,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { formatDate } from "@/lib/format";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  DataTableShell,
  StatusPill,
  ActionButton,
  FluidModal,
} from "@/components/ui/rsl-kit";

export interface SerializedRelease {
  id: string;
  clientId: string;
  clientName?: string;
  title: string;
  version: string;
  environment: "beta" | "staging" | "prod";
  url: string;
  notes?: string | null;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ClientOption {
  id: string;
  name: string;
}

interface ReleasesManagerProps {
  initialReleases: SerializedRelease[];
  clients: ClientOption[];
}

export function ReleasesManager({ initialReleases, clients }: ReleasesManagerProps) {
  const [releases, setReleases] = useState<SerializedRelease[]>(initialReleases);
  const [searchQuery, setSearchQuery] = useState("");
  const [envFilter, setEnvFilter] = useState<string>("all");
  const [clientFilter, setClientFilter] = useState<string>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { showAlert, showSuccess, showError } = useAlert();

  const [form, setForm] = useState<{
    clientId: string;
    title: string;
    version: string;
    environment: "beta" | "staging" | "prod";
    url: string;
    notes: string;
  }>({
    clientId: clients[0]?.id || "",
    title: "",
    version: "",
    environment: "staging",
    url: "",
    notes: "",
  });

  const filteredReleases = releases.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.version.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.clientName && r.clientName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (r.notes && r.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesEnv = envFilter === "all" || r.environment === envFilter;
    const matchesClient = clientFilter === "all" || r.clientId === clientFilter;
    return matchesSearch && matchesEnv && matchesClient;
  });

  const totalCount = releases.length;
  const prodCount = releases.filter((r) => r.environment === "prod").length;
  const stagingCount = releases.filter((r) => r.environment === "staging").length;
  const betaCount = releases.filter((r) => r.environment === "beta").length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch("/api/v1/releases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to publish release");
      }

      setReleases([data.data, ...releases]);
      setShowCreateModal(false);
      setForm({
        clientId: clients[0]?.id || "",
        title: "",
        version: "",
        environment: "staging",
        url: "",
        notes: "",
      });

      showSuccess("Release Published", `Release ${data.data.version} published successfully.`);
    } catch (err: any) {
      showError("Publication Error", err.message || "An unexpected error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (rel: SerializedRelease) => {
    showAlert({
      title: `Delete Release ${rel.version}?`,
      description: `Are you sure you want to delete "${rel.title}" (${rel.version})? Clients will no longer see this deployment link.`,
      type: "warning",
      primaryAction: {
        label: "Delete Release",
        onClick: async () => {
          try {
            const res = await fetch(`/api/v1/releases/${rel.id}`, { method: "DELETE" });
            if (!res.ok) {
              const data = await res.json();
              throw new Error(data.error?.message || "Failed to delete release");
            }
            setReleases(releases.filter((r) => r.id !== rel.id));
            showSuccess("Release Deleted", `Release ${rel.version} removed from directory.`);
          } catch (err: any) {
            showError("Deletion Failed", err.message || "Could not delete release");
          }
        },
      },
      secondaryAction: { label: "Cancel" },
    });
  };

  const getEnvTone = (env: string): "success" | "info" | "warning" => {
    switch (env) {
      case "prod":
        return "success";
      case "staging":
        return "info";
      default:
        return "warning";
    }
  };

  const getEnvLabel = (env: string) => {
    switch (env) {
      case "prod":
        return "Production";
      case "staging":
        return "Staging";
      default:
        return "Beta";
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Releases & Environments"
        subtitle="Publish and manage production, staging, and beta preview links for client accounts."
        actions={
          <ActionButton
            variant="primary"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus className="w-4 h-4" />
            <span>Publish Release</span>
          </ActionButton>
        }
      />

      <MetricStrip columns={4}>
        <MetricItem
          label="Total Releases"
          value={totalCount}
          hint="All published distributions"
        />
        <MetricItem
          label="Production"
          value={prodCount}
          tone="success"
          hint="Live client builds"
        />
        <MetricItem
          label="Staging"
          value={stagingCount}
          tone="accent"
          hint="QA verification links"
        />
        <MetricItem
          label="Beta Previews"
          value={betaCount}
          tone="warning"
          hint="Early access channels"
        />
      </MetricStrip>

      <DataTableShell
        toolbar={
          <div className="w-full flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search releases by title, version, client..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={envFilter}
                onChange={(e) => setEnvFilter(e.target.value)}
                aria-label="Filter by environment"
                className="px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              >
                <option value="all">All Environments</option>
                <option value="prod">Production</option>
                <option value="staging">Staging</option>
                <option value="beta">Beta</option>
              </select>

              <select
                value={clientFilter}
                onChange={(e) => setClientFilter(e.target.value)}
                aria-label="Filter by client"
                className="px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              >
                <option value="all">All Clients</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        }
        isEmpty={filteredReleases.length === 0}
        emptyState={
          <div className="py-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-muted)] mx-auto flex items-center justify-center border border-[var(--border-hairline)]">
              <Rocket className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-sm text-[var(--ink-primary)]">
              No releases found
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
              Publish your first beta, staging, or production release link to make it visible to clients.
            </p>
            <ActionButton
              size="sm"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Publish Release</span>
            </ActionButton>
          </div>
        }
      >
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--bg-subtle)]/70 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)] font-semibold">
            <tr>
              <th className="py-3 px-4">Release Title</th>
              <th className="py-3 px-4">Version</th>
              <th className="py-3 px-4">Environment</th>
              <th className="py-3 px-4">Client</th>
              <th className="py-3 px-4">Target URL</th>
              <th className="py-3 px-4">Published</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {filteredReleases.map((rel) => (
              <tr
                key={rel.id}
                className="hover:bg-[var(--bg-subtle)]/45 transition-colors"
              >
                <td className="py-3.5 px-4 font-semibold text-[var(--ink-primary)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
                    <span className="truncate" title={rel.title}>
                      {rel.title}
                    </span>
                  </div>
                  {rel.notes && (
                    <div
                      className="text-[11px] font-normal text-[var(--ink-muted)] truncate max-w-xs mt-0.5"
                      title={rel.notes}
                    >
                      {rel.notes}
                    </div>
                  )}
                </td>
                <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-[var(--ink-primary)]">
                  {rel.version}
                </td>
                <td className="py-3.5 px-4">
                  <StatusPill tone={getEnvTone(rel.environment)}>
                    {getEnvLabel(rel.environment)}
                  </StatusPill>
                </td>
                <td className="py-3.5 px-4 text-[var(--ink-secondary)]">
                  {rel.clientName || rel.clientId}
                </td>
                <td className="py-3.5 px-4 font-mono text-[11px] max-w-xs truncate text-[var(--accent-signal)]">
                  <a
                    href={rel.url}
                    target="_blank"
                    rel="noreferrer"
                    title={rel.url}
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    <span className="truncate">{rel.url}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </td>
                <td className="py-3.5 px-4 text-[var(--ink-muted)] font-mono tabular-nums text-[11px]">
                  {formatDate(rel.createdAt)}
                </td>
                <td className="py-3.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(rel)}
                    className="p-2 min-w-8 min-h-8 inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                    title="Delete Release"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableShell>

      <FluidModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Publish Release"
        subtitle="Publish a new deployment link for client testing or production launch."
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
              form="publish-release-simple-form"
              variant="primary"
              size="sm"
              loading={submitting}
            >
              {submitting ? "Publishing..." : "Publish Release"}
            </ActionButton>
          </>
        }
      >
        <form id="publish-release-simple-form" onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Client Account *
            </label>
            <select
              value={form.clientId}
              onChange={(e) => setForm({ ...form, clientId: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Release Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Production Web Dashboard"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Version Tag *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. v2.1.0"
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Environment *
              </label>
              <select
                value={form.environment}
                onChange={(e) => setForm({ ...form, environment: e.target.value as any })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              >
                <option value="beta">Beta Preview</option>
                <option value="staging">Staging Environment</option>
                <option value="prod">Production</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Target URL *
            </label>
            <input
              type="url"
              required
              placeholder="https://beta.clientapp.com"
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Changelog / Release Notes
            </label>
            <textarea
              rows={3}
              placeholder="Key features, bug fixes, or deployment instructions..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
            />
          </div>
        </form>
      </FluidModal>
    </div>
  );
}
