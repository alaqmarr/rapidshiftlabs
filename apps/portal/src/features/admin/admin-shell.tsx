"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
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
  Settings,
  LogOut,
  ChevronRight,
  Menu,
  X,
  ExternalLink,
  BookOpen,
} from "lucide-react";
import { RapidShiftLogo } from "@/components/brand/rapidshift-logo";
import { SmartCommandPalette } from "@/components/smart/command-palette";

interface AdminShellProps {
  userEmail: string;
  userRole: string;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  category: string;
  iconColor: string;
  items: NavItem[];
}

const ROLE_BADGES: Record<string, { label: string; className: string }> = {
  owner: {
    label: "Owner",
    className: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  },
  superadmin: {
    label: "SuperAdmin",
    className: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  },
  finance: {
    label: "Finance",
    className: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  },
  ops: {
    label: "Operations",
    className: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  },
  support: {
    label: "Support",
    className: "bg-sky-500/20 text-sky-300 border-sky-500/30",
  },
};

function getFilteredNav(role: string): NavGroup[] {
  const isSuper = role === "owner" || role === "superadmin";
  const isFinance = role === "finance";
  const isOps = role === "ops";
  const isSupport = role === "support";

  return [
    {
      category: "Overview",
      iconColor: "text-blue-400",
      items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }],
    },
    {
      category: "Commercial",
      iconColor: "text-emerald-400",
      items: [
        { href: "/admin/clients", label: "Clients", icon: Users },
        ...(!isOps && !isSupport
          ? [
              { href: "/admin/contracts", label: "Contracts", icon: FileText },
              { href: "/admin/invoices", label: "Invoices", icon: Receipt },
              { href: "/admin/payments", label: "Payments", icon: CreditCard },
            ]
          : []),
      ],
    },
    ...(!isFinance
      ? [
          {
            category: "Infrastructure",
            iconColor: "text-cyan-400",
            items: [
              { href: "/admin/servers", label: "Fleet & PM2", icon: Server },
              { href: "/admin/domains", label: "Domains & SSL", icon: Globe },
              ...(!isSupport ? [{ href: "/admin/analytics", label: "Analytics", icon: BarChart3 }] : []),
            ],
          },
        ]
      : [
          {
            category: "Infrastructure",
            iconColor: "text-cyan-400",
            items: [{ href: "/admin/analytics", label: "Analytics", icon: BarChart3 }],
          },
        ]),
    {
      category: "Platform Services",
      iconColor: "text-amber-400",
      items: [
        { href: "/admin/support", label: "Support Desk", icon: LifeBuoy },
        ...(!isFinance && !isSupport
          ? [
              { href: "/admin/vault", label: "Vault", icon: Key },
              { href: "/admin/releases", label: "Releases", icon: Rocket },
              { href: "/admin/embeds", label: "Embed Studio", icon: Code2 },
            ]
          : []),
        { href: "/resources", label: "Resources", icon: BookOpen },
        ...(isSuper ? [{ href: "/admin/team", label: "Team & Staff", icon: Users }] : []),
        ...(isSuper || isFinance ? [{ href: "/admin/settings", label: "Settings", icon: Settings }] : []),
      ],
    },
  ].filter((group) => group.items.length > 0);
}

