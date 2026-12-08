"use client";

import { useState } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import {
  Users,
  Plus,
  Search,
  Mail,
  FolderKanban,
  CheckCircle2,
  Edit2,
  Key,
  Copy,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  Send,
  Shield,
  Ban,
  Trash2,
  ExternalLink,
  Calendar,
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
  ActionButton,
  FluidModal,
  FluidDrawer,
  type StatusTone,
} from "@/components/ui/rsl-kit";
import {
  INDIAN_STATES,
  SUPPORTED_COUNTRIES,
  validatePincode,
  validateGstin,
  validatePan,
  formatCurrency,
  getCurrencySymbol,
} from "@/lib/currency";
import { formatDate } from "@/lib/format";
import { formatInitials } from "@/lib/format-initials";
import {
  calculateContractTenure,
  addTenurePresetToDate,
} from "@/lib/contract-tenure";

export interface ClientContact {
  id: string;
  name: string;
  email: string;
  phone?: string;
  isPrimary: boolean;
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export interface PortalUserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt: number;
}

export interface ClientItem {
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
  contactsCount: number;
  projectsCount: number;
  contractsCount?: number;
  activeContract?: {
    id: string;
    code: string;
    title?: string;
    status: string;
    amountMinor: number;
    currency: string;
    billingCycle: string;
    validFrom: number;
    validTo: number;
    anchorDay?: number;
    taxProfile?: string;
  };
  contacts: ClientContact[];
  projects: Project[];
  portalUsers?: PortalUserItem[];
  entitlementStatus?: string;
  entitlementAllowed?: boolean;
  entitlementReason?: string;
  overrideMode?: string;
  healthScore?: number;
  healthTier?: "EXCELLENT" | "GOOD" | "AT_RISK" | "CRITICAL";
  createdAt: number;
}

interface ClientManagerProps {
  initialClients: ClientItem[];
}

