"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  Code2,
  Copy,
  Check,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Info,
} from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";
import {
  MetricItem,
  MetricStrip,
  SegmentedTabs,
  StatusPill,
  SurfacePanel,
} from "@/components/ui/rsl-kit";

interface RunbookStep {
  title: string;
  description: string;
  code?: string;
  language?: string;
  tip?: string;
  caution?: string;
}

interface Runbook {
  id: string;
  category: "admin" | "portal" | "embeds" | "gate" | "architecture";
  badge: string;
  title: string;
  summary: string;
  timeToRead: string;
  tags: string[];
  routeLink?: string;
  steps: RunbookStep[];
}

const RUNBOOKS: Runbook[] = [
  // ================= ADMIN RUNBOOKS =================
  {
    id: "admin-client-onboarding",
    category: "admin",
    badge: "Admin Runbook",
    title: "Client Onboarding & Tenant Creation",
    summary:
      "Provision client tenants, legal entity names, currency configuration, and primary client admin credentials.",
    timeToRead: "4 min read",
    tags: ["clients", "onboarding", "tenants", "commercial"],
    routeLink: "/admin/clients",
    steps: [
      {
        title: "1. Access Client Management Console",
        description:
          "Navigate to Commercial -> Clients in the admin dashboard (/admin/clients) to view all active and archived client accounts.",
      },
      {
        title: "2. Input Legal Entity & Operational Metadata",
        description:
          "Click '+ New Client'. Provide the Business Name, Legal Registered Entity Name, Contact Email, and Billing Currency (INR by default). The system generates a unique identifier: cli_[ULID].",
        code: `// Example created client tenant aggregate
{
  "id": "cli_01M4KF1YVKPEAR7WNBNV4RYB67",
  "name": "Acme Enterprises Ltd",
  "email": "billing@acme.com",
  "currency": "INR",
  "status": "active"
}`,
        language: "json",
      },
      {
        title: "3. Provision Client Admin Credentials",
        description:
          "Open Admin Settings or Identity Management to issue the initial magic link or temporary password. Client users sign in at /portal/login and cannot access admin routes.",
        tip: "Each client has an isolated authorization context. Client tokens only authorize resources where row.clientId matches actor.clientId.",
      },
    ],
  },
  {
    id: "admin-contracts-cycles",
    category: "admin",
    badge: "Admin Runbook",
    title: "Contract Configuration & Billing Cycles",
    summary:
      "Define service retainers, tenure date ranges, month-end billing period clamping, and SLA response tiers.",
    timeToRead: "5 min read",
    tags: ["contracts", "retainer", "sla", "cycles"],
    routeLink: "/admin/contracts",
    steps: [
      {
        title: "1. Create Contract for Client",
        description:
          "Open Commercial -> Contracts (/admin/contracts) and select 'New Contract'. Choose the target Client Tenant.",
      },
      {
        title: "2. Configure Financial Tenure & Cadence",
        description:
          "Specify the contractual retainer amount in Minor units (e.g., 1,500,000 Paise = ₹15,000.00). Select the billing cycle (Monthly, Quarterly, Semi-Annual, or Annual) and set validFrom and validTo boundaries.",
      },
      {
        title: "3. Billing Period Generator & Month-End Clamping",
        description:
          "The billing engine calculates discrete periods and clamps 29th–31st start dates in shorter months to prevent schedule drift.",
        code: `// Automatic Billing Period Calculation Rule:
// Jan 31 -> Feb 28 (Clamped) -> Mar 31 -> Apr 30 (Clamped)
const period = calculateNextPeriod(contract.validFrom, contract.cycle);`,
        language: "typescript",
      },
      {
        title: "4. Assign SLA Support Tier",
        description:
          "Attach the SLA profile: P1 Critical (1h response, 4h resolution), P2 High (4h response), P3 Normal (24h response). The support worker tracks active SLA clocks against these targets.",
      },
    ],
  },
  {
    id: "admin-invoicing-gst",
    category: "admin",
    badge: "Admin Runbook",
    title: "GST Invoicing, Numbering Series & Dunning",
    summary:
      "Automated and manual invoice generation, intra-state CGST+SGST vs inter-state IGST calculation, PDF rendering, and dunning reminders.",
    timeToRead: "6 min read",
    tags: ["invoices", "gst", "cgst", "igst", "tax", "dunning"],
    routeLink: "/admin/invoices",
    steps: [
      {
        title: "1. Firm GST Configuration Prerequisite",
        description:
          "Before issuing GST invoices, configure your firm's legal GSTIN and State Code in /admin/settings.",
        caution: "GST mode throws a validation error if firm GSTIN is not set in settings.",
      },
      {
        title: "2. Tax Calculation Mechanics (Intra vs Inter-State)",
        description:
          "With billingMode='gst', matching state codes split tax into CGST (9%) and SGST (9%), while different states apply IGST (18%). Non-GST mode applies 0% tax.",
        code: `// Tax Calculation Engine:
if (billingMode === "gst") {
  if (clientState === firmState) {
    cgstMinor = Math.round((subtotal * 900) / 10000);
    sgstMinor = Math.round((subtotal * 900) / 10000);
    total = subtotal + cgstMinor + sgstMinor;
  } else {
    igstMinor = Math.round((subtotal * 1800) / 10000);
    total = subtotal + igstMinor;
  }
}`,
        language: "typescript",
      },
      {
        title: "3. Sequential Numbering Series per Financial Year",
        description:
          "Invoices receive sequential numbers by mode and Indian Financial Year ('RSL/GST/2026-27/0001' or 'RSL/NON-GST/2026-27/0001'). Counters reset every April 1st.",
      },
      {
        title: "4. Dunning Schedule & Overdue Tracking",
        description:
          "The billing daemon checks unpaid invoices past dueDate, sends reminders at T-3 days, Due Date, and T+3 days, and updates the client's Entitlement state to Overdue.",
      },
    ],
  },
  {
    id: "admin-payment-reconciliation",
    category: "admin",
    badge: "Admin Runbook",
    title: "Payment Settlement & Realtime Gate Recovery",
    summary:
      "Record full or partial settlements, reconcile bank transactions, and restore client access gate permissions via outbox event dispatch.",
    timeToRead: "4 min read",
    tags: ["payments", "reconciliation", "gate", "entitlement"],
    routeLink: "/admin/payments",
    steps: [
      {
        title: "1. Record Client Payment",
        description:
          "Open Commercial -> Payments (/admin/payments), click 'Record Payment', select the unpaid Invoice, and choose the payment method (UPI, NEFT, IMPS, Stripe, Cash).",
      },
      {
        title: "2. Transaction Reference & Balance Decrement",
        description:
          "Enter the bank UTR or gateway reference. The engine decrements balanceMinor and updates invoice status to 'paid' or 'partially_paid'.",
      },
      {
        title: "3. Outbox Event & Gate Cache Invalidation",
        description:
          "An 'InvoicePaid' event is written to the transactional outbox, setting client status to 'active' and purging the LRU gate cache.",
        code: `// Instant gate recovery upon payment settlement:
await entitlementModule.handleBillingEvent("InvoicePaid", {
  clientId,
  invoiceId,
  balancePaise: 0
});
clearGateCache(); // Allows client app middleware within < 5s`,
        language: "typescript",
      },
    ],
  },
  {
    id: "admin-fleet-discovery",
    category: "admin",
    badge: "Admin Runbook",
    title: "PM2 Fleet Discovery & Client Mapping",
    summary:
      "Connect Linux servers over encrypted SSH, discover PM2 processes, and map processes to client tenants.",
    timeToRead: "5 min read",
    tags: ["fleet", "pm2", "ssh", "infrastructure", "servers"],
    routeLink: "/admin/servers",
    steps: [
      {
        title: "1. Register Linux Host Server",
        description:
          "Under Infrastructure -> Fleet & PM2 (/admin/servers), click 'Add Host Server' and enter the server IP, SSH port, username, and SSH Private Key.",
        tip: "Private keys are encrypted at rest in SQLite using AES-256-GCM. Plaintext keys are never stored or logged.",
      },
      {
        title: "2. Execute PM2 Process Discovery",
        description:
          "Click 'Discover Processes'. The fleet adapter opens an SSH2 session, runs 'pm2 jlist', and parses process name, pm_id, memory, CPU load, and uptime.",
      },
      {
        title: "3. Map Processes to Client Tenants",
        description:
          "Link discovered processes to a Client so they can restart processes and view stdout/stderr logs from their portal or embeds.",
        caution: "Command inputs are strictly sanitized. Clients cannot run arbitrary commands or access unmapped processes.",
      },
    ],
  },
  {
    id: "admin-domain-monitoring",
    category: "admin",
    badge: "Admin Runbook",
    title: "Domain Monitoring, SSL Handshake & Incident Alerts",
    summary:
      "Configure synthetic HTTP uptime checks, SSL certificate expiration alerts, DNS drift checks, and incident escalation.",
    timeToRead: "5 min read",
    tags: ["domains", "ssl", "uptime", "incidents", "monitoring"],
    routeLink: "/admin/domains",
    steps: [
      {
        title: "1. Register Client Domain",
        description:
          "Open Infrastructure -> Domains & SSL (/admin/domains), enter the domain URL (e.g., https://app.example.com), and assign it to a client.",
      },
      {
        title: "2. Automated Checker Daemon Execution",
        description:
          "Background checkers run every 60 seconds: HTTP GET probes latency and status; TLS handshakes inspect certificate expiry; DNS checks verify A/CNAME records.",
      },
      {
        title: "3. False-Positive Protection & Incident Creation",
        description:
          "To filter out transient network blips, incidents are opened and alert emails sent only after consecutive failures reach the threshold (default: 3).",
        code: `// Incident threshold rule:
if (consecutiveFailures >= threshold && !existingIncident) {
  await incidentRepo.createIncident({
    domainId,
    type: "outage",
    severity: "critical"
  });
  await notificationService.sendAlertEmail(...);
}`,
        language: "typescript",
      },
    ],
  },
  {
    id: "admin-support-desk-sla",
    category: "admin",
    badge: "Admin Runbook",
    title: "Support Desk & 3-Tier SLA Escalation Engine",
    summary:
      "Manage client tickets, monitor 24x7 SLA clocks, post internal staff notes or public replies, and handle SLA escalation.",
    timeToRead: "5 min read",
    tags: ["support", "tickets", "sla", "escalation"],
    routeLink: "/admin/support",
    steps: [
      {
        title: "1. Monitor Active SLA Clocks",
        description:
          "Open Platform Services -> Support Desk (/admin/support) to inspect countdown timers for firstResponseDueAt and resolutionDueAt.",
      },
      {
        title: "2. Public Client Replies vs Internal Staff Notes",
        description:
          "Toggle 'Internal Note' when replying to keep engineering discussion private from the client portal and embeds.",
      },
      {
        title: "3. 3-Tier SLA Escalation Workflow",
        description:
          "Tickets escalate across Level 1 (Support Engineer), Level 2 (Engineering Lead), and Level 3 (Owner) automatically on SLA breach or manually on request.",
      },
    ],
  },
  {
    id: "admin-vault-secrets",
    category: "admin",
    badge: "Admin Runbook",
    title: "Credential Vault & Audited Secret Sharing",
    summary:
      "Store client database strings, API keys, and SSH keys encrypted at rest with audited reveal access and one-time reveal policies.",
    timeToRead: "4 min read",
    tags: ["vault", "credentials", "secrets", "security"],
    routeLink: "/admin/vault",
    steps: [
      {
        title: "1. Add Credential to Vault",
        description:
          "Open Platform Services -> Vault (/admin/vault), click '+ New Credential', and set Name, Category (Database, API, OAuth, SSH), Username, and Secret Value.",
      },
      {
        title: "2. Set Reveal Policies",
        description:
          "Enable 'One-Time Reveal' to lock the secret after first view, or configure an expiration timestamp.",
      },
      {
        title: "3. Audited Decryption Pipeline",
        description:
          "Every reveal records actor ID, client ID, IP address, timestamp, and credential name in the append-only audit log.",
      },
    ],
  },
  {
    id: "admin-smtp-settings",
    category: "admin",
    badge: "Admin Runbook",
    title: "Firm GST Settings & Gmail SMTP Delivery",
    summary:
      "Configure firm legal details, bank settlement info, and encrypted Gmail App Passwords for transactional email delivery.",
    timeToRead: "4 min read",
    tags: ["settings", "smtp", "email", "gmail", "bank"],
    routeLink: "/admin/settings",
    steps: [
      {
        title: "1. Input Firm Legal & Tax Entity Details",
        description:
          "In /admin/settings, enter Legal Entity Name, Trade Name, GSTIN (e.g., 27AAAAA0000A1Z5), State Name, and State Code.",
      },
      {
        title: "2. Bank Account & Settlement Details",
        description:
          "Provide Bank Name, Account Number, IFSC Code, Branch, and UPI VPA ID for inclusion on generated invoice PDFs and payment pages.",
      },
      {
        title: "3. Configure Gmail SMTP Delivery",
        description:
          "Enter your sender address and 16-character Google App Password, then send a test email to verify transport.",
        tip: "Google App Passwords support server-to-server SMTP without interactive OAuth re-authentication.",
      },
    ],
  },

  // ================= CLIENT PORTAL RUNBOOKS =================
  {
    id: "portal-live-embeds",
    category: "portal",
    badge: "Client Runbook",
    title: "Universal API Key Embeds (Web Components, Iframes & Client Data API)",
    summary:
      "Generate one Universal API Key (rpk_live_...) and use it across all 23 Web Components, Iframes, and /api/v1/client/data.",
    timeToRead: "5 min read",
    tags: ["embeds", "api-key", "web-components", "iframe", "in-place", "interactive"],
    routeLink: "/portal/embeds",
    steps: [
      {
        title: "1. Generate Your Universal API Key Once",
        description:
          "Open Client Portal -> API Keys (/portal/api-keys) or Embed Studio (/portal/embeds) and click '1-Click Universal Embed & API Key' to copy your rpk_live_... key.",
        code: `// POST /api/v1/portal/api-keys (1-Click Universal Preset)
{
  "name": "Universal Embed & Client API Key",
  "type": "publishable",
  "scopes": ["access:read", "billing:read", "fleet:read", "fleet:restart", "fleet:logs", "monitoring:read", "support:read", "support:write", "analytics:read", "releases:read", "vault:read"]
}`,
        language: "json",
      },
      {
        title: "2. Method A: Native Web Components (All 23 Widgets)",
        description:
          "Load embed.js once with data-api-key, or pass api-key directly on any <rsl-*> custom element:",
        code: `<!-- 1. Include Embed Runtime once in <head> or <body> -->
<script defer src="https://rsl.alaqmar.dev/embed.js" data-api-key="rpk_live_YOUR_UNIVERSAL_API_KEY"></script>

<!-- 2. Drop ANY of the 23 Web Components anywhere on your page -->
<rsl-client-dashboard theme="dark"></rsl-client-dashboard>
<rsl-billing-summary theme="dark"></rsl-billing-summary>
<rsl-analytics-overview theme="dark"></rsl-analytics-overview>`,
        language: "html",
      },
      {
        title: "3. Method B: Responsive Iframe (Zero JS Dependency)",
        description:
          "Pass ?apiKey=rpk_live_... in the iframe URL; RapidShift resolves your client account from the key:",
        code: `<iframe
  src="https://rsl.alaqmar.dev/embed/client-dashboard?apiKey=rpk_live_YOUR_UNIVERSAL_API_KEY&theme=dark"
  width="100%"
  height="520"
  style="border: none; border-radius: 16px; overflow: hidden;"
  loading="lazy"
></iframe>`,
        language: "html",
      },
      {
        title: "4. Method C: Direct Client Data REST API (/api/v1/client/data)",
        description:
          "Use the same Universal API Key to fetch client profile, gate status, billing, invoices, payments, contracts, PM2 fleet, domains, tickets, releases, and analytics:",
        code: `const res = await fetch("https://rsl.alaqmar.dev/api/v1/client/data", {
  headers: { "x-api-key": "rpk_live_YOUR_UNIVERSAL_API_KEY" }
});
const { data } = await res.json();`,
        language: "typescript",
      },
    ],
  },
  {
    id: "portal-access-gate-middleware",
    category: "portal",
    badge: "Client Runbook",
    title: "Client Access Gate & Fail-Open Resilient Middleware",
    summary:
      "Protect Next.js middleware with entitlement checking that gates overdue accounts while failing open on control plane outages.",
    timeToRead: "6 min read",
    tags: ["gate", "middleware", "fail-open", "sdk", "security"],
    routeLink: "/portal/api-keys",
    steps: [
      {
        title: "1. Install RapidShift SDK or Use Native Fetch",
        description:
          "Add @rapidshift/sdk to your project, or call /api/v1/access/status from your edge middleware.",
        code: `npm install @rapidshift/sdk`,
        language: "bash",
      },
      {
        title: "2. Integrate into Next.js middleware.ts / proxy.ts",
        description:
          "Wrap your request pipeline with createGate to evaluate contract standing and invoice dues.",
        code: `import { createGate } from "@rapidshift/sdk";
import { NextResponse, type NextRequest } from "next/server";

const gate = createGate({
  apiKey: process.env.RAPIDSHIFT_API_KEY!,
  apiUrl: process.env.RAPIDSHIFT_API_URL || "https://rsl.alaqmar.dev",
  cacheTtlMs: 60000, // 60s fast in-memory cache
  failOpen: true,     // CRITICAL: Guaranteed fail-open
});

export async function middleware(req: NextRequest) {
  // Allow static assets, health checks, and payment due screen
  if (req.nextUrl.pathname.startsWith("/_next") || req.nextUrl.pathname === "/due") {
    return NextResponse.next();
  }

  const { allowed, isBlocked, reason } = await gate.check();

  if (isBlocked) {
    return NextResponse.redirect(new URL("/due", req.url));
  }

  return NextResponse.next();
}`,
        language: "typescript",
      },
      {
        title: "3. Fail-Open Resilience Guarantee",
        description:
          "If the control plane is unreachable or slow, gate.check() catches errors and returns { allowed: true, cached: true } so production traffic stays online.",
        tip: "Fail-open preserves client uptime during control plane maintenance or network partitions.",
      },
    ],
  },
  {
    id: "portal-pm2-operations",
    category: "portal",
    badge: "Client Runbook",
    title: "PM2 Fleet Operations & Live Terminal Logs",
    summary:
      "Restart mapped daemons with 60-second cooldown protection and inspect trailing stdout/stderr logs in the portal.",
    timeToRead: "4 min read",
    tags: ["pm2", "fleet", "terminal", "logs", "restart"],
    routeLink: "/portal/infrastructure",
    steps: [
      {
        title: "1. Monitor Running Daemons",
        description:
          "Open Fleet & PM2 (/portal/infrastructure) to check mapped services, uptime, CPU load, and memory usage.",
      },
      {
        title: "2. Execute Safe Process Restart",
        description:
          "Click 'Restart' to issue a sanitized PM2 restart via SSH. A 60-second cooldown prevents rapid restart loops.",
      },
      {
        title: "3. Inspect Live Terminal Logs",
        description:
          "Click 'Terminal Logs' to view the last 100 lines of stdout and stderr in place.",
      },
    ],
  },
  {
    id: "portal-domain-health",
    category: "portal",
    badge: "Client Runbook",
    title: "Domain Health Checks & Instant SSL Verification",
    summary:
      "Review HTTP availability, inspect SSL certificate expiry, and trigger on-demand checks after DNS updates.",
    timeToRead: "4 min read",
    tags: ["domains", "ssl", "dns", "health", "uptime"],
    routeLink: "/portal/domains",
    steps: [
      {
        title: "1. View Domain Status & Latency",
        description:
          "Open Domains & SSL (/portal/domains) to view HTTP response latency (ms), certificate expiry, and DNS status.",
      },
      {
        title: "2. Trigger In-Place Domain Re-check",
        description:
          "Click 'Re-check' after renewing SSL or changing DNS to run an immediate synthetic probe.",
      },
    ],
  },
  {
    id: "portal-support-escalation",
    category: "portal",
    badge: "Client Runbook",
    title: "Raising Support Tickets & SLA Escalation",
    summary:
      "File tickets, reply in conversation threads, and escalate urgent production blockers.",
    timeToRead: "4 min read",
    tags: ["support", "tickets", "sla", "escalation"],
    routeLink: "/portal/support",
    steps: [
      {
        title: "1. Open Support Ticket",
        description:
          "Go to Support Desk (/portal/support), choose a Category (Technical, Billing, Account, Feature) and Priority (P1–P4).",
      },
      {
        title: "2. Interactive Conversation Thread",
        description:
          "Collaborate directly with engineering staff in the ticket thread.",
      },
      {
        title: "3. Trigger Urgent Escalation",
        description:
          "Click 'Escalate' on blocked production issues to advance the ticket to Tier 2 or Tier 3 on-call engineering.",
      },
    ],
  },
  {
    id: "portal-vault-credential-reveal",
    category: "portal",
    badge: "Client Runbook",
    title: "Accessing Shared Credentials in the Vault",
    summary:
      "Reveal and copy shared production credentials and database strings with automatic 10-second re-masking.",
    timeToRead: "3 min read",
    tags: ["vault", "credentials", "secrets", "security"],
    routeLink: "/portal/vault",
    steps: [
      {
        title: "1. Access Vault Secrets",
        description:
          "In /portal/vault, filter by category or search for the required credential.",
      },
      {
        title: "2. Click 'Reveal' for In-Place Decryption",
        description:
          "Clicking the Eye icon decrypts the secret for 10 seconds before automatically masking it again.",
      },
      {
        title: "3. Audited Access Confirmation",
        description:
          "Each reveal logs your identity, timestamp, and IP to the security audit trail.",
      },
    ],
  },
  {
    id: "portal-analytics-offload",
    category: "portal",
    badge: "Client Runbook",
    title: "Cookieless Analytics & Telemetry Offloading",
    summary:
      "Deploy lightweight GDPR-compliant web analytics and stream HMAC-signed telemetry batches to your webhook endpoint.",
    timeToRead: "5 min read",
    tags: ["analytics", "telemetry", "webhooks", "gdpr", "offloading"],
    routeLink: "/portal/analytics",
    steps: [
      {
        title: "1. Add Cookieless Tracker Script",
        description:
          "Add the < 2 KB tracking script to your site's root layout:",
        code: `<script 
  defer 
  src="https://rsl.alaqmar.dev/t.js" 
  data-client="YOUR_CLIENT_ID"
></script>`,
        language: "html",
      },
      {
        title: "2. Privacy-Friendly Metrics Captured",
        description:
          "Captures pageviews, unique sessions, repeat visitor loyalty, click-paths, referrers, devices, countries, and Core Web Vitals (LCP, INP, CLS, FCP, TTFB) without cookies.",
      },
      {
        title: "3. Configure Telemetry Offloading Webhook",
        description:
          "Set an endpoint URL and shared secret to receive HMAC-SHA256 signed batches via 'x-rsl-signature':",
        code: `// Verifying incoming webhook signature in Node.js / Express:
const crypto = require("crypto");

function verifyRslWebhook(payload, signatureHeader, secret) {
  const hmac = crypto.createHmac("sha256", secret);
  const digest = "sha256=" + hmac.update(payload).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(signatureHeader));
}`,
        language: "javascript",
      },
    ],
  },
];

