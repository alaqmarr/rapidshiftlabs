"use client";

import React, { useEffect, useState, useMemo } from "react";
import type { OpenApiSpec } from "@rsl/core/openapi";
import { Search, Copy, Check, ExternalLink } from "lucide-react";
import { IosSpinner } from "@/components/ui/ios-spinner";
import { getSiteOrigin } from "@/lib/site-url";
import { SegmentedTabs, StatusPill, SurfacePanel, type StatusTone } from "@/components/ui/rsl-kit";

interface ScalarViewerProps {
  spec: OpenApiSpec;
  specUrl?: string;
}

export function ScalarViewer({ spec, specUrl = "/openapi.json" }: ScalarViewerProps) {
  const [activeTab, setActiveTab] = useState<"explorer" | "scalar">("explorer");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [scalarLoaded, setScalarLoaded] = useState(false);
  const [siteOrigin, setSiteOrigin] = useState<string>("https://rsl.alaqmar.dev");

  useEffect(() => {
    const id = setTimeout(() => {
      setSiteOrigin(getSiteOrigin());
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (activeTab !== "scalar") return;
    const existingScript = document.getElementById("scalar-script");
    if (!existingScript) {
      const script = document.createElement("script");
      script.id = "scalar-script";
      script.src = "https://cdn.jsdelivr.net/npm/@scalar/api-reference";
      script.async = true;
      script.onload = () => setScalarLoaded(true);
      script.onerror = () => setActiveTab("explorer");
      document.body.appendChild(script);
    } else {
      const id = setTimeout(() => setScalarLoaded(true), 0);
      return () => clearTimeout(id);
    }
  }, [activeTab]);

  const flattenedOperations = useMemo(() => {
    const list: Array<{
      path: string;
      method: "get" | "post" | "put" | "delete" | "patch";
      summary: string;
      description: string;
      operationId: string;
      tags: string[];
      parameters?: any[];
      requestBody?: any;
      responses: Record<string, any>;
    }> = [];

    const customFeatured: typeof list = [
      {
        path: "/api/v1/client/data",
        method: "get",
        summary: "Get Unified Client & Embed Data (All-in-One Endpoint)",
        description:
          "Returns the full client profile, access gate status, billing summary, invoices, payments, contracts, mapped PM2 processes, monitored domains, support tickets, releases, and visitor analytics using a Universal API Key.",
        operationId: "getUnifiedClientData",
        tags: ["Universal Client Data"],
        parameters: [
          {
            name: "include",
            in: "query",
            required: false,
            description:
              "Comma-separated sections to return (default: client,gate,billing,invoices,payments,contracts,fleet,domains,tickets,releases,analytics)",
          },
          {
            name: "days",
            in: "query",
            required: false,
            description: "Analytics window in days (default: 30, max: 365)",
          },
          {
            name: "apiKey",
            in: "query",
            required: false,
            description:
              "Optional Universal API Key (rpk_live_... or rsk_live_...) if not passed in x-api-key or Authorization header",
          },
        ],
        responses: {
          "200": {
            description: "Unified client data payload",
            content: {
              "application/json": {
                example: {
                  data: {
                    clientId: "cli_01M4ZQK3D3EY8WYGS20H5M0D9S",
                    generatedAt: "2026-10-15T18:00:00.000Z",
                    client: { id: "cli_01M4ZQK3D3EY8WYGS20H5M0D9S", name: "Acme Corp", status: "active" },
                    gate: { status: "allowed", allowed: true },
                    billingSummary: { outstandingMinor: 0, totalBilledMinor: 1500000, totalPaidMinor: 1500000 },
                    invoices: [],
                    fleetProcesses: [],
                    monitoredDomains: [],
                    supportTickets: [],
                    analytics: { pageviews: 1240, visitors: 410, repeatVisitors: 148, repeatRate: 36.1 },
                  },
                },
              },
            },
          },
        },
      },
      {
        path: "/api/v1/analytics/suite",
        method: "get",
        summary: "Get Deep Visitor Intelligence & Analytics Suite",
        description:
          "Returns time-series traffic, repeat viewer loyalty, session click-path journeys, countries, referrers, UTM campaigns, and Core Web Vitals.",
        operationId: "getDeepAnalyticsSuite",
        tags: ["Analytics"],
        parameters: [
          {
            name: "range",
            in: "query",
            required: false,
            description: "Time window: 1h, 24h, 7d, 30d, or 90d (default: 30d)",
          },
        ],
        responses: {
          "200": {
            description: "Deep analytics suite telemetry",
            content: {
              "application/json": {
                example: {
                  data: {
                    summary: {
                      pageviews: 1480,
                      visitors: 520,
                      repeatVisitors: 184,
                      repeatRate: 35.4,
                      bounceRate: 28.2,
                      activeVisitorsNow: 4,
                    },
                    visitorSessions: [],
                    topPaths: [],
                    countries: [],
                    webVitals: [],
                  },
                },
              },
            },
          },
        },
      },
    ];

    list.push(...customFeatured);

    for (const [pathKey, pathItem] of Object.entries(spec.paths)) {
      const methods = ["get", "post", "put", "delete", "patch"] as const;
      for (const method of methods) {
        const op = pathItem[method];
        if (op) {
          list.push({
            path: pathKey,
            method,
            summary: op.summary,
            description: op.description,
            operationId: op.operationId,
            tags: op.tags || ["General"],
            parameters: op.parameters,
            requestBody: op.requestBody,
            responses: op.responses,
          });
        }
      }
    }
    return list;
  }, [spec]);

  const allTags = useMemo(() => {
    const set = new Set<string>(["Universal Client Data"]);
    for (const t of spec.tags) set.add(t.name);
    return Array.from(set);
  }, [spec]);

  const filteredOperations = useMemo(() => {
    return flattenedOperations.filter((op) => {
      const matchesSearch =
        searchQuery === "" ||
        op.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
        op.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
        op.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesTag = selectedTag === "all" || op.tags.includes(selectedTag);
      return matchesSearch && matchesTag;
    });
  }, [flattenedOperations, searchQuery, selectedTag]);

  const methodTone = (method: string): StatusTone => {
    switch (method.toUpperCase()) {
      case "GET":
        return "info";
      case "POST":
        return "success";
      case "PUT":
      case "PATCH":
        return "warning";
      case "DELETE":
        return "danger";
      default:
        return "neutral";
    }
  };

  const copyText = (text: string, id: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* View Switcher & Action Bar */}
      <SurfacePanel>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <SegmentedTabs
            value={activeTab}
            onChange={(val) => setActiveTab(val)}
            items={[
              { id: "explorer", label: "Endpoint Explorer", count: flattenedOperations.length },
              { id: "scalar", label: "Scalar Sandbox" },
            ]}
          />

          <a
            href={specUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors shrink-0"
          >
            <span>Raw OpenAPI 3.1 JSON</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </SurfacePanel>

      {/* Built-in Clean Endpoint Explorer */}
      {activeTab === "explorer" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Tag Filter Sidebar */}
          <aside className="lg:col-span-3 lg:sticky lg:top-28 rsl-surface-card p-4 space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-secondary)] px-2 pb-1 flex items-center justify-between">
              <span>API Categories</span>
              <span className="font-mono tabular-nums text-[var(--ink-muted)]">{allTags.length}</span>
            </div>
            <div className="space-y-1 max-h-[65dvh] overflow-y-auto scroll-contain pr-1">
              <button
                type="button"
                onClick={() => setSelectedTag("all")}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selectedTag === "all"
                    ? "bg-[var(--accent-signal)] text-white"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                All Endpoints ({flattenedOperations.length})
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(tag)}
                  title={tag}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer truncate ${
                    selectedTag === tag
                      ? "bg-[var(--accent-signal)] text-white font-semibold"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </aside>

          {/* Right Endpoints List */}
          <div className="lg:col-span-9 min-w-0 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search endpoints by path (e.g. /api/v1/client/data), summary, or keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl pl-10 pr-4 py-3 text-xs sm:text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
            </div>

            <div className="space-y-3">
              {filteredOperations.map((op, idx) => {
                const opKey = `${op.method}-${op.path}-${idx}`;
                const curlSnippet = `curl -X ${op.method.toUpperCase()} "${siteOrigin}${op.path}" \\\n  -H "x-api-key: rpk_live_YOUR_UNIVERSAL_API_KEY"`;
                return (
                  <details key={opKey} open={idx < 2} className="group rsl-surface-card overflow-hidden">
                    <summary className="cursor-pointer p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none hover:bg-[var(--bg-subtle)]/50 transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <StatusPill tone={methodTone(op.method)} className="font-mono font-bold shrink-0">
                          {op.method.toUpperCase()}
                        </StatusPill>
                        <span
                          title={op.path}
                          className="font-mono text-xs sm:text-sm font-semibold text-[var(--ink-primary)] truncate"
                        >
                          {op.path}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 text-xs text-[var(--ink-secondary)] min-w-0 shrink-0">
                        <span className="font-medium truncate max-w-[260px]" title={op.summary}>
                          {op.summary}
                        </span>
                        <span className="rounded-md bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] px-2 py-0.5 text-[11px] font-medium shrink-0">
                          {op.tags[0]}
                        </span>
                      </div>
                    </summary>

                    <div className="p-5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 space-y-5 text-xs">
                      <p className="text-[var(--ink-secondary)] text-xs sm:text-sm leading-relaxed max-w-[68ch] [overflow-wrap:anywhere]">
                        {op.description}
                      </p>

                      {/* Copyable cURL Example */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[var(--ink-primary)]">Example Request (cURL)</span>
                          <button
                            type="button"
                            onClick={() => copyText(curlSnippet, `curl-${opKey}`)}
                            className="inline-flex items-center gap-1 text-[var(--accent-signal)] font-semibold hover:underline cursor-pointer"
                          >
                            {copiedId === `curl-${opKey}` ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy cURL</span>
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="p-3.5 rounded-xl bg-[#0d0e12] text-zinc-100 font-mono text-xs overflow-x-auto scroll-contain border border-[var(--border-hairline)]">
                          <code>{curlSnippet}</code>
                        </pre>
                      </div>

                      {op.parameters && op.parameters.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-[var(--ink-primary)] mb-2">Parameters</h4>
                          <div className="border border-[var(--border-hairline)] rounded-xl overflow-x-auto scroll-contain bg-[var(--bg-surface)]">
                            <table className="w-full text-left border-collapse">
                              <thead className="bg-[var(--bg-subtle)]/60 font-mono text-[11px] text-[var(--ink-secondary)] border-b border-[var(--border-hairline)]">
                                <tr>
                                  <th className="p-2.5">Name</th>
                                  <th className="p-2.5">In</th>
                                  <th className="p-2.5">Required</th>
                                  <th className="p-2.5">Description</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border-hairline)]">
                                {op.parameters.map((p) => (
                                  <tr key={p.name} className="font-mono">
                                    <td className="p-2.5 text-[var(--ink-primary)] font-semibold">{p.name}</td>
                                    <td className="p-2.5 text-[var(--ink-muted)]">{p.in}</td>
                                    <td className="p-2.5">
                                      {p.required ? (
                                        <span className="text-rose-600 dark:text-rose-400 font-semibold">Yes</span>
                                      ) : (
                                        <span className="text-[var(--ink-muted)]">Optional</span>
                                      )}
                                    </td>
                                    <td className="p-2.5 text-[var(--ink-secondary)] font-sans">
                                      {p.description || "—"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {op.requestBody && (
                        <div>
                          <h4 className="font-semibold text-[var(--ink-primary)] mb-1.5">
                            Request Body Schema / Example
                          </h4>
                          <pre className="p-3.5 bg-[#0d0e12] text-zinc-100 rounded-xl border border-[var(--border-hairline)] font-mono overflow-x-auto scroll-contain text-[11px]">
                            {JSON.stringify(
                              op.requestBody.content?.["application/json"]?.example ||
                                op.requestBody.content?.["application/json"]?.schema,
                              null,
                              2,
                            )}
                          </pre>
                        </div>
                      )}

                      <div>
                        <h4 className="font-semibold text-[var(--ink-primary)] mb-2">Responses</h4>
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                          {Object.entries(op.responses).map(([statusCode, resp]: [string, any]) => (
                            <div key={statusCode} className="p-3.5 space-y-2">
                              <div className="flex items-center gap-2">
                                <StatusPill tone={statusCode.startsWith("2") ? "success" : "warning"}>
                                  <span className="font-mono tabular-nums">HTTP {statusCode}</span>
                                </StatusPill>
                                <span className="text-[var(--ink-secondary)] font-medium">{resp.description}</span>
                              </div>
                              {resp.content?.["application/json"]?.example && (
                                <pre className="p-3 bg-[#0d0e12] text-zinc-100 rounded-lg font-mono overflow-x-auto scroll-contain text-[11px] border border-[var(--border-hairline)]">
                                  {JSON.stringify(resp.content["application/json"].example, null, 2)}
                                </pre>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </details>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Scalar Container */}
      {activeTab === "scalar" && (
        <SurfacePanel padded={false} className="relative min-h-[700px]">
          <div
            id="api-reference"
            data-url={specUrl}
            data-configuration={JSON.stringify({
              theme: "saturn",
              darkMode: true,
              layout: "modern",
              showSidebar: true,
              searchHotKey: "k",
            })}
          />
          {!scalarLoaded && (
            <div className="p-12 flex flex-col items-center justify-center gap-3 text-center text-sm text-[var(--ink-muted)]">
              <IosSpinner size="lg" className="text-[var(--ink-secondary)]" />
              <span>Loading Scalar Interactive API Reference...</span>
            </div>
          )}
        </SurfacePanel>
      )}
    </div>
  );
}
