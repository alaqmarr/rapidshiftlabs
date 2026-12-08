"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Globe,
  ShieldCheck,
  Plus,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Lock,
  ExternalLink,
  Code2,
  FileText,
  Play,
  Pause,
  Sparkles,
  Server,
  ArrowRight,
  Copy,
  Check,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { IosSpinner } from "@/components/ui/ios-spinner";
import { ConfirmActionDialog } from "@/components/ui/motion-primitives";
import type { SerializedProcess, ClientOption } from "./server-manager";
import {
  SurfacePanel,
  StatusPill,
  SegmentedTabs,
  ActionButton,
  FluidModal,
  FluidDrawer,
} from "@/components/ui/rsl-kit";

interface NginxSite {
  filename: string;
  domains: string[];
  primaryDomain: string;
  enabled: boolean;
  mode: "proxy" | "static" | "redirect" | "custom";
  proxyTarget: string | null;
  proxyPort: number | null;
  rootPath: string | null;
  redirectTarget: string | null;
  sslEnabled: boolean;
  sslCertPath: string | null;
  sslExpiresAt: string | null;
  websocketsEnabled: boolean;
  clientMaxBodySize: string | null;
  rawConfig: string;
}

interface ListeningPort {
  port: number;
  address: string;
  process: string;
}

interface NginxStatusPayload {
  installed: boolean;
  running: boolean;
  version: string | null;
  certbotInstalled: boolean;
  configTestOk: boolean;
  configTestOutput: string;
  listeningPorts: ListeningPort[];
  sites: NginxSite[];
  simulatedFallback?: boolean;
}

interface NginxSslManagerProps {
  serverId: string;
  serverName: string;
  serverHost: string;
  processes: SerializedProcess[];
  clients: ClientOption[];
}

function buildLivePreviewConfig(params: {
  domains: string[];
  mode: "proxy" | "static" | "redirect";
  proxyHost: string;
  proxyPort: string;
  rootPath: string;
  spaFallback: boolean;
  redirectTarget: string;
  redirectPermanent: boolean;
  enableWebsockets: boolean;
  clientMaxBodySize: string;
  enableGzip: boolean;
  enableSecurityHeaders: boolean;
}): string {
  const cleanDomains = params.domains.filter(Boolean);
  const serverNames = cleanDomains.length > 0 ? cleanDomains.join(" ") : "app.yourdomain.com";
  const lines: string[] = [
    `# Managed by RapidShift Labs Fleet Nginx Manager`,
    `server {`,
    `    listen 80;`,
    `    listen [::]:80;`,
    `    server_name ${serverNames};`,
    ``,
    `    client_max_body_size ${params.clientMaxBodySize || "50M"};`,
  ];

  if (params.enableSecurityHeaders) {
    lines.push(
      `    add_header X-Content-Type-Options "nosniff" always;`,
      `    add_header Referrer-Policy "strict-origin-when-cross-origin" always;`,
      `    add_header X-XSS-Protection "1; mode=block" always;`
    );
  }

  if (params.enableGzip && params.mode !== "redirect") {
    lines.push(
      ``,
      `    gzip on;`,
      `    gzip_vary on;`,
      `    gzip_min_length 1024;`,
      `    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;`
    );
  }

  if (params.mode === "redirect") {
    const code = params.redirectPermanent ? 301 : 302;
    const target = (params.redirectTarget || "https://target-domain.com").replace(/\/$/, "");
    lines.push(
      ``,
      `    location / {`,
      `        return ${code} ${target}$request_uri;`,
      `    }`
    );
  } else if (params.mode === "static") {
    const root = params.rootPath || `/var/www/${cleanDomains[0] || "app"}/dist`;
    lines.push(
      ``,
      `    root ${root};`,
      `    index index.html index.htm;`,
      ``,
      `    location / {`,
      `        try_files ${params.spaFallback ? "$uri $uri/ /index.html" : "$uri $uri/ =404"};`,
      `    }`
    );
  } else {
    lines.push(
      ``,
      `    location / {`,
      `        proxy_pass http://${params.proxyHost || "127.0.0.1"}:${params.proxyPort || "3000"};`,
      `        proxy_http_version 1.1;`,
      `        proxy_set_header Host $host;`,
      `        proxy_set_header X-Real-IP $remote_addr;`,
      `        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`,
      `        proxy_set_header X-Forwarded-Proto $scheme;`
    );
    if (params.enableWebsockets) {
      lines.push(
        `        proxy_set_header Upgrade $http_upgrade;`,
        `        proxy_set_header Connection "upgrade";`,
        `        proxy_buffering off;`
      );
    }
    lines.push(`        proxy_read_timeout 300s;`, `    }`);
  }

  lines.push(`}`);
  return lines.join("\n");
}

