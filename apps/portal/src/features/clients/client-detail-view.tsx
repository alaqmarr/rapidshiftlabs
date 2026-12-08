"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Key,
  Mail,
  Receipt,
  Globe,
  Plus,
  ExternalLink,
  Shield,
  AlertTriangle,
  Sparkles,
  Eye,
  EyeOff,
  Edit2,
  RefreshCw,
  GitBranch,
  Calendar,
  FileText,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { IosSpinner } from "@/components/ui/ios-spinner";
import {
  PageHeader,
  MetricStrip,
  MetricItem,
  SurfacePanel,
  DataTableShell,
  StatusPill,
  SegmentedTabs,
  ActionButton,
  FluidModal,
  type StatusTone,
} from "@/components/ui/rsl-kit";
import {
  INDIAN_STATES,
  SUPPORTED_COUNTRIES,
  SUPPORTED_CURRENCY_LIST,
  validatePincode,
  validateGstin,
  validatePan,
  formatCurrency as kernelFormatCurrency,
  getCurrencySymbol,
} from "@/lib/currency";
import {
  calculateContractTenure,
  pickPrimaryClientContract,
  addTenurePresetToDate,
  toDateInputValue,
} from "@/lib/contract-tenure";

export interface ClientDetailProps {
  client: {
    id: string;
    name: string;
    slug: string;
    gstin?: string;
    pan?: string;
    billingMode: "gst" | "non_gst";
    currency: string;
    status: "active" | "inactive" | "suspended";
    city?: string;
    state?: string;
    addressLine1?: string;
    addressLine2?: string;
    postalCode?: string;
    country?: string;
    notes?: string;
    githubRepo?: string;
    githubBranch?: string;
    createdAt: number;
    contacts: Array<{ id: string; name: string; email: string; phone?: string; isPrimary: boolean }>;
    projects: Array<{ id: string; name: string; slug: string; status: string }>;
    portalUsers: Array<{ id: string; name: string; email: string; role: string; status: string; createdAt: number }>;
  };
  contracts: Array<{
    id: string;
    code: string;
    title?: string;
    amountMinor: number;
    currency: string;
    billingCycle: string;
    intervalCount?: number;
    anchorDay?: number;
    autoRenew?: boolean;
    taxProfile?: string;
    notes?: string;
    status: string;
    validFrom: number;
    validTo: number;
    createdAt: number;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    status: string;
    totalMinor: number;
    balanceDueMinor: number;
    dueDate: number;
    issuedAt?: number;
    createdAt: number;
  }>;
  payments: Array<{
    id: string;
    amountMinor: number;
    currency: string;
    method: string;
    reference?: string;
    paymentDate: number;
    notes?: string;
  }>;
  apiKeys: Array<{
    id: string;
    keyPrefix: string;
    name: string;
    scopes: string[];
    status: string;
    createdAt: number;
    lastUsedAt?: number;
  }>;
  billingSummary: {
    totalBilledMinor: number;
    totalPaidMinor: number;
    outstandingMinor: number;
    overdueCount: number;
    activeInvoicesCount: number;
  };
  entitlement?: {
    status: string;
    allowed: boolean;
    reason?: string;
    manualOverride?: { mode: string };
  };
  monitoredDomains: Array<{
    id: string;
    hostname: string;
    status: string;
    sslStatus: string;
    dnsStatus: string;
    lastCheckedAt?: number;
  }>;
  healthReport?: {
    overallScore: number;
    tier: "EXCELLENT" | "GOOD" | "AT_RISK" | "CRITICAL";
    summary: string;
    factors: {
      billing: { name: string; weightPercent: number; score: number; status: string; details: string };
      fleet: { name: string; weightPercent: number; score: number; status: string; details: string };
      monitoring: { name: string; weightPercent: number; score: number; status: string; details: string };
      support: { name: string; weightPercent: number; score: number; status: string; details: string };
    };
    recommendations: string[];
  };
}

