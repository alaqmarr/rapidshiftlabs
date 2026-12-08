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
                  <span className="hidden sm:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700/70 shrink-0">
                    Developers
                  </span>
                </div>
                <span className="hidden sm:block text-[11px] font-mono text-cyan-600 dark:text-cyan-400 mt-0.5 truncate">
                  rsl.alaqmar.dev API v1.0
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              href="/resources"
              className="hidden md:inline-flex items-center gap-1.5 px-3 min-h-9 text-xs font-semibold rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-blue-500/40 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Runbooks &amp; Sandbox</span>
            </Link>
            <Link
              href="/portal/api-keys"
              className="inline-flex items-center gap-1.5 px-3 min-h-9 text-xs font-semibold rounded-xl border border-blue-500/30 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Key className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Universal API Key</span>
              <span className="sm:hidden">API Key</span>
            </Link>
            <Link
              href="/portal"
              className="inline-flex items-center px-3 min-h-9 text-xs font-semibold rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-sm shadow-blue-600/25 hover:from-blue-400 hover:to-blue-500 transition-colors whitespace-nowrap"
            >
              Client Portal
            </Link>
          </div>
        </div>

        <nav
          className="flex items-center gap-1 overflow-x-auto py-2 border-t border-[var(--border-hairline)] no-scrollbar text-xs font-semibold"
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
                    ? "bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-sm shadow-blue-600/25"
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