export function ClientManager({ initialClients }: ClientManagerProps) {
  const [clients, setClients] = useState<ClientItem[]>(initialClients);
  const [search, setSearch] = useState("");
  const { showSuccess, showError } = useAlert();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedClient, setSelectedClient] = useState<ClientItem | null>(null);
  const [editingClient, setEditingClient] = useState<ClientItem | null>(null);
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [credentialMode, setCredentialMode] = useState<"direct" | "invite">("direct");
  const [showPassword, setShowPassword] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Credentials creation modal form
  const [credentialsForm, setCredentialsForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "client_admin" as "client_admin" | "client_member",
  });

  // Successful credentials display modal
  const [credentialsSuccess, setCredentialsSuccess] = useState<{
    clientName: string;
    name: string;
    email: string;
    password?: string;
    mode: "direct" | "invite";
  } | null>(null);

  // Entitlement override modal state
  const [entitlementClient, setEntitlementClient] = useState<ClientItem | null>(null);
  const [overrideForm, setOverrideForm] = useState({
    mode: "allow" as "allow" | "block" | "maintenance",
    validUntil: "",
    note: "",
  });

  // API Keys modal state
  const [apiKeysClient, setApiKeysClient] = useState<ClientItem | null>(null);
  const [clientApiKeys, setClientApiKeys] = useState<any[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [showGenerateKeyModal, setShowGenerateKeyModal] = useState(false);
  const [keyFormData, setKeyFormData] = useState({
    name: "Production Access Gate",
    type: "secret" as "secret" | "publishable",
    scopes: ["access:read"],
  });
  const [newlyGeneratedKey, setNewlyGeneratedKey] = useState<{
    apiKey: any;
    rawKey: string;
  } | null>(null);

  const defaultTodayStr = new Date().toISOString().slice(0, 10);

  // Form states for creation
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    gstin: "",
    pan: "",
    billingMode: "non_gst" as "gst" | "non_gst",
    currency: "INR",
    country: "India",
    state: "Karnataka",
    city: "Bengaluru",
    addressLine1: "",
    addressLine2: "",
    postalCode: "560034",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    createPortalCredentials: true,
    credentialMode: "direct" as "direct" | "invite",
    portalPassword: "",
    createInitialContract: true,
    contract: {
      isOneTime: false,
      title: "",
      amountMajor: "25000",
      billingCycle: "monthly",
      anchorDay: new Date().getDate(),
      validFrom: defaultTodayStr,
      validTo: addTenurePresetToDate(defaultTodayStr, 12),
      autoRenew: true,
    },
  });

  const onboardingTenure = calculateContractTenure({
    billingCycle: formData.contract.isOneTime ? "one_time" : formData.contract.billingCycle,
    validFrom: formData.contract.validFrom,
    validTo: formData.contract.isOneTime ? formData.contract.validFrom : formData.contract.validTo,
    amountMinor: Math.round(Number(formData.contract.amountMajor || 0) * 100),
    anchorDay: Number(formData.contract.anchorDay || 1),
    status: "active",
  });

  // Edit form state
  const [editFormData, setEditFormData] = useState({
    name: "",
    slug: "",
    gstin: "",
    pan: "",
    billingMode: "non_gst" as "gst" | "non_gst",
    currency: "INR",
    country: "India",
    state: "",
    city: "",
    addressLine1: "",
    addressLine2: "",
    postalCode: "",
    status: "active" as "active" | "inactive" | "suspended",
  });

  const showToast = (message: string, type: "success" | "error" = "success") => {
    if (type === "error") {
      sileo.error({ title: message });
    } else {
      sileo.success({ title: message });
    }
  };

  const generateStrongPassword = () => {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*";
    let pwd = "RSL-";
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  };

  const copyToClipboard = async (text: string, key = "default") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
      showToast("Copied to clipboard!", "success");
    } catch {
      showToast("Failed to copy to clipboard", "error");
    }
  };

  const refreshClients = async () => {
    try {
      const res = await fetch("/api/v1/admin/clients");
      const data = (await res.json()) as { items?: ClientItem[] };
      if (data.items) {
        setClients(data.items);
        if (selectedClient) {
          const updated = data.items.find((c) => c.id === selectedClient.id);
          if (updated) setSelectedClient(updated);
        }
      }
    } catch (err) {
      console.error("Failed to refresh clients:", err);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.postalCode) {
      const pinCheck = validatePincode(formData.postalCode, formData.country);
      if (!pinCheck.isValid) {
        showError("Invalid Postal Code / Pincode", pinCheck.error || "Please enter a valid postal code");
        return;
      }
    }
    if (formData.gstin) {
      const gstinCheck = validateGstin(formData.gstin, formData.state);
      if (!gstinCheck.isValid) {
        showError("Invalid GSTIN", gstinCheck.error || "Please check GSTIN format and state code");
        return;
      }
    }
    if (formData.pan) {
      const panCheck = validatePan(formData.pan, formData.gstin);
      if (!panCheck.isValid) {
        showError("Invalid PAN", panCheck.error || "Please check PAN format");
        return;
      }
    }

    if (
      formData.createInitialContract &&
      !formData.contract.isOneTime &&
      new Date(formData.contract.validTo).getTime() <= new Date(formData.contract.validFrom).getTime()
    ) {
      showError(
        "Invalid Contract Date Range",
        "For a recurring contract, the End Date must be after the Start Date.",
      );
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        ...formData,
        contract: formData.createInitialContract
          ? {
              ...formData.contract,
              amountMinor: Math.round(Number(formData.contract.amountMajor || 0) * 100),
              billingCycle: formData.contract.isOneTime ? "one_time" : formData.contract.billingCycle,
            }
          : undefined,
      };
      const res = await fetch("/api/v1/admin/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        client: { id: string; name: string };
        portalUser?: { email: string; name: string; password?: string; tempPassword?: string };
        contract?: { code?: string };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to create client");

      if (formData.createPortalCredentials && formData.contactEmail && formData.contactName) {
        const finalPwd = formData.portalPassword || data.portalUser?.password || data.portalUser?.tempPassword;
        const portalUrl = typeof window !== "undefined" ? `${window.location.origin}/portal/login` : "/portal/login";
        showSuccess(
          "Client Onboarded & Contract Active",
          `Client '${data.client.name}' is registered with active portal credentials${formData.createInitialContract ? ` and ${onboardingTenure.tenureLabel} contract` : ""}.`,
          [
            { label: "Organization", value: data.client.name },
            { label: "Contact Name", value: formData.contactName },
            { label: "Login Email", value: formData.contactEmail, copyable: true },
            ...(finalPwd ? [{ label: "Password", value: finalPwd, copyable: true, isMonospace: true }] : []),
            ...(formData.createInitialContract
              ? [
                  { label: "Contract Tenure", value: onboardingTenure.tenureLabel },
                  { label: "Date Window", value: onboardingTenure.dateRangeLabel },
                  { label: "Total Value", value: formatCurrency(onboardingTenure.totalContractValueMinor, formData.currency) },
                ]
              : []),
            { label: "Portal URL", value: portalUrl, copyable: true },
          ],
          `RapidShift Labs Client Portal Access\nOrganization: ${data.client.name}\nLogin URL: ${portalUrl}\nEmail: ${formData.contactEmail}${finalPwd ? `\nPassword: ${finalPwd}` : ""}`
        );
      } else {
        showSuccess(
          "Client Onboarded",
          `Client '${data.client.name}' onboarded${formData.createInitialContract ? ` with ${onboardingTenure.tenureLabel} contract` : ""}.`,
        );
      }

      setShowCreateModal(false);
      const resetToday = new Date().toISOString().slice(0, 10);
      setFormData({
        name: "",
        slug: "",
        gstin: "",
        pan: "",
        billingMode: "non_gst",
        currency: "INR",
        country: "India",
        state: "Karnataka",
        city: "Bengaluru",
        addressLine1: "",
        addressLine2: "",
        postalCode: "560034",
        contactName: "",
        contactEmail: "",
        contactPhone: "",
        createPortalCredentials: true,
        credentialMode: "direct",
        portalPassword: "",
        createInitialContract: true,
        contract: {
          isOneTime: false,
          title: "",
          amountMajor: "25000",
          billingCycle: "monthly",
          anchorDay: new Date().getDate(),
          validFrom: resetToday,
          validTo: addTenurePresetToDate(resetToday, 12),
          autoRenew: true,
        },
      });
      await refreshClients();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create client";
      showError("Onboarding Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (client: ClientItem) => {
    setSelectedClient(null);
    setEditingClient(client);
    setEditFormData({
      name: client.name,
      slug: client.slug,
      gstin: client.gstin || "",
      pan: client.pan || "",
      billingMode: client.billingMode,
      currency: client.currency || "INR",
      country: client.country || "India",
      state: client.state || "Karnataka",
      city: client.city || "Bengaluru",
      addressLine1: client.addressLine1 || "",
      addressLine2: client.addressLine2 || "",
      postalCode: client.postalCode || "",
      status: client.status,
    });
  };

  const handleUpdateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/admin/clients/${editingClient.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editFormData),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to update client");

      showSuccess("Client Profile Updated", `Organization details for '${editFormData.name}' were successfully saved.`);
      setEditingClient(null);
      if (selectedClient && selectedClient.id === editingClient.id) {
        setSelectedClient((prev) => (prev ? { ...prev, ...editFormData } : null));
      }
      await refreshClients();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update client";
      showError("Update Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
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

      const res = await fetch(`/api/v1/admin/clients/${selectedClient.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        user?: { email: string; name: string; password?: string; tempPassword?: string };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to create credentials");

      const finalPassword =
        credentialMode === "direct"
          ? credentialsForm.password || data.user?.password
          : data.user?.password || data.user?.tempPassword;
      const portalUrl = typeof window !== "undefined" ? `${window.location.origin}/portal/login` : "/portal/login";

      setCredentialsSuccess({
        clientName: selectedClient.name,
        email: data.user?.email || credentialsForm.email,
        name: data.user?.name || credentialsForm.name,
        password: finalPassword,
        mode: credentialMode,
      });

      showSuccess(
        credentialMode === "direct" ? "Client Credentials Provisioned" : "Portal Invitation Dispatched",
        credentialMode === "direct"
          ? `Direct credentials generated for ${credentialsForm.name} (${credentialsForm.email}). Copy and securely share them below.`
          : `An invitation email with access details has been dispatched to ${credentialsForm.email}.`,
        [
          { label: "Organization", value: selectedClient.name },
          { label: "User Name", value: credentialsForm.name },
          { label: "Login Email", value: credentialsForm.email, copyable: true },
          ...(finalPassword ? [{ label: "Password", value: finalPassword, copyable: true, isMonospace: true }] : []),
          { label: "Portal Login URL", value: portalUrl, copyable: true },
        ],
        `RapidShift Labs Client Portal Access\nClient: ${selectedClient.name}\nName: ${credentialsForm.name}\nEmail: ${credentialsForm.email}${finalPassword ? `\nPassword: ${finalPassword}` : ""}\nLogin URL: ${portalUrl}`
      );

      setShowCredentialsModal(false);
      setCredentialsForm({ name: "", email: "", password: "", role: "client_admin" });
      await refreshClients();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create credentials";
      showError("Credential Creation Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const loadClientApiKeys = async (clientId: string) => {
    try {
      setLoadingKeys(true);
      const res = await fetch(`/api/v1/admin/api-keys?clientId=${clientId}`);
      const data = (await res.json()) as { items?: any[] };
      if (data.items) {
        setClientApiKeys(data.items);
      }
    } catch (err) {
      console.error("Failed to load client keys:", err);
    } finally {
      setLoadingKeys(false);
    }
  };

  const handleOpenApiKeys = async (client: ClientItem) => {
    setApiKeysClient(client);
    await loadClientApiKeys(client.id);
  };

  const handleGenerateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeysClient) return;
    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/admin/api-keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: apiKeysClient.id,
          name: keyFormData.name,
          type: keyFormData.type,
          scopes: keyFormData.scopes,
        }),
      });
      const data = (await res.json()) as { apiKey: any; rawKey: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to generate API key");
      setNewlyGeneratedKey(data);
      setShowGenerateKeyModal(false);
      showSuccess(
        "API Key Generated",
        `New API key '${keyFormData.name}' for ${apiKeysClient.name} is ready.`,
        [
          { label: "Key Name", value: keyFormData.name },
          { label: "Key Prefix", value: data.apiKey?.keyPrefix || "rsk_live_..." },
          { label: "Raw Secret Key", value: data.rawKey, copyable: true, isMonospace: true },
        ],
        data.rawKey
      );
      await loadClientApiKeys(apiKeysClient.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate key";
      showError("Key Generation Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeApiKey = async (keyId: string) => {
    if (!confirm("Are you sure you want to revoke this API key? This action is permanent and immediate.")) return;
    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/admin/api-keys/${keyId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to revoke API key");
      showSuccess("API Key Revoked", "The key was permanently deactivated.");
      if (apiKeysClient) {
        await loadClientApiKeys(apiKeysClient.id);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to revoke key";
      showError("Key Revocation Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEntitlement = (client: ClientItem) => {
    setEntitlementClient(client);
    setOverrideForm({
      mode: (client.overrideMode as any) || "allow",
      validUntil: "",
      note: client.entitlementReason || "",
    });
  };

  const handleSetOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entitlementClient) return;
    try {
      setSubmitting(true);
      const validUntilTs = overrideForm.validUntil ? new Date(overrideForm.validUntil).getTime() : null;
      const res = await fetch(`/api/v1/admin/entitlements/${entitlementClient.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: overrideForm.mode,
          validUntil: validUntilTs,
          note: overrideForm.note,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to set override");
      showSuccess("Gate Override Set", `Entitlement override '${overrideForm.mode}' applied for ${entitlementClient.name}.`);
      setEntitlementClient(null);
      await refreshClients();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to apply override";
      showError("Override Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearOverride = async () => {
    if (!entitlementClient) return;
    try {
      setSubmitting(true);
      const res = await fetch(`/api/v1/admin/entitlements/${entitlementClient.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to clear override");
      showSuccess("Override Cleared", `Manual gate override removed for ${entitlementClient.name}.`);
      setEntitlementClient(null);
      await refreshClients();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to clear override";
      showError("Clear Override Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Filter clients locally
  const filteredClients = clients.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q) || (c.gstin && c.gstin.toLowerCase().includes(q));
  });

  const getHealthTone = (tier?: ClientItem["healthTier"]): StatusTone => {
    switch (tier) {
      case "GOOD":
        return "info";
      case "AT_RISK":
        return "warning";
      case "CRITICAL":
        return "danger";
      default:
        return "success";
    }
  };

  const getEntitlementTone = (client: ClientItem): StatusTone => {
    const st = client.entitlementStatus;
    if (st === "Active" || (!st && client.status === "active")) return "success";
    if (st === "Overdue") return "warning";
    return "danger";
  };

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <main className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 flex-1 space-y-6">
        <PageHeader
          title="Clients & Organizations"
          subtitle="Tenant registry, contracts overview, access gate enforcement, and portal credentials."
          actions={
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => setShowCreateModal(true)}
              data-testid="new-client-btn"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Onboard Client</span>
            </ActionButton>
          }
        />

        {/* Quick Metrics Ribbon */}
        <MetricStrip columns={5}>
          <MetricItem label="Total Tenants" value={clients.length} />
          <MetricItem
            label="Active Status"
            value={clients.filter((c) => c.status === "active").length}
            tone="accent"
          />
          <MetricItem
            label="GST Compliant"
            value={clients.filter((c) => c.billingMode === "gst").length}
            tone="accent"
          />
          <MetricItem
            label="Gate Issues"
            value={clients.filter((c) => c.entitlementAllowed === false).length}
            tone={clients.some((c) => c.entitlementAllowed === false) ? "danger" : "neutral"}
          />
          <MetricItem
            label="Health Alert"
            value={`${clients.filter((c) => (c.healthScore ?? 100) < 70).length} At Risk`}
            tone={clients.some((c) => (c.healthScore ?? 100) < 70) ? "warning" : "neutral"}
          />
        </MetricStrip>

        {/* Search Bar */}
        <SurfacePanel padded={false} className="px-4 sm:px-5 py-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md min-w-0">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none" />
              <input
                type="text"
                placeholder="Search clients by name, slug or GSTIN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="search-clients-input"
              />
            </div>
            <span className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
              Showing {filteredClients.length} of {clients.length} organizations
            </span>
          </div>
        </SurfacePanel>

        {/* Mobile Client Cards (< md) */}
        <div className="md:hidden space-y-3" data-testid="clients-mobile-cards">
          {filteredClients.length === 0 ? (
            <SurfacePanel>
              <div className="py-6 text-center space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-muted)] flex items-center justify-center mx-auto">
                  <Users className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    {search.trim() ? `No organizations match "${search.trim()}"` : "No client organizations yet"}
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {search.trim()
                      ? "Adjust your search or clear the filter to view all clients."
                      : "Onboard your first organization to configure contracts, billing, and portal access."}
                  </p>
                </div>
              </div>
            </SurfacePanel>
          ) : (
            filteredClients.map((client) => {
              const cTenure = client.activeContract
                ? calculateContractTenure({
                    billingCycle: client.activeContract.billingCycle,
                    validFrom: client.activeContract.validFrom,
                    validTo: client.activeContract.validTo,
                    amountMinor: client.activeContract.amountMinor,
                    anchorDay: client.activeContract.anchorDay,
                    status: client.activeContract.status,
                  })
                : null;
              return (
                <div
                  key={`mobile-${client.id}`}
                  onClick={() => setSelectedClient(client)}
                  className="rsl-surface-card p-4 space-y-3 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] flex items-center justify-center font-bold text-xs text-[var(--accent-signal)] shrink-0">
                        {formatInitials(client.name, "C")}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[var(--ink-primary)] truncate" title={client.name}>
                          {client.name}
                        </div>
                        <div className="text-xs text-[var(--ink-muted)] font-mono truncate" title={client.slug}>
                          {client.slug}
                        </div>
                      </div>
                    </div>
                    <span className="font-bold text-xs font-mono tabular-nums text-[var(--ink-primary)] shrink-0">
                      {client.healthScore ?? 100}%
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <StatusPill tone={getEntitlementTone(client)}>
                      {client.entitlementStatus || "Active"}
                    </StatusPill>
                    <StatusPill tone={client.billingMode === "gst" ? "info" : "neutral"}>
                      {client.billingMode === "gst" ? "GST" : "Non-GST"}
                    </StatusPill>
                    {cTenure && client.activeContract && (
                      <span className="font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
                        {formatCurrency(client.activeContract.amountMinor, client.activeContract.currency)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2.5 border-t border-[var(--border-hairline)]">
                    <Link
                      href={`/admin/clients/${client.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-9 px-3 rounded-lg text-xs font-semibold text-white bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] transition-colors"
                    >
                      <span>Workspace</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </Link>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenEntitlement(client);
                      }}
                    >
                      Gate
                    </ActionButton>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenEdit(client);
                      }}
                      aria-label={`Edit ${client.name}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </ActionButton>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Clients Table (Desktop >= md) */}
        <div className="hidden md:block">
          <DataTableShell
            isEmpty={filteredClients.length === 0}
            emptyState={
              <div className="py-12 px-6 text-center max-w-sm mx-auto space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-muted)] flex items-center justify-center mx-auto">
                  <Users className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    {search.trim() ? `No organizations match "${search.trim()}"` : "No client organizations yet"}
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {search.trim()
                      ? "Adjust your search or clear the filter to view all clients."
                      : "Onboard your first organization to configure contracts, billing, and portal access."}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  {search.trim() ? (
                    <ActionButton variant="secondary" size="sm" onClick={() => setSearch("")}>
                      Clear Search
                    </ActionButton>
                  ) : (
                    <ActionButton variant="primary" size="sm" onClick={() => setShowCreateModal(true)}>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Onboard Client</span>
                    </ActionButton>
                  )}
                </div>
              </div>
            }
          >
            <table className="w-full text-left border-collapse text-sm" data-testid="clients-table">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs text-[var(--ink-secondary)]">
                  <th className="py-3.5 px-5 font-medium whitespace-nowrap">Organization</th>
                  <th className="py-3.5 px-5 font-medium whitespace-nowrap">Health Index</th>
                  <th className="py-3.5 px-5 font-medium whitespace-nowrap">Contract &amp; Tenure</th>
                  <th className="py-3.5 px-5 font-medium whitespace-nowrap">Billing Mode</th>
                  <th className="py-3.5 px-5 font-medium whitespace-nowrap">Location</th>
                  <th className="py-3.5 px-5 font-medium whitespace-nowrap">Contacts / Projects</th>
                  <th className="py-3.5 px-5 font-medium whitespace-nowrap">Gate / Entitlement</th>
                  <th className="py-3.5 px-5 font-medium whitespace-nowrap">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filteredClients.map((client) => {
                  const cTenure = client.activeContract
                    ? calculateContractTenure({
                        billingCycle: client.activeContract.billingCycle,
                        validFrom: client.activeContract.validFrom,
                        validTo: client.activeContract.validTo,
                        amountMinor: client.activeContract.amountMinor,
                        anchorDay: client.activeContract.anchorDay,
                        status: client.activeContract.status,
                      })
                    : null;
                  return (
                    <tr
                      key={client.id}
                      className="hover:bg-[var(--bg-subtle)]/45 transition-colors cursor-pointer"
                      onClick={() => setSelectedClient(client)}
                      data-testid={`client-row-${client.id}`}
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] flex items-center justify-center font-bold text-xs text-[var(--accent-signal)] shrink-0">
                            {formatInitials(client.name, "C")}
                          </div>
                          <div className="min-w-0 max-w-[200px]">
                            <Link
                              href={`/admin/clients/${client.id}`}
                              onClick={(e) => e.stopPropagation()}
                              title={client.name}
                              className="block font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-signal)] transition-colors truncate"
                            >
                              {client.name}
                            </Link>
                            <div className="text-xs text-[var(--ink-muted)] font-mono mt-0.5 truncate" title={client.slug}>
                              {client.slug}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-[var(--ink-primary)] font-mono tabular-nums">
                            {client.healthScore ?? 100}%
                          </span>
                          <StatusPill tone={getHealthTone(client.healthTier)}>
                            {client.healthTier || "EXCELLENT"}
                          </StatusPill>
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        {client.activeContract && cTenure ? (
                          <div className="space-y-1 min-w-[165px]">
                            <div className="flex items-center gap-1.5">
                              <StatusPill tone="info">
                                {cTenure.isOneTime ? "One-Time" : cTenure.shortTenureLabel}
                              </StatusPill>
                              <span className="text-xs font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
                                {formatCurrency(client.activeContract.amountMinor, client.activeContract.currency)}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-[var(--ink-secondary)] truncate" title={cTenure.dateRangeLabel}>
                              {cTenure.dateRangeLabel}
                            </div>
                            {!cTenure.isOneTime && (
                              <div className="flex items-center gap-1.5">
                                <div className="w-16 h-1 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      cTenure.isExpired ? "bg-rose-500" : cTenure.isExpiringSoon ? "bg-amber-500" : "bg-[var(--accent-signal)]"
                                    }`}
                                    style={{ width: `${cTenure.progressPct}%` }}
                                  />
                                </div>
                                <span className="text-[10px] font-mono tabular-nums text-[var(--ink-muted)]">
                                  {cTenure.remainingLabel}
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <Link
                            href={`/admin/clients/${client.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-signal)] hover:underline whitespace-nowrap"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Set Tenure</span>
                          </Link>
                        )}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <StatusPill tone={client.billingMode === "gst" ? "info" : "neutral"}>
                          {client.billingMode === "gst" ? "GST Billed" : "Non-GST"}
                        </StatusPill>
                        {client.gstin && (
                          <div className="text-[11px] text-[var(--ink-muted)] font-mono mt-1 tabular-nums">
                            {client.gstin}
                          </div>
                        )}
                      </td>
                      <td
                        className="py-3.5 px-5 text-[var(--ink-secondary)] text-xs max-w-[160px] truncate"
                        title={client.city && client.state ? `${client.city}, ${client.state}` : client.state || "India"}
                      >
                        {client.city && client.state ? `${client.city}, ${client.state}` : client.state || "India"}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                        <div className="flex items-center gap-3 font-mono tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                            {client.contactsCount}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <FolderKanban className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                            {client.projectsCount}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          <span data-testid={`entitlement-badge-${client.id}`}>
                            <StatusPill tone={getEntitlementTone(client)}>
                              {client.entitlementStatus || "Active"}
                            </StatusPill>
                          </span>
                          {client.overrideMode && (
                            <span className="text-[11px] font-mono text-[var(--accent-signal)] bg-[var(--accent-signal-soft)] px-1.5 py-0.5 rounded border border-[var(--border-hairline)]">
                              Override: {client.overrideMode}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <StatusPill tone={client.status === "active" ? "success" : "danger"}>
                          {client.status.charAt(0).toUpperCase() + client.status.slice(1)}
                        </StatusPill>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/admin/clients/${client.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-lg text-xs font-semibold text-white bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] transition-colors"
                            title="Open Dedicated Full Page Workspace"
                            data-testid={`workspace-link-${client.id}`}
                          >
                            <span>Workspace</span>
                            <ExternalLink className="w-3 h-3 opacity-80" />
                          </Link>
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedClient(client);
                            }}
                            title="Quick Drawer View"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Drawer</span>
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEntitlement(client);
                            }}
                            title="Entitlement Override"
                            data-testid={`override-btn-${client.id}`}
                          >
                            <Shield className="w-3.5 h-3.5" />
                            <span>Gate</span>
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenApiKeys(client);
                            }}
                            title="API Keys"
                            data-testid={`api-keys-btn-${client.id}`}
                          >
                            <Key className="w-3.5 h-3.5" />
                          </ActionButton>
                          <ActionButton
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEdit(client);
                            }}
                            title="Edit Client"
                            data-testid={`edit-client-${client.id}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </ActionButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </DataTableShell>
        </div>
      </main>

      {/* Create Client Modal */}
      <FluidModal
        open={showCreateModal}
        onClose={() => {
          if (!submitting) setShowCreateModal(false);
        }}
        title="Onboard new client"
        subtitle="Configure legal organization profile, tax mode, portal access, and optional initial contract."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreateClient} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Legal Organization Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Acme Innovations Pvt Ltd"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              data-testid="create-client-name"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Country *
              </label>
              <select
                value={formData.country}
                onChange={(e) => {
                  const newCountry = e.target.value;
                  const found = SUPPORTED_COUNTRIES.find((c) => c.name === newCountry);
                  setFormData({
                    ...formData,
                    country: newCountry,
                    currency: found?.currency || formData.currency,
                    state: newCountry === "India" ? "Karnataka" : "",
                  });
                }}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="create-client-country"
              >
                {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.name}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Settlement Currency *
              </label>
              <select
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="create-client-currency"
              >
                <option value="INR">INR (₹) - Indian Rupee</option>
                <option value="USD">USD ($) - US Dollar</option>
                <option value="EUR">EUR (€) - Euro</option>
                <option value="GBP">GBP (£) - British Pound</option>
                <option value="AED">AED - UAE Dirham</option>
                <option value="SGD">SGD (S$) - Singapore Dollar</option>
                <option value="CAD">CAD (CA$) - Canadian Dollar</option>
                <option value="AUD">AUD (A$) - Australian Dollar</option>
                <option value="JPY">JPY (¥) - Japanese Yen</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Billing Mode
              </label>
              <select
                value={formData.billingMode}
                onChange={(e) => setFormData({ ...formData, billingMode: e.target.value as "non_gst" | "gst" })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              >
                <option value="non_gst">Non-GST (Zero Tax / Export)</option>
                <option value="gst">GST (18% - Intra/Inter-state)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Permanent Account Number (PAN)
              </label>
              <input
                type="text"
                maxLength={10}
                placeholder="ABCDE1234F"
                value={formData.pan}
                onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] font-mono uppercase transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                GSTIN {formData.billingMode === "gst" ? "*" : "(Optional)"}
              </label>
              <input
                type="text"
                maxLength={15}
                placeholder="29ABCDE1234F1Z5"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] font-mono uppercase transition-colors"
              />
              {formData.gstin && formData.gstin.length === 15 && (
                <p className="text-[11px] font-mono text-[var(--ink-muted)] mt-1">
                  State Code: {formData.gstin.slice(0, 2)}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                State / Province *
              </label>
              {formData.country.toLowerCase() === "india" ? (
                <select
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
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
                  placeholder="e.g. California, Dubai, Ontario"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                City *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Bengaluru"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                {formData.country.toLowerCase() === "india" ? "PIN Code (6-digit) *" : "Postal Code *"}
              </label>
              <input
                type="text"
                required
                maxLength={formData.country.toLowerCase() === "india" ? 6 : 10}
                placeholder={formData.country.toLowerCase() === "india" ? "560034" : "94016"}
                value={formData.postalCode}
                onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] font-mono tabular-nums transition-colors"
                data-testid="create-client-pincode"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Street Address Line 1
              </label>
              <input
                type="text"
                placeholder="e.g. 42 Tech Park, 80 Feet Road"
                value={formData.addressLine1}
                onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Street Address Line 2
              </label>
              <input
                type="text"
                placeholder="e.g. Suite 500, Block B"
                value={formData.addressLine2}
                onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              />
            </div>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-3">
            <h4 className="text-xs font-semibold text-[var(--ink-primary)] mb-2">Primary Contact</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--ink-secondary)] mb-1">Contact Name</label>
                <input
                  type="text"
                  placeholder="Jane Doe"
                  value={formData.contactName}
                  onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--ink-secondary)] mb-1">Email</label>
                <input
                  type="email"
                  placeholder="jane@client.com"
                  value={formData.contactEmail}
                  onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Optional Portal Credentials Creation */}
          <div className="border-t border-[var(--border-hairline)] pt-3">
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={formData.createPortalCredentials}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setFormData({
                      ...formData,
                      createPortalCredentials: checked,
                      portalPassword: checked && !formData.portalPassword ? generateStrongPassword() : formData.portalPassword,
                    });
                  }}
                  className="rounded border-[var(--border-strong)] text-[var(--accent-signal)]"
                />
                <span>Provision Client Portal Login Access</span>
              </label>
              <span className="text-[11px] text-[var(--ink-muted)]">Client Admin</span>
            </div>

            {formData.createPortalCredentials && (
              <div className="bg-[var(--bg-subtle)]/70 p-3 rounded-xl border border-[var(--border-hairline)] space-y-3 mt-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormData({
                        ...formData,
                        credentialMode: "direct",
                        portalPassword: formData.portalPassword || generateStrongPassword(),
                      });
                    }}
                    className={`min-h-9 px-2.5 rounded-lg font-medium text-xs flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                      formData.credentialMode === "direct"
                        ? "bg-[var(--accent-signal)] text-white border-[var(--accent-signal)]"
                        : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)]"
                    }`}
                  >
                    <Key className="w-3.5 h-3.5" />
                    <span>Set Password Directly</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, credentialMode: "invite" })}
                    className={`min-h-9 px-2.5 rounded-lg font-medium text-xs flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                      formData.credentialMode === "invite"
                        ? "bg-[var(--accent-signal)] text-white border-[var(--accent-signal)]"
                        : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)]"
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Send Invite Email</span>
                  </button>
                </div>

                {formData.credentialMode === "direct" ? (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-[var(--ink-secondary)] font-medium">Initial Password</label>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, portalPassword: generateStrongPassword() })}
                        className="text-[11px] text-[var(--accent-signal)] hover:underline flex items-center gap-1 font-medium cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Regenerate</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      required={formData.createPortalCredentials}
                      value={formData.portalPassword}
                      onChange={(e) => setFormData({ ...formData, portalPassword: e.target.value })}
                      placeholder="e.g. RSL-8xK9!mQ2#vL"
                      className="w-full px-3 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                    />
                    <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                      The password will be displayed immediately after onboarding so you can copy it.
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    An invitation with a temporary password will be sent to the primary contact email upon creation.
                  </p>
                )}
              </div>
            )}

            {/* Contract & Engagement Tenure (One-Time vs Date Range) */}
            <div className="mt-4 pt-4 border-t border-[var(--border-hairline)]">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.createInitialContract}
                    onChange={(e) =>
                      setFormData({ ...formData, createInitialContract: e.target.checked })
                    }
                    className="rounded border-[var(--border-strong)] text-[var(--accent-signal)]"
                  />
                  <span>Configure Initial Contract &amp; Engagement Tenure</span>
                </label>
                <span className="text-[11px] text-[var(--accent-signal)] font-mono font-semibold">
                  {formData.createInitialContract ? onboardingTenure.tenureLabel : "Optional"}
                </span>
              </div>

              {formData.createInitialContract && (
                <div className="bg-[var(--bg-subtle)]/70 p-3.5 rounded-xl border border-[var(--border-hairline)] space-y-3 mt-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1.5">
                      Engagement Type *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            contract: { ...formData.contract, isOneTime: false },
                          })
                        }
                        className={`p-2.5 rounded-lg font-semibold text-xs flex flex-col items-start border transition-colors cursor-pointer ${
                          !formData.contract.isOneTime
                            ? "bg-[var(--accent-signal)] text-white border-[var(--accent-signal)]"
                            : "bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]"
                        }`}
                      >
                        <span>Recurring / Date Range</span>
                        <span
                          className={`text-[11px] font-normal mt-0.5 ${
                            !formData.contract.isOneTime ? "text-blue-100" : "text-[var(--ink-muted)]"
                          }`}
                        >
                          Calculate tenure from date range
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            contract: { ...formData.contract, isOneTime: true },
                          })
                        }
                        className={`p-2.5 rounded-lg font-semibold text-xs flex flex-col items-start border transition-colors cursor-pointer ${
                          formData.contract.isOneTime
                            ? "bg-[var(--accent-signal)] text-white border-[var(--accent-signal)]"
                            : "bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]"
                        }`}
                      >
                        <span>One-Time Engagement</span>
                        <span
                          className={`text-[11px] font-normal mt-0.5 ${
                            formData.contract.isOneTime ? "text-blue-100" : "text-[var(--ink-muted)]"
                          }`}
                        >
                          Single project / milestone
                        </span>
                      </button>
                    </div>
                  </div>

                  {formData.contract.isOneTime ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-[var(--ink-secondary)] mb-1 font-medium">
                          One-Time Value ({formData.currency}) *
                        </label>
                        <input
                          type="number"
                          min="1"
                          required={formData.createInitialContract}
                          value={formData.contract.amountMajor}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              contract: { ...formData.contract, amountMajor: e.target.value },
                            })
                          }
                          className="w-full px-2.5 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums font-semibold text-[var(--ink-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[var(--ink-secondary)] mb-1 font-medium">
                          Effective Date *
                        </label>
                        <input
                          type="date"
                          required={formData.createInitialContract}
                          value={formData.contract.validFrom}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              contract: {
                                ...formData.contract,
                                validFrom: e.target.value,
                                validTo: e.target.value,
                              },
                            })
                          }
                          className="w-full px-2.5 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                          Select Contract Date Range *
                        </span>
                        <div className="flex items-center gap-1">
                          {[
                            { label: "+3M", m: 3 },
                            { label: "+6M", m: 6 },
                            { label: "+1Y", m: 12 },
                            { label: "+2Y", m: 24 },
                          ].map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() =>
                                setFormData({
                                  ...formData,
                                  contract: {
                                    ...formData.contract,
                                    validTo: addTenurePresetToDate(formData.contract.validFrom, p.m),
                                  },
                                })
                              }
                              className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-mono font-semibold text-[var(--accent-signal)] hover:bg-[var(--accent-signal-soft)] cursor-pointer transition-colors"
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-[var(--ink-muted)] mb-1">Start Date (From)</label>
                          <input
                            type="date"
                            required={formData.createInitialContract}
                            value={formData.contract.validFrom}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                contract: { ...formData.contract, validFrom: e.target.value },
                              })
                            }
                            className="w-full px-2.5 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--ink-muted)] mb-1">End Date (To)</label>
                          <input
                            type="date"
                            required={formData.createInitialContract}
                            min={formData.contract.validFrom}
                            value={formData.contract.validTo}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                contract: { ...formData.contract, validTo: e.target.value },
                              })
                            }
                            className="w-full px-2.5 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-[var(--ink-muted)] mb-1">
                            Value / Cycle ({formData.currency})
                          </label>
                          <input
                            type="number"
                            min="1"
                            required={formData.createInitialContract}
                            value={formData.contract.amountMajor}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                contract: { ...formData.contract, amountMajor: e.target.value },
                              })
                            }
                            className="w-full px-2.5 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums font-semibold text-[var(--ink-primary)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[var(--ink-muted)] mb-1">Billing Cycle</label>
                          <select
                            value={formData.contract.billingCycle}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                contract: { ...formData.contract, billingCycle: e.target.value },
                              })
                            }
                            className="w-full px-2.5 min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)]"
                          >
                            <option value="monthly">Monthly</option>
                            <option value="quarterly">Quarterly</option>
                            <option value="half_yearly">Half-Yearly</option>
                            <option value="yearly">Annual (Yearly)</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Live Calculated Tenure Banner */}
                  <div className="p-3 rounded-lg bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--ink-primary)] truncate">
                        Tenure: {onboardingTenure.tenureLabel}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--ink-secondary)]">
                        {onboardingTenure.dateRangeLabel}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-[var(--ink-muted)]">Total Value (TCV)</div>
                      <div className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(onboardingTenure.totalContractValueMinor, formData.currency)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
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
              data-testid="submit-create-client"
            >
              {submitting ? "Creating..." : "Create Client"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>

      {/* Edit Client Modal */}
      <FluidModal
        open={Boolean(editingClient)}
        onClose={() => {
          if (!submitting) setEditingClient(null);
        }}
        title="Edit client organization"
        subtitle={editingClient?.name}
        maxWidthClass="max-w-lg"
      >
        {editingClient && (
          <form onSubmit={handleUpdateClient} className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Legal Organization Name *
              </label>
              <input
                type="text"
                required
                value={editFormData.name}
                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="edit-client-name"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Slug
                </label>
                <input
                  type="text"
                  value={editFormData.slug}
                  onChange={(e) => setEditFormData({ ...editFormData, slug: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Status
                </label>
                <select
                  value={editFormData.status}
                  onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value as "active" | "inactive" | "suspended" })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Billing Mode
                </label>
                <select
                  value={editFormData.billingMode}
                  onChange={(e) => setEditFormData({ ...editFormData, billingMode: e.target.value as "gst" | "non_gst" })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                >
                  <option value="non_gst">Non-GST</option>
                  <option value="gst">GST (18%)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  GSTIN
                </label>
                <input
                  type="text"
                  value={editFormData.gstin}
                  onChange={(e) => setEditFormData({ ...editFormData, gstin: e.target.value.toUpperCase() })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] font-mono uppercase transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  value={editFormData.city}
                  onChange={(e) => setEditFormData({ ...editFormData, city: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  State
                </label>
                <input
                  type="text"
                  value={editFormData.state}
                  onChange={(e) => setEditFormData({ ...editFormData, state: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-[var(--border-hairline)]">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setEditingClient(null)}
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
                data-testid="submit-edit-client"
              >
                {submitting ? "Saving..." : "Save Changes"}
              </ActionButton>
            </div>
          </form>
        )}
      </FluidModal>

      {/* Client Details Drawer */}
      <FluidDrawer
        open={Boolean(selectedClient)}
        onClose={() => {
          if (!showCredentialsModal && !credentialsSuccess) {
            setSelectedClient(null);
          }
        }}
        title={selectedClient?.name}
        subtitle={
          selectedClient ? (
            <span className="font-mono">{selectedClient.slug}</span>
          ) : undefined
        }
        maxWidthClass="max-w-md"
        footer={
          selectedClient ? (
            <div className="w-full flex items-center justify-between gap-2">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => handleOpenEdit(selectedClient)}
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </ActionButton>
              <Link
                href={`/admin/clients/${selectedClient.id}`}
                className="inline-flex items-center justify-center gap-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap bg-[var(--accent-signal)] hover:bg-[var(--accent-signal-hover)] text-white min-h-9 px-3 py-1.5 text-xs rounded-lg shadow-xs"
              >
                <span>Open Full Workspace</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : undefined
        }
      >
        {selectedClient && (
          <div className="space-y-6 text-sm">
            {/* Overview */}
            <div>
              <h4 className="text-xs font-semibold text-[var(--ink-secondary)] mb-2">Organization Details</h4>
              <div className="bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] p-3.5 rounded-xl divide-y divide-[var(--border-hairline)] text-xs">
                <div className="flex justify-between py-2 first:pt-0">
                  <span className="text-[var(--ink-secondary)]">Billing Mode</span>
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {selectedClient.billingMode === "gst" ? "GST" : "Non-GST"}
                  </span>
                </div>
                {selectedClient.gstin && (
                  <div className="flex justify-between py-2">
                    <span className="text-[var(--ink-secondary)]">GSTIN</span>
                    <span className="font-mono text-[var(--ink-primary)]">{selectedClient.gstin}</span>
                  </div>
                )}
                {selectedClient.pan && (
                  <div className="flex justify-between py-2">
                    <span className="text-[var(--ink-secondary)]">PAN</span>
                    <span className="font-mono text-[var(--ink-primary)]">{selectedClient.pan}</span>
                  </div>
                )}
                <div className="flex justify-between py-2">
                  <span className="text-[var(--ink-secondary)]">State</span>
                  <span className="text-[var(--ink-primary)]">{selectedClient.state || "Not set"}</span>
                </div>
                <div className="flex justify-between py-2 last:pb-0 items-center">
                  <span className="text-[var(--ink-secondary)]">Status</span>
                  <StatusPill tone={selectedClient.status === "active" ? "success" : "danger"}>
                    {selectedClient.status.charAt(0).toUpperCase() + selectedClient.status.slice(1)}
                  </StatusPill>
                </div>
              </div>
            </div>

            {/* Active Contract & Calculated Tenure Section */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Contract &amp; Calculated Tenure
                </h4>
                <Link
                  href={`/admin/clients/${selectedClient.id}`}
                  className="text-xs font-semibold text-[var(--accent-signal)] hover:underline"
                >
                  Manage Tenure →
                </Link>
              </div>
              {selectedClient.activeContract ? (
                (() => {
                  const dTenure = calculateContractTenure({
                    billingCycle: selectedClient.activeContract.billingCycle,
                    validFrom: selectedClient.activeContract.validFrom,
                    validTo: selectedClient.activeContract.validTo,
                    amountMinor: selectedClient.activeContract.amountMinor,
                    anchorDay: selectedClient.activeContract.anchorDay,
                    status: selectedClient.activeContract.status,
                  });
                  return (
                    <div className="bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] p-3.5 rounded-xl space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[var(--ink-primary)]">
                          {selectedClient.activeContract.code}
                        </span>
                        <StatusPill tone="info">
                          {dTenure.isOneTime ? "One-Time" : dTenure.cycleLabel}
                        </StatusPill>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--ink-secondary)]">Calculated Tenure</span>
                        <span className="font-semibold text-[var(--ink-primary)]">{dTenure.tenureLabel}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--ink-secondary)]">Date Window</span>
                        <span className="font-mono tabular-nums text-[var(--ink-primary)]">{dTenure.dateRangeLabel}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--ink-secondary)]">Total Value (TCV)</span>
                        <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(
                            dTenure.totalContractValueMinor,
                            selectedClient.activeContract.currency,
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--ink-secondary)]">Next Billing</span>
                        <span className="font-mono tabular-nums text-[var(--ink-primary)]">
                          {dTenure.nextBillingDateLabel}
                        </span>
                      </div>
                      {!dTenure.isOneTime && (
                        <div className="pt-1 space-y-1">
                          <div className="w-full h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[var(--accent-signal)] rounded-full"
                              style={{ width: `${dTenure.progressPct}%` }}
                            />
                          </div>
                          <div className="text-[11px] text-right font-mono tabular-nums text-[var(--ink-secondary)]">
                            {dTenure.progressPct}% elapsed · {dTenure.remainingLabel}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <div className="p-3.5 rounded-xl border border-dashed border-[var(--border-strong)] text-xs text-[var(--ink-secondary)] text-center">
                  No contract tenure configured yet. Open the full workspace to set One-Time or Date-Range tenure.
                </div>
              )}
            </div>

            {/* Contacts */}
            <div>
              <h4 className="text-xs font-semibold text-[var(--ink-secondary)] mb-2">Contacts</h4>
              {selectedClient.contacts.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">No contacts registered.</p>
              ) : (
                <div className="space-y-2">
                  {selectedClient.contacts.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                    >
                      <div className="font-semibold text-[var(--ink-primary)] flex items-center justify-between gap-2">
                        <span className="truncate" title={c.name}>{c.name}</span>
                        {c.isPrimary && <StatusPill tone="info">Primary</StatusPill>}
                      </div>
                      <div className="text-[var(--ink-secondary)] mt-0.5 font-mono [overflow-wrap:anywhere]">
                        {c.email}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Portal Accounts & Credentials Section */}
            <div className="border-t border-[var(--border-hairline)] pt-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold text-[var(--ink-secondary)]">Portal Accounts &amp; Access</h4>
                <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                  {(selectedClient.portalUsers || []).length} registered
                </span>
              </div>

              {(selectedClient.portalUsers || []).length === 0 ? (
                <div className="p-3.5 rounded-xl border border-dashed border-[var(--border-strong)] text-xs text-[var(--ink-secondary)] text-center">
                  No portal login accounts created yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedClient.portalUsers?.map((u) => (
                    <div
                      key={u.id}
                      className="p-3 rounded-xl border border-[var(--border-hairline)] text-xs flex items-center justify-between gap-2 bg-[var(--bg-subtle)]/50"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold flex items-center gap-1.5 text-[var(--ink-primary)]">
                          <Key className="w-3.5 h-3.5 text-[var(--accent-signal)] shrink-0" />
                          <span className="truncate" title={u.name}>{u.name}</span>
                          <StatusPill tone="info">
                            {u.role === "client_admin" ? "Admin" : "Member"}
                          </StatusPill>
                        </div>
                        <div className="text-[var(--ink-secondary)] mt-1 font-mono text-[11px] [overflow-wrap:anywhere]">
                          {u.email}
                        </div>
                      </div>
                      <StatusPill tone="success">{u.status}</StatusPill>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-3">
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setCredentialMode("direct");
                    const primaryContact = selectedClient.contacts.find((c) => c.isPrimary) || selectedClient.contacts[0];
                    setCredentialsForm({
                      name: primaryContact?.name || "",
                      email: primaryContact?.email || "",
                      password: generateStrongPassword(),
                      role: "client_admin",
                    });
                    setShowPassword(true);
                    setShowCredentialsModal(true);
                  }}
                  data-testid="create-credentials-direct-btn"
                >
                  <Key className="w-3.5 h-3.5" />
                  <span>Create Credentials</span>
                </ActionButton>

                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setCredentialMode("invite");
                    const primaryContact = selectedClient.contacts.find((c) => c.isPrimary) || selectedClient.contacts[0];
                    setCredentialsForm({
                      name: primaryContact?.name || "",
                      email: primaryContact?.email || "",
                      password: "",
                      role: "client_admin",
                    });
                    setShowCredentialsModal(true);
                  }}
                  data-testid="send-invite-btn"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Send Invite</span>
                </ActionButton>
              </div>
            </div>
          </div>
        )}
      </FluidDrawer>

      {/* Create Credentials / Invite Modal */}
      <FluidModal
        open={Boolean(showCredentialsModal && selectedClient)}
        onClose={() => {
          if (!submitting) setShowCredentialsModal(false);
        }}
        title="Client portal credentials"
        subtitle={selectedClient ? `Provide portal access for ${selectedClient.name}` : undefined}
        maxWidthClass="max-w-md"
      >
        {selectedClient && (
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

            <form onSubmit={handleCreateCredentials} className="space-y-3.5 text-sm">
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
                    You can copy and share these credentials immediately after clicking create.
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-[var(--accent-signal-soft)] border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--ink-primary)] flex items-start gap-2">
                  <Mail className="w-4 h-4 mt-0.5 shrink-0 text-[var(--accent-signal)]" />
                  <p>
                    An invitation will be sent to <strong>{credentialsForm.email || "the client's email"}</strong> with a one-time setup link and temporary password.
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
                  data-testid="submit-credentials"
                >
                  {submitting ? (
                    "Processing..."
                  ) : credentialMode === "direct" ? (
                    <>
                      <Key className="w-3.5 h-3.5" />
                      <span>Create Credentials</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Email Invite</span>
                    </>
                  )}
                </ActionButton>
              </div>
            </form>
          </div>
        )}
      </FluidModal>

      {/* Success Credentials Display Modal */}
      <FluidModal
        open={Boolean(credentialsSuccess)}
        onClose={() => setCredentialsSuccess(null)}
        title={credentialsSuccess?.mode === "direct" ? "Client credentials created" : "Client invite dispatched"}
        subtitle={credentialsSuccess ? `${credentialsSuccess.clientName} portal account ready` : undefined}
        maxWidthClass="max-w-md"
      >
        {credentialsSuccess && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-xs font-medium text-[var(--ink-primary)]">
                Portal credentials are active and ready to share.
              </span>
            </div>

            <div className="p-3.5 bg-[var(--bg-subtle)]/70 rounded-xl border border-[var(--border-hairline)] space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ink-secondary)]">Portal Login URL</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[var(--ink-primary)] font-medium">/portal/login</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(typeof window !== "undefined" ? `${window.location.origin}/portal/login` : "/portal/login", "url")}
                    className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                    title="Copy URL"
                  >
                    {copiedKey === "url" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ink-secondary)]">Email</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono text-[var(--ink-primary)] font-medium truncate">{credentialsSuccess.email}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(credentialsSuccess.email, "email")}
                    className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer shrink-0"
                    title="Copy Email"
                  >
                    {copiedKey === "email" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {credentialsSuccess.password && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
                  <span className="font-semibold text-[var(--accent-signal)]">Password</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-2 py-0.5 rounded text-[var(--ink-primary)] font-bold">
                      {credentialsSuccess.password}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(credentialsSuccess.password || "", "pwd")}
                      className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                      title="Copy Password"
                    >
                      {copiedKey === "pwd" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <ActionButton
                variant="primary"
                size="sm"
                className="w-full"
                onClick={() => {
                  const url = typeof window !== "undefined" ? `${window.location.origin}/portal/login` : "/portal/login";
                  const payload = `RapidShift Labs Client Portal Access\nOrganization: ${credentialsSuccess.clientName}\nLogin URL: ${url}\nEmail: ${credentialsSuccess.email}${credentialsSuccess.password ? `\nPassword: ${credentialsSuccess.password}` : ""}`;
                  copyToClipboard(payload, "all");
                }}
              >
                {copiedKey === "all" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>Copy Full Login Details</span>
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => setCredentialsSuccess(null)}
              >
                Close
              </ActionButton>
            </div>
          </div>
        )}
      </FluidModal>

      {/* Entitlement Override Modal */}
      <FluidModal
        open={Boolean(entitlementClient)}
        onClose={() => {
          if (!submitting) setEntitlementClient(null);
        }}
        title="Entitlement & access gate override"
        subtitle={
          entitlementClient ? (
            <span className="font-mono">{entitlementClient.name} ({entitlementClient.id})</span>
          ) : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {entitlementClient && (
          <div className="space-y-4">
            <div className="bg-[var(--bg-subtle)]/70 p-3.5 rounded-xl border border-[var(--border-hairline)] space-y-2 text-xs">
              <div className="flex justify-between items-center gap-2">
                <span className="text-[var(--ink-secondary)]">Current Gate Status</span>
                <StatusPill tone={getEntitlementTone(entitlementClient)}>
                  {entitlementClient.entitlementStatus || "Active"}
                </StatusPill>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[var(--ink-secondary)]">Access Permitted</span>
                <span className={`font-semibold ${entitlementClient.entitlementAllowed !== false ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {entitlementClient.entitlementAllowed !== false ? "Allowed (Pass Issued)" : "Blocked (Redirects to payment-due)"}
                </span>
              </div>
              {entitlementClient.entitlementReason && (
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[var(--ink-secondary)]">Evaluation Reason</span>
                  <span className="text-[var(--ink-primary)] italic text-right">{entitlementClient.entitlementReason}</span>
                </div>
              )}
              {entitlementClient.overrideMode && (
                <div className="flex justify-between items-center pt-2 border-t border-[var(--border-hairline)]">
                  <span className="text-[var(--accent-signal)] font-medium">Active Override</span>
                  <span className="font-mono text-[var(--accent-signal)] font-bold">
                    {entitlementClient.overrideMode.toUpperCase()}
                  </span>
                </div>
              )}
            </div>

            <form onSubmit={handleSetOverride} className="space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Override Mode *
                </label>
                <select
                  value={overrideForm.mode}
                  onChange={(e) => setOverrideForm({ ...overrideForm, mode: e.target.value as "allow" | "block" | "maintenance" })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                  data-testid="override-mode-select"
                >
                  <option value="allow">Force Allow (Bypass overdue billing rules)</option>
                  <option value="block">Force Block (Immediate administrative lockout)</option>
                  <option value="maintenance">Maintenance Mode (Temporary access pause)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Valid Until (Optional — leave blank for indefinite)
                </label>
                <input
                  type="datetime-local"
                  value={overrideForm.validUntil}
                  onChange={(e) => setOverrideForm({ ...overrideForm, validUntil: e.target.value })}
                  className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono tabular-nums text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                  data-testid="override-valid-until"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Override Audit Note / Reason
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Granted 7-day grace extension per customer request"
                  value={overrideForm.note}
                  onChange={(e) => setOverrideForm({ ...overrideForm, note: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                  data-testid="override-note"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-hairline)]">
                {entitlementClient.overrideMode ? (
                  <ActionButton
                    variant="danger"
                    size="sm"
                    onClick={handleClearOverride}
                    disabled={submitting}
                    data-testid="clear-override-btn"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Clear Override</span>
                  </ActionButton>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setEntitlementClient(null)}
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
                    data-testid="submit-override-btn"
                  >
                    {!submitting && <Shield className="w-3.5 h-3.5" />}
                    <span>{submitting ? "Applying..." : "Apply Override"}</span>
                  </ActionButton>
                </div>
              </div>
            </form>
          </div>
        )}
      </FluidModal>

      {/* API Keys Management Modal */}
      <FluidModal
        open={Boolean(apiKeysClient)}
        onClose={() => {
          if (!submitting && !showGenerateKeyModal && !newlyGeneratedKey) {
            setApiKeysClient(null);
          }
        }}
        title="API keys & gateway credentials"
        subtitle={
          apiKeysClient ? (
            <span className="font-mono">{apiKeysClient.name} ({apiKeysClient.id})</span>
          ) : undefined
        }
        maxWidthClass="max-w-2xl"
        footer={
          apiKeysClient ? (
            <div className="w-full flex items-center justify-between gap-2">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setApiKeysClient(null)}
              >
                Close
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => setShowGenerateKeyModal(true)}
                data-testid="generate-key-btn"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Generate New Key</span>
              </ActionButton>
            </div>
          ) : undefined
        }
      >
        {apiKeysClient && (
          <div>
            {loadingKeys ? (
              <div className="py-12 text-center text-xs text-[var(--ink-secondary)] flex items-center justify-center gap-2">
                <IosSpinner size="sm" className="text-[var(--accent-signal)]" />
                <span>Loading client credentials...</span>
              </div>
            ) : clientApiKeys.length === 0 ? (
              <div className="py-12 text-center text-xs text-[var(--ink-secondary)] border border-dashed border-[var(--border-strong)] rounded-xl space-y-1">
                <Key className="w-7 h-7 mx-auto text-[var(--ink-muted)] mb-2" />
                <p className="font-medium text-[var(--ink-primary)]">No API keys generated for this client yet.</p>
                <p>Click &quot;Generate New Key&quot; below to issue a secret or publishable key.</p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-xl overflow-hidden text-xs">
                {clientApiKeys.map((k) => (
                  <div
                    key={k.id}
                    className="p-3.5 flex items-center justify-between hover:bg-[var(--bg-subtle)]/45 transition-colors gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--ink-primary)]">{k.name}</span>
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                          {k.keyPrefix}...
                        </span>
                        <StatusPill tone="info">{k.type}</StatusPill>
                        <StatusPill tone={k.revokedAt ? "danger" : "success"}>
                          {k.revokedAt ? "Revoked" : "Active"}
                        </StatusPill>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[var(--ink-muted)] text-[11px] font-mono tabular-nums">
                        <span>Scopes: {k.scopes?.join(", ") || "access:read"}</span>
                        <span>Created: {formatDate(k.createdAt)}</span>
                        {k.lastUsedAt && <span>Last used: {formatDate(k.lastUsedAt)}</span>}
                      </div>
                    </div>

                    {!k.revokedAt && (
                      <button
                        type="button"
                        onClick={() => handleRevokeApiKey(k.id)}
                        disabled={submitting}
                        className="p-2 text-[var(--ink-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Revoke Key"
                        data-testid={`revoke-key-${k.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </FluidModal>

      {/* Generate API Key Modal */}
      <FluidModal
        open={Boolean(showGenerateKeyModal && apiKeysClient)}
        onClose={() => {
          if (!submitting) setShowGenerateKeyModal(false);
        }}
        title="Generate new API key"
        subtitle={apiKeysClient ? apiKeysClient.name : undefined}
        maxWidthClass="max-w-md"
      >
        {apiKeysClient && (
          <form onSubmit={handleGenerateApiKey} className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Key Description / Name *
              </label>
              <input
                type="text"
                required
                value={keyFormData.name}
                onChange={(e) => setKeyFormData({ ...keyFormData, name: e.target.value })}
                placeholder="e.g. Next.js Edge Middleware"
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
                data-testid="key-name-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Key Type
              </label>
              <select
                value={keyFormData.type}
                onChange={(e) => setKeyFormData({ ...keyFormData, type: e.target.value as "secret" | "publishable" })}
                className="w-full px-3 min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-signal)] transition-colors"
              >
                <option value="secret">Secret Key (rsk_live_...) - Server / Proxy only</option>
                <option value="publishable">Publishable Key (rpk_live_...) - Browser client</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Permitted Scopes
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {["access:read", "billing:read", "contracts:read", "fleet:read", "monitoring:read", "support:read", "analytics:read"].map((scope) => (
                  <label
                    key={scope}
                    className="flex items-center gap-2 cursor-pointer p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50"
                  >
                    <input
                      type="checkbox"
                      checked={keyFormData.scopes.includes(scope)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setKeyFormData({ ...keyFormData, scopes: [...keyFormData.scopes, scope] });
                        } else {
                          setKeyFormData({ ...keyFormData, scopes: keyFormData.scopes.filter((s) => s !== scope) });
                        }
                      }}
                      className="rounded border-[var(--border-strong)] text-[var(--accent-signal)]"
                    />
                    <span className="font-mono text-[11px] text-[var(--ink-primary)]">{scope}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border-hairline)]">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setShowGenerateKeyModal(false)}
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
                data-testid="submit-generate-key"
              >
                {submitting ? "Generating..." : "Generate Key"}
              </ActionButton>
            </div>
          </form>
        )}
      </FluidModal>

      {/* Newly Generated Secret Key One-Time Display Modal */}
      <FluidModal
        open={Boolean(newlyGeneratedKey)}
        onClose={() => setNewlyGeneratedKey(null)}
        title="API key generated"
        subtitle="Copy this secret key now. It will never be shown again."
        maxWidthClass="max-w-md"
        footer={
          <ActionButton
            variant="primary"
            size="sm"
            onClick={() => setNewlyGeneratedKey(null)}
          >
            I have saved this key
          </ActionButton>
        }
      >
        {newlyGeneratedKey && (
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 rounded-xl text-xs text-amber-800 dark:text-amber-200">
              RapidShift stores only a cryptographic SHA-256 hash. If you lose this key, you will have to generate a new one.
            </div>

            <div className="p-3 bg-[var(--bg-subtle)] rounded-xl border border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <span
                className="font-mono text-xs font-bold break-all text-[var(--ink-primary)] select-all"
                data-testid="raw-key-value"
              >
                {newlyGeneratedKey.rawKey}
              </span>
              <button
                type="button"
                onClick={() => copyToClipboard(newlyGeneratedKey.rawKey, "rawKey")}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--ink-secondary)] shrink-0 cursor-pointer"
                title="Copy Key"
                data-testid="copy-raw-key-btn"
              >
                {copiedKey === "rawKey" ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}
      </FluidModal>
    </div>
  );
}
