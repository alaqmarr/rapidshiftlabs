"use client";

import { useState, useMemo } from "react";
import {
  FileText,
  Plus,
  Play,
  Calendar,
  Search,
  Filter,
  Download,
  Receipt,
  ArrowUpDown,
  Eye,
  Sparkles,
  Building2,
  RefreshCw,
} from "lucide-react";
import { sileo } from "sileo";
import { useAlert } from "@/components/ui/alert-popup";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  DataTableShell,
  StatusPill,
  ActionButton,
  FluidModal,
  FluidDrawer,
  type StatusTone,
} from "@/components/ui/rsl-kit";
import {
  formatCurrency as kernelFormatCurrency,
  SUPPORTED_CURRENCY_LIST,
} from "@/lib/currency";
import {
  calculateContractTenure,
  addTenurePresetToDate,
  toDateInputValue,
  getBillingCycleLabel,
} from "@/lib/contract-tenure";

export interface ContractItem {
  id: string;
  code: string;
  title: string;
  clientId: string;
  clientName: string;
  status: "draft" | "active" | "renewed" | "expired" | "terminated";
  amountMinor: number;
  currency: string;
  billingCycle: string;
  intervalCount: number;
  anchorDay: number;
  validFrom: number;
  validTo: number;
  taxProfile: string;
  createdAt: number;
}

export interface ClientOption {
  id: string;
  name: string;
}

interface ContractManagerProps {
  initialContracts: ContractItem[];
  clients: ClientOption[];
}

