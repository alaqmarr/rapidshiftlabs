"use client";

import { useState, useEffect } from "react";
import {
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Lock,
  ShieldCheck,
  Search,
  Server,
  Database,
  Mail,
  FileCode,
  Terminal,
  Clock,
  Globe,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import type { SerializedVaultCredential } from "./admin-vault-view";
import {
  PageHeader,
  SurfacePanel,
  SegmentedTabs,
  StatusPill,
  ActionButton,
} from "@/components/ui/rsl-kit";

interface PortalVaultViewProps {
  clientId: string;
  clientName: string;
  initialCredentials: SerializedVaultCredential[];
}

function toEnvKeyName(label: string): string {
  return (
    label
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "SECRET_KEY"
  );
}

export function PortalVaultView({
  clientId,
  clientName,
  initialCredentials,
}: PortalVaultViewProps) {
  const { showSuccess, showError, showAlert } = useAlert();
  const [credentials, setCredentials] =
    useState<SerializedVaultCredential[]>(initialCredentials);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<{
    id: string;
    plaintext: string;
    expiresAt: number;
  } | null>(null);
  const [countdownSeconds, setCountdownSeconds] = useState<number>(0);

  useEffect(() => {
    if (!revealedSecret) {
      const clearId = setTimeout(() => setCountdownSeconds(0), 0);
      return () => clearTimeout(clearId);
    }

    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.ceil((revealedSecret.expiresAt - Date.now()) / 1000)
      );
      setCountdownSeconds(remaining);
      if (remaining <= 0) {
        setRevealedSecret(null);
      }
    };

    const immediate = setTimeout(updateTimer, 0);
    const interval = setInterval(updateTimer, 250);
    return () => {
      clearTimeout(immediate);
      clearInterval(interval);
    };
  }, [revealedSecret]);

  const filtered = credentials.filter((c) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.username && c.username.toLowerCase().includes(q)) ||
      c.category.toLowerCase().includes(q);

    const matchesCat =
      categoryFilter === "all" ||
      c.category === categoryFilter ||
      (categoryFilter === "cloud_dns" &&
        (c.category === "env_file" || c.category === "other")) ||
      (categoryFilter === "app_login" &&
        (c.category === "smtp" || c.category === "other"));

    return matchesSearch && matchesCat;
  });

  const handleReveal = async (cred: SerializedVaultCredential) => {
    if (revealedSecret?.id === cred.id) {
      setRevealedSecret(null);
      return;
    }

    try {
      setRevealingId(cred.id);
      const res = await fetch(`/api/v1/credentials/${cred.id}/reveal`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to decrypt credential");
      }

      const plaintext = json.data?.plaintext || json.data?.value || "";
      setRevealedSecret({
        id: cred.id,
        plaintext,
        expiresAt: Date.now() + 30000,
      });

      setCredentials((prev) =>
        prev.map((c) =>
          c.id === cred.id
            ? {
                ...c,
                revealedCount: (c.revealedCount || 0) + 1,
                lastRevealedAt: Date.now(),
              }
            : c
        )
      );

      showAlert({
        type: "info",
        title: `Decrypted Secret: ${cred.name}`,
        description:
          "This decryption event has been recorded in the security audit trail with your timestamp and IP address. Plaintext auto-masks after 30 seconds.",
        details: [
          { label: "Secret Name", value: cred.name },
          { label: "Decrypted Plaintext", value: plaintext, isMonospace: true },
          { label: "Security Policy", value: "Audit-logged (30s auto-mask)" },
        ],
        primaryAction: {
          label: "Copy Decrypted Secret",
          onClick: () => {
            navigator.clipboard.writeText(plaintext);
            showSuccess("Copied", "Secret copied to clipboard.");
          },
        },
        secondaryAction: {
          label: "Dismiss",
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to reveal secret.";
      showError("Reveal Failed", msg);
    } finally {
      setRevealingId(null);
    }
  };

  const handleCopyEnvSnippet = (
    cred: SerializedVaultCredential,
    plaintext?: string
  ) => {
    const key = toEnvKeyName(cred.name);
    const val =
      plaintext ||
      (revealedSecret?.id === cred.id
        ? revealedSecret.plaintext
        : "<REVEAL_SECRET_FIRST>");
    const snippet = `${key}="${val.replace(/"/g, '\\"')}"`;
    navigator.clipboard.writeText(snippet);
    showSuccess(
      "Copied .env Snippet",
      plaintext || revealedSecret?.id === cred.id
        ? `Copied ${key}="***" to clipboard.`
        : `Copied ${key} variable template. Reveal the credential first to copy the decrypted value.`
    );
  };

  const categoryIcons = {
    database: Database,
    smtp: Mail,
    api_key: KeyRound,
    server_ssh: Server,
    env_file: FileCode,
    other: Globe,
  };

  const categoryLabels: Record<SerializedVaultCredential["category"], string> = {
    database: "Database",
    server_ssh: "SSH / Server",
    api_key: "API Key / Token",
    env_file: "Cloud / DNS (.env)",
    smtp: "App Login / SMTP",
    other: "Other Secret",
  };

  const categoryPills = [
    { id: "all", label: "All" },
    { id: "database", label: "Database" },
    { id: "server_ssh", label: "SSH / Server" },
    { id: "api_key", label: "API Key / Token" },
    { id: "cloud_dns", label: "Cloud / DNS" },
    { id: "app_login", label: "App Login" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span title={`Client Secret Vault — ${clientName}`}>
            Client Secret Vault
          </span>
        }
        meta={
          <div className="flex items-center gap-2 flex-wrap">
            <StatusPill tone="success">AES-256-GCM Protected</StatusPill>
            <StatusPill tone="info">
              <span className="font-mono tabular-nums">{credentials.length}</span> provisioned
            </StatusPill>
          </div>
        }
        subtitle={
          <span>
            Encrypted database connection strings, SSH keys, API tokens, and environment variables for{" "}
            <strong title={clientName} className="text-[var(--ink-primary)]">
              {clientName}
            </strong>
            .
          </span>
        }
      />

      {/* Security & Audit Notice */}
      <div className="p-4 rounded-2xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--accent-signal)] shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="text-xs text-[var(--ink-secondary)] leading-relaxed min-w-0">
            <span className="font-semibold text-[var(--ink-primary)]">
              Security &amp; Audit Governance:
            </span>{" "}
            Every credential decryption is cryptographically signed and recorded in the audit log for tenant{" "}
            <code title={clientId} className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-primary)]">
              {clientId}
            </code>
            . Revealed secrets automatically re-mask after 30 seconds.
          </div>
        </div>

        {revealedSecret && (
          <StatusPill tone="warning" className="font-mono tabular-nums shrink-0">
            <Clock className="w-3.5 h-3.5" />
            <span>Auto-mask in {countdownSeconds}s</span>
          </StatusPill>
        )}
      </div>

      {/* Filter & Search */}
      <SurfacePanel>
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search secrets by label, username, or category..."
                className="w-full pl-10 pr-4 py-2 min-h-9 text-xs sm:text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 min-h-9 text-xs font-medium rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] w-full sm:w-auto font-mono"
            >
              <option value="all">Category: All</option>
              <option value="database">Database</option>
              <option value="server_ssh">SSH / Server</option>
              <option value="api_key">API Key / Token</option>
              <option value="cloud_dns">Cloud / DNS (.env)</option>
              <option value="app_login">App Login / SMTP</option>
              <option value="other">Other</option>
            </select>
          </div>

          <SegmentedTabs
            value={categoryFilter}
            onChange={setCategoryFilter}
            items={categoryPills}
          />
        </div>
      </SurfacePanel>

      {/* Secrets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.length === 0 ? (
          <div className="col-span-full">
            <SurfacePanel>
              <div className="py-12 text-center space-y-2">
                <KeyRound className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-50" />
                <div className="text-sm font-bold text-[var(--ink-primary)]">
                  No Shared Credentials
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  There are no encrypted secrets matching your filter criteria.
                </p>
              </div>
            </SurfacePanel>
          </div>
        ) : (
          filtered.map((cred) => {
            const Icon = categoryIcons[cred.category] || Lock;
            const isRevealed = revealedSecret?.id === cred.id;

            return (
              <SurfacePanel key={cred.id} className="hover:border-[var(--border-strong)] transition-colors">
                <div className="flex flex-col justify-between space-y-4 h-full">
                  <div>
                    <div className="flex items-center justify-between mb-2.5 gap-2">
                      <div className="p-2 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-primary)]">
                        <Icon className="w-4 h-4" />
                      </div>
                      <StatusPill tone="neutral">
                        {categoryLabels[cred.category] || cred.category.replace("_", " ")}
                      </StatusPill>
                    </div>

                    <h3 title={cred.name} className="text-sm font-bold text-[var(--ink-primary)] truncate">
                      {cred.name}
                    </h3>
                    <div title={toEnvKeyName(cred.name)} className="text-[11px] font-mono text-[var(--ink-muted)] mt-0.5 truncate">
                      {toEnvKeyName(cred.name)}
                    </div>
                    {cred.username && (
                      <div title={cred.username} className="text-xs text-[var(--ink-secondary)] mt-1 truncate">
                        Username:{" "}
                        <span className="font-mono text-[var(--ink-primary)]">
                          {cred.username}
                        </span>
                      </div>
                    )}

                    {/* Secret Display Box with 30-second countdown */}
                    <div className="mt-3 p-2.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] font-mono text-xs text-[var(--ink-secondary)] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate select-all text-[var(--ink-primary)]">
                          {isRevealed
                            ? revealedSecret.plaintext
                            : "••••••••••••••••••••••••"}
                        </span>
                        {isRevealed && (
                          <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                            {countdownSeconds}s
                          </span>
                        )}
                      </div>
                      {isRevealed && (
                        <div className="w-full h-1 rounded-full bg-[var(--border-hairline)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--accent-signal)] transition-[width] duration-300"
                            style={{
                              width: `${Math.min(100, (countdownSeconds / 30) * 100)}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      {isRevealed && (
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          className="flex-1"
                          onClick={() => {
                            navigator.clipboard.writeText(revealedSecret.plaintext);
                            showSuccess("Copied Secret", "Decrypted secret copied to clipboard.");
                          }}
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy secret</span>
                        </ActionButton>
                      )}

                      <ActionButton
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() =>
                          handleCopyEnvSnippet(
                            cred,
                            isRevealed ? revealedSecret.plaintext : undefined
                          )
                        }
                        title={`Copy as ${toEnvKeyName(cred.name)}="value"`}
                      >
                        <Terminal className="w-3 h-3 text-[var(--accent-signal)]" />
                        <span>Copy .env</span>
                      </ActionButton>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs gap-2">
                    <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                      {isRevealed ? `Masks in ${countdownSeconds}s` : "Encrypted at rest"}
                    </span>

                    <ActionButton
                      variant={isRevealed ? "secondary" : "primary"}
                      size="sm"
                      loading={revealingId === cred.id}
                      onClick={() => handleReveal(cred)}
                    >
                      {isRevealed ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          {revealingId !== cred.id && <Eye className="w-3.5 h-3.5" />}
                          <span>{revealingId === cred.id ? "Decrypting..." : "Reveal"}</span>
                        </>
                      )}
                    </ActionButton>
                  </div>
                </div>
              </SurfacePanel>
            );
          })
        )}
      </div>
    </div>
  );
}
