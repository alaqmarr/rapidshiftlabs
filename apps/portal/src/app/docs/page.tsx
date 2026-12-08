import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  BarChart3,
  Code2,
  Webhook,
  Layers,
  Terminal,
  ArrowRight,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { DocsHeader } from "./docs-header";
import { DocsQuickstartTabs } from "./docs-quickstart-tabs";

export const metadata = {
  title: "Developer Documentation Hub | RapidShift Labs",
  description:
    "Documentation for RapidShift Universal API Keys, Web Components, Iframes, Client Data API, Analytics Tracker, and Access Gate SDK.",
};

const GUIDES = [
  {
    slug: "embeds",
    title: "Universal Embeds (Web Components & Iframes)",
    description:
      "Use one permanent Universal API Key (rpk_live_...) across all 23 Web Components, Iframes, and in-place actions without minting short-lived tokens.",
    category: "Embeds & UI",
    icon: Code2,
    readingTime: "5 min read",
    badge: "Popular",
  },
  {
    slug: "analytics-tracker",
    title: "Cookieless Analytics & Visitor Intelligence",
    description:
      "Drop-in < 2 KB script (t.js) capturing pageviews, session click-path journeys, repeat viewers, geo origins, and real Core Web Vitals.",
    category: "Analytics",
    icon: BarChart3,
    readingTime: "4 min read",
  },
  {
    slug: "gate-integration",
    title: "Client Access Gate Integration",
    description:
      "Protect Next.js proxy.ts, middleware.ts, or Express apps with sub-10ms entitlement passes and automatic fail-open resilience.",
    category: "Access Gate",
    icon: ShieldCheck,
    readingTime: "5 min read",
  },
  {
    slug: "sdk-reference",
    title: "TypeScript SDK Reference (@rapidshift/sdk)",
    description:
      "Complete API reference for createGate, createExpressGate, RapidShiftClient, caching, and TypeScript types.",
    category: "SDK",
    icon: Terminal,
    readingTime: "5 min read",
  },
  {
    slug: "webhooks",
    title: "Webhooks & Event Delivery",
    description:
      "Event catalog, HMAC-SHA256 signature verification, timestamp replay protection, and exponential backoff retries.",
    category: "Automation",
    icon: Webhook,
    readingTime: "4 min read",
  },
  {
    slug: "architecture-ddd",
    title: "Architecture & Domain-Driven Design",
    description:
      "15 bounded contexts, clean architecture layering, transactional outbox pattern, and SQLite WAL concurrency.",
    category: "Architecture",
    icon: Layers,
    readingTime: "6 min read",
  },
];

