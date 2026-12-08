"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Code2,
  Copy,
  Check,
  Key,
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
  ShieldCheck,
  BookOpen,
  Search,
  Monitor,
  Tablet,
  Smartphone,
  Download,
  ExternalLink,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { getSiteOrigin } from "@/lib/site-url";
import { ALL_UNIVERSAL_SCOPES } from "@/features/portal/portal-api-keys-view";
import type { WidgetCatalogItem } from "./embed-studio";
import {
  PageHeader,
  SurfacePanel,
  SegmentedTabs,
  StatusPill,
  ActionButton,
} from "@/components/ui/rsl-kit";

interface PortalEmbedsViewProps {
  clientId: string;
  clientName: string;
  widgets: WidgetCatalogItem[];
}

type PortalWidgetCategory =
  | "all"
  | "billing"
  | "fleet"
  | "monitoring"
  | "support"
  | "analytics"
  | "releases"
  | "dashboard";

function inferCategory(name: string): Exclude<PortalWidgetCategory, "all"> {
  if (name.includes("due") || name.includes("billing") || name.includes("invoice") || name.includes("payment")) {
    return "billing";
  }
  if (name.includes("server") || name.includes("process")) {
    return "fleet";
  }
  if (name.includes("domain") || name.includes("ssl") || name.includes("incident")) {
    return "monitoring";
  }
  if (name.includes("support") || name.includes("ticket") || name.includes("sla")) {
    return "support";
  }
  if (
    name.includes("pageviews") ||
    name.includes("vitals") ||
    name.includes("visitor") ||
    name.includes("top-pages") ||
    name.includes("analytics")
  ) {
    return "analytics";
  }
  if (name.includes("release")) {
    return "releases";
  }
  return "dashboard";
}

