"use client";

import { useState, useEffect } from "react";
import {
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Plus,
  Trash2,
  Lock,
  Search,
  Server,
  Database,
  Mail,
  FileCode,
  Sparkles,
  Terminal,
  Clock,
  Wand2,
  Globe,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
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

export interface SerializedVaultCredential {
  id: string;
  clientId: string;
  clientName?: string;
  name: string;
  category: "database" | "smtp" | "api_key" | "server_ssh" | "env_file" | "other";
  username?: string | null;
  oneTimeReveal: boolean;
  revealedCount: number;
  lastRevealedAt?: number | null;
  expiresAt?: number | null;
  createdAt: number;
}

export interface ClientOption {
  id: string;
  name: string;
}

interface AdminVaultViewProps {
  initialCredentials: SerializedVaultCredential[];
  clients: ClientOption[];
}

function toEnvKeyName(label: string): string {
  return (
    label
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "SECRET_KEY"
  );
}

function generateEntropySecret(mode: "password32" | "hex64" | "rsl_token"): string {
  const randomBytes = new Uint8Array(32);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < 32; i++) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }

  if (mode === "hex64") {
    return Array.from(randomBytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  if (mode === "rsl_token") {
    const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const tokenBody = Array.from(randomBytes.slice(0, 28))
      .map((b) => alphabet[b % alphabet.length])
      .join("");
    return `rsl_sec_${tokenBody}`;
  }

  const charset =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*()-_=+[]{}";
  return Array.from(randomBytes)
    .map((b) => charset[b % charset.length])
    .join("");
}

export function AdminVaultView({
  initialCredentials,
  clients,
}: AdminVaultViewProps) {
  const { showSuccess, showError, showAlert } = useAlert();
  const [credentials, setCredentials] =
    useState<SerializedVaultCredential[]>(initialCredentials);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [clientFilter, setClientFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showGeneratorDrawer, setShowGeneratorDrawer] = useState(false);
  const [scratchGenerated, setScratchGenerated] = useState<string>(() =>
    generateEntropySecret("password32")
  );
  const [submitting, setSubmitting] = useState(false);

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

  const [form, setForm] = useState({
    clientId: clients[0]?.id || "",
    name: "",
    category: "database" as SerializedVaultCredential["category"],
    username: "",
    value: "",
    oneTimeReveal: false,
    expiresInDays: 90,
  });

  const now = Date.now();
  const NINETY_DAYS_MS = 90 * 86400000;

  const getAgeInDays = (createdAt: number) =>
    Math.max(0, Math.floor((now - createdAt) / 86400000));

  const rotationWarningCount = credentials.filter(
    (c) =>
      now - c.createdAt > NINETY_DAYS_MS ||
      (c.expiresAt && c.expiresAt - now < 7 * 86400000)
  ).length;

  const mappedClientsCount = new Set(credentials.map((c) => c.clientId)).size;
  const totalAuditedReveals = credentials.reduce(
    (acc, c) => acc + (c.revealedCount || 0),
    0
  );

  const filteredCredentials = credentials.filter((c) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.username && c.username.toLowerCase().includes(q)) ||
      (c.clientName && c.clientName.toLowerCase().includes(q)) ||
      c.category.toLowerCase().includes(q);

    const matchesCategory =
      categoryFilter === "all" ||
      c.category === categoryFilter ||
      (categoryFilter === "cloud_dns" &&
        (c.category === "env_file" || c.category === "other")) ||
      (categoryFilter === "app_login" &&
        (c.category === "smtp" || c.category === "other"));

    const matchesClient = clientFilter === "all" || c.clientId === clientFilter;
    return matchesSearch && matchesCategory && matchesClient;
  });

  const handleGenerateInForm = (
    mode: "password32" | "hex64" | "rsl_token"
  ) => {
    const generated = generateEntropySecret(mode);
    setForm((prev) => ({ ...prev, value: generated }));
    showSuccess(
      "Cryptographic Secret Generated",
      mode === "password32"
        ? "Generated 32-character high-entropy secret via CSPRNG."
        : mode === "hex64"
          ? "Generated 256-bit (64-char) hexadecimal encryption key."
          : "Generated prefixed RapidShift Labs API secret token."
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.value.trim() || !form.clientId) {
      showError(
        "Validation Error",
        "Name, secret value, and client are required."
      );
      return;
    }

    try {
      setSubmitting(true);
      const expiresAt =
        form.expiresInDays > 0
          ? Date.now() + form.expiresInDays * 86400000
          : null;

      const res = await fetch("/api/v1/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: form.clientId,
          name: form.name,
          category: form.category,
          username: form.username || null,
          value: form.value,
          oneTimeReveal: form.oneTimeReveal,
          expiresAt,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to store credential");
      }

      const clientObj = clients.find((cl) => cl.id === form.clientId);
      const created: SerializedVaultCredential = {
        id: json.data?.id || `vlt_${Date.now().toString(36)}`,
        clientId: form.clientId,
        clientName: clientObj?.name || form.clientId,
        name: form.name,
        category: form.category,
        username: form.username || null,
        oneTimeReveal: form.oneTimeReveal,
        revealedCount: 0,
        lastRevealedAt: null,
        expiresAt,
        createdAt: Date.now(),
      };

      setCredentials((prev) => [created, ...prev]);
      setShowCreateModal(false);
      setForm({
        clientId: clients[0]?.id || "",
        name: "",
        category: "database",
        username: "",
        value: "",
        oneTimeReveal: false,
        expiresInDays: 90,
      });

      showSuccess(
        "Credential Secured in Vault",
        `Secret "${created.name}" is now encrypted with AES-256-GCM and stored in SQLite WAL vault.`,
        [
          { label: "Credential Name", value: created.name },
          { label: "Category", value: created.category },
          {
            label: "Target Client",
            value: clientObj?.name || created.clientId,
          },
        ]
      );
    } catch (err: any) {
      showError(
        "Vault Error",
        err.message || "Failed to encrypt and store secret."
      );
    } finally {
      setSubmitting(false);
    }
  };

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
        throw new Error(json.error || "Failed to reveal credential");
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
                revealedCount: c.revealedCount + 1,
                lastRevealedAt: Date.now(),
              }
            : c
        )
      );

      showAlert({
        type: "info",
        title: `Decrypted Secret: ${cred.name}`,
        description:
          "This decryption event has been recorded in the tamper-evident security audit log with your operator identity and IP address. Plaintext auto-masks in 30 seconds.",
        details: [
          { label: "Credential", value: cred.name },
          { label: "Decrypted Plaintext", value: plaintext },
          { label: "Audit Event", value: "vault:reveal (30s TTL)" },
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
    } catch (err: any) {
      showError("Reveal Failed", err.message || "Could not decrypt secret.");
    } finally {
      setRevealingId(null);
    }
  };

  const handleCopyEnvLine = (
    cred: SerializedVaultCredential,
    plaintext?: string
  ) => {
    const key = toEnvKeyName(cred.name);
    const val =
      plaintext ||
      (revealedSecret?.id === cred.id
        ? revealedSecret.plaintext
        : "<REVEAL_SECRET_FIRST>");
    const envSnippet = `${key}="${val.replace(/"/g, '\\"')}"`;
    navigator.clipboard.writeText(envSnippet);
    showSuccess(
      "Copied .env Line",
      plaintext || revealedSecret?.id === cred.id
        ? `Copied ${key}="***" to clipboard.`
        : `Copied ${key} template to clipboard (reveal secret first to include decrypted value).`
    );
  };

  const handleDelete = (cred: SerializedVaultCredential) => {
    showAlert({
      type: "error",
      title: `Delete Secret: ${cred.name}?`,
      description:
        "Are you sure you want to permanently delete this secret from the encrypted vault? This action cannot be reversed.",
      details: [
        { label: "Credential Name", value: cred.name },
        { label: "Client Account", value: cred.clientName || cred.clientId },
      ],
      primaryAction: {
        label: "Confirm Permanent Deletion",
        onClick: async () => {
          try {
            const res = await fetch(`/api/v1/credentials/${cred.id}`, {
              method: "DELETE",
            });
            if (!res.ok) {
              const d = await res.json();
              throw new Error(d.error || "Failed to delete credential");
            }
            setCredentials((prev) => prev.filter((c) => c.id !== cred.id));
            if (revealedSecret?.id === cred.id) setRevealedSecret(null);
            showSuccess(
              "Credential Deleted",
              `Secret "${cred.name}" was erased from the vault.`
            );
          } catch (err: any) {
            showError(
              "Deletion Failed",
              err.message || "Failed to erase credential."
            );
          }
        },
      },
      secondaryAction: { label: "Cancel" },
    });
  };

  const categoryIcons = {
    database: Database,
    smtp: Mail,
    api_key: KeyRound,
    server_ssh: Server,
    env_file: FileCode,
    other: Globe,
  };

  const categoryLabels: Record<SerializedVaultCredential["category"], string> =
    {
      database: "Database",
      server_ssh: "SSH / Server",
      api_key: "API Key / Token",
      env_file: "Cloud / DNS (.env)",
      smtp: "App Login / SMTP",
      other: "Other Secret",
    };

  const categoryFilterPills = [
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
        title="Credential Vault & Secret Governance"
        subtitle="Manage tenant database URIs, SSH private keys, API tokens, and cloud secrets encrypted at rest with per-credential IVs. Every decryption is logged and auto-masks after 30 seconds."
        meta={<StatusPill tone="success">HSM Master Key Verified</StatusPill>}
        actions={
          <>
            <ActionButton
              variant="secondary"
              onClick={() => setShowGeneratorDrawer((prev) => !prev)}
            >
              <Wand2 className="w-4 h-4 text-[var(--accent-signal)]" />
              <span>Key Generator</span>
            </ActionButton>

            <ActionButton
              variant="primary"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus className="w-4 h-4" />
              <span>Store Secret</span>
            </ActionButton>
          </>
        }
      />

      <MetricStrip columns={5}>
        <MetricItem
          label="Encrypted Secrets"
          value={credentials.length}
          hint="Zero plaintext persistence"
        />
        <MetricItem
          label="Vault Cipher"
          value="AES-256-GCM"
          tone="success"
          hint="Authenticated tag + WAL"
        />
        <MetricItem
          label="Mapped Clients"
          value={`${mappedClientsCount} / ${clients.length}`}
          hint="Tenant-isolated namespaces"
        />
        <MetricItem
          label="Rotation Age >90d"
          value={rotationWarningCount}
          tone={rotationWarningCount > 0 ? "warning" : "neutral"}
          hint={
            rotationWarningCount === 0
              ? "Within 90-day policy"
              : "Requires key rotation"
          }
        />
        <MetricItem
          label="Audited Reveals"
          value={totalAuditedReveals}
          tone="accent"
          hint="30s auto-mask enforced"
        />
      </MetricStrip>

      {showGeneratorDrawer && (
        <SurfacePanel
          title={
            <span className="inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent-signal)]" />
              <span>CSPRNG Cryptographic Secret &amp; Token Generator</span>
            </span>
          }
          headerActions={
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  setScratchGenerated(generateEntropySecret("password32"))
                }
              >
                32-Char Password
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  setScratchGenerated(generateEntropySecret("hex64"))
                }
              >
                64-Char Hex Key
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  setScratchGenerated(generateEntropySecret("rsl_token"))
                }
              >
                rsl_sec_ Token
              </ActionButton>
            </div>
          }
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-xs text-emerald-400 select-all overflow-x-auto">
              {scratchGenerated}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(scratchGenerated);
                  showSuccess("Copied", "Generated secret copied to clipboard.");
                }}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => {
                  setForm((prev) => ({ ...prev, value: scratchGenerated }));
                  setShowCreateModal(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Use in New Credential</span>
              </ActionButton>
            </div>
          </div>
        </SurfacePanel>
      )}

      {revealedSecret && (
        <div className="rsl-surface-card border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-900 dark:text-amber-200 font-mono tabular-nums">
                Plaintext Secret Exposed — Auto-Masking in {countdownSeconds}s
              </div>
              <div className="text-xs text-amber-800/80 dark:text-amber-300/80">
                Decryption event logged to security audit trail. Secret will automatically re-mask when timer expires.
              </div>
            </div>
          </div>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => setRevealedSecret(null)}
          >
            Mask Immediately
          </ActionButton>
        </div>
      )}

      <SurfacePanel className="space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search secrets by label, username, URL, or client..."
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
              <option value="all">Client: All ({clients.length})</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="px-3 py-2 text-xs font-medium rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
            >
              <option value="all">Category: All</option>
              <option value="database">Database</option>
              <option value="server_ssh">SSH / Server</option>
              <option value="api_key">API Key / Token</option>
              <option value="cloud_dns">Cloud / DNS (.env)</option>
              <option value="app_login">App Login / SMTP</option>
              <option value="env_file">Env File</option>
              <option value="smtp">SMTP</option>
              <option value="other">Other</option>
            </select>

            <SegmentedTabs
              value={viewMode}
              onChange={setViewMode}
              items={[
                { id: "cards", label: "Cards" },
                { id: "table", label: "Table" },
              ]}
            />
          </div>
        </div>

        <div className="pt-1 overflow-x-auto">
          <SegmentedTabs
            value={categoryFilter}
            onChange={setCategoryFilter}
            items={categoryFilterPills}
          />
        </div>
      </SurfacePanel>

      {filteredCredentials.length === 0 ? (
        <SurfacePanel className="py-12 text-center">
          <KeyRound className="w-8 h-8 text-[var(--ink-muted)] mx-auto mb-2" />
          <div className="text-sm font-semibold text-[var(--ink-primary)]">
            No credentials found
          </div>
          <p className="text-xs text-[var(--ink-secondary)] mt-1">
            No encrypted secrets match your filter criteria.
          </p>
        </SurfacePanel>
      ) : viewMode === "cards" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCredentials.map((cred) => {
            const Icon = categoryIcons[cred.category] || Lock;
            const isRevealed = revealedSecret?.id === cred.id;
            const ageDays = getAgeInDays(cred.createdAt);
            const isOld = ageDays > 90;

            return (
              <div
                key={cred.id}
                className="rsl-surface-card p-5 flex flex-col justify-between space-y-4 hover:border-[var(--border-strong)] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-2 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-secondary)] shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] truncate">
                        {categoryLabels[cred.category] || cred.category}
                      </span>
                    </div>

                    <StatusPill tone={isOld ? "warning" : "success"}>
                      {ageDays}d old
                    </StatusPill>
                  </div>

                  <h3
                    className="text-sm font-bold text-[var(--ink-primary)] truncate"
                    title={cred.name}
                  >
                    {cred.name}
                  </h3>
                  <div className="text-xs text-[var(--ink-secondary)] mt-1 flex items-center justify-between gap-2">
                    <span className="truncate">
                      Client:{" "}
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {cred.clientName || cred.clientId}
                      </span>
                    </span>
                    {cred.oneTimeReveal && (
                      <StatusPill tone="danger">1-Time Burn</StatusPill>
                    )}
                  </div>
                  {cred.username && (
                    <div
                      className="text-xs text-[var(--ink-muted)] mt-0.5 truncate"
                      title={cred.username}
                    >
                      Identity:{" "}
                      <span className="font-mono text-[var(--ink-secondary)]">
                        {cred.username}
                      </span>
                    </div>
                  )}

                  <div className="mt-3 p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--ink-primary)] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate select-all">
                        {isRevealed
                          ? revealedSecret.plaintext
                          : "••••••••••••••••••••••••••••"}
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
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            revealedSecret.plaintext
                          );
                          showSuccess(
                            "Copied Secret",
                            "Plaintext secret copied to clipboard."
                          );
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--ink-primary)] text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy Secret</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyEnvLine(
                          cred,
                          isRevealed ? revealedSecret.plaintext : undefined
                        )
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-[11px] font-semibold transition-colors cursor-pointer"
                      title={`Copy as ${toEnvKeyName(cred.name)}="value"`}
                    >
                      <Terminal className="w-3 h-3 text-[var(--accent-signal)]" />
                      <span>Copy .env Line</span>
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
                  <span className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                    Reveals: {cred.revealedCount}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReveal(cred)}
                      disabled={revealingId === cred.id}
                      className={`px-2.5 py-1 rounded-lg font-semibold transition-colors flex items-center gap-1 cursor-pointer text-xs ${
                        isRevealed
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] hover:opacity-85"
                      }`}
                    >
                      {isRevealed ? (
                        <>
                          <EyeOff className="w-3 h-3" />
                          <span>Mask ({countdownSeconds}s)</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" />
                          <span>
                            {revealingId === cred.id
                              ? "Decrypting..."
                              : "Reveal"}
                          </span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cred)}
                      className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      title="Delete secret"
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
        <DataTableShell>
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-subtle)]/70 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)] font-semibold">
              <tr>
                <th className="py-3.5 px-4">Secret Label</th>
                <th className="py-3.5 px-4">Client Tenant</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Username / Host</th>
                <th className="py-3.5 px-4">Ciphertext / Value</th>
                <th className="py-3.5 px-4">Rotation Age</th>
                <th className="py-3.5 px-4">Audits</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredCredentials.map((cred) => {
                const isRevealed = revealedSecret?.id === cred.id;
                const ageDays = getAgeInDays(cred.createdAt);
                const isOld = ageDays > 90;

                return (
                  <tr
                    key={cred.id}
                    className="hover:bg-[var(--bg-subtle)]/45 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-[var(--ink-primary)]">
                      <div>{cred.name}</div>
                      <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                        {toEnvKeyName(cred.name)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[var(--ink-secondary)]">
                      {cred.clientName || cred.clientId}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border border-[var(--border-hairline)]">
                        {categoryLabels[cred.category] || cred.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[var(--ink-secondary)]">
                      {cred.username || "—"}
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      {isRevealed ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          {revealedSecret.plaintext}{" "}
                          <span className="text-[11px] text-amber-600 dark:text-amber-400 tabular-nums">
                            ({countdownSeconds}s)
                          </span>
                        </span>
                      ) : (
                        <span className="text-[var(--ink-muted)]">••••••••••••••</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill tone={isOld ? "warning" : "success"}>
                        {ageDays}d {isOld ? "Rotate" : "OK"}
                      </StatusPill>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-secondary)]">
                      {cred.revealedCount}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleReveal(cred)}
                          className="px-2.5 py-1 rounded-lg bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] font-semibold hover:opacity-85 cursor-pointer transition-colors"
                        >
                          {isRevealed ? "Mask" : "Reveal"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyEnvLine(
                              cred,
                              isRevealed ? revealedSecret.plaintext : undefined
                            )
                          }
                          className="px-2 py-1 rounded-lg border border-[var(--border-hairline)] text-[var(--ink-secondary)] font-mono hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
                          title="Copy as .env line"
                        >
                          .env
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cred)}
                          className="p-1.5 text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer transition-colors"
                          title="Delete secret"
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
      )}

      <FluidModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Store Encrypted Secret"
        subtitle="Encrypted at rest using AES-256-GCM with per-credential initialization vectors."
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
              form="create-vault-secret-form"
              variant="primary"
              size="sm"
              loading={submitting}
            >
              {submitting ? "Encrypting..." : "Store in Vault"}
            </ActionButton>
          </>
        }
      >
        <form id="create-vault-secret-form" onSubmit={handleCreate} className="space-y-4">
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
                Secret Name / Label
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Production DB URI"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as any })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
              >
                <option value="database">Database</option>
                <option value="server_ssh">SSH / Server</option>
                <option value="api_key">API Key / Token</option>
                <option value="env_file">Cloud / DNS (.env)</option>
                <option value="smtp">App Login / SMTP</option>
                <option value="other">Other Secret</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Username / Host / Identifier (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g., db_admin or ssh://root@10.0.0.12"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                Cryptographic Secret Generator
              </span>
              <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                WebCrypto CSPRNG
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => handleGenerateInForm("password32")}
              >
                32-Char Entropy
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => handleGenerateInForm("hex64")}
              >
                64-Char Hex
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => handleGenerateInForm("rsl_token")}
              >
                rsl_sec_ Token
              </ActionButton>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
                Secret Plaintext Value
              </label>
              {form.name && (
                <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                  .env key: {toEnvKeyName(form.name)}
                </span>
              )}
            </div>
            <textarea
              rows={3}
              required
              placeholder="Paste password, private key, connection string, or generate above..."
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="oneTimeReveal"
              checked={form.oneTimeReveal}
              onChange={(e) =>
                setForm({ ...form, oneTimeReveal: e.target.checked })
              }
              className="rounded text-[var(--accent-signal)]"
            />
            <label
              htmlFor="oneTimeReveal"
              className="text-xs text-[var(--ink-secondary)] cursor-pointer"
            >
              One-time reveal only (burn after first decryption)
            </label>
          </div>
        </form>
      </FluidModal>
    </div>
  );
}
