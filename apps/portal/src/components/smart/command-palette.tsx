"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Command,
  LayoutDashboard,
  Users,
  FileText,
  Receipt,
  CreditCard,
  Server,
  Globe,
  LifeBuoy,
  BarChart3,
  Key,
  Rocket,
  Code2,
  BookOpen,
  Settings,
  ShieldCheck,
  ArrowRight,
  X,
  RefreshCw,
  Terminal,
  FolderOpen,
  Package,
} from "lucide-react";
import type { CommandPaletteEntityItem } from "@/app/api/v1/smart/command-palette/route";

interface SmartCommandPaletteProps {
  realm: "admin" | "client";
}

interface StaticNavCommand {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_STATIC_COMMANDS: StaticNavCommand[] = [
  {
    id: "nav_admin_dash",
    label: "Command Center Dashboard",
    subtitle: "Executive telemetry, Next Best Actions, 30/60/90d forecast & correlated incidents",
    href: "/admin",
    keywords: "dashboard home overview health",
    icon: LayoutDashboard,
  },
  {
    id: "nav_admin_clients",
    label: "Clients Directory & Onboarding",
    subtitle: "Manage client organizations, health scores & initial contract tenure",
    href: "/admin/clients",
    keywords: "clients tenants organizations onboard",
    icon: Users,
  },
  {
    id: "nav_admin_contracts",
    label: "Contracts & Tenure Autopilot",
    subtitle: "One-Time vs Date Range contracts, TCV, renewal roll-forward & ARR",
    href: "/admin/contracts",
    keywords: "contracts retainers sla tenure renewal",
    icon: FileText,
  },
  {
    id: "nav_admin_invoices",
    label: "Invoices & GST Ledger",
    subtitle: "Receivables, aging buckets, CGST/SGST/IGST & PDF generation",
    href: "/admin/invoices",
    keywords: "invoices billing gst tax overdue",
    icon: Receipt,
  },
  {
    id: "nav_admin_payments",
    label: "Payments & Reconciliation",
    subtitle: "Record UPI/NEFT/RTGS/Wire settlements & payment velocity",
    href: "/admin/payments",
    keywords: "payments collections receipts",
    icon: CreditCard,
  },
  {
    id: "nav_admin_servers",
    label: "Fleet & PM2 Operations",
    subtitle: "SSH servers, PM2 processes, crash detection, logs & self-healing",
    href: "/admin/servers",
    keywords: "fleet servers pm2 ssh logs restart",
    icon: Server,
  },
  {
    id: "nav_admin_servers_nginx",
    label: "Nginx Domain Linker & Direct SSL",
    subtitle: "Visual reverse proxy / static site builder & 1-click Let's Encrypt Certbot SSL",
    href: "/admin/servers?tab=nginx",
    keywords: "nginx ssl certbot letsencrypt reverse proxy domain link server",
    icon: Globe,
  },
  {
    id: "nav_admin_servers_terminal",
    label: "Interactive Server SSH Terminal",
    subtitle: "Low-latency PTY SSH shell with multi-tab console",
    href: "/admin/servers?tab=terminal",
    keywords: "ssh terminal shell bash pty console server command",
    icon: Terminal,
  },
  {
    id: "nav_admin_servers_files",
    label: "Remote SFTP File Manager & .env Studio",
    subtitle: "Create, edit, chmod & delete remote files and manage .env secrets",
    href: "/admin/servers?tab=files",
    keywords: "sftp file manager env dotenv secrets create edit delete server",
    icon: FolderOpen,
  },
  {
    id: "nav_admin_servers_packages",
    label: "Server Outdated Packages & Security Patching",
    subtitle: "Inspect APT & global Node updates, security advisories & upgrades",
    href: "/admin/servers?tab=packages",
    keywords: "packages outdated apt npm updates security patches server upgrade",
    icon: Package,
  },
  {
    id: "nav_admin_domains",
    label: "Domains & SSL Monitoring",
    subtitle: "HTTP uptime, SSL expiry countdowns, DNS drift & RDAP",
    href: "/admin/domains",
    keywords: "domains ssl certificates uptime dns",
    icon: Globe,
  },
  {
    id: "nav_admin_support",
    label: "Support SLA Desk",
    subtitle: "24/7 SLA queue, live telemetry snapshots & L1/L2/L3 escalation",
    href: "/admin/support",
    keywords: "support tickets sla helpdesk",
    icon: LifeBuoy,
  },
  {
    id: "nav_admin_analytics",
    label: "Analytics & Web Vitals",
    subtitle: "Cookieless traffic, core web vitals, UTM & signed offload",
    href: "/admin/analytics",
    keywords: "analytics traffic events vitals",
    icon: BarChart3,
  },
  {
    id: "nav_admin_vault",
    label: "Encrypted Credential Vault",
    subtitle: "AES-256-GCM secrets, audited reveal & password generator",
    href: "/admin/vault",
    keywords: "vault credentials secrets passwords",
    icon: Key,
  },
  {
    id: "nav_admin_releases",
    label: "Release Hub & Artifacts",
    subtitle: "Production & Beta deployments, changelogs & GitHub sync",
    href: "/admin/releases",
    keywords: "releases deployments github changelog",
    icon: Rocket,
  },
  {
    id: "nav_admin_embeds",
    label: "Embed Studio",
    subtitle: "23 live client-facing widgets via Web Component or iFrame",
    href: "/admin/embeds",
    keywords: "embeds widgets iframe web component",
    icon: Code2,
  },
  {
    id: "nav_admin_resources",
    label: "Operational Runbooks & Resources",
    subtitle: "Architecture guides, deployment runbooks & API documentation",
    href: "/resources",
    keywords: "resources docs runbooks documentation",
    icon: BookOpen,
  },
  {
    id: "nav_admin_settings",
    label: "Platform & GST Settings",
    subtitle: "Legal entity, GSTIN, bank details, SMTP & security",
    href: "/admin/settings",
    keywords: "settings config gst smtp bank",
    icon: Settings,
  },
  {
    id: "sys_payment_required",
    label: "System Page: Payment Required / Access Gate Blocked (402)",
    subtitle: "3-Stage Tiered Access Gate lock screen (/payment-required & /payment-due)",
    href: "/payment-required",
    keywords: "402 payment required due blocked access gate page",
    icon: CreditCard,
  },
  {
    id: "sys_maintenance",
    label: "System Page: Scheduled Maintenance Window (503)",
    subtitle: "Platform upgrade & WAL checkpoint status page (/maintenance)",
    href: "/maintenance",
    keywords: "503 maintenance upgrade window status page",
    icon: Server,
  },
  {
    id: "sys_downtime",
    label: "System Page: Service Outage & Fail-Open Monitor (503)",
    subtitle: "Live /api/v1/health probe & SDK fail-open guarantee (/downtime)",
    href: "/downtime",
    keywords: "503 downtime outage fail-open status page",
    icon: Globe,
  },
  {
    id: "sys_unauthorized",
    label: "System Page: RBAC Role Restricted / Forbidden (403)",
    subtitle: "Role segregation & session realm isolation notice (/unauthorized & /forbidden)",
    href: "/unauthorized",
    keywords: "401 403 unauthorized forbidden rbac role page",
    icon: ShieldCheck,
  },
];

const CLIENT_STATIC_COMMANDS: StaticNavCommand[] = [
  {
    id: "nav_portal_home",
    label: "Client Overview & Monthly Digest",
    subtitle: "Live health score, contract tenure, monthly executive report & quick actions",
    href: "/portal",
    keywords: "overview dashboard home digest report",
    icon: LayoutDashboard,
  },
  {
    id: "nav_portal_billing",
    label: "Billing, Invoices & Settlement",
    subtitle: "Download GST invoices, check balance due & access gate status",
    href: "/portal/billing",
    keywords: "billing invoices payment gst pdf",
    icon: Receipt,
  },
  {
    id: "nav_portal_contracts",
    label: "Contracts & Calculated Tenure",
    subtitle: "Active engagement tenure, date range, TCV & next billing date",
    href: "/portal/contracts",
    keywords: "contracts sla retainer tenure",
    icon: FileText,
  },
  {
    id: "nav_portal_infra",
    label: "Fleet & PM2 Processes",
    subtitle: "Restart mapped PM2 processes, inspect live logs & run diagnostics",
    href: "/portal/infrastructure",
    keywords: "fleet pm2 servers processes logs restart",
    icon: Server,
  },
  {
    id: "nav_portal_domains",
    label: "Domains & SSL Health",
    subtitle: "Monitor HTTP uptime, SSL expiry & verify endpoints on demand",
    href: "/portal/domains",
    keywords: "domains ssl certificates uptime",
    icon: Globe,
  },
  {
    id: "nav_portal_support",
    label: "Support Desk & SLA Escalation",
    subtitle: "Raise tickets with automatic system telemetry snapshots",
    href: "/portal/support",
    keywords: "support tickets help escalate",
    icon: LifeBuoy,
  },
  {
    id: "nav_portal_vault",
    label: "Shared Credential Vault",
    subtitle: "Audited reveal of shared server, database & API secrets",
    href: "/portal/vault",
    keywords: "vault secrets credentials passwords",
    icon: Key,
  },
  {
    id: "nav_portal_releases",
    label: "Releases & Preview Links",
    subtitle: "Track production & beta deployments and changelogs",
    href: "/portal/releases",
    keywords: "releases deployments changelog",
    icon: Rocket,
  },
  {
    id: "nav_portal_embeds",
    label: "Embed Studio",
    subtitle: "Copy-paste live widgets into your own admin dashboard",
    href: "/portal/embeds",
    keywords: "embeds widgets iframe",
    icon: Code2,
  },
  {
    id: "nav_portal_apikeys",
    label: "API Keys & Access Gate SDK",
    subtitle: "Manage rsl_live_... API keys for middleware gate & embeds",
    href: "/portal/api-keys",
    keywords: "api keys sdk access gate",
    icon: ShieldCheck,
  },
];

export function SmartCommandPalette({ realm }: SmartCommandPaletteProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [entities, setEntities] = useState<CommandPaletteEntityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const staticCommands = realm === "admin" ? ADMIN_STATIC_COMMANDS : CLIENT_STATIC_COMMANDS;

  const fetchLiveEntities = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/smart/command-palette", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items)) {
          setEntities(data.items);
        }
      }
    } catch {
      // Non-fatal fallback
    } finally {
      setLoading(false);
    }
  }, []);

  const openPalette = useCallback(() => {
    setQuery("");
    setSelectedIndex(0);
    setOpen(true);
    void fetchLiveEntities();
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [fetchLiveEntities]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) {
          setOpen(false);
        } else {
          openPalette();
        }
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, openPalette]);

  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();

    const matchedNav = staticCommands
      .filter(
        (cmd) =>
          !q ||
          cmd.label.toLowerCase().includes(q) ||
          cmd.subtitle.toLowerCase().includes(q) ||
          cmd.keywords.toLowerCase().includes(q),
      )
      .map((cmd) => ({
        id: cmd.id,
        group: "Workspace Routes",
        title: cmd.label,
        subtitle: cmd.subtitle,
        badge: "Route",
        badgeTone: "zinc" as const,
        href: cmd.href,
        icon: cmd.icon,
      }));

    const categoryIcon = (cat: CommandPaletteEntityItem["category"]) => {
      switch (cat) {
        case "client":
          return Users;
        case "contract":
          return FileText;
        case "invoice":
          return Receipt;
        case "process":
          return Server;
        case "domain":
          return Globe;
        case "ticket":
          return LifeBuoy;
        default:
          return Rocket;
      }
    };

    const matchedEntities = entities
      .filter(
        (item) =>
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q),
      )
      .slice(0, q ? 25 : 12)
      .map((item) => ({
        id: item.id,
        group: "Live Entities",
        title: item.title,
        subtitle: item.subtitle,
        badge: item.badge || item.category,
        badgeTone: item.badgeTone || ("blue" as const),
        href: item.href,
        icon: categoryIcon(item.category),
      }));

    return q ? [...matchedEntities, ...matchedNav] : [...matchedNav.slice(0, 6), ...matchedEntities];
  }, [query, staticCommands, entities]);

  const handleSelect = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filteredResults.length > 0 ? (prev + 1) % filteredResults.length : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filteredResults.length > 0
          ? (prev - 1 + filteredResults.length) % filteredResults.length
          : 0,
      );
    } else if (e.key === "Enter" && filteredResults[selectedIndex]) {
      e.preventDefault();
      handleSelect(filteredResults[selectedIndex].href);
    }
  };

  const badgeToneClass = (tone?: string) => {
    switch (tone) {
      case "emerald":
        return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20";
      case "amber":
        return "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20";
      case "rose":
        return "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20";
      case "blue":
        return "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20";
      default:
        return "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]";
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        className="inline-flex items-center gap-2 px-3 min-h-9 rounded-xl text-xs font-medium bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)]/70 text-[var(--ink-secondary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
        title="Open Quick Search (Ctrl+K / Cmd+K)"
        aria-label="Open Quick Search"
        data-testid="smart-command-palette-trigger"
      >
        <Search className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
        <span className="hidden xl:inline text-[var(--ink-secondary)]">
          Search clients, invoices, servers...
        </span>
        <span className="xl:hidden">Search</span>
        <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--ink-muted)] bg-[var(--bg-surface)] rounded border border-[var(--border-hairline)]">
          <Command className="w-2.5 h-2.5" />K
        </kbd>
      </button>

      {/* Instant 0ms Spotlight modal (no animation delay on keyboard shortcut trigger) */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick Search Palette"
          className="fixed inset-0 z-[100] flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-4 pb-safe bg-black/55 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-hairline)] rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40">
              <Search className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder={
                  realm === "admin"
                    ? "Search client, contract code, invoice #, PM2 app, domain, or route..."
                    : "Jump to overview, billing, PM2 process, domain, support ticket..."
                }
                className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none min-w-0"
              />
              {loading && (
                <RefreshCw className="w-3.5 h-3.5 text-[var(--ink-muted)] animate-spin shrink-0" />
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer shrink-0"
                title="Close search (Esc)"
                aria-label="Close search palette"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60dvh] overflow-y-auto scroll-contain p-2 space-y-1">
              {filteredResults.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-1">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    No matching results
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Try another client name, invoice number, server process, or domain.
                  </p>
                </div>
              ) : (
                filteredResults.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={() => handleSelect(item.href)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        active
                          ? "bg-[var(--accent-signal-soft)] text-[var(--ink-primary)]"
                          : "hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                            active
                              ? "bg-[var(--accent-signal)] border-transparent text-white"
                              : "bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)]"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-[var(--ink-secondary)] truncate">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${badgeToneClass(
                            item.badgeTone,
                          )}`}
                        >
                          {item.badge}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 flex items-center justify-between text-xs text-[var(--ink-muted)]">
              <div className="flex items-center gap-3">
                <span>↑↓ Navigate</span>
                <span>↵ Open</span>
                <span>Esc Close</span>
              </div>
              <span className="font-mono tabular-nums">
                {entities.length} synced entities
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
