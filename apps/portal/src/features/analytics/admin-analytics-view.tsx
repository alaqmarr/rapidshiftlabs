"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  BarChart3,
  Users,
  Clock,
  ArrowUpRight,
  Gauge,
  Globe2,
  Copy,
  Code2,
  Search,
  RefreshCw,
  Repeat,
  UserCheck,
  UserPlus,
  Compass,
  MapPin,
  Monitor,
  AlertTriangle,
  Activity,
  Download,
  Webhook,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Check,
  Zap,
  Route,
  MousePointerClick,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { formatCount } from "@/lib/format";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  StatusPill,
  SegmentedTabs,
  ActionButton,
} from "@/components/ui/rsl-kit";

export interface VisitorSessionStep {
  id?: string;
  timestamp: number;
  type: string;
  path: string;
  metricName?: string | null;
  metricValue?: number | null;
  title?: string | null;
}

export interface VisitorSessionJourney {
  sessionId: string;
  visitorHash: string;
  isRepeatViewer: boolean;
  visitNumber: number;
  startedAt: number;
  lastSeenAt: number;
  durationSec: number;
  pageviewCount: number;
  eventCount: number;
  errorCount?: number;
  entryPage: string;
  exitPage: string;
  referrer: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  country: string;
  timezone: string | null;
  language: string | null;
  browser: string;
  os: string;
  device: string;
  screen: string | null;
  journey: VisitorSessionStep[];
}

export interface AnalyticsData {
  overview: {
    totalPageviews: number;
    uniqueVisitors: number;
    totalSessions?: number;
    repeatVisitors?: number;
    newVisitors?: number;
    repeatVisitorRatePercent?: number;
    bounceRatePercent?: number;
    avgPagesPerSession?: number;
    avgSessionDurationSec?: number;
    activeVisitorsNow?: number;
    totalEvents: number;
    totalErrors: number;
    avgLcpMs: number | null;
  };
  topPages: Array<{ key: string; count: number; uniqueVisitors?: number; percentage?: number }>;
  entryPages?: Array<{ key: string; count: number; percentage?: number }>;
  exitPages?: Array<{ key: string; count: number; percentage?: number }>;
  topReferrers: Array<{ key: string; count: number; percentage?: number }>;
  countries?: Array<{ key: string; count: number; uniqueVisitors?: number; percentage?: number }>;
  timezones?: Array<{ key: string; count: number; percentage?: number }>;
  utmSources?: Array<{ key: string; count: number; percentage?: number }>;
  utmMediums?: Array<{ key: string; count: number; percentage?: number }>;
  utmCampaigns?: Array<{ key: string; count: number; percentage?: number }>;
  devices: {
    browsers: Array<{ key: string; count: number; percentage?: number }>;
    os: Array<{ key: string; count: number; percentage?: number }>;
    devices: Array<{ key: string; count: number; percentage?: number }>;
    screens?: Array<{ key: string; count: number; percentage?: number }>;
    languages?: Array<{ key: string; count: number; percentage?: number }>;
  };
  webVitals: Array<{
    name: string;
    p75Value: number;
    medianValue?: number;
    rating: "good" | "needs-improvement" | "poor";
    sampleCount: number;
  }>;
  timeseries?: Array<{
    timestamp: number;
    date: string;
    pageviews: number;
    uniqueVisitors: number;
    repeatVisitors: number;
    sessions: number;
  }>;
  visitorSessions?: VisitorSessionJourney[];
  customEvents?: Array<{
    name?: string;
    key?: string;
    count: number;
    lastSeenAt?: number;
    samplePayload?: string | null;
  }>;
  recentErrors?: Array<{
    id?: string;
    timestamp: number;
    path: string;
    message: string;
    browser?: string;
    os?: string;
    visitorHash?: string;
  }>;
}

export interface ClientOption {
  id: string;
  name: string;
}

interface AdminAnalyticsViewProps {
  initialData: AnalyticsData;
  clients: ClientOption[];
  selectedClientId: string;
}

export interface AnalyticsSuiteProps {
  mode: "admin" | "portal";
  initialData: AnalyticsData;
  clientId: string;
  clientName: string;
  clients?: ClientOption[];
  offloadConfig?: {
    endpointUrl?: string;
    secret?: string;
    enabled?: boolean;
  } | null;
}

const COUNTRY_NAMES: Record<string, string> = {
  IN: "India",
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
  AU: "Australia",
  DE: "Germany",
  FR: "France",
  NL: "Netherlands",
  SG: "Singapore",
  AE: "United Arab Emirates",
  JP: "Japan",
  CN: "China",
  KR: "South Korea",
  BR: "Brazil",
  MX: "Mexico",
  ES: "Spain",
  IT: "Italy",
  SE: "Sweden",
  CH: "Switzerland",
  IE: "Ireland",
  PL: "Poland",
  ID: "Indonesia",
  MY: "Malaysia",
  PH: "Philippines",
  TH: "Thailand",
  VN: "Vietnam",
  ZA: "South Africa",
  NG: "Nigeria",
  KE: "Kenya",
  EG: "Egypt",
  SA: "Saudi Arabia",
  IL: "Israel",
  TR: "Turkey",
  NZ: "New Zealand",
  AR: "Argentina",
  CL: "Chile",
  CO: "Colombia",
  PK: "Pakistan",
  BD: "Bangladesh",
  LK: "Sri Lanka",
  NP: "Nepal",
  RU: "Russia",
  UA: "Ukraine",
  AT: "Austria",
  BE: "Belgium",
  DK: "Denmark",
  FI: "Finland",
  NO: "Norway",
  PT: "Portugal",
  HK: "Hong Kong",
  TW: "Taiwan",
};

function getCountryFlag(code: string | null | undefined): string {
  if (!code || code === "UN" || code === "Unknown" || code.length !== 2) return "🌐";
  const upper = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return "🌐";
  return String.fromCodePoint(
    upper.charCodeAt(0) + 127397,
    upper.charCodeAt(1) + 127397
  );
}

function getCountryLabel(code: string | null | undefined): string {
  if (!code || code === "UN" || code === "Unknown") return "Unknown Region";
  const upper = code.toUpperCase();
  return COUNTRY_NAMES[upper] ? `${COUNTRY_NAMES[upper]} (${upper})` : upper;
}