export function ContractManager({ initialContracts, clients }: ContractManagerProps) {
  const { showSuccess, showError } = useAlert();
  const [contracts, setContracts] = useState<ContractItem[]>(initialContracts);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingContractId, setEditingContractId] = useState<string | null>(null);
  const [selectedContract, setSelectedContract] = useState<ContractItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [generatingInvoiceId, setGeneratingInvoiceId] = useState<string | null>(null);
  const [rollingForwardId, setRollingForwardId] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  // Filter & Sort State
  const [searchQuery, setSearchQuery] = useState("");
  const [clientFilter, setClientFilter] = useState("all");
  const [cycleFilter, setCycleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "amount_desc" | "expiry_asc" | "client_asc">("newest");

  const [formData, setFormData] = useState(() => ({
    clientId: clients[0]?.id || "",
    title: "",
    isOneTime: false,
    amountMajor: "25000",
    currency: "INR",
    billingCycle: "monthly",
    intervalCount: "1",
    anchorDay: "1",
    validFrom: new Date().toISOString().slice(0, 10),
    validTo: addTenurePresetToDate(new Date().toISOString().slice(0, 10), 12),
    taxProfile: "non_gst",
    activateImmediately: true,
  }));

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

  // Normalization helpers for MRR & ARR using shared tenure engine
  const getMonthlyNormalizedMinor = (c: ContractItem): number => {
    return calculateContractTenure(c, now).monthlyEquivalentMinor;
  };

  const getAnnualizedMinor = (c: ContractItem): number => {
    return calculateContractTenure(c, now).annualEquivalentMinor;
  };

  const getTenureMetrics = (c: ContractItem) => {
    return calculateContractTenure(c, now);
  };

  const formTenurePreview = useMemo(() => {
    const amountMinor = Math.round((Number(formData.amountMajor) || 0) * 100);
    return calculateContractTenure({
      billingCycle: formData.isOneTime ? "one_time" : formData.billingCycle,
      intervalCount: Number(formData.intervalCount) || 1,
      anchorDay: Number(formData.anchorDay) || 1,
      validFrom: formData.validFrom,
      validTo: formData.isOneTime ? formData.validFrom : formData.validTo,
      amountMinor,
      currency: formData.currency,
      status: "active",
    });
  }, [formData]);

  const getProjectedSchedule = (c: ContractItem) => {
    const schedule: Array<{ cycleIndex: number; dateStr: string; amountMinor: number; taxMinor: number; totalMinor: number }> = [];
    const baseDate = new Date(Math.max(now, c.validFrom || now));
    const anchor = Math.min(28, Math.max(1, c.anchorDay || 1));
    const isGst = c.taxProfile === "gst";
    const count = c.billingCycle === "one_time" ? 1 : 6;

    for (let i = 0; i < count; i++) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), anchor);
      const stepMonths =
        c.billingCycle === "quarterly"
          ? 3
          : c.billingCycle === "half_yearly"
          ? 6
          : c.billingCycle === "yearly"
          ? 12
          : 1;
      d.setMonth(d.getMonth() + i * stepMonths * Math.max(1, c.intervalCount || 1));
      const taxMinor = isGst ? Math.round(c.amountMinor * 0.18) : 0;
      schedule.push({
        cycleIndex: i + 1,
        dateStr: formatDate(d.getTime()),
        amountMinor: c.amountMinor,
        taxMinor,
        totalMinor: c.amountMinor + taxMinor,
      });
    }
    return schedule;
  };

  // Telemetry Calculations
  const telemetry = useMemo(() => {
    const activeList = contracts.filter((c) => c.status === "active" || c.status === "renewed");
    const mrrMinor = activeList.reduce((acc, c) => acc + getMonthlyNormalizedMinor(c), 0);
    const arrMinor = mrrMinor * 12;
    const expiring60Count = activeList.filter((c) => {
      const { daysRemaining } = getTenureMetrics(c);
      return daysRemaining >= 0 && daysRemaining <= 60;
    }).length;
    const gstContracts = contracts.filter((c) => c.taxProfile === "gst");
    const nonGstContracts = contracts.filter((c) => c.taxProfile !== "gst");
    const gstPct = contracts.length > 0 ? Math.round((gstContracts.length / contracts.length) * 100) : 0;

    return {
      activeCount: activeList.length,
      mrrMinor,
      arrMinor,
      expiring60Count,
      gstCount: gstContracts.length,
      nonGstCount: nonGstContracts.length,
      gstPct,
    };
  }, [contracts, now]);

  // Filtered & Sorted Contracts
  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = contracts.filter((c) => {
      if (q) {
        const matchCode = c.code.toLowerCase().includes(q);
        const matchTitle = c.title.toLowerCase().includes(q);
        const matchClient = c.clientName.toLowerCase().includes(q);
        if (!matchCode && !matchTitle && !matchClient) return false;
      }
      if (clientFilter !== "all" && c.clientId !== clientFilter) return false;
      if (cycleFilter !== "all" && c.billingCycle.toLowerCase() !== cycleFilter.toLowerCase()) return false;
      if (statusFilter !== "all") {
        if (statusFilter === "expiring_soon") {
          const { isExpiringSoon, isOverdueRenewal } = getTenureMetrics(c);
          if (!isExpiringSoon && !isOverdueRenewal) return false;
        } else if (c.status !== statusFilter) {
          return false;
        }
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "amount_desc") return b.amountMinor - a.amountMinor;
      if (sortBy === "expiry_asc") return (a.validTo || 0) - (b.validTo || 0);
      if (sortBy === "client_asc") return a.clientName.localeCompare(b.clientName);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [contracts, searchQuery, clientFilter, cycleFilter, statusFilter, sortBy, now]);

  const refreshContracts = async () => {
    try {
      const res = await fetch("/api/v1/admin/contracts");
      const data = (await res.json()) as { items?: ContractItem[] };
      if (data.items) {
        setContracts(data.items);
        if (selectedContract) {
          const updated = data.items.find((i) => i.id === selectedContract.id);
          if (updated) setSelectedContract(updated);
        }
      }
    } catch (err) {
      console.error("Failed to refresh contracts:", err);
    }
  };

  const openCreateContractModal = () => {
    setEditingContractId(null);
    const todayStr = new Date().toISOString().slice(0, 10);
    setFormData({
      clientId: clients[0]?.id || "",
      title: "",
      isOneTime: false,
      amountMajor: "25000",
      currency: "INR",
      billingCycle: "monthly",
      intervalCount: "1",
      anchorDay: "1",
      validFrom: todayStr,
      validTo: addTenurePresetToDate(todayStr, 12),
      taxProfile: "non_gst",
      activateImmediately: true,
    });
    setShowCreateModal(true);
  };

  const openEditContractModal = (contract: ContractItem) => {
    const isOneTime = contract.billingCycle === "one_time" || contract.billingCycle === "milestone";
    setEditingContractId(contract.id);
    setFormData({
      clientId: contract.clientId,
      title: contract.title,
      isOneTime,
      amountMajor: String(Math.round(contract.amountMinor / 100)),
      currency: contract.currency || "INR",
      billingCycle: isOneTime ? "monthly" : contract.billingCycle,
      intervalCount: String(contract.intervalCount || 1),
      anchorDay: String(contract.anchorDay || 1),
      validFrom: toDateInputValue(contract.validFrom),
      validTo: toDateInputValue(contract.validTo),
      taxProfile: contract.taxProfile || "non_gst",
      activateImmediately: contract.status === "active",
    });
    setShowCreateModal(true);
  };

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.clientId) {
      showError("Client Selection Required", "Please select a client before creating a contract.");
      return;
    }
    if (!formData.isOneTime && new Date(formData.validTo).getTime() <= new Date(formData.validFrom).getTime()) {
      showError("Invalid Date Range", "For recurring contracts, the End Date must be after the Start Date.");
      return;
    }
    try {
      setSubmitting(true);
      const amountMinor = Math.round(Number(formData.amountMajor) * 100);
      const selectedClient = clients.find((c) => c.id === formData.clientId);
      const effectiveCycle = formData.isOneTime ? "one_time" : formData.billingCycle;
      const endpoint = editingContractId
        ? `/api/v1/admin/contracts/${editingContractId}`
        : "/api/v1/admin/contracts";
      const method = editingContractId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          isOneTime: formData.isOneTime,
          billingCycle: effectiveCycle,
          validFrom: formData.validFrom,
          validTo: formData.isOneTime ? formData.validFrom : formData.validTo,
          amountMinor,
          intervalCount: formData.isOneTime ? 1 : Number(formData.intervalCount),
          anchorDay: Number(formData.anchorDay),
          activateImmediately: formData.activateImmediately,
        }),
      });
      const data = (await res.json()) as { contract: { id: string; title: string; code?: string; currency?: string }; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to save contract");

      showSuccess(
        editingContractId ? "Contract & Tenure Updated" : "Contract Created Successfully",
        `Contract '${data.contract.title}' has been saved with calculated tenure: ${formTenurePreview.tenureLabel}.`,
        [
          { label: "Contract Title", value: data.contract.title },
          { label: "Client", value: selectedClient?.name || "Client" },
          { label: "Engagement Type", value: formData.isOneTime ? "One-Time Engagement" : `${effectiveCycle.toUpperCase()} (Day ${formData.anchorDay})` },
          { label: "Calculated Tenure", value: formTenurePreview.tenureLabel },
          { label: "Total Contract Value (TCV)", value: kernelFormatCurrency(formTenurePreview.totalContractValueMinor, data.contract?.currency || formData.currency || "INR") },
        ]
      );
      setShowCreateModal(false);
      setEditingContractId(null);
      await refreshContracts();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save contract";
      showError("Contract Save Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivateContract = async (id: string, title: string) => {
    try {
      const res = await fetch(`/api/v1/admin/contracts/${id}/activate`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to activate contract");

      showSuccess(
        "Contract Activated",
        `Contract '${title}' is now ACTIVE. Automated billing generator and dunning schedules are actively tracking this contract.`,
        [
          { label: "Contract ID", value: id },
          { label: "Status", value: "ACTIVE" },
        ]
      );
      await refreshContracts();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to activate contract";
      showError("Activation Failed", msg);
    }
  };

  const handleGenerateCycleInvoice = async (contract: ContractItem) => {
    try {
      setGeneratingInvoiceId(contract.id);
      const dueDateIso = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
      const billingMode = contract.taxProfile === "gst" ? "gst" : "non_gst";

      // Try dedicated contract invoice endpoint first; fallback to standard admin invoice endpoint
      let res = await fetch(`/api/v1/contracts/${contract.id}/generate-invoice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        res = await fetch("/api/v1/admin/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: contract.clientId,
            contractId: contract.id,
            billingMode,
            currency: contract.currency || "INR",
            dueDate: dueDateIso,
            issueImmediately: true,
            notes: `Automated cycle billing for Contract ${contract.code} (${contract.title})`,
            lines: [
              {
                description: `${contract.title} — ${contract.billingCycle.replace(/_/g, " ").toUpperCase()} Retainer Cycle`,
                unitPriceMinor: contract.amountMinor,
                quantity: 1,
              },
            ],
          }),
        });
      }

      const data = (await res.json()) as { invoice?: { invoiceNumber?: string }; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to generate invoice for current cycle");

      const invNum = data.invoice?.invoiceNumber || `INV-${Date.now().toString().slice(-5)}`;
      showSuccess(
        "Cycle Invoice Generated & Issued",
        `Invoice ${invNum} was generated from Contract ${contract.code} and issued to ${contract.clientName}.`,
        [
          { label: "Invoice Number", value: invNum, copyable: true },
          { label: "Contract Code", value: contract.code },
          { label: "Client", value: contract.clientName },
          { label: "Cycle Amount", value: formatCurrency(contract.amountMinor, contract.currency) },
          { label: "Tax Mode", value: billingMode.toUpperCase() },
        ]
      );
      showToast(`Generated Invoice ${invNum} for ${contract.clientName}`, "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate cycle invoice";
      showError("Invoice Generation Failed", msg);
    } finally {
      setGeneratingInvoiceId(null);
    }
  };

  const handleRollForwardRenewal = async (contract: ContractItem) => {
    try {
      setRollingForwardId(contract.id);
      const res = await fetch(`/api/v1/admin/contracts/${contract.id}/autopilot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "roll_forward_renewal" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        contract?: { validFrom?: number; validTo?: number; status?: ContractItem["status"] };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to roll forward contract renewal");

      const updatedValidFrom = data.contract?.validFrom ?? contract.validTo;
      const tenureDurationMs = Math.max(86_400_000, (contract.validTo || 0) - (contract.validFrom || 0));
      const updatedValidTo = data.contract?.validTo ?? updatedValidFrom + tenureDurationMs;

      setContracts((prev) =>
        prev.map((c) =>
          c.id === contract.id
            ? {
                ...c,
                validFrom: updatedValidFrom,
                validTo: updatedValidTo,
                status: "active",
              }
            : c,
        ),
      );
      setSelectedContract((prev) =>
        prev && prev.id === contract.id
          ? {
              ...prev,
              validFrom: updatedValidFrom,
              validTo: updatedValidTo,
              status: "active",
            }
          : prev,
      );

      const newTenure = calculateContractTenure({
        ...contract,
        validFrom: updatedValidFrom,
        validTo: updatedValidTo,
        status: "active",
      });

      showSuccess(
        "Contract Tenure Rolled Forward",
        data.message || `Contract ${contract.code} (${contract.title}) has been renewed for ${newTenure.tenureLabel}.`,
        [
          { label: "Contract Code", value: contract.code },
          { label: "Client", value: contract.clientName },
          { label: "New Date Range", value: newTenure.dateRangeLabel },
          { label: "Calculated Tenure", value: newTenure.tenureLabel },
          { label: "Status", value: "ACTIVE" },
        ],
      );
      showToast(`Rolled forward tenure for ${contract.code}`, "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to roll forward contract tenure";
      showError("Roll-Forward Failed", msg);
    } finally {
      setRollingForwardId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Contract Code",
      "Title",
      "Client Name",
      "Status",
      "Billing Cycle",
      "Cycle Amount",
      "MRR Equivalent",
      "ARR Equivalent",
      "Currency",
      "Tax Profile",
      "Anchor Day",
      "Valid From",
      "Valid To",
      "Days Remaining",
    ];
    const rows = filteredContracts.map((c) => {
      const { daysRemaining } = getTenureMetrics(c);
      return [
        c.code,
        `"${c.title.replace(/"/g, '""')}"`,
        `"${c.clientName.replace(/"/g, '""')}"`,
        c.status.toUpperCase(),
        c.billingCycle,
        (c.amountMinor / 100).toFixed(2),
        (getMonthlyNormalizedMinor(c) / 100).toFixed(2),
        (getAnnualizedMinor(c) / 100).toFixed(2),
        c.currency || "INR",
        c.taxProfile.toUpperCase(),
        String(c.anchorDay),
        formatDate(c.validFrom),
        formatDate(c.validTo),
        String(daysRemaining),
      ].join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rsl-contracts-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredContracts.length} contract(s) to CSV`);
  };

  const getContractStatusTone = (status: ContractItem["status"]): StatusTone => {
    switch (status) {
      case "active":
      case "renewed":
        return "success";
      case "draft":
        return "warning";
      case "terminated":
      case "expired":
        return "neutral";
      default:
        return "neutral";
    }
  };

  const formatContractStatus = (status: string) =>
    status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 flex-1 space-y-6">
        <PageHeader
          title="Contracts & Retainer Suite"
          subtitle="ARR/MRR telemetry, tenure tracking, GST profiles, and automated cycle billing."
          actions={
            <>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleExportCsv}
                data-testid="export-contracts-csv"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={openCreateContractModal}
                data-testid="new-contract-btn"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Contract</span>
              </ActionButton>
            </>
          }
        />

        {/* Executive Commercial Telemetry Strip */}
        <MetricStrip columns={5}>
          <MetricItem
            label="Active Contracts"
            value={
              <span>
                {telemetry.activeCount}{" "}
                <span className="text-xs font-normal text-[var(--ink-muted)]">
                  / {contracts.length}
                </span>
              </span>
            }
            hint={`Across ${new Set(contracts.map((c) => c.clientId)).size} client tenant(s)`}
            tone="success"
          />
          <MetricItem
            label="Annualized Run-Rate (ARR)"
            value={formatCurrency(telemetry.arrMinor, "INR")}
            hint="Normalized annual contract value"
            tone="accent"
          />
          <MetricItem
            label="Normalized MRR"
            value={formatCurrency(telemetry.mrrMinor, "INR")}
            hint="Monthly recurring baseline"
          />
          <MetricItem
            label="Expiring ≤ 60 Days"
            value={telemetry.expiring60Count}
            hint={telemetry.expiring60Count > 0 ? "Upcoming renewal pipeline" : "All tenures healthy"}
            tone={telemetry.expiring60Count > 0 ? "warning" : "neutral"}
          />
          <MetricItem
            label="GST vs Non-GST Split"
            value={
              <span className="text-base sm:text-lg">
                {telemetry.gstCount} GST / {telemetry.nonGstCount} Non-GST
              </span>
            }
            hint={
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span>{telemetry.gstPct}% taxed</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden flex">
                  <div
                    className="bg-[var(--accent-signal)] h-full transition-[width]"
                    style={{ width: `${telemetry.gstPct}%` }}
                  />
                  <div
                    className="bg-emerald-500/70 h-full transition-[width]"
                    style={{ width: `${100 - telemetry.gstPct}%` }}
                  />
                </div>
              </div>
            }
          />
        </MetricStrip>

        {/* Contracts Table & Filter Command Bar */}
        <DataTableShell
          isEmpty={filteredContracts.length === 0}
          toolbar={
            <div className="w-full space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="relative lg:col-span-2 min-w-0">
                  <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by contract code, title, or client name..."
                    className="w-full pl-9 pr-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="contracts-search-input"
                  />
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                  <select
                    value={clientFilter}
                    onChange={(e) => setClientFilter(e.target.value)}
                    className="w-full px-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="contracts-client-filter"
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
                    value={cycleFilter}
                    onChange={(e) => setCycleFilter(e.target.value)}
                    className="w-full px-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="contracts-cycle-filter"
                  >
                    <option value="all">All Billing Cycles</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="half_yearly">Half-Yearly</option>
                    <option value="yearly">Yearly</option>
                    <option value="one_time">One-Time</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <ArrowUpDown className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="w-full px-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    data-testid="contracts-sort-select"
                  >
                    <option value="newest">Sort: Newest Created</option>
                    <option value="amount_desc">Sort: Value (High to Low)</option>
                    <option value="expiry_asc">Sort: Renewal / Expiry Soonest</option>
                    <option value="client_asc">Sort: Client Name (A to Z)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-3 pt-3 border-t border-[var(--border-hairline)]">
                <div
                  role="tablist"
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
                >
                  {[
                    { key: "all", label: "All Agreements" },
                    { key: "active", label: "Active" },
                    { key: "expiring_soon", label: "Expiring Soon" },
                    { key: "draft", label: "Draft" },
                    { key: "expired", label: "Expired" },
                    { key: "terminated", label: "Terminated" },
                  ].map((st) => {
                    const active = statusFilter === st.key;
                    return (
                      <button
                        key={st.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setStatusFilter(st.key)}
                        className={`inline-flex items-center px-3 min-h-7 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                        }`}
                        data-testid={`contract-status-pill-${st.key}`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                  Showing {filteredContracts.length} of {contracts.length} contract(s)
                </span>
              </div>
            </div>
          }
          emptyState={
            <div className="py-14 text-center space-y-2.5">
              <div className="w-11 h-11 mx-auto rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--ink-muted)]">
                <FileText className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                No contracts match these filters
              </p>
              <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
                Adjust your search or status filter, or create a new client agreement.
              </p>
            </div>
          }
        >
          <table className="w-full text-left border-collapse text-xs sm:text-sm" data-testid="contracts-table">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs text-[var(--ink-secondary)]">
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Contract Code / Title</th>
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Client</th>
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Tenure &amp; Date Range</th>
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Cycle / Total Value (TCV)</th>
                <th className="py-3.5 px-5 font-medium whitespace-nowrap">Status</th>
                <th className="py-3.5 px-5 font-medium text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredContracts.map((contract) => {
                const tenure = getTenureMetrics(contract);
                const { progressPct, daysRemaining, isExpiringSoon, isOverdueRenewal } = tenure;
                return (
                  <tr
                    key={contract.id}
                    onClick={() => setSelectedContract(contract)}
                    className="hover:bg-[var(--bg-subtle)]/45 transition-colors cursor-pointer"
                    data-testid={`contract-row-${contract.id}`}
                  >
                    <td className="py-3.5 px-5 max-w-[260px]">
                      <div
                        className="font-semibold text-[var(--ink-primary)] truncate"
                        title={contract.title}
                      >
                        {contract.title}
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-xs text-[var(--accent-signal)] font-mono font-semibold tabular-nums">
                          {contract.code}
                        </span>
                        <StatusPill tone={contract.taxProfile === "gst" ? "info" : "neutral"}>
                          {contract.taxProfile === "gst" ? "GST 18%" : "Non-GST"}
                        </StatusPill>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-sm font-medium text-[var(--ink-primary)] max-w-[200px]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] border border-[var(--border-hairline)] flex items-center justify-center text-[11px] font-bold font-mono shrink-0">
                          {contract.clientName.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="truncate" title={contract.clientName}>
                          {contract.clientName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-[var(--ink-secondary)] font-mono tabular-nums min-w-[230px]">
                      <div className="font-semibold text-[var(--ink-primary)] font-sans">
                        {tenure.tenureLabel}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] mt-0.5">
                        <Calendar className="w-3 h-3 shrink-0" />
                        <span>{tenure.dateRangeLabel}</span>
                      </div>
                      {!tenure.isOneTime && (
                        <>
                          <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden my-1.5">
                            <div
                              className={`h-full rounded-full transition-[width] ${
                                isOverdueRenewal
                                  ? "bg-rose-500"
                                  : isExpiringSoon
                                  ? "bg-amber-500"
                                  : "bg-[var(--accent-signal)]"
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[var(--ink-muted)]">{progressPct}% elapsed</span>
                            {isOverdueRenewal ? (
                              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                Renewal Due ({Math.abs(daysRemaining)}d past)
                              </span>
                            ) : isExpiringSoon ? (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                {daysRemaining} days left
                              </span>
                            ) : daysRemaining > 0 ? (
                              <span className="text-[var(--ink-secondary)]">{daysRemaining} days left</span>
                            ) : (
                              <span className="text-[var(--ink-muted)]">Ended</span>
                            )}
                          </div>
                        </>
                      )}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-semibold font-mono text-[var(--ink-primary)] tabular-nums">
                        {formatCurrency(contract.amountMinor, contract.currency || "INR")}
                      </div>
                      <div className="text-xs text-[var(--ink-secondary)] capitalize mt-0.5">
                        {tenure.isOneTime
                          ? "One-Time Fixed Delivery"
                          : `${getBillingCycleLabel(contract.billingCycle, contract.intervalCount)} (Day ${contract.anchorDay})`}
                      </div>
                      {!tenure.isOneTime && (
                        <div className="text-[11px] text-[var(--accent-signal)] font-mono tabular-nums mt-0.5">
                          TCV: {formatCurrency(tenure.totalContractValueMinor, contract.currency || "INR")} ({tenure.totalCycles} cycles)
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <StatusPill tone={getContractStatusTone(contract.status)}>
                        {formatContractStatus(contract.status)}
                      </StatusPill>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        {!tenure.isOneTime && (isExpiringSoon || isOverdueRenewal) && (
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => handleRollForwardRenewal(contract)}
                            loading={rollingForwardId === contract.id}
                            disabled={rollingForwardId === contract.id}
                            title="Roll forward tenure by full contract duration"
                            data-testid={`roll-forward-contract-${contract.id}`}
                          >
                            {rollingForwardId !== contract.id && <RefreshCw className="w-3.5 h-3.5" />}
                            <span>{rollingForwardId === contract.id ? "Rolling..." : "Roll-Forward"}</span>
                          </ActionButton>
                        )}
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditContractModal(contract)}
                          title="Edit Tenure / Date Range"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Edit Dates</span>
                        </ActionButton>
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedContract(contract)}
                          title="Inspect Contract & Schedule"
                          data-testid={`inspect-contract-${contract.id}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </ActionButton>
                        <a
                          href={`/api/v1/billing/contracts/${contract.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)] min-h-9 px-3 py-1.5 text-xs rounded-lg"
                          title="Download Master Services Agreement PDF"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </a>
                        {contract.status === "draft" ? (
                          <ActionButton
                            variant="primary"
                            size="sm"
                            onClick={() => handleActivateContract(contract.id, contract.title)}
                            data-testid={`activate-contract-${contract.id}`}
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Activate</span>
                          </ActionButton>
                        ) : (
                          <ActionButton
                            variant="primary"
                            size="sm"
                            onClick={() => handleGenerateCycleInvoice(contract)}
                            loading={generatingInvoiceId === contract.id}
                            disabled={generatingInvoiceId === contract.id}
                            title="Generate Invoice for Current Cycle"
                            data-testid={`generate-cycle-invoice-${contract.id}`}
                          >
                            {generatingInvoiceId !== contract.id && <Receipt className="w-3.5 h-3.5" />}
                            <span>{generatingInvoiceId === contract.id ? "Billing..." : "Bill Cycle"}</span>
                          </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableShell>
      </main>

      {/* Interactive Contract Inspector Drawer */}
      <FluidDrawer
        open={Boolean(selectedContract)}
        onClose={() => setSelectedContract(null)}
        title={selectedContract?.title}
        subtitle={
          selectedContract ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold text-[var(--accent-signal)]">
                {selectedContract.code}
              </span>
              <span>{selectedContract.clientName}</span>
              <StatusPill tone={getContractStatusTone(selectedContract.status)}>
                {formatContractStatus(selectedContract.status)}
              </StatusPill>
            </span>
          ) : undefined
        }
        maxWidthClass="max-w-xl"
        footer={
          selectedContract ? (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <a
                href={`/api/v1/billing/contracts/${selectedContract.id}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 font-semibold transition-colors cursor-pointer whitespace-nowrap bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)] min-h-9 px-3 py-1.5 text-xs rounded-lg"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Download MSA PDF</span>
              </a>
              <div className="flex flex-wrap items-center gap-2">
                {!getTenureMetrics(selectedContract).isOneTime && (
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleRollForwardRenewal(selectedContract)}
                    loading={rollingForwardId === selectedContract.id}
                    disabled={rollingForwardId === selectedContract.id}
                    data-testid="drawer-roll-forward-btn"
                  >
                    {rollingForwardId !== selectedContract.id && <RefreshCw className="w-3.5 h-3.5" />}
                    <span>{rollingForwardId === selectedContract.id ? "Rolling..." : "Roll-Forward Tenure"}</span>
                  </ActionButton>
                )}
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => openEditContractModal(selectedContract)}
                >
                  Edit Dates
                </ActionButton>
                {selectedContract.status === "draft" && (
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleActivateContract(selectedContract.id, selectedContract.title)}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Activate Contract</span>
                  </ActionButton>
                )}
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={() => handleGenerateCycleInvoice(selectedContract)}
                  loading={generatingInvoiceId === selectedContract.id}
                  disabled={generatingInvoiceId === selectedContract.id}
                  data-testid="drawer-generate-invoice-btn"
                >
                  {generatingInvoiceId !== selectedContract.id && <Sparkles className="w-3.5 h-3.5" />}
                  <span>
                    {generatingInvoiceId === selectedContract.id
                      ? "Generating Invoice..."
                      : "Generate Cycle Invoice"}
                  </span>
                </ActionButton>
              </div>
            </div>
          ) : undefined
        }
      >
        {selectedContract && (
          <div className="space-y-6">
            {(() => {
              const tenure = getTenureMetrics(selectedContract);
              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] min-w-0">
                      <span className="text-xs text-[var(--ink-secondary)] block">
                        {tenure.isOneTime ? "One-Time Value" : "Cycle Retainer"}
                      </span>
                      <span className="text-sm font-bold font-mono tabular-nums text-[var(--ink-primary)] mt-1 block truncate">
                        {formatCurrency(selectedContract.amountMinor, selectedContract.currency)}
                      </span>
                      <span className="text-[11px] text-[var(--ink-muted)] capitalize">
                        {tenure.isOneTime ? "Single Engagement" : `Per ${selectedContract.billingCycle.replace(/_/g, " ")}`}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] min-w-0">
                      <span className="text-xs text-[var(--ink-secondary)] block">Calculated Tenure</span>
                      <span className="text-sm font-bold text-[var(--accent-signal)] mt-1 block truncate">
                        {tenure.tenureLabel}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                        {tenure.dateRangeLabel}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] min-w-0">
                      <span className="text-xs text-[var(--ink-secondary)] block">Total Contract Value</span>
                      <span className="text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1 block truncate">
                        {formatCurrency(tenure.totalContractValueMinor, selectedContract.currency)}
                      </span>
                      <span className="text-[11px] text-[var(--ink-muted)]">
                        {selectedContract.taxProfile === "gst" ? "+ 18% GST applicable" : "Bill of Supply (0% Tax)"}
                      </span>
                    </div>
                  </div>

                  {/* Tenure Progress Card */}
                  <div className="p-4 rounded-xl border border-[var(--border-hairline)] space-y-2.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        Contract Tenure &amp; Schedule ({tenure.shortTenureLabel})
                      </span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          tenure.isOverdueRenewal
                            ? "text-rose-600 dark:text-rose-400"
                            : tenure.isExpiringSoon
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-[var(--accent-signal)]"
                        }`}
                      >
                        {tenure.remainingLabel}
                      </span>
                    </div>
                    {!tenure.isOneTime && (
                      <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            tenure.isOverdueRenewal
                              ? "bg-rose-500"
                              : tenure.isExpiringSoon
                              ? "bg-amber-500"
                              : "bg-[var(--accent-signal)]"
                          }`}
                          style={{ width: `${tenure.progressPct}%` }}
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap justify-between gap-2 text-[11px] text-[var(--ink-secondary)] font-mono tabular-nums">
                      <span>Start: {formatDate(selectedContract.validFrom)}</span>
                      <span>Next Billing: {tenure.nextBillingDateLabel}</span>
                      <span>{tenure.isOneTime ? "One-Time" : `End: ${formatDate(selectedContract.validTo)}`}</span>
                    </div>
                  </div>
                </>
              );
            })()}

            {/* Billing Schedule Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Projected Billing Schedule (Anchor Day {selectedContract.anchorDay})
                </h4>
                <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                  Tax: {selectedContract.taxProfile === "gst" ? "GST 18%" : "Non-GST"}
                </span>
              </div>
              <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[var(--bg-subtle)]/70 text-[var(--ink-secondary)] border-b border-[var(--border-hairline)]">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Cycle</th>
                      <th className="py-2.5 px-3 font-medium">Scheduled Date</th>
                      <th className="py-2.5 px-3 text-right font-medium">Base</th>
                      <th className="py-2.5 px-3 text-right font-medium">GST</th>
                      <th className="py-2.5 px-3 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)] font-mono tabular-nums">
                    {getProjectedSchedule(selectedContract).map((row) => (
                      <tr key={row.cycleIndex}>
                        <td className="py-2.5 px-3 font-semibold text-[var(--ink-primary)]">
                          #{row.cycleIndex}
                        </td>
                        <td className="py-2.5 px-3 text-[var(--ink-secondary)]">{row.dateStr}</td>
                        <td className="py-2.5 px-3 text-right">
                          {formatCurrency(row.amountMinor, selectedContract.currency)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[var(--ink-muted)]">
                          {formatCurrency(row.taxMinor, selectedContract.currency)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[var(--ink-primary)]">
                          {formatCurrency(row.totalMinor, selectedContract.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </FluidDrawer>

      {/* Create / Edit Contract & Tenure Modal */}
      <FluidModal
        open={showCreateModal}
        onClose={() => {
          if (!submitting) {
            setShowCreateModal(false);
            setEditingContractId(null);
          }
        }}
        title={editingContractId ? "Edit contract & tenure" : "Create new contract"}
        subtitle="Select a One-Time engagement or a Date Range contract to auto-calculate tenure."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateContract} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Select Client *
            </label>
            <select
              required
              disabled={Boolean(editingContractId)}
              value={formData.clientId}
              onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] disabled:opacity-60 transition-colors"
              data-testid="contract-client-select"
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
              Contract Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Master Services Agreement & Cloud Retainer"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              data-testid="contract-title-input"
            />
          </div>

          {/* One-Time vs Date Range Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
              Engagement Type *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  setFormData({
                    ...formData,
                    isOneTime: true,
                    billingCycle: "one_time",
                  })
                }
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  formData.isOneTime
                    ? "border-[var(--accent-signal)] bg-[var(--accent-signal-soft)]"
                    : "border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--ink-primary)]">One-Time Engagement</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      formData.isOneTime
                        ? "border-[var(--accent-signal)] bg-[var(--accent-signal)]"
                        : "border-[var(--border-strong)]"
                    }`}
                  >
                    {formData.isOneTime && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-1">
                  Single fixed-fee delivery without recurring renewal dates.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setFormData({
                    ...formData,
                    isOneTime: false,
                    billingCycle: formData.billingCycle === "one_time" ? "monthly" : formData.billingCycle,
                    validTo:
                      formData.validTo <= formData.validFrom
                        ? addTenurePresetToDate(formData.validFrom, 12)
                        : formData.validTo,
                  })
                }
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  !formData.isOneTime
                    ? "border-[var(--accent-signal)] bg-[var(--accent-signal-soft)]"
                    : "border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--ink-primary)]">Recurring / Date Range</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      !formData.isOneTime
                        ? "border-[var(--accent-signal)] bg-[var(--accent-signal)]"
                        : "border-[var(--border-strong)]"
                    }`}
                  >
                    {!formData.isOneTime && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-1">
                  Select Start &amp; End dates — tenure &amp; total value calculate automatically.
                </p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Currency *
              </label>
              <select
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              >
                {SUPPORTED_CURRENCY_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                {formData.isOneTime ? `One-Time Amount (${formData.currency}) *` : `Cycle Amount (${formData.currency}) *`}
              </label>
              <input
                type="number"
                required
                min="0"
                placeholder="25000"
                value={formData.amountMajor}
                onChange={(e) => setFormData({ ...formData, amountMajor: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="contract-amount-input"
              />
            </div>
            {!formData.isOneTime ? (
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Billing Cycle
                </label>
                <select
                  value={formData.billingCycle}
                  onChange={(e) => setFormData({ ...formData, billingCycle: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                  data-testid="contract-cycle-select"
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="half_yearly">Half-Yearly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Effective Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.validFrom}
                  onChange={(e) => setFormData({ ...formData, validFrom: e.target.value, validTo: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                />
              </div>
            )}
          </div>

          {!formData.isOneTime && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-signal)]" />
                  Contract Date Range
                </span>
                <div className="flex items-center gap-1">
                  {[
                    { label: "+3M", months: 3 },
                    { label: "+6M", months: 6 },
                    { label: "+1Y", months: 12 },
                    { label: "+2Y", months: 24 },
                    { label: "+3Y", months: 36 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          validTo: addTenurePresetToDate(formData.validFrom, preset.months),
                        })
                      }
                      className="px-2 py-1 rounded-md text-[11px] font-mono font-semibold bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--accent-signal)] hover:bg-[var(--accent-signal-soft)] transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Start Date (Valid From) *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.validFrom}
                    onChange={(e) => setFormData({ ...formData, validFrom: e.target.value })}
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    End Date (Valid To) *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.validTo}
                    onChange={(e) => setFormData({ ...formData, validTo: e.target.value })}
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Live Auto-Calculated Tenure Preview */}
          <div className="p-3.5 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                Auto-Calculated Tenure &amp; Valuation
              </span>
              <StatusPill tone="info">{formTenurePreview.tenureLabel}</StatusPill>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] min-w-0">
                <span className="text-[11px] text-[var(--ink-muted)] block">Calculated Tenure</span>
                <span className="font-bold text-[var(--ink-primary)] block truncate">{formTenurePreview.shortTenureLabel}</span>
                <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)] block truncate">{formTenurePreview.dateRangeLabel}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] min-w-0">
                <span className="text-[11px] text-[var(--ink-muted)] block">Billing Cycles</span>
                <span className="font-bold font-mono tabular-nums text-[var(--ink-primary)] block truncate">
                  {formTenurePreview.isOneTime ? "1 (Single)" : `${formTenurePreview.totalCycles} Cycles`}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)] block truncate">
                  Next: {formTenurePreview.nextBillingDateLabel}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] min-w-0">
                <span className="text-[11px] text-[var(--ink-muted)] block">Total Contract Value</span>
                <span className="font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 block truncate">
                  {formatCurrency(formTenurePreview.totalContractValueMinor, formData.currency)}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)] block truncate">
                  {formTenurePreview.isOneTime
                    ? "Fixed Total"
                    : `MRR: ${formatCurrency(formTenurePreview.monthlyEquivalentMinor, formData.currency)}`}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {!formData.isOneTime && (
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Anchor Day (1-31)
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={formData.anchorDay}
                  onChange={(e) => setFormData({ ...formData, anchorDay: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                />
              </div>
            )}
            <div className={formData.isOneTime ? "col-span-2" : ""}>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Tax Profile
              </label>
              <select
                value={formData.taxProfile}
                onChange={(e) => setFormData({ ...formData, taxProfile: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              >
                <option value="non_gst">Non-GST</option>
                <option value="gst">GST (18%)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowCreateModal(false);
                setEditingContractId(null);
              }}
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
              data-testid="submit-create-contract"
            >
              {submitting
                ? "Saving..."
                : editingContractId
                ? "Save Contract & Tenure"
                : "Create Agreement"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>
    </div>
  );
}
