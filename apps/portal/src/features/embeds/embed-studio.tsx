"use client";

import { useState, useEffect } from "react";
import {
  Code2,
  Copy,
  Check,
  Key,
  Shield,
  Eye,
  RefreshCw,
  Sparkles,
  LayoutDashboard,
  CreditCard,
  Server,
  Globe,
  LifeBuoy,
  BarChart3,
  Rocket,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { getSiteOrigin } from "@/lib/site-url";
import { ALL_UNIVERSAL_SCOPES } from "@/features/portal/portal-api-keys-view";
import {
  PageHeader,
  SurfacePanel,
  StatusPill,
  SegmentedTabs,
  ActionButton,
} from "@/components/ui/rsl-kit";

export interface WidgetCatalogItem {
  name: string;
  tag: string;
  title: string;
  description: string;
  sensitive: boolean;
  requiredScopes: string[];
}

export interface ClientOption {
  id: string;
  name: string;
}

interface EmbedStudioProps {
  clients: ClientOption[];
  initialClientId?: string;
  widgets: WidgetCatalogItem[];
}

export function EmbedStudio({
  clients,
  initialClientId,
  widgets,
}: EmbedStudioProps) {
  const { showSuccess, showError } = useAlert();
  const [selectedClientId, setSelectedClientId] = useState(
    initialClientId || clients[0]?.id || "cli_preview_01"
  );
  const [selectedWidgetName, setSelectedWidgetName] = useState(
    widgets[0]?.name || "billing-summary"
  );
  const [theme, setTheme] = useState<"light" | "dark" | "system">("light");
  const [embedType, setEmbedType] = useState<"webcomponent" | "iframe" | "api">("webcomponent");
  const [authMode, setAuthMode] = useState<"apikey" | "token">("apikey");
  const [activeTab, setActiveTab] = useState<"preview" | "code">("preview");

  const [universalApiKey, setUniversalApiKey] = useState<string>("");
  const [generatingKey, setGeneratingKey] = useState(false);

  const [activeToken, setActiveToken] = useState<string>("");
  const [mintingToken, setMintingToken] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const selectedWidget =
    widgets.find((w) => w.name === selectedWidgetName) || widgets[0];

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(`rsl_universal_api_key_${selectedClientId}`);
        setUniversalApiKey(saved || "");
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(id);
  }, [selectedClientId]);

  const getWidgetCategoryIcon = (name: string) => {
    if (name.includes("due") || name.includes("billing") || name.includes("invoice") || name.includes("payment")) {
      return CreditCard;
    }
    if (name.includes("server") || name.includes("process")) {
      return Server;
    }
    if (name.includes("domain") || name.includes("ssl") || name.includes("incident") || name.includes("status")) {
      return Globe;
    }
    if (name.includes("support") || name.includes("ticket") || name.includes("sla")) {
      return LifeBuoy;
    }
    if (name.includes("pageviews") || name.includes("vitals") || name.includes("visitor") || name.includes("top-pages") || name.includes("analytics")) {
      return BarChart3;
    }
    if (name.includes("release")) {
      return Rocket;
    }
    return LayoutDashboard;
  };

  const handleGenerateUniversalKey = async () => {
    try {
      setGeneratingKey(true);
      const res = await fetch("/api/v1/portal/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId,
          name: "Universal Embed & Client API Key",
          type: "publishable",
          scopes: [...ALL_UNIVERSAL_SCOPES],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.rawKey) {
        throw new Error(data.error || "Failed to generate API key");
      }
      setUniversalApiKey(data.rawKey);
      setAuthMode("apikey");
      try {
        localStorage.setItem(`rsl_universal_api_key_${selectedClientId}`, data.rawKey);
      } catch {
        // ignore
      }
      showSuccess(
        "Universal API Key Generated",
        "Your permanent API key is now active across all 23 embeds (Web Components & Iframes) and the Client Data API.",
        [
          { label: "Universal API Key", value: data.rawKey, copyable: true, isMonospace: true },
          { label: "Target Client", value: selectedClientId },
        ],
        data.rawKey
      );
    } catch (err: any) {
      showError("API Key Error", err.message || "Failed to generate API key");
    } finally {
      setGeneratingKey(false);
    }
  };

  const handleMintToken = async () => {
    if (!selectedWidget) return;
    try {
      setMintingToken(true);
      const res = await fetch("/api/v1/embed-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId,
          scopes: selectedWidget.requiredScopes,
          allowedOrigins: ["*"],
          ttlSeconds: 900,
        }),
      });
      const data = await res.json();
      const token = data.data?.token || data.token;
      if (res.ok && token) {
        setActiveToken(token);
      } else {
        setActiveToken(`emb_${Date.now().toString(36)}_${selectedClientId.slice(0, 6)}`);
      }
    } catch {
      setActiveToken(`emb_${Date.now().toString(36)}_${selectedClientId.slice(0, 6)}`);
    } finally {
      setMintingToken(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function initToken() {
      try {
        const res = await fetch("/api/v1/embed-tokens", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: selectedClientId,
            scopes: selectedWidget?.requiredScopes || ["billing:read"],
            allowedOrigins: ["*"],
            ttlSeconds: 900,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const token = data.data?.token || data.token;
          if (active && token) setActiveToken(token);
        } else {
          if (active) setActiveToken(`emb_${Date.now().toString(36)}_${selectedClientId.slice(0, 6)}`);
        }
      } catch {
        if (active) setActiveToken(`emb_${Date.now().toString(36)}_${selectedClientId.slice(0, 6)}`);
      }
    }
    initToken();
    return () => {
      active = false;
    };
  }, [selectedClientId, selectedWidgetName]);

  const [previewHeight, setPreviewHeight] = useState<number>(360);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data.type === "rsl-embed-resize" && typeof e.data.height === "number") {
        setPreviewHeight(Math.max(120, Math.ceil(e.data.height)));
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const [origin, setOrigin] = useState<string>("https://rsl.alaqmar.dev");

  useEffect(() => {
    const id = setTimeout(() => {
      setOrigin(getSiteOrigin());
    }, 0);
    return () => clearTimeout(id);
  }, []);
  const displayApiKey = universalApiKey || "rpk_live_YOUR_UNIVERSAL_API_KEY";

  const webComponentSnippet =
    authMode === "apikey"
      ? `<!-- 1. RapidShift Embed Engine (Include once in <head> or <body> — works for all widgets) -->
<script defer src="${origin}/embed.js" data-api-key="${displayApiKey}"></script>

<!-- 2. ${selectedWidget?.title || "Embed Widget"} (Permanent API Key — No Token Minting Needed) -->
<${selectedWidget?.tag || "rsl-widget"}
  api-key="${displayApiKey}"
  theme="${theme}"
></${selectedWidget?.tag || "rsl-widget"}>`
      : `<!-- 1. RapidShift Embed Engine (Include once in <head> or <body>) -->
<script defer src="${origin}/embed.js"></script>

<!-- 2. ${selectedWidget?.title || "Embed Widget"} (15-Minute Scoped Token) -->
<${selectedWidget?.tag || "rsl-widget"}
  client-id="${selectedClientId}"
  theme="${theme}"${activeToken ? `\n  token="${activeToken}"` : ""}
></${selectedWidget?.tag || "rsl-widget"}>`;

  const iframeSnippet =
    authMode === "apikey"
      ? `<!-- RapidShift Embed: ${selectedWidget?.title || "Widget"} (Card-Only Iframe) -->
<iframe
  src="${origin}/embed/${selectedWidget?.name}?apiKey=${displayApiKey}&theme=${theme}"
  width="100%"
  frameborder="0"
  allowtransparency="true"
  style="border: none; width: 100%; background: transparent; display: block; min-height: 260px;"
  loading="lazy"
></iframe>`
      : `<!-- RapidShift Embed: ${selectedWidget?.title || "Widget"} (Card-Only Iframe) -->
<iframe
  src="${origin}/embed/${selectedWidget?.name}?clientId=${selectedClientId}&theme=${theme}${activeToken ? `&token=${activeToken}` : ""}"
  width="100%"
  frameborder="0"
  allowtransparency="true"
  style="border: none; width: 100%; background: transparent; display: block; min-height: 260px;"
  loading="lazy"
></iframe>`;

  const apiSnippet = `// Fetch all client & embed data directly via REST API using the same Universal API Key
const response = await fetch("${origin}/api/v1/client/data?include=client,gate,billing,invoices,fleet,domains,tickets,releases,analytics", {
  headers: {
    "x-api-key": "${displayApiKey}"
  }
});
const { data } = await response.json();
console.log("Client Data:", data);`;

  const currentSnippet =
    embedType === "webcomponent"
      ? webComponentSnippet
      : embedType === "iframe"
        ? iframeSnippet
        : apiSnippet;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(currentSnippet);
    setCopiedCode(true);
    showSuccess("Snippet Copied", "Embed code copied to clipboard.");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const previewUrl =
    authMode === "apikey" && universalApiKey
      ? `/embed/${selectedWidget?.name}?apiKey=${universalApiKey}&theme=${theme}`
      : `/embed/${selectedWidget?.name}?clientId=${selectedClientId}&theme=${theme}${
          activeToken ? `&token=${activeToken}` : ""
        }`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Embed Studio & Universal API Key Generator"
        subtitle={
          <>
            Generate one permanent Universal API Key (
            <code className="font-mono text-[var(--accent-signal)]">rpk_live_...</code>) for any
            client and use it across all {widgets.length} Web Components, Iframes, and the Client
            Data API.
          </>
        }
        actions={
          <ActionButton
            variant="primary"
            onClick={handleGenerateUniversalKey}
            loading={generatingKey}
          >
            {!generatingKey && <Sparkles className="w-3.5 h-3.5" />}
            <span>
              {universalApiKey ? "Regenerate Universal API Key" : "Generate Universal API Key"}
            </span>
          </ActionButton>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-5">
          <SurfacePanel title="Target Client Account">
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              aria-label="Target Client Account"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-medium"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </SurfacePanel>

          <SurfacePanel
            title={
              <span className="inline-flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                <span>Authentication Mode</span>
              </span>
            }
            headerActions={
              <StatusPill tone="success">
                {authMode === "apikey" ? "Permanent Key" : "15m Token"}
              </StatusPill>
            }
            className="space-y-3"
          >
            <div className="space-y-3">
              <SegmentedTabs
                className="w-full grid grid-cols-2"
                value={authMode}
                onChange={setAuthMode}
                items={[
                  { id: "apikey", label: "Universal API Key" },
                  { id: "token", label: "15m Scoped Token" },
                ]}
              />

              {authMode === "apikey" ? (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={universalApiKey}
                    onChange={(e) => {
                      setUniversalApiKey(e.target.value);
                      try {
                        localStorage.setItem(`rsl_universal_api_key_${selectedClientId}`, e.target.value);
                      } catch {
                        // ignore
                      }
                    }}
                    placeholder="Paste rpk_live_... or click Generate below"
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                  />
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={handleGenerateUniversalKey}
                    loading={generatingKey}
                  >
                    {!generatingKey && <Sparkles className="w-3.5 h-3.5 text-[var(--accent-signal)]" />}
                    <span>1-Click Generate Universal API Key</span>
                  </ActionButton>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span
                    className="text-[11px] font-mono text-[var(--ink-muted)] truncate max-w-[180px]"
                    title={activeToken || "Minting..."}
                  >
                    {activeToken || "Minting..."}
                  </span>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={handleMintToken}
                    loading={mintingToken}
                  >
                    {!mintingToken && <RefreshCw className="w-3 h-3" />}
                    <span>Mint 15m Token</span>
                  </ActionButton>
                </div>
              )}
            </div>
          </SurfacePanel>

          <SurfacePanel title="Appearance & Format">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                  Theme
                </label>
                <SegmentedTabs
                  className="w-full grid grid-cols-3"
                  value={theme}
                  onChange={setTheme}
                  items={[
                    { id: "light", label: "Light" },
                    { id: "dark", label: "Dark" },
                    { id: "system", label: "System" },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                  Integration Format
                </label>
                <SegmentedTabs
                  className="w-full grid grid-cols-3"
                  value={embedType}
                  onChange={(val) => {
                    setEmbedType(val);
                    if (val === "api") setActiveTab("code");
                  }}
                  items={[
                    { id: "webcomponent", label: "Component" },
                    { id: "iframe", label: "Iframe" },
                    { id: "api", label: "Data API" },
                  ]}
                />
              </div>
            </div>
          </SurfacePanel>

          <SurfacePanel
            title={`Catalog (${widgets.length} Widgets)`}
            headerActions={
              <span className="text-[11px] font-mono text-[var(--ink-muted)]">rsl-*</span>
            }
          >
            <div className="max-h-[460px] overflow-y-auto scroll-contain space-y-1.5 pr-1">
              {widgets.map((w) => {
                const Icon = getWidgetCategoryIcon(w.name);
                const isSelected = w.name === selectedWidgetName;
                return (
                  <button
                    key={w.name}
                    type="button"
                    onClick={() => setSelectedWidgetName(w.name)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-center gap-2.5 cursor-pointer ${
                      isSelected
                        ? "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border-[var(--accent-signal)]/40 font-semibold"
                        : "border-transparent hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? "text-[var(--accent-signal)]" : "text-[var(--ink-muted)]"
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs truncate" title={w.title}>
                        {w.title}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--ink-muted)] truncate">
                        {w.tag}
                      </div>
                    </div>
                    {w.sensitive && <StatusPill tone="warning">Scoped</StatusPill>}
                  </button>
                );
              })}
            </div>
          </SurfacePanel>
        </div>

        <div className="lg:col-span-8 space-y-5">
          <SurfacePanel
            title={
              <div className="flex flex-wrap items-center gap-2">
                <span>{selectedWidget?.title}</span>
                <code className="text-xs font-mono bg-[var(--bg-subtle)] text-[var(--accent-signal)] px-2 py-0.5 rounded-md border border-[var(--border-hairline)]">
                  &lt;{selectedWidget?.tag}&gt;
                </code>
              </div>
            }
            subtitle={selectedWidget?.description}
            headerActions={
              <SegmentedTabs
                value={activeTab}
                onChange={setActiveTab}
                items={[
                  { id: "preview", label: "Live Preview" },
                  { id: "code", label: "Integration Code" },
                ]}
              />
            }
          >
            {activeTab === "preview" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)] border-b border-[var(--border-hairline)] pb-3">
                  <StatusPill tone="success">
                    Sandbox Viewport — Web Component or Iframe
                  </StatusPill>
                  <span className="font-mono text-[11px] text-[var(--ink-muted)] truncate max-w-[360px]">
                    {previewUrl}
                  </span>
                </div>

                <div className="w-full">
                  <iframe
                    src={previewUrl}
                    style={{ height: `${previewHeight}px` }}
                    className="w-full border-0 bg-transparent block transition-[height] duration-150"
                    title={`Preview of ${selectedWidget?.title}`}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                      {embedType === "webcomponent"
                        ? "Web Component Code"
                        : embedType === "iframe"
                          ? "Iframe Code"
                          : "Client Data REST API Code"}
                    </h3>
                    <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      {authMode === "apikey"
                        ? "Powered by your permanent Universal API Key across all 23 embeds and APIs."
                        : "Powered by a 15-minute scoped embed token."}
                    </p>
                  </div>

                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={handleCopyCode}
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Snippet</span>
                      </>
                    )}
                  </ActionButton>
                </div>

                <pre className="p-4 rounded-xl bg-zinc-950 text-zinc-100 font-mono text-xs overflow-x-auto leading-relaxed border border-zinc-800">
                  {currentSnippet}
                </pre>

                <div className="p-4 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)] space-y-1.5">
                  <div className="font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-emerald-500" />
                    <span>Universal API Key &amp; Scoped Token Architecture</span>
                  </div>
                  <p>
                    Universal API keys (
                    <code className="font-mono text-[var(--accent-signal)]">rpk_live_*</code>) are
                    permanent, revocable from the API Keys dashboard at any time, and work across
                    Web Components, Iframes, and{" "}
                    <code className="font-mono text-[var(--accent-signal)]">
                      GET {origin}/api/v1/client/data
                    </code>
                    .
                  </p>
                </div>
              </div>
            )}
          </SurfacePanel>
        </div>
      </div>
    </div>
  );
}
