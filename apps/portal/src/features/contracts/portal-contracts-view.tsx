"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  FileText,
  CreditCard,
  Search,
  Printer,
  Calendar,
  Check,
  Download,
  Award,
} from "lucide-react";
import { formatCurrency as kernelFormatCurrency } from "@/lib/currency";
import { calculateContractTenure, getBillingCycleLabel } from "@/lib/contract-tenure";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  StatusPill,
  ActionButton,
  FluidModal,
} from "@/components/ui/rsl-kit";

export interface ContractItem {
  id: string;
  code: string;
  title: string;
  clientId: string;
  status: "draft" | "active" | "renewed" | "expired" | "terminated";
  amountMinor: number;
  currency: string;
  billingCycle: string;
  intervalCount: number;
  anchorDay: number;
  validFrom: number;
  validTo: number;
  autoRenew: boolean;
  taxProfile: string;
  notes?: string;
  createdAt: number;
  items?: Array<{
    id: string;
    description: string;
    quantity: number;
    amountMinor: number;
  }>;
}

export interface ClientData {
  id: string;
  name: string;
  billingEmail?: string;
  currency?: string;
}

interface PortalContractsViewProps {
  client: ClientData | null;
  contracts: ContractItem[];
}

export function PortalContractsView({ client, contracts }: PortalContractsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [summaryModalContract, setSummaryModalContract] = useState<ContractItem | null>(null);
  const [now] = useState(() => Date.now());

  const formatCurrency = (minor: number, curr = "INR") => {
    return kernelFormatCurrency(minor, curr);
  };

  const getMonthlyNormalizedMinor = (c: ContractItem): number => {
    return calculateContractTenure(c, now).monthlyEquivalentMinor;
  };

  const getTenureStats = (c: ContractItem) => {
    const calc = calculateContractTenure(c, now);
    return {
      ...calc,
      remainingDays: Math.max(0, calc.daysRemaining),
      pct: calc.progressPct,
    };
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <StatusPill tone="success">Active SLA</StatusPill>;
      case "renewed":
        return <StatusPill tone="info">Renewed</StatusPill>;
      case "expired":
        return <StatusPill tone="neutral">Expired</StatusPill>;
      case "terminated":
        return <StatusPill tone="danger">Terminated</StatusPill>;
      default:
        return <StatusPill tone="warning">{status}</StatusPill>;
    }
  };

  const activeContracts = contracts.filter((c) => c.status === "active");
  const recurringCommitmentMinor = activeContracts.reduce((acc, c) => acc + c.amountMinor, 0);
  const annualizedCommitmentMinor = activeContracts.reduce((acc, c) => acc + getMonthlyNormalizedMinor(c) * 12, 0);
  const primaryCurrency = client?.currency || (contracts[0]?.currency ?? "INR");

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contracts.filter((c) => {
      if (q) {
        const matchCode = c.code.toLowerCase().includes(q);
        const matchTitle = c.title.toLowerCase().includes(q);
        const matchNotes = (c.notes || "").toLowerCase().includes(q);
        if (!matchCode && !matchTitle && !matchNotes) return false;
      }
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      return true;
    });
  }, [contracts, searchQuery, statusFilter]);

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
        <PageHeader
          title="Service Contracts & SLAs"
          subtitle={
            <span title={client?.name || "Your Organization"}>
              {client ? client.name : "Your Organization"} / Legal agreements, retainer schedules, and SLA entitlements
            </span>
          }
          actions={
            <>
              {contracts.length > 0 && (
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setSummaryModalContract(activeContracts[0] || contracts[0])}
                  data-testid="open-contract-summary-btn"
                >
                  <Printer className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                  <span>Contract summary</span>
                </ActionButton>
              )}
              <Link
                href="/portal/billing"
                className="inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-lg bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-xs font-semibold transition-colors"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Go to invoices</span>
              </Link>
            </>
          }
        />

        <MetricStrip columns={4}>
          <MetricItem
            label="Active contracts"
            value={<span data-testid="portal-active-contracts-count">{activeContracts.length}</span>}
            tone="accent"
            hint="Binding service agreements"
          />
          <MetricItem
            label="Recurring monthly retainer"
            value={
              <span data-testid="portal-monthly-commitment">
                {formatCurrency(recurringCommitmentMinor, primaryCurrency)}
              </span>
            }
            tone="neutral"
            hint="Fixed recurring allocation"
          />
          <MetricItem
            label="Annualized retainer value"
            value={formatCurrency(annualizedCommitmentMinor, primaryCurrency)}
            tone="success"
            hint="12-month normalized valuation"
          />
          <MetricItem
            label="Total agreements on file"
            value={contracts.length}
            tone="neutral"
            hint="Historical and active contracts"
          />
        </MetricStrip>

        {/* SLA & Deliverable Terms Summary */}
        <SurfacePanel
          title={
            <span className="inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-[var(--accent-signal)]" />
              <span>Enterprise SLA &amp; Deliverable Terms Guarantee</span>
            </span>
          }
          subtitle="Active retainers include priority engineering response, continuous telemetry, and guaranteed uptime."
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
              <span className="text-[11px] text-[var(--ink-muted)] block">Target uptime</span>
              <span className="font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                99.95% SLA
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
              <span className="text-[11px] text-[var(--ink-muted)] block">P1 response</span>
              <span className="font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                &lt; 15 mins
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
              <span className="text-[11px] text-[var(--ink-muted)] block">Settlement terms</span>
              <span className="font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                Net-15 days
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
              <span className="text-[11px] text-[var(--ink-muted)] block">Security &amp; IP</span>
              <span className="font-bold font-mono text-[var(--accent-signal)]">
                100% client IP
              </span>
            </div>
          </div>
        </SurfacePanel>

        {/* Search & Filter Bar */}
        <SurfacePanel>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contracts by code, title, or terms..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-xs text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                data-testid="portal-contracts-search"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {["all", "active", "renewed", "expired", "terminated"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 min-h-8 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                    statusFilter === st
                      ? "bg-[var(--accent-signal)] text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--border-hairline)]"
                  }`}
                  data-testid={`portal-contract-filter-${st}`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </SurfacePanel>

        {/* Contracts List */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Retainer Contracts ({filteredContracts.length})
          </h2>

          {filteredContracts.length === 0 ? (
            <SurfacePanel>
              <div className="py-16 text-center space-y-2.5">
                <FileText className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-60" />
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  No matching contracts found
                </p>
                <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
                  Once an engagement agreement or retainer is executed with RapidShift Labs, its terms and deliverables will appear here.
                </p>
              </div>
            </SurfacePanel>
          ) : (
            <div className="grid grid-cols-1 gap-4" data-testid="portal-contracts-list">
              {filteredContracts.map((c) => {
                const tenure = getTenureStats(c);
                return (
                  <SurfacePanel key={c.id} className="hover:border-[var(--border-strong)] transition-colors">
                    <div className="space-y-4" data-testid={`portal-contract-card-${c.id}`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center flex-wrap gap-2">
                            <span className="font-mono text-xs font-bold text-[var(--accent-signal)]">
                              {c.code}
                            </span>
                            <h3 title={c.title} className="text-sm font-bold text-[var(--ink-primary)] truncate">
                              {c.title}
                            </h3>
                            <StatusPill tone="neutral">
                              {c.billingCycle.replace(/_/g, " ")} cycle
                            </StatusPill>
                            <StatusPill tone={c.taxProfile === "gst" ? "info" : "success"}>
                              {c.taxProfile === "gst" ? "GST 18%" : "Non-GST"}
                            </StatusPill>
                          </div>
                          <p className="text-xs text-[var(--ink-secondary)]">
                            Anchor day: <span className="font-mono tabular-nums">{c.anchorDay}</span> / Tax profile: {c.taxProfile === "gst" ? "GST" : "Non-GST"}
                          </p>
                        </div>

                        <div className="flex items-center flex-wrap gap-2.5 shrink-0">
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => setSummaryModalContract(c)}
                            data-testid={`view-summary-${c.id}`}
                          >
                            <Printer className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                            <span>Summary</span>
                          </ActionButton>
                          <a
                            href={`/api/v1/portal/contracts/${c.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] hover:bg-[var(--accent-signal)] hover:text-white text-xs font-semibold border border-[var(--border-hairline)] transition-colors"
                            data-testid={`download-agreement-pdf-${c.id}`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Agreement PDF</span>
                          </a>
                          {getStatusBadge(c.status)}
                          <div className="text-right">
                            <span className="text-base font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                              {formatCurrency(c.amountMinor, c.currency)}
                            </span>
                            <span className="text-[11px] text-[var(--ink-muted)] block">
                              / {c.billingCycle}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Contract Tenure Progress Bar */}
                      <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[var(--ink-primary)] flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                            {tenure.isOneTime
                              ? `Tenure: One-time engagement (${tenure.dateRangeLabel})`
                              : `Tenure: ${tenure.tenureLabel} (${tenure.elapsedDays}d elapsed / ${tenure.remainingDays}d remaining)`}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[var(--accent-signal)]">
                            {tenure.isOneTime ? "One-time delivery" : `${tenure.pct}% completed`}
                          </span>
                        </div>
                        {!tenure.isOneTime && (
                          <div className="w-full h-2 rounded-full bg-[var(--border-hairline)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--accent-signal)] transition-[width]"
                              style={{ width: `${tenure.pct}%` }}
                            />
                          </div>
                        )}
                      </div>

                      {/* Terms & Validity */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                        <div>
                          <span className="text-[var(--ink-muted)] text-[11px] block">
                            Agreement period &amp; tenure
                          </span>
                          <span className="font-medium font-mono tabular-nums text-[var(--ink-primary)]">
                            {tenure.dateRangeLabel} ({tenure.shortTenureLabel})
                          </span>
                        </div>

                        <div>
                          <span className="text-[var(--ink-muted)] text-[11px] block">
                            Total contract value (TCV)
                          </span>
                          <span className="font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(tenure.totalContractValueMinor, c.currency)}
                            {!tenure.isOneTime && ` (${tenure.totalCycles} cycles)`}
                          </span>
                        </div>

                        <div>
                          <span className="text-[var(--ink-muted)] text-[11px] block">Next billing date</span>
                          <span className="font-medium font-mono tabular-nums text-[var(--ink-primary)]">
                            {tenure.nextBillingDateLabel}
                          </span>
                        </div>

                        <div>
                          <span className="text-[var(--ink-muted)] text-[11px] block">Billing schedule</span>
                          <span className="font-medium text-[var(--ink-primary)] capitalize">
                            {tenure.isOneTime
                              ? "One-time fixed settlement"
                              : `${getBillingCycleLabel(c.billingCycle, c.intervalCount)} (Anchor day ${c.anchorDay})`}
                          </span>
                        </div>
                      </div>

                      {/* Line Items / Deliverables */}
                      {c.items && c.items.length > 0 && (
                        <div className="pt-3 border-t border-[var(--border-hairline)]">
                          <span className="text-xs font-semibold text-[var(--ink-secondary)] block mb-2">
                            Deliverables &amp; Scope Breakdown
                          </span>
                          <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[var(--bg-subtle)]/60 text-[var(--ink-secondary)] border-b border-[var(--border-hairline)]">
                                <tr>
                                  <th className="px-3.5 py-2 font-medium">Deliverable item</th>
                                  <th className="px-3.5 py-2 font-medium text-center">Qty</th>
                                  <th className="px-3.5 py-2 font-medium text-right">Amount</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border-hairline)]">
                                {c.items.map((item) => (
                                  <tr key={item.id}>
                                    <td className="px-3.5 py-2.5 font-medium text-[var(--ink-primary)]">
                                      {item.description}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center font-mono tabular-nums text-[var(--ink-secondary)]">
                                      {item.quantity}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-medium text-[var(--ink-primary)]">
                                      {formatCurrency(item.amountMinor, c.currency)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {c.notes && (
                        <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/50 border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)]">
                          <span className="font-semibold text-[var(--ink-primary)] block mb-0.5">
                            Terms &amp; conditions
                          </span>
                          {c.notes}
                        </div>
                      )}
                    </div>
                  </SurfacePanel>
                );
              })}
            </div>
          )}
        </div>

        {/* Printable / Downloadable Contract Summary Modal */}
        <FluidModal
          open={Boolean(summaryModalContract)}
          onClose={() => setSummaryModalContract(null)}
          title={
            summaryModalContract
              ? `${summaryModalContract.title} (${summaryModalContract.code})`
              : ""
          }
          subtitle={`Commercial retainer summary prepared for ${client?.name || "Client Organization"}`}
          maxWidthClass="max-w-2xl"
          footer={
            summaryModalContract && (
              <>
                <ActionButton variant="secondary" size="sm" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print summary</span>
                </ActionButton>
                <a
                  href={`/api/v1/portal/contracts/${summaryModalContract.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-lg bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download official MSA PDF</span>
                </a>
              </>
            )
          }
        >
          {summaryModalContract && (
            <div className="space-y-5">
              {(() => {
                const summaryTenure = getTenureStats(summaryModalContract);
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
                      <span className="text-[var(--ink-secondary)] block">
                        {summaryTenure.isOneTime ? "One-time value" : "Cycle value"}
                      </span>
                      <span className="font-bold font-mono text-sm tabular-nums text-[var(--ink-primary)] mt-1 block">
                        {formatCurrency(summaryModalContract.amountMinor, summaryModalContract.currency)}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
                      <span className="text-[var(--ink-secondary)] block">Calculated tenure</span>
                      <span className="font-bold font-mono text-sm text-[var(--accent-signal)] mt-1 block">
                        {summaryTenure.tenureLabel}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)] block mt-0.5">
                        {summaryTenure.dateRangeLabel}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
                      <span className="text-[var(--ink-secondary)] block">Total value (TCV)</span>
                      <span className="font-bold font-mono tabular-nums text-sm text-emerald-600 dark:text-emerald-400 mt-1 block">
                        {formatCurrency(summaryTenure.totalContractValueMinor, summaryModalContract.currency)}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
                      <span className="text-[var(--ink-secondary)] block">Next billing</span>
                      <span className="font-bold font-mono tabular-nums text-sm text-[var(--ink-primary)] mt-1 block">
                        {summaryTenure.nextBillingDateLabel}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/30 space-y-2 text-xs">
                <h4 className="font-semibold text-[var(--ink-primary)]">
                  Included SLA &amp; Governance Entitlements
                </h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {[
                    "99.95% Infrastructure Uptime Guarantee",
                    "Dedicated Cloud Architecture & DevOps Support",
                    "Automated Security Patching & Fleet Telemetry",
                    "100% Client Ownership of Deliverable IP",
                  ].map((term) => (
                    <li key={term} className="flex items-center gap-2 text-[var(--ink-secondary)]">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{term}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </FluidModal>
      </main>
    </div>
  );
}