const WIDGETS_CATALOG = [
  {
    id: "client-dashboard",
    title: "Client All-in-One Dashboard",
    category: "Master",
    desc: "Tabbed control center covering Billing, Fleet, Domains, and Support Desk with in-place actions.",
  },
  {
    id: "billing-summary",
    title: "Billing Summary Card",
    category: "Finance",
    desc: "Shows current balance due, next billing date, retainer status, and in-place invoice settlement.",
  },
  {
    id: "invoice-history",
    title: "Invoice History & Breakdown",
    category: "Finance",
    desc: "Searchable invoice ledger with tax breakdown, payment processing, and PDF downloads.",
  },
  {
    id: "payment-history",
    title: "Payment History & Receipts",
    category: "Finance",
    desc: "Transaction ledger with payment methods, bank UTR references, and printable receipts.",
  },
  {
    id: "process-list",
    title: "PM2 Process Fleet & Live Logs",
    category: "Fleet",
    desc: "Process table with CPU/RAM meters, safe restart cooldown, and terminal log viewer.",
  },
  {
    id: "domain-status",
    title: "Domain Status & SSL Probing",
    category: "Monitoring",
    desc: "Availability monitor with HTTP uptime, SSL expiry countdown, DNS checks, and on-demand re-check.",
  },
  {
    id: "ticket-desk",
    title: "Support Desk & SLA Threads",
    category: "Support",
    desc: "Ticket filing, conversation threads, and SLA escalation inside your app.",
  },
  {
    id: "analytics-overview",
    title: "Analytics & Visitor Intelligence Suite",
    category: "Analytics",
    desc: "Traffic chart, repeat visitor loyalty, top pages, referrers, countries, and visit history.",
  },
  {
    id: "vault-secret",
    title: "Audited Vault Secret Viewer",
    category: "Security",
    desc: "Audited secret viewer with auto-mask timer and one-click copy.",
  },
];

