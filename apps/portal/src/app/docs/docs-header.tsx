"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, Key } from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";

export function DocsHeader() {
  const pathname = usePathname();

  const navItems = [
    { href: "/docs", label: "Overview", exact: true },
    { href: "/docs/embeds", label: "Embeds & Web Components" },
    { href: "/docs/analytics-tracker", label: "Analytics Tracker" },
    { href: "/docs/gate-integration", label: "Access Gate" },
    { href: "/docs/sdk-reference", label: "TypeScript SDK" },
    { href: "/docs/webhooks", label: "Webhooks" },
    { href: "/docs/api", label: "REST API" },
  ];

  return (
    <header className="sticky top-0 z-40 pt-safe border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/docs" className="flex items-center gap-2.5 group min-w-0">
              <RapidShiftLogo size={30} />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm tracking-tight text-[var(--ink-primary)] leading-none truncate">
                    RapidShift<span className="text-[var(--accent-signal)]">Labs</span>
                  </span>
                  <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border border-[var(--border-hairline)] shrink-0">
                    Developers
                  </span>
                </div>
                <span className="hidden sm:block text-[11px] font-mono text-[var(--ink-muted)] mt-0.5 truncate">
                  rsl.alaqmar.dev API v1.0
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              href="/resources"
              className="hidden md:inline-flex items-center gap-1.5 px-3 min-h-9 text-xs font-medium rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
              <span>Runbooks &amp; Sandbox</span>
            </Link>
            <Link
              href="/portal/api-keys"
              className="inline-flex items-center gap-1.5 px-3 min-h-9 text-xs font-semibold rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Key className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Universal API Key</span>
              <span className="sm:hidden">API Key</span>
            </Link>
            <Link
              href="/portal"
              className="inline-flex items-center px-3 min-h-9 text-xs font-semibold rounded-xl bg-[var(--ink-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              Client Portal
            </Link>
          </div>
        </div>

        <nav
          className="flex items-center gap-1 overflow-x-auto py-2 border-t border-[var(--border-hairline)] no-scrollbar text-xs font-medium"
          aria-label="Documentation Navigation"
        >
          {navItems.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`px-3 py-1.5 min-h-9 inline-flex items-center rounded-lg whitespace-nowrap transition-colors ${
                  isActive
                    ? "bg-[var(--accent-signal)] text-white font-semibold"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
