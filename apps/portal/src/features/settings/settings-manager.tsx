"use client";

import { useState } from "react";
import { sileo } from "sileo";
import {
  Building2,
  Mail,
  Hash,
  Save,
  Send,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  CreditCard,
  MapPin,
  GitBranch,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import {
  ActionButton,
  PageHeader,
  StatusPill,
  SurfacePanel,
} from "@/components/ui/rsl-kit";
import {
  INDIAN_STATES,
  validatePincode,
  validateGstin,
  validatePan,
} from "@/lib/currency";

export interface SettingsData {
  company: {
    legalName: string;
    tradeName?: string;
    gstin?: string;
    pan?: string;
    state?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    postalCode?: string;
    country: string;
    bankName?: string;
    accountNumber?: string;
    ifsc?: string;
    branch?: string;
    upiId?: string;
    swiftBic?: string;
    iban?: string;
    lutNumber?: string;
    phone?: string;
    email?: string;
  };
  email: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    fromName: string;
    fromEmail: string;
  };
  numbering: {
    gstPrefix: string;
    nonGstPrefix: string;
    nextGstSequence: number;
    nextNonGstSequence: number;
  };
  github?: {
    token?: string;
    hasToken?: boolean;
    tokenPreview?: string;
    defaultBranch?: string;
    configuredAt?: number;
    lastTestedAt?: number;
    lastTestStatus?: "ok" | "error";
    lastTestMessage?: string;
    rateLimitRemaining?: number;
  };
}

interface SettingsManagerProps {
  initialSettings: SettingsData;
}

const INPUT_BASE =
  "w-full text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]";

const LABEL_BASE = "block text-xs font-medium text-[var(--ink-secondary)] mb-1";

