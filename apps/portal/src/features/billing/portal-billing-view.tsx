"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  CreditCard,
  Receipt,
  Download,
  ShieldAlert,
  ShieldCheck,
  Landmark,
  Search,
  Eye,
  Copy,
  Check,
} from "lucide-react";
import { formatCurrency as kernelFormatCurrency } from "@/lib/currency";
import { calculateContractTenure, getBillingCycleLabel } from "@/lib/contract-tenure";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  DataTableShell,
  StatusPill,
  ActionButton,
  FluidModal,
} from "@/components/ui/rsl-kit";

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  billingMode: "gst" | "non_gst";
  status: "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "void";
  issueDate: number;
  dueDate: number;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  currency: string;
  createdAt: number;
}

export interface PaymentItem {
  id: string;
  invoiceId: string;
  amountMinor: number;
  method: string;
  paymentDate: number;
  reference?: string;
  notes?: string;
}

export interface BillingSummary {
  totalBilledMinor: number;
  totalPaidMinor: number;
  outstandingMinor: number;
  overdueCount: number;
  activeInvoicesCount: number;
}

export interface ClientData {
  id: string;
  name: string;
  billingEmail?: string;
  currency?: string;
}

export interface ActiveContractInfo {
  id: string;
  code: string;
  title: string;
  status: string;
  billingCycle: string;
  intervalCount?: number;
  anchorDay?: number;
  validFrom: number;
  validTo: number;
  amountMinor: number;
  currency?: string;
}

interface PortalBillingViewProps {
  client: ClientData | null;
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  summary: BillingSummary;
  nextDueInvoice: InvoiceItem | null;
  activeContract?: ActiveContractInfo | null;
}

