"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Receipt,
  FileText,
  Server,
  Globe,
  LifeBuoy,
  BarChart3,
  Key,
  Rocket,
  Code2,
  ShieldCheck,
  LogOut,
  ChevronRight,
  Menu,
  X,
  ExternalLink,
  BookOpen,
} from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";
import { SmartCommandPalette } from "@/components/smart/command-palette";

interface PortalShellProps {
  userEmail: string;
  userRole: string;
  clientId: string;
  clientName?: string;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  category: string;
  items: NavItem[];
}

const SEGREGATED_CLIENT_NAV: NavGroup[] = [
  {
    category: "Workspace",
    items: [{ href: "/portal", label: "Overview", icon: LayoutDashboard }],
  },
  {
    category: "Commercial",
    items: [
      { href: "/portal/billing", label: "Billing & Invoices", icon: Receipt },
      { href: "/portal/contracts", label: "Contracts & SLA", icon: FileText },
    ],
  },
  {
    category: "Infrastructure",
    items: [
      { href: "/portal/infrastructure", label: "Fleet & PM2", icon: Server },
      { href: "/portal/domains", label: "Domains & SSL", icon: Globe },
      { href: "/portal/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    category: "Platform Services",
    items: [
      { href: "/portal/support", label: "Support Desk", icon: LifeBuoy },
      { href: "/portal/vault", label: "Vault Secrets", icon: Key },
      { href: "/portal/releases", label: "Releases", icon: Rocket },
      { href: "/portal/embeds", label: "Embed Studio", icon: Code2 },
      { href: "/portal/api-keys", label: "API Keys & Gate", icon: ShieldCheck },
      { href: "/resources", label: "Resources", icon: BookOpen },
      { href: "/docs", label: "Docs", icon: ExternalLink },
    ],
  },
];

const ALL_CLIENT_NAV_ITEMS = SEGREGATED_CLIENT_NAV.flatMap((g) => g.items);

export function PortalShell({
  userEmail,
  userRole,
  clientId,
  clientName,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut({ redirect: false }).catch(() => {});
      await fetch("/api/auth/logout?realm=client&callbackUrl=/portal/login", {
        method: "POST",
        cache: "no-store",
      });
    } catch (err) {
      console.error("Sign out error:", err);
    } finally {
      window.location.replace("/portal/login");
    }
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const currentItem = ALL_CLIENT_NAV_ITEMS.find((item) =>
    item.href === "/portal" ? pathname === "/portal" : pathname?.startsWith(item.href),
  );

  const renderSidebarLinks = (closeMobile?: boolean) => (
    <nav className="flex-1 overflow-y-auto scroll-contain px-3 py-4 space-y-5" aria-label="Client Portal Navigation">
      {SEGREGATED_CLIENT_NAV.map((group) => (
        <div key={group.category} className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-semibold text-[var(--ink-muted)]">
            {group.category}
          </div>
          {group.items.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/portal" ? pathname === "/portal" : pathname?.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={closeMobile ? () => setMobileMenuOpen(false) : undefined}
                className={`flex items-center gap-2.5 px-2.5 min-h-9 rounded-xl text-[13px] font-medium transition-colors ${
                  isActive
                    ? "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] font-semibold border border-[var(--border-hairline)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] border border-transparent"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[var(--accent-signal)]" : "text-[var(--ink-muted)]"}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh flex bg-[var(--bg-canvas)] text-[var(--ink-primary)] antialiased">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      {/* Desktop Translucent Sticky Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 backdrop-blur-xl z-40">
        <div className="h-16 px-4 border-b border-[var(--border-hairline)] flex items-center gap-2.5 shrink-0 min-w-0">
          <Link href="/portal" className="flex items-center gap-2.5 min-w-0">
            <RapidShiftLogo size={30} />
            <div className="min-w-0">
              <div
                title={clientName || "Client Portal"}
                className="font-bold text-sm tracking-tight text-[var(--ink-primary)] leading-tight truncate"
              >
                {clientName || "Client Portal"}
              </div>
              <div className="text-[11px] font-medium text-[var(--ink-muted)] truncate">
                Client Service Layer
              </div>
            </div>
          </Link>
        </div>

        {renderSidebarLinks(false)}

        <div className="p-3 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35 space-y-2.5 shrink-0 pb-safe">
          <div className="flex items-center justify-between gap-2 px-1 min-w-0">
            <div className="min-w-0">
              <div
                title={userEmail}
                data-testid="client-email"
                className="text-xs font-semibold text-[var(--ink-primary)] truncate"
              >
                {userEmail}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] mt-0.5">
                <span data-testid="client-role">
                  {userRole === "client_admin" ? "Org Admin" : "Member"}
                </span>
                <span className="font-mono text-[10px]">{clientId.slice(0, 10)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-rose-600 hover:border-rose-300 dark:hover:border-rose-800 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              title="Sign out of Client Portal"
              data-testid="client-sign-out"
            >
              <LogOut className={`w-4 h-4 ${isSigningOut ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 pt-safe border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl">
          <div className="h-14 sm:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-expanded={mobileMenuOpen}
                aria-controls="portal-mobile-drawer"
                className="lg:hidden min-w-10 min-h-10 flex items-center justify-center rounded-xl text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <Link href="/portal" className="lg:hidden flex items-center gap-2 min-w-0">
                <RapidShiftLogo size={26} />
                <span className="font-bold text-sm tracking-tight text-[var(--ink-primary)] truncate">
                  {clientName || "Portal"}
                </span>
              </Link>

              <div className="hidden lg:flex items-center gap-2 text-xs min-w-0">
                <span className="text-[var(--ink-muted)] font-medium truncate">
                  {clientName || "Portal"}
                </span>
                {currentItem && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                    <span className="font-semibold text-[var(--ink-primary)] truncate">
                      {currentItem.label}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <SmartCommandPalette realm="client" />

              <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border border-[var(--border-hairline)]">
                Access Gate: Active
              </span>

              <button
                type="button"
                onClick={handleSignOut}
                disabled={isSigningOut}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 min-h-9 text-xs font-medium text-[var(--ink-secondary)] bg-[var(--bg-surface)] hover:text-rose-600 rounded-xl border border-[var(--border-hairline)] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                title="Sign out"
              >
                <LogOut className={`w-3.5 h-3.5 shrink-0 ${isSigningOut ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div
              id="portal-mobile-drawer"
              role="navigation"
              aria-label="Mobile Client Portal Navigation"
              className="lg:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] max-h-[calc(100dvh-4rem)] overflow-y-auto scroll-contain pb-safe"
            >
              {renderSidebarLinks(true)}
            </div>
          )}
        </header>

        <div id="main-content" tabIndex={-1} className="flex-1 flex flex-col w-full focus:outline-none">
          {children}
        </div>

        <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] py-3.5 pb-safe mt-auto">
          <div className="w-full px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--ink-secondary)]">RapidShift Client Service Layer</span>
              <span>/ Dedicated Tenant Access</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/portal/support" className="hover:text-[var(--ink-primary)] transition-colors">
                Open Ticket
              </Link>
              <Link href="/portal/embeds" className="hover:text-[var(--ink-primary)] transition-colors">
                Embed Studio
              </Link>
              <Link href="/docs" className="hover:text-[var(--ink-primary)] transition-colors">
                Docs
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