export function ClientDetailView({
  client: initialClient,
  contracts,
  invoices,
  payments,
  apiKeys,
  billingSummary,
  entitlement,
  monitoredDomains,
  healthReport,
}: ClientDetailProps) {
  const [client, setClient] = useState(initialClient);
  const [activeTab, setActiveTab] = useState<
    "users" | "overview" | "contracts" | "invoices" | "payments" | "apiKeys" | "monitoring"
  >("users");

  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [credentialMode, setCredentialMode] = useState<"direct" | "invite">("direct");
  const [credentialsForm, setCredentialsForm] = useState({
    name: client.contacts[0]?.name || "",
    email: client.contacts[0]?.email || "",
    password: "",
    role: "client_admin" as "client_admin" | "client_member",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    name: client.name,
    slug: client.slug,
    country: client.country || "IN",
    currency: client.currency || "INR",
    billingMode: client.billingMode,
    gstin: client.gstin || "",
    pan: client.pan || "",
    addressLine1: client.addressLine1 || "",
    addressLine2: client.addressLine2 || "",
    city: client.city || "",
    state: client.state || (client.country === "IN" || !client.country ? "Karnataka" : ""),
    postalCode: client.postalCode || "",
    status: client.status,
    githubRepo: (client as any).githubRepo || "",
    githubBranch: (client as any).githubBranch || "main",
  });
  const [editFormErrors, setEditFormErrors] = useState<{
    gstin?: string;
    pan?: string;
    postalCode?: string;
  }>({});

  const [contractsList, setContractsList] = useState(contracts);
  const [invoicesList, setInvoicesList] = useState(invoices);
  const [paymentsList, setPaymentsList] = useState(payments);
  const [apiKeysList, setApiKeysList] = useState(apiKeys);
  const [domainsList, setDomainsList] = useState(monitoredDomains);
  const [checkingDomainId, setCheckingDomainId] = useState<string | null>(null);
  const [currentEntitlement, setCurrentEntitlement] = useState(entitlement);
  const [currentSummary, setCurrentSummary] = useState(billingSummary);

  // Modals for actions on this client page
  const [showContractModal, setShowContractModal] = useState(false);
  const [editingContractId, setEditingContractId] = useState<string | null>(null);
  const [contractForm, setContractForm] = useState({
    title: "Engineering Retainer & SLA",
    isOneTime: false,
    amountMajor: "25000",
    billingCycle: "monthly",
    intervalCount: 1,
    anchorDay: new Date().getDate(),
    validFrom: new Date().toISOString().slice(0, 10),
    validTo: addTenurePresetToDate(new Date().toISOString().slice(0, 10), 12),
    autoRenew: true,
    activateImmediately: true,
    taxProfile: client.billingMode === "gst" ? "gst" : "non_gst",
  });

  const liveModalTenure = calculateContractTenure({
    billingCycle: contractForm.isOneTime ? "one_time" : contractForm.billingCycle,
    validFrom: contractForm.validFrom,
    validTo: contractForm.isOneTime ? contractForm.validFrom : contractForm.validTo,
    amountMinor: Math.round(Number(contractForm.amountMajor || 0) * 100),
    intervalCount: Number(contractForm.intervalCount || 1),
    anchorDay: Number(contractForm.anchorDay || 1),
    status: "active",
  });

  const primaryClientContract = pickPrimaryClientContract(contractsList);
  const primaryClientTenure = primaryClientContract
    ? calculateContractTenure({
        billingCycle: primaryClientContract.billingCycle,
        validFrom: primaryClientContract.validFrom,
        validTo: primaryClientContract.validTo,
        amountMinor: primaryClientContract.amountMinor,
        intervalCount: primaryClientContract.intervalCount,
        anchorDay: primaryClientContract.anchorDay,
        status: primaryClientContract.status,
      })
    : null;

  const openNewContractModal = () => {
    const todayStr = new Date().toISOString().slice(0, 10);
    setEditingContractId(null);
    setContractForm({
      title: `${client.name} — Engineering Retainer & SLA`,
      isOneTime: false,
      amountMajor: "25000",
      billingCycle: "monthly",
      intervalCount: 1,
      anchorDay: new Date().getDate(),
      validFrom: todayStr,
      validTo: addTenurePresetToDate(todayStr, 12),
      autoRenew: true,
      activateImmediately: true,
      taxProfile: client.billingMode === "gst" ? "gst" : "non_gst",
    });
    setShowContractModal(true);
  };

  const openEditContractModal = (c: ClientDetailProps["contracts"][number]) => {
    const isOneTime = c.billingCycle === "one_time" || c.billingCycle === "milestone";
    const startStr = toDateInputValue(c.validFrom);
    const endStr = isOneTime
      ? addTenurePresetToDate(startStr, 12)
      : toDateInputValue(c.validTo);
    setEditingContractId(c.id);
    setContractForm({
      title: c.title || `${client.name} — ${c.code}`,
      isOneTime,
      amountMajor: String(Math.round((c.amountMinor || 0) / 100)),
      billingCycle: isOneTime ? "monthly" : c.billingCycle === "annual" ? "yearly" : c.billingCycle,
      intervalCount: c.intervalCount || 1,
      anchorDay: c.anchorDay || new Date(c.validFrom).getDate() || 1,
      validFrom: startStr,
      validTo: endStr,
      autoRenew: Boolean(c.autoRenew),
      activateImmediately: c.status === "active",
      taxProfile: (c.taxProfile || (client.billingMode === "gst" ? "gst" : "non_gst")) as any,
    });
    setShowContractModal(true);
  };

  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState({
    description: "Cloud Engineering & Architectural Retainer",
    amountMajor: "25000",
    dueDate: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
    billingMode: client.billingMode,
    issueImmediately: true,
  });

  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [apiKeyForm, setApiKeyForm] = useState({
    name: "Production Access Gate",
    type: "secret" as "secret" | "publishable",
    scopes: ["access:read"],
  });

  const [showDomainModal, setShowDomainModal] = useState(false);
  const [domainForm, setDomainForm] = useState({
    name: `${client.name} Web App`,
    hostname: `${client.slug}.rapidshift.app`,
    port: "443",
  });

  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [overrideForm, setOverrideForm] = useState({
    mode: ((entitlement as any)?.manualOverride?.mode || "allow") as "allow" | "block" | "maintenance",
    validUntil: "",
    note: (entitlement as any)?.reason || "",
  });

  const generateStrongPassword = () => {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*";
    let pwd = "RSL-";
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  };

  const { showSuccess, showError, showAlert } = useAlert();

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractForm.isOneTime && new Date(contractForm.validTo).getTime() <= new Date(contractForm.validFrom).getTime()) {
      showError("Invalid Date Range", "For a recurring/term contract, the End Date (Valid To) must be after the Start Date (Valid From).");
      return;
    }
    try {
      setSubmitting(true);
      const amountMinor = Math.round(Number(contractForm.amountMajor) * 100);
      const effectiveCycle = contractForm.isOneTime ? "one_time" : contractForm.billingCycle;

      if (editingContractId) {
        const res = await fetch(`/api/v1/admin/contracts/${editingContractId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: contractForm.title,
            isOneTime: contractForm.isOneTime,
            amountMinor,
            currency: client.currency || "INR",
            billingCycle: effectiveCycle,
            intervalCount: Number(contractForm.intervalCount || 1),
            anchorDay: Number(contractForm.anchorDay || 1),
            validFrom: contractForm.validFrom,
            validTo: contractForm.isOneTime ? contractForm.validFrom : contractForm.validTo,
            autoRenew: contractForm.isOneTime ? false : contractForm.autoRenew,
            taxProfile: contractForm.taxProfile === "gst" || contractForm.taxProfile === "gst_18" ? "gst" : "non_gst",
            status: contractForm.activateImmediately ? "active" : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update contract");

        setContractsList((prev) =>
          prev.map((item) =>
            item.id === editingContractId
              ? {
                  ...item,
                  title: data.contract.title,
                  amountMinor: data.contract.amountMinor,
                  billingCycle: data.contract.billingCycle,
                  validFrom: data.contract.validFrom,
                  validTo: data.contract.validTo,
                  anchorDay: data.contract.anchorDay,
                  status: data.contract.status,
                }
              : item,
          ),
        );
        setShowContractModal(false);
        setEditingContractId(null);

        showSuccess(
          "Contract & Tenure Updated",
          `Updated '${contractForm.title}' (${data.contract.code}) for ${client.name}.`,
          [
            { label: "Engagement Mode", value: contractForm.isOneTime ? "One-Time Engagement" : `Recurring (${liveModalTenure.cycleLabel})` },
            { label: "Calculated Tenure", value: liveModalTenure.tenureLabel },
            { label: "Date Range", value: liveModalTenure.dateRangeLabel },
            { label: "Total Contract Value", value: formatCurrency(liveModalTenure.totalContractValueMinor) },
          ],
        );
        return;
      }

      const res = await fetch("/api/v1/admin/contracts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: client.id,
          title: contractForm.title,
          isOneTime: contractForm.isOneTime,
          amountMinor,
          currency: client.currency || "INR",
          billingCycle: effectiveCycle,
          intervalCount: Number(contractForm.intervalCount),
          anchorDay: Number(contractForm.anchorDay),
          validFrom: contractForm.validFrom,
          validTo: contractForm.isOneTime ? contractForm.validFrom : contractForm.validTo,
          autoRenew: contractForm.isOneTime ? false : contractForm.autoRenew,
          activateImmediately: contractForm.activateImmediately,
          taxProfile: contractForm.taxProfile === "gst" || contractForm.taxProfile === "gst_18" ? "gst" : "non_gst",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create contract");

      const newContract = {
        id: data.contract.id,
        code: data.contract.code,
        title: data.contract.title,
        amountMinor,
        currency: client.currency || "INR",
        billingCycle: data.contract.billingCycle || effectiveCycle,
        anchorDay: data.contract.anchorDay || Number(contractForm.anchorDay),
        status: data.contract.status || (contractForm.activateImmediately ? "active" : "draft"),
        validFrom: data.contract.validFrom || new Date(contractForm.validFrom).getTime(),
        validTo: data.contract.validTo || new Date(contractForm.validTo).getTime(),
        createdAt: Date.now(),
      };
      setContractsList((prev) => [newContract, ...prev]);
      setShowContractModal(false);

      showSuccess(
        "Contract Created Successfully",
        `New contract '${contractForm.title}' (${data.contract.code}) was configured for ${client.name}.`,
        [
          { label: "Contract Code", value: data.contract.code, copyable: true },
          { label: "Engagement Mode", value: contractForm.isOneTime ? "One-Time Engagement" : `${liveModalTenure.cycleLabel} Retainer` },
          { label: "Calculated Tenure", value: liveModalTenure.tenureLabel },
          { label: "Date Window", value: liveModalTenure.dateRangeLabel },
          { label: "Total Contract Value", value: formatCurrency(liveModalTenure.totalContractValueMinor) },
        ],
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save contract";
      showError("Contract Save Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivateClientContract = async (c: ClientDetailProps["contracts"][number]) => {
    try {
      const res = await fetch(`/api/v1/admin/contracts/${c.id}/activate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to activate contract");
      setContractsList((prev) =>
        prev.map((item) => (item.id === c.id ? { ...item, status: "active" } : item)),
      );
      showSuccess("Contract Activated", `Contract ${c.code} is now active and tracking tenure.`);
    } catch (err: unknown) {
      showError("Activation Failed", err instanceof Error ? err.message : "Unable to activate");
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const unitPriceMinor = Math.round(Number(invoiceForm.amountMajor) * 100);
      const res = await fetch("/api/v1/admin/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: client.id,
          billingMode: invoiceForm.billingMode,
          dueDate: invoiceForm.dueDate,
          issueImmediately: invoiceForm.issueImmediately,
          lines: [
            {
              description: invoiceForm.description,
              unitPriceMinor,
              quantity: 1,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create invoice");

      const newInv = {
        id: data.invoice.id,
        invoiceNumber: data.invoice.invoiceNumber,
        status: data.invoice.status || (invoiceForm.issueImmediately ? "issued" : "draft"),
        totalMinor: data.invoice.totalMinor || unitPriceMinor,
        balanceDueMinor: data.invoice.balanceMinor || unitPriceMinor,
        dueDate: new Date(invoiceForm.dueDate).getTime(),
        issuedAt: invoiceForm.issueImmediately ? Date.now() : undefined,
        createdAt: Date.now(),
      };
      setInvoicesList((prev) => [newInv, ...prev]);
      setCurrentSummary((prev) => ({
        ...prev,
        totalBilledMinor: prev.totalBilledMinor + newInv.totalMinor,
        outstandingMinor: prev.outstandingMinor + newInv.balanceDueMinor,
        activeInvoicesCount: prev.activeInvoicesCount + 1,
      }));
      setShowInvoiceModal(false);

      showSuccess(
        "Invoice Generated",
        `Invoice ${data.invoice.invoiceNumber} has been generated for ${client.name}.`,
        [
          { label: "Invoice Number", value: data.invoice.invoiceNumber, copyable: true },
          { label: "Amount Due", value: formatCurrency(newInv.totalMinor) },
          { label: "Due Date", value: invoiceForm.dueDate },
          { label: "Status", value: newInv.status.toUpperCase() },
        ]
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate invoice";
      showError("Invoice Generation Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await fetch("/api/v1/admin/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: client.id,
          name: apiKeyForm.name,
          type: apiKeyForm.type,
          scopes: apiKeyForm.scopes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate API key");

      const newKey = {
        id: data.apiKey.id,
        keyPrefix: data.apiKey.keyPrefix,
        name: data.apiKey.name,
        scopes: Array.isArray(data.apiKey.scopes) ? data.apiKey.scopes : Array.from(data.apiKey.scopes || []),
        status: "active",
        createdAt: Date.now(),
      };
      setApiKeysList((prev) => [newKey, ...prev]);
      setShowApiKeyModal(false);

      showSuccess(
        "API Key Generated",
        `A new ${apiKeyForm.type} API key was created for ${client.name}. Copy the secret key value below now. It will never be displayed again.`,
        [
          { label: "Key Name", value: apiKeyForm.name },
          { label: "Key Type", value: apiKeyForm.type.toUpperCase() },
          { label: "Secret Key", value: data.rawKey, copyable: true, isMonospace: true },
          { label: "Key Prefix", value: data.apiKey.keyPrefix },
          { label: "Scopes", value: apiKeyForm.scopes.join(", ") },
        ],
        data.rawKey
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate API key";
      showError("Key Generation Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await fetch("/api/v1/admin/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: client.id,
          name: domainForm.name,
          hostname: domainForm.hostname,
          port: Number(domainForm.port) || 443,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to register domain");

      const newDom = {
        id: data.domain.id,
        hostname: data.domain.hostname,
        status: data.domain.status || "pending",
        sslStatus: data.domain.sslStatus || "pending",
        dnsStatus: data.domain.dnsStatus || "pending",
        lastCheckedAt: undefined,
      };
      setDomainsList((prev) => [newDom, ...prev]);
      setShowDomainModal(false);

      showSuccess(
        "Domain Registered for Monitoring",
        `Domain ${domainForm.hostname} is now enrolled in daemon checks (HTTP, SSL certificate, and DNS).`,
        [
          { label: "Hostname", value: domainForm.hostname, copyable: true },
          { label: "Service Name", value: domainForm.name },
          { label: "Port", value: String(domainForm.port) },
        ]
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to register domain";
      showError("Domain Registration Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunDomainCheck = async (domainId: string, hostname: string) => {
    setCheckingDomainId(domainId);
    try {
      const res = await fetch(`/api/v1/admin/domains/${domainId}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkType: "all" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Diagnostic check failed");

      if (data.domain) {
        setDomainsList((prev) =>
          prev.map((d) =>
            d.id === domainId
              ? {
                  ...d,
                  status: data.domain.status,
                  sslStatus: data.domain.sslStatus || "pending",
                  dnsStatus: data.domain.dnsStatus || "pending",
                  lastCheckedAt: data.domain.lastHttpCheckAt,
                }
              : d
          )
        );
        showSuccess(
          "Diagnostics Verification Complete",
          `Live probe passed for '${hostname}'. Health status: ${data.domain.status.toUpperCase()}.`,
          [
            { label: "Hostname", value: hostname },
            { label: "Status", value: data.domain.status.toUpperCase() },
            { label: "HTTP Latency", value: data.domain.lastLatencyMs ? `${data.domain.lastLatencyMs}ms` : "OK" },
            { label: "SSL Certificate", value: data.domain.sslStatus ? `${data.domain.sslStatus.toUpperCase()} (${data.domain.sslDaysRemaining ?? 0}d left)` : "Pending" },
            { label: "DNS Status", value: data.domain.dnsStatus || "Pending" },
          ]
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Diagnostics check failed";
      showError("Diagnostics Check Failed", msg);
    } finally {
      setCheckingDomainId(null);
    }
  };

  const handleSetOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const validUntilTs = overrideForm.validUntil ? new Date(overrideForm.validUntil).getTime() : null;
      const res = await fetch(`/api/v1/admin/entitlements/${client.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: overrideForm.mode,
          validUntil: validUntilTs,
          note: overrideForm.note,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to set override");

      setCurrentEntitlement({
        status: overrideForm.mode === "allow" ? "active" : overrideForm.mode === "block" ? "blocked" : "maintenance",
        allowed: overrideForm.mode === "allow",
        reason: overrideForm.note,
        manualOverride: { mode: overrideForm.mode },
      });
      setShowOverrideModal(false);

      showSuccess(
        "Access Gate Override Applied",
        `Entitlement state for ${client.name} is now manually overridden to '${overrideForm.mode.toUpperCase()}'.`,
        [
          { label: "Client", value: client.name },
          { label: "Override Mode", value: overrideForm.mode.toUpperCase() },
          { label: "Access Status", value: overrideForm.mode === "allow" ? "ALLOWED (Pass Issued)" : "BLOCKED" },
          ...(overrideForm.validUntil ? [{ label: "Expires At", value: overrideForm.validUntil }] : []),
        ]
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to apply gate override";
      showError("Override Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearOverride = async () => {
    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/admin/entitlements/${client.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to clear override");

      setCurrentEntitlement({
        status: "active",
        allowed: true,
        reason: undefined,
        manualOverride: undefined,
      });
      setShowOverrideModal(false);

      showSuccess(
        "Gate Override Removed",
        `Manual override was removed for ${client.name}. Access gating is now evaluated dynamically based on contract & invoice status.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to clear override";
      showError("Clear Override Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const payload: { name: string; email: string; role: string; password?: string } = {
        name: credentialsForm.name,
        email: credentialsForm.email,
        role: credentialsForm.role,
      };

      if (credentialMode === "direct" && credentialsForm.password.trim()) {
        payload.password = credentialsForm.password.trim();
      }

      const res = await fetch(`/api/v1/admin/clients/${client.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        user?: { id: string; email: string; name: string; password?: string; tempPassword?: string };
        error?: string;
      };

      if (!res.ok) throw new Error(data.error || "Failed to create credentials");

      const finalPassword =
        credentialMode === "direct"
          ? credentialsForm.password || data.user?.password
          : data.user?.password || data.user?.tempPassword;
      const portalUrl = typeof window !== "undefined" ? `${window.location.origin}/portal/login` : "/portal/login";

      const copyPayload = `RapidShift Labs Client Portal Access\nOrganization: ${client.name}\nLogin URL: ${portalUrl}\nEmail: ${data.user?.email || credentialsForm.email}${finalPassword ? `\nPassword: ${finalPassword}` : ""}`;

      showSuccess(
        credentialMode === "direct" ? "Client Credentials Created" : "Client Portal Invitation Sent",
        `User account is now registered for ${client.name}. Credentials can be copied and shared below.`,
        [
          { label: "Organization", value: client.name },
          { label: "User Name", value: credentialsForm.name },
          { label: "Login Email", value: data.user?.email || credentialsForm.email, copyable: true },
          ...(finalPassword
            ? [{ label: "Password", value: finalPassword, copyable: true, isMonospace: true }]
            : []),
          { label: "Portal URL", value: portalUrl, copyable: true },
        ],
        copyPayload,
      );

      setShowCredentialsModal(false);
      setCredentialsForm({
        name: "",
        email: "",
        password: "",
        role: "client_admin",
      });

      // Update local portal users list
      if (data.user) {
        setClient((prev) => {
          const exists = prev.portalUsers.some(
            (u) => u.email.toLowerCase() === data.user!.email.toLowerCase()
          );
          const updatedUsers = exists
            ? prev.portalUsers.map((u) =>
                u.email.toLowerCase() === data.user!.email.toLowerCase()
                  ? { ...u, name: data.user!.name, role: payload.role, status: "active" as const }
                  : u
              )
            : [
                ...prev.portalUsers,
                {
                  id: data.user!.id,
                  name: data.user!.name,
                  email: data.user!.email,
                  role: payload.role,
                  status: "active" as const,
                  createdAt: Date.now(),
                },
              ];
          return { ...prev, portalUsers: updatedUsers };
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create credentials";
      showError("Credential Creation Failed", msg, [
        { label: "Client ID", value: client.id },
        { label: "Target Email", value: credentialsForm.email },
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { gstin?: string; pan?: string; postalCode?: string } = {};

    // Validate pincode if entered
    if (editFormData.postalCode.trim()) {
      const pinResult = validatePincode(editFormData.postalCode, editFormData.country);
      if (!pinResult.valid) {
        errors.postalCode = pinResult.error;
      }
    }

    // Validate GSTIN if entered or if GST mode selected
    if (editFormData.gstin.trim()) {
      const gstinResult = validateGstin(editFormData.gstin, editFormData.state);
      if (!gstinResult.valid) {
        errors.gstin = gstinResult.error;
      }
    } else if (editFormData.billingMode === "gst") {
      errors.gstin = "GSTIN is mandatory when GST billing mode is enabled.";
    }

    // Validate PAN if entered
    if (editFormData.pan.trim()) {
      const panResult = validatePan(editFormData.pan, editFormData.gstin);
      if (!panResult.valid) {
        errors.pan = panResult.error;
      }
    }

    if (Object.keys(errors).length > 0) {
      setEditFormErrors(errors);
      showError("Validation Error", "Please resolve the highlighted validation issues before saving.");
      return;
    }

    setEditFormErrors({});

    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/admin/clients/${client.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editFormData),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to update client");

      setClient((prev) => ({ ...prev, ...editFormData }));
      setShowEditModal(false);
      showSuccess(
        "Organization Profile Updated",
        `Changes to '${editFormData.name}' have been saved.`,
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update organization";
      showError("Update Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (minor: number, curr?: string) => {
    return kernelFormatCurrency(minor, curr || client.currency || "INR");
  };

  const formatDate = (ms: number | string | undefined) => {
    if (!ms) return "—";
    const d = new Date(ms);
    if (isNaN(d.getTime())) return "—";
    const day = String(d.getDate()).padStart(2, "0");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const getHealthTone = (score: number): StatusTone =>
    score >= 85 ? "success" : score >= 70 ? "info" : score >= 50 ? "warning" : "danger";

  const formatLabel = (raw: string) =>
    raw
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6 flex-1">
        <PageHeader
          backHref="/admin/clients"
          backLabel="Clients Directory"
          title={client.name}
          meta={
            <StatusPill tone={client.status === "active" ? "success" : "warning"}>
              {formatLabel(client.status)}
            </StatusPill>
          }
          subtitle={<span className="font-mono text-xs">Tenant ID: {client.slug}</span>}
          actions={
            <>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => {
                  setCredentialMode("direct");
                  setCredentialsForm({
                    name: client.contacts[0]?.name || "",
                    email: client.contacts[0]?.email || "",
                    password: generateStrongPassword(),
                    role: "client_admin",
                  });
                  setShowPassword(true);
                  setShowCredentialsModal(true);
                }}
                title="Create Credentials Directly"
                data-testid="client-page-create-credentials"
              >
                <Key className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Create Credentials</span>
                <span className="sm:hidden">Credentials</span>
              </ActionButton>

              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setCredentialMode("invite");
                  setCredentialsForm({
                    name: client.contacts[0]?.name || "",
                    email: client.contacts[0]?.email || "",
                    password: "",
                    role: "client_admin",
                  });
                  setShowCredentialsModal(true);
                }}
                title="Send Portal Invite"
                data-testid="client-page-send-invite"
              >
                <Mail className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Send Invite</span>
                <span className="sm:hidden">Invite</span>
              </ActionButton>

              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setShowEditModal(true)}
                title="Edit Organization Profile"
                data-testid="client-edit-btn"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Edit Client</span>
                <span className="sm:hidden">Edit</span>
              </ActionButton>

              {client.slug && (
                <Link
                  href={`/status/${client.slug}`}
                  target="_blank"
                  className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] border border-[var(--border-hairline)] min-h-9 px-3 rounded-lg transition-colors"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Status Page</span>
                  <ExternalLink className="w-3 h-3 opacity-60" />
                </Link>
              )}
            </>
          }
        />

        {/* KPI Metric Strip */}
        <MetricStrip columns={5}>
          <MetricItem
            label="Health Index (360°)"
            value={`${healthReport?.overallScore ?? 100}%`}
            hint={healthReport?.summary || "Operations stable"}
            tone={getHealthTone(healthReport?.overallScore ?? 100) === "danger" ? "danger" : getHealthTone(healthReport?.overallScore ?? 100) === "warning" ? "warning" : "success"}
            action={
              <StatusPill tone={getHealthTone(healthReport?.overallScore ?? 100)}>
                {healthReport?.tier || "EXCELLENT"}
              </StatusPill>
            }
          />
          <MetricItem
            label="Outstanding Dues"
            value={formatCurrency(currentSummary.outstandingMinor)}
            hint={`Billed: ${formatCurrency(currentSummary.totalBilledMinor)}`}
            tone={currentSummary.outstandingMinor > 0 ? "warning" : "success"}
          />
          <MetricItem
            label="Contract & Tenure"
            value={
              <button
                type="button"
                onClick={() => setActiveTab("contracts")}
                className="text-left hover:text-[var(--accent-signal)] transition-colors cursor-pointer truncate max-w-full"
                title="View & manage client contract tenure"
              >
                {primaryClientTenure ? primaryClientTenure.shortTenureLabel : `${contractsList.length} Signed`}
              </button>
            }
            hint={
              primaryClientTenure
                ? `${primaryClientTenure.remainingLabel} — ${contractsList.length} total`
                : "Click to configure tenure"
            }
            action={
              primaryClientTenure ? (
                <StatusPill tone="info">
                  {primaryClientTenure.isOneTime ? "One-Time" : primaryClientTenure.cycleLabel}
                </StatusPill>
              ) : undefined
            }
          />
          <MetricItem
            label="Portal Accounts"
            value={client.portalUsers.length}
            hint={`${client.portalUsers.filter((u) => u.role === "client_admin").length} Admins, ${client.portalUsers.filter((u) => u.role !== "client_admin").length} Members`}
            tone="accent"
          />
          <MetricItem
            label="Access Gate State"
            value={
              <span className="capitalize">{currentEntitlement?.status || "Active"}</span>
            }
            hint={
              currentEntitlement?.manualOverride
                ? `Override: ${currentEntitlement.manualOverride.mode}`
                : "Evaluated realtime"
            }
            tone={currentEntitlement?.allowed ? "success" : "danger"}
            action={
              <button
                type="button"
                onClick={() => setShowOverrideModal(true)}
                className="text-xs font-semibold text-[var(--accent-signal)] hover:underline cursor-pointer shrink-0"
              >
                Override
              </button>
            }
          />
        </MetricStrip>

        {/* Tab Navigation */}
        <div className="overflow-x-auto no-scrollbar">
          <SegmentedTabs
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { id: "users", label: "Portal Accounts", count: client.portalUsers.length },
              { id: "overview", label: "Organization Info" },
              { id: "contracts", label: "Contracts", count: contractsList.length },
              { id: "invoices", label: "Invoices", count: invoicesList.length },
              { id: "payments", label: "Remittances", count: paymentsList.length },
              { id: "apiKeys", label: "API Keys & Gate", count: apiKeysList.length },
              { id: "monitoring", label: "Domain Monitoring", count: domainsList.length },
            ]}
          />
        </div>

        {/* TAB 1: USERS & CREDENTIALS */}
        {activeTab === "users" && (
          <div className="space-y-4">
            <DataTableShell
              isEmpty={client.portalUsers.length === 0}
              toolbar={
                <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-sm text-[var(--ink-primary)]">
                      Portal Accounts &amp; Credentials
                    </h3>
                    <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      Manage login users for {client.name}. Provision direct passwords or send email setup invites.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionButton
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setCredentialMode("direct");
                        setCredentialsForm({
                          name: client.contacts[0]?.name || "",
                          email: client.contacts[0]?.email || "",
                          password: generateStrongPassword(),
                          role: "client_admin",
                        });
                        setShowPassword(true);
                        setShowCredentialsModal(true);
                      }}
                    >
                      <Key className="w-3.5 h-3.5" />
                      <span>Create Credentials</span>
                    </ActionButton>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setCredentialMode("invite");
                        setCredentialsForm({
                          name: client.contacts[0]?.name || "",
                          email: client.contacts[0]?.email || "",
                          password: "",
                          role: "client_admin",
                        });
                        setShowCredentialsModal(true);
                      }}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send Email Invite</span>
                    </ActionButton>
                  </div>
                </div>
              }
              emptyState={
                <div className="py-10 text-center space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] text-[var(--accent-signal)] mx-auto flex items-center justify-center">
                    <Key className="w-5 h-5" />
                  </div>
                  <h4 className="font-semibold text-sm text-[var(--ink-primary)]">No portal users yet</h4>
                  <p className="text-xs text-[var(--ink-secondary)] max-w-sm mx-auto">
                    Create the first client portal user account with direct credentials or send an email invitation.
                  </p>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setCredentialMode("direct");
                      setCredentialsForm({
                        name: client.contacts[0]?.name || "",
                        email: client.contacts[0]?.email || "",
                        password: generateStrongPassword(),
                        role: "client_admin",
                      });
                      setShowPassword(true);
                      setShowCredentialsModal(true);
                    }}
                  >
                    <Key className="w-3.5 h-3.5" />
                    <span>Create First User Credentials</span>
                  </ActionButton>
                </div>
              }
            >
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                  <tr>
                    <th className="py-3 px-4 font-medium">User</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Created Date</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {client.portalUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-[var(--bg-subtle)]/45 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-[var(--ink-primary)]">
                        <div className="flex items-center gap-2">
                          <Key className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
                          <span className="truncate" title={user.name}>{user.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[var(--ink-secondary)] [overflow-wrap:anywhere]">
                        {user.email}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusPill tone="info">
                          {user.role === "client_admin" ? "Admin" : "Member"}
                        </StatusPill>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusPill tone="success">{formatLabel(user.status)}</StatusPill>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-secondary)]">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setCredentialMode("direct");
                            setCredentialsForm({
                              name: user.name,
                              email: user.email,
                              password: generateStrongPassword(),
                              role: user.role as "client_admin" | "client_member",
                            });
                            setShowPassword(true);
                            setShowCredentialsModal(true);
                          }}
                          className="text-[var(--accent-signal)] hover:underline font-medium cursor-pointer"
                        >
                          Reset / Re-create Password
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTableShell>
          </div>
        )}

        {/* TAB 2: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Customer 360 Health & Autonomous Diagnostics Widget */}
            <SurfacePanel
              className="md:col-span-2"
              title={
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--accent-signal)]" />
                  <span>Customer 360 &amp; Operational Health Intelligence</span>
                </span>
              }
              headerActions={
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--ink-muted)]">Composite Score:</span>
                  <span className="font-mono font-bold tabular-nums text-sm text-[var(--ink-primary)]">
                    {healthReport?.overallScore ?? 100}/100
                  </span>
                  <StatusPill tone={getHealthTone(healthReport?.overallScore ?? 100)}>
                    {healthReport?.tier || "EXCELLENT"}
                  </StatusPill>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] space-y-2 min-w-0">
                    <div className="flex justify-between items-center text-[var(--ink-secondary)]">
                      <span className="font-medium truncate">Billing Stability (35%)</span>
                      <span className="font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                        {healthReport?.factors?.billing?.score ?? 100}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-signal)] rounded-full"
                        style={{ width: `${healthReport?.factors?.billing?.score ?? 100}%` }}
                      />
                    </div>
                    <div
                      className="text-[11px] text-[var(--ink-muted)] truncate"
                      title={healthReport?.factors?.billing?.details || "All dues clear"}
                    >
                      {healthReport?.factors?.billing?.details || "All dues clear"}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] space-y-2 min-w-0">
                    <div className="flex justify-between items-center text-[var(--ink-secondary)]">
                      <span className="font-medium truncate">Fleet &amp; PM2 (25%)</span>
                      <span className="font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                        {healthReport?.factors?.fleet?.score ?? 100}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${healthReport?.factors?.fleet?.score ?? 100}%` }}
                      />
                    </div>
                    <div
                      className="text-[11px] text-[var(--ink-muted)] truncate"
                      title={healthReport?.factors?.fleet?.details || "Processes healthy"}
                    >
                      {healthReport?.factors?.fleet?.details || "Processes healthy"}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] space-y-2 min-w-0">
                    <div className="flex justify-between items-center text-[var(--ink-secondary)]">
                      <span className="font-medium truncate">Domains &amp; SSL (20%)</span>
                      <span className="font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                        {healthReport?.factors?.monitoring?.score ?? 100}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-signal)] rounded-full transition-[width]"
                        style={{ width: `${healthReport?.factors?.monitoring?.score ?? 100}%` }}
                      />
                    </div>
                    <div
                      className="text-[11px] text-[var(--ink-muted)] truncate"
                      title={healthReport?.factors?.monitoring?.details || "Endpoints active"}
                    >
                      {healthReport?.factors?.monitoring?.details || "Endpoints active"}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] space-y-2 min-w-0">
                    <div className="flex justify-between items-center text-[var(--ink-secondary)]">
                      <span className="font-medium truncate">Support &amp; SLA (20%)</span>
                      <span className="font-bold font-mono tabular-nums text-[var(--ink-primary)]">
                        {healthReport?.factors?.support?.score ?? 100}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-500 rounded-full transition-[width]"
                        style={{ width: `${healthReport?.factors?.support?.score ?? 100}%` }}
                      />
                    </div>
                    <div
                      className="text-[11px] text-[var(--ink-muted)] truncate"
                      title={healthReport?.factors?.support?.details || "SLA compliance active"}
                    >
                      {healthReport?.factors?.support?.details || "SLA compliance active"}
                    </div>
                  </div>
                </div>

                {healthReport?.recommendations && healthReport.recommendations.length > 0 && (
                  <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                    <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                      Recommendations:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {healthReport.recommendations.map((rec, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 text-xs bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/80 px-2.5 py-1 rounded-lg"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>{rec}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </SurfacePanel>

            <SurfacePanel
              title="Legal & Tax Information"
              headerActions={
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowEditModal(true)}
                  title="Edit Organization Profile"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </ActionButton>
              }
            >
              <div className="divide-y divide-[var(--border-hairline)] text-xs">
                <div className="flex justify-between gap-4 py-2 first:pt-0">
                  <span className="text-[var(--ink-secondary)]">Legal Entity</span>
                  <span className="font-semibold text-[var(--ink-primary)] text-right [overflow-wrap:anywhere]">
                    {client.name}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <span className="text-[var(--ink-secondary)]">Billing Mode</span>
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {client.billingMode === "gst" ? "GST" : "Non-GST"}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <span className="text-[var(--ink-secondary)]">GSTIN</span>
                  <span className="font-mono font-semibold text-[var(--ink-primary)]">
                    {client.gstin || "Not configured"}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <span className="text-[var(--ink-secondary)]">PAN</span>
                  <span className="font-mono font-semibold text-[var(--ink-primary)]">
                    {client.pan || "Not configured"}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <span className="text-[var(--ink-secondary)]">Currency</span>
                  <span className="font-mono font-semibold text-[var(--ink-primary)]">{client.currency}</span>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <span className="text-[var(--ink-secondary)]">State / Region</span>
                  <span className="text-[var(--ink-primary)]">{client.state || "Not specified"}</span>
                </div>
                <div className="flex justify-between gap-4 py-2 last:pb-0">
                  <span className="text-[var(--ink-secondary)]">City / Address</span>
                  <span className="text-[var(--ink-primary)] text-right [overflow-wrap:anywhere]">
                    {client.city ? `${client.city}${client.addressLine1 ? `, ${client.addressLine1}` : ""}` : "Not specified"}
                  </span>
                </div>
              </div>
            </SurfacePanel>

            <SurfacePanel title="Primary Contacts">
              {client.contacts.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">No primary contacts registered.</p>
              ) : (
                <div className="space-y-3">
                  {client.contacts.map((contact) => (
                    <div
                      key={contact.id}
                      className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-[var(--ink-primary)]">
                        <span className="truncate" title={contact.name}>{contact.name}</span>
                        {contact.isPrimary && <StatusPill tone="info">Primary</StatusPill>}
                      </div>
                      <div className="text-[var(--ink-secondary)] font-mono [overflow-wrap:anywhere]">
                        {contact.email}
                      </div>
                      {contact.phone && (
                        <div className="text-[var(--ink-muted)] font-mono tabular-nums">{contact.phone}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </SurfacePanel>

            {/* Active Engagement & Contract Tenure Intelligence Card */}
            <SurfacePanel
              className="md:col-span-2"
              title={
                <span className="inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[var(--accent-signal)]" />
                  <span>Active Engagement &amp; Calculated Contract Tenure</span>
                </span>
              }
              headerActions={
                <div className="flex flex-wrap items-center gap-2">
                  {primaryClientContract && (
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => openEditContractModal(primaryClientContract)}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit Tenure / Dates</span>
                    </ActionButton>
                  )}
                  <ActionButton variant="primary" size="sm" onClick={openNewContractModal}>
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Contract</span>
                  </ActionButton>
                </div>
              }
            >
              {primaryClientContract && primaryClientTenure ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] min-w-0">
                      <div className="text-xs font-medium text-[var(--ink-secondary)]">Engagement Type</div>
                      <div className="font-bold text-sm text-[var(--ink-primary)] mt-1 truncate">
                        {primaryClientTenure.isOneTime
                          ? "One-Time Engagement"
                          : `Recurring (${primaryClientTenure.cycleLabel})`}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--ink-muted)] mt-0.5 truncate">
                        {primaryClientContract.code} · {formatLabel(primaryClientContract.status)}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] min-w-0">
                      <div className="text-xs font-medium text-[var(--accent-signal)]">Calculated Tenure</div>
                      <div className="font-bold text-sm text-[var(--ink-primary)] mt-1 truncate">
                        {primaryClientTenure.tenureLabel}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] mt-0.5 truncate">
                        {primaryClientTenure.dateRangeLabel}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] min-w-0">
                      <div className="text-xs font-medium text-[var(--ink-secondary)]">
                        {primaryClientTenure.isOneTime ? "One-Time Value" : "Total Contract Value (TCV)"}
                      </div>
                      <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400 mt-1 font-mono tabular-nums truncate">
                        {formatCurrency(primaryClientTenure.totalContractValueMinor, primaryClientContract.currency)}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)] mt-0.5 truncate">
                        {primaryClientTenure.isOneTime
                          ? "Single milestone settlement"
                          : `${formatCurrency(primaryClientContract.amountMinor, primaryClientContract.currency)} / ${primaryClientTenure.cycleLabel.toLowerCase()} (${primaryClientTenure.totalCycles} cycles)`}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] min-w-0">
                      <div className="text-xs font-medium text-[var(--ink-secondary)]">Next Scheduled Billing</div>
                      <div className="font-bold text-sm font-mono tabular-nums text-[var(--ink-primary)] mt-1 truncate">
                        {primaryClientTenure.nextBillingDateLabel}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)] mt-0.5 truncate">
                        {primaryClientTenure.remainingLabel}
                      </div>
                    </div>
                  </div>

                  {!primaryClientTenure.isOneTime && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-[var(--ink-secondary)] font-medium">
                          Tenure Progress ({primaryClientTenure.elapsedDays} of {primaryClientTenure.totalDays} days elapsed)
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
                          {primaryClientTenure.progressPct}% — {primaryClientTenure.remainingLabel}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] ${
                            primaryClientTenure.isExpired
                              ? "bg-rose-500"
                              : primaryClientTenure.isExpiringSoon
                                ? "bg-amber-500"
                                : "bg-[var(--accent-signal)]"
                          }`}
                          style={{ width: `${primaryClientTenure.progressPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[var(--bg-subtle)]/50 border border-dashed border-[var(--border-strong)] text-xs">
                  <div>
                    <div className="font-semibold text-[var(--ink-primary)]">
                      No contract tenure configured yet
                    </div>
                    <div className="text-[var(--ink-secondary)] mt-0.5">
                      Choose a one-time engagement or a date-range recurring contract to calculate tenure across all services and embeds.
                    </div>
                  </div>
                  <ActionButton variant="primary" size="sm" onClick={openNewContractModal}>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Configure Contract Tenure</span>
                  </ActionButton>
                </div>
              )}
            </SurfacePanel>
          </div>
        )}

        {/* TAB 3: CONTRACTS */}
        {activeTab === "contracts" && (
          <DataTableShell
            isEmpty={contractsList.length === 0}
            toolbar={
              <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-sm text-[var(--ink-primary)]">
                    Contracts &amp; Calculated Tenure
                  </h3>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    One-time engagements and date-range contracts with auto-calculated tenure, billing cycles, and total value.
                  </p>
                </div>
                <ActionButton variant="primary" size="sm" onClick={openNewContractModal}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Contract / Tenure</span>
                </ActionButton>
              </div>
            }
            emptyState={
              <div className="py-10 text-center text-xs text-[var(--ink-secondary)]">
                No contracts registered for this client.
              </div>
            }
          >
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                <tr>
                  <th className="py-3 px-4 font-medium">Contract</th>
                  <th className="py-3 px-4 font-medium">Engagement Type</th>
                  <th className="py-3 px-4 font-medium">Date Range &amp; Tenure</th>
                  <th className="py-3 px-4 font-medium">Cycle &amp; Total Value</th>
                  <th className="py-3 px-4 font-medium">Next Billing</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {contractsList.map((c) => {
                  const t = calculateContractTenure({
                    billingCycle: c.billingCycle,
                    validFrom: c.validFrom,
                    validTo: c.validTo,
                    amountMinor: c.amountMinor,
                    intervalCount: c.intervalCount,
                    anchorDay: c.anchorDay,
                    status: c.status,
                  });
                  return (
                    <tr key={c.id} className="hover:bg-[var(--bg-subtle)]/45 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-semibold text-[var(--ink-primary)]">{c.code}</div>
                        {c.title && (
                          <div className="text-[11px] text-[var(--ink-secondary)] truncate max-w-[200px]" title={c.title}>
                            {c.title}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusPill tone="info">
                          {t.isOneTime ? "One-Time" : t.cycleLabel}
                        </StatusPill>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[var(--ink-primary)]">{t.tenureLabel}</div>
                        <div className="text-[11px] font-mono tabular-nums text-[var(--ink-secondary)]">
                          {t.dateRangeLabel}
                        </div>
                        {!t.isOneTime && (
                          <div className="mt-1 flex items-center gap-2">
                            <div className="w-24 h-1.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  t.isExpired ? "bg-rose-500" : t.isExpiringSoon ? "bg-amber-500" : "bg-[var(--accent-signal)]"
                                }`}
                                style={{ width: `${t.progressPct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                              {t.remainingLabel}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[var(--ink-primary)] font-mono tabular-nums">
                          {formatCurrency(c.amountMinor, c.currency)}
                          {!t.isOneTime && (
                            <span className="text-[11px] font-normal text-[var(--ink-muted)]">
                              /{t.cycleLabel.toLowerCase()}
                            </span>
                          )}
                        </div>
                        {!t.isOneTime && (
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-0.5">
                            TCV: {formatCurrency(t.totalContractValueMinor, c.currency)} ({t.totalCycles} cycles)
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-secondary)] whitespace-nowrap">
                        {t.nextBillingDateLabel}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusPill tone={c.status === "active" ? "success" : c.status === "draft" ? "warning" : "neutral"}>
                          {formatLabel(c.status)}
                        </StatusPill>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {c.status === "draft" && (
                            <ActionButton
                              variant="primary"
                              size="sm"
                              onClick={() => handleActivateClientContract(c)}
                            >
                              Activate
                            </ActionButton>
                          )}
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => openEditContractModal(c)}
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </ActionButton>
                          <a
                            href={`/api/v1/billing/contracts/${c.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer whitespace-nowrap bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)] min-h-9 px-2.5 text-xs rounded-lg"
                          >
                            <FileText className="w-3 h-3" />
                            <span>PDF</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </DataTableShell>
        )}

        {/* TAB 4: INVOICES */}
        {activeTab === "invoices" && (
          <DataTableShell
            isEmpty={invoicesList.length === 0}
            toolbar={
              <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-sm text-[var(--ink-primary)]">
                    Issued &amp; Pending Invoices
                  </h3>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    Official tax invoices, payment countdowns, and balance tracking.
                  </p>
                </div>
                <ActionButton variant="primary" size="sm" onClick={() => setShowInvoiceModal(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Generate Invoice</span>
                </ActionButton>
              </div>
            }
            emptyState={
              <div className="py-10 text-center text-xs text-[var(--ink-secondary)]">
                No invoices issued yet.
              </div>
            }
          >
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                <tr>
                  <th className="py-3 px-4 font-medium">Invoice #</th>
                  <th className="py-3 px-4 font-medium">Total Amount</th>
                  <th className="py-3 px-4 font-medium">Balance Due</th>
                  <th className="py-3 px-4 font-medium">Due Date</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {invoicesList.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[var(--bg-subtle)]/45 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold tabular-nums">
                      {formatCurrency(inv.totalMinor)}
                    </td>
                    <td
                      className={`py-3.5 px-4 font-mono font-semibold tabular-nums ${
                        inv.balanceDueMinor > 0
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {formatCurrency(inv.balanceDueMinor)}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-secondary)]">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill
                        tone={
                          inv.status === "paid"
                            ? "success"
                            : inv.status === "overdue"
                              ? "danger"
                              : inv.status === "issued" || inv.status === "partially_paid"
                                ? "info"
                                : "neutral"
                        }
                      >
                        {formatLabel(inv.status)}
                      </StatusPill>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <a
                        href={`/api/v1/billing/invoices/${inv.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--accent-signal)] hover:underline font-medium"
                      >
                        Download PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableShell>
        )}

        {/* TAB 5: REMITTANCES */}
        {activeTab === "payments" && (
          <DataTableShell
            isEmpty={paymentsList.length === 0}
            toolbar={
              <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-sm text-[var(--ink-primary)]">
                    Payment Remittances Ledger
                  </h3>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    Historical recorded payments and bank settlements.
                  </p>
                </div>
                <Link
                  href="/admin/payments"
                  className="inline-flex items-center gap-1.5 bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white min-h-9 px-3 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Record Payment</span>
                </Link>
              </div>
            }
            emptyState={
              <div className="py-10 text-center text-xs text-[var(--ink-secondary)]">
                No payment records logged.
              </div>
            }
          >
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                <tr>
                  <th className="py-3 px-4 font-medium">Payment Date</th>
                  <th className="py-3 px-4 font-medium">Amount</th>
                  <th className="py-3 px-4 font-medium">Method</th>
                  <th className="py-3 px-4 font-medium">Reference / UTR</th>
                  <th className="py-3 px-4 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {paymentsList.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--bg-subtle)]/45 transition-colors">
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-secondary)]">
                      {formatDate(p.paymentDate)}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(p.amountMinor)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill tone="info">{p.method.replace("_", " ").toUpperCase()}</StatusPill>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[var(--ink-primary)]">
                      {p.reference || "N/A"}
                    </td>
                    <td className="py-3.5 px-4 text-[var(--ink-secondary)]">{p.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableShell>
        )}

        {/* TAB 6: API KEYS */}
        {activeTab === "apiKeys" && (
          <DataTableShell
            isEmpty={apiKeysList.length === 0}
            toolbar={
              <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-sm text-[var(--ink-primary)]">
                    Gate Integration &amp; API Keys
                  </h3>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    Used by client application middleware for access gating.
                  </p>
                </div>
                <ActionButton variant="primary" size="sm" onClick={() => setShowApiKeyModal(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Generate API Key</span>
                </ActionButton>
              </div>
            }
            emptyState={
              <div className="py-10 text-center text-xs text-[var(--ink-secondary)]">
                No API keys generated yet.
              </div>
            }
          >
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                <tr>
                  <th className="py-3 px-4 font-medium">Key Prefix</th>
                  <th className="py-3 px-4 font-medium">Name</th>
                  <th className="py-3 px-4 font-medium">Scopes</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Created Date</th>
                  <th className="py-3 px-4 font-medium">Last Used</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {apiKeysList.map((k) => (
                  <tr key={k.id} className="hover:bg-[var(--bg-subtle)]/45 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-[var(--ink-primary)]">
                      {k.keyPrefix}...
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[var(--ink-primary)]">{k.name}</td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono bg-[var(--bg-subtle)] border border-[var(--border-hairline)] px-2 py-0.5 rounded text-[11px] text-[var(--ink-secondary)]">
                        {k.scopes.join(", ")}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill tone={k.status === "active" ? "success" : "neutral"}>
                        {formatLabel(k.status)}
                      </StatusPill>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-secondary)]">
                      {formatDate(k.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-secondary)]">
                      {k.lastUsedAt ? formatDate(k.lastUsedAt) : "Never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableShell>
        )}

        {/* TAB 7: MONITORING */}
        {activeTab === "monitoring" && (
          <DataTableShell
            isEmpty={domainsList.length === 0}
            toolbar={
              <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-sm text-[var(--ink-primary)]">
                    Monitored Domains
                  </h3>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    Live HTTP, SSL, and DNS checks for this client.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ActionButton variant="primary" size="sm" onClick={() => setShowDomainModal(true)}>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Domain</span>
                  </ActionButton>
                  {client.slug && (
                    <Link
                      href={`/status/${client.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-signal)] hover:underline font-semibold px-2 py-1"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Status Page</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            }
            emptyState={
              <div className="py-10 text-center text-xs text-[var(--ink-secondary)]">
                No domains registered for monitoring.
              </div>
            }
          >
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                <tr>
                  <th className="py-3 px-4 font-medium">Hostname</th>
                  <th className="py-3 px-4 font-medium">HTTP Status</th>
                  <th className="py-3 px-4 font-medium">SSL Certificate</th>
                  <th className="py-3 px-4 font-medium">DNS Resolution</th>
                  <th className="py-3 px-4 font-medium">Last Check</th>
                  <th className="py-3 px-4 font-medium text-right">Diagnostics</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {domainsList.map((d) => (
                  <tr key={d.id} className="hover:bg-[var(--bg-subtle)]/45 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold font-mono text-[var(--ink-primary)] flex items-center gap-1.5">
                        <span className="truncate max-w-[220px]" title={d.hostname}>{d.hostname}</span>
                        <a
                          href={`https://${d.hostname}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--ink-muted)] hover:text-[var(--accent-signal)] transition-colors shrink-0"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill
                        tone={
                          d.status === "up"
                            ? "success"
                            : d.status === "degraded"
                              ? "warning"
                              : d.status === "down"
                                ? "danger"
                                : "info"
                        }
                      >
                        {d.status === "up"
                          ? "Up"
                          : d.status === "degraded"
                            ? "Degraded"
                            : d.status === "down"
                              ? "Down"
                              : "Pending"}
                      </StatusPill>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill
                        tone={
                          d.sslStatus === "valid"
                            ? "success"
                            : d.sslStatus === "expiring_soon"
                              ? "warning"
                              : d.sslStatus === "expired" || d.sslStatus === "invalid"
                                ? "danger"
                                : "neutral"
                        }
                      >
                        {d.sslStatus === "valid"
                          ? "Valid"
                          : d.sslStatus === "expiring_soon"
                            ? "Expiring"
                            : d.sslStatus === "expired" || d.sslStatus === "invalid"
                              ? formatLabel(d.sslStatus)
                              : "Pending"}
                      </StatusPill>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill
                        tone={
                          d.dnsStatus === "healthy"
                            ? "success"
                            : d.dnsStatus === "drift_detected"
                              ? "warning"
                              : d.dnsStatus === "resolution_failed"
                                ? "danger"
                                : "neutral"
                        }
                      >
                        {d.dnsStatus === "healthy"
                          ? "Healthy"
                          : d.dnsStatus === "drift_detected"
                            ? "Drift"
                            : d.dnsStatus === "resolution_failed"
                              ? "Failed"
                              : "Pending"}
                      </StatusPill>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--ink-secondary)]">
                      {d.lastCheckedAt ? formatDate(d.lastCheckedAt) : "Pending Check"}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <ActionButton
                        variant="secondary"
                        size="sm"
                        disabled={checkingDomainId === d.id}
                        onClick={() => handleRunDomainCheck(d.id, d.hostname)}
                      >
                        {checkingDomainId === d.id ? (
                          <IosSpinner size="xs" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>{checkingDomainId === d.id ? "Probing..." : "Run Diagnostics"}</span>
                      </ActionButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableShell>
        )}
      </main>

      {/* Credentials Creation Modal */}
      <FluidModal
        open={showCredentialsModal}
        onClose={() => {
          if (!submitting) setShowCredentialsModal(false);
        }}
        title="Client portal credentials"
        subtitle={`Configure portal access for ${client.name}`}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => {
                setCredentialMode("direct");
                if (!credentialsForm.password) {
                  setCredentialsForm((prev) => ({ ...prev, password: generateStrongPassword() }));
                  setShowPassword(true);
                }
              }}
              className={`min-h-9 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                credentialMode === "direct"
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-hairline)] shadow-2xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              <span>Set Direct Password</span>
            </button>
            <button
              type="button"
              onClick={() => setCredentialMode("invite")}
              className={`min-h-9 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                credentialMode === "invite"
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-hairline)] shadow-2xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Send Email Invite</span>
            </button>
          </div>

          <form onSubmit={handleCreateCredentials} className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rahul Sharma"
                value={credentialsForm.name}
                onChange={(e) => setCredentialsForm({ ...credentialsForm, name: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Email Address *
              </label>
              <input
                type="email"
                required
                placeholder="e.g. rahul@client.com"
                value={credentialsForm.email}
                onChange={(e) => setCredentialsForm({ ...credentialsForm, email: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Portal Role
              </label>
              <select
                value={credentialsForm.role}
                onChange={(e) => setCredentialsForm({ ...credentialsForm, role: e.target.value as "client_admin" | "client_member" })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              >
                <option value="client_admin">Client Admin (Billing, Invoices, Keys, Fleet)</option>
                <option value="client_member">Client Member (Viewer &amp; Support)</option>
              </select>
            </div>

            {credentialMode === "direct" ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
                    Direct Password *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCredentialsForm((prev) => ({ ...prev, password: generateStrongPassword() }));
                      setShowPassword(true);
                    }}
                    className="text-[11px] text-[var(--accent-signal)] hover:underline flex items-center gap-1 font-medium cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Generate Strong Password</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={credentialsForm.password}
                    onChange={(e) => setCredentialsForm({ ...credentialsForm, password: e.target.value })}
                    placeholder="e.g. RSL-8xK9!mQ2#vL"
                    className="w-full pl-3 pr-10 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                  Credentials will be immediately available to copy and share upon creation.
                </p>
              </div>
            ) : (
              <div className="p-3 bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--ink-primary)] flex items-start gap-2">
                <Mail className="w-4 h-4 mt-0.5 shrink-0 text-[var(--accent-signal)]" />
                <p>
                  An invitation will be sent to <strong>{credentialsForm.email || "the client email"}</strong> with a one-time setup link and temporary password.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setShowCredentialsModal(false)}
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
              >
                {submitting ? "Processing..." : credentialMode === "direct" ? "Create Credentials" : "Send Email Invite"}
              </ActionButton>
            </div>
          </form>
        </div>
      </FluidModal>

      {/* Edit Client Organization Modal */}
      <FluidModal
        open={showEditModal}
        onClose={() => {
          if (!submitting) setShowEditModal(false);
        }}
        title="Edit organization profile"
        subtitle={client.name}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleUpdateClient} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">Organization Name *</label>
              <input
                type="text"
                required
                value={editFormData.name}
                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">Status</label>
              <select
                value={editFormData.status}
                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value as "active" | "inactive" | "suspended" })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">Country *</label>
              <select
                value={editFormData.country}
                onChange={(e) => {
                  const selectedCountry = e.target.value;
                  const cMeta = SUPPORTED_COUNTRIES.find((c) => c.code === selectedCountry);
                  setEditFormData((prev) => ({
                    ...prev,
                    country: selectedCountry,
                    currency: cMeta?.currency || prev.currency,
                    state: selectedCountry === "IN" ? "Karnataka" : "",
                  }));
                }}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none font-medium transition-colors"
              >
                {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">Settlement Currency *</label>
              <select
                value={editFormData.currency}
                onChange={(e) => setEditFormData({ ...editFormData, currency: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none font-medium transition-colors"
              >
                {SUPPORTED_CURRENCY_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol}) – {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">Billing Mode</label>
              <select
                value={editFormData.billingMode}
                onChange={(e) => setEditFormData({ ...editFormData, billingMode: e.target.value as "gst" | "non_gst" })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              >
                <option value="non_gst">Non-GST</option>
                <option value="gst">GST (18%)</option>
              </select>
            </div>
          </div>

          {/* Tax Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
                GSTIN {editFormData.billingMode === "gst" ? "*" : "(Optional)"}
              </label>
              <input
                type="text"
                maxLength={15}
                value={editFormData.gstin}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setEditFormData({ ...editFormData, gstin: val });
                  if (val.length === 15) {
                    const res = validateGstin(val, editFormData.state);
                    setEditFormErrors((prev) => ({ ...prev, gstin: res.valid ? undefined : res.error }));
                  } else {
                    setEditFormErrors((prev) => ({ ...prev, gstin: undefined }));
                  }
                }}
                placeholder="e.g. 29AAAAA0000A1Z5"
                className={`w-full px-3 min-h-10 rounded-lg border bg-[var(--bg-surface)] text-xs font-mono uppercase text-[var(--ink-primary)] focus:outline-none transition-colors ${
                  editFormErrors.gstin
                    ? "border-rose-500 focus:border-rose-500"
                    : "border-[var(--border-hairline)] focus:border-[var(--accent-signal)]"
                }`}
              />
              {editFormErrors.gstin && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{editFormErrors.gstin}</p>
              )}
            </div>

            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">PAN (Optional)</label>
              <input
                type="text"
                maxLength={10}
                value={editFormData.pan}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setEditFormData({ ...editFormData, pan: val });
                  if (val.length === 10) {
                    const res = validatePan(val, editFormData.gstin);
                    setEditFormErrors((prev) => ({ ...prev, pan: res.valid ? undefined : res.error }));
                  } else {
                    setEditFormErrors((prev) => ({ ...prev, pan: undefined }));
                  }
                }}
                placeholder="e.g. AAAAA0000A"
                className={`w-full px-3 min-h-10 rounded-lg border bg-[var(--bg-surface)] text-xs font-mono uppercase text-[var(--ink-primary)] focus:outline-none transition-colors ${
                  editFormErrors.pan
                    ? "border-rose-500 focus:border-rose-500"
                    : "border-[var(--border-hairline)] focus:border-[var(--accent-signal)]"
                }`}
              />
              {editFormErrors.pan && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{editFormErrors.pan}</p>
              )}
            </div>
          </div>

          {/* Address Section */}
          <div className="space-y-3 pt-3 border-t border-[var(--border-hairline)]">
            <h4 className="font-semibold text-[var(--ink-primary)]">Registered Address</h4>

            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">Address Line 1</label>
              <input
                type="text"
                value={editFormData.addressLine1}
                onChange={(e) => setEditFormData({ ...editFormData, addressLine1: e.target.value })}
                placeholder="Street address, building, suite"
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">Address Line 2 (Optional)</label>
              <input
                type="text"
                value={editFormData.addressLine2}
                onChange={(e) => setEditFormData({ ...editFormData, addressLine2: e.target.value })}
                placeholder="Apartment, suite, unit, building, floor"
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">State / Province</label>
                {editFormData.country === "IN" ? (
                  <select
                    value={editFormData.state}
                    onChange={(e) => setEditFormData({ ...editFormData, state: e.target.value })}
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s.code} value={s.name}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={editFormData.state}
                    onChange={(e) => setEditFormData({ ...editFormData, state: e.target.value })}
                    placeholder="State or Region"
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                  />
                )}
              </div>

              <div>
                <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">City</label>
                <input
                  type="text"
                  value={editFormData.city}
                  onChange={(e) => setEditFormData({ ...editFormData, city: e.target.value })}
                  placeholder="e.g. Bengaluru"
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">
                  {editFormData.country === "IN" ? "PIN Code (6 digits)" : "Postal Code"}
                </label>
                <input
                  type="text"
                  maxLength={editFormData.country === "IN" ? 6 : 12}
                  value={editFormData.postalCode}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditFormData({ ...editFormData, postalCode: val });
                    if (val.trim()) {
                      const res = validatePincode(val, editFormData.country);
                      setEditFormErrors((prev) => ({ ...prev, postalCode: res.valid ? undefined : res.error }));
                    } else {
                      setEditFormErrors((prev) => ({ ...prev, postalCode: undefined }));
                    }
                  }}
                  placeholder={editFormData.country === "IN" ? "560001" : "Zip / Postal"}
                  className={`w-full px-3 min-h-10 rounded-lg border bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none transition-colors ${
                    editFormErrors.postalCode
                      ? "border-rose-500 focus:border-rose-500"
                      : "border-[var(--border-hairline)] focus:border-[var(--accent-signal)]"
                  }`}
                />
                {editFormErrors.postalCode && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{editFormErrors.postalCode}</p>
                )}
              </div>
            </div>

            {/* GitHub Repository Mapping */}
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center gap-2 text-[var(--ink-primary)] font-semibold text-xs">
                <GitBranch className="w-4 h-4 text-[var(--accent-signal)]" />
                <span>GitHub Repository &amp; Changelog Sync</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[var(--ink-secondary)] mb-1 font-medium text-[11px]">
                    Repository (owner/repo)
                  </label>
                  <input
                    type="text"
                    value={editFormData.githubRepo}
                    onChange={(e) => setEditFormData({ ...editFormData, githubRepo: e.target.value.trim() })}
                    placeholder="rapidshift/client-dashboard or owner/repo"
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[var(--ink-secondary)] mb-1 font-medium text-[11px]">
                    Default Branch
                  </label>
                  <input
                    type="text"
                    value={editFormData.githubBranch}
                    onChange={(e) => setEditFormData({ ...editFormData, githubBranch: e.target.value.trim() })}
                    placeholder="main"
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Uses the organization GitHub token configured in Admin Settings to sync releases and conventional commits for the client portal.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setShowEditModal(false)}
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
            >
              {submitting ? "Saving..." : "Save Changes"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>

      {/* Contract Creation & Tenure Edit Modal */}
      <FluidModal
        open={showContractModal}
        onClose={() => {
          if (!submitting) {
            setShowContractModal(false);
            setEditingContractId(null);
          }
        }}
        title={editingContractId ? "Edit client contract & tenure" : "Configure client contract & tenure"}
        subtitle={`Choose One-Time or select a Date Range to calculate contract tenure for ${client.name}.`}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateContract} className="space-y-4 text-xs">
          {/* Step 1: One-Time vs Recurring Date-Range Toggle */}
          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
              1. Engagement Type *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setContractForm((prev) => ({ ...prev, isOneTime: false }))}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  !contractForm.isOneTime
                    ? "border-[var(--accent-signal)] bg-[var(--accent-signal-soft)]"
                    : "border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--ink-primary)]">Recurring / Date Range</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      !contractForm.isOneTime
                        ? "border-[var(--accent-signal)] bg-[var(--accent-signal)]"
                        : "border-[var(--border-strong)]"
                    }`}
                  >
                    {!contractForm.isOneTime && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-1">
                  Select a Start &amp; End Date range to calculate tenure and billing cycles.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setContractForm((prev) => ({ ...prev, isOneTime: true }))}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  contractForm.isOneTime
                    ? "border-[var(--accent-signal)] bg-[var(--accent-signal-soft)]"
                    : "border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--ink-primary)]">One-Time Engagement</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      contractForm.isOneTime
                        ? "border-[var(--accent-signal)] bg-[var(--accent-signal)]"
                        : "border-[var(--border-strong)]"
                    }`}
                  >
                    {contractForm.isOneTime && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-1">
                  Single project or milestone delivery with one-time settlement.
                </p>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
              Contract Title / Scope Description *
            </label>
            <input
              type="text"
              required
              value={contractForm.title}
              onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
            />
          </div>

          {/* Step 2: Date Range or Effective Date */}
          {contractForm.isOneTime ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
                  One-Time Contract Value ({client.currency || "INR"}) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={contractForm.amountMajor}
                  onChange={(e) => setContractForm({ ...contractForm, amountMajor: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums font-semibold text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
                  Effective / Engagement Date *
                </label>
                <input
                  type="date"
                  required
                  value={contractForm.validFrom}
                  onChange={(e) =>
                    setContractForm({
                      ...contractForm,
                      validFrom: e.target.value,
                      validTo: e.target.value,
                    })
                  }
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-[var(--ink-secondary)] font-semibold">
                  2. Select Contract Date Range *
                </label>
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
                        setContractForm((prev) => ({
                          ...prev,
                          validTo: addTenurePresetToDate(prev.validFrom, preset.months),
                        }))
                      }
                      className="px-2 py-1 rounded-md bg-[var(--bg-subtle)] hover:bg-[var(--accent-signal-soft)] text-[11px] font-mono font-semibold text-[var(--accent-signal)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">
                    Start Date (Valid From) *
                  </label>
                  <input
                    type="date"
                    required
                    value={contractForm.validFrom}
                    onChange={(e) => {
                      const newStart = e.target.value;
                      const startDay = newStart ? new Date(newStart).getDate() : 1;
                      setContractForm((prev) => ({
                        ...prev,
                        validFrom: newStart,
                        anchorDay: startDay >= 1 && startDay <= 28 ? startDay : prev.anchorDay,
                      }));
                    }}
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">
                    End Date (Valid To) *
                  </label>
                  <input
                    type="date"
                    required
                    value={contractForm.validTo}
                    min={contractForm.validFrom}
                    onChange={(e) => setContractForm({ ...contractForm, validTo: e.target.value })}
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">
                    Value per Cycle ({client.currency || "INR"}) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={contractForm.amountMajor}
                    onChange={(e) => setContractForm({ ...contractForm, amountMajor: e.target.value })}
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums font-semibold text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">
                    Billing Frequency
                  </label>
                  <select
                    value={contractForm.billingCycle}
                    onChange={(e) => setContractForm({ ...contractForm, billingCycle: e.target.value })}
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="half_yearly">Half-Yearly</option>
                    <option value="yearly">Annual (Yearly)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--ink-secondary)] mb-1.5 font-medium">
                    Billing Anchor Day
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={contractForm.anchorDay}
                    onChange={(e) =>
                      setContractForm({ ...contractForm, anchorDay: Number(e.target.value || 1) })
                    }
                    className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Live Auto-Calculated Tenure & Valuation Summary Box */}
          <div className="p-3.5 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                Auto-Calculated Tenure &amp; Valuation
              </span>
              <StatusPill tone="info">{liveModalTenure.tenureLabel}</StatusPill>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              <div>
                <div className="text-[var(--ink-muted)]">Effective Window</div>
                <div className="font-mono tabular-nums font-semibold text-[var(--ink-primary)]">
                  {liveModalTenure.dateRangeLabel}
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">
                  {contractForm.isOneTime ? "Settlement Mode" : "Billing Cycles"}
                </div>
                <div className="font-semibold text-[var(--ink-primary)]">
                  {contractForm.isOneTime
                    ? "Single Milestone (1x)"
                    : `${liveModalTenure.totalCycles} ${liveModalTenure.cycleLabel} Cycles`}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-[var(--ink-muted)]">Total Contract Value</div>
                <div className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(liveModalTenure.totalContractValueMinor)}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={contractForm.activateImmediately}
                onChange={(e) =>
                  setContractForm({ ...contractForm, activateImmediately: e.target.checked })
                }
                className="rounded border-[var(--border-strong)] text-[var(--accent-signal)]"
              />
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Set as Active Contract immediately (syncs across dashboards &amp; embeds)
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowContractModal(false);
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
            >
              {submitting
                ? "Saving..."
                : editingContractId
                  ? "Save Contract & Tenure"
                  : "Create Contract"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>

      {/* Invoice Generation Modal */}
      <FluidModal
        open={showInvoiceModal}
        onClose={() => {
          if (!submitting) setShowInvoiceModal(false);
        }}
        title="Generate client invoice"
        subtitle={client.name}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4 text-xs">
          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
              Service Line Description *
            </label>
            <input
              type="text"
              required
              value={invoiceForm.description}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, description: e.target.value })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
                Invoice Amount ({client.currency || "INR"}) *
              </label>
              <input
                type="number"
                required
                min="1"
                value={invoiceForm.amountMajor}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, amountMajor: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums font-semibold text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
                Payment Due Date *
              </label>
              <input
                type="date"
                required
                value={invoiceForm.dueDate}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">Tax Mode</label>
              <select
                value={invoiceForm.billingMode}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, billingMode: e.target.value as "gst" | "non_gst" })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              >
                <option value="non_gst">Non-GST</option>
                <option value="gst">GST (18%)</option>
              </select>
            </div>
            <div className="flex items-center sm:pt-5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={invoiceForm.issueImmediately}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, issueImmediately: e.target.checked })}
                  className="rounded border-[var(--border-strong)] text-[var(--accent-signal)]"
                />
                <span className="font-medium text-[var(--ink-secondary)]">Issue immediately to client</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setShowInvoiceModal(false)}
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
            >
              {submitting ? "Generating..." : "Generate Invoice"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>

      {/* API Key Modal */}
      <FluidModal
        open={showApiKeyModal}
        onClose={() => {
          if (!submitting) setShowApiKeyModal(false);
        }}
        title="Generate client API key"
        subtitle={client.name}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleGenerateApiKey} className="space-y-4 text-xs">
          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
              Key Description / Name *
            </label>
            <input
              type="text"
              required
              value={apiKeyForm.name}
              onChange={(e) => setApiKeyForm({ ...apiKeyForm, name: e.target.value })}
              placeholder="e.g. Next.js Edge Middleware"
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">Key Type</label>
            <select
              value={apiKeyForm.type}
              onChange={(e) => setApiKeyForm({ ...apiKeyForm, type: e.target.value as "secret" | "publishable" })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
            >
              <option value="secret">Secret Key (rsk_live_...) — Backend / Proxy only</option>
              <option value="publishable">Publishable Key (rpk_live_...) — Browser embed</option>
            </select>
          </div>

          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">Scopes</label>
            <div className="grid grid-cols-2 gap-2">
              {["access:read", "billing:read", "contracts:read", "fleet:read", "monitoring:read", "support:read", "analytics:read"].map((scope) => (
                <label
                  key={scope}
                  className="flex items-center gap-2 p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={apiKeyForm.scopes.includes(scope)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setApiKeyForm({ ...apiKeyForm, scopes: [...apiKeyForm.scopes, scope] });
                      } else {
                        setApiKeyForm({ ...apiKeyForm, scopes: apiKeyForm.scopes.filter((s) => s !== scope) });
                      }
                    }}
                    className="rounded border-[var(--border-strong)] text-[var(--accent-signal)]"
                  />
                  <span className="font-mono text-[11px] text-[var(--ink-primary)]">{scope}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setShowApiKeyModal(false)}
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
            >
              {submitting ? "Generating..." : "Generate Key"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>

      {/* Domain Monitoring Modal */}
      <FluidModal
        open={showDomainModal}
        onClose={() => {
          if (!submitting) setShowDomainModal(false);
        }}
        title="Enroll monitored domain"
        subtitle={client.name}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateDomain} className="space-y-4 text-xs">
          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
              Service / App Name *
            </label>
            <input
              type="text"
              required
              value={domainForm.name}
              onChange={(e) => setDomainForm({ ...domainForm, name: e.target.value })}
              placeholder="e.g. Production Web App"
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
              Hostname (FQDN) *
            </label>
            <input
              type="text"
              required
              value={domainForm.hostname}
              onChange={(e) => setDomainForm({ ...domainForm, hostname: e.target.value })}
              placeholder="e.g. app.clientdomain.com"
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">Port</label>
            <input
              type="number"
              value={domainForm.port}
              onChange={(e) => setDomainForm({ ...domainForm, port: e.target.value })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setShowDomainModal(false)}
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
            >
              {submitting ? "Enrolling..." : "Enroll Domain"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>

      {/* Access Gate Override Modal */}
      <FluidModal
        open={showOverrideModal}
        onClose={() => {
          if (!submitting) setShowOverrideModal(false);
        }}
        title="Configure access gate"
        subtitle={client.name}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3.5 bg-[var(--bg-subtle)]/70 rounded-xl border border-[var(--border-hairline)] space-y-2 text-xs">
            <div className="flex justify-between items-center gap-2">
              <span className="text-[var(--ink-secondary)]">Current Evaluated State</span>
              <StatusPill tone={currentEntitlement?.allowed ? "success" : "danger"}>
                {formatLabel(currentEntitlement?.status || "Active")}
              </StatusPill>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-[var(--ink-secondary)]">Access Permitted</span>
              <span className={`font-semibold ${currentEntitlement?.allowed ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                {currentEntitlement?.allowed ? "Allowed (Pass Issued)" : "Blocked (Redirects to payment-due)"}
              </span>
            </div>
            {currentEntitlement?.manualOverride && (
              <div className="flex justify-between items-center pt-2 border-t border-[var(--border-hairline)]">
                <span className="text-[var(--accent-signal)] font-semibold">Active Manual Override</span>
                <span className="font-mono text-[var(--accent-signal)] font-bold">
                  {currentEntitlement.manualOverride.mode.toUpperCase()}
                </span>
              </div>
            )}
          </div>

          <form onSubmit={handleSetOverride} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
                Override Mode *
              </label>
              <select
                value={overrideForm.mode}
                onChange={(e) => setOverrideForm({ ...overrideForm, mode: e.target.value as "allow" | "block" | "maintenance" })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              >
                <option value="allow">ALLOW — Force pass (grace period / VIP client)</option>
                <option value="block">BLOCK — Force block immediate access</option>
                <option value="maintenance">MAINTENANCE — Display maintenance notice</option>
              </select>
            </div>

            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
                Override Note / Reason
              </label>
              <input
                type="text"
                value={overrideForm.note}
                onChange={(e) => setOverrideForm({ ...overrideForm, note: e.target.value })}
                placeholder="e.g. Extended payment terms approved until Friday"
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-[var(--ink-secondary)] mb-1.5 font-semibold">
                Valid Until (Optional)
              </label>
              <input
                type="datetime-local"
                value={overrideForm.validUntil}
                onChange={(e) => setOverrideForm({ ...overrideForm, validUntil: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-signal)] focus:outline-none transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[var(--border-hairline)]">
              {currentEntitlement?.manualOverride ? (
                <ActionButton
                  variant="danger"
                  size="sm"
                  onClick={handleClearOverride}
                  disabled={submitting}
                >
                  Clear Override
                </ActionButton>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowOverrideModal(false)}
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
                >
                  {submitting ? "Saving..." : "Apply Override"}
                </ActionButton>
              </div>
            </div>
          </form>
        </div>
      </FluidModal>
    </div>
  );
}