export function AdminShell({ userEmail, userRole, children }: AdminShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const segregatedNav = getFilteredNav(userRole);
  const allNavItems = segregatedNav.flatMap((g) => g.items);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut({ redirect: false }).catch(() => {});
      await fetch("/api/auth/logout?realm=admin&callbackUrl=/admin/login", {
        method: "POST",
        cache: "no-store",
      });
    } catch (err) {
      console.error("Sign out error:", err);
    } finally {
      window.location.replace("/admin/login");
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

  const currentItem = allNavItems.find((item) =>
    item.href === "/admin" ? pathname === "/admin" : pathname?.startsWith(item.href),
  );

  const renderSidebarLinks = (closeMobile?: boolean) => (
    <nav className="flex-1 overflow-y-auto scroll-contain px-3 py-4 space-y-5" aria-label="Admin Navigation">
      {segregatedNav.map((group) => (
        <div key={group.category} className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-semibold text-slate-400">
            {group.category}
          </div>
          {group.items.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/admin" ? pathname === "/admin" : pathname?.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={closeMobile ? () => setMobileMenuOpen(false) : undefined}
                className={`flex items-center gap-2.5 px-3 min-h-9 rounded-xl text-[13px] font-medium transition-colors ${
                  isActive
                    ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white font-semibold shadow-md shadow-blue-600/30"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/75"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : group.iconColor}`} />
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

      {/* Midnight Sapphire Command Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh bg-[#0b1120] text-slate-100 border-r border-slate-800/90 z-40">
        <div className="h-16 px-4 border-b border-slate-800/90 flex items-center justify-between gap-2 shrink-0">
          <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
            <RapidShiftLogo size={30} />
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="font-bold text-[15px] tracking-tight text-white">
                  RapidShift
                </span>
                <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  Labs
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-400 mt-0.5 leading-none">
                Admin Console
              </span>
            </div>
          </Link>
        </div>

        {renderSidebarLinks(false)}

        <div className="p-3 border-t border-slate-800/90 bg-slate-950/50 space-y-2.5 shrink-0 pb-safe">
          <div className="flex items-center justify-between gap-2 px-1 min-w-0">
            <div className="min-w-0">
              <div
                title={userEmail}
                data-testid="admin-email"
                className="text-xs font-semibold text-white truncate"
              >
                {userEmail}
              </div>
              <div className="mt-1">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    ROLE_BADGES[userRole]?.className || "bg-slate-800 text-slate-300 border-slate-700"
                  }`}
                >
                  {ROLE_BADGES[userRole]?.label || userRole}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="p-2 min-w-9 min-h-9 flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:text-rose-400 hover:border-rose-500/40 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              title="Sign out of Admin Console"
              data-testid="admin-sign-out"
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
                aria-controls="admin-mobile-drawer"
                className="lg:hidden min-w-10 min-h-10 flex items-center justify-center rounded-xl text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <Link href="/admin" className="lg:hidden flex items-center gap-2 min-w-0">
                <RapidShiftLogo size={26} />
                <span className="font-bold text-sm tracking-tight text-[var(--ink-primary)] truncate">
                  RapidShift
                </span>
              </Link>

              <div className="hidden lg:flex items-center gap-2 text-xs min-w-0">
                <span className="px-2 py-0.5 rounded-md bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] font-semibold">
                  Admin
                </span>
                {currentItem && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                    <span className="font-bold text-[var(--ink-primary)] truncate">
                      {currentItem.label}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <SmartCommandPalette realm="admin" />

              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/70">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                WAL Ready
              </span>

              <Link
                href="/portal"
                target="_blank"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 min-h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-blue-500/40 text-xs font-semibold text-[var(--ink-primary)] transition-colors shrink-0"
                title="Preview Client Portal"
              >
                <span>Client Portal</span>
                <ExternalLink className="w-3 h-3 text-[var(--accent-signal)] shrink-0" />
              </Link>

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
              id="admin-mobile-drawer"
              role="navigation"
              aria-label="Mobile Admin Navigation"
              className="lg:hidden border-t border-slate-800 bg-[#0b1120] text-slate-100 max-h-[calc(100dvh-4rem)] overflow-y-auto scroll-contain pb-safe"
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
              <span className="font-semibold text-[var(--ink-primary)]">RapidShift Labs Control Panel</span>
              <span>/ Self-Hosted Node</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/resources" className="hover:text-[var(--accent-signal)] transition-colors">
                Resources
              </Link>
              <Link href="/status/system" className="hover:text-[var(--accent-signal)] transition-colors">
                System Status
              </Link>
              <Link href="/embed/billing-summary" target="_blank" className="hover:text-[var(--accent-signal)] transition-colors">
                Embed Preview
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
