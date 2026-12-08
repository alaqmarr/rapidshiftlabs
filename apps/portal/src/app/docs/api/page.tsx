import React from "react";
import { openApiSpec } from "@rsl/core/openapi";
import { ScalarViewer } from "./scalar-viewer";
import { DocsHeader } from "../docs-header";

export const metadata = {
  title: "REST API Reference & Explorer | RapidShift Developer Docs",
  description:
    "Interactive OpenAPI 3.1 REST API reference for RapidShift Labs: Universal Client Data API, Access Gate, Embeds, Billing, Fleet Operations, Domain Monitoring, Support Desk, and Analytics.",
};

export default function ApiDocsPage() {
  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-safe">
      <DocsHeader />

      <main className="max-w-7xl mx-auto py-8 sm:py-10 px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="rsl-surface-card p-6 sm:p-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold bg-[var(--accent-signal)] text-white">
              OpenAPI 3.1.0
            </span>
            <span className="text-xs font-medium text-[var(--ink-secondary)]">
              Version 1.0.0 — Base URL:{" "}
              <code className="font-mono text-[var(--ink-primary)]">https://rsl.alaqmar.dev</code>
            </span>
          </div>
          <h1 className="text-fluid-title font-extrabold text-[var(--ink-primary)]">
            REST API Reference &amp; Endpoint Explorer
          </h1>
          <p className="text-[var(--ink-secondary)] max-w-3xl text-xs sm:text-sm leading-relaxed">
            Browse every public, client, and admin REST endpoint with schemas, error envelopes, and copyable{" "}
            <code className="font-mono">curl</code> examples using your Universal API Key (
            <code className="font-mono text-[var(--accent-signal)]">rpk_live_...</code> or{" "}
            <code className="font-mono text-[var(--accent-signal)]">rsk_live_...</code>).
          </p>
        </div>

        <ScalarViewer spec={openApiSpec} specUrl="/openapi.json" />
      </main>
    </div>
  );
}