export function PortalBillingView({
  client,
  invoices,
  payments,
  summary,
  nextDueInvoice,
  activeContract,
}: PortalBillingViewProps) {
  const [activeTab, setActiveTab] = useState<"invoices" | "payments">("invoices");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<"all" | "unpaid" | "paid">("all");
  const [selectedInvoiceModal, setSelectedInvoiceModal] = useState<InvoiceItem | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  const contractTenure = useMemo(
    () => (activeContract ? calculateContractTenure(activeContract, now) : null),
    [activeContract, now]
  );

  const formatCurrency = (minor: number, curr?: string) => {
    return kernelFormatCurrency(minor, curr || client?.currency || "INR");
  };

  const formatDate = (ms: number | string | undefined) => {
    if (!ms) return "—";
    const d = new Date(ms);
    if (isNaN(d.getTime())) return "—";
    const day = String(d.getDate()).padStart(2, "0");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const handleCopy = (label: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const getTaxBreakdown = (inv: InvoiceItem) => {
    if (inv.billingMode === "gst") {
      const subtotalMinor = Math.round(inv.totalMinor / 1.18);
      const gstMinor = Math.max(0, inv.totalMinor - subtotalMinor);
      return { subtotalMinor, gstMinor, isGst: true };
    }
    return { subtotalMinor: inv.totalMinor, gstMinor: 0, isGst: false };
  };

  const entitlementGate = useMemo(() => {
    const overdueInvoices = invoices.filter(
      (i) => i.status === "overdue" || (i.balanceMinor > 0 && i.dueDate < now && i.status !== "draft" && i.status !== "void")
    );

    if (overdueInvoices.length === 0) {
      return {
        tier: "Active" as const,
        tone: "success" as const,
        bannerClass: "border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20",
        headline: "All Services Operational — Entitlement Pass Active",
        subtext: "Your Ed25519 access pass and production fleet endpoints are operating with zero restrictions.",
        countdownText: "0 days overdue — Full SLA access",
      };
    }

    const earliestDue = Math.min(...overdueInvoices.map((i) => i.dueDate));
    const daysOverdue = Math.max(1, Math.floor((now - earliestDue) / 86400000));

    if (daysOverdue <= 3) {
      const graceRemaining = Math.max(0, 3 - daysOverdue);
      return {
        tier: "Grace Period" as const,
        tone: "warning" as const,
        bannerClass: "border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20",
        headline: `Payment Overdue (${daysOverdue}d) — Grace Period Active`,
        subtext: "Your services remain online during the 72-hour grace window. Please settle outstanding invoices to prevent route restrictions.",
        countdownText: `${graceRemaining} day(s) remaining before restricted mode`,
      };
    }

    if (daysOverdue <= 7) {
      const blockRemaining = Math.max(0, 7 - daysOverdue);
      return {
        tier: "Restricted" as const,
        tone: "warning" as const,
        bannerClass: "border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20",
        headline: `Account in Restricted Mode (${daysOverdue}d Overdue)`,
        subtext: "Administrative and non-essential routes (/admin, /api/admin) are currently throttled. Remit balance to restore full access.",
        countdownText: `${blockRemaining} day(s) until full access gate lockout`,
      };
    }

    return {
      tier: "Blocked" as const,
      tone: "danger" as const,
      bannerClass: "border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20",
      headline: `Access Gate Blocked (${daysOverdue}d Overdue)`,
      subtext: "API Access Gate pass issuance is suspended due to an overdue balance exceeding 7 days. Settle immediately to re-enable services.",
      countdownText: `Suspended (${daysOverdue} days past due)`,
    };
  }, [invoices, now]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (q && !inv.invoiceNumber.toLowerCase().includes(q) && !inv.status.toLowerCase().includes(q)) {
        return false;
      }
      if (invoiceStatusFilter === "unpaid") {
        return inv.balanceMinor > 0 && inv.status !== "void";
      }
      if (invoiceStatusFilter === "paid") {
        return inv.status === "paid" || inv.balanceMinor === 0;
      }
      return true;
    });
  }, [invoices, invoiceSearch, invoiceStatusFilter]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "paid":
        return <StatusPill tone="success">Paid</StatusPill>;
      case "partially_paid":
        return <StatusPill tone="info">Partial</StatusPill>;
      case "overdue":
        return <StatusPill tone="danger">Overdue</StatusPill>;
      case "issued":
        return <StatusPill tone="info">Awaiting payment</StatusPill>;
      default:
        return <StatusPill tone="neutral">{status}</StatusPill>;
    }
  };

  const getDueCountdown = (dueDateMs: number) => {
    const diffDays = Math.ceil((dueDateMs - now) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return { text: `Overdue by ${Math.abs(diffDays)} days`, isOverdue: true };
    }
    if (diffDays === 0) {
      return { text: "Due today", isOverdue: false };
    }
    return { text: `Due in ${diffDays} days`, isOverdue: false };
  };

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] font-sans flex flex-col">
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
        <PageHeader
          title="Billing & Invoices"
          subtitle={
            <span title={client?.name || "Your Organization"}>
              {client ? client.name : "Your Organization"} / Financial statements, payments &amp; GST tax receipts
            </span>
          }
          actions={
            <Link
              href="/portal/contracts"
              className="inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] transition-colors"
            >
              <span>View service contracts</span>
            </Link>
          }
        />

        {/* Live Access Gate & Entitlement Status Banner */}
        <div
          className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${entitlementGate.bannerClass}`}
          data-testid="portal-entitlement-banner"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <StatusPill tone={entitlementGate.tone} className="font-mono">
                <span data-testid="portal-entitlement-tier" className="inline-flex items-center gap-1">
                  {entitlementGate.tier === "Active" ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  )}
                  <span>Access Gate: {entitlementGate.tier}</span>
                </span>
              </StatusPill>
              <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                {entitlementGate.headline}
              </h2>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {entitlementGate.subtext}
            </p>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <span className="text-[11px] font-medium text-[var(--ink-muted)] block">
              Gate enforcement countdown
            </span>
            <span className="text-xs font-bold font-mono tabular-nums text-[var(--ink-primary)]">
              {entitlementGate.countdownText}
            </span>
          </div>
        </div>

        <MetricStrip columns={4}>
          <MetricItem
            label="Outstanding balance"
            value={
              <span data-testid="portal-outstanding-balance">
                {formatCurrency(summary.outstandingMinor)}
              </span>
            }
            tone={summary.outstandingMinor > 0 ? "warning" : "neutral"}
            hint={
              summary.outstandingMinor > 0
                ? `${summary.activeInvoicesCount} unpaid invoice(s)`
                : "All accounts settled"
            }
          />

          <MetricItem
            label={nextDueInvoice ? "Next due date" : "Next scheduled billing"}
            value={
              <span data-testid="portal-next-due-date">
                {nextDueInvoice
                  ? formatDate(nextDueInvoice.dueDate)
                  : contractTenure
                    ? contractTenure.nextBillingDateLabel
                    : "No dues"}
              </span>
            }
            tone="neutral"
            hint={
              nextDueInvoice ? (
                <span className={getDueCountdown(nextDueInvoice.dueDate).isOverdue ? "text-rose-600 dark:text-rose-400 font-semibold" : ""}>
                  {getDueCountdown(nextDueInvoice.dueDate).text} ({nextDueInvoice.invoiceNumber})
                </span>
              ) : contractTenure ? (
                <span>
                  Tenure: {contractTenure.shortTenureLabel} ({contractTenure.remainingLabel})
                </span>
              ) : (
                "No open scheduled invoices"
              )
            }
          />

          <MetricItem
            label="Total paid to date"
            value={
              <span data-testid="portal-total-paid">
                {formatCurrency(summary.totalPaidMinor)}
              </span>
            }
            tone="success"
            hint={`${payments.length} verified remittances`}
          />

          <MetricItem
            label="Cumulative billed"
            value={
              <span data-testid="portal-total-billed">
                {formatCurrency(summary.totalBilledMinor)}
              </span>
            }
            tone="neutral"
            hint="Lifetime statement total"
          />
        </MetricStrip>

        {/* Active Contract & Calculated Tenure Bar */}
        {activeContract && contractTenure && (
          <SurfacePanel>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border border-[var(--border-hairline)]">
                    {activeContract.code}
                  </span>
                  <h3 title={activeContract.title} className="text-xs font-bold text-[var(--ink-primary)] truncate">
                    {activeContract.title}
                  </h3>
                  <StatusPill tone="success">{contractTenure.tenureLabel}</StatusPill>
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Agreement period:{" "}
                  <strong className="font-mono tabular-nums text-[var(--ink-primary)]">
                    {contractTenure.dateRangeLabel}
                  </strong>{" "}
                  /{" "}
                  {contractTenure.isOneTime
                    ? "One-time engagement"
                    : `${getBillingCycleLabel(activeContract.billingCycle, activeContract.intervalCount)} (${contractTenure.remainingLabel})`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-6 text-xs font-mono tabular-nums shrink-0">
                <div>
                  <span className="text-[11px] font-sans text-[var(--ink-muted)] block">
                    {contractTenure.isOneTime ? "Engagement fee" : "Cycle retainer"}
                  </span>
                  <span className="font-bold text-[var(--ink-primary)]">
                    {formatCurrency(activeContract.amountMinor, activeContract.currency)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-sans text-[var(--ink-muted)] block">
                    Total contract value (TCV)
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(contractTenure.totalContractValueMinor, activeContract.currency)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-sans text-[var(--ink-muted)] block">
                    Next billing date
                  </span>
                  <span className="font-bold text-[var(--accent-signal)]">
                    {contractTenure.nextBillingDateLabel}
                  </span>
                </div>
              </div>
            </div>
          </SurfacePanel>
        )}

        {/* Remittance & Bank Settlement Details */}
        <SurfacePanel
          title={
            <span className="inline-flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[var(--accent-signal)]" />
              <span>Direct Remittance Account Details</span>
            </span>
          }
          subtitle="Reference your Invoice Number when sending NEFT/RTGS, SWIFT, or UPI settlements."
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono tabular-nums">
            <div>
              <span className="text-[11px] font-sans text-[var(--ink-muted)] block">Bank</span>
              <span className="font-semibold text-[var(--ink-primary)]">HDFC Bank</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[var(--ink-muted)] block">Account number</span>
              <span className="font-semibold text-[var(--ink-primary)]">50200088912345</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[var(--ink-muted)] block">IFSC code</span>
              <span className="font-semibold text-[var(--ink-primary)]">HDFC0001234</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-[var(--ink-muted)] block">UPI ID</span>
              <span className="font-semibold text-[var(--accent-signal)]">rapidshift@hdfcbank</span>
            </div>
          </div>
        </SurfacePanel>

        {/* Data Table with Tabs & Controls */}
        <DataTableShell
          toolbar={
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
              <div
                role="tablist"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "invoices"}
                  onClick={() => setActiveTab("invoices")}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-8 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    activeTab === "invoices"
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                  }`}
                  data-testid="portal-tab-invoices"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Tax Invoices</span>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                    {invoices.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "payments"}
                  onClick={() => setActiveTab("payments")}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-8 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    activeTab === "payments"
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                  }`}
                  data-testid="portal-tab-payments"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Payment History</span>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                    {payments.length}
                  </span>
                </button>
              </div>

              {activeTab === "invoices" && (
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={invoiceSearch}
                      onChange={(e) => setInvoiceSearch(e.target.value)}
                      placeholder="Search invoice #..."
                      className="pl-8 pr-3 py-1.5 min-h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-xs text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
                      data-testid="portal-invoice-search"
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    {[
                      { key: "all", label: "All" },
                      { key: "unpaid", label: "Unpaid / Due" },
                      { key: "paid", label: "Paid" },
                    ].map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setInvoiceStatusFilter(f.key as typeof invoiceStatusFilter)}
                        className={`px-2.5 min-h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          invoiceStatusFilter === f.key
                            ? "bg-[var(--accent-signal)] text-white"
                            : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--border-hairline)]"
                        }`}
                        data-testid={`portal-invoice-filter-${f.key}`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          }
          isEmpty={
            (activeTab === "invoices" && filteredInvoices.length === 0) ||
            (activeTab === "payments" && payments.length === 0)
          }
          emptyState={
            activeTab === "invoices" ? (
              <div className="py-16 text-center space-y-2.5">
                <Receipt className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-60" />
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  No invoices match your filter
                </p>
                <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
                  Invoices will appear here once your recurring billing period generates or an engineer creates an ad-hoc invoice.
                </p>
              </div>
            ) : (
              <div className="py-16 text-center space-y-2.5">
                <CreditCard className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-60" />
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  No payments recorded yet
                </p>
                <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
                  Once incoming wire transfers or UPI settlements are recorded, they will appear here with full transaction receipts.
                </p>
              </div>
            )
          }
        >
          {activeTab === "invoices" ? (
            <table className="w-full text-left text-xs" data-testid="portal-invoices-table">
              <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-3 font-medium">Invoice #</th>
                  <th className="px-4 py-3 font-medium">Issue date</th>
                  <th className="px-4 py-3 font-medium">Due date</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Tax breakdown</th>
                  <th className="px-4 py-3 font-medium text-right">Total</th>
                  <th className="px-4 py-3 font-medium text-right">Balance due</th>
                  <th className="px-4 py-3 font-medium text-center">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filteredInvoices.map((inv) => {
                  const tax = getTaxBreakdown(inv);
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => setSelectedInvoiceModal(inv)}
                      className="hover:bg-[var(--bg-subtle)]/40 transition-colors cursor-pointer"
                      data-testid={`portal-invoice-row-${inv.id}`}
                    >
                      <td className="px-4 py-3.5 font-mono tabular-nums font-semibold text-[var(--ink-primary)]">
                        <div>{inv.invoiceNumber}</div>
                        <span className="text-[11px] font-sans font-normal text-[var(--ink-muted)]">
                          {inv.billingMode === "gst" ? "GST 18%" : "Non-GST"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[var(--ink-secondary)] font-mono tabular-nums">
                        {formatDate(inv.issueDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-[var(--ink-secondary)] font-mono tabular-nums">
                        {formatDate(inv.dueDate)}
                      </td>
                      <td className="px-4 py-3.5">{getStatusBadge(inv.status)}</td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[var(--ink-secondary)]">
                        {tax.isGst ? (
                          <span>
                            {formatCurrency(tax.subtotalMinor, inv.currency)} +{" "}
                            <span className="text-[var(--accent-signal)]">
                              {formatCurrency(tax.gstMinor, inv.currency)} GST
                            </span>
                          </span>
                        ) : (
                          <span>{formatCurrency(tax.subtotalMinor, inv.currency)} (0% tax)</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-[var(--ink-primary)]">
                        {formatCurrency(inv.totalMinor, inv.currency)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-mono tabular-nums font-semibold ${
                          inv.balanceMinor > 0
                            ? "text-[var(--accent-signal)]"
                            : "text-[var(--ink-muted)]"
                        }`}
                      >
                        {formatCurrency(inv.balanceMinor, inv.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceModal(inv)}
                            className="inline-flex items-center gap-1 px-2.5 min-h-8 rounded-lg text-[11px] font-semibold bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border border-[var(--border-hairline)] hover:bg-[var(--accent-signal)] hover:text-white transition-colors cursor-pointer"
                            data-testid={`inspect-portal-invoice-${inv.id}`}
                          >
                            <Eye className="w-3 h-3" />
                            <span>Details</span>
                          </button>
                          <a
                            href={`/api/v1/billing/invoices/${inv.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 min-h-8 rounded-lg text-[11px] font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)] text-[var(--ink-primary)] border border-[var(--border-hairline)] transition-colors"
                            data-testid={`download-pdf-${inv.id}`}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs" data-testid="portal-payments-table">
              <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-3 font-medium">Receipt / ID</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Method</th>
                  <th className="px-4 py-3 font-medium">Transaction / UTR reference</th>
                  <th className="px-4 py-3 font-medium text-right">Amount paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {payments.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[var(--bg-subtle)]/40 transition-colors"
                    data-testid={`portal-payment-row-${p.id}`}
                  >
                    <td title={p.id} className="px-4 py-3.5 font-mono text-[11px] text-[var(--ink-muted)]">
                      {p.id.slice(0, 16)}...
                    </td>
                    <td className="px-4 py-3.5 text-[var(--ink-secondary)] font-mono tabular-nums">
                      {formatDate(p.paymentDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill tone="neutral">{p.method}</StatusPill>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-[var(--ink-primary)]">
                      {p.reference || <span className="text-[var(--ink-muted)] italic">None</span>}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(p.amountMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </DataTableShell>

        {/* Interactive Invoice Breakdown Modal */}
        <FluidModal
          open={Boolean(selectedInvoiceModal)}
          onClose={() => setSelectedInvoiceModal(null)}
          title={selectedInvoiceModal ? selectedInvoiceModal.invoiceNumber : ""}
          subtitle={
            selectedInvoiceModal
              ? `Issued: ${formatDate(selectedInvoiceModal.issueDate)} / Due: ${formatDate(selectedInvoiceModal.dueDate)}`
              : undefined
          }
          maxWidthClass="max-w-lg"
          footer={
            selectedInvoiceModal && (
              <>
                <ActionButton variant="ghost" size="sm" onClick={() => setSelectedInvoiceModal(null)}>
                  Close
                </ActionButton>
                <a
                  href={`/api/v1/billing/invoices/${selectedInvoiceModal.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-lg bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download official PDF</span>
                </a>
              </>
            )
          }
        >
          {selectedInvoiceModal && (
            <div className="space-y-4">
              {(() => {
                const tax = getTaxBreakdown(selectedInvoiceModal);
                return (
                  <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 space-y-2.5 text-xs font-mono tabular-nums">
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <span className="font-sans">Taxable subtotal</span>
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {formatCurrency(tax.subtotalMinor, selectedInvoiceModal.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[var(--ink-secondary)]">
                      <span className="font-sans">
                        {tax.isGst ? "GST tax (18%)" : "Tax (Bill of Supply 0%)"}
                      </span>
                      <span className="font-semibold text-[var(--accent-signal)]">
                        + {formatCurrency(tax.gstMinor, selectedInvoiceModal.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-[var(--border-hairline)] pt-2 font-bold text-[var(--ink-primary)]">
                      <span className="font-sans">Total invoice amount</span>
                      <span>{formatCurrency(selectedInvoiceModal.totalMinor, selectedInvoiceModal.currency)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span className="font-sans">Amount paid</span>
                      <span>- {formatCurrency(selectedInvoiceModal.paidMinor, selectedInvoiceModal.currency)}</span>
                    </div>
                    <div className="flex justify-between border-t border-[var(--border-hairline)] pt-2 text-sm font-bold text-amber-600 dark:text-amber-400">
                      <span className="font-sans">Remaining balance due</span>
                      <span>{formatCurrency(selectedInvoiceModal.balanceMinor, selectedInvoiceModal.currency)}</span>
                    </div>
                  </div>
                );
              })()}

              <div className="p-4 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] space-y-2.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-[var(--accent-signal)]">
                  <Landmark className="w-4 h-4" />
                  <span>Instant Settlement Instructions</span>
                </div>
                <p className="text-[var(--ink-secondary)]">
                  Include <strong className="font-mono text-[var(--ink-primary)]">{selectedInvoiceModal.invoiceNumber}</strong> in your transfer remarks for automated reconciliation:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono tabular-nums">
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div>
                      <span className="text-[10px] font-sans text-[var(--ink-muted)] block">HDFC A/C Number</span>
                      <span className="font-bold text-[var(--ink-primary)]">50200088912345</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy("acct", "50200088912345")}
                      className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--accent-signal)] cursor-pointer"
                      title="Copy account number"
                    >
                      {copiedField === "acct" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500 rsl-check-draw" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div>
                      <span className="text-[10px] font-sans text-[var(--ink-muted)] block">Corporate UPI VPA</span>
                      <span className="font-bold text-[var(--accent-signal)]">rapidshift@hdfcbank</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy("upi", "rapidshift@hdfcbank")}
                      className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--accent-signal)] cursor-pointer"
                      title="Copy UPI ID"
                    >
                      {copiedField === "upi" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500 rsl-check-draw" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </FluidModal>
      </main>
    </div>
  );
}