export function PortalEmbedsView({
  clientId,
  clientName,
  widgets,
}: PortalEmbedsViewProps) {
  const { showSuccess, showError } = useAlert();
  const [selectedWidgetName, setSelectedWidgetName] = useState(
    widgets[0]?.name || "billing-summary"
  );
  const [categoryFilter, setCategoryFilter] = useState<PortalWidgetCategory>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [theme, setTheme] = useState<"light" | "dark" | "system">("light");
  const [viewportWidth, setViewportWidth] = useState<"100%" | "768px" | "400px">("100%");
  const [embedType, setEmbedType] = useState<"webcomponent" | "iframe" | "react" | "api">("webcomponent");
  const [authMode, setAuthMode] = useState<"apikey" | "token">("apikey");
  const [activeTab, setActiveTab] = useState<"preview" | "code">("preview");

  const [universalApiKey, setUniversalApiKey] = useState<string>("");
  const [generatingKey, setGeneratingKey] = useState(false);

  const [activeToken, setActiveToken] = useState<string>("");
  const [mintingToken, setMintingToken] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [previewKey, setPreviewKey] = useState<number>(0);

  const selectedWidget =
    widgets.find((w) => w.name === selectedWidgetName) || widgets[0];

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(`rsl_universal_api_key_${clientId}`);
        if (saved) setUniversalApiKey(saved);
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(id);
  }, [clientId]);

  const filteredWidgets = useMemo(() => {
    return widgets.filter((w) => {
      const cat = inferCategory(w.name);
      if (categoryFilter !== "all" && cat !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          w.title.toLowerCase().includes(q) ||
          w.tag.toLowerCase().includes(q) ||
          w.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [widgets, categoryFilter, searchQuery]);

  const getWidgetCategoryIcon = (name: string) => {
    const cat = inferCategory(name);
    switch (cat) {
      case "billing":
        return CreditCard;
      case "fleet":
        return Server;
      case "monitoring":
        return Globe;
      case "support":
        return LifeBuoy;
      case "analytics":
        return BarChart3;
      case "releases":
        return Rocket;
      default:
        return LayoutDashboard;
    }
  };

  const handleGenerateUniversalKey = async () => {
    try {
      setGeneratingKey(true);
      const res = await fetch("/api/v1/portal/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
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
      setPreviewKey((k) => k + 1);
      try {
        localStorage.setItem(`rsl_universal_api_key_${clientId}`, data.rawKey);
      } catch {
        // ignore
      }
      showSuccess(
        "Universal API Key Generated",
        "Your permanent API key is now active across all 23 embeds (Web Components & Iframes) and the Client Data API.",
        [
          { label: "Universal API Key", value: data.rawKey, copyable: true, isMonospace: true },
          { label: "Client Account", value: clientId, isMonospace: true },
        ],
        data.rawKey
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate API key";
      showError("API Key Error", msg);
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
          clientId,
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
        setActiveToken(`emb_${Date.now().toString(36)}_${clientId.slice(0, 6)}`);
      }
      setPreviewKey((k) => k + 1);
    } catch {
      setActiveToken(`emb_${Date.now().toString(36)}_${clientId.slice(0, 6)}`);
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
            clientId,
            scopes: selectedWidget?.requiredScopes?.length ? selectedWidget.requiredScopes : ["billing:read"],
            allowedOrigins: ["*"],
            ttlSeconds: 900,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const token = data.data?.token || data.token;
          if (active && token) setActiveToken(token);
        } else {
          if (active) setActiveToken(`emb_${Date.now().toString(36)}_${clientId.slice(0, 6)}`);
        }
      } catch {
        if (active) setActiveToken(`emb_${Date.now().toString(36)}_${clientId.slice(0, 6)}`);
      }
    }
    initToken();
    return () => {
      active = false;
    };
  }, [clientId, selectedWidgetName, selectedWidget?.requiredScopes]);

  const [previewHeight, setPreviewHeight] = useState<number>(360);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data.type === "rsl-embed-resize" && typeof e.data.height === "number") {
        setPreviewHeight(Math.max(120, Math.ceil(e.data.height) + 8));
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
      ? `<!-- 1. RapidShift Embed Runtime (Place once in your page — works for all 23 widgets!) -->
<script defer src="${origin}/embed.js" data-api-key="${displayApiKey}"></script>

<!-- 2. ${selectedWidget?.title || "Embed Widget"} (Permanent API Key — Card-Only Self-Contained Layout) -->
<${selectedWidget?.tag || "rsl-widget"}
  api-key="${displayApiKey}"
  theme="${theme}"
></${selectedWidget?.tag || "rsl-widget"}>`
      : `<!-- 1. RapidShift Embed Runtime (Place once in your page) -->
<script defer src="${origin}/embed.js"></script>

<!-- 2. ${selectedWidget?.title || "Embed Widget"} (15-Minute Scoped Token) -->
<${selectedWidget?.tag || "rsl-widget"}
  client-id="${clientId}"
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
  src="${origin}/embed/${selectedWidget?.name}?clientId=${clientId}&theme=${theme}${activeToken ? `&token=${activeToken}` : ""}"
  width="100%"
  frameborder="0"
  allowtransparency="true"
  style="border: none; width: 100%; background: transparent; display: block; min-height: 260px;"
  loading="lazy"
></iframe>`;

  const reactSnippet = `// Next.js / React Component Integration (${selectedWidget?.title || "Widget"})
import Script from "next/script";

export function ClientPortalWidget() {
  return (
    <>
      <Script src="${origin}/embed.js" data-api-key="${displayApiKey}" strategy="afterInteractive" />
      {/* @ts-expect-error Custom Web Component */}
      <${selectedWidget?.tag || "rsl-widget"} api-key="${displayApiKey}" theme="${theme}" />
    </>
  );
}`;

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
        : embedType === "react"
          ? reactSnippet
          : apiSnippet;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(currentSnippet);
    setCopiedCode(true);
    showSuccess("Snippet Copied", "Integration snippet copied to clipboard.");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDownloadDemoHtml = () => {
    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${clientName} — ${selectedWidget?.title || "Widget"}</title>
  <script defer src="${origin}/embed.js" data-api-key="${displayApiKey}"></script>
  <style>
    body {
      margin: 0;
      padding: 32px;
      font-family: system-ui, -apple-system, sans-serif;
      background: ${theme === "dark" ? "#09090b" : "#f6f6f3"};
      color: ${theme === "dark" ? "#fafafa" : "#111113"};
    }
    .container { max-width: 960px; margin: 0 auto; }
  </style>
</head>
<body>
  <div class="container">
    <${selectedWidget?.tag || "rsl-billing-summary"} api-key="${displayApiKey}" theme="${theme}"></${selectedWidget?.tag || "rsl-billing-summary"}>
  </div>
</body>
</html>`;
    const blob = new Blob([htmlContent], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rsl-${selectedWidget?.name || "widget"}-demo.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const previewUrl =
    authMode === "apikey" && universalApiKey
      ? `/embed/${selectedWidget?.name}?apiKey=${universalApiKey}&theme=${theme}`
      : `/embed/${selectedWidget?.name}?clientId=${clientId}&theme=${theme}${
          activeToken ? `&token=${activeToken}` : ""
        }`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Embed Studio"
        meta={<StatusPill tone="info">{widgets.length} card-only widgets</StatusPill>}
        subtitle={
          <span>
            Generate one Universal API Key (<code className="font-mono text-[var(--accent-signal)]">rpk_live_...</code>) for{" "}
            <strong title={clientName} className="text-[var(--ink-primary)]">
              {clientName}
            </strong>{" "}
            and embed across Web Components, Iframes, or REST APIs.
          </span>
        }
        actions={
          <>
            <ActionButton
              variant="primary"
              size="sm"
              loading={generatingKey}
              onClick={handleGenerateUniversalKey}
            >
              {!generatingKey && <Sparkles className="w-3.5 h-3.5" />}
              <span>{universalApiKey ? "Regenerate universal key" : "Generate universal key"}</span>
            </ActionButton>

            <ActionButton variant="secondary" size="sm" onClick={handleDownloadDemoHtml}>
              <Download className="w-3.5 h-3.5" />
              <span>Download HTML demo</span>
            </ActionButton>

            <Link
              href="/resources#embed-playground"
              className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Docs &amp; guide</span>
            </Link>
          </>
        }
      />

      {/* Master-Detail Studio Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:h-[calc(100dvh-14.5rem)] lg:min-h-[680px] lg:overflow-hidden">
        {/* Left Column: Auth Mode, Theme & Scrollable Widget Catalog */}
        <div className="lg:col-span-4 flex flex-col gap-4 lg:h-full lg:overflow-hidden">
          <SurfacePanel className="shrink-0">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                  <span>Auth &amp; theme</span>
                </label>
                <div className="inline-flex rounded-lg border border-[var(--border-hairline)] p-0.5 bg-[var(--bg-subtle)]">
                  {(["light", "dark", "system"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTheme(t)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                        theme === t
                          ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAuthMode("apikey")}
                  className={`py-1.5 px-2.5 min-h-9 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                    authMode === "apikey"
                      ? "bg-[var(--accent-signal)] text-white border-transparent"
                      : "bg-[var(--bg-subtle)]/60 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border-[var(--border-hairline)]"
                  }`}
                >
                  Universal API Key
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("token")}
                  className={`py-1.5 px-2.5 min-h-9 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                    authMode === "token"
                      ? "bg-[var(--accent-signal)] text-white border-transparent"
                      : "bg-[var(--bg-subtle)]/60 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border-[var(--border-hairline)]"
                  }`}
                >
                  15m Scoped Token
                </button>
              </div>

              {authMode === "apikey" ? (
                <input
                  type="text"
                  value={universalApiKey}
                  onChange={(e) => {
                    setUniversalApiKey(e.target.value);
                    try {
                      localStorage.setItem(`rsl_universal_api_key_${clientId}`, e.target.value);
                    } catch {
                      // ignore
                    }
                  }}
                  placeholder="Paste rpk_live_... or click Generate above"
                  className="w-full px-3 py-1.5 min-h-9 text-xs font-mono rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                />
              ) : (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span title={activeToken} className="text-[11px] font-mono text-[var(--ink-muted)] truncate max-w-[180px]">
                    {activeToken || "Minting..."}
                  </span>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    loading={mintingToken}
                    onClick={handleMintToken}
                  >
                    {!mintingToken && <RefreshCw className="w-3 h-3" />}
                    <span>Mint token</span>
                  </ActionButton>
                </div>
              )}
            </div>
          </SurfacePanel>

          {/* Independently Scrollable Widget Catalog */}
          <div className="rsl-surface-card p-4 flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="flex items-center justify-between mb-2.5 shrink-0">
              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                Available widgets ({filteredWidgets.length}/{widgets.length})
              </span>
              <span className="text-[11px] font-mono text-[var(--ink-muted)]">rsl-*</span>
            </div>

            <div className="relative mb-2.5 shrink-0">
              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search widgets by name or tag..."
                className="w-full pl-8 pr-3 py-1.5 min-h-9 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
            </div>

            <div className="flex flex-wrap gap-1 mb-3 shrink-0">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "billing", label: "Billing" },
                  { id: "fleet", label: "Fleet" },
                  { id: "monitoring", label: "Domains" },
                  { id: "support", label: "Support" },
                  { id: "analytics", label: "Analytics" },
                  { id: "releases", label: "Releases" },
                  { id: "dashboard", label: "Suites" },
                ] as Array<{ id: PortalWidgetCategory; label: string }>
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    categoryFilter === cat.id
                      ? "bg-[var(--accent-signal)] text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--border-hairline)]"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto scroll-contain space-y-1.5 pr-1">
              {filteredWidgets.map((w) => {
                const Icon = getWidgetCategoryIcon(w.name);
                const isSelected = w.name === selectedWidgetName;
                return (
                  <button
                    key={w.name}
                    type="button"
                    onClick={() => setSelectedWidgetName(w.name)}
                    className={`w-full text-left p-2.5 rounded-xl transition-colors flex items-start gap-2.5 cursor-pointer border ${
                      isSelected
                        ? "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border-[var(--accent-signal)]/40 font-semibold"
                        : "border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]/60 text-[var(--ink-primary)]"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isSelected ? "text-[var(--accent-signal)]" : "text-[var(--ink-muted)]"
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div title={w.title} className="text-xs truncate">{w.title}</div>
                      <div title={`<${w.tag}>`} className="text-[11px] font-mono text-[var(--ink-muted)] truncate">
                        &lt;{w.tag}&gt;
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Live Preview & Code Snippets */}
        <div className="lg:col-span-8 lg:h-full lg:overflow-y-auto scroll-contain space-y-5 pr-0.5">
          <SurfacePanel>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold text-[var(--ink-primary)]">
                    {selectedWidget?.title}
                  </h2>
                  <code className="text-xs font-mono bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--accent-signal)] px-2 py-0.5 rounded">
                    &lt;{selectedWidget?.tag}&gt;
                  </code>
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  {selectedWidget?.description}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <ActionButton
                  variant={activeTab === "preview" ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setActiveTab("preview")}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live preview</span>
                </ActionButton>
                <ActionButton
                  variant={activeTab === "code" ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setActiveTab("code")}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Integration code</span>
                </ActionButton>
              </div>
            </div>
          </SurfacePanel>

          {activeTab === "preview" ? (
            <SurfacePanel
              padded={false}
              title={
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Card-only viewport / Zero wrapper padding</span>
                </span>
              }
              headerActions={
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewportWidth("100%")}
                      className={`p-1.5 rounded text-xs transition-colors cursor-pointer ${
                        viewportWidth === "100%"
                          ? "bg-[var(--accent-signal)] text-white"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      }`}
                      title="Desktop Width (100%)"
                    >
                      <Monitor className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewportWidth("768px")}
                      className={`p-1.5 rounded text-xs transition-colors cursor-pointer ${
                        viewportWidth === "768px"
                          ? "bg-[var(--accent-signal)] text-white"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      }`}
                      title="Tablet Width (768px)"
                    >
                      <Tablet className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewportWidth("400px")}
                      className={`p-1.5 rounded text-xs transition-colors cursor-pointer ${
                        viewportWidth === "400px"
                          ? "bg-[var(--accent-signal)] text-white"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      }`}
                      title="Mobile Width (400px)"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setPreviewKey((k) => k + 1)}
                    title="Reload Preview"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </ActionButton>

                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-primary)] transition-colors"
                  >
                    <span>Popout</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              }
            >
              <div
                className={`p-5 flex justify-center transition-colors ${
                  theme === "dark" ? "bg-[#09090b]" : "bg-[#f6f6f3]"
                }`}
              >
                <div style={{ width: viewportWidth, maxWidth: "100%" }} className="transition-[width] duration-200">
                  <iframe
                    key={previewKey}
                    src={previewUrl}
                    style={{ height: `${previewHeight}px` }}
                    className="w-full border-0 bg-transparent block transition-[height] duration-150"
                    title={`Preview of ${selectedWidget?.title}`}
                  />
                </div>
              </div>
            </SurfacePanel>
          ) : null}

          {/* Multi-Format Code Snippets */}
          <SurfacePanel
            headerActions={
              <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                <SegmentedTabs
                  value={embedType}
                  onChange={setEmbedType}
                  items={[
                    { id: "webcomponent", label: "1. Web Component" },
                    { id: "iframe", label: "2. Card-Only Iframe" },
                    { id: "react", label: "3. Next.js / React" },
                    { id: "api", label: "4. REST API" },
                  ]}
                />

                <ActionButton variant="primary" size="sm" onClick={handleCopyCode}>
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 rsl-check-draw" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy snippet</span>
                    </>
                  )}
                </ActionButton>
              </div>
            }
          >
            <div className="space-y-4">
              <pre className="p-4 rounded-xl bg-zinc-950 text-zinc-100 font-mono text-xs overflow-x-auto leading-relaxed border border-[var(--border-hairline)]">
                {currentSnippet}
              </pre>

              <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)] flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    Universal API Key &amp; Domain Portability:{" "}
                  </span>
                  Your Universal API Key (<code className="font-mono text-[var(--accent-signal)]">rpk_live_...</code>) automatically resolves your client account (<code className="font-mono text-[var(--accent-signal)]">{clientId}</code>) for Web Components, Iframes, and <code className="font-mono text-[var(--accent-signal)]">GET {origin}/api/v1/client/data</code>.
                </div>
              </div>
            </div>
          </SurfacePanel>
        </div>
      </div>
    </div>
  );
}
