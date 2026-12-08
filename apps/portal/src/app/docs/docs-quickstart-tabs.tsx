"use client";

import React, { useEffect, useState } from "react";
import { sileo } from "sileo";
import { Copy, Check, Code2, Globe, Database, BarChart3, ShieldCheck } from "lucide-react";
import { getSiteOrigin } from "@/lib/site-url";
import { ActionButton, SurfacePanel } from "@/components/ui/rsl-kit";

export function DocsQuickstartTabs() {
  const [activeTab, setActiveTab] = useState<
    "webcomponent" | "iframe" | "data-api" | "tracker" | "gate"
  >("webcomponent");
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("https://rsl.alaqmar.dev");

  useEffect(() => {
    const id = setTimeout(() => {
      setOrigin(getSiteOrigin());
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const snippets = {
    webcomponent: {
      title: "1. Universal Web Components (All 23 Widgets)",
      desc: "Include embed.js once with your Universal API Key (rpk_live_...) and drop any <rsl-*> widget on your page.",
      lang: "html",
      code: `<!-- 1. Include RapidShift Embed Runtime once in <head> or <body> -->
<script
  defer
  src="${origin}/embed.js"
  data-api-key="rpk_live_YOUR_UNIVERSAL_API_KEY"
></script>

<!-- 2. Drop ANY of the 23 Web Components anywhere on your site -->
<rsl-client-dashboard theme="dark"></rsl-client-dashboard>
<rsl-billing-summary theme="dark"></rsl-billing-summary>
<rsl-analytics-overview theme="dark"></rsl-analytics-overview>`,
    },
    iframe: {
      title: "2. Zero-JS Responsive Iframe Embed",
      desc: "Embed any of the 23 widgets in an isolated <iframe> using ?apiKey=rpk_live_... — clientId resolves automatically.",
      lang: "html",
      code: `<iframe
  src="${origin}/embed/client-dashboard?apiKey=rpk_live_YOUR_UNIVERSAL_API_KEY&theme=dark"
  width="100%"
  height="520"
  frameborder="0"
  style="border: none; border-radius: 16px; width: 100%; min-height: 460px;"
  loading="lazy"
  title="RapidShift Client Suite"
></iframe>`,
    },
    "data-api": {
      title: "3. Unified Client Data REST API (GET /api/v1/client/data)",
      desc: "Fetch billing, invoices, payments, contracts, PM2 fleet, domains, tickets, releases, and analytics with one API key.",
      lang: "typescript",
      code: `const response = await fetch(
  "${origin}/api/v1/client/data?include=client,gate,billing,invoices,fleet,domains,tickets,releases,analytics&days=30",
  {
    headers: {
      "x-api-key": "rpk_live_YOUR_UNIVERSAL_API_KEY",
    },
  }
);

const { data } = await response.json();
console.log("Client Profile & Billing:", data.client, data.billingSummary);
console.log("Fleet & Domains:", data.fleetProcesses, data.monitoredDomains);
console.log("Analytics & Repeat Viewers:", data.analytics);`,
    },
    tracker: {
      title: "4. Cookieless Analytics Tracker (t.js)",
      desc: "Captures pageviews, session journeys, repeat visitors, countries, referrers, and Core Web Vitals (< 2 KB).",
      lang: "html",
      code: `<!-- Place in your root <head> or Next.js app/layout.tsx -->
<script
  defer
  src="${origin}/t.js"
  data-client="cli_01M4ZQK3D3EY8WYGS20H5M0D9S"
></script>

<script>
  // Optional: track custom business conversions anywhere
  window.rslTrack?.("plan_purchased", { plan: "enterprise", value: 49999 });
</script>`,
    },
    gate: {
      title: "5. Fail-Open Access Gate Middleware (@rapidshift/sdk)",
      desc: "Protect your Next.js proxy.ts or middleware.ts with cached checks that fail open if the control plane is unreachable.",
      lang: "typescript",
      code: `// src/proxy.ts (or middleware.ts)
import { NextResponse, type NextRequest } from "next/server";
import { createGate } from "@rapidshift/sdk";

const gate = createGate({
  apiKey: process.env.RAPIDSHIFT_API_KEY!, // rsk_live_... or rpk_live_...
  apiUrl: process.env.RAPIDSHIFT_API_URL || "${origin}",
  blockedRedirectUrl: "${origin}/portal/billing",
  failOpen: true, // App stays 100% online even if RapidShift is unreachable
});

export default async function proxy(req: NextRequest) {
  const result = await gate.evaluate(req);
  if (result.action === "block") {
    return NextResponse.redirect(new URL(result.redirectUrl, req.url));
  }
  return NextResponse.next();
}`,
    },
  };

  const active = snippets[activeTab];

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(active.code);
      setCopied(true);
      sileo.success({ title: "Code snippet copied" });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <SurfacePanel padded={false} className="min-w-0 max-w-full">
      {/* Top Tab Bar */}
      <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div role="tablist" className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: "webcomponent", label: "Web Component Embed", icon: Code2 },
            { id: "iframe", label: "Iframe Embed", icon: Globe },
            { id: "data-api", label: "Client Data API", icon: Database },
            { id: "tracker", label: "Analytics Tracker", icon: BarChart3 },
            { id: "gate", label: "Access Gate SDK", icon: ShieldCheck },
          ].map((t) => {
            const Icon = t.icon;
            const isSelected = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(t.id as any)}
                className={`inline-flex items-center gap-1.5 px-3 min-h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-hairline)] shadow-2xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="text-xs font-mono text-[var(--ink-muted)] shrink-0 truncate" title={origin}>
          Host: <span className="text-[var(--ink-primary)] font-semibold">{origin}</span>
        </div>
      </div>

      {/* Body */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] [overflow-wrap:break-word]">
              {active.title}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5 [overflow-wrap:anywhere]">{active.desc}</p>
          </div>

          <ActionButton type="button" size="sm" onClick={handleCopy}>
            {copied ? (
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

        <pre className="p-4 rounded-xl bg-[#0d0e12] text-zinc-100 font-mono text-xs sm:text-[13px] overflow-x-auto scroll-contain leading-relaxed border border-[var(--border-hairline)]">
          <code>{active.code}</code>
        </pre>
      </div>
    </SurfacePanel>
  );
}
