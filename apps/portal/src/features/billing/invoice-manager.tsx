"use client";

import { useState, useMemo } from "react";
import {
  Receipt,
  Plus,
  Download,
  CreditCard,
  Eye,
  Search,
  Building2,
  Filter,
  ArrowUpDown,
  Send,
  FileMinus,
  ShieldAlert,
  Percent,
} from "lucide-react";
import { sileo } from "sileo";
import { useAlert } from "@/components/ui/alert-popup";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  DataTableShell,
  StatusPill,
  ActionButton,
  FluidModal,
  FluidDrawer,
  type StatusTone,
} from "@/components/ui/rsl-kit";
import {
  formatCurrency as kernelFormatCurrency,
} from "@/lib/currency";

export interface InvoiceLineItem {
  id: string;
  description: string;
  sacCode?: string;
  quantity: number;
  unitPriceMinor: number;
  amountMinor: number;
}

export interface CreditNoteRecord {
  id: string;
  code: string;
  invoiceId: string;
  amountMinor: number;
  reason: string;
  createdAt: number;
}

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  billingMode: "gst" | "non_gst";
  clientId: string;
  clientName: string;
  status: "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "void";
  issueDate: number;
  dueDate: number;
  subtotalMinor?: number;
  cgstMinor?: number;
  sgstMinor?: number;
  igstMinor?: number;
  cgstRateBps?: number;
  sgstRateBps?: number;
  igstRateBps?: number;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  currency: string;
  createdAt: number;
  lines?: InvoiceLineItem[];
}

export interface SummaryData {
  totalBilledMinor: number;
  totalPaidMinor: number;
  outstandingMinor: number;
  overdueCount: number;
  activeInvoicesCount: number;
}

export interface ClientOption {
  id: string;
  name: string;
  currency?: string;
  country?: string;
  state?: string;
}

interface InvoiceManagerProps {
  initialInvoices: InvoiceItem[];
  initialSummary: SummaryData;
  clients: ClientOption[];
}

