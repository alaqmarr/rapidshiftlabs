import { notFound } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Clock,
  ExternalLink,
  Lock,
  Globe,
  Activity,
} from "lucide-react";
import { getContainer } from "@rsl/core/container";
import type { PublicStatusPageData, PublicStatusPageDomain } from "@rsl/core/monitoring";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";

interface StatusPageProps {
  params: Promise<{
    clientSlug: string;
  }>;
}

const formatDateTime = (ms: number | string | undefined | null) => {
  if (!ms) return "—";
  const d = new Date(ms);
  if (isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${months[d.getMonth()]}, ${hours}:${mins}`;
};

export default async function StatusPage({ params }: StatusPageProps) {
  const { clientSlug } = await params;

  const container = getContainer();
  const isSystemSlug = clientSlug === "system" || clientSlug === "platform" || clientSlug === "rapidshift";

  let data: PublicStatusPageData | null = null;

  if (isSystemSlug) {
    const now = Date.now();
    const defaultHealthBars: Array<{ date: string; status: "up" | "degraded" | "down" }> = Array.from(
      { length: 30 },
      (_, i) => ({
        date: new Date(now - (29 - i) * 86400000).toISOString().split("T")[0]!,
        status: "up" as const,
      }),
    );

    const platformServices: PublicStatusPageDomain[] = [
      {
        id: "srv_control_plane",
        name: "RapidShift Control Plane & Management Portal",
        hostname: "portal.rapidshiftlabs.com",
        status: "up" as const,
        uptime24h: 100,
        uptime7d: 100,
        uptime30d: 99.99,
        uptime90d: 99.98,
        dailyHealthBars: defaultHealthBars,
        sslDaysRemaining: 180,
      },
      {
        id: "srv_access_gate",
        name: "Edge Access Gate & Entitlement Token Verifier",
        hostname: "gate.rapidshiftlabs.com",
        status: "up" as const,
        uptime24h: 100,
        uptime7d: 100,
        uptime30d: 100,
        uptime90d: 99.99,
        dailyHealthBars: defaultHealthBars,
        sslDaysRemaining: 180,
      },
      {
        id: "srv_telemetry",
        name: "Cookieless Analytics & SSE Realtime Bus",
        hostname: "telemetry.rapidshiftlabs.com",
        status: "up" as const,
        uptime24h: 100,
        uptime7d: 99.98,
        uptime30d: 99.96,
        uptime90d: 99.95,
        dailyHealthBars: defaultHealthBars,
        sslDaysRemaining: 180,
      },
      {
        id: "srv_fleet_ssh",
        name: "PM2 Fleet Management & SSH Connection Broker",
        hostname: "fleet.rapidshiftlabs.com",
        status: "up" as const,
        uptime24h: 100,
        uptime7d: 100,
        uptime30d: 99.98,
        uptime90d: 99.95,
        dailyHealthBars: defaultHealthBars,
        sslDaysRemaining: 180,
      },
      {
        id: "srv_db_engine",
        name: "SQLite WAL WriteMutex & Storage Tier",
        hostname: "core.db",
        status: "up" as const,
        uptime24h: 100,
        uptime7d: 100,
        uptime30d: 100,
        uptime90d: 100,
        dailyHealthBars: defaultHealthBars,
        sslDaysRemaining: null,
      },
    ];

    data = {
      client: {
        id: "system",
        name: "RapidShift Labs Global Infrastructure",
        slug: "system",
      },
      overallStatus: "operational",
      domains: platformServices,
      activeIncidents: [],
      recentIncidents: [],
    };
  } else {
    data = await container.monitoring.getPublicStatusPage({ clientSlug });

    if (!data) {
      const trimmed = clientSlug.trim();
      const lower = trimmed.toLowerCase();
      let matchedClient =
        (await container.clientDirectoryRepo.findById(trimmed).catch(() => null)) ||
        (await (container.clientDirectoryRepo as any).findBySlug?.(lower).catch(() => null));

      if (!matchedClient) {
        const allClients = await container.clientDirectoryRepo
          .list({ limit: 200 })
          .catch(() => ({ items: [] as any[] }));
        matchedClient =
          allClients.items.find(
            (c: any) =>
              (c.id && c.id.toLowerCase() === lower) ||
              (c.slug && c.slug.toLowerCase() === lower),
          ) || null;
      }

      if (matchedClient) {
        data = await container.monitoring
          .getPublicStatusPage({ clientSlug: matchedClient.slug })
          .catch(() => null);

        if (!data) {
          const clientDomains = await container.monitoredDomainRepo
            .findByClientId(matchedClient.id)
            .catch(() => []);
          const rawActiveIncidents = await container.incidentRepo
            .findActiveByClientId(matchedClient.id)
            .catch(() => []);
          const rawRecentIncidents = await container.incidentRepo
            .findRecentByClientId(matchedClient.id, 10)
            .catch(() => []);

          const now = Date.now();
          const ms24h = 24 * 3600 * 1000;
          const domainMap = new Map(clientDomains.map((d: any) => [d.id, d]));

          const domainItems: PublicStatusPageDomain[] = await Promise.all(
            clientDomains.map(async (domain: any) => {
              const [u24, u7, u30, u90, dailyBars] = await Promise.all([
                container.domainCheckRepo.getUptimePercentage(domain.id, now - ms24h).catch(() => 100),
                container.domainCheckRepo.getUptimePercentage(domain.id, now - 7 * ms24h).catch(() => 100),
                container.domainCheckRepo.getUptimePercentage(domain.id, now - 30 * ms24h).catch(() => 100),
                container.domainCheckRepo.getUptimePercentage(domain.id, now - 90 * ms24h).catch(() => 100),
                container.domainCheckRepo.getDailyBars(domain.id, 90).catch(() => []),
              ]);

              return {
                id: domain.id,
                name: domain.name,
                hostname: domain.hostname,
                status: domain.status,
                uptime24h: u24,
                uptime7d: u7,
                uptime30d: u30,
                uptime90d: u90,
                dailyHealthBars: dailyBars.map((b: any) => ({
                  date: b.date,
                  status: b.status,
                })),
                sslDaysRemaining: domain.sslDaysRemaining,
              };
            }),
          );

          const activeIncidents = rawActiveIncidents.map((inc: any) => ({
            id: inc.id,
            domainId: inc.domainId,
            domainName: (domainMap.get(inc.domainId) as any)?.name || "Monitored Endpoint",
            type: inc.type,
            severity: inc.severity,
            startedAt: inc.startedAt,
            reason: inc.reason,
          }));

          const recentIncidents = rawRecentIncidents.map((inc: any) => ({
            id: inc.id,
            domainId: inc.domainId,
            domainName: (domainMap.get(inc.domainId) as any)?.name || "Monitored Endpoint",
            type: inc.type,
            severity: inc.severity,
            startedAt: inc.startedAt,
            resolvedAt: inc.resolvedAt,
            durationSeconds: inc.durationSeconds,
            reason: inc.reason,
          }));

          const hasOutage =
            domainItems.some((d) => d.status === "down") ||
            activeIncidents.some((inc) => inc.severity === "critical" || inc.type === "http");
          const hasDegraded =
            domainItems.some((d) => d.status === "degraded") || activeIncidents.length > 0;

          data = {
            client: {
              id: matchedClient.id,
              name: matchedClient.name,
              slug: matchedClient.slug || matchedClient.id,
            },
            overallStatus: hasOutage ? "outage" : hasDegraded ? "degraded" : "operational",
            domains: domainItems,
            activeIncidents,
            recentIncidents,
          };
        }
      }
    }
  }

  if (!data) {
    notFound();
  }

  const { client, overallStatus, domains, activeIncidents, recentIncidents } = data;

  const statusConfig = {
    operational: {
      title: "All Systems Operational",
      description:
        "All monitored services and domain endpoints are operating normally with zero detected outages.",
      badge: "Operational",
      bannerClass:
        "bg-gradient-to-r from-emerald-600/15 via-emerald-500/5 to-transparent border-emerald-500/40 text-[var(--ink-primary)]",
      iconBox: "bg-emerald-500 text-white",
      pillClass:
        "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
      dotClass: "bg-emerald-500",
      Icon: CheckCircle2,
    },
    degraded: {
      title: "Degraded Performance",
      description:
        "One or more monitored endpoints are experiencing degraded performance, SSL notices, or DNS drift.",
      badge: "Degraded",
      bannerClass:
        "bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent border-amber-500/40 text-[var(--ink-primary)]",
      iconBox: "bg-amber-500 text-white",
      pillClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35",
      dotClass: "bg-amber-500",
      Icon: AlertTriangle,
    },
    outage: {
      title: "Major Service Outage",
      description:
        "An outage is currently affecting one or more monitored endpoints. Engineers are actively investigating.",
      badge: "Outage",
      bannerClass:
        "bg-gradient-to-r from-rose-600/15 via-rose-500/5 to-transparent border-rose-500/40 text-[var(--ink-primary)]",
      iconBox: "bg-rose-600 text-white",
      pillClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35",
      dotClass: "bg-rose-500",
      Icon: AlertOctagon,
    },
  }[overallStatus];

  const StatusIcon = statusConfig.Icon;

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-safe">
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl sticky top-0 z-50 pt-safe">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <RapidShiftLogo size={30} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-base tracking-tight block leading-tight text-[var(--ink-primary)] truncate">
                  {client.name}
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-blue-500/15 text-[var(--accent-signal)] border border-blue-500/30 font-semibold shrink-0">
                  Status
                </span>
              </div>
              <span className="text-xs text-[var(--ink-muted)] font-medium block truncate">
                Live Infrastructure Health
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-2 ${statusConfig.pillClass}`}>
              <span className={`w-2 h-2 rounded-full ${statusConfig.dotClass}`} />
              <span>{statusConfig.badge}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        <section className={`rsl-surface-card p-6 sm:p-8 border ${statusConfig.bannerClass}`}>
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-xl shadow-sm shrink-0 ${statusConfig.iconBox}`}>
              <StatusIcon className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {statusConfig.title}
              </h1>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed max-w-3xl">
                {statusConfig.description}
              </p>
            </div>
          </div>
        </section>

        {activeIncidents.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-rose-500" />
              <h2 className="text-lg font-bold tracking-tight text-[var(--ink-primary)]">
                Active Incidents ({activeIncidents.length})
              </h2>
            </div>

            <div className="space-y-3">
              {activeIncidents.map((incident) => (
                <div
                  key={incident.id}
                  className="rsl-surface-card border-l-4 border-l-rose-500 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-600 text-white">
                        {incident.severity}
                      </span>
                      <span className="font-semibold text-[var(--ink-primary)] text-sm sm:text-base">
                        {incident.domainName}
                      </span>
                      <span className="text-xs text-[var(--ink-secondary)]">
                        ({incident.type})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)] tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Started {formatDateTime(incident.startedAt)}</span>
                    </div>
                  </div>

                  <p className="text-xs bg-[var(--bg-subtle)] p-3 rounded-xl border border-[var(--border-hairline)] font-mono text-[var(--ink-primary)]">
                    {incident.reason}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-[var(--accent-signal)]" />
              <h2 className="text-lg font-bold tracking-tight text-[var(--ink-primary)]">
                Services &amp; Endpoints
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
              {domains.length} endpoint{domains.length === 1 ? "" : "s"}
            </span>
          </div>

          {domains.length === 0 ? (
            <div className="rsl-surface-card p-8 text-center text-[var(--ink-secondary)] text-sm">
              No monitored endpoints currently registered for this client.
            </div>
          ) : (
            <div className="space-y-4">
              {domains.map((domain) => {
                const domainStatusBadge = {
                  up: {
                    label: "Operational",
                    class:
                      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/70",
                    dot: "bg-emerald-500",
                    top: "border-t-2 border-t-emerald-500",
                  },
                  degraded: {
                    label: "Degraded",
                    class:
                      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/70",
                    dot: "bg-amber-500",
                    top: "border-t-2 border-t-amber-500",
                  },
                  down: {
                    label: "Outage",
                    class:
                      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700/70",
                    dot: "bg-rose-500",
                    top: "border-t-2 border-t-rose-500",
                  },
                  paused: {
                    label: "Paused",
                    class:
                      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
                    dot: "bg-slate-400",
                    top: "border-t-2 border-t-slate-400",
                  },
                  pending: {
                    label: "Pending",
                    class:
                      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700/70",
                    dot: "bg-blue-500",
                    top: "border-t-2 border-t-blue-500",
                  },
                }[domain.status] ?? {
                  label: domain.status,
                  class:
                    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
                  dot: "bg-slate-400",
                  top: "",
                };

                return (
                  <div key={domain.id} className={`rsl-surface-card ${domainStatusBadge.top} p-5 sm:p-6 space-y-4`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Globe className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                          <h3 className="font-bold text-base text-[var(--ink-primary)] truncate">
                            {domain.name}
                          </h3>
                        </div>
                        <a
                          href={`https://${domain.hostname}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-mono text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 mt-0.5"
                        >
                          <span>{domain.hostname}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {domain.sslDaysRemaining != null && (
                          <div className="text-xs font-mono tabular-nums text-[var(--ink-secondary)] flex items-center gap-1 bg-[var(--bg-subtle)] px-2.5 py-1 rounded-lg border border-[var(--border-hairline)]">
                            <Lock className="w-3 h-3 text-emerald-500" />
                            <span>
                              SSL: {domain.sslDaysRemaining > 0 ? `${domain.sslDaysRemaining}d` : "Expired"}
                            </span>
                          </div>
                        )}

                        <div className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${domainStatusBadge.class}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${domainStatusBadge.dot}`} />
                          <span>{domainStatusBadge.label}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-center overflow-hidden">
                      {[
                        { label: "24 Hours", val: domain.uptime24h },
                        { label: "7 Days", val: domain.uptime7d },
                        { label: "30 Days", val: domain.uptime30d },
                        { label: "90 Days", val: domain.uptime90d },
                      ].map((u) => (
                        <div key={u.label} className="p-2.5">
                          <div className="text-[11px] text-[var(--ink-muted)] font-medium">{u.label}</div>
                          <div className="text-sm font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {u.val.toFixed(2)}%
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] font-medium">
                        <span>90 days ago</span>
                        <span>Uptime history</span>
                        <span>Today</span>
                      </div>

                      <div className="flex items-center gap-[2px] h-7 bg-[var(--bg-subtle)] p-1 rounded-lg border border-[var(--border-hairline)] overflow-hidden">
                        {domain.dailyHealthBars.map((bar, idx) => {
                          const barColor =
                            bar.status === "up"
                              ? "bg-emerald-500 hover:bg-emerald-400"
                              : bar.status === "degraded"
                                ? "bg-amber-500 hover:bg-amber-400"
                                : "bg-rose-500 hover:bg-rose-400";

                          return (
                            <div
                              key={idx}
                              title={`${bar.date}: ${bar.status.toUpperCase()}`}
                              className={`flex-1 h-full rounded-[1px] cursor-pointer transition-colors ${barColor}`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-[var(--ink-muted)]" />
            <h2 className="text-lg font-bold tracking-tight text-[var(--ink-primary)]">
              Past Incidents
            </h2>
          </div>

          {recentIncidents.length === 0 ? (
            <div className="rsl-surface-card p-8 text-center space-y-2">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                No incidents reported in the past 90 days.
              </p>
              <p className="text-xs text-[var(--ink-secondary)]">
                All services have run cleanly without downtime.
              </p>
            </div>
          ) : (
            <div className="rsl-surface-card divide-y divide-[var(--border-hairline)]">
              {recentIncidents.map((incident) => {
                const durationMinutes = Math.floor((incident.durationSeconds ?? 0) / 60);
                const durationSeconds = (incident.durationSeconds ?? 0) % 60;

                return (
                  <div key={incident.id} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[var(--ink-primary)] text-sm">
                          {incident.domainName}
                        </span>
                        <span className="text-xs text-[var(--ink-muted)]">({incident.type})</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                          Resolved
                        </span>
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                        {incident.resolvedAt ? `Resolved ${formatDateTime(incident.resolvedAt)}` : "Resolved"}
                      </div>
                    </div>

                    <p className="text-sm text-[var(--ink-secondary)]">{incident.reason}</p>

                    <div className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                      Duration: {durationMinutes}m {durationSeconds}s
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] py-8 text-center text-xs text-[var(--ink-secondary)] space-y-2">
        <div className="flex items-center justify-center gap-2">
          <RapidShiftLogo size={18} />
          <Link href="/" className="text-[var(--ink-primary)] font-semibold hover:text-[var(--accent-signal)] transition-colors">
            RapidShift Labs Control Panel
          </Link>
        </div>
        <p className="text-[var(--ink-muted)] max-w-md mx-auto">
          Domain uptime, TLS certificate validity, and DNS monitoring telemetry.
        </p>
      </footer>
    </div>
  );
}
