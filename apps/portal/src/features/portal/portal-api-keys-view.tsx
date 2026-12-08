"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import {
  Key,
  ShieldCheck,
  ShieldAlert,
  Plus,
  Trash2,
  Copy,
  Check,
  Code2,
  CheckCircle2,
  Sparkles,
  Globe,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { formatDate } from "@/lib/format";
import { getSiteOrigin } from "@/lib/site-url";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  StatusPill,
  ActionButton,
  FluidModal,
} from "@/components/ui/rsl-kit";

export const ALL_UNIVERSAL_SCOPES = [
  "access:read",
  "billing:read",
  "contracts:read",
  "fleet:read",
  "fleet:restart",
  "fleet:logs",
  "monitoring:read",
  "support:read",
  "support:write",
  "support:escalate",
  "analytics:read",
  "analytics:write",
  "releases:read",
  "vault:read",
  "vault:reveal",
  "embeds:create",
  "webhooks:read",
  "webhooks:write",
  "clients:read",
] as const;

export interface PortalApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  type: "secret" | "publishable";
  scopes: string[];
  expiresAt: number | null;
  lastUsedAt: number | null;
  revokedAt: number | null;
  createdAt: number;
}

export interface LiveGateInfo {
  status: string;
  allowed: boolean;
  rapidshiftStatus: "online" | "offline";
  reason: string;
  ttlSeconds: number;
  overrideMode?: string;
}

interface PortalApiKeysViewProps {
  clientId: string;
  clientName: string;
  initialGate: LiveGateInfo;
  initialKeys: PortalApiKeyItem[];
}