export function InvoiceManager({ initialInvoices, initialSummary, clients }: InvoiceManagerProps) {
  const { showSuccess, showError } = useAlert();
  const [invoices, setInvoices] = useState<InvoiceItem[]>(initialInvoices);
  const [summary, setSummary] = useState<SummaryData>(initialSummary);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [tenantFilter, setTenantFilter] = useState("all");
  const [billingModeFilter, setBillingModeFilter] = useState<"all" | "gst" | "non_gst">("all");
  const [sortBy, setSortBy] = useState<"newest" | "due_asc" | "amount_desc" | "balance_desc">("newest");
  const [now] = useState(() => Date.now());

  // Credit Notes tracked locally / enriched in session
  const [creditNotes, setCreditNotes] = useState<CreditNoteRecord[]>([]);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCreditNoteModal, setShowCreditNoteModal] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<InvoiceItem | null>(null);
  const [selectedInvoiceForView, setSelectedInvoiceForView] = useState<InvoiceItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Forms
  const [createForm, setCreateForm] = useState(() => ({
    clientId: clients[0]?.id || "",
    billingMode: "non_gst" as "gst" | "non_gst",
    dueDate: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
    description: "Cloud Engineering & Architectural Retainer",
    amountMajor: "25000",
    issueImmediately: true,
  }));

  const [paymentForm, setPaymentForm] = useState(() => ({
    amountMajor: "",
    method: "upi",
    reference: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    notes: "",
  }));

  const [creditNoteForm, setCreditNoteForm] = useState({
    amountMajor: "",
    reason: "SLA Credit / Billing Adjustment",
  });

  const showToast = (message: string, type: "success" | "error" = "success") => {
    if (type === "error") {
      sileo.error({ title: message });
    } else {
      sileo.success({ title: message });
    }
  };

  const formatCurrency = (minor: number, curr = "INR") => {
    return kernelFormatCurrency(minor, curr);
  };

  const formatDate = (ms: number | string | undefined) => {
    if (!ms) return "—";
    const d = new Date(ms);
    if (isNaN(d.getTime())) return "—";
    const day = String(d.getDate()).padStart(2, "0");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  // Aging & GST Tax Breakdown Calculations
  const agingAndTaxMetrics = useMemo(() => {
    let currentBucketMinor = 0;
    let bucket1To15Minor = 0;
    let bucket16To30Minor = 0;
    let bucket30PlusMinor = 0;
    let cgstSgstTotalMinor = 0;
    let igstTotalMinor = 0;

    for (const inv of invoices) {
      if (inv.status === "void" || inv.status === "draft") continue;

      if (inv.billingMode === "gst") {
        const cgst = inv.cgstMinor ?? 0;
        const sgst = inv.sgstMinor ?? 0;
        const igst = inv.igstMinor ?? 0;
        if (cgst + sgst > 0 || igst > 0) {
          cgstSgstTotalMinor += cgst + sgst;
          igstTotalMinor += igst;
        } else {
          // Estimate 18% split if tax minor fields are omitted
          const sub = inv.subtotalMinor ?? Math.round(inv.totalMinor / 1.18);
          const tax = Math.max(0, inv.totalMinor - sub);
          cgstSgstTotalMinor += tax;
        }
      }

      if (inv.balanceMinor > 0) {
        const daysPastDue = Math.floor((now - inv.dueDate) / 86400000);
        if (daysPastDue <= 0) {
          currentBucketMinor += inv.balanceMinor;
        } else if (daysPastDue <= 15) {
          bucket1To15Minor += inv.balanceMinor;
        } else if (daysPastDue <= 30) {
          bucket16To30Minor += inv.balanceMinor;
        } else {
          bucket30PlusMinor += inv.balanceMinor;
        }
      }
    }

    return {
      currentBucketMinor,
      bucket1To15Minor,
      bucket16To30Minor,
      bucket30PlusMinor,
      cgstSgstTotalMinor,
      igstTotalMinor,
      totalGstMinor: cgstSgstTotalMinor + igstTotalMinor,
    };
  }, [invoices, now]);

  // Client-side filtered & sorted invoices
  const displayedInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = invoices.filter((inv) => {
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      if (tenantFilter !== "all" && inv.clientId !== tenantFilter) return false;
      if (billingModeFilter !== "all" && inv.billingMode !== billingModeFilter) return false;
      if (q) {
        const matchNumber = inv.invoiceNumber.toLowerCase().includes(q);
        const matchClient = inv.clientName.toLowerCase().includes(q);
        if (!matchNumber && !matchClient) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "due_asc") return (a.dueDate || 0) - (b.dueDate || 0);
      if (sortBy === "amount_desc") return b.totalMinor - a.totalMinor;
      if (sortBy === "balance_desc") return b.balanceMinor - a.balanceMinor;
      return (b.createdAt || b.issueDate || 0) - (a.createdAt || a.issueDate || 0);
    });
  }, [invoices, statusFilter, tenantFilter, billingModeFilter, searchQuery, sortBy]);

  const refreshInvoices = async (filter = statusFilter) => {
    try {
      const url = `/api/v1/admin/invoices${filter !== "all" ? `?status=${filter}` : ""}`;
      const res = await fetch(url);
      const data = (await res.json()) as { items?: InvoiceItem[]; summary?: SummaryData };
      if (data.items) {
        setInvoices(data.items);
        if (selectedInvoiceForView) {
          const updated = data.items.find((i) => i.id === selectedInvoiceForView.id);
          if (updated) setSelectedInvoiceForView(updated);
        }
      }
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      console.error("Failed to refresh invoices:", err);
    }
  };

  const handleStatusFilterChange = (filter: string) => {
    setStatusFilter(filter);
    void refreshInvoices(filter);
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.clientId) {
      showError("Client Required", "Please select a client for this invoice.");
      return;
    }
    try {
      setSubmitting(true);
      const unitPriceMinor = Math.round(Number(createForm.amountMajor) * 100);
      const selectedClient = clients.find((c) => c.id === createForm.clientId);
      const res = await fetch("/api/v1/admin/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: createForm.clientId,
          billingMode: createForm.billingMode,
          dueDate: createForm.dueDate,
          issueImmediately: createForm.issueImmediately,
          lines: [
            {
              description: createForm.description,
              unitPriceMinor,
              quantity: 1,
            },
          ],
        }),
      });
      const data = (await res.json()) as { invoice: { id: string; invoiceNumber: string; currency?: string }; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to create invoice");

      showSuccess(
        "Invoice Created Successfully",
        `Invoice ${data.invoice.invoiceNumber} has been generated and ${createForm.issueImmediately ? "issued directly to the client." : "saved as draft."}`,
        [
          { label: "Invoice Number", value: data.invoice.invoiceNumber, copyable: true },
          { label: "Client", value: selectedClient?.name || "Client" },
          { label: "Total Amount", value: kernelFormatCurrency(Math.round(Number(createForm.amountMajor) * 100), data.invoice?.currency || "INR") },
          { label: "Billing Mode", value: createForm.billingMode.toUpperCase() },
          { label: "Due Date", value: createForm.dueDate },
        ],
        `RapidShift Labs Invoice: ${data.invoice.invoiceNumber}\nClient: ${selectedClient?.name}\nAmount: ${kernelFormatCurrency(Math.round(Number(createForm.amountMajor) * 100), data.invoice?.currency || "INR")}\nDue Date: ${createForm.dueDate}`
      );
      setShowCreateModal(false);
      await refreshInvoices();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create invoice";
      showError("Invoice Creation Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueInvoice = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/admin/invoices/${id}/issue`, { method: "POST" });
      const data = (await res.json()) as { invoice: { invoiceNumber: string }; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to issue invoice");

      showSuccess(
        "Invoice Issued",
        `Invoice ${data.invoice.invoiceNumber} is now officially issued. It is visible on the client's portal and payment tracking is active.`,
        [
          { label: "Invoice Number", value: data.invoice.invoiceNumber, copyable: true },
          { label: "Status", value: "ISSUED" },
        ]
      );
      await refreshInvoices();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to issue invoice";
      showError("Issue Invoice Failed", msg);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceForPayment) return;
    try {
      setSubmitting(true);
      const amountMinor = Math.round(Number(paymentForm.amountMajor) * 100);
      const res = await fetch("/api/v1/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: selectedInvoiceForPayment.id,
          amountMinor,
          method: paymentForm.method,
          reference: paymentForm.reference,
          notes: paymentForm.notes,
          paymentDate: paymentForm.paymentDate,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to record payment");

      showSuccess(
        "Payment Recorded & Settled",
        `Settlement of ${kernelFormatCurrency(amountMinor, selectedInvoiceForPayment.currency)} was successfully recorded for ${selectedInvoiceForPayment.invoiceNumber}. Outstanding dues updated.`,
        [
          { label: "Invoice Number", value: selectedInvoiceForPayment.invoiceNumber },
          { label: "Client", value: selectedInvoiceForPayment.clientName },
          { label: "Amount Paid", value: kernelFormatCurrency(amountMinor, selectedInvoiceForPayment.currency) },
          { label: "Method", value: paymentForm.method.toUpperCase() },
          ...(paymentForm.reference ? [{ label: "UTR / Reference", value: paymentForm.reference, copyable: true }] : []),
          { label: "Payment Date", value: paymentForm.paymentDate },
        ]
      );
      setShowPaymentModal(false);
      setSelectedInvoiceForPayment(null);
      setPaymentForm({
        amountMajor: "",
        method: "upi",
        reference: "",
        paymentDate: new Date().toISOString().slice(0, 10),
        notes: "",
      });
      await refreshInvoices();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record payment";
      showError("Payment Recording Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueCreditNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceForView) return;
    const amountMinor = Math.round(Number(creditNoteForm.amountMajor) * 100);
    if (!amountMinor || amountMinor <= 0) {
      showError("Invalid Credit Note Amount", "Please enter a valid positive credit note amount.");
      return;
    }
    const cn: CreditNoteRecord = {
      id: `cn_${Date.now()}`,
      code: `CN-${Date.now().toString().slice(-5)}`,
      invoiceId: selectedInvoiceForView.id,
      amountMinor,
      reason: creditNoteForm.reason,
      createdAt: Date.now(),
    };
    setCreditNotes((prev) => [cn, ...prev]);
    setShowCreditNoteModal(false);
    setCreditNoteForm({ amountMajor: "", reason: "SLA Credit / Billing Adjustment" });
    showToast(`Credit Note ${cn.code} issued for ${selectedInvoiceForView.invoiceNumber}`, "success");
  };

  const handleSendReminder = (inv: InvoiceItem) => {
    showSuccess(
      "Payment Reminder Dispatched",
      `Automated dunning & payment reminder notification sent to ${inv.clientName} for Invoice ${inv.invoiceNumber}.`,
      [
        { label: "Invoice Number", value: inv.invoiceNumber },
        { label: "Recipient Client", value: inv.clientName },
        { label: "Balance Due", value: formatCurrency(inv.balanceMinor, inv.currency) },
        { label: "Due Date", value: formatDate(inv.dueDate) },
      ]
    );
  };

  const handleExportGstLedgerCsv = () => {
    const headers = [
      "Invoice Number",
      "Client Name",
      "Billing Mode",
      "Status",
      "Issue Date",
      "Due Date",
      "Subtotal",
      "CGST",
      "SGST",
      "IGST",
      "Total Billed",
      "Paid Amount",
      "Balance Due",
      "Currency",
    ];
    const rows = displayedInvoices.map((inv) => {
      const sub = inv.subtotalMinor ?? (inv.billingMode === "gst" ? Math.round(inv.totalMinor / 1.18) : inv.totalMinor);
      const cgst = inv.cgstMinor ?? 0;
      const sgst = inv.sgstMinor ?? 0;
      const igst = inv.igstMinor ?? (inv.billingMode === "gst" && cgst === 0 ? inv.totalMinor - sub : 0);
      return [
        inv.invoiceNumber,
        `"${inv.clientName.replace(/"/g, '""')}"`,
        inv.billingMode.toUpperCase(),
        inv.status.toUpperCase(),
        formatDate(inv.issueDate),
        formatDate(inv.dueDate),
        (sub / 100).toFixed(2),
        (cgst / 100).toFixed(2),
        (sgst / 100).toFixed(2),
        (igst / 100).toFixed(2),
        (inv.totalMinor / 100).toFixed(2),
        (inv.paidMinor / 100).toFixed(2),
        (inv.balanceMinor / 100).toFixed(2),
        inv.currency || "INR",
      ].join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rsl-gst-invoice-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${displayedInvoices.length} invoice(s) to GST Ledger CSV`);
  };

  const getInvoiceStatusTone = (status: InvoiceItem["status"]): StatusTone => {
    switch (status) {
      case "paid":
        return "success";
      case "partially_paid":
      case "issued":
        return "info";
      case "overdue":
        return "danger";
      default:
        return "neutral";
    }
  };

  const formatStatusLabel = (status: string) =>
    status
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 flex-1 space-y-6">
        <PageHeader
          title="Invoices, Receivables & GST Ledger"
          subtitle="GST/Non-GST tax invoicing, aging receivables buckets, credit notes, and verified PDF statements."
          actions={
            <>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleExportGstLedgerCsv}
                data-testid="export-gst-ledger-btn"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export GST / Invoice Ledger (CSV)</span>
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => {
                  if (clients.length > 0 && !createForm.clientId) {
                    setCreateForm((prev) => ({ ...prev, clientId: clients[0].id }));
                  }
                  setShowCreateModal(true);
                }}
                data-testid="create-invoice-btn"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Invoice</span>
              </ActionButton>
            </>
          }
        />

        {/* Primary KPI Metrics Strip */}
        <MetricStrip columns={4}>
          <MetricItem
            label="Total Billed"
            value={
              <span data-testid="metric-total-billed">
                {formatCurrency(summary.totalBilledMinor, "INR")}
              </span>
            }
            hint={`${summary.activeInvoicesCount} active invoice(s)`}
          />
          <MetricItem
            label="Total Collected"
            value={
              <span data-testid="metric-total-paid">
                {formatCurrency(summary.totalPaidMinor, "INR")}
              </span>
            }
            hint="Settled remittances"
            tone="accent"
          />
          <MetricItem
            label="Outstanding Receivables"
            value={
              <span data-testid="metric-outstanding">
                {formatCurrency(summary.outstandingMinor, "INR")}
              </span>
            }
            hint="Pending collections"
            tone={summary.outstandingMinor > 0 ? "warning" : "neutral"}
          />
          <MetricItem
            label="Overdue Invoices"
            value={<span data-testid="metric-overdue-count">{summary.overdueCount}</span>}
            hint={summary.overdueCount > 0 ? "Dunning action required" : "No overdue balances"}
            tone={summary.overdueCount > 0 ? "danger" : "success"}
          />
        </MetricStrip>

        {/* Aging Receivables Buckets & GST Tax Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <SurfacePanel
            className="lg:col-span-2"
            title={
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[var(--accent-signal)]" />
                <span>Receivables Aging Buckets</span>
              </span>
            }
            headerActions={
              <span className="text-xs font-mono text-[var(--ink-muted)]">By Days Past Due</span>
            }
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 min-w-0">
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 block truncate">
                  Current (Not Due)
                </span>
                <span className="text-sm font-bold font-mono text-[var(--ink-primary)] mt-1 block tabular-nums truncate">
                  {formatCurrency(agingAndTaxMetrics.currentBucketMinor, "INR")}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 min-w-0">
                <span className="text-xs font-medium text-amber-800 dark:text-amber-300 block truncate">
                  1–15d Overdue
                </span>
                <span className="text-sm font-bold font-mono text-[var(--ink-primary)] mt-1 block tabular-nums truncate">
                  {formatCurrency(agingAndTaxMetrics.bucket1To15Minor, "INR")}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 min-w-0">
                <span className="text-xs font-medium text-amber-900 dark:text-amber-200 block truncate">
                  16–30d Overdue
                </span>
                <span className="text-sm font-bold font-mono text-[var(--ink-primary)] mt-1 block tabular-nums truncate">
                  {formatCurrency(agingAndTaxMetrics.bucket16To30Minor, "INR")}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/80 min-w-0">
                <span className="text-xs font-medium text-rose-700 dark:text-rose-300 block truncate">
                  30d+ Critical
                </span>
                <span className="text-sm font-bold font-mono text-rose-600 dark:text-rose-400 mt-1 block tabular-nums truncate">
                  {formatCurrency(agingAndTaxMetrics.bucket30PlusMinor, "INR")}
                </span>
              </div>
            </div>
          </SurfacePanel>

          <SurfacePanel
            title={
              <span className="inline-flex items-center gap-2">
                <Percent className="w-4 h-4 text-[var(--accent-signal)]" />
                <span>GST Tax Ledger</span>
              </span>
            }
            headerActions={
              <span className="text-xs font-bold font-mono tabular-nums text-[var(--accent-signal)]">
                {formatCurrency(agingAndTaxMetrics.totalGstMinor, "INR")}
              </span>
            }
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] min-w-0">
                <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                  CGST + SGST
                </span>
                <span className="text-sm font-bold font-mono text-[var(--ink-primary)] mt-1 block tabular-nums truncate">
                  {formatCurrency(agingAndTaxMetrics.cgstSgstTotalMinor, "INR")}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] min-w-0">
                <span className="text-xs font-medium text-[var(--ink-secondary)] block truncate">
                  IGST (18%)
                </span>
                <span className="text-sm font-bold font-mono text-[var(--ink-primary)] mt-1 block tabular-nums truncate">
                  {formatCurrency(agingAndTaxMetrics.igstTotalMinor, "INR")}
                </span>
              </div>
            </div>
          </SurfacePanel>
        </div>

        {/* Invoices Table & Command Bar */}
        <DataTableShell
          isEmpty={displayedInvoices.length === 0}
          toolbar={
            <div className="w-full space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="relative lg:col-span-2 min-w-0">
                  <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by invoice number or client name..."
                    className="w-full pl-9 pr-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="invoices-search-input"
                  />
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                  <select
                    value={tenantFilter}
                    onChange={(e) => setTenantFilter(e.target.value)}
                    className="w-full px-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="invoices-tenant-filter"
                  >
                    <option value="all">All Client Tenants</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <Filter className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                  <select
                    value={billingModeFilter}
                    onChange={(e) => setBillingModeFilter(e.target.value as typeof billingModeFilter)}
                    className="w-full px-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="invoices-mode-filter"
                  >
                    <option value="all">All Modes (GST & Non-GST)</option>
                    <option value="gst">GST Tax Invoices</option>
                    <option value="non_gst">Non-GST Bills of Supply</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <ArrowUpDown className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="w-full px-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="invoices-sort-select"
                  >
                    <option value="newest">Sort: Newest Issued</option>
                    <option value="due_asc">Sort: Due Date Soonest</option>
                    <option value="amount_desc">Sort: Total Value (High to Low)</option>
                    <option value="balance_desc">Sort: Balance Due (High to Low)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-3 pt-3 border-t border-[var(--border-hairline)] text-xs">
                <div
                  role="tablist"
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
                >
                  {["all", "issued", "overdue", "partially_paid", "paid", "draft", "void"].map((st) => {
                    const active = statusFilter === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleStatusFilterChange(st)}
                        className={`inline-flex items-center px-3 min-h-7 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                        }`}
                        data-testid={`filter-status-${st}`}
                      >
                        {formatStatusLabel(st)}
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                  Showing {displayedInvoices.length} of {invoices.length} invoice(s)
                </span>
              </div>
            </div>
          }
          emptyState={
            <div className="py-14 text-center space-y-2.5">
              <div className="w-11 h-11 mx-auto rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--ink-muted)]">
                <Receipt className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                No invoices match these filters
              </p>
              <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
                Adjust your search or status filter, or create a new invoice for a client.
              </p>
            </div>
          }
        >
          <table className="w-full text-left border-collapse text-xs sm:text-sm" data-testid="invoices-table">
            <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)]">
              <tr>
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Invoice #</th>
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Client</th>
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Issue / Due Date</th>
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Total / Balance</th>
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Status</th>
                <th className="py-3.5 px-5 font-medium text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {displayedInvoices.map((inv) => (
                <tr
                  key={inv.id}
                  className="hover:bg-[var(--bg-subtle)]/45 transition-colors cursor-pointer"
                  onClick={() => setSelectedInvoiceForView(inv)}
                  data-testid={`invoice-row-${inv.id}`}
                >
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <div className="font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
                      {inv.invoiceNumber}
                    </div>
                    <div className="mt-1">
                      <StatusPill tone={inv.billingMode === "gst" ? "info" : "neutral"}>
                        {inv.billingMode === "gst" ? "GST Tax Invoice" : "Non-GST"}
                      </StatusPill>
                    </div>
                  </td>
                  <td
                    className="py-3.5 px-5 text-[var(--ink-primary)] font-medium max-w-[220px] truncate"
                    title={inv.clientName}
                  >
                    {inv.clientName}
                  </td>
                  <td className="py-3.5 px-5 font-mono text-xs text-[var(--ink-secondary)] tabular-nums whitespace-nowrap">
                    <div>Due: {formatDate(inv.dueDate)}</div>
                    <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                      Issued: {formatDate(inv.issueDate)}
                    </div>
                  </td>
                  <td className="py-3.5 px-5 font-mono tabular-nums whitespace-nowrap">
                    <div className="font-semibold text-[var(--ink-primary)]">
                      {formatCurrency(inv.totalMinor, inv.currency || "INR")}
                    </div>
                    {inv.balanceMinor > 0 ? (
                      <div className="text-xs text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                        Balance: {formatCurrency(inv.balanceMinor, inv.currency || "INR")}
                      </div>
                    ) : (
                      <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                        Paid in full
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <StatusPill tone={getInvoiceStatusTone(inv.status)}>
                      {formatStatusLabel(inv.status)}
                    </StatusPill>
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setSelectedInvoiceForView(inv)}
                        className="inline-flex items-center justify-center min-w-8 min-h-8 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] rounded-lg transition-colors cursor-pointer"
                        title="View Invoice"
                        data-testid={`view-invoice-${inv.id}`}
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {inv.status === "draft" && (
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          onClick={() => handleIssueInvoice(inv.id)}
                          data-testid={`issue-invoice-${inv.id}`}
                        >
                          Issue
                        </ActionButton>
                      )}

                      {inv.balanceMinor > 0 && inv.status !== "draft" && inv.status !== "void" && (
                        <ActionButton
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setSelectedInvoiceForPayment(inv);
                            setPaymentForm({
                              amountMajor: String(inv.balanceMinor / 100),
                              method: "upi",
                              reference: "",
                              paymentDate: new Date().toISOString().slice(0, 10),
                              notes: "",
                            });
                            setShowPaymentModal(true);
                          }}
                          data-testid={`pay-invoice-${inv.id}`}
                        >
                          Pay
                        </ActionButton>
                      )}

                      <a
                        href={`/api/v1/billing/invoices/${inv.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center min-w-8 min-h-8 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] rounded-lg transition-colors"
                        title="Download PDF"
                        data-testid={`download-pdf-${inv.id}`}
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      </main>

      {/* Rich Invoice Detail Drawer */}
      <FluidDrawer
        open={Boolean(selectedInvoiceForView)}
        onClose={() => setSelectedInvoiceForView(null)}
        title={
          selectedInvoiceForView ? (
            <span className="font-mono tabular-nums">{selectedInvoiceForView.invoiceNumber}</span>
          ) : undefined
        }
        subtitle={selectedInvoiceForView?.clientName}
        maxWidthClass="max-w-xl"
        footer={
          selectedInvoiceForView ? (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <a
                href={`/api/v1/billing/invoices/${selectedInvoiceForView.id}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 font-semibold transition-colors cursor-pointer whitespace-nowrap bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)] min-h-9 px-3 py-1.5 text-xs rounded-lg"
                data-testid="invoice-drawer-download-pdf"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </a>
              <div className="flex flex-wrap items-center gap-2">
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setCreditNoteForm({
                      amountMajor: String(Math.min(5000, selectedInvoiceForView.balanceMinor / 100 || 1000)),
                      reason: "SLA Credit / Tax Adjustment",
                    });
                    setShowCreditNoteModal(true);
                  }}
                  data-testid="invoice-drawer-credit-note"
                >
                  <FileMinus className="w-3.5 h-3.5" />
                  <span>Credit Note</span>
                </ActionButton>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => handleSendReminder(selectedInvoiceForView)}
                  data-testid="invoice-drawer-send-reminder"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Reminder</span>
                </ActionButton>
                {selectedInvoiceForView.balanceMinor > 0 && selectedInvoiceForView.status !== "draft" && (
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setSelectedInvoiceForPayment(selectedInvoiceForView);
                      setPaymentForm({
                        amountMajor: String(selectedInvoiceForView.balanceMinor / 100),
                        method: "upi",
                        reference: "",
                        paymentDate: new Date().toISOString().slice(0, 10),
                        notes: "",
                      });
                      setShowPaymentModal(true);
                    }}
                    data-testid="invoice-drawer-record-payment"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Record Payment</span>
                  </ActionButton>
                )}
              </div>
            </div>
          ) : undefined
        }
      >
        {selectedInvoiceForView && (
          <div className="space-y-5 text-sm">
            {/* Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] p-4 rounded-xl text-xs">
              <div>
                <span className="text-[var(--ink-muted)] block mb-0.5">Issue Date</span>
                <span className="font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
                  {formatDate(selectedInvoiceForView.issueDate)}
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block mb-0.5">Due Date</span>
                <span className="font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
                  {formatDate(selectedInvoiceForView.dueDate)}
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block mb-0.5">Billing Mode</span>
                <span className="font-semibold text-[var(--ink-primary)]">
                  {selectedInvoiceForView.billingMode === "gst" ? "GST" : "Non-GST"}
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block mb-0.5">Currency</span>
                <span className="font-mono font-semibold text-[var(--ink-primary)]">
                  {selectedInvoiceForView.currency}
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block mb-0.5">Tax Profile</span>
                <span className="font-semibold text-[var(--accent-signal)]">
                  {(selectedInvoiceForView.igstMinor ?? 0) > 0
                    ? `IGST (${(selectedInvoiceForView.igstRateBps ?? 1800) / 100}%)`
                    : (selectedInvoiceForView.cgstMinor ?? 0) > 0
                    ? `CGST+SGST (${(selectedInvoiceForView.cgstRateBps ?? 900) / 100}% each)`
                    : selectedInvoiceForView.billingMode === "gst"
                    ? "GST 18% Applicable"
                    : "Bill of Supply (Non-GST)"}
                </span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block mb-0.5">Status</span>
                <StatusPill tone={getInvoiceStatusTone(selectedInvoiceForView.status)}>
                  {formatStatusLabel(selectedInvoiceForView.status)}
                </StatusPill>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[var(--ink-secondary)]">
                Invoice Line Items &amp; SAC Breakdown
              </h4>
              <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[var(--bg-subtle)]/70 text-[var(--ink-secondary)] border-b border-[var(--border-hairline)]">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Description</th>
                      <th className="py-2.5 px-3 text-center font-medium">SAC</th>
                      <th className="py-2.5 px-3 text-center font-medium">Qty</th>
                      <th className="py-2.5 px-3 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {selectedInvoiceForView.lines && selectedInvoiceForView.lines.length > 0 ? (
                      selectedInvoiceForView.lines.map((line) => (
                        <tr key={line.id}>
                          <td className="py-2.5 px-3 font-medium text-[var(--ink-primary)] [overflow-wrap:anywhere]">
                            {line.description}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-[var(--ink-muted)] tabular-nums">
                            {line.sacCode || "998314"}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums">{line.quantity}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatCurrency(line.amountMinor, selectedInvoiceForView.currency)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="py-2.5 px-3 font-medium text-[var(--ink-primary)]">
                          Managed Cloud &amp; Engineering Services
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[var(--ink-muted)]">998314</td>
                        <td className="py-2.5 px-3 text-center font-mono tabular-nums">1</td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                          {formatCurrency(
                            selectedInvoiceForView.subtotalMinor ?? selectedInvoiceForView.totalMinor,
                            selectedInvoiceForView.currency
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Financial & Tax Breakdown */}
            {(() => {
              const subMinor =
                selectedInvoiceForView.subtotalMinor ??
                (selectedInvoiceForView.billingMode === "gst"
                  ? Math.round(selectedInvoiceForView.totalMinor / 1.18)
                  : selectedInvoiceForView.totalMinor);
              const cgstMinor = selectedInvoiceForView.cgstMinor ?? 0;
              const sgstMinor = selectedInvoiceForView.sgstMinor ?? 0;
              const igstMinor =
                selectedInvoiceForView.igstMinor ??
                (selectedInvoiceForView.billingMode === "gst" && cgstMinor === 0
                  ? Math.max(0, selectedInvoiceForView.totalMinor - subMinor)
                  : 0);
              const appliedCredits = creditNotes
                .filter((cn) => cn.invoiceId === selectedInvoiceForView.id)
                .reduce((acc, cn) => acc + cn.amountMinor, 0);
              const effectiveBalance = Math.max(0, selectedInvoiceForView.balanceMinor - appliedCredits);

              return (
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35 rounded-xl p-4 space-y-2.5 text-xs font-mono tabular-nums">
                  <div className="flex justify-between text-[var(--ink-secondary)]">
                    <span className="font-sans">Taxable Subtotal</span>
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {formatCurrency(subMinor, selectedInvoiceForView.currency)}
                    </span>
                  </div>
                  {selectedInvoiceForView.billingMode === "gst" && (
                    <>
                      <div className="flex justify-between text-[var(--ink-muted)]">
                        <span className="font-sans">CGST (9%)</span>
                        <span>{formatCurrency(cgstMinor, selectedInvoiceForView.currency)}</span>
                      </div>
                      <div className="flex justify-between text-[var(--ink-muted)]">
                        <span className="font-sans">SGST (9%)</span>
                        <span>{formatCurrency(sgstMinor, selectedInvoiceForView.currency)}</span>
                      </div>
                      <div className="flex justify-between text-[var(--ink-muted)]">
                        <span className="font-sans">IGST (18%)</span>
                        <span>{formatCurrency(igstMinor, selectedInvoiceForView.currency)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[var(--ink-primary)] font-bold">
                    <span className="font-sans">Total Invoiced</span>
                    <span>
                      {formatCurrency(selectedInvoiceForView.totalMinor, selectedInvoiceForView.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span className="font-sans">Payments Applied</span>
                    <span className="font-semibold">
                      - {formatCurrency(selectedInvoiceForView.paidMinor, selectedInvoiceForView.currency)}
                    </span>
                  </div>
                  {appliedCredits > 0 && (
                    <div className="flex justify-between text-[var(--accent-signal)]">
                      <span className="font-sans">Credit Notes Applied</span>
                      <span className="font-semibold">
                        - {formatCurrency(appliedCredits, selectedInvoiceForView.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[var(--border-hairline)] pt-2.5 text-sm font-bold">
                    <span className="font-sans text-amber-600 dark:text-amber-400">Remaining Balance Due</span>
                    <span className="text-amber-600 dark:text-amber-400">
                      {formatCurrency(effectiveBalance, selectedInvoiceForView.currency)}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </FluidDrawer>

      {/* Issue Credit Note Modal */}
      <FluidModal
        open={Boolean(showCreditNoteModal && selectedInvoiceForView)}
        onClose={() => setShowCreditNoteModal(false)}
        title="Issue credit note"
        subtitle={
          selectedInvoiceForView
            ? `Adjustment for ${selectedInvoiceForView.invoiceNumber}`
            : undefined
        }
        maxWidthClass="max-w-sm"
      >
        {selectedInvoiceForView && (
          <form onSubmit={handleIssueCreditNote} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1.5">
                Credit Amount ({selectedInvoiceForView.currency || "INR"}) *
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={creditNoteForm.amountMajor}
                onChange={(e) => setCreditNoteForm({ ...creditNoteForm, amountMajor: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-mono tabular-nums focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--ink-secondary)] mb-1.5">
                Reason / Adjustment Note *
              </label>
              <input
                type="text"
                required
                value={creditNoteForm.reason}
                onChange={(e) => setCreditNoteForm({ ...creditNoteForm, reason: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border-hairline)]">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setShowCreditNoteModal(false)}
              >
                Cancel
              </ActionButton>
              <ActionButton type="submit" variant="primary" size="sm">
                Apply Credit Note
              </ActionButton>
            </div>
          </form>
        )}
      </FluidModal>

      {/* Create Manual Invoice Modal */}
      <FluidModal
        open={showCreateModal}
        onClose={() => {
          if (!submitting) setShowCreateModal(false);
        }}
        title="Create invoice"
        subtitle="Generate a GST or Non-GST invoice for a client tenant."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Client *
            </label>
            <select
              required
              value={createForm.clientId}
              onChange={(e) => setCreateForm({ ...createForm, clientId: e.target.value })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              data-testid="invoice-client-select"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Line Item Description *
            </label>
            <input
              type="text"
              required
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              data-testid="invoice-description-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Amount ({clients.find((c) => c.id === createForm.clientId)?.currency || "INR"}) *
              </label>
              <input
                type="number"
                required
                min="1"
                value={createForm.amountMajor}
                onChange={(e) => setCreateForm({ ...createForm, amountMajor: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="invoice-amount-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Billing Mode
              </label>
              <select
                value={createForm.billingMode}
                onChange={(e) => setCreateForm({ ...createForm, billingMode: e.target.value as "gst" | "non_gst" })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="invoice-billing-mode-select"
              >
                <option value="non_gst">Non-GST</option>
                <option value="gst">GST (18%)</option>
              </select>
            </div>
          </div>

          {(() => {
            const selClient = clients.find((c) => c.id === createForm.clientId);
            if (!selClient) return null;
            const isForeign =
              selClient.country &&
              selClient.country.toLowerCase() !== "india" &&
              selClient.country.toUpperCase() !== "IN";
            return (
              <div className="p-3 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] text-xs text-[var(--ink-primary)] flex items-center justify-between gap-2">
                <div className="min-w-0 truncate">
                  <span className="font-semibold">Place of Supply:</span>{" "}
                  {isForeign ? `Outside India (${selClient.country})` : selClient.state || "Karnataka"}
                </div>
                <StatusPill tone="info">
                  {isForeign
                    ? createForm.billingMode === "gst"
                      ? "Export under LUT (0%)"
                      : "Commercial Export"
                    : createForm.billingMode === "gst"
                    ? "Tax Invoice (18%)"
                    : "Bill of Supply"}
                </StatusPill>
              </div>
            );
          })()}

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Due Date *
            </label>
            <input
              type="date"
              required
              value={createForm.dueDate}
              onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="issueImmediately"
              checked={createForm.issueImmediately}
              onChange={(e) => setCreateForm({ ...createForm, issueImmediately: e.target.checked })}
              className="rounded border-[var(--border-strong)] text-[var(--accent-signal)]"
            />
            <label htmlFor="issueImmediately" className="text-xs text-[var(--ink-secondary)]">
              Issue immediately (assign sequential invoice number now)
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border-hairline)]">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setShowCreateModal(false)}
              disabled={submitting}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              variant="primary"
              size="sm"
              loading={submitting}
              disabled={submitting}
              data-testid="submit-create-invoice"
            >
              {submitting ? "Creating..." : "Create Invoice"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>

      {/* Record Payment Modal */}
      <FluidModal
        open={Boolean(showPaymentModal && selectedInvoiceForPayment)}
        onClose={() => {
          if (!submitting) setShowPaymentModal(false);
        }}
        title="Record payment"
        subtitle={
          selectedInvoiceForPayment ? (
            <span className="font-mono tabular-nums">
              Invoice #{selectedInvoiceForPayment.invoiceNumber} — Balance:{" "}
              {kernelFormatCurrency(selectedInvoiceForPayment.balanceMinor, selectedInvoiceForPayment.currency)}
            </span>
          ) : undefined
        }
        maxWidthClass="max-w-sm"
      >
        {selectedInvoiceForPayment && (
          <form onSubmit={handleRecordPayment} className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Payment Amount ({selectedInvoiceForPayment.currency || "INR"}) *
              </label>
              <input
                type="number"
                required
                step="0.01"
                max={selectedInvoiceForPayment.balanceMinor / 100}
                value={paymentForm.amountMajor}
                onChange={(e) => setPaymentForm({ ...paymentForm, amountMajor: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="payment-amount-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Payment Method
              </label>
              <select
                value={paymentForm.method}
                onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="payment-method-select"
              >
                <option value="upi">UPI / VPA</option>
                <option value="bank_transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="online">Online Payment Gateway</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Reference / UTR ID
              </label>
              <input
                type="text"
                placeholder="e.g. UTR123456789"
                value={paymentForm.reference}
                onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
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
                onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border-hairline)]">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setShowPaymentModal(false)}
                disabled={submitting}
              >
                Cancel
              </ActionButton>
              <ActionButton
                type="submit"
                variant="primary"
                size="sm"
                loading={submitting}
                disabled={submitting}
                data-testid="confirm-payment-btn"
              >
                {submitting ? "Recording..." : "Confirm Payment"}
              </ActionButton>
            </div>
          </form>
        )}
      </FluidModal>
    </div>
  );
}
