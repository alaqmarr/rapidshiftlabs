"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import {
  CreditCard,
  Plus,
  Receipt,
  CheckCircle2,
  FileCheck,
  Search,
  Download,
  ArrowUpDown,
  Eye,
  Printer,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  DataTableShell,
  StatusPill,
  ActionButton,
  FluidModal,
  type StatusTone,
} from "@/components/ui/rsl-kit";
import { formatDate, formatCurrency } from "@/lib/format";

export interface PaymentItem {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  amountMinor: number;
  method: string;
  paymentDate: number;
  reference?: string;
  notes?: string;
  recordedBy?: string;
  createdAt: number;
}

export interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  clientName: string;
  balanceMinor: number;
  totalMinor: number;
  status: string;
}

interface PaymentManagerProps {
  initialPayments: PaymentItem[];
  invoices: InvoiceOption[];
}

export function PaymentManager({ initialPayments, invoices: initialInvoiceOptions }: PaymentManagerProps) {
  const { showSuccess, showError } = useAlert();
  const [payments, setPayments] = useState<PaymentItem[]>(initialPayments);
  const [invoices, setInvoices] = useState<InvoiceOption[]>(initialInvoiceOptions);
  const [methodFilter, setMethodFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"date_desc" | "date_asc" | "amount_desc" | "amount_asc">("date_desc");
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentItem | null>(null);

  // Record Payment Modal
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentForm, setPaymentForm] = useState(() => ({
    invoiceId: initialInvoiceOptions[0]?.id || "",
    amountMajor: initialInvoiceOptions[0] ? (initialInvoiceOptions[0].balanceMinor / 100).toFixed(2) : "",
    method: "upi",
    reference: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    notes: "",
  }));

  const showToast = (message: string, type: "success" | "error" = "success") => {
    if (type === "error") {
      sileo.error({ title: message });
    } else {
      sileo.success({ title: message });
    }
  };

  const refreshPayments = async () => {
    try {
      const [payRes, invRes] = await Promise.all([
        fetch("/api/v1/admin/payments"),
        fetch("/api/v1/admin/invoices"),
      ]);
      const payData = (await payRes.json()) as { items?: PaymentItem[] };
      const invData = (await invRes.json()) as { items?: Array<InvoiceOption & { clientName: string }> };

      if (payData.items) setPayments(payData.items);
      if (invData.items) {
        const eligible = invData.items
          .filter((i) => i.status === "issued" || i.status === "partially_paid" || i.status === "overdue")
          .map((i) => ({
            id: i.id,
            invoiceNumber: i.invoiceNumber,
            clientName: i.clientName,
            balanceMinor: i.balanceMinor,
            totalMinor: i.totalMinor,
            status: i.status,
          }));
        setInvoices(eligible);
      }
    } catch (err) {
      console.error("Failed to refresh payments:", err);
    }
  };

  const handleInvoiceChange = (invId: string) => {
    const inv = invoices.find((i) => i.id === invId);
    setPaymentForm((prev) => ({
      ...prev,
      invoiceId: invId,
      amountMajor: inv ? (inv.balanceMinor / 100).toFixed(2) : "",
    }));
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentForm.invoiceId) {
      showError("Invoice Required", "Please select an invoice to record payment against.");
      return;
    }

    const amountMinor = Math.round(Number(paymentForm.amountMajor) * 100);
    if (!amountMinor || amountMinor <= 0) {
      showError("Invalid Amount", "Please enter a valid payment amount greater than zero.");
      return;
    }

    try {
      setSubmitting(true);
      const targetInvoice = invoices.find((i) => i.id === paymentForm.invoiceId);
      const res = await fetch("/api/v1/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: paymentForm.invoiceId,
          amountMinor,
          method: paymentForm.method,
          reference: paymentForm.reference || undefined,
          notes: paymentForm.notes || undefined,
          paymentDate: paymentForm.paymentDate,
        }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Failed to record payment");
      }

      showSuccess(
        "Settlement Recorded Successfully",
        `Payment of ${formatCurrency(amountMinor, (targetInvoice as { currency?: string })?.currency || "INR")} was successfully recorded and credited against ${targetInvoice?.invoiceNumber || "Invoice"}.`,
        [
          { label: "Invoice Number", value: targetInvoice?.invoiceNumber || "Invoice" },
          { label: "Client", value: targetInvoice?.clientName || "Client" },
          { label: "Amount Settled", value: formatCurrency(amountMinor, (targetInvoice as { currency?: string })?.currency || "INR") },
          { label: "Payment Mode", value: paymentForm.method.toUpperCase() },
          ...(paymentForm.reference ? [{ label: "UTR / Reference", value: paymentForm.reference, copyable: true }] : []),
          { label: "Payment Date", value: paymentForm.paymentDate },
        ]
      );
      setShowModal(false);
      setPaymentForm({
        invoiceId: invoices[0]?.id || "",
        amountMajor: invoices[0] ? (invoices[0].balanceMinor / 100).toFixed(2) : "",
        method: "upi",
        reference: "",
        paymentDate: new Date().toISOString().slice(0, 10),
        notes: "",
      });
      await refreshPayments();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record payment";
      showError("Payment Recording Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Collection Velocity & Method Breakdown Metrics
  const totalCollectedMinor = payments.reduce((acc, p) => acc + p.amountMinor, 0);
  const upiPayments = payments.filter((p) => p.method.toLowerCase() === "upi");
  const bankPayments = payments.filter((p) => ["neft", "rtgs", "bank_transfer"].includes(p.method.toLowerCase()));
  const cardPayments = payments.filter((p) => p.method.toLowerCase() === "card");
  const upiCount = upiPayments.length;
  const bankCount = bankPayments.length;

  const avgPaymentMinor = payments.length > 0 ? Math.round(totalCollectedMinor / payments.length) : 0;

  const thisMonthCollectionsMinor = useMemo(() => {
    const nowDate = new Date();
    const curYear = nowDate.getFullYear();
    const curMonth = nowDate.getMonth();
    return payments
      .filter((p) => {
        const d = new Date(p.paymentDate);
        return d.getFullYear() === curYear && d.getMonth() === curMonth;
      })
      .reduce((acc, p) => acc + p.amountMinor, 0);
  }, [payments]);

  const methodBreakdown = useMemo(() => {
    const upiMinor = upiPayments.reduce((acc, p) => acc + p.amountMinor, 0);
    const bankMinor = bankPayments.reduce((acc, p) => acc + p.amountMinor, 0);
    const cardMinor = cardPayments.reduce((acc, p) => acc + p.amountMinor, 0);
    const otherMinor = Math.max(0, totalCollectedMinor - upiMinor - bankMinor - cardMinor);
    return { upiMinor, bankMinor, cardMinor, otherMinor };
  }, [upiPayments, bankPayments, cardPayments, totalCollectedMinor]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = payments.filter((p) => {
      if (methodFilter !== "all" && p.method.toLowerCase() !== methodFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        const matchRef = (p.reference || "").toLowerCase().includes(q);
        const matchInv = p.invoiceNumber.toLowerCase().includes(q);
        const matchClient = p.clientName.toLowerCase().includes(q);
        const matchId = p.id.toLowerCase().includes(q);
        if (!matchRef && !matchInv && !matchClient && !matchId) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "date_asc") return (a.paymentDate || 0) - (b.paymentDate || 0);
      if (sortBy === "amount_desc") return b.amountMinor - a.amountMinor;
      if (sortBy === "amount_asc") return a.amountMinor - b.amountMinor;
      return (b.paymentDate || 0) - (a.paymentDate || 0);
    });
  }, [payments, methodFilter, searchQuery, sortBy]);

  const handleExportReconciliationCsv = () => {
    const headers = [
      "Receipt ID",
      "Payment Date",
      "Client Name",
      "Invoice Number",
      "Method",
      "UTR / Reference",
      "Amount (INR)",
      "Recorded By",
      "Notes",
    ];
    const rows = filteredPayments.map((p) =>
      [
        p.id,
        formatDate(p.paymentDate),
        `"${p.clientName.replace(/"/g, '""')}"`,
        p.invoiceNumber,
        p.method.toUpperCase(),
        `"${(p.reference || "").replace(/"/g, '""')}"`,
        (p.amountMinor / 100).toFixed(2),
        p.recordedBy || "admin",
        `"${(p.notes || "").replace(/"/g, '""')}"`,
      ].join(",")
    );

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rsl-payments-reconciliation-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredPayments.length} payment receipt(s) for reconciliation`);
  };

  const getMethodTone = (m: string): StatusTone => {
    switch (m.toLowerCase()) {
      case "upi":
        return "info";
      case "neft":
      case "rtgs":
      case "bank_transfer":
        return "success";
      case "card":
        return "warning";
      default:
        return "neutral";
    }
  };

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <main className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
        <PageHeader
          title="Payment Ledger & Reconciliation"
          subtitle="Collection velocity, UTR reference audit trail, and accounting reconciliation exports."
          actions={
            <>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleExportReconciliationCsv}
                data-testid="export-payments-csv-btn"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Reconciliation CSV</span>
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => setShowModal(true)}
                data-testid="record-payment-btn"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Record Payment</span>
              </ActionButton>
            </>
          }
        />

        {/* Collection Velocity & Method Breakdown Strips */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <MetricStrip columns={4} className="xl:col-span-8">
            <MetricItem
              label="Total Collections"
              value={
                <span data-testid="metric-total-collections">
                  {formatCurrency(totalCollectedMinor)}
                </span>
              }
              hint="Cumulative incoming cash flow"
            />
            <MetricItem
              label="This Month Velocity"
              value={formatCurrency(thisMonthCollectionsMinor)}
              hint="Current calendar month inflow"
              tone="success"
            />
            <MetricItem
              label="Average Ticket Size"
              value={formatCurrency(avgPaymentMinor)}
              hint="Mean settlement per receipt"
            />
            <MetricItem
              label="Recorded Transactions"
              value={<span data-testid="metric-total-tx">{payments.length}</span>}
              hint="Verified receipts logged"
              tone="accent"
            />
          </MetricStrip>

          <MetricStrip columns={2} className="xl:col-span-4">
            <MetricItem
              label="UPI Collections"
              value={<span data-testid="metric-upi-count">{upiCount} tx</span>}
              hint={`${formatCurrency(methodBreakdown.upiMinor)} via VPA`}
            />
            <MetricItem
              label="NEFT / RTGS Wire"
              value={<span data-testid="metric-bank-count">{bankCount} tx</span>}
              hint={`${formatCurrency(methodBreakdown.bankMinor)} via Wire`}
            />
          </MetricStrip>
        </div>

        {/* Ledger Table & Filter Toolbar */}
        <DataTableShell
          isEmpty={filteredPayments.length === 0}
          toolbar={
            <div className="w-full space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md min-w-0">
                  <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by UTR reference, invoice number, or client..."
                    className="w-full pl-9 pr-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="payments-search-input"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <ArrowUpDown className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="px-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="payments-sort-select"
                  >
                    <option value="date_desc">Sort: Newest Date First</option>
                    <option value="date_asc">Sort: Oldest Date First</option>
                    <option value="amount_desc">Sort: Amount (High to Low)</option>
                    <option value="amount_asc">Sort: Amount (Low to High)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--border-hairline)]">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">
                    Method:
                  </span>
                  <div
                    role="tablist"
                    className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
                  >
                    {["all", "upi", "neft", "rtgs", "card", "bank_transfer"].map((m) => {
                      const active = methodFilter === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setMethodFilter(m)}
                          className={`inline-flex items-center px-2.5 min-h-7 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                            active
                              ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                              : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                          }`}
                          data-testid={`filter-method-${m}`}
                        >
                          {m === "all" ? "All Methods" : m.replace("_", " ").toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                  Showing{" "}
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {filteredPayments.length}
                  </span>{" "}
                  of {payments.length} transactions
                </div>
              </div>
            </div>
          }
          emptyState={
            <div className="py-16 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--ink-muted)]">
                <CreditCard className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                No payment transactions match these filters
              </p>
              <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto leading-relaxed">
                Adjust your search or method filter, or record a new settlement against an active invoice.
              </p>
            </div>
          }
        >
          <table className="w-full text-left text-xs border-collapse" data-testid="payments-table">
            <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)] font-medium">
              <tr>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Receipt ID</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Payment Date</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Client</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Invoice</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Method</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Reference / UTR</th>
                <th className="px-4 py-3 font-medium text-right whitespace-nowrap">Amount</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Recorded By</th>
                <th className="px-4 py-3 font-medium text-right whitespace-nowrap">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredPayments.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => setSelectedReceipt(p)}
                  className="hover:bg-[var(--bg-subtle)]/45 transition-colors cursor-pointer"
                  data-testid={`payment-row-${p.id}`}
                >
                  <td
                    className="px-4 py-3.5 font-mono text-[11px] text-[var(--ink-muted)] tabular-nums max-w-[140px] truncate"
                    title={p.id}
                  >
                    {p.id}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap font-mono tabular-nums text-[var(--ink-secondary)]">
                    {formatDate(p.paymentDate)}
                  </td>
                  <td
                    className="px-4 py-3.5 font-medium text-[var(--ink-primary)] max-w-[200px] truncate"
                    title={p.clientName}
                  >
                    {p.clientName}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <Link
                      href="/admin/invoices"
                      className="font-mono text-[11px] text-[var(--accent-signal)] hover:underline inline-flex items-center gap-1 tabular-nums"
                      title={`View ${p.invoiceNumber}`}
                    >
                      <Receipt className="w-3 h-3 shrink-0" />
                      <span>{p.invoiceNumber}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <StatusPill tone={getMethodTone(p.method)}>
                      {p.method.replace("_", " ").toUpperCase()}
                    </StatusPill>
                  </td>
                  <td
                    className="px-4 py-3.5 font-mono text-[11px] text-[var(--ink-secondary)] max-w-[180px] truncate"
                    title={p.reference || "No reference"}
                  >
                    {p.reference || <span className="text-[var(--ink-muted)] italic">None</span>}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold font-mono text-[var(--ink-primary)] tabular-nums whitespace-nowrap">
                    {formatCurrency(p.amountMinor)}
                  </td>
                  <td className="px-4 py-3.5 text-[var(--ink-secondary)] capitalize whitespace-nowrap">
                    {p.recordedBy || "admin"}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedReceipt(p)}
                      data-testid={`inspect-payment-${p.id}`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Receipt</span>
                    </ActionButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      </main>

      {/* Payment Receipt Inspector Modal */}
      <FluidModal
        open={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        title={selectedReceipt ? <span className="font-mono tabular-nums">{selectedReceipt.id}</span> : undefined}
        subtitle="Verified remittance receipt"
        maxWidthClass="max-w-md"
        footer={
          selectedReceipt ? (
            <>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Voucher</span>
              </ActionButton>
              <a
                href={`/api/v1/billing/invoices/${selectedReceipt.invoiceId}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 font-semibold transition-colors cursor-pointer whitespace-nowrap bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white min-h-9 px-3 py-1.5 text-xs rounded-lg shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Invoice PDF</span>
              </a>
            </>
          ) : undefined
        }
      >
        {selectedReceipt && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 text-center">
              <span className="text-xs font-medium text-[var(--ink-secondary)] block">
                Amount Settled
              </span>
              <span className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                {formatCurrency(selectedReceipt.amountMinor)}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300 mt-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Reconciled against {selectedReceipt.invoiceNumber}</span>
              </span>
            </div>

            <div className="divide-y divide-[var(--border-hairline)] text-xs">
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[var(--ink-secondary)]">Client Organization</span>
                <span className="font-semibold text-[var(--ink-primary)] text-right [overflow-wrap:anywhere]">
                  {selectedReceipt.clientName}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[var(--ink-secondary)]">Applied Invoice</span>
                <span className="font-mono font-semibold text-[var(--accent-signal)] tabular-nums">
                  {selectedReceipt.invoiceNumber}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[var(--ink-secondary)]">Payment Channel</span>
                <span className="font-semibold text-[var(--ink-primary)]">
                  {selectedReceipt.method.replace("_", " ").toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[var(--ink-secondary)]">UTR / Bank Reference</span>
                <span className="font-mono font-semibold text-[var(--ink-primary)] text-right [overflow-wrap:anywhere]">
                  {selectedReceipt.reference || "N/A"}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[var(--ink-secondary)]">Settlement Date</span>
                <span className="font-mono tabular-nums text-[var(--ink-primary)]">
                  {formatDate(selectedReceipt.paymentDate)}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <span className="text-[var(--ink-secondary)]">Audit Recorded By</span>
                <span className="capitalize text-[var(--ink-primary)]">
                  {selectedReceipt.recordedBy || "admin"}
                </span>
              </div>
              {selectedReceipt.notes && (
                <div className="pt-3">
                  <span className="text-[var(--ink-secondary)] block mb-1.5">Reconciliation Memo</span>
                  <p className="p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-primary)] [overflow-wrap:anywhere]">
                    {selectedReceipt.notes}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </FluidModal>

      {/* Record Payment Modal */}
      <FluidModal
        open={showModal}
        onClose={() => {
          if (!submitting) setShowModal(false);
        }}
        title="Record payment remittance"
        subtitle="Apply a collected payment against an open invoice."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Select Target Invoice
            </label>
            {invoices.length === 0 ? (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg border border-amber-200 dark:border-amber-800/80">
                No open or overdue invoices are available to receive payments.
              </p>
            ) : (
              <select
                value={paymentForm.invoiceId}
                onChange={(e) => handleInvoiceChange(e.target.value)}
                className="w-full text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 min-h-10 text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                required
                data-testid="payment-invoice-select"
              >
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} — {inv.clientName} (Balance: ₹
                    {(inv.balanceMinor / 100).toFixed(2)})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Amount (INR)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={paymentForm.amountMajor}
                onChange={(e) =>
                  setPaymentForm((prev) => ({ ...prev, amountMajor: e.target.value }))
                }
                className="w-full text-xs font-mono tabular-nums rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 min-h-10 text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                placeholder="0.00"
                required
                data-testid="payment-amount-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Payment Method
              </label>
              <select
                value={paymentForm.method}
                onChange={(e) =>
                  setPaymentForm((prev) => ({ ...prev, method: e.target.value }))
                }
                className="w-full text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 min-h-10 text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="payment-method-select"
              >
                <option value="upi">UPI / VPA</option>
                <option value="neft">NEFT Bank Transfer</option>
                <option value="rtgs">RTGS Instant Wire</option>
                <option value="bank_transfer">Direct Bank Transfer</option>
                <option value="card">Credit / Debit Card</option>
                <option value="cheque">Cheque</option>
                <option value="cash">Cash</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Reference / UTR / Tx ID
              </label>
              <input
                type="text"
                value={paymentForm.reference}
                onChange={(e) =>
                  setPaymentForm((prev) => ({ ...prev, reference: e.target.value }))
                }
                className="w-full text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 min-h-10 text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] font-mono transition-colors"
                placeholder="e.g. UTR10928374928"
                data-testid="payment-ref-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Payment Date
              </label>
              <input
                type="date"
                value={paymentForm.paymentDate}
                onChange={(e) =>
                  setPaymentForm((prev) => ({ ...prev, paymentDate: e.target.value }))
                }
                className="w-full text-xs font-mono tabular-nums rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 min-h-10 text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                required
                data-testid="payment-date-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Internal Notes / Memo (Optional)
            </label>
            <input
              type="text"
              value={paymentForm.notes}
              onChange={(e) =>
                setPaymentForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              className="w-full text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 min-h-10 text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              placeholder="e.g. Cleared via HDFC Corporate Account"
              data-testid="payment-notes-input"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setShowModal(false)}
              disabled={submitting}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              variant="primary"
              size="sm"
              loading={submitting}
              disabled={submitting || invoices.length === 0}
              data-testid="payment-submit-btn"
            >
              {!submitting && <FileCheck className="w-3.5 h-3.5" />}
              <span>{submitting ? "Recording..." : "Confirm Payment"}</span>
            </ActionButton>
          </div>
        </form>
      </FluidModal>
    </div>
  );
}
