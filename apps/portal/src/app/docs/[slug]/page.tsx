import fs from "node:fs";
import path from "node:path";
import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, ArrowLeft, ArrowRight, Key } from "lucide-react";
import { DocsHeader } from "../docs-header";
import { DocsMarkdownViewer } from "../docs-markdown-viewer";

interface DocsPageProps {
  params: Promise<{ slug: string }>;
}

const GUIDE_ORDER = [
  "embeds",
  "analytics-tracker",
  "gate-integration",
  "sdk-reference",
  "webhooks",
  "architecture-ddd",
] as const;

const AVAILABLE_SLUGS: Record<
  string,
  { title: string; category: string; summary: string }
> = {
  embeds: {
    title: "Embeddable Widgets, Web Components & Client Data API",
    category: "Embeds & UI",
    summary:
      "Use one permanent Universal API Key (rpk_live_...) across all 23 Web Components, Iframes, and GET /api/v1/client/data without minting tokens each time.",
  },
  "analytics-tracker": {
    title: "Cookieless Analytics Tracker & Visitor Intelligence",
    category: "Analytics",
    summary:
      "Drop-in < 2 KB script (t.js) capturing pageviews, session click-path journeys, repeat viewer loyalty, countries, referrers, and real Core Web Vitals.",
  },
  "gate-integration": {
    title: "Client Access Gate Integration",
    category: "Access Gate",
    summary:
      "Protect Next.js proxy.ts, middleware.ts, or Express applications with sub-10ms Ed25519 passes and fail-open resilience.",
  },
  "sdk-reference": {
    title: "TypeScript SDK Reference (@rapidshift/sdk)",
    category: "SDK",
    summary:
      "Complete API reference for createGate, createExpressGate, RapidShiftClient, caching, and TypeScript interfaces.",
  },
  webhooks: {
    title: "Webhooks & Event Delivery",
    category: "Automation",
    summary:
      "Signed HTTP POST event delivery, HMAC-SHA256 verification, replay protection, and exponential backoff retry schedule.",
  },
  "architecture-ddd": {
    title: "Architecture & Domain-Driven Design",
    category: "Architecture",
    summary:
      "15 bounded contexts, clean layering rules, transactional outbox pattern, and SQLite WAL concurrency.",
  },
};

export async function generateStaticParams() {
  return Object.keys(AVAILABLE_SLUGS).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: DocsPageProps) {
  const { slug } = await params;
  const guide = AVAILABLE_SLUGS[slug];
  if (!guide) return { title: "Not Found" };
  return {
    title: `${guide.title} | RapidShift Developer Docs`,
    description: guide.summary,
  };
}

export default async function GuideDetailPage({ params }: DocsPageProps) {
  const { slug } = await params;
  const guide = AVAILABLE_SLUGS[slug];
  if (!guide) notFound();

  const guidesDir = path.resolve(process.cwd(), "../../docs/guides");
  const fallbackDir = path.resolve(process.cwd(), "docs/guides");
  let filePath = path.join(guidesDir, `${slug}.md`);

  if (!fs.existsSync(filePath)) {
    filePath = path.join(fallbackDir, `${slug}.md`);
  }

  if (!fs.existsSync(filePath)) {
    notFound();
  }

  const rawMarkdown = await fs.promises.readFile(filePath, "utf-8");

  const currentIdx = GUIDE_ORDER.indexOf(slug as (typeof GUIDE_ORDER)[number]);
  const prevSlug = currentIdx > 0 ? GUIDE_ORDER[currentIdx - 1] : null;
  const nextSlug =
    currentIdx >= 0 && currentIdx < GUIDE_ORDER.length - 1
      ? GUIDE_ORDER[currentIdx + 1]
      : null;

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-safe">
      <DocsHeader />

      <div className="max-w-7xl mx-auto py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="lg:col-span-3 lg:sticky lg:top-32 space-y-5">
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent-signal)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Developer Docs</span>
            </Link>

            <div className="rsl-surface-card p-4 space-y-3">
              <div className="text-xs font-semibold text-[var(--ink-secondary)] px-2">
                Developer Guides
              </div>
              <nav className="space-y-1">
                {GUIDE_ORDER.map((s) => {
                  const meta = AVAILABLE_SLUGS[s]!;
                  const isActive = s === slug;
                  return (
                    <Link
                      key={s}
                      href={`/docs/${s}`}
                      aria-current={isActive ? "page" : undefined}
                      className={`block px-3 py-2 text-xs rounded-xl transition-colors ${
                        isActive
                          ? "bg-[var(--accent-signal)] text-white font-semibold"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] font-medium"
                      }`}
                    >
                      <div className="truncate">{meta.title}</div>
                      <div className={`text-[11px] mt-0.5 ${isActive ? "text-blue-100" : "text-[var(--ink-muted)]"}`}>
                        {meta.category}
                      </div>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--accent-signal-soft)] p-4 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-[var(--accent-signal)] font-bold">
                <Key className="w-4 h-4 shrink-0" />
                <span>Need an API Key?</span>
              </div>
              <p className="text-[var(--ink-secondary)] leading-relaxed">
                Generate one permanent key (<code className="font-mono">rpk_live_...</code>) for all 23 embeds and REST APIs.
              </p>
              <div className="flex flex-col gap-1.5 pt-1">
                <Link
                  href="/portal/api-keys"
                  className="inline-flex items-center justify-between px-3 min-h-9 rounded-xl bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white font-semibold transition-colors"
                >
                  <span>Generate Universal Key</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/docs/api"
                  className="inline-flex items-center justify-between px-3 min-h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-semibold hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <span>REST API Explorer</span>
                  <BookOpen className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </aside>

          <main className="lg:col-span-9 min-w-0 space-y-6">
            <div className="rsl-surface-card p-6 sm:p-8 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border border-[var(--border-hairline)]">
                  {guide.category}
                </span>
                <span className="text-xs font-mono text-[var(--ink-muted)]">
                  docs/guides/{slug}.md
                </span>
              </div>
              <h1 className="text-fluid-title font-extrabold text-[var(--ink-primary)]">
                {guide.title}
              </h1>
              <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-3xl">
                {guide.summary}
              </p>
            </div>

            <DocsMarkdownViewer markdown={rawMarkdown} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
              {prevSlug ? (
                <Link
                  href={`/docs/${prevSlug}`}
                  className="group rsl-surface-card p-5 hover:border-[var(--accent-signal)] transition-colors flex flex-col justify-between"
                >
                  <span className="text-xs font-medium text-[var(--ink-muted)] flex items-center gap-1">
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Previous Guide
                  </span>
                  <span className="text-sm font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent-signal)] mt-1 transition-colors">
                    {AVAILABLE_SLUGS[prevSlug]?.title}
                  </span>
                </Link>
              ) : (
                <div />
              )}

              {nextSlug ? (
                <Link
                  href={`/docs/${nextSlug}`}
                  className="group rsl-surface-card p-5 hover:border-[var(--accent-signal)] transition-colors flex flex-col justify-between text-right"
                >
                  <span className="text-xs font-medium text-[var(--ink-muted)] flex items-center justify-end gap-1">
                    Next Guide
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-sm font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent-signal)] mt-1 transition-colors">
                    {AVAILABLE_SLUGS[nextSlug]?.title}
                  </span>
                </Link>
              ) : null}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