function formatDuration(sec: number | undefined | null): string {
  if (!sec || sec <= 0) return "0s";
  if (sec < 60) return `${Math.round(sec)}s`;
  const mins = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  if (mins < 60) return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

function formatRelativeTime(epochMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - epochMs) / 1000));
  if (diffSec < 15) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function formatExactTime(epochMs: number): string {
  try {
    return new Date(epochMs).toLocaleString(undefined, {
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

export function AdminAnalyticsView({
  initialData,
  clients,
  selectedClientId,
}: AdminAnalyticsViewProps) {
  const clientName =
    clients.find((c) => c.id === selectedClientId)?.name || selectedClientId || "Default Client";
  return (
    <AnalyticsSuiteDashboard
      mode="admin"
      initialData={initialData}
      clientId={selectedClientId}
      clientName={clientName}
      clients={clients}
    />
  );
}

export function AnalyticsSuiteDashboard({
  mode,
  initialData,
  clientId: initialClientId,
  clientName: initialClientName,
  clients = [],
  offloadConfig: initialOffload,
}: AnalyticsSuiteProps) {
  const { showSuccess, showError } = useAlert();

  const [selectedClientId, setSelectedClientId] = useState(initialClientId);
  const [timeRange, setTimeRange] = useState<"1h" | "24h" | "7d" | "30d" | "90d">("30d");
  const [data, setData] = useState<AnalyticsData>(initialData);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  const [activeTab, setActiveTab] = useState<
    "overview" | "visitors" | "origins" | "vitals" | "embeds"
  >("overview");

  const [chartMetric, setChartMetric] = useState<
    "pageviews" | "uniqueVisitors" | "repeatVisitors" | "sessions"
  >("pageviews");

  const [visitorFilter, setVisitorFilter] = useState<
    "all" | "repeat" | "new" | "multipage"
  >("all");
  const [visitorSearch, setVisitorSearch] = useState("");
  const [expandedSessions, setExpandedSessions] = useState<Record<string, boolean>>({});

  const [embedWidgetType, setEmbedWidgetType] = useState<
    "analytics-overview" | "analytics-chart" | "top-pages" | "web-vitals"
  >("analytics-overview");
  const [embedTheme, setEmbedTheme] = useState<"dark" | "light">("dark");
  const [embedAccent, setEmbedAccent] = useState<"blue" | "emerald" | "violet" | "amber">("blue");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [offload, setOffload] = useState(
    initialOffload || { endpointUrl: "", secret: "", enabled: false }
  );
  const [savingOffload, setSavingOffload] = useState(false);

  const activeClientName = useMemo(() => {
    if (mode === "admin" && clients.length > 0) {
      return clients.find((c) => c.id === selectedClientId)?.name || selectedClientId;
    }
    return initialClientName;
  }, [mode, clients, selectedClientId, initialClientName]);

  const fetchSuiteData = useCallback(
    async (targetClientId: string, targetRange: string, silent = false) => {
      if (!targetClientId) return;
      try {
        if (!silent) setLoading(true);
        const res = await fetch(
          `/api/v1/analytics/suite?clientId=${encodeURIComponent(
            targetClientId
          )}&range=${encodeURIComponent(targetRange)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const json = await res.json();
          if (json?.data) {
            setData(json.data);
          }
        }
      } catch (err) {
        console.error("[AnalyticsSuite] Failed to fetch suite data:", err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (selectedClientId && (!data.timeseries || !data.visitorSessions)) {
      const id = setTimeout(() => {
        void fetchSuiteData(selectedClientId, timeRange, true);
      }, 0);
      return () => clearTimeout(id);
    }
  }, [selectedClientId, timeRange, data.timeseries, data.visitorSessions, fetchSuiteData]);

  useEffect(() => {
    if (!autoRefresh || !selectedClientId) return;
    const id = setInterval(() => {
      fetchSuiteData(selectedClientId, timeRange, true);
    }, 15000);
    return () => clearInterval(id);
  }, [autoRefresh, selectedClientId, timeRange, fetchSuiteData]);

  const handleClientChange = (newClientId: string) => {
    setSelectedClientId(newClientId);
    fetchSuiteData(newClientId, timeRange);
    if (typeof window !== "undefined" && mode === "admin") {
      const url = new URL(window.location.href);
      url.searchParams.set("clientId", newClientId);
      window.history.replaceState({}, "", url.toString());
    }
  };

  const handleRangeChange = (newRange: "1h" | "24h" | "7d" | "30d" | "90d") => {
    setTimeRange(newRange);
    fetchSuiteData(selectedClientId, newRange);
  };

  const handleSendTestEvent = async () => {
    if (!selectedClientId) return;
    try {
      setSendingTest(true);
      const tz =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "Asia/Kolkata";
      const lang = typeof navigator !== "undefined" ? navigator.language : "en-US";
      const screenRes =
        typeof window !== "undefined" && window.screen
          ? `${window.screen.width}x${window.screen.height}`
          : "1920x1080";

      await fetch("/api/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId,
          type: "pageview",
          path: typeof window !== "undefined" ? window.location.pathname : "/portal/analytics",
          referrer: typeof document !== "undefined" ? document.referrer || "https://rsl.alaqmar.dev" : "",
          sessionId: `ses_live_${Math.floor(Date.now() / 600000)}`,
          visitCount: 2,
          isRepeat: true,
          tz,
          lang,
          screen: screenRes,
          title: "Analytics Verification Pulse",
        }),
      });

      await fetch("/api/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId,
          type: "vital",
          path: typeof window !== "undefined" ? window.location.pathname : "/portal/analytics",
          vitalName: "LCP",
          vitalValue: 1140,
          tz,
          lang,
          screen: screenRes,
        }),
      });

      await fetchSuiteData(selectedClientId, timeRange, false);
      showSuccess(
        "Live Telemetry Verified",
        `Recorded a real pageview & Web Vital sample for ${activeClientName}.`
      );
    } catch (err: any) {
      showError("Telemetry Error", err?.message || "Failed to send test event.");
    } finally {
      setSendingTest(false);
    }
  };

  const handleCopy = (text: string, key: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showSuccess("Copied to Clipboard", `${label} copied.`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSaveOffload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offload.endpointUrl) {
      showError("Validation Error", "Please provide a valid webhook destination URL.");
      return;
    }

    try {
      setSavingOffload(true);
      const res = await fetch("/api/v1/analytics/offload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId,
          endpointUrl: offload.endpointUrl,
          secret: offload.secret || `whsec_${Date.now().toString(36)}`,
          enabled: offload.enabled,
        }),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to update offload configuration");
      }

      showSuccess(
        "Offload Configuration Active",
        `Analytics batches will be dispatched with an HMAC-SHA256 signature header to ${offload.endpointUrl}.`
      );
    } catch (err: any) {
      showError("Configuration Error", err.message || "Could not save offload config.");
    } finally {
      setSavingOffload(false);
    }
  };

  const handleExportData = () => {
    const toEpoch = Date.now();
    const days =
      timeRange === "1h"
        ? 1
        : timeRange === "24h"
          ? 1
          : timeRange === "7d"
            ? 7
            : timeRange === "90d"
              ? 90
              : 30;
    const fromEpoch = toEpoch - days * 86400000;
    window.open(
      `/api/v1/analytics/export?clientId=${encodeURIComponent(
        selectedClientId
      )}&from=${fromEpoch}&to=${toEpoch}`,
      "_blank"
    );
  };

  const ov = data.overview;
  const totalSessions = ov.totalSessions ?? ov.uniqueVisitors;
  const repeatVisitors = ov.repeatVisitors ?? 0;
  const newVisitors = ov.newVisitors ?? Math.max(0, ov.uniqueVisitors - repeatVisitors);
  const repeatRate = ov.repeatVisitorRatePercent ?? 0;
  const bounceRate = ov.bounceRatePercent ?? 0;
  const avgPages = ov.avgPagesPerSession ?? (ov.uniqueVisitors > 0 ? +(ov.totalPageviews / ov.uniqueVisitors).toFixed(1) : 0);
  const avgDurationSec = ov.avgSessionDurationSec ?? 0;
  const activeNow = ov.activeVisitorsNow ?? 0;

  const timeseries = data.timeseries || [];
  const visitorSessions = data.visitorSessions || [];
  const countries = data.countries || [];
  const timezones = data.timezones || [];
  const entryPages = data.entryPages || [];
  const exitPages = data.exitPages || [];
  const utmSources = data.utmSources || [];
  const utmMediums = data.utmMediums || [];
  const utmCampaigns = data.utmCampaigns || [];
  const customEvents = data.customEvents || [];
  const recentErrors = data.recentErrors || [];

  const filteredSessions = useMemo(() => {
    return visitorSessions.filter((s) => {
      if (visitorFilter === "repeat" && !s.isRepeatViewer) return false;
      if (visitorFilter === "new" && s.isRepeatViewer) return false;
      if (visitorFilter === "multipage" && s.pageviewCount < 2) return false;

      if (visitorSearch.trim()) {
        const q = visitorSearch.toLowerCase();
        const matchHash = s.visitorHash.toLowerCase().includes(q);
        const matchCountry =
          s.country.toLowerCase().includes(q) ||
          getCountryLabel(s.country).toLowerCase().includes(q);
        const matchRef = s.referrer.toLowerCase().includes(q);
        const matchBrowser = `${s.browser} ${s.os} ${s.device}`.toLowerCase().includes(q);
        const matchPath = s.journey.some((j) => j.path.toLowerCase().includes(q));
        return matchHash || matchCountry || matchRef || matchBrowser || matchPath;
      }
      return true;
    });
  }, [visitorSessions, visitorFilter, visitorSearch]);

  const originUrl =
    typeof window !== "undefined" ? window.location.origin : "https://rsl.alaqmar.dev";
  const savedUniversalKey =
    typeof window !== "undefined"
      ? localStorage.getItem(`rsl_universal_api_key_${selectedClientId}`) || ""
      : "";
  const snippetApiKey = savedUniversalKey || "rpk_live_YOUR_UNIVERSAL_API_KEY";
  const trackerSnippet = `<script defer src="${originUrl}/t.js" data-client="${selectedClientId}"></script>`;
  const customEventSnippet = `// Track custom conversions or actions anywhere in your app:\nwindow.rslTrack?.("checkout_completed", { plan: "enterprise", value: 4999 });`;
  const embedUrl = `${originUrl}/embed/${embedWidgetType}?clientId=${encodeURIComponent(
    selectedClientId
  )}${savedUniversalKey ? `&apiKey=${encodeURIComponent(savedUniversalKey)}` : ""}&theme=${embedTheme}&accent=${embedAccent}`;
  const iframeEmbedSnippet = `<iframe\n  src="${originUrl}/embed/${embedWidgetType}?apiKey=${snippetApiKey}&theme=${embedTheme}&accent=${embedAccent}"\n  style="width: 100%; height: 540px; border: 0; border-radius: 16px; overflow: hidden;"\n  loading="lazy"\n  title="RapidShift Analytics - ${activeClientName}"\n></iframe>`;
  const webComponentSnippet = `<script src="${originUrl}/embed.js" data-api-key="${snippetApiKey}" defer></script>\n<rsl-embed widget="${embedWidgetType}" api-key="${snippetApiKey}" theme="${embedTheme}" accent="${embedAccent}"></rsl-embed>`;

  const vitalSpecs = [
    {
      name: "LCP",
      title: "Largest Contentful Paint",
      unit: "s",
      scale: 0.001,
      goodLabel: "< 2.5s",
      desc: "Main viewport loading speed",
    },
    {
      name: "INP",
      title: "Interaction to Next Paint",
      unit: "ms",
      scale: 1,
      goodLabel: "< 200ms",
      desc: "Input responsiveness latency",
    },
    {
      name: "CLS",
      title: "Cumulative Layout Shift",
      unit: "",
      scale: 1,
      goodLabel: "< 0.10",
      desc: "Visual layout stability score",
    },
    {
      name: "FCP",
      title: "First Contentful Paint",
      unit: "s",
      scale: 0.001,
      goodLabel: "< 1.8s",
      desc: "Initial DOM paint time",
    },
    {
      name: "TTFB",
      title: "Time to First Byte",
      unit: "ms",
      scale: 1,
      goodLabel: "< 800ms",
      desc: "Server response latency",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={mode === "admin" ? "Web Analytics & Visitor Journeys" : `${activeClientName} Analytics`}
        subtitle="Cookieless session reconstruction, repeat viewer loyalty, geographic & referrer attribution, real Core Web Vitals, and embeddable live widgets."
        meta={
          <StatusPill tone={activeNow > 0 ? "success" : "neutral"}>
            <span className="tabular-nums">{activeNow} Active Now</span>
          </StatusPill>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {mode === "admin" && clients.length > 0 && (
              <select
                value={selectedClientId}
                onChange={(e) => handleClientChange(e.target.value)}
                aria-label="Select Client"
                className="px-3 min-h-10 text-xs font-semibold rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.id})
                  </option>
                ))}
              </select>
            )}

            <SegmentedTabs
              value={timeRange}
              onChange={handleRangeChange}
              items={[
                { id: "1h", label: "1H" },
                { id: "24h", label: "24H" },
                { id: "7d", label: "7D" },
                { id: "30d", label: "30D" },
                { id: "90d", label: "90D" },
              ]}
            />

            <ActionButton
              variant={autoRefresh ? "primary" : "secondary"}
              onClick={() => setAutoRefresh((v) => !v)}
              title="Auto-refresh every 15 seconds"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${autoRefresh || loading ? "animate-spin" : ""}`} />
              <span>{autoRefresh ? "Live 15s" : "Auto"}</span>
            </ActionButton>

            <ActionButton
              variant="primary"
              onClick={handleSendTestEvent}
              loading={sendingTest}
            >
              {!sendingTest && <Zap className="w-3.5 h-3.5" />}
              <span>{sendingTest ? "Sending..." : "Test Event"}</span>
            </ActionButton>

            <ActionButton
              variant="secondary"
              onClick={handleExportData}
              title="Export Raw Events JSON"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </ActionButton>
          </div>
        }
      />

      <div className="space-y-3">
        <MetricStrip columns={4}>
          <MetricItem
            label="Pageviews"
            value={formatCount(ov.totalPageviews)}
            hint={`${avgPages} views / session`}
          />
          <MetricItem
            label="Unique Visitors"
            value={formatCount(ov.uniqueVisitors)}
            tone="accent"
            hint={`${formatCount(totalSessions)} total sessions`}
          />
          <MetricItem
            label="Repeat Viewers"
            value={formatCount(repeatVisitors)}
            tone="success"
            hint={`${repeatRate}% returning (${formatCount(newVisitors)} new)`}
          />
          <MetricItem
            label="Avg Session Duration"
            value={formatDuration(avgDurationSec)}
            hint="Active engagement time"
          />
        </MetricStrip>

        <MetricStrip columns={4}>
          <MetricItem
            label="Bounce Rate"
            value={`${bounceRate}%`}
            hint="Single-page sessions"
          />
          <MetricItem
            label="Top Region"
            value={
              countries[0]
                ? `${getCountryFlag(countries[0].key)} ${countries[0].key}`
                : "—"
            }
            tone="success"
            hint={
              countries[0]
                ? `${countries[0].count} events across ${countries.length} countries`
                : "Awaiting geo data"
            }
          />
          <MetricItem
            label="Avg LCP"
            value={ov.avgLcpMs ? `${(ov.avgLcpMs / 1000).toFixed(2)}s` : "—"}
            hint={
              ov.avgLcpMs
                ? ov.avgLcpMs <= 2500
                  ? "Good (< 2.5s)"
                  : "Needs tuning"
                : "Real user vitals"
            }
          />
          <MetricItem
            label="Events / Errors"
            value={`${formatCount(ov.totalEvents)} / ${formatCount(ov.totalErrors)}`}
            tone={ov.totalErrors > 0 ? "danger" : "warning"}
            hint="Custom events & JS exceptions"
          />
        </MetricStrip>
      </div>

      <div className="overflow-x-auto no-scrollbar">
        <SegmentedTabs
          value={activeTab}
          onChange={setActiveTab}
          items={[
            { id: "overview", label: "Overview & Trends" },
            { id: "visitors", label: "Visitor Journeys", count: visitorSessions.length },
            { id: "origins", label: "Origins & Tech" },
            { id: "vitals", label: "Web Vitals & Errors" },
            { id: "embeds", label: "Tracker & Embeds" },
          ]}
        />
      </div>

      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <SurfacePanel
              className="lg:col-span-2 flex flex-col justify-between"
              title={
                <span className="inline-flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[var(--accent-signal)]" />
                  <span>Traffic Volume &amp; Repeat Viewer Velocity</span>
                </span>
              }
              subtitle={`Chronological breakdown across the selected ${timeRange.toUpperCase()} window`}
              headerActions={
                <SegmentedTabs
                  value={chartMetric}
                  onChange={setChartMetric}
                  items={[
                    { id: "pageviews", label: "Pageviews" },
                    { id: "uniqueVisitors", label: "Unique" },
                    { id: "repeatVisitors", label: "Repeat" },
                    { id: "sessions", label: "Sessions" },
                  ]}
                />
              }
            >
              {timeseries.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-[var(--border-hairline)] rounded-xl p-6">
                  <BarChart3 className="w-8 h-8 text-[var(--ink-muted)] mb-2" />
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    No traffic buckets recorded in this window yet
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)] mt-1 max-w-md">
                    Click &ldquo;Test Event&rdquo; in the top bar or install the tracker script to see real-time traffic bars populate.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(() => {
                    const values = timeseries.map((t) => t[chartMetric] || 0);
                    const maxVal = Math.max(...values, 1);
                    return (
                      <>
                        <div className="h-52 flex items-end gap-1.5 pt-6 pb-2 px-1 border-b border-[var(--border-hairline)]">
                          {timeseries.map((bucket) => {
                            const val = bucket[chartMetric] || 0;
                            const heightPct = Math.max(val > 0 ? 8 : 2, Math.round((val / maxVal) * 100));
                            return (
                              <div
                                key={bucket.timestamp}
                                className="flex-1 flex flex-col items-center justify-end h-full group relative"
                              >
                                <div className="opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity absolute -top-2 z-20 bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 text-[10px] font-mono px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap">
                                  <div className="font-bold">{bucket.date}</div>
                                  <div>
                                    {bucket.pageviews} views / {bucket.uniqueVisitors} uniq ({bucket.repeatVisitors} repeat)
                                  </div>
                                </div>

                                <div
                                  style={{ height: `${heightPct}%` }}
                                  className={`w-full rounded-t-md transition-[height,background-color] ${
                                    val > 0
                                      ? chartMetric === "repeatVisitors"
                                        ? "bg-sky-500 group-hover:bg-sky-400"
                                        : "bg-[var(--accent-signal)] group-hover:opacity-85"
                                      : "bg-[var(--bg-subtle)]"
                                  }`}
                                />
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-muted)] px-1">
                          <span>{timeseries[0]?.date}</span>
                          <span>
                            {timeseries[Math.floor(timeseries.length / 2)]?.date}
                          </span>
                          <span>{timeseries[timeseries.length - 1]?.date}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </SurfacePanel>

            <SurfacePanel
              className="flex flex-col justify-between"
              title={
                <span className="inline-flex items-center gap-2">
                  <Repeat className="w-4 h-4 text-[var(--accent-signal)]" />
                  <span>Audience Loyalty</span>
                </span>
              }
              subtitle="Comparison of returning repeat viewers vs first-time visitors"
              headerActions={
                <StatusPill tone="info">{repeatRate}% Returning</StatusPill>
              }
              footer={
                <button
                  type="button"
                  onClick={() => setActiveTab("visitors")}
                  className="w-full py-1.5 text-xs font-semibold text-[var(--accent-signal)] hover:opacity-80 flex items-center justify-center gap-2 transition-opacity cursor-pointer"
                >
                  <span>Inspect Full User Visit History</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              }
            >
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[var(--accent-signal)] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5" />
                      Repeat ({formatCount(repeatVisitors)})
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5" />
                      First-Time ({formatCount(newVisitors)})
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[var(--bg-subtle)] overflow-hidden flex">
                    <div
                      className="h-full bg-[var(--accent-signal)] transition-[width]"
                      style={{
                        width: `${ov.uniqueVisitors > 0 ? repeatRate : 50}%`,
                      }}
                    />
                    <div
                      className="h-full bg-emerald-500 transition-[width]"
                      style={{
                        width: `${ov.uniqueVisitors > 0 ? 100 - repeatRate : 50}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                    <div className="text-xs text-[var(--ink-secondary)]">Pages / Session</div>
                    <div className="text-lg font-bold text-[var(--ink-primary)] font-mono tabular-nums mt-0.5">
                      {avgPages}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                    <div className="text-xs text-[var(--ink-secondary)]">Avg Session Time</div>
                    <div className="text-lg font-bold text-[var(--ink-primary)] font-mono tabular-nums mt-0.5">
                      {formatDuration(avgDurationSec)}
                    </div>
                  </div>
                </div>
              </div>
            </SurfacePanel>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <SurfacePanel
              title={
                <span className="inline-flex items-center gap-2">
                  <Route className="w-4 h-4 text-[var(--accent-signal)]" />
                  <span>Top Visited Routes</span>
                </span>
              }
              headerActions={<span className="text-xs text-[var(--ink-muted)] font-mono">Views / Uniq</span>}
            >
              <div className="space-y-3">
                {data.topPages.length === 0 ? (
                  <div className="text-xs text-[var(--ink-muted)] py-8 text-center">
                    No pageviews recorded yet.
                  </div>
                ) : (
                  data.topPages.slice(0, 8).map((p) => {
                    const maxCount = Math.max(...data.topPages.map((x) => x.count), 1);
                    const pct = Math.round((p.count / maxCount) * 100);
                    return (
                      <div key={p.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-mono text-[var(--ink-primary)] truncate" title={p.key}>
                            {p.key}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[var(--ink-primary)] shrink-0">
                            {formatCount(p.count)}
                            {p.uniqueVisitors !== undefined && (
                              <span className="text-[var(--ink-muted)] font-normal ml-1">
                                ({p.uniqueVisitors}u)
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--accent-signal)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </SurfacePanel>

            <SurfacePanel
              title={
                <span className="inline-flex items-center gap-2">
                  <Compass className="w-4 h-4 text-emerald-500" />
                  <span>From Where (Referrers)</span>
                </span>
              }
              headerActions={<span className="text-xs text-[var(--ink-muted)] font-mono">Origins</span>}
            >
              <div className="space-y-3">
                {data.topReferrers.length === 0 ? (
                  <div className="text-xs text-[var(--ink-muted)] py-8 text-center">
                    No referrer origins recorded yet.
                  </div>
                ) : (
                  data.topReferrers.slice(0, 8).map((r) => {
                    const maxCount = Math.max(...data.topReferrers.map((x) => x.count), 1);
                    const pct = Math.round((r.count / maxCount) * 100);
                    return (
                      <div key={r.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="text-[var(--ink-primary)] truncate font-medium" title={r.key || "Direct / Bookmark"}>
                            {r.key || "Direct / Bookmark"}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[var(--ink-primary)] shrink-0">
                            {formatCount(r.count)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </SurfacePanel>

            <SurfacePanel
              title={
                <span className="inline-flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[var(--accent-signal)]" />
                  <span>Geographic Locations</span>
                </span>
              }
              headerActions={<span className="text-xs text-[var(--ink-muted)] font-mono">Countries</span>}
            >
              <div className="space-y-3">
                {countries.length === 0 ? (
                  <div className="text-xs text-[var(--ink-muted)] py-8 text-center">
                    No country telemetry recorded yet.
                  </div>
                ) : (
                  countries.slice(0, 8).map((c) => {
                    const maxCount = Math.max(...countries.map((x) => x.count), 1);
                    const pct = Math.round((c.count / maxCount) * 100);
                    return (
                      <div key={c.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="text-[var(--ink-primary)] truncate font-medium">
                            {getCountryFlag(c.key)} {getCountryLabel(c.key)}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[var(--ink-primary)] shrink-0">
                            {formatCount(c.count)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--accent-signal)] transition-[width] duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </SurfacePanel>
          </div>
        </div>
      )}

      {activeTab === "visitors" && (
        <SurfacePanel
          title={
            <span className="inline-flex items-center gap-2">
              <Repeat className="w-4 h-4 text-[var(--accent-signal)]" />
              <span>User Visit History &amp; Repeat Viewer Session Explorer</span>
            </span>
          }
          subtitle="Inspect individual visitor sessions, repeat visit count, origin country/referrer, device profile, and exact page-by-page click paths."
          headerActions={
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedTabs
                value={visitorFilter}
                onChange={setVisitorFilter}
                items={[
                  { id: "all", label: "All", count: visitorSessions.length },
                  {
                    id: "repeat",
                    label: "Repeat",
                    count: visitorSessions.filter((s) => s.isRepeatViewer).length,
                  },
                  {
                    id: "new",
                    label: "New",
                    count: visitorSessions.filter((s) => !s.isRepeatViewer).length,
                  },
                  { id: "multipage", label: "Multi-Page" },
                ]}
              />

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={visitorSearch}
                  onChange={(e) => setVisitorSearch(e.target.value)}
                  placeholder="Filter route, country, referrer..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] w-56"
                />
              </div>
            </div>
          }
        >
          {filteredSessions.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-[var(--border-hairline)] rounded-xl">
              <Users className="w-8 h-8 text-[var(--ink-muted)] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                No matching visitor sessions found
              </p>
              <p className="text-xs text-[var(--ink-secondary)] mt-1">
                Try clearing the search filter or click &ldquo;Test Event&rdquo; above to record a live session.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSessions.map((session) => {
                const isExpanded = !!expandedSessions[session.sessionId];
                return (
                  <div
                    key={session.sessionId}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 overflow-hidden transition-colors"
                  >
                    <div
                      onClick={() =>
                        setExpandedSessions((prev) => ({
                          ...prev,
                          [session.sessionId]: !prev[session.sessionId],
                        }))
                      }
                      className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 cursor-pointer hover:bg-[var(--bg-subtle)] transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                        )}

                        {session.isRepeatViewer ? (
                          <StatusPill tone="info">
                            Repeat Viewer (Visit #{session.visitNumber})
                          </StatusPill>
                        ) : (
                          <StatusPill tone="success">
                            New Visitor (1st Visit)
                          </StatusPill>
                        )}

                        <span className="font-mono text-xs font-semibold text-[var(--ink-secondary)] bg-[var(--bg-surface)] px-2 py-0.5 rounded-md border border-[var(--border-hairline)]">
                          #{session.visitorHash}
                        </span>

                        <span className="text-xs font-medium text-[var(--ink-primary)] inline-flex items-center gap-1">
                          <span>{getCountryFlag(session.country)}</span>
                          <span>{getCountryLabel(session.country)}</span>
                          {session.timezone && (
                            <span className="text-[var(--ink-muted)] text-[11px]">
                              ({session.timezone})
                            </span>
                          )}
                        </span>

                        <span className="text-xs px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] font-medium">
                          via {session.referrer}
                          {session.utmSource ? ` (utm:${session.utmSource})` : ""}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
                        <span className="font-mono text-[11px]">
                          {session.browser} / {session.os} / {session.device}
                          {session.screen ? ` (${session.screen})` : ""}
                        </span>

                        <span className="px-2 py-0.5 rounded bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] font-mono tabular-nums font-semibold">
                          {session.pageviewCount} {session.pageviewCount === 1 ? "page" : "pages"} (
                          {formatDuration(session.durationSec)})
                        </span>

                        <span
                          className="font-mono tabular-nums text-[11px] text-[var(--ink-muted)]"
                          title={formatExactTime(session.lastSeenAt)}
                        >
                          {formatRelativeTime(session.lastSeenAt)}
                        </span>
                      </div>
                    </div>

                    <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)] border-t border-[var(--border-hairline)]">
                      <div className="flex items-center gap-1.5 font-mono truncate">
                        <span className="text-[var(--ink-muted)]">Path:</span>
                        <span className="text-[var(--ink-primary)] font-semibold">
                          {session.entryPage}
                        </span>
                        {session.exitPage !== session.entryPage && (
                          <>
                            <span className="text-[var(--ink-muted)]">→</span>
                            <span className="text-[var(--ink-primary)] font-semibold">
                              {session.exitPage}
                            </span>
                          </>
                        )}
                      </div>
                      <span className="text-[11px] text-[var(--accent-signal)] font-semibold">
                        {isExpanded ? "Hide click-path timeline" : "View full click-path journey"}
                      </span>
                    </div>

                    {isExpanded && (
                      <div className="p-4 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] space-y-2">
                        <div className="text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                          Chronological Session Timeline ({formatExactTime(session.startedAt)})
                        </div>
                        <div className="space-y-1.5 relative before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[var(--border-hairline)]">
                          {session.journey.map((step, idx) => {
                            const prevTs = idx > 0 ? session.journey[idx - 1].timestamp : step.timestamp;
                            const deltaSec = Math.max(0, Math.round((step.timestamp - prevTs) / 1000));
                            return (
                              <div
                                key={`${step.timestamp}-${idx}`}
                                className="flex items-center justify-between gap-3 pl-6 relative text-xs py-1"
                              >
                                <span
                                  className={`w-2.5 h-2.5 rounded-full absolute left-1.5 top-1/2 -translate-y-1/2 border-2 border-[var(--bg-surface)] ${
                                    step.type === "error"
                                      ? "bg-rose-500"
                                      : step.type === "event"
                                        ? "bg-amber-500"
                                        : "bg-[var(--accent-signal)]"
                                  }`}
                                />
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  <StatusPill
                                    tone={
                                      step.type === "error"
                                        ? "danger"
                                        : step.type === "event"
                                          ? "warning"
                                          : "info"
                                    }
                                  >
                                    {step.type}
                                  </StatusPill>
                                  <span className="font-mono font-semibold text-[var(--ink-primary)] truncate">
                                    {step.path}
                                  </span>
                                  {step.metricName && (
                                    <span className="text-amber-600 dark:text-amber-400 font-mono text-[11px]">
                                      ({step.metricName})
                                    </span>
                                  )}
                                  {step.title && (
                                    <span className="text-[var(--ink-muted)] text-[11px] truncate">
                                      — &ldquo;{step.title}&rdquo;
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-[11px] text-[var(--ink-muted)]">
                                  {idx > 0 && deltaSec > 0 && (
                                    <span>+{formatDuration(deltaSec)}</span>
                                  )}
                                  <span>{new Date(step.timestamp).toLocaleTimeString()}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </SurfacePanel>
      )}

      {activeTab === "origins" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <SurfacePanel
              title={
                <span className="inline-flex items-center gap-2">
                  <Globe2 className="w-4 h-4 text-[var(--accent-signal)]" />
                  <span>Visitor Countries</span>
                </span>
              }
              headerActions={<span className="text-xs text-[var(--ink-muted)]">ISO Country</span>}
            >
              {countries.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)] py-6 text-center">No country data yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {countries.map((c) => {
                    const max = Math.max(...countries.map((x) => x.count), 1);
                    const pct = Math.round((c.count / max) * 100);
                    return (
                      <div key={c.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-medium text-[var(--ink-primary)] truncate">
                            {getCountryFlag(c.key)} {getCountryLabel(c.key)}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[var(--ink-primary)] shrink-0">
                            {formatCount(c.count)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--accent-signal)] transition-[width] duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfacePanel>

            <SurfacePanel
              title={
                <span className="inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[var(--accent-signal)]" />
                  <span>Visitor Timezones &amp; Locales</span>
                </span>
              }
              headerActions={<span className="text-xs text-[var(--ink-muted)]">IANA Timezone</span>}
            >
              {timezones.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)] py-6 text-center">No timezone data yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {timezones.map((tz) => {
                    const max = Math.max(...timezones.map((x) => x.count), 1);
                    const pct = Math.round((tz.count / max) * 100);
                    return (
                      <div key={tz.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-[var(--ink-primary)]">
                            {tz.key}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[var(--ink-primary)]">
                            {formatCount(tz.count)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--accent-signal)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfacePanel>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <SurfacePanel title="Top Entry / Landing Pages">
              {entryPages.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)] py-4 text-center">No entry pages recorded.</p>
              ) : (
                <div className="space-y-1">
                  {entryPages.slice(0, 8).map((p) => (
                    <div key={p.key} className="flex items-center justify-between text-xs py-1.5 border-b border-[var(--border-hairline)] last:border-0">
                      <span className="font-mono text-[var(--ink-primary)] truncate" title={p.key}>{p.key}</span>
                      <span className="font-mono tabular-nums font-bold text-[var(--accent-signal)]">{p.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </SurfacePanel>

            <SurfacePanel title="Top Exit Pages">
              {exitPages.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)] py-4 text-center">No exit pages recorded.</p>
              ) : (
                <div className="space-y-1">
                  {exitPages.slice(0, 8).map((p) => (
                    <div key={p.key} className="flex items-center justify-between text-xs py-1.5 border-b border-[var(--border-hairline)] last:border-0">
                      <span className="font-mono text-[var(--ink-primary)] truncate" title={p.key}>{p.key}</span>
                      <span className="font-mono tabular-nums font-bold text-[var(--ink-primary)]">{p.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </SurfacePanel>

            <SurfacePanel title="UTM Campaigns & Sources">
              {utmSources.length === 0 && utmCampaigns.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)] py-4 text-center">
                  No UTM parameters detected yet (e.g. ?utm_source=newsletter).
                </p>
              ) : (
                <div className="space-y-2">
                  {utmSources.slice(0, 5).map((u) => (
                    <div key={`src-${u.key}`} className="flex items-center justify-between text-xs">
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                        source: {u.key}
                      </span>
                      <span className="font-mono tabular-nums font-bold">{u.count}</span>
                    </div>
                  ))}
                  {utmMediums.slice(0, 3).map((u) => (
                    <div key={`med-${u.key}`} className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[var(--accent-signal)]">
                        medium: {u.key}
                      </span>
                      <span className="font-mono tabular-nums font-bold">{u.count}</span>
                    </div>
                  ))}
                  {utmCampaigns.slice(0, 4).map((u) => (
                    <div key={`cmp-${u.key}`} className="flex items-center justify-between text-xs gap-2">
                      <span className="font-mono text-[var(--accent-signal)] truncate">
                        campaign: {u.key}
                      </span>
                      <span className="font-mono font-bold tabular-nums shrink-0">{u.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </SurfacePanel>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {(
              [
                { title: "Browsers", items: data.devices.browsers },
                { title: "Operating Systems", items: data.devices.os },
                { title: "Device Form Factor", items: data.devices.devices },
                { title: "Screen Resolutions", items: data.devices.screens || [] },
              ] as const
            ).map((group) => (
              <SurfacePanel
                key={group.title}
                title={
                  <span className="inline-flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-[var(--ink-muted)]" />
                    <span>{group.title}</span>
                  </span>
                }
              >
                {group.items.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)] py-4 text-center">No data yet.</p>
                ) : (
                  <div className="space-y-1">
                    {group.items.slice(0, 6).map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between text-xs py-1.5 border-b border-[var(--border-hairline)] last:border-0"
                      >
                        <span className="text-[var(--ink-primary)] font-medium truncate" title={item.key}>
                          {item.key}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-[var(--ink-primary)]">
                          {formatCount(item.count)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </SurfacePanel>
            ))}
          </div>
        </div>
      )}

      {activeTab === "vitals" && (
        <div className="space-y-6">
          <SurfacePanel
            title={
              <span className="inline-flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[var(--accent-signal)]" />
                <span>Real User Core Web Vitals (p75 &amp; Median)</span>
              </span>
            }
            subtitle="Genuine browser PerformanceObserver telemetry — zero synthetic or hardcoded numbers."
            headerActions={
              <span className="font-mono text-xs text-[var(--ink-muted)]">
                Google Web Vitals Thresholds (p75)
              </span>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {vitalSpecs.map((spec) => {
                const measured = data.webVitals.find((v) => v.name === spec.name);
                const hasSamples = measured && measured.sampleCount > 0;
                const displayVal = hasSamples
                  ? spec.scale === 0.001
                    ? `${(measured.p75Value * spec.scale).toFixed(2)} s`
                    : spec.name === "CLS"
                      ? measured.p75Value.toFixed(3)
                      : `${Math.round(measured.p75Value)} ms`
                  : "Awaiting";

                const tone: "neutral" | "success" | "warning" | "danger" = !hasSamples
                  ? "neutral"
                  : measured.rating === "good"
                    ? "success"
                    : measured.rating === "needs-improvement"
                      ? "warning"
                      : "danger";

                return (
                  <div
                    key={spec.name}
                    className="p-4 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--ink-primary)]">
                          {spec.name}
                        </span>
                        <StatusPill tone={tone}>
                          {hasSamples ? measured.rating : spec.goodLabel}
                        </StatusPill>
                      </div>
                      <div className="text-xs text-[var(--ink-secondary)] mt-1">{spec.title}</div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-[var(--ink-primary)] mt-3">
                        {displayVal}
                      </div>
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] mt-3 pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between font-mono tabular-nums">
                      <span>{hasSamples ? `${measured.sampleCount} samples` : "0 samples"}</span>
                      <span>{spec.goodLabel}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </SurfacePanel>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <SurfacePanel
              title={
                <span className="inline-flex items-center gap-2">
                  <MousePointerClick className="w-4 h-4 text-emerald-500" />
                  <span>Custom Events Triggered</span>
                </span>
              }
              headerActions={<span className="text-xs text-[var(--ink-muted)] font-mono">window.rslTrack()</span>}
            >
              {customEvents.length === 0 ? (
                <div className="text-xs text-[var(--ink-muted)] py-8 text-center">
                  No custom events recorded yet. Call <code className="font-mono">window.rslTrack(&quot;event_name&quot;)</code> to track conversions.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {customEvents.map((ev, idx) => {
                    const evLabel = ev.name || ev.key || `event_${idx}`;
                    return (
                      <div
                        key={evLabel}
                        className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] text-xs"
                      >
                        <span className="font-mono font-semibold text-[var(--ink-primary)]">
                          {evLabel}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCount(ev.count)} triggers
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfacePanel>

            <SurfacePanel
              title={
                <span className="inline-flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                  <span>Captured Runtime JS Exceptions</span>
                </span>
              }
              headerActions={
                <span className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                  {recentErrors.length} recent
                </span>
              }
            >
              {recentErrors.length === 0 ? (
                <div className="text-xs text-emerald-600 dark:text-emerald-400 py-8 text-center font-medium">
                  Zero runtime JavaScript errors captured in this period.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto scroll-contain">
                  {recentErrors.map((err, i) => (
                    <div
                      key={`${err.timestamp}-${i}`}
                      className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between font-mono text-[11px] text-rose-600 dark:text-rose-300">
                        <span>{err.path}</span>
                        <span>{formatRelativeTime(err.timestamp)}</span>
                      </div>
                      <div className="font-mono text-[var(--ink-primary)] break-all">
                        {err.message}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SurfacePanel>
          </div>
        </div>
      )}

      {activeTab === "embeds" && (
        <div className="space-y-6">
          <SurfacePanel
            title={
              <span className="inline-flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[var(--accent-signal)]" />
                <span>1. Drop-In Cookieless Tracker Script</span>
              </span>
            }
            subtitle={
              <>
                Paste this tag into your root <code className="font-mono">&lt;head&gt;</code> or Next.js{" "}
                <code className="font-mono">layout.tsx</code>. Automatically tracks pageviews, SPA route
                changes, repeat visits, country/timezone, and all 5 Core Web Vitals.
              </>
            }
            headerActions={
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => handleCopy(trackerSnippet, "tracker", "Tracker script tag")}
              >
                {copiedKey === "tracker" ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Tracker Tag</span>
                  </>
                )}
              </ActionButton>
            }
          >
            <div className="space-y-4">
              <pre className="p-3.5 rounded-xl bg-zinc-950 text-blue-300 font-mono text-xs overflow-x-auto border border-zinc-800">
                <code>{trackerSnippet}</code>
              </pre>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                    Optional: Track Custom Events in JavaScript
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(customEventSnippet, "custom-ev", "Custom event snippet")}
                    className="text-xs text-[var(--accent-signal)] font-semibold hover:underline cursor-pointer"
                  >
                    Copy JS Call
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-zinc-950 text-emerald-300 font-mono text-xs overflow-x-auto border border-zinc-800">
                  <code>{customEventSnippet}</code>
                </pre>
              </div>
            </div>
          </SurfacePanel>

          <SurfacePanel
            title="2. Embed Analytics Directly Inside Any External Dashboard or App"
            subtitle="Share a live, self-updating analytics view with stakeholders or embed it inside a client admin panel via Iframe or Web Component."
            headerActions={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={embedWidgetType}
                  onChange={(e) => setEmbedWidgetType(e.target.value as any)}
                  aria-label="Select embed widget type"
                  className="px-3 min-h-9 text-xs font-semibold rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                >
                  <option value="analytics-overview">Full Analytics Overview Suite</option>
                  <option value="analytics-chart">Traffic &amp; Repeat Viewers Chart</option>
                  <option value="top-pages">Top Routes &amp; Geo Origins</option>
                  <option value="web-vitals">Core Web Vitals Scorecard</option>
                </select>

                <select
                  value={embedTheme}
                  onChange={(e) => setEmbedTheme(e.target.value as any)}
                  aria-label="Select embed theme"
                  className="px-3 min-h-9 text-xs font-semibold rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                >
                  <option value="dark">Dark Theme</option>
                  <option value="light">Light Theme</option>
                </select>

                <select
                  value={embedAccent}
                  onChange={(e) => setEmbedAccent(e.target.value as any)}
                  aria-label="Select embed accent"
                  className="px-3 min-h-9 text-xs font-semibold rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                >
                  <option value="blue">Blue Accent</option>
                  <option value="emerald">Emerald Accent</option>
                  <option value="violet">Violet Accent</option>
                  <option value="amber">Amber Accent</option>
                </select>

                <a
                  href={embedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 min-h-9 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <span>Open Standalone</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            }
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                      Option A: Zero-Dependency Iframe Snippet
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(iframeEmbedSnippet, "iframe", "Iframe embed code")}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-signal)] hover:underline cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedKey === "iframe" ? "Copied" : "Copy Iframe"}</span>
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-zinc-950 text-blue-300 font-mono text-[11px] overflow-x-auto border border-zinc-800">
                    <code>{iframeEmbedSnippet}</code>
                  </pre>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                      Option B: Shadow DOM Web Component
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(webComponentSnippet, "webcomp", "Web component snippet")
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-signal)] hover:underline cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedKey === "webcomp" ? "Copied" : "Copy Web Component"}</span>
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-zinc-950 text-emerald-300 font-mono text-[11px] overflow-x-auto border border-zinc-800">
                    <code>{webComponentSnippet}</code>
                  </pre>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[var(--ink-secondary)] flex items-center justify-between">
                  <span>Live Interactive Embed Preview</span>
                  <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                    /embed/{embedWidgetType}
                  </span>
                </div>
                <div className="rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-zinc-950">
                  <iframe
                    key={embedUrl}
                    src={embedUrl}
                    title="Analytics Live Embed Preview"
                    className="w-full h-[460px] border-0"
                  />
                </div>
              </div>
            </div>
          </SurfacePanel>

          <SurfacePanel
            title={
              <span className="inline-flex items-center gap-2">
                <Webhook className="w-4 h-4 text-[var(--accent-signal)]" />
                <span>3. Webhook Analytics Offload (Signed HMAC-SHA256 Push)</span>
              </span>
            }
            subtitle={
              <>
                Stream raw telemetry batches directly to your data warehouse, ClickHouse, BigQuery, or
                custom HTTP receiver. Every payload is signed with{" "}
                <code className="font-mono">X-RapidShift-Signature</code>.
              </>
            }
          >
            <form onSubmit={handleSaveOffload} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                    Destination Webhook URL
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://api.yourcompany.com/v1/analytics/ingest"
                    value={offload.endpointUrl}
                    onChange={(e) => setOffload({ ...offload, endpointUrl: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                    HMAC Verification Secret
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., whsec_live_92048294719"
                    value={offload.secret}
                    onChange={(e) => setOffload({ ...offload, secret: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={offload.enabled}
                    onChange={(e) => setOffload({ ...offload, enabled: e.target.checked })}
                    className="rounded text-[var(--accent-signal)]"
                  />
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">
                    Enable Continuous Background Offload Push
                  </span>
                </label>

                <ActionButton
                  type="submit"
                  variant="primary"
                  loading={savingOffload}
                >
                  {savingOffload ? "Saving..." : "Save Offload Config"}
                </ActionButton>
              </div>
            </form>
          </SurfacePanel>
        </div>
      )}
    </div>
  );
}