export default function DocsIndexPage() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-safe">
      <DocsHeader />

      <main className="max-w-7xl mx-auto py-10 px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Clean Editorial Header & 3-Step Strip */}
        <section className="rsl-surface-card p-6 sm:p-10 space-y-6">
          <div className="max-w-3xl space-y-3">
            <h1 className="text-fluid-hero font-extrabold text-[var(--ink-primary)]">
              Integrate RapidShift in minutes.
            </h1>

            <p className="text-[var(--ink-secondary)] text-sm sm:text-base leading-relaxed">
              Generate one permanent{" "}
              <strong className="font-semibold text-[var(--ink-primary)]">
                Universal API Key (<code className="font-mono text-[var(--accent-signal)]">rpk_live_...</code>)
              </strong>{" "}
              once and use it across all 23 Web Components, Iframes, Client Data REST APIs, and Access Gate middleware with automatic domain portability.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] text-xs">
            <div className="p-4 space-y-1">
              <div className="font-bold text-[var(--ink-primary)]">1. One Universal Key</div>
              <div className="text-[var(--ink-secondary)]">
                Generate once in <code className="font-mono">/portal/api-keys</code> — no short token minting.
              </div>
            </div>
            <div className="p-4 space-y-1">
              <div className="font-bold text-[var(--ink-primary)]">2. Web Component or Iframe</div>
              <div className="text-[var(--ink-secondary)]">
                Works with <code className="font-mono">&lt;rsl-*&gt;</code> tags and <code className="font-mono">/embed/*</code> routes.
              </div>
            </div>
            <div className="p-4 space-y-1">
              <div className="font-bold text-[var(--ink-primary)]">3. Domain Portable</div>
              <div className="text-[var(--ink-secondary)]">
                Auto-detects <code className="font-mono">rsl.alaqmar.dev</code> or your custom origin.
              </div>
            </div>
          </div>
        </section>

        {/* Copy-Paste Quickstart Cheat Sheet */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-fluid-h2 font-bold text-[var(--ink-primary)]">
                Quickstart Snippets
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
                Pick an integration mode and copy the ready-to-run configuration.
              </p>
            </div>
            <Link
              href="/portal/embeds"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-signal)] hover:underline"
            >
              <span>Open Live Embed Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <DocsQuickstartTabs />
        </section>

        {/* Developer Guides */}
        <section className="space-y-5">
          <div>
            <h2 className="text-fluid-h2 font-bold text-[var(--ink-primary)]">
              Developer Guides
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
              Walkthroughs covering widgets, access gate middleware, SDK types, webhooks, and architecture.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {GUIDES.map((guide) => {
              const Icon = guide.icon;
              return (
                <Link
                  key={guide.slug}
                  href={`/docs/${guide.slug}`}
                  className="hover-lift group rsl-surface-card p-6 flex flex-col justify-between hover:border-[var(--accent-signal)] transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Icon className="w-5 h-5 text-[var(--accent-signal)] shrink-0" />
                      <div className="flex items-center gap-1.5">
                        {guide.badge && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border border-[var(--border-hairline)]">
                            {guide.badge}
                          </span>
                        )}
                        <span className="text-[11px] font-medium text-[var(--ink-secondary)] px-2 py-0.5 rounded-full bg-[var(--bg-subtle)]">
                          {guide.category}
                        </span>
                      </div>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent-signal)] transition-colors">
                      {guide.title}
                    </h3>

                    <p className="text-[var(--ink-secondary)] text-xs sm:text-sm leading-relaxed">
                      {guide.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs text-[var(--ink-muted)]">
                    <span>{guide.readingTime}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-signal)]">
                      Read Guide
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Bottom Reference Links */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rsl-surface-card p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-2.5">
              <span className="inline-block px-2.5 py-0.5 text-xs font-mono font-semibold bg-[var(--accent-signal)] text-white rounded-md">
                OpenAPI 3.1
              </span>
              <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                Interactive REST API Reference
              </h2>
              <p className="text-[var(--ink-secondary)] text-xs sm:text-sm leading-relaxed">
                Browse every public, client, and admin endpoint with schemas, parameters, and copyable <code className="font-mono">curl</code> examples.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-6">
              <Link
                href="/docs/api"
                className="inline-flex items-center gap-2 px-4 min-h-10 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[var(--accent-signal)] text-white hover:bg-[var(--accent-signal-hover)] transition-colors"
              >
                <span>Open API Reference</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="/openapi.json"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 min-h-10 py-2 text-xs font-semibold rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] transition-colors text-[var(--ink-primary)]"
              >
                <span>Raw /openapi.json</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="rsl-surface-card p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-2.5">
              <span className="inline-block px-2.5 py-0.5 text-xs font-mono font-semibold bg-[var(--ink-primary)] text-[var(--bg-canvas)] rounded-md">
                16 Runbooks &amp; Sandbox
              </span>
              <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                Operational Runbooks &amp; Live Sandbox
              </h2>
              <p className="text-[var(--ink-secondary)] text-xs sm:text-sm leading-relaxed">
                Step-by-step manuals for client onboarding, GST invoicing, PM2 discovery, domain monitoring, SLA escalation, and interactive embed testing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-6">
              <Link
                href="/resources"
                className="inline-flex items-center gap-2 px-4 min-h-10 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[var(--accent-signal)] text-white hover:bg-[var(--accent-signal-hover)] transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Open Runbooks &amp; Sandbox</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
