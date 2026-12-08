"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Building2,
  LogOut,
  LayoutDashboard,
  Receipt,
  FileText,
  Server,
  Globe,
  LifeBuoy,
  BarChart3,
  KeyRound,
  Rocket,
  Code2,
  Key,
  BookOpen,
} from "lucide-react";

interface PortalHeaderProps {
  userEmail: string;
  userRole: string;
  clientId: string;
}

const SEGREGATED_CLIENT_NAV = [
  { href: "/portal", label: "Overview", icon: LayoutDashboard },
  { href: "/portal/billing", label: "Billing", icon: Receipt },
  { href: "/portal/contracts", label: "Contracts", icon: FileText },
  { href: "/portal/infrastructure", label: "Fleet & PM2", icon: Server },
  { href: "/portal/domains", label: "Domains & SSL", icon: Globe },
  { href: "/portal/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/portal/support", label: "Support Desk", icon: LifeBuoy },
  { href: "/portal/vault", label: "Vault Secrets", icon: KeyRound },
  { href: "/portal/releases", label: "Releases", icon: Rocket },
  { href: "/portal/embeds", label: "Embed Studio", icon: Code2 },
  { href: "/portal/api-keys", label: "API Keys", icon: Key },
  { href: "/docs", label: "Documentation", icon: BookOpen },
];

export function PortalHeader({ userEmail, userRole, clientId }: PortalHeaderProps) {
  const pathname = usePathname();

  return (
    <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-xl sticky top-0 z-40">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-signal)] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4 shrink-0" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Link
                  href="/portal"
                  className="font-bold text-sm tracking-tight text-[var(--ink-primary)] hover:text-[var(--accent-signal)] transition-colors truncate"
                >
                  RapidShift Labs
                </Link>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border border-[var(--border-hairline)] shrink-0">
                  Client Portal
                </span>
              </div>
              <p className="text-[11px] font-mono text-[var(--ink-muted)] truncate">
                {clientId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 min-w-0">
            <div className="text-right hidden md:block min-w-0 max-w-[200px]">
              <div title={userEmail} className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                {userEmail}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] capitalize">{userRole}</div>
            </div>
            <button
              onClick={async () => {
                await signOut({ redirect: false }).catch(() => {});
                await fetch("/api/auth/logout?realm=client&callbackUrl=/portal/login", { method: "POST" }).catch(() => {});
                window.location.replace("/portal/login");
              }}
              className="inline-flex items-center gap-1.5 px-3 min-h-9 text-xs font-medium rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto pb-2 no-scrollbar text-xs" aria-label="Portal Header Navigation">
          {SEGREGATED_CLIENT_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/portal" ? pathname === "/portal" : pathname?.startsWith(item.href);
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