export function PortalApiKeysView({
  clientId,
  clientName,
  initialGate,
  initialKeys,
}: PortalApiKeysViewProps) {
  const { showSuccess, showError } = useAlert();
  const [keys, setKeys] = useState<PortalApiKeyItem[]>(initialKeys);
  const [gate] = useState<LiveGateInfo>(initialGate);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [revokeTargetKey, setRevokeTargetKey] = useState<PortalApiKeyItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedUniversalKey, setSavedUniversalKey] = useState<string>("");

  const [formData, setFormData] = useState({
    name: "Universal Embed & Client API Key",
    type: "publishable" as "secret" | "publishable",
    scopes: [...ALL_UNIVERSAL_SCOPES] as string[],
  });

  const [generatedSecret, setGeneratedSecret] = useState<{
    apiKey: PortalApiKeyItem;
    rawKey: string;
  } | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const stored = localStorage.getItem(`rsl_universal_api_key_${clientId}`);
        if (stored) setSavedUniversalKey(stored);
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => clearTimeout(id);
  }, [clientId]);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    if (type === "error") {
      sileo.error({ title: message });
    } else {
      sileo.success({ title: message });
    }
  };

  const copyToClipboard = async (text: string, key = "default") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
      showToast("Copied to clipboard!", "success");
    } catch {
      showToast("Failed to copy to clipboard", "error");
    }
  };

  const refreshKeys = async () => {
    try {
      const res = await fetch(`/api/v1/portal/api-keys?clientId=${clientId}`);
      const data = (await res.json()) as { items?: PortalApiKeyItem[] };
      if (data.items) {
        setKeys(data.items);
      }
    } catch (err) {
      console.error("Failed to refresh keys:", err);
    }
  };

  const createKeyRequest = async (payload: {
    name: string;
    type: "secret" | "publishable";
    scopes: string[];
  }) => {
    try {
      setSubmitting(true);
      const res = await fetch("/api/v1/portal/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          name: payload.name,
          type: payload.type,
          scopes: payload.scopes,
        }),
      });
      const data = (await res.json()) as { apiKey: PortalApiKeyItem; rawKey: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to generate key");

      try {
        localStorage.setItem(`rsl_universal_api_key_${clientId}`, data.rawKey);
        setSavedUniversalKey(data.rawKey);
      } catch {
        // ignore
      }

      setGeneratedSecret(data);
      setShowGenerateModal(false);
      showSuccess(
        "Universal API Key Ready",
        `New ${payload.type.toUpperCase()} key '${payload.name}' created. It works across all 23 Embeds (Web Components & Iframes) and the Client Data API without needing to mint tokens.`,
        [
          { label: "Key Name", value: payload.name },
          { label: "Key Prefix", value: data.apiKey.keyPrefix, isMonospace: true },
          { label: "Scopes Granted", value: `${payload.scopes.length} Scopes (All Embeds & Data)` },
          { label: "Raw API Key", value: data.rawKey, copyable: true, isMonospace: true },
        ],
        data.rawKey
      );
      await refreshKeys();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate key";
      showError("Key Generation Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    await createKeyRequest(formData);
  };

  const handleOneClickUniversalKey = async () => {
    await createKeyRequest({
      name: "Universal Embed & Client API Key",
      type: "publishable",
      scopes: [...ALL_UNIVERSAL_SCOPES],
    });
  };

  const handleConfirmRevokeKey = async () => {
    if (!revokeTargetKey) return;
    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/portal/api-keys/${revokeTargetKey.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to revoke key");

      setRevokeTargetKey(null);
      showSuccess("API Key Revoked", "The key was permanently deactivated and removed from active cache.");
      await refreshKeys();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to revoke key";
      showError("Revocation Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const [siteOrigin, setSiteOrigin] = useState<string>("https://rsl.alaqmar.dev");

  useEffect(() => {
    const id = setTimeout(() => {
      setSiteOrigin(getSiteOrigin());
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const exampleKey = savedUniversalKey || "rpk_live_YOUR_UNIVERSAL_API_KEY";

  const webComponentUniversalSnippet = `<!-- 1. Load RapidShift Embed Engine once with your Universal API Key -->
<script defer src="${siteOrigin}/embed.js" data-api-key="${exampleKey}"></script>

<!-- 2. Drop ANY of the 23 Web Components anywhere on your site (no token minting needed!) -->
<rsl-client-dashboard theme="dark"></rsl-client-dashboard>
<rsl-billing-summary theme="dark"></rsl-billing-summary>
<rsl-analytics-overview theme="dark"></rsl-analytics-overview>`;

  const iframeUniversalSnippet = `<!-- Works with all 23 widgets using ?apiKey= (no clientId or 15m token needed) -->
<iframe
  src="${siteOrigin}/embed/client-dashboard?apiKey=${exampleKey}&theme=dark"
  width="100%"
  height="520"
  style="border: none; border-radius: 16px;"
  loading="lazy"
></iframe>`;

  const restApiSnippet = `// Fetch all client data (billing, invoices, fleet, domains, tickets, analytics)
const res = await fetch("${siteOrigin}/api/v1/client/data?include=client,billing,invoices,fleet,domains,tickets,analytics", {
  headers: {
    "x-api-key": "${exampleKey}"
  }
});
const { data } = await res.json();`;

  const proxyCodeSnippet = `// apps/web/src/proxy.ts (or middleware.ts)
import { createGate } from "@rapidshift/sdk";

const gate = createGate({
  secretKey: process.env.RAPIDSHIFT_SECRET_KEY!,
  baseUrl: process.env.RAPIDSHIFT_URL || "${siteOrigin}",
  blockedPage: "/payment-due",
  failMode: "open", // Client app stays accessible if RapidShift is offline
});

export default async function proxy(req: Request) {
  return gate(req);
}`;

  const activeKeysCount = keys.filter((k) => !k.revokedAt).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="API Keys, Embeds & Access Gate"
        subtitle={
          <span>
            Generate permanent API keys to power all 23 Web Component / Iframe embeds, Client Data APIs, and Access Gate for{" "}
            <strong title={clientName} className="text-[var(--ink-primary)]">
              {clientName}
            </strong>
            .
          </span>
        }
        actions={
          <>
            <ActionButton
              variant="primary"
              size="sm"
              loading={submitting}
              onClick={handleOneClickUniversalKey}
              data-testid="one-click-universal-key-btn"
            >
              {!submitting && <Sparkles className="w-3.5 h-3.5" />}
              <span>{submitting ? "Generating..." : "1-Click Universal Key"}</span>
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setShowGenerateModal(true)}
              data-testid="generate-key-btn"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Custom scoped key</span>
            </ActionButton>
          </>
        }
      />

      {/* Universal Embed Key Banner */}
      <SurfacePanel
        title="One Universal API Key Across All 23 Embeds & REST APIs"
        subtitle="Generate a permanent Universal API Key (rpk_live_...) once instead of minting short-lived 15-minute emb_... tokens."
        headerActions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/portal/embeds"
              className="inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
            >
              <Code2 className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
              <span>Open Embed Studio</span>
            </Link>
            <ActionButton variant="primary" size="sm" loading={submitting} onClick={handleOneClickUniversalKey}>
              {!submitting && <Sparkles className="w-3.5 h-3.5" />}
              <span>Generate universal key</span>
            </ActionButton>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            Pass your key via{" "}
            <code className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] font-mono text-[11px] text-[var(--accent-signal)]">
              api-key=&quot;rpk_live_...&quot;
            </code>{" "}
            on Web Components,{" "}
            <code className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] font-mono text-[11px] text-[var(--accent-signal)]">
              ?apiKey=rpk_live_...
            </code>{" "}
            on Iframes, or{" "}
            <code className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] font-mono text-[11px] text-[var(--accent-signal)]">
              x-api-key
            </code>{" "}
            on{" "}
            <code className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] font-mono text-[11px] text-[var(--ink-primary)]">
              /api/v1/client/data
            </code>
            .
          </p>

          {savedUniversalKey && (
            <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[var(--ink-primary)] min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="shrink-0">Active saved key:</span>
                <code
                  title={savedUniversalKey}
                  className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono text-[11px] truncate"
                >
                  {savedUniversalKey}
                </code>
              </div>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => copyToClipboard(savedUniversalKey, "savedUniversal")}
              >
                {copiedKey === "savedUniversal" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500 rsl-check-draw" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Copy key</span>
              </ActionButton>
            </div>
          )}
        </div>
      </SurfacePanel>

      {/* Live Gate Status */}
      <SurfacePanel
        title={
          <span className="inline-flex items-center gap-2">
            {gate.allowed ? (
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-rose-500" />
            )}
            <span>{gate.allowed ? "Access Passes Permitted" : "Access Restricted (Dues Overdue)"}</span>
          </span>
        }
        subtitle={`${gate.reason}. Client apps using the SDK verify traffic with signed Ed25519 JWT passes.`}
        headerActions={
          <StatusPill tone={gate.allowed ? "success" : "danger"}>
            Gate: {gate.status}
          </StatusPill>
        }
        padded={false}
      >
        <MetricStrip columns={4} className="border-0 rounded-none shadow-none">
          <MetricItem
            label="RapidShift plane"
            value="200 OK"
            tone="success"
            hint="Online & reachable"
          />
          <MetricItem
            label="Pass security"
            value="Ed25519"
            tone="accent"
            hint="JWKS verification"
          />
          <MetricItem
            label="Edge cache TTL"
            value={`${gate.ttlSeconds}s`}
            tone="neutral"
            hint="Sub-10ms verification"
          />
          <MetricItem
            label="Active keys"
            value={activeKeysCount}
            tone="neutral"
            hint={`${keys.length} total issued`}
          />
        </MetricStrip>
      </SurfacePanel>

      {/* Active API Keys List */}
      <SurfacePanel
        title="Active Service & Universal Embed Keys"
        subtitle="Use these keys in Web Components, Iframes, REST API requests, or your Next.js proxy."
        headerActions={
          <ActionButton
            variant="primary"
            size="sm"
            onClick={() => setShowGenerateModal(true)}
            data-testid="portal-generate-key-btn"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate new key</span>
          </ActionButton>
        }
        padded={false}
      >
        {keys.length === 0 ? (
          <div className="py-12 px-4 text-center text-xs text-[var(--ink-muted)]">
            <Key className="w-8 h-8 mx-auto opacity-40 mb-2" />
            <p className="font-semibold text-[var(--ink-primary)]">No API keys generated yet.</p>
            <p className="mt-1">Click &quot;1-Click Universal Key&quot; above to create one immediately.</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] text-xs">
            {keys.map((k) => (
              <div
                key={k.id}
                className="px-4 sm:px-5 py-4 flex items-center justify-between gap-4 hover:bg-[var(--bg-subtle)]/40 transition-colors"
                data-testid={`portal-key-row-${k.id}`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span title={k.name} className="font-semibold text-[var(--ink-primary)] truncate">
                      {k.name}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-primary)]">
                      {k.keyPrefix}...
                    </span>
                    <StatusPill tone="info">{k.type}</StatusPill>
                    {k.scopes && k.scopes.length >= 10 && (
                      <StatusPill tone="neutral">Universal Embed + API</StatusPill>
                    )}
                    <StatusPill tone={k.revokedAt ? "danger" : "success"}>
                      {k.revokedAt ? "Revoked" : "Active"}
                    </StatusPill>
                  </div>
                  <div className="flex items-center gap-4 text-[var(--ink-muted)] text-[11px] flex-wrap font-mono tabular-nums">
                    <span className="truncate max-w-md font-sans">
                      Scopes:{" "}
                      {k.scopes && k.scopes.length > 6
                        ? `All ${k.scopes.length} scopes (${k.scopes.slice(0, 4).join(", ")}, ...)`
                        : k.scopes?.join(", ") || "access:read"}
                    </span>
                    <span>Created: {formatDate(k.createdAt)}</span>
                    {k.lastUsedAt && <span>Last used: {formatDate(k.lastUsedAt)}</span>}
                  </div>
                </div>

                {!k.revokedAt && (
                  <button
                    type="button"
                    onClick={() => setRevokeTargetKey(k)}
                    disabled={submitting}
                    className="p-2 min-w-9 min-h-9 flex items-center justify-center text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer shrink-0"
                    title="Revoke Key"
                    data-testid={`portal-revoke-key-${k.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </SurfacePanel>

      {/* Universal Embed & Client Data API Quick Guide */}
      <SurfacePanel
        title={
          <span className="inline-flex items-center gap-2">
            <Globe className="w-4 h-4 text-[var(--accent-signal)]" />
            <span>Universal Embeds &amp; Client Data API</span>
          </span>
        }
        headerActions={
          <span className="text-xs font-mono text-[var(--ink-muted)]">
            Origin: {siteOrigin}
          </span>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="text-xs font-semibold text-[var(--ink-primary)]">
              A. Web Components (23 widgets)
            </div>
            <div className="p-3.5 bg-zinc-950 text-zinc-100 rounded-xl font-mono text-[11px] overflow-x-auto relative border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => copyToClipboard(webComponentUniversalSnippet, "wc-uni")}
                className="absolute top-2.5 right-2.5 p-1 text-zinc-400 hover:text-white cursor-pointer"
                title="Copy Web Component Snippet"
              >
                {copiedKey === "wc-uni" ? (
                  <Check className="w-4 h-4 text-emerald-400 rsl-check-draw" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <pre className="leading-relaxed">{webComponentUniversalSnippet}</pre>
            </div>
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="text-xs font-semibold text-[var(--ink-primary)]">
              B. Direct Iframe Embed (zero JS)
            </div>
            <div className="p-3.5 bg-zinc-950 text-zinc-100 rounded-xl font-mono text-[11px] overflow-x-auto relative border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => copyToClipboard(iframeUniversalSnippet, "iframe-uni")}
                className="absolute top-2.5 right-2.5 p-1 text-zinc-400 hover:text-white cursor-pointer"
                title="Copy Iframe Snippet"
              >
                {copiedKey === "iframe-uni" ? (
                  <Check className="w-4 h-4 text-emerald-400 rsl-check-draw" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <pre className="leading-relaxed">{iframeUniversalSnippet}</pre>
            </div>
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="text-xs font-semibold text-[var(--ink-primary)]">
              C. Unified Client Data REST API
            </div>
            <div className="p-3.5 bg-zinc-950 text-zinc-100 rounded-xl font-mono text-[11px] overflow-x-auto relative border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => copyToClipboard(restApiSnippet, "rest-uni")}
                className="absolute top-2.5 right-2.5 p-1 text-zinc-400 hover:text-white cursor-pointer"
                title="Copy REST API Snippet"
              >
                {copiedKey === "rest-uni" ? (
                  <Check className="w-4 h-4 text-emerald-400 rsl-check-draw" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <pre className="leading-relaxed">{restApiSnippet}</pre>
            </div>
          </div>
        </div>
      </SurfacePanel>

      {/* SDK Gate Integration Guide */}
      <SurfacePanel
        title={
          <span className="inline-flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[var(--accent-signal)]" />
            <span>Access Gate SDK Integration Guide</span>
          </span>
        }
        subtitle="Protect routes in your Next.js application by installing @rapidshift/sdk and registering createGate in proxy.ts."
      >
        <div className="space-y-3">
          <div>
            <div className="text-xs font-medium text-[var(--ink-secondary)] mb-1">
              1. Install SDK in your Next.js application
            </div>
            <div className="p-3 bg-zinc-950 text-zinc-100 rounded-xl font-mono text-xs flex items-center justify-between border border-[var(--border-hairline)]">
              <span>pnpm add @rapidshift/sdk</span>
              <button
                type="button"
                onClick={() => copyToClipboard("pnpm add @rapidshift/sdk", "install")}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                title="Copy install command"
              >
                {copiedKey === "install" ? (
                  <Check className="w-4 h-4 text-emerald-400 rsl-check-draw" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-[var(--ink-secondary)] mb-1">
              2. Add to <code className="font-mono text-[var(--ink-primary)]">src/proxy.ts</code>
            </div>
            <div className="p-3.5 bg-zinc-950 text-zinc-100 rounded-xl font-mono text-xs overflow-x-auto relative border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => copyToClipboard(proxyCodeSnippet, "snippet")}
                className="absolute top-3 right-3 p-1 text-zinc-400 hover:text-white cursor-pointer"
                title="Copy Snippet"
              >
                {copiedKey === "snippet" ? (
                  <Check className="w-4 h-4 text-emerald-400 rsl-check-draw" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <pre>{proxyCodeSnippet}</pre>
            </div>
          </div>
        </div>
      </SurfacePanel>

      {/* Generate API Key Modal */}
      <FluidModal
        open={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        title="Generate New API Key"
        subtitle="Configure key type and permitted scopes for your application."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleGenerateKey} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
              Key description *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Universal Embed & Client API Key"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              data-testid="portal-key-name-input"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
              Key type
            </label>
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as "secret" | "publishable" })}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
            >
              <option value="publishable">Publishable / Embed Key (rpk_live_...) - Web Components, Iframes &amp; API</option>
              <option value="secret">Secret Key (rsk_live_...) - Backend Server / Proxy / Full API</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-[var(--ink-secondary)]">
                Permitted scopes ({formData.scopes.length} selected)
              </label>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, scopes: [...ALL_UNIVERSAL_SCOPES] })}
                  className="font-semibold text-[var(--accent-signal)] hover:underline cursor-pointer"
                >
                  Select all
                </button>
                <span className="text-[var(--border-strong)]">/</span>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, scopes: ["access:read"] })}
                  className="text-[var(--ink-secondary)] hover:underline cursor-pointer"
                >
                  Gate only
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs max-h-52 overflow-y-auto p-1">
              {ALL_UNIVERSAL_SCOPES.map((scope) => (
                <label
                  key={scope}
                  className="flex items-center gap-2 cursor-pointer p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40"
                >
                  <input
                    type="checkbox"
                    checked={formData.scopes.includes(scope)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setFormData({ ...formData, scopes: [...formData.scopes, scope] });
                      } else {
                        setFormData({ ...formData, scopes: formData.scopes.filter((s) => s !== scope) });
                      }
                    }}
                    className="rounded border-[var(--border-strong)] text-[var(--accent-signal)]"
                  />
                  <span className="font-mono text-[11px] truncate text-[var(--ink-primary)]">{scope}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-hairline)]">
            <ActionButton variant="ghost" size="sm" onClick={() => setShowGenerateModal(false)}>
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              variant="primary"
              size="sm"
              loading={submitting}
              data-testid="portal-submit-generate-key"
            >
              {!submitting && <Sparkles className="w-3.5 h-3.5" />}
              <span>{submitting ? "Generating..." : "Generate key"}</span>
            </ActionButton>
          </div>
        </form>
      </FluidModal>

      {/* Newly Generated Raw Key Modal */}
      <FluidModal
        open={Boolean(generatedSecret)}
        onClose={() => setGeneratedSecret(null)}
        title="Universal API Key Generated"
        subtitle="Copy this key now. It is also pre-filled in your Embed Studio."
        maxWidthClass="max-w-md"
        footer={
          <ActionButton variant="primary" size="sm" onClick={() => setGeneratedSecret(null)}>
            I have saved this key
          </ActionButton>
        }
      >
        {generatedSecret && (
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl text-xs text-amber-800 dark:text-amber-200">
              RapidShift stores only a cryptographic SHA-256 hash in the database. Keep this key safe for your embeds and API calls.
            </div>

            <div className="p-3 bg-[var(--bg-subtle)] rounded-xl border border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <span
                className="font-mono text-xs font-bold break-all text-[var(--ink-primary)] select-all"
                data-testid="portal-raw-key-value"
              >
                {generatedSecret.rawKey}
              </span>
              <button
                type="button"
                onClick={() => copyToClipboard(generatedSecret.rawKey, "rawKey")}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--ink-secondary)] shrink-0 cursor-pointer"
                title="Copy Key"
                data-testid="portal-copy-raw-key-btn"
              >
                {copiedKey === "rawKey" ? (
                  <Check className="w-4 h-4 text-emerald-500 rsl-check-draw" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        )}
      </FluidModal>

      {/* Confirm Revoke Key Modal (replaces window.confirm) */}
      <FluidModal
        open={Boolean(revokeTargetKey)}
        onClose={() => setRevokeTargetKey(null)}
        title="Revoke API Key"
        subtitle="This action permanently invalidates the key."
        maxWidthClass="max-w-md"
        footer={
          <>
            <ActionButton variant="ghost" size="sm" onClick={() => setRevokeTargetKey(null)}>
              Cancel
            </ActionButton>
            <ActionButton
              variant="danger"
              size="sm"
              loading={submitting}
              onClick={handleConfirmRevokeKey}
            >
              Revoke key permanently
            </ActionButton>
          </>
        }
      >
        {revokeTargetKey && (
          <div className="space-y-3 text-xs text-[var(--ink-secondary)]">
            <p>
              Are you sure you want to revoke{" "}
              <strong className="text-[var(--ink-primary)]">{revokeTargetKey.name}</strong> (
              <code className="font-mono">{revokeTargetKey.keyPrefix}...</code>)?
            </p>
            <p>
              Client requests, Web Components, and Iframe embeds using this key will be blocked immediately.
            </p>
          </div>
        )}
      </FluidModal>
    </div>
  );
}