export function SettingsManager({ initialSettings }: SettingsManagerProps) {
  const { showSuccess, showError } = useAlert();
  const [activeTab, setActiveTab] = useState<"company" | "email" | "numbering" | "github">("company");
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showGitHubToken, setShowGitHubToken] = useState(false);

  // Test Email state
  const [testEmailTarget, setTestEmailTarget] = useState(initialSettings.company.email || "");
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ success: boolean; message: string } | null>(null);

  // GitHub Test state
  const [testingGitHub, setTestingGitHub] = useState(false);
  const [gitHubTestResult, setGitHubTestResult] = useState<{
    ok: boolean;
    message: string;
    login?: string;
    rateLimitRemaining?: number;
  } | null>(
    initialSettings.github?.lastTestStatus
      ? {
          ok: initialSettings.github.lastTestStatus === "ok",
          message: initialSettings.github.lastTestMessage || "Previous test recorded",
          rateLimitRemaining: initialSettings.github.rateLimitRemaining,
        }
      : null,
  );

  const [settings, setSettings] = useState<SettingsData>({
    ...initialSettings,
    github: {
      token: "",
      defaultBranch: initialSettings.github?.defaultBranch || "main",
      hasToken: initialSettings.github?.hasToken || false,
      tokenPreview: initialSettings.github?.tokenPreview,
      ...initialSettings.github,
    },
  });
  const [validationErrors, setValidationErrors] = useState<{
    gstin?: string;
    pan?: string;
    postalCode?: string;
  }>({});

  const showToast = (message: string, type: "success" | "error" = "success") => {
    if (type === "error") {
      sileo.error({ title: message });
    } else {
      sileo.success({ title: message });
    }
  };
  void showToast;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { gstin?: string; pan?: string; postalCode?: string } = {};

    if (settings.company.postalCode?.trim()) {
      const pinRes = validatePincode(settings.company.postalCode, settings.company.country || "IN");
      if (!pinRes.valid) {
        errors.postalCode = pinRes.error;
      }
    }

    if (settings.company.gstin?.trim()) {
      const gstRes = validateGstin(settings.company.gstin, settings.company.state);
      if (!gstRes.valid) {
        errors.gstin = gstRes.error;
      }
    }

    if (settings.company.pan?.trim()) {
      const panRes = validatePan(settings.company.pan, settings.company.gstin);
      if (!panRes.valid) {
        errors.pan = panRes.error;
      }
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      showError("Validation Error", "Please correct the tax/address validation errors before saving.");
      return;
    }

    setValidationErrors({});

    try {
      setSaving(true);
      const res = await fetch("/api/v1/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });

      if (!res.ok) {
        const errData = (await res.json()) as { error?: string };
        throw new Error(errData.error || "Failed to save settings");
      }

      showSuccess(
        "Control Panel Settings Saved",
        "Settings saved. Billing generators, invoice sequences, and SMTP delivery use these values immediately.",
        [
          { label: "Company Legal Name", value: settings.company.legalName },
          { label: "GSTIN", value: settings.company.gstin || "Not Configured" },
          { label: "SMTP Host", value: `${settings.email.host}:${settings.email.port}` },
          { label: "From Sender", value: `${settings.email.fromName} <${settings.email.fromEmail}>` },
        ],
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save settings";
      showError("Save Settings Failed", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailTarget || !testEmailTarget.includes("@")) {
      showError("Invalid Email", "Please enter a valid recipient email address for SMTP testing.");
      return;
    }

    try {
      setSendingTestEmail(true);
      setTestEmailResult(null);
      const res = await fetch("/api/v1/admin/settings/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetEmail: testEmailTarget }),
      });

      const data = (await res.json()) as { error?: string; messageId?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to send test email");
      }

      setTestEmailResult({
        success: true,
        message: `Test email dispatched successfully. Message ID: ${data.messageId || "ok"}`,
      });
      showSuccess(
        "SMTP Transport Verified",
        `Test message relayed through ${settings.email.host}:${settings.email.port}.`,
        [
          { label: "Recipient", value: testEmailTarget },
          { label: "SMTP Host", value: `${settings.email.host}:${settings.email.port}` },
          { label: "Message ID", value: data.messageId || "ok", copyable: true },
        ],
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to connect to SMTP server";
      setTestEmailResult({
        success: false,
        message: msg,
      });
      showError("SMTP Delivery Failed", msg, [
        { label: "Target Email", value: testEmailTarget },
        { label: "Configured Host", value: settings.email.host },
      ]);
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleTestGitHubConnection = async () => {
    try {
      setTestingGitHub(true);
      setGitHubTestResult(null);

      const tokenToSend = settings.github?.token?.trim() || "";

      const res = await fetch("/api/v1/admin/settings/test-github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenToSend }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        message: string;
        login?: string;
        rateLimitRemaining?: number;
      };

      setGitHubTestResult(data);

      if (data.ok) {
        showSuccess("GitHub Integration Verified", data.message, [
          { label: "Account", value: `@${data.login || "user"}` },
          {
            label: "Rate Limit Remaining",
            value: `${data.rateLimitRemaining ?? 5000} req/hr`,
          },
        ]);
      } else {
        showError("GitHub Verification Failed", data.message);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to verify GitHub connection";
      setGitHubTestResult({ ok: false, message: msg });
      showError("GitHub Error", msg);
    } finally {
      setTestingGitHub(false);
    }
  };

  // Preview formatting
  const currentYear = new Date().getFullYear();
  const nextYearShort = String((currentYear + 1) % 100).padStart(2, "0");
  const fyString = `${currentYear}-${nextYearShort}`;
  const gstPreview = `${settings.numbering.gstPrefix}/${fyString}/${String(
    settings.numbering.nextGstSequence,
  ).padStart(4, "0")}`;
  const nonGstPreview = `${settings.numbering.nonGstPrefix}/${fyString}/${String(
    settings.numbering.nextNonGstSequence,
  ).padStart(4, "0")}`;

  const tabs: Array<{
    id: "company" | "email" | "numbering" | "github";
    label: string;
    testId: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "company", label: "Company & Tax Profile", testId: "tab-company", icon: Building2 },
    { id: "email", label: "Email & SMTP", testId: "tab-email", icon: Mail },
    { id: "numbering", label: "Invoice Numbering", testId: "tab-numbering", icon: Hash },
    { id: "github", label: "GitHub Integration", testId: "tab-github", icon: GitBranch },
  ];

  return (
    <div className="flex-1 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <main className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
        <PageHeader
          title="System Settings"
          subtitle="Company legal entity, GSTIN, SMTP email delivery, invoice numbering, and GitHub sync."
          actions={
            <ActionButton
              type="button"
              onClick={handleSaveSettings}
              disabled={saving}
              loading={saving}
              data-testid="save-settings-btn"
            >
              {!saving && <Save className="w-4 h-4" />}
              <span>{saving ? "Saving..." : "Save All Changes"}</span>
            </ActionButton>
          }
        />

        {/* Segmented Navigation Tabs (preserving testids) */}
        <div className="overflow-x-auto no-scrollbar">
          <div
            role="tablist"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 min-h-9 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent"
                  }`}
                  data-testid={tab.testId}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-6">
          {/* TAB 1: COMPANY & TAX PROFILE */}
          {activeTab === "company" && (
            <div className="space-y-6">
              <SurfacePanel
                title={
                  <span className="inline-flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                    <span>Legal Entity &amp; Brand Information</span>
                  </span>
                }
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_BASE}>Legal Business Name</label>
                    <input
                      type="text"
                      value={settings.company.legalName}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          company: { ...prev.company, legalName: e.target.value },
                        }))
                      }
                      className={INPUT_BASE}
                      required
                      data-testid="input-company-legal-name"
                    />
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Trade / Brand Name</label>
                    <input
                      type="text"
                      value={settings.company.tradeName || ""}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          company: { ...prev.company, tradeName: e.target.value },
                        }))
                      }
                      className={INPUT_BASE}
                      data-testid="input-company-trade-name"
                    />
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Billing &amp; Inquiries Email</label>
                    <input
                      type="email"
                      value={settings.company.email || ""}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          company: { ...prev.company, email: e.target.value },
                        }))
                      }
                      className={INPUT_BASE}
                      data-testid="input-company-email"
                    />
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Contact Phone</label>
                    <input
                      type="text"
                      value={settings.company.phone || ""}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          company: { ...prev.company, phone: e.target.value },
                        }))
                      }
                      className={INPUT_BASE}
                      data-testid="input-company-phone"
                    />
                  </div>
                </div>
              </SurfacePanel>

              <SurfacePanel
                title={
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                    <span>Tax &amp; GST Configuration</span>
                  </span>
                }
                subtitle="Used for GST-compliant invoices and intra/inter-state IGST calculation."
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={LABEL_BASE}>GSTIN (15-digit)</label>
                    <input
                      type="text"
                      value={settings.company.gstin || ""}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setSettings((prev) => ({
                          ...prev,
                          company: { ...prev.company, gstin: val },
                        }));
                        if (val.length === 15) {
                          const res = validateGstin(val, settings.company.state);
                          setValidationErrors((prev) => ({ ...prev, gstin: res.valid ? undefined : res.error }));
                        } else {
                          setValidationErrors((prev) => ({ ...prev, gstin: undefined }));
                        }
                      }}
                      maxLength={15}
                      placeholder="29AAAAA0000A1Z5"
                      className={`w-full text-xs rounded-lg border bg-[var(--bg-surface)] px-3 py-2 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 font-mono tabular-nums ${
                        validationErrors.gstin
                          ? "border-rose-500 focus:ring-rose-500"
                          : "border-[var(--border-hairline)] focus:ring-[var(--accent-signal)]"
                      }`}
                      data-testid="input-company-gstin"
                    />
                    {validationErrors.gstin ? (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{validationErrors.gstin}</p>
                    ) : (
                      <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                        First 2 digits determine your home tax state
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Permanent Account Number (PAN)</label>
                    <input
                      type="text"
                      value={settings.company.pan || ""}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setSettings((prev) => ({
                          ...prev,
                          company: { ...prev.company, pan: val },
                        }));
                        if (val.length === 10) {
                          const res = validatePan(val, settings.company.gstin);
                          setValidationErrors((prev) => ({ ...prev, pan: res.valid ? undefined : res.error }));
                        } else {
                          setValidationErrors((prev) => ({ ...prev, pan: undefined }));
                        }
                      }}
                      maxLength={10}
                      placeholder="AAAAA0000A"
                      className={`w-full text-xs rounded-lg border bg-[var(--bg-surface)] px-3 py-2 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 font-mono tabular-nums ${
                        validationErrors.pan
                          ? "border-rose-500 focus:ring-rose-500"
                          : "border-[var(--border-hairline)] focus:ring-[var(--accent-signal)]"
                      }`}
                      data-testid="input-company-pan"
                    />
                    {validationErrors.pan && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{validationErrors.pan}</p>
                    )}
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Registered State</label>
                    <select
                      value={settings.company.state || "Karnataka"}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          company: { ...prev.company, state: e.target.value },
                        }))
                      }
                      className={`${INPUT_BASE} cursor-pointer`}
                      data-testid="select-company-state"
                    >
                      {INDIAN_STATES.map((s) => (
                        <option key={s.code} value={s.name}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Letter of Undertaking (LUT) ARN</label>
                    <input
                      type="text"
                      value={settings.company.lutNumber || ""}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          company: { ...prev.company, lutNumber: e.target.value.toUpperCase() },
                        }))
                      }
                      placeholder="AD2903260000001"
                      className={`${INPUT_BASE} font-mono tabular-nums`}
                      data-testid="input-company-lut"
                    />
                    <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                      Zero-rated export of services under Sec 16 IGST Act without tax payment
                    </p>
                  </div>
                </div>
              </SurfacePanel>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <SurfacePanel
                  title={
                    <span className="inline-flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                      <span>Registered Address</span>
                    </span>
                  }
                >
                  <div className="space-y-3">
                    <div>
                      <label className={LABEL_BASE}>Street Address Line 1</label>
                      <input
                        type="text"
                        value={settings.company.addressLine1 || ""}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            company: { ...prev.company, addressLine1: e.target.value },
                          }))
                        }
                        className={INPUT_BASE}
                      />
                    </div>

                    <div>
                      <label className={LABEL_BASE}>Address Line 2 (Area/Locality)</label>
                      <input
                        type="text"
                        value={settings.company.addressLine2 || ""}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            company: { ...prev.company, addressLine2: e.target.value },
                          }))
                        }
                        className={INPUT_BASE}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={LABEL_BASE}>City</label>
                        <input
                          type="text"
                          value={settings.company.city || ""}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              company: { ...prev.company, city: e.target.value },
                            }))
                          }
                          className={INPUT_BASE}
                        />
                      </div>

                      <div>
                        <label className={LABEL_BASE}>Postal Code / PIN</label>
                        <input
                          type="text"
                          value={settings.company.postalCode || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSettings((prev) => ({
                              ...prev,
                              company: { ...prev.company, postalCode: val },
                            }));
                            if (val.trim()) {
                              const res = validatePincode(val, settings.company.country || "IN");
                              setValidationErrors((prev) => ({
                                ...prev,
                                postalCode: res.valid ? undefined : res.error,
                              }));
                            } else {
                              setValidationErrors((prev) => ({ ...prev, postalCode: undefined }));
                            }
                          }}
                          className={`w-full text-xs rounded-lg border bg-[var(--bg-surface)] px-3 py-2 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 font-mono tabular-nums ${
                            validationErrors.postalCode
                              ? "border-rose-500 focus:ring-rose-500"
                              : "border-[var(--border-hairline)] focus:ring-[var(--accent-signal)]"
                          }`}
                          placeholder="560001"
                          data-testid="input-company-postal-code"
                        />
                        {validationErrors.postalCode && (
                          <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
                            {validationErrors.postalCode}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </SurfacePanel>

                <SurfacePanel
                  title={
                    <span className="inline-flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                      <span>Bank &amp; UPI Settlement Details</span>
                    </span>
                  }
                >
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={LABEL_BASE}>Bank Name</label>
                        <input
                          type="text"
                          value={settings.company.bankName || ""}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              company: { ...prev.company, bankName: e.target.value },
                            }))
                          }
                          className={INPUT_BASE}
                          placeholder="e.g. HDFC Bank"
                          data-testid="input-company-bank-name"
                        />
                      </div>

                      <div>
                        <label className={LABEL_BASE}>IFSC Code</label>
                        <input
                          type="text"
                          value={settings.company.ifsc || ""}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              company: { ...prev.company, ifsc: e.target.value.toUpperCase() },
                            }))
                          }
                          className={`${INPUT_BASE} font-mono tabular-nums`}
                          placeholder="HDFC0001234"
                          data-testid="input-company-ifsc"
                        />
                      </div>
                    </div>

                    <div>
                      <label className={LABEL_BASE}>Account Number</label>
                      <input
                        type="text"
                        value={settings.company.accountNumber || ""}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            company: { ...prev.company, accountNumber: e.target.value },
                          }))
                        }
                        className={`${INPUT_BASE} font-mono tabular-nums`}
                        placeholder="50200012345678"
                        data-testid="input-company-account-number"
                      />
                    </div>

                    <div>
                      <label className={LABEL_BASE}>UPI ID / Virtual Payment Address (VPA)</label>
                      <input
                        type="text"
                        value={settings.company.upiId || ""}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            company: { ...prev.company, upiId: e.target.value },
                          }))
                        }
                        className={`${INPUT_BASE} font-mono tabular-nums`}
                        placeholder="company@bank"
                        data-testid="input-company-upi-id"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={LABEL_BASE}>SWIFT / BIC Code</label>
                        <input
                          type="text"
                          value={settings.company.swiftBic || ""}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              company: { ...prev.company, swiftBic: e.target.value.toUpperCase() },
                            }))
                          }
                          placeholder="HDFCINBBXXX"
                          className={`${INPUT_BASE} font-mono tabular-nums`}
                          data-testid="input-company-swift-bic"
                        />
                      </div>

                      <div>
                        <label className={LABEL_BASE}>IBAN (International Account)</label>
                        <input
                          type="text"
                          value={settings.company.iban || ""}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              company: { ...prev.company, iban: e.target.value.toUpperCase() },
                            }))
                          }
                          placeholder="Optional for wire transfer"
                          className={`${INPUT_BASE} font-mono tabular-nums`}
                          data-testid="input-company-iban"
                        />
                      </div>
                    </div>
                  </div>
                </SurfacePanel>
              </div>
            </div>
          )}

          {/* TAB 2: EMAIL & SMTP */}
          {activeTab === "email" && (
            <div className="space-y-6">
              <SurfacePanel
                title={
                  <span className="inline-flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                    <span>SMTP Server Credentials (Nodemailer)</span>
                  </span>
                }
                subtitle="Passwords are encrypted at rest with AES-256-GCM."
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className={LABEL_BASE}>SMTP Host Server</label>
                      <input
                        type="text"
                        value={settings.email.host}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            email: { ...prev.email, host: e.target.value },
                          }))
                        }
                        className={`${INPUT_BASE} font-mono tabular-nums`}
                        placeholder="smtp.gmail.com"
                        required
                        data-testid="input-smtp-host"
                      />
                    </div>

                    <div>
                      <label className={LABEL_BASE}>Port</label>
                      <input
                        type="number"
                        value={settings.email.port}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            email: { ...prev.email, port: Number(e.target.value) },
                          }))
                        }
                        className={`${INPUT_BASE} font-mono tabular-nums`}
                        required
                        data-testid="input-smtp-port"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={LABEL_BASE}>SMTP Username / Email</label>
                      <input
                        type="text"
                        value={settings.email.user}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            email: { ...prev.email, user: e.target.value },
                          }))
                        }
                        className={`${INPUT_BASE} font-mono tabular-nums`}
                        placeholder="user@rapidshiftlabs.com"
                        data-testid="input-smtp-user"
                      />
                    </div>

                    <div>
                      <label className={LABEL_BASE}>SMTP Password / App Password</label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={settings.email.pass}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              email: { ...prev.email, pass: e.target.value },
                            }))
                          }
                          className={`${INPUT_BASE} pr-10 font-mono tabular-nums`}
                          placeholder="••••••••••••••••"
                          data-testid="input-smtp-pass"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={LABEL_BASE}>Sender Name (From)</label>
                      <input
                        type="text"
                        value={settings.email.fromName}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            email: { ...prev.email, fromName: e.target.value },
                          }))
                        }
                        className={INPUT_BASE}
                        placeholder="RapidShift Labs Billing"
                        data-testid="input-smtp-from-name"
                      />
                    </div>

                    <div>
                      <label className={LABEL_BASE}>Sender Address (From Email)</label>
                      <input
                        type="email"
                        value={settings.email.fromEmail}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            email: { ...prev.email, fromEmail: e.target.value },
                          }))
                        }
                        className={INPUT_BASE}
                        placeholder="billing@rapidshiftlabs.com"
                        data-testid="input-smtp-from-email"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="smtpSecure"
                      checked={settings.email.secure}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          email: { ...prev.email, secure: e.target.checked },
                        }))
                      }
                      className="rounded accent-[var(--accent-signal)]"
                      data-testid="checkbox-smtp-secure"
                    />
                    <label htmlFor="smtpSecure" className="text-xs text-[var(--ink-secondary)]">
                      Use SSL / TLS connection (typically port 465)
                    </label>
                  </div>
                </div>
              </SurfacePanel>

              <SurfacePanel
                title={
                  <span className="inline-flex items-center gap-2">
                    <Send className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                    <span>Test SMTP Connectivity &amp; Dispatch</span>
                  </span>
                }
                subtitle="Send a test message using your configured SMTP settings."
              >
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <input
                      type="email"
                      value={testEmailTarget}
                      onChange={(e) => setTestEmailTarget(e.target.value)}
                      placeholder="recipient@example.com"
                      className={`${INPUT_BASE} flex-1`}
                      data-testid="input-test-email-target"
                    />
                    <ActionButton
                      type="button"
                      variant="secondary"
                      onClick={handleSendTestEmail}
                      disabled={sendingTestEmail || !testEmailTarget}
                      loading={sendingTestEmail}
                      data-testid="send-test-email-btn"
                    >
                      {!sendingTestEmail && <Send className="w-3.5 h-3.5" />}
                      <span>{sendingTestEmail ? "Sending..." : "Send Test Email"}</span>
                    </ActionButton>
                  </div>

                  {testEmailResult && (
                    <div
                      className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                        testEmailResult.success
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/80"
                          : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/80"
                      }`}
                      data-testid="test-email-result"
                    >
                      {testEmailResult.success ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      )}
                      <span className="[overflow-wrap:anywhere]">{testEmailResult.message}</span>
                    </div>
                  )}
                </div>
              </SurfacePanel>
            </div>
          )}

          {/* TAB 3: INVOICE NUMBERING */}
          {activeTab === "numbering" && (
            <SurfacePanel
              padded={false}
              title={
                <span className="inline-flex items-center gap-2">
                  <Hash className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                  <span>Sequential Invoice Series Configuration</span>
                </span>
              }
              subtitle="Indian statutory GST compliance requires separate sequential numbering per billing mode."
            >
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border-hairline)]">
                {/* GST Series */}
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--accent-signal)]">
                      GST Invoice Series
                    </span>
                    <StatusPill tone="info">Active</StatusPill>
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Prefix</label>
                    <input
                      type="text"
                      value={settings.numbering.gstPrefix}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          numbering: { ...prev.numbering, gstPrefix: e.target.value.toUpperCase() },
                        }))
                      }
                      className={`${INPUT_BASE} font-mono tabular-nums`}
                      data-testid="input-gst-prefix"
                    />
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Next Sequence Number</label>
                    <input
                      type="number"
                      min="1"
                      value={settings.numbering.nextGstSequence}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          numbering: { ...prev.numbering, nextGstSequence: Number(e.target.value) },
                        }))
                      }
                      className={`${INPUT_BASE} font-mono tabular-nums`}
                      data-testid="input-next-gst-seq"
                    />
                  </div>

                  <div className="pt-3 border-t border-[var(--border-hairline)] text-xs">
                    <span className="text-[var(--ink-muted)] block text-[11px]">Sample Next Invoice Number</span>
                    <span
                      className="font-mono tabular-nums font-bold text-[var(--ink-primary)] mt-0.5 block"
                      data-testid="preview-gst-seq"
                    >
                      {gstPreview}
                    </span>
                  </div>
                </div>

                {/* Non-GST Series */}
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--ink-primary)]">
                      Non-GST Invoice Series
                    </span>
                    <StatusPill tone="neutral">Active</StatusPill>
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Prefix</label>
                    <input
                      type="text"
                      value={settings.numbering.nonGstPrefix}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          numbering: { ...prev.numbering, nonGstPrefix: e.target.value.toUpperCase() },
                        }))
                      }
                      className={`${INPUT_BASE} font-mono tabular-nums`}
                      data-testid="input-nongst-prefix"
                    />
                  </div>

                  <div>
                    <label className={LABEL_BASE}>Next Sequence Number</label>
                    <input
                      type="number"
                      min="1"
                      value={settings.numbering.nextNonGstSequence}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          numbering: { ...prev.numbering, nextNonGstSequence: Number(e.target.value) },
                        }))
                      }
                      className={`${INPUT_BASE} font-mono tabular-nums`}
                      data-testid="input-next-nongst-seq"
                    />
                  </div>

                  <div className="pt-3 border-t border-[var(--border-hairline)] text-xs">
                    <span className="text-[var(--ink-muted)] block text-[11px]">Sample Next Invoice Number</span>
                    <span
                      className="font-mono tabular-nums font-bold text-[var(--ink-primary)] mt-0.5 block"
                      data-testid="preview-nongst-seq"
                    >
                      {nonGstPreview}
                    </span>
                  </div>
                </div>
              </div>
            </SurfacePanel>
          )}

          {/* TAB 4: GITHUB INTEGRATION */}
          {activeTab === "github" && (
            <div className="space-y-6">
              <SurfacePanel
                title={
                  <span className="inline-flex items-center gap-2">
                    <GitBranch className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                    <span>Global GitHub Organization Integration</span>
                  </span>
                }
                subtitle="Sync releases and conventional commits across client repositories."
                headerActions={
                  settings.github?.hasToken && (
                    <StatusPill tone="success">
                      Token Configured {settings.github.tokenPreview ? `(${settings.github.tokenPreview})` : ""}
                    </StatusPill>
                  )
                }
              >
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-medium text-[var(--ink-secondary)]">
                        Organization Personal Access Token (PAT)
                      </label>
                      <span className="text-[11px] text-[var(--ink-muted)]">
                        Requires read permissions on repos/contents
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type={showGitHubToken ? "text" : "password"}
                        value={settings.github?.token || ""}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            github: {
                              ...prev.github,
                              token: e.target.value,
                            },
                          }))
                        }
                        className={`${INPUT_BASE} pr-10 font-mono tabular-nums`}
                        placeholder={
                          settings.github?.hasToken
                            ? "Enter new token to replace existing encrypted token..."
                            : "ghp_xxxxxxxxxxxxxxxxxxxx or github_pat_xxxxxxxxxxxxxxxxxxxx"
                        }
                        data-testid="input-github-token"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGitHubToken(!showGitHubToken)}
                        aria-label={showGitHubToken ? "Hide GitHub token" : "Show GitHub token"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                      >
                        {showGitHubToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                      Encrypted at rest using AES-256-GCM and never exposed in client bundles.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                    <div>
                      <label className={LABEL_BASE}>Default Branch Name</label>
                      <input
                        type="text"
                        value={settings.github?.defaultBranch || "main"}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            github: {
                              ...prev.github,
                              defaultBranch: e.target.value.trim(),
                            },
                          }))
                        }
                        className={`${INPUT_BASE} font-mono`}
                        placeholder="main"
                        data-testid="input-github-default-branch"
                      />
                      <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                        Default trunk branch when not overridden per client or project.
                      </p>
                    </div>

                    <div className="flex md:justify-end">
                      <ActionButton
                        type="button"
                        variant="secondary"
                        onClick={handleTestGitHubConnection}
                        disabled={testingGitHub}
                        loading={testingGitHub}
                        data-testid="test-github-btn"
                      >
                        {!testingGitHub && <GitBranch className="w-3.5 h-3.5" />}
                        <span>{testingGitHub ? "Verifying GitHub Token..." : "Test Token & Check Rate Limits"}</span>
                      </ActionButton>
                    </div>
                  </div>

                  {gitHubTestResult && (
                    <div
                      className={`p-3.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
                        gitHubTestResult.ok
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/80"
                          : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/80"
                      }`}
                      data-testid="github-test-result"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {gitHubTestResult.ok ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                        )}
                        <span className="font-medium [overflow-wrap:anywhere]">{gitHubTestResult.message}</span>
                      </div>
                      {gitHubTestResult.rateLimitRemaining !== undefined && (
                        <span className="font-mono tabular-nums font-semibold px-2 py-0.5 rounded bg-[var(--bg-surface)]/80 text-[11px] shrink-0">
                          {gitHubTestResult.rateLimitRemaining.toLocaleString()} API calls left
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </SurfacePanel>

              <div className="p-4 rounded-xl border border-[var(--accent-signal)]/25 bg-[var(--accent-signal-soft)] text-xs space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-signal)] shrink-0" />
                  <span>Client Portal Visibility Rules</span>
                </div>
                <p className="text-[var(--ink-secondary)] leading-relaxed">
                  Client portals show release notes, version tags, and conventional commits classified as{" "}
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Features</span>,{" "}
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">Bug Fixes</span>, and{" "}
                  <span className="text-[var(--accent-signal)] font-semibold">Performance</span>. Raw commit hashes,
                  chore branches, Dependabot updates, and merge commits are filtered out.
                </p>
              </div>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