export function NginxSslManager({
  serverId,
  serverName,
  serverHost,
  processes,
  clients,
}: NginxSslManagerProps) {
  const { showSuccess, showError } = useAlert();
  const [nginx, setNginx] = useState<NginxStatusPayload | null>(null);
  const [defaultSslEmail, setDefaultSslEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [actionSiteName, setActionSiteName] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [primaryDomain, setPrimaryDomain] = useState("");
  const [includeWww, setIncludeWww] = useState(false);
  const [extraAliases, setExtraAliases] = useState("");
  const [linkClientId, setLinkClientId] = useState("");
  const [mode, setMode] = useState<"proxy" | "static" | "redirect">("proxy");
  const [proxyHost, setProxyHost] = useState("127.0.0.1");
  const [proxyPort, setProxyPort] = useState("3000");
  const [rootPath, setRootPath] = useState("/var/www/html");
  const [spaFallback, setSpaFallback] = useState(true);
  const [redirectTarget, setRedirectTarget] = useState("https://");
  const [redirectPermanent, setRedirectPermanent] = useState(true);
  const [enableWebsockets, setEnableWebsockets] = useState(true);
  const [clientMaxBodySize, setClientMaxBodySize] = useState("50M");
  const [enableGzip, setEnableGzip] = useState(true);
  const [enableSecurityHeaders, setEnableSecurityHeaders] = useState(true);
  const [autoProvisionSsl, setAutoProvisionSsl] = useState(true);
  const [sslEmail, setSslEmail] = useState("");
  const [autoInstallCertbot, setAutoInstallCertbot] = useState(true);
  const [showRawPreview, setShowRawPreview] = useState(false);
  const [rawOverrideEnabled, setRawOverrideEnabled] = useState(false);
  const [rawOverrideText, setRawOverrideText] = useState("");
  const [isSavingSite, setIsSavingSite] = useState(false);

  const [sslTargetSite, setSslTargetSite] = useState<NginxSite | null>(null);
  const [isProvisioningSsl, setIsProvisioningSsl] = useState(false);
  const [sslOutputLog, setSslOutputLog] = useState<string | null>(null);

  const [inspectSite, setInspectSite] = useState<NginxSite | null>(null);
  const [inspectEditedRaw, setInspectEditedRaw] = useState("");
  const [isSavingRawEdit, setIsSavingRawEdit] = useState(false);

  const [logsDrawerOpen, setLogsDrawerOpen] = useState(false);
  const [logType, setLogType] = useState<"error" | "access">("error");
  const [logsText, setLogsText] = useState("");
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [pendingDeleteSite, setPendingDeleteSite] = useState<NginxSite | null>(null);

  const loadNginxStatus = useCallback(async (isRefresh = false) => {
    if (isRefresh) setLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/nginx`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch Nginx status");
      setNginx(data.nginx);
      if (data.defaultSslEmail) {
        setDefaultSslEmail(data.defaultSslEmail);
        setSslEmail((prev) => prev || data.defaultSslEmail);
      }
    } catch (err: any) {
      showError("Nginx Probe Error", err.message);
    } finally {
      setLoading(false);
    }
  }, [serverId, showError]);

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/admin/servers/${serverId}/nginx`)
      .then((res) => res.json().then((d) => ({ ok: res.ok, d })))
      .then(({ ok, d }) => {
        if (!active) return;
        if (!ok) throw new Error(d.error || "Failed to fetch Nginx status");
        setNginx(d.nginx);
        if (d.defaultSslEmail) {
          setDefaultSslEmail(d.defaultSslEmail);
          setSslEmail((prev) => prev || d.defaultSslEmail);
        }
      })
      .catch((err: any) => {
        if (active) showError("Nginx Probe Error", err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serverId, showError]);

  const computedDomains = useMemo(() => {
    const list: string[] = [];
    const main = primaryDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    if (main) {
      list.push(main);
      if (includeWww && !main.startsWith("www.")) {
        list.push(`www.${main}`);
      }
    }
    if (extraAliases.trim()) {
      for (const part of extraAliases.split(/[,\s]+/)) {
        const clean = part.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
        if (clean && !list.includes(clean)) list.push(clean);
      }
    }
    return list;
  }, [primaryDomain, includeWww, extraAliases]);

  const previewConfig = useMemo(
    () =>
      buildLivePreviewConfig({
        domains: computedDomains,
        mode,
        proxyHost,
        proxyPort,
        rootPath,
        spaFallback,
        redirectTarget,
        redirectPermanent,
        enableWebsockets,
        clientMaxBodySize,
        enableGzip,
        enableSecurityHeaders,
      }),
    [
      computedDomains,
      mode,
      proxyHost,
      proxyPort,
      rootPath,
      spaFallback,
      redirectTarget,
      redirectPermanent,
      enableWebsockets,
      clientMaxBodySize,
      enableGzip,
      enableSecurityHeaders,
    ]
  );

  async function handleTestAndReload() {
    setReloading(true);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/nginx`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reload" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Nginx reload failed");
      showSuccess("Nginx Validated & Reloaded", data.output || "Syntax OK & graceful reload complete.");
      void loadNginxStatus();
    } catch (err: any) {
      showError("Nginx Validation Failed", err.message);
    } finally {
      setReloading(false);
    }
  }

  async function handleCreateAndLinkDomain(e: React.FormEvent) {
    e.preventDefault();
    if (computedDomains.length === 0) {
      showError("Domain Required", "Enter at least one domain or subdomain (e.g. app.client.com).");
      return;
    }

    setIsSavingSite(true);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/nginx`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          domains: computedDomains,
          clientId: linkClientId || undefined,
          mode,
          proxyHost,
          proxyPort: Number(proxyPort) || 3000,
          rootPath,
          spaFallback,
          redirectTarget,
          redirectPermanent,
          enableWebsockets,
          clientMaxBodySize,
          enableGzip,
          enableSecurityHeaders,
          enableSite: true,
          rawOverride: rawOverrideEnabled ? rawOverrideText : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create Nginx virtual host");

      let sslNote = "HTTP reverse proxy active & Nginx gracefully reloaded.";
      if (autoProvisionSsl) {
        const sslRes = await fetch(`/api/v1/admin/servers/${serverId}/nginx/ssl`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            domains: computedDomains,
            email: sslEmail || defaultSslEmail,
            redirectHttpToHttps: true,
            installCertbotIfMissing: autoInstallCertbot,
          }),
        });
        const sslData = await sslRes.json();
        if (sslRes.ok) {
          sslNote = `Let's Encrypt SSL certificate provisioned & HTTPS 443 redirect enabled!`;
        } else {
          showError(
            "Nginx Site Created — SSL Pending DNS",
            `Domain block '${data.filename}' is live on port 80, but Certbot reported: ${sslData.error}. Verify your DNS A-record points to ${serverHost} and click 'Generate SSL' on the card.`
          );
          setIsWizardOpen(false);
          setPrimaryDomain("");
          void loadNginxStatus();
          return;
        }
      }

      showSuccess(
        "Domain Linked & Live",
        `${computedDomains.join(", ")} configured on ${serverName}. ${sslNote}`
      );
      setIsWizardOpen(false);
      setPrimaryDomain("");
      setExtraAliases("");
      void loadNginxStatus();
    } catch (err: any) {
      showError("Nginx Configuration Error", err.message);
    } finally {
      setIsSavingSite(false);
    }
  }

  async function handleProvisionSslForSite(e: React.FormEvent) {
    e.preventDefault();
    if (!sslTargetSite) return;
    setIsProvisioningSsl(true);
    setSslOutputLog(null);

    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/nginx/ssl`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domains: sslTargetSite.domains,
          email: sslEmail || defaultSslEmail,
          redirectHttpToHttps: true,
          installCertbotIfMissing: autoInstallCertbot,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "SSL generation failed");

      setSslOutputLog(data.output || "SSL certificate issued and deployed.");
      showSuccess(
        "SSL Certificate Issued",
        `HTTPS (443) is now active for ${sslTargetSite.domains.join(", ")}.`
      );
      void loadNginxStatus();
    } catch (err: any) {
      setSslOutputLog(`ERROR: ${err.message}`);
      showError("SSL Generation Failed", err.message);
    } finally {
      setIsProvisioningSsl(false);
    }
  }

  async function handleToggleSite(site: NginxSite) {
    setActionSiteName(site.filename);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/nginx`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle",
          filename: site.filename,
          enable: !site.enabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to toggle site");
      showSuccess(
        !site.enabled ? "Site Enabled" : "Site Disabled",
        `${site.filename} is now ${!site.enabled ? "enabled in sites-enabled" : "disabled"} and Nginx reloaded.`
      );
      void loadNginxStatus();
    } catch (err: any) {
      showError("Toggle Failed", err.message);
    } finally {
      setActionSiteName(null);
    }
  }

  function handleDeleteSite(site: NginxSite) {
    setPendingDeleteSite(site);
  }

  async function executeDeleteSite() {
    if (!pendingDeleteSite) return;
    const site = pendingDeleteSite;
    setActionSiteName(site.filename);
    try {
      const res = await fetch(
        `/api/v1/admin/servers/${serverId}/nginx?filename=${encodeURIComponent(site.filename)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove site");
      setPendingDeleteSite(null);
      showSuccess("Site Removed", `Removed '${site.filename}' and reloaded Nginx.`);
      void loadNginxStatus();
    } catch (err: any) {
      showError("Delete Failed", err.message);
    } finally {
      setActionSiteName(null);
    }
  }

  async function handleSaveRawSiteEdit() {
    if (!inspectSite) return;
    setIsSavingRawEdit(true);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/nginx`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          filename: inspectSite.filename,
          domains: inspectSite.domains,
          enableSite: inspectSite.enabled,
          rawOverride: inspectEditedRaw,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Syntax check failed");
      showSuccess("Config Validated & Saved", `Updated ${inspectSite.filename} and reloaded Nginx.`);
      setInspectSite(null);
      void loadNginxStatus();
    } catch (err: any) {
      showError("Nginx Syntax Error (Rolled Back)", err.message);
    } finally {
      setIsSavingRawEdit(false);
    }
  }

  async function fetchNginxLogs(kind: "error" | "access") {
    setLogType(kind);
    setLogsDrawerOpen(true);
    setLoadingLogs(true);
    try {
      const res = await fetch(`/api/v1/admin/servers/${serverId}/nginx?logs=${kind}&lines=120`);
      const data = await res.json();
      setLogsText(data.logs || "No log output.");
    } catch (err: any) {
      setLogsText(`Failed to load logs: ${err.message}`);
    } finally {
      setLoadingLogs(false);
    }
  }

  return (
    <SurfacePanel
      padded={false}
      title={
        <div className="flex flex-wrap items-center gap-2">
          <Globe className="w-4 h-4 text-[var(--accent-signal)]" />
          <span>Nginx Reverse Proxy &amp; Direct SSL Manager</span>
          {nginx && (
            <>
              <StatusPill tone={nginx.running ? "success" : "danger"}>
                {nginx.installed
                  ? `nginx/${nginx.version || "active"} (${nginx.running ? "Running" : "Stopped"})`
                  : "Nginx Not Detected"}
              </StatusPill>
              <StatusPill tone={nginx.certbotInstalled ? "info" : "warning"}>
                {nginx.certbotInstalled ? "Certbot SSL Ready" : "Certbot Auto-Installable"}
              </StatusPill>
              {nginx.simulatedFallback && <StatusPill tone="warning">Sandbox Preview</StatusPill>}
            </>
          )}
        </div>
      }
      subtitle={
        <>
          Visually link domains to PM2 apps or static builds without writing Nginx blocks — includes atomic{" "}
          <code className="font-mono text-[11px]">nginx -t</code> rollback &amp; 1-click Let&apos;s Encrypt SSL.
        </>
      }
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => fetchNginxLogs("error")}
          >
            <FileText className="w-3.5 h-3.5 text-amber-500" />
            <span>Nginx Logs</span>
          </ActionButton>

          <ActionButton
            variant="secondary"
            size="sm"
            onClick={handleTestAndReload}
            disabled={reloading || loading}
            loading={reloading}
          >
            {!reloading && <RefreshCw className="w-3.5 h-3.5 text-emerald-500" />}
            <span>Test &amp; Reload</span>
          </ActionButton>

          <ActionButton
            variant="primary"
            size="sm"
            onClick={() => {
              setRawOverrideEnabled(false);
              setShowRawPreview(false);
              setIsWizardOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Link Domain &amp; SSL</span>
          </ActionButton>
        </div>
      }
    >
      {nginx && nginx.listeningPorts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-hairline)] text-xs font-mono">
          <span className="text-[var(--ink-secondary)] font-semibold flex items-center gap-1.5 font-sans">
            <Server className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
            Active App Ports on {serverName}:
          </span>
          {nginx.listeningPorts.map((lp) => (
            <button
              key={lp.port}
              type="button"
              onClick={() => {
                setMode("proxy");
                setProxyPort(String(lp.port));
                setIsWizardOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--accent-signal-soft)] hover:opacity-85 text-[var(--accent-signal)] border border-[var(--accent-signal)]/25 transition-opacity cursor-pointer"
              title={`Click to link a domain to port ${lp.port}`}
            >
              <span className="font-bold">:{lp.port}</span>
              <span className="text-[var(--ink-secondary)]">({lp.process})</span>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center space-y-2">
          <IosSpinner size="md" className="mx-auto text-[var(--accent-signal)]" />
          <p className="text-xs font-mono text-[var(--ink-muted)]">
            Scanning /etc/nginx/sites-available, symlinks, and Let&apos;s Encrypt certificates...
          </p>
        </div>
      ) : !nginx || nginx.sites.length === 0 ? (
        <div className="p-12 text-center space-y-3">
          <Globe className="w-9 h-9 mx-auto text-[var(--ink-muted)] opacity-50" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              No Nginx domain virtual hosts configured yet
            </p>
            <p className="text-xs text-[var(--ink-secondary)] max-w-md mx-auto">
              Point your domain&apos;s DNS A-record to{" "}
              <strong className="text-[var(--ink-primary)]">{serverHost}</strong>, then click{" "}
              <strong>Link Domain &amp; SSL</strong> to bind it to any PM2 port and issue HTTPS automatically.
            </p>
          </div>
          <ActionButton
            variant="primary"
            size="sm"
            onClick={() => setIsWizardOpen(true)}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Domain Block</span>
          </ActionButton>
        </div>
      ) : (
        <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-2 gap-4">
          {nginx.sites.map((site) => {
            const busy = actionSiteName === site.filename;
            const protocol = site.sslEnabled ? "https" : "http";
            return (
              <div
                key={site.filename}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                  site.enabled
                    ? "bg-[var(--bg-subtle)]/40 border-[var(--border-hairline)]"
                    : "bg-[var(--bg-subtle)]/20 border-dashed border-[var(--border-strong)] opacity-75"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`${protocol}://${site.primaryDomain}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-sm text-[var(--ink-primary)] hover:text-[var(--accent-signal)] inline-flex items-center gap-1 truncate"
                        >
                          {site.primaryDomain}
                          <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                        </a>
                        {site.domains.length > 1 && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] text-[10px] font-mono">
                            +{site.domains.length - 1} alias
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-[var(--ink-muted)] mt-0.5">
                        /etc/nginx/sites-available/{site.filename}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {site.sslEnabled ? (
                        <StatusPill tone="success">HTTPS SSL</StatusPill>
                      ) : (
                        <StatusPill tone="warning">HTTP Only</StatusPill>
                      )}
                      <StatusPill tone={site.enabled ? "info" : "neutral"}>
                        {site.enabled ? "Enabled" : "Disabled"}
                      </StatusPill>
                    </div>
                  </div>

                  <div className="px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-mono flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[var(--ink-primary)] min-w-0">
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)] font-semibold capitalize">
                        {site.mode}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                      <span className="font-semibold text-[var(--accent-signal)] truncate">
                        {site.proxyTarget || site.rootPath || site.redirectTarget || "Custom directives"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                      {site.websocketsEnabled && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
                          WS/SSE
                        </span>
                      )}
                      {site.clientMaxBodySize && <span>Max {site.clientMaxBodySize}</span>}
                    </div>
                  </div>

                  {site.sslExpiresAt && (
                    <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Cert valid until: {site.sslExpiresAt}
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSslTargetSite(site);
                      setSslOutputLog(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      site.sslEnabled
                        ? "bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                        : "bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500 shadow-xs"
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {site.sslEnabled ? "Renew / Re-Issue SSL" : "Generate Free SSL"}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setInspectSite(site);
                        setInspectEditedRaw(site.rawConfig);
                      }}
                    >
                      <Code2 className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                      <span>Config</span>
                    </ActionButton>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleSite(site)}
                      className="p-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                      title={site.enabled ? "Disable site" : "Enable site"}
                    >
                      {site.enabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-emerald-500" />}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteSite(site)}
                      className="p-2 rounded-lg hover:bg-rose-500/15 text-[var(--ink-muted)] hover:text-rose-500 border border-transparent hover:border-rose-500/30 transition-colors cursor-pointer"
                      title="Delete Nginx site"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <FluidModal
        open={isWizardOpen}
        onClose={() => {
          if (!isSavingSite) setIsWizardOpen(false);
        }}
        maxWidthClass="max-w-2xl"
        title={`Link Domain & Provision SSL on ${serverName}`}
        subtitle={`Point your DNS A-record to ${serverHost} — no Nginx config typing needed.`}
        footer={
          <>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => setIsWizardOpen(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="nginx-link-domain-form"
              variant="primary"
              size="sm"
              loading={isSavingSite}
            >
              {!isSavingSite && <CheckCircle2 className="w-4 h-4" />}
              <span>
                {isSavingSite
                  ? autoProvisionSsl
                    ? "Linking Domain & Issuing SSL..."
                    : "Deploying Nginx Block..."
                  : autoProvisionSsl
                    ? "Deploy Domain & Issue SSL"
                    : "Deploy Nginx Block"}
              </span>
            </ActionButton>
          </>
        }
      >
        <form id="nginx-link-domain-form" onSubmit={handleCreateAndLinkDomain} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1 text-[var(--ink-secondary)]">
                Primary Domain / Subdomain *
              </label>
              <input
                type="text"
                required
                value={primaryDomain}
                onChange={(e) => setPrimaryDomain(e.target.value)}
                placeholder="app.clientdomain.com"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
              <label className="inline-flex items-center gap-2 mt-2 text-[11px] text-[var(--ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeWww}
                  onChange={(e) => setIncludeWww(e.target.checked)}
                  className="rounded text-[var(--accent-signal)]"
                />
                Also link <code className="font-mono">www.</code> subdomain alias
              </label>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-[var(--ink-secondary)]">
                Link to Client &amp; Monitor (Optional)
              </label>
              <select
                value={linkClientId}
                onChange={(e) => setLinkClientId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              >
                <option value="">Internal / Do not add to Client Monitor</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Auto-monitor HTTPS, SSL &amp; DNS)
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={extraAliases}
                onChange={(e) => setExtraAliases(e.target.value)}
                placeholder="Extra aliases (comma-separated, optional)"
                className="w-full mt-2 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block font-semibold text-[var(--ink-secondary)]">Routing Mode</label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  {
                    id: "proxy",
                    title: "App / PM2 Proxy",
                    desc: "Forward to localhost port",
                  },
                  {
                    id: "static",
                    title: "Static / SPA Build",
                    desc: "Serve folder / index.html",
                  },
                  {
                    id: "redirect",
                    title: "301/302 Redirect",
                    desc: "Forward to another URL",
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    mode === opt.id
                      ? "bg-[var(--accent-signal-soft)] border-[var(--accent-signal)] text-[var(--ink-primary)] ring-1 ring-[var(--accent-signal-ring)]"
                      : "bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="font-bold text-xs">{opt.title}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {mode === "proxy" && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-[var(--ink-secondary)]">Upstream Host</label>
                  <input
                    type="text"
                    value={proxyHost}
                    onChange={(e) => setProxyHost(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-mono"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold mb-1 text-[var(--ink-secondary)]">
                    Target App Port *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    required
                    value={proxyPort}
                    onChange={(e) => setProxyPort(e.target.value)}
                    placeholder="3000"
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[var(--ink-muted)]">Quick pick port:</span>
                {(nginx?.listeningPorts.length
                  ? nginx.listeningPorts.map((lp) => ({
                      port: String(lp.port),
                      label: `:${lp.port} (${lp.process})`,
                    }))
                  : [
                      { port: "3000", label: ":3000 (Next.js)" },
                      { port: "3001", label: ":3001" },
                      { port: "4000", label: ":4000 (API)" },
                      { port: "5000", label: ":5000" },
                      { port: "8080", label: ":8080" },
                    ]
                ).map((chip) => (
                  <button
                    key={chip.port}
                    type="button"
                    onClick={() => setProxyPort(chip.port)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono border transition-colors cursor-pointer ${
                      proxyPort === chip.port
                        ? "bg-[var(--accent-signal)] text-white border-[var(--accent-signal)]"
                        : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent-signal)]"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {processes.length > 0 && (
                <div className="text-[11px] text-[var(--ink-muted)] font-mono">
                  Running PM2 apps:{" "}
                  {processes.map((p) => `${p.name} (#${p.pm2Id})`).join(", ")}
                </div>
              )}
            </div>
          )}

          {mode === "static" && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] space-y-2.5">
              <div>
                <label className="block font-semibold mb-1 text-[var(--ink-secondary)]">
                  Server Build Directory Path *
                </label>
                <input
                  type="text"
                  required
                  value={rootPath}
                  onChange={(e) => setRootPath(e.target.value)}
                  placeholder="/var/www/my-project/dist"
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-mono"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={spaFallback}
                  onChange={(e) => setSpaFallback(e.target.checked)}
                  className="rounded text-[var(--accent-signal)]"
                />
                Enable React / Vite SPA router fallback (<code className="font-mono text-[var(--accent-signal)]">try_files $uri /index.html</code>)
              </label>
            </div>
          )}

          {mode === "redirect" && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] space-y-2.5">
              <div>
                <label className="block font-semibold mb-1 text-[var(--ink-secondary)]">
                  Destination URL *
                </label>
                <input
                  type="url"
                  required
                  value={redirectTarget}
                  onChange={(e) => setRedirectTarget(e.target.value)}
                  placeholder="https://newdomain.com"
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-mono"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={redirectPermanent}
                  onChange={(e) => setRedirectPermanent(e.target.checked)}
                  className="rounded text-[var(--accent-signal)]"
                />
                Permanent SEO Redirect (HTTP 301)
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs">
            <label className="inline-flex items-center gap-2 text-[var(--ink-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={enableWebsockets}
                onChange={(e) => setEnableWebsockets(e.target.checked)}
                className="rounded text-[var(--accent-signal)]"
              />
              WebSockets / SSE
            </label>
            <label className="inline-flex items-center gap-2 text-[var(--ink-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={enableGzip}
                onChange={(e) => setEnableGzip(e.target.checked)}
                className="rounded text-[var(--accent-signal)]"
              />
              Gzip Compression
            </label>
            <label className="inline-flex items-center gap-2 text-[var(--ink-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={enableSecurityHeaders}
                onChange={(e) => setEnableSecurityHeaders(e.target.checked)}
                className="rounded text-[var(--accent-signal)]"
              />
              Security Headers
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-[var(--ink-muted)]">Upload:</span>
              <select
                value={clientMaxBodySize}
                onChange={(e) => setClientMaxBodySize(e.target.value)}
                className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-primary)] font-mono"
              >
                <option value="10M">10M</option>
                <option value="50M">50M</option>
                <option value="100M">100M</option>
                <option value="500M">500M</option>
              </select>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoProvisionSsl}
                onChange={(e) => setAutoProvisionSsl(e.target.checked)}
                className="mt-0.5 rounded text-emerald-600"
              />
              <div>
                <div className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Generate Free Let&apos;s Encrypt SSL Certificate Directly
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                  Automatically runs Certbot after linking the domain and enables HTTP → HTTPS redirect.
                </p>
              </div>
            </label>

            {autoProvisionSsl && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                    Let&apos;s Encrypt Expiry Notice Email *
                  </label>
                  <input
                    type="email"
                    required={autoProvisionSsl}
                    value={sslEmail}
                    onChange={(e) => setSslEmail(e.target.value)}
                    placeholder="ops@yourdomain.com"
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-mono"
                  />
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="inline-flex items-center gap-2 text-[11px] text-[var(--ink-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoInstallCertbot}
                      onChange={(e) => setAutoInstallCertbot(e.target.checked)}
                      className="rounded text-emerald-600"
                    />
                    Auto-install Certbot if not installed on server
                  </label>
                </div>
              </div>
            )}
          </div>

          <div>
            <button
              type="button"
              onClick={() => {
                setShowRawPreview(!showRawPreview);
                if (!rawOverrideText) setRawOverrideText(previewConfig);
              }}
              className="text-xs font-mono text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              {showRawPreview ? "Hide generated Nginx block" : "Preview generated Nginx server block"}
            </button>

            {showRawPreview && (
              <div className="mt-2 space-y-2">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rawOverrideEnabled}
                    onChange={(e) => {
                      setRawOverrideEnabled(e.target.checked);
                      if (e.target.checked) setRawOverrideText(previewConfig);
                    }}
                    className="rounded text-[var(--accent-signal)]"
                  />
                  Customize raw Nginx block manually
                </label>
                <textarea
                  rows={10}
                  readOnly={!rawOverrideEnabled}
                  value={rawOverrideEnabled ? rawOverrideText : previewConfig}
                  onChange={(e) => setRawOverrideText(e.target.value)}
                  className="w-full p-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-[11px] text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            )}
          </div>
        </form>
      </FluidModal>

      <FluidModal
        open={Boolean(sslTargetSite)}
        onClose={() => setSslTargetSite(null)}
        maxWidthClass="max-w-lg"
        title="Direct Let's Encrypt SSL Provisioning"
        subtitle={sslTargetSite ? sslTargetSite.domains.join(", ") : ""}
        footer={
          <>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => setSslTargetSite(null)}
            >
              Close
            </ActionButton>
            <ActionButton
              type="submit"
              form="nginx-provision-ssl-form"
              variant="primary"
              size="sm"
              className="!bg-emerald-600 hover:!bg-emerald-500"
              loading={isProvisioningSsl}
            >
              {!isProvisioningSsl && <Sparkles className="w-4 h-4" />}
              <span>{isProvisioningSsl ? "Running Certbot..." : "Issue & Deploy SSL Now"}</span>
            </ActionButton>
          </>
        }
      >
        {sslTargetSite && (
          <form id="nginx-provision-ssl-form" onSubmit={handleProvisionSslForSite} className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)] space-y-1">
              <div>
                1. Verify DNS <code className="font-mono text-[var(--accent-signal)]">A</code> record for{" "}
                <strong className="text-[var(--ink-primary)]">{sslTargetSite.domains.join(", ")}</strong> resolves to{" "}
                <strong className="text-emerald-600 dark:text-emerald-400">{serverHost}</strong>.
              </div>
              <div>
                2. Certbot will obtain a TLS certificate, configure port 443 in Nginx, and enable auto-renewal.
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-[var(--ink-secondary)]">
                Administrator Email for Certificate Notices *
              </label>
              <input
                type="email"
                required
                value={sslEmail}
                onChange={(e) => setSslEmail(e.target.value)}
                placeholder="ops@yourdomain.com"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-mono"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-[var(--ink-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={autoInstallCertbot}
                onChange={(e) => setAutoInstallCertbot(e.target.checked)}
                className="rounded text-emerald-600"
              />
              Automatically install <code className="font-mono text-emerald-600 dark:text-emerald-400">certbot + python3-certbot-nginx</code> if missing
            </label>

            {sslOutputLog && (
              <pre className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-[11px] text-zinc-300 max-h-48 overflow-y-auto whitespace-pre-wrap">
                {sslOutputLog}
              </pre>
            )}
          </form>
        )}
      </FluidModal>

      <FluidModal
        open={Boolean(inspectSite)}
        onClose={() => {
          if (!isSavingRawEdit) setInspectSite(null);
        }}
        maxWidthClass="max-w-2xl"
        title={inspectSite ? `/etc/nginx/sites-available/${inspectSite.filename}` : ""}
        subtitle="Protected by automatic backup & nginx -t syntax rollback. Press Ctrl/Cmd+Enter to apply."
        footer={
          inspectSite ? (
            <>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(inspectEditedRaw);
                  setCopiedId("raw");
                  setTimeout(() => setCopiedId(null), 1500);
                }}
              >
                {copiedId === "raw" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === "raw" ? "Copied" : "Copy"}</span>
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => setInspectSite(null)}
              >
                Cancel
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                loading={isSavingRawEdit}
                onClick={handleSaveRawSiteEdit}
              >
                {!isSavingRawEdit && <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Validate (nginx -t) &amp; Reload</span>
              </ActionButton>
            </>
          ) : undefined
        }
      >
        {inspectSite && (
          <textarea
            rows={16}
            value={inspectEditedRaw}
            onChange={(e) => setInspectEditedRaw(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && (e.key === "Enter" || e.key.toLowerCase() === "s")) {
                e.preventDefault();
                if (!isSavingRawEdit) void handleSaveRawSiteEdit();
              }
            }}
            className="w-full p-4 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-blue-500 scroll-contain"
          />
        )}
      </FluidModal>

      <FluidDrawer
        open={logsDrawerOpen}
        onClose={() => setLogsDrawerOpen(false)}
        maxWidthClass="max-w-2xl"
        title={`Nginx Daemon Logs (${serverName})`}
        subtitle="Tail of /var/log/nginx output"
      >
        <div className="space-y-4">
          <SegmentedTabs
            value={logType}
            onChange={(kind) => void fetchNginxLogs(kind)}
            items={[
              { id: "error", label: "error.log" },
              { id: "access", label: "access.log" },
            ]}
          />

          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-4 font-mono text-[11px] text-zinc-300 whitespace-pre-wrap min-h-[420px] max-h-[70dvh] overflow-y-auto scroll-contain">
            {loadingLogs ? (
              <div className="py-16 text-center">
                <IosSpinner size="md" className="mx-auto text-blue-500" />
              </div>
            ) : (
              logsText
            )}
          </div>
        </div>
      </FluidDrawer>

      <ConfirmActionDialog
        open={Boolean(pendingDeleteSite)}
        title={pendingDeleteSite ? `Remove Virtual Host '${pendingDeleteSite.filename}'?` : "Remove Virtual Host?"}
        description={
          pendingDeleteSite
            ? `This removes '${pendingDeleteSite.filename}' (${pendingDeleteSite.domains.join(", ")}) from Nginx sites-enabled/available on ${serverName} and reloads Nginx.`
            : ""
        }
        confirmLabel="Remove Site"
        holdToConfirm={true}
        tone="danger"
        loading={Boolean(pendingDeleteSite && actionSiteName === pendingDeleteSite.filename)}
        onConfirm={executeDeleteSite}
        onCancel={() => setPendingDeleteSite(null)}
      />
    </SurfacePanel>
  );
}
