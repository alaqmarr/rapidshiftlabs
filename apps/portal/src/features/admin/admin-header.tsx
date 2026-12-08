"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Shield,
  LogOut,
  LayoutDashboard,
  Users,
  FileText,
  Receipt,
  CreditCard,
  Server,
  Globe,
  LifeBuoy,
  BarChart3,
  KeyRound,
  Rocket,
  Code2,
  Settings,
  BookOpen,
} from "lucide-react";

interface AdminHeaderProps {
  userEmail: string;
  userRole: string;
}

const SEGREGATED_ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/clients", label: "Clients", icon: Users },
  { href: "/admin/contracts", label: "Contracts", icon: FileText },
  { href: "/admin/invoices", label: "Invoices", icon: Receipt },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/servers", label: "Fleet", icon: Server },
  { href: "/admin/domains", label: "Domains", icon: Globe },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/support", label: "Support", icon: LifeBuoy },
  { href: "/admin/vault", label: "Vault", icon: KeyRound },
  { href: "/admin/releases", label: "Releases", icon: Rocket },
  { href: "/admin/embeds", label: "Embeds", icon: Code2 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
  { href: "/docs", label: "Docs", icon: BookOpen },
];

export function AdminHeader({ userEmail, userRole }: AdminHeaderProps) {
  const pathname = usePathname();

  return (
    <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl sticky top-0 z-40">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-signal)] text-white flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 shrink-0" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Link
                  href="/admin"
                  className="font-bold text-sm tracking-tight text-[var(--ink-primary)] hover:text-[var(--accent-signal)] transition-colors truncate"
                >
                  RapidShift Labs
                </Link>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] shrink-0">
                  Admin Console
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)] truncate">
                Operations &amp; Billing Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 min-w-0">
            <Link
              href="/portal"
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] px-2.5 min-h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-colors"
            >
              Client Portal
            </Link>
            <div className="text-right hidden md:block min-w-0 max-w-[200px]">
              <div title={userEmail} className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                {userEmail}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] capitalize">{userRole}</div>
            </div>
            <button
              onClick={async () => {
                await signOut({ redirect: false }).catch(() => {});
                await fetch("/api/auth/logout?realm=admin&callbackUrl=/admin/login", { method: "POST" }).catch(() => {});
                window.location.replace("/admin/login");
              }}
              className="inline-flex items-center gap-1.5 px-3 min-h-9 text-xs font-medium rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto pb-2 no-scrollbar text-xs" aria-label="Admin Header Navigation">
          {SEGREGATED_ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/admin" ? pathname === "/admin" : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-8 rounded-lg whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] font-semibold"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