export function ResourcesView() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [expandedRunbookId, setExpandedRunbookId] = useState<string | null>("portal-live-embeds");
  const [copiedCodeSnippet, setCopiedCodeSnippet] = useState<string | null>(null);

  // Embed Playground State
  const [playgroundWidget, setPlaygroundWidget] = useState<string>("billing-summary");
  const [playgroundTheme, setPlaygroundTheme] = useState<"dark" | "light">("dark");
  const [playgroundAccent, setPlaygroundAccent] = useState<string>("#2563eb");
  const [playgroundFormat, setPlaygroundFormat] = useState<"script" | "webcomponent" | "iframe">("webcomponent");
  const [playgroundToken, setPlaygroundToken] = useState<string>("rpk_live_YOUR_UNIVERSAL_API_KEY");

  const filteredRunbooks = useMemo(() => {
    return RUNBOOKS.filter((rb) => {
      const matchesCategory =
        selectedCategory === "all" ||
        rb.category === selectedCategory ||
        (selectedCategory === "admin" && rb.category === "admin") ||
        (selectedCategory === "portal" && rb.category === "portal");

      const query = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !query ||
        rb.title.toLowerCase().includes(query) ||
        rb.summary.toLowerCase().includes(query) ||
        rb.tags.some((t) => t.toLowerCase().includes(query)) ||
        rb.steps.some(
          (s) => s.title.toLowerCase().includes(query) || s.description.toLowerCase().includes(query),
        );

      return matchesCategory && matchesQuery;
    });
  }, [searchQuery, selectedCategory]);

  const copyCode = (code: string, id: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedCodeSnippet(id);
      setTimeout(() => setCopiedCodeSnippet(null), 2000);
    }
  };

  const [siteOrigin, setSiteOrigin] = useState<string>("https://rsl.alaqmar.dev");

  useEffect(() => {
    const id = setTimeout(() => {
      if (typeof window !== "undefined" && window.location?.origin) {
        setSiteOrigin(window.location.origin);
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  // Generate Playground Code Snippet
  const generatedEmbedCode = useMemo(() => {
    const origin = siteOrigin;
    const isApiKey = playgroundToken.startsWith("rpk_") || playgroundToken.startsWith("rsk_");
    if (playgroundFormat === "script") {
      return `<!-- RapidShift Embed Script (Include Once) -->\n<script defer src="${origin}/embed.js" data-api-key="${playgroundToken}"></script>\n\n<!-- Target Live Widget Container -->\n<div\n  data-rsl-widget="${playgroundWidget}"\n  ${isApiKey ? `data-rsl-api-key="${playgroundToken}"` : `data-rsl-token="${playgroundToken}"`}\n  data-rsl-theme="${playgroundTheme}"\n  data-rsl-accent="${playgroundAccent}"\n></div>`;
    }
    if (playgroundFormat === "webcomponent") {
      return `<!-- RapidShift Embed Script (Works for all 23 widgets!) -->\n<script defer src="${origin}/embed.js" data-api-key="${playgroundToken}"></script>\n\n<!-- Custom Web Component -->\n<rsl-${playgroundWidget}\n  ${isApiKey ? `api-key="${playgroundToken}"` : `token="${playgroundToken}"`}\n  theme="${playgroundTheme}"\n  accent="${playgroundAccent}"\n></rsl-${playgroundWidget}>`;
    }
    return `<!-- Isolated IFRAME Integration with Auto-Resize -->\n<iframe\n  src="${origin}/embed/${playgroundWidget}?${isApiKey ? "apiKey" : "token"}=${encodeURIComponent(playgroundToken)}&theme=${playgroundTheme}&accent=${encodeURIComponent(playgroundAccent)}"\n  style="width: 100%; border: none; min-height: 480px; border-radius: 16px; overflow: hidden;"\n  loading="lazy"\n></iframe>`;
  }, [siteOrigin, playgroundWidget, playgroundTheme, playgroundAccent, playgroundFormat, playgroundToken]);

  return (
    <div className="w-full min-h-dvh overflow-x-clip bg-[var(--bg-canvas)] text-[var(--ink-primary)] antialiased pb-20 pb-safe">
      {/* Top Application Header */}
      <header className="sticky top-0 z-40 pt-safe border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl">
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="h-16 flex items-center justify-between gap-4">
            <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
              <RapidShiftLogo size={32} />
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-sm tracking-tight text-[var(--ink-primary)] leading-none truncate">
                  RapidShift<span className="text-[var(--accent-signal)]">Labs</span>
                </span>
                <span className="text-[11px] font-medium text-[var(--ink-muted)] mt-0.5 truncate">
                  Engineering Resources &amp; Runbooks
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/admin"
                className="px-3 min-h-9 inline-flex items-center text-xs font-semibold rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
              >
                Admin Console
              </Link>
              <Link
                href="/portal"
                className="px-3 min-h-9 inline-flex items-center text-xs font-semibold rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
              >
                Client Portal
              </Link>
              <Link
                href="/docs"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 min-h-9 text-xs font-semibold rounded-lg bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white transition-colors"
              >
                <span>API Docs</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] py-10 sm:py-12">
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 space-y-6">
          <div className="max-w-3xl space-y-2.5">
            <StatusPill tone="info">Runbooks &amp; Embed Guide</StatusPill>
            <h1 className="text-fluid-hero font-bold text-[var(--ink-primary)]">
              Operational Runbooks &amp; Live Embed Playground
            </h1>
            <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-[68ch]">
              Step-by-step guides for admin workflows, client embeds, fail-open gate middleware, PM2 fleet operations,
              and analytics pipelines.
            </p>
          </div>

          <MetricStrip columns={4}>
            <MetricItem label="Admin Runbooks" value="9 Guides" tone="accent" hint="Clients, GST, Fleet, SLA" />
            <MetricItem label="Portal Runbooks" value="7 Guides" tone="accent" hint="Embeds, Gate, Logs, Vault" />
            <MetricItem label="Interactive Embeds" value="23 Widgets" tone="success" hint="In-place web components" />
            <MetricItem label="Access Gate" value="100% Fail-Open" tone="neutral" hint="Zero client downtime" />
          </MetricStrip>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-8 sm:py-10 space-y-12">
        {/* Search & Category Filter */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                placeholder="Search runbooks (e.g. 'gst', 'fail-open', 'pm2 logs', 'embed', 'sla')..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-14 py-2.5 text-xs sm:text-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <a
              href="#embed-playground"
              className="inline-flex items-center justify-center gap-2 px-4 min-h-10 rounded-xl text-xs sm:text-sm font-semibold bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white transition-colors shrink-0"
            >
              <Code2 className="w-4 h-4" />
              <span>Embed Playground</span>
            </a>
          </div>

          <div className="overflow-x-auto no-scrollbar pb-1">
            <SegmentedTabs
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val)}
              items={[
                { id: "all", label: "All Resources" },
                { id: "admin", label: "Admin Runbooks", count: 9 },
                { id: "portal", label: "Client Portal Runbooks", count: 7 },
                { id: "embeds", label: "Embed Masterclass" },
                { id: "gate", label: "Access Gate & SDK" },
              ]}
            />
          </div>
        </div>

        {/* Runbooks Accordion */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-fluid-h2 font-bold text-[var(--ink-primary)]">
              {selectedCategory === "admin"
                ? "Administrative Operations & Setup Runbooks"
                : selectedCategory === "portal"
                  ? "Client Portal & Integration Runbooks"
                  : "Operational Runbooks & Manuals"}
            </h2>
            <span className="text-xs font-medium text-[var(--ink-muted)] font-mono tabular-nums">
              {filteredRunbooks.length} runbooks
            </span>
          </div>

          <div className="space-y-3">
            {filteredRunbooks.map((rb) => {
              const isExpanded = expandedRunbookId === rb.id;
              return (
                <div
                  key={rb.id}
                  className={`rsl-surface-card overflow-hidden transition-colors ${
                    isExpanded ? "border-[var(--accent-signal)]/40" : ""
                  }`}
                >
                  <div
                    onClick={() => setExpandedRunbookId(isExpanded ? null : rb.id)}
                    className="p-5 sm:p-6 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none hover:bg-[var(--bg-subtle)]/30 transition-colors"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <StatusPill tone={rb.category === "admin" ? "info" : "success"}>{rb.badge}</StatusPill>
                        <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">{rb.timeToRead}</span>
                      </div>
                      <h3 className="text-base sm:text-lg font-bold tracking-tight text-[var(--ink-primary)] [overflow-wrap:break-word]">
                        {rb.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed max-w-[68ch] [overflow-wrap:anywhere]">
                        {rb.summary}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                      {rb.routeLink && (
                        <Link
                          href={rb.routeLink}
                          onClick={(e) => e.stopPropagation()}
                          className="px-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-primary)] inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Open Tool</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      )}
                      <button
                        type="button"
                        className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                        aria-label="Toggle details"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-[var(--border-hairline)] p-5 sm:p-7 bg-[var(--bg-subtle)]/40 space-y-6">
                      <div className="space-y-6">
                        {rb.steps.map((step, idx) => (
                          <div key={idx} className="space-y-3">
                            <div className="flex items-start gap-3">
                              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[var(--accent-signal)] text-white text-xs font-mono font-bold shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <div className="space-y-1 flex-1 min-w-0">
                                <h4 className="text-sm font-semibold text-[var(--ink-primary)]">{step.title}</h4>
                                <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed max-w-[68ch] [overflow-wrap:anywhere]">
                                  {step.description}
                                </p>
                              </div>
                            </div>

                            {step.code && (
                              <div className="sm:ml-9 min-w-0 rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-[#0d0e12] text-zinc-100">
                                <div className="flex items-center justify-between px-3.5 py-2 bg-zinc-900 border-b border-zinc-800 text-[11px] font-mono text-zinc-400">
                                  <span>{step.language || "text"}</span>
                                  <button
                                    type="button"
                                    onClick={() => copyCode(step.code!, `${rb.id}-step-${idx}`)}
                                    className="inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                                  >
                                    {copiedCodeSnippet === `${rb.id}-step-${idx}` ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-400" />
                                        <span className="text-emerald-400 font-semibold">Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        <span>Copy Code</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                                <pre className="p-4 text-xs font-mono overflow-x-auto scroll-contain leading-relaxed text-zinc-100 max-w-full">
                                  <code>{step.code}</code>
                                </pre>
                              </div>
                            )}

                            {step.tip && (
                              <div className="sm:ml-9 max-w-[68ch] p-3.5 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--accent-signal)]/25 text-[var(--ink-primary)] text-xs flex items-start gap-2.5">
                                <Info className="w-4 h-4 text-[var(--accent-signal)] shrink-0 mt-0.5" />
                                <span className="leading-relaxed [overflow-wrap:anywhere]">{step.tip}</span>
                              </div>
                            )}

                            {step.caution && (
                              <div className="sm:ml-9 max-w-[68ch] p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span className="leading-relaxed [overflow-wrap:anywhere]">{step.caution}</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-[var(--ink-muted)] mr-1">Tags:</span>
                        {rb.tags.map((tag) => (
                          <span
                            key={tag}
                            className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Embeds Workbench */}
        <section id="embed-playground" className="space-y-6 pt-4">
          <div className="space-y-2">
            <StatusPill tone="info">Developer Sandbox</StatusPill>
            <h2 className="text-fluid-title font-bold text-[var(--ink-primary)]">
              Live Embed Generator &amp; Action Playground
            </h2>
            <p className="text-[var(--ink-secondary)] text-xs sm:text-sm max-w-[68ch] leading-relaxed">
              Generate drop-in embed snippets for any client widget and test themes, formats, and accent colors in place.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Controls & Code Generator */}
            <div className="lg:col-span-5 min-w-0">
              <SurfacePanel title="Widget Configuration">
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
                      Select Live Widget
                    </label>
                    <select
                      value={playgroundWidget}
                      onChange={(e) => setPlaygroundWidget(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] cursor-pointer"
                    >
                      {WIDGETS_CATALOG.map((w) => (
                        <option key={w.id} value={w.id}>
                          [{w.category}] {w.title}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                      {WIDGETS_CATALOG.find((w) => w.id === playgroundWidget)?.desc}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--ink-secondary)]">Color Theme</label>
                      <SegmentedTabs
                        value={playgroundTheme}
                        onChange={(val) => setPlaygroundTheme(val)}
                        items={[
                          { id: "dark", label: "Dark" },
                          { id: "light", label: "Light" },
                        ]}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[var(--ink-secondary)]">Accent Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={playgroundAccent}
                          onChange={(e) => setPlaygroundAccent(e.target.value)}
                          className="w-9 h-9 rounded-lg border border-[var(--border-hairline)] cursor-pointer bg-transparent p-0.5 shrink-0"
                        />
                        <input
                          type="text"
                          value={playgroundAccent}
                          onChange={(e) => setPlaygroundAccent(e.target.value)}
                          className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
                      Scoped Token / API Key
                    </label>
                    <input
                      type="text"
                      value={playgroundToken}
                      onChange={(e) => setPlaygroundToken(e.target.value)}
                      placeholder="rpk_live_..."
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                    />
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Leave default to preview sample data, or paste a token from /portal/embeds.
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-[var(--border-hairline)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-[var(--ink-secondary)]">
                        Integration Format
                      </label>
                      <SegmentedTabs
                        value={playgroundFormat}
                        onChange={(val) => setPlaygroundFormat(val)}
                        items={[
                          { id: "script", label: "HTML" },
                          { id: "webcomponent", label: "Web Comp" },
                          { id: "iframe", label: "Iframe" },
                        ]}
                      />
                    </div>

                    <div className="rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-[#0d0e12] text-zinc-100">
                      <div className="flex items-center justify-between px-3 py-2 bg-zinc-900 border-b border-zinc-800 text-[11px] font-mono text-zinc-400">
                        <span>Snippet</span>
                        <button
                          type="button"
                          onClick={() => copyCode(generatedEmbedCode, "playground-snippet")}
                          className="inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                        >
                          {copiedCodeSnippet === "playground-snippet" ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400 font-semibold">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy Snippet</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-3 text-[11px] font-mono overflow-x-auto scroll-contain leading-relaxed text-zinc-100 max-h-48">
                        <code>{generatedEmbedCode}</code>
                      </pre>
                    </div>
                  </div>
                </div>
              </SurfacePanel>
            </div>

            {/* Right Live Interactive Preview Frame */}
            <div className="lg:col-span-7 min-w-0">
              <SurfacePanel
                padded={false}
                title={
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                    <span>Live Interactive Preview Frame</span>
                  </span>
                }
                subtitle="https://client-production-app.com/dashboard/billing"
                headerActions={
                  <a
                    href={`/embed/${playgroundWidget}?theme=${playgroundTheme}&accent=${encodeURIComponent(
                      playgroundAccent,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-signal)] hover:underline"
                  >
                    <span>Open Fullscreen</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                }
              >
                <iframe
                  key={`${playgroundWidget}-${playgroundTheme}-${playgroundAccent}`}
                  src={`/embed/${playgroundWidget}?theme=${playgroundTheme}&accent=${encodeURIComponent(
                    playgroundAccent,
                  )}`}
                  title="RapidShift Embedded Widget Preview"
                  className="w-full min-h-[520px] border-0 bg-[var(--bg-surface)]"
                  loading="lazy"
                />
              </SurfacePanel>
            </div>
          </div>
        </section>

        {/* Footer Support Callout */}
        <footer className="pt-8 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--ink-muted)]">
          <p>
            RapidShift Labs &copy; {new Date().getFullYear()} — Control Panel Documentation &amp; Operational Runbooks
          </p>
          <div className="flex items-center gap-4 font-semibold text-[var(--ink-secondary)]">
            <Link href="/docs" className="hover:text-[var(--accent-signal)] transition-colors">
              Scalar API Explorer
            </Link>
            <Link href="/portal/support" className="hover:text-[var(--accent-signal)] transition-colors">
              Support Desk
            </Link>
            <a
              href="mailto:support@rapidshiftlabs.com"
              className="hover:text-[var(--accent-signal)] transition-colors"
            >
              Contact Engineering
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
