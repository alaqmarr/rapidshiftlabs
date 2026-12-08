"use client";

import React, { useState } from "react";
import {
  UserPlus,
  Key,
  Lock,
  Unlock,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  RefreshCw,
  Mail,
  X,
} from "lucide-react";
import { format } from "date-fns";
import { formatInitials } from "@/lib/format-initials";
import {
  ActionButton,
  DataTableShell,
  FluidModal,
  MetricItem,
  MetricStrip,
  PageHeader,
  StatusPill,
  type StatusTone,
} from "@/components/ui/rsl-kit";

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  role: "owner" | "superadmin" | "finance" | "ops" | "support";
  supportLevel: 1 | 2 | 3 | null;
  status: "active" | "suspended" | "invited";
  sessionVersion: number;
  createdAt: number;
  updatedAt: number;
}

interface AdminTeamViewProps {
  initialStaff: StaffMember[];
  currentUserEmail: string;
  currentUserId: string;
  currentUserRole: string;
}

const ROLE_CONFIG: Record<
  string,
  { label: string; desc: string; tone: StatusTone }
> = {
  owner: {
    label: "Owner",
    desc: "Unrestricted platform and billing ownership",
    tone: "neutral",
  },
  superadmin: {
    label: "SuperAdmin",
    desc: "Administrative and team management access",
    tone: "info",
  },
  finance: {
    label: "Finance",
    desc: "Billing, contracts, invoices, and payments",
    tone: "success",
  },
  ops: {
    label: "Operations",
    desc: "Fleet, PM2, domains, releases, monitoring",
    tone: "warning",
  },
  support: {
    label: "Support",
    desc: "Client ticket desk, SLA resolution, logs",
    tone: "info",
  },
};

const INPUT_CLASS =
  "w-full px-3 py-2 text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]";

export function AdminTeamView({
  initialStaff,
  currentUserEmail,
  currentUserId,
  currentUserRole,
}: AdminTeamViewProps) {
  void currentUserRole;
  const [staffList, setStaffList] = useState<StaffMember[]>(initialStaff);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalMember, setEditModalMember] = useState<StaffMember | null>(null);
  const [resetPasswordMember, setResetPasswordMember] = useState<StaffMember | null>(null);
  const [deleteConfirmMember, setDeleteConfirmMember] = useState<StaffMember | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "support" as StaffMember["role"],
    supportLevel: "1",
  });
  const [editFormData, setEditFormData] = useState({
    name: "",
    role: "support" as StaffMember["role"],
    supportLevel: "1",
  });
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchStaff = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/admin/team");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load staff list");
      }
      const data = await res.json();
      setStaffList(data.items || []);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to refresh staff");
    } finally {
      setLoading(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/v1/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
          supportLevel: formData.role === "support" || formData.role === "ops" ? Number(formData.supportLevel) : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create staff member");

      setSuccessMsg(`Staff member ${data.staff.name} created successfully.`);
      setAddModalOpen(false);
      setFormData({
        name: "",
        email: "",
        password: "",
        role: "support",
        supportLevel: "1",
      });
      await fetchStaff();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModalMember) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/v1/admin/team/${editModalMember.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editFormData.name,
          role: editFormData.role,
          supportLevel:
            editFormData.role === "support" || editFormData.role === "ops"
              ? Number(editFormData.supportLevel)
              : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update staff member");

      setSuccessMsg(`Staff member updated successfully.`);
      setEditModalMember(null);
      await fetchStaff();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (member: StaffMember) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const newStatus = member.status === "active" ? "suspended" : "active";

    try {
      const res = await fetch(`/api/v1/admin/team/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");

      setSuccessMsg(
        `Staff member ${member.name} is now ${newStatus}. ${
          newStatus === "suspended" ? "Active sessions were revoked instantly." : ""
        }`,
      );
      await fetchStaff();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordMember) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/v1/admin/team/${resetPasswordMember.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: newPassword.trim() }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset password");

      setSuccessMsg(`Password reset successfully. Previous sessions have been revoked.`);
      setResetPasswordMember(null);
      setNewPassword("");
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStaff = async () => {
    if (!deleteConfirmMember) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/v1/admin/team/${deleteConfirmMember.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete staff member");

      setSuccessMsg(`Staff member ${deleteConfirmMember.name} deleted.`);
      setDeleteConfirmMember(null);
      await fetchStaff();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered list
  const filtered = staffList.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === "all" || m.role === roleFilter;
    const matchesStatus = statusFilter === "all" || m.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const activeCount = staffList.filter((m) => m.status === "active").length;
  const suspendedCount = staffList.filter((m) => m.status === "suspended").length;
  const ownersCount = staffList.filter((m) => m.role === "owner" || m.role === "superadmin").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team & Staff Management"
        meta={<StatusPill tone="info">RBAC</StatusPill>}
        subtitle="Manage staff accounts, assign access roles, set support tiers, and revoke active sessions."
        actions={
          <>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={fetchStaff}
              loading={loading}
              title="Refresh staff"
            >
              {!loading && <RefreshCw className="w-3.5 h-3.5" />}
              <span>Refresh</span>
            </ActionButton>
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => setAddModalOpen(true)}
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Staff Member</span>
            </ActionButton>
          </>
        }
      />

      {/* Alerts */}
      {errorMsg && (
        <div className="flex items-center gap-3 p-4 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 rounded-xl border border-rose-200 dark:border-rose-800/80 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="flex-1 [overflow-wrap:anywhere]">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss error"
            className="p-1.5 rounded-lg hover:bg-rose-500/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-xl border border-emerald-200 dark:border-emerald-800/80 text-sm">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span className="flex-1 [overflow-wrap:anywhere]">{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            aria-label="Dismiss notification"
            className="p-1.5 rounded-lg hover:bg-emerald-500/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Metrics Strip */}
      <MetricStrip columns={4}>
        <MetricItem
          label="Total Staff"
          value={staffList.length}
          hint="Configured control panel accounts"
        />
        <MetricItem
          label="Active Members"
          value={activeCount}
          tone="success"
          hint="Valid session tokens"
        />
        <MetricItem
          label="Suspended Staff"
          value={suspendedCount}
          tone={suspendedCount > 0 ? "danger" : "neutral"}
          hint="Revoked endpoint access"
        />
        <MetricItem
          label="Privileged Leads"
          value={ownersCount}
          hint="Owners and SuperAdmins"
        />
      </MetricStrip>

      {/* Staff Table */}
      <DataTableShell
        isEmpty={filtered.length === 0}
        emptyState={
          <div className="py-8 text-center text-xs text-[var(--ink-muted)]">
            No staff members match the selected filters.
          </div>
        }
        toolbar={
          <div className="w-full flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                placeholder="Search by staff name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                <Filter className="w-3.5 h-3.5" />
                <span>Role:</span>
              </div>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="text-xs bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-2 text-[var(--ink-primary)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              >
                <option value="all">All Roles</option>
                <option value="owner">Owner</option>
                <option value="superadmin">SuperAdmin</option>
                <option value="finance">Finance</option>
                <option value="ops">Operations</option>
                <option value="support">Support</option>
              </select>

              <div className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)] ml-1">
                <span>Status:</span>
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-2 text-[var(--ink-primary)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>
        }
      >
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-secondary)] font-semibold">
              <th className="py-3 px-4 sm:px-5">Staff Member</th>
              <th className="py-3 px-4">Assigned Role</th>
              <th className="py-3 px-4">Support Level</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Created</th>
              <th className="py-3 px-4 sm:px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {filtered.map((member) => {
              const roleMeta = ROLE_CONFIG[member.role] || {
                label: member.role,
                desc: "",
                tone: "neutral" as StatusTone,
              };
              const isSelf = member.id === currentUserId || member.email === currentUserEmail;
              const isSoleOwner =
                member.role === "owner" &&
                staffList.filter((m) => m.role === "owner" && m.status === "active").length <= 1;

              return (
                <tr key={member.id} className="hover:bg-[var(--bg-subtle)]/40 transition-colors">
                  <td className="py-3.5 px-4 sm:px-5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] flex items-center justify-center font-bold text-xs shrink-0">
                        {formatInitials(member.name, "U")}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span
                          title={member.name}
                          className="font-semibold text-[var(--ink-primary)] truncate"
                        >
                          {member.name}
                          {isSelf && (
                            <span className="text-[11px] text-[var(--accent-signal)] font-semibold ml-1.5">(You)</span>
                          )}
                        </span>
                        <span
                          title={member.email}
                          className="text-[11px] text-[var(--ink-muted)] flex items-center gap-1 min-w-0"
                        >
                          <Mail className="w-3 h-3 opacity-70 shrink-0" />
                          <span className="truncate [overflow-wrap:anywhere]">{member.email}</span>
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="flex flex-col gap-1">
                      <StatusPill tone={roleMeta.tone} className="w-fit">
                        {roleMeta.label}
                      </StatusPill>
                      <span className="text-[11px] text-[var(--ink-muted)]">{roleMeta.desc}</span>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {member.supportLevel ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono tabular-nums font-medium bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)]">
                        L{member.supportLevel} Tier
                      </span>
                    ) : (
                      <span className="text-[var(--ink-muted)]">—</span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <StatusPill tone={member.status === "active" ? "success" : "danger"}>
                      <span className="capitalize">{member.status}</span>
                    </StatusPill>
                  </td>

                  <td className="py-3.5 px-4 text-[var(--ink-secondary)] font-mono tabular-nums text-[11px] whitespace-nowrap">
                    {format(new Date(member.createdAt), "MMM d, yyyy")}
                  </td>

                  <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditModalMember(member);
                          setEditFormData({
                            name: member.name,
                            role: member.role,
                            supportLevel: String(member.supportLevel || "1"),
                          });
                        }}
                        className="p-2 min-w-9 min-h-9 inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--accent-signal)] hover:bg-[var(--bg-subtle)] rounded-lg transition-colors cursor-pointer"
                        title="Edit Staff Member"
                        aria-label={`Edit ${member.name}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setResetPasswordMember(member);
                          setNewPassword("");
                        }}
                        className="p-2 min-w-9 min-h-9 inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-[var(--bg-subtle)] rounded-lg transition-colors cursor-pointer"
                        title="Reset Staff Password"
                        aria-label={`Reset password for ${member.name}`}
                      >
                        <Key className="w-3.5 h-3.5" />
                      </button>

                      {!isSelf && !isSoleOwner && (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(member)}
                          className={`p-2 min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                            member.status === "active"
                              ? "text-[var(--ink-secondary)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10"
                              : "text-[var(--ink-secondary)] hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-500/10"
                          }`}
                          title={member.status === "active" ? "Suspend Account" : "Activate Account"}
                          aria-label={member.status === "active" ? `Suspend ${member.name}` : `Activate ${member.name}`}
                        >
                          {member.status === "active" ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}

                      {!isSelf && !isSoleOwner && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmMember(member)}
                          className="p-2 min-w-9 min-h-9 inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                          title="Delete Account"
                          aria-label={`Delete ${member.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </DataTableShell>

      {/* Add Staff Modal */}
      <FluidModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Staff Member"
        subtitle="Provision a role-scoped control panel account."
        maxWidthClass="max-w-md"
        footer={
          <>
            <ActionButton variant="ghost" size="sm" onClick={() => setAddModalOpen(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" form="add-staff-form" size="sm" loading={submitting}>
              {submitting ? "Creating..." : "Create Staff Account"}
            </ActionButton>
          </>
        }
      >
        <form id="add-staff-form" onSubmit={handleAddStaff} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Maya Lin"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Staff Email Address
            </label>
            <input
              type="email"
              required
              placeholder="e.g. maya@rapidshiftlabs.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Initial Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              placeholder="Minimum 8 characters"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Assigned Role
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
                className={`${INPUT_CLASS} cursor-pointer`}
              >
                <option value="support">Support Agent</option>
                <option value="ops">Operations Engineer</option>
                <option value="finance">Finance Officer</option>
                <option value="superadmin">SuperAdmin</option>
                <option value="owner">Owner</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Support Tier
              </label>
              <select
                value={formData.supportLevel}
                onChange={(e) => setFormData({ ...formData, supportLevel: e.target.value })}
                className={`${INPUT_CLASS} cursor-pointer`}
              >
                <option value="1">L1 - First Response</option>
                <option value="2">L2 - Technical</option>
                <option value="3">L3 - Senior Engineering</option>
              </select>
            </div>
          </div>

          <p className="p-3 bg-[var(--bg-subtle)] rounded-xl text-xs text-[var(--ink-secondary)] leading-relaxed">
            Staff sign in with email and password. Their assigned role controls access across admin pages and API
            endpoints.
          </p>
        </form>
      </FluidModal>

      {/* Edit Staff Modal */}
      <FluidModal
        open={Boolean(editModalMember)}
        onClose={() => setEditModalMember(null)}
        title="Edit Staff Member"
        subtitle={editModalMember?.email}
        maxWidthClass="max-w-md"
        footer={
          <>
            <ActionButton variant="ghost" size="sm" onClick={() => setEditModalMember(null)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" form="edit-staff-form" size="sm" loading={submitting}>
              {submitting ? "Saving..." : "Save Changes"}
            </ActionButton>
          </>
        }
      >
        {editModalMember && (
          <form id="edit-staff-form" onSubmit={handleEditStaff} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={editFormData.name}
                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Email (Immutable ID)
              </label>
              <input
                type="email"
                disabled
                value={editModalMember.email}
                className="w-full px-3 py-2 text-xs bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg text-[var(--ink-muted)] cursor-not-allowed"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                  Role
                </label>
                <select
                  value={editFormData.role}
                  onChange={(e) => setEditFormData({ ...editFormData, role: e.target.value as any })}
                  className={`${INPUT_CLASS} cursor-pointer`}
                >
                  <option value="support">Support Agent</option>
                  <option value="ops">Operations Engineer</option>
                  <option value="finance">Finance Officer</option>
                  <option value="superadmin">SuperAdmin</option>
                  <option value="owner">Owner</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                  Support Tier
                </label>
                <select
                  value={editFormData.supportLevel}
                  onChange={(e) => setEditFormData({ ...editFormData, supportLevel: e.target.value })}
                  className={`${INPUT_CLASS} cursor-pointer`}
                >
                  <option value="1">L1 - First Response</option>
                  <option value="2">L2 - Technical</option>
                  <option value="3">L3 - Senior Engineering</option>
                </select>
              </div>
            </div>
          </form>
        )}
      </FluidModal>

      {/* Reset Password Modal */}
      <FluidModal
        open={Boolean(resetPasswordMember)}
        onClose={() => setResetPasswordMember(null)}
        title="Reset Staff Password"
        subtitle={resetPasswordMember?.email}
        maxWidthClass="max-w-md"
        footer={
          <>
            <ActionButton variant="ghost" size="sm" onClick={() => setResetPasswordMember(null)}>
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="reset-password-form"
              size="sm"
              loading={submitting}
              disabled={submitting || !newPassword.trim()}
            >
              {submitting ? "Updating..." : "Update Password & Revoke Sessions"}
            </ActionButton>
          </>
        }
      >
        {resetPasswordMember && (
          <form id="reset-password-form" onSubmit={handleResetPassword} className="space-y-4">
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Enter a new password for{" "}
              <span className="font-semibold text-[var(--ink-primary)]">{resetPasswordMember.name}</span> (
              <span className="font-mono">{resetPasswordMember.email}</span>). This immediately revokes all active
              sessions.
            </p>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </form>
        )}
      </FluidModal>

      {/* Delete Confirmation Modal */}
      <FluidModal
        open={Boolean(deleteConfirmMember)}
        onClose={() => setDeleteConfirmMember(null)}
        title="Delete Staff Account?"
        subtitle="This action cannot be undone."
        maxWidthClass="max-w-sm"
        footer={
          <>
            <ActionButton variant="ghost" size="sm" onClick={() => setDeleteConfirmMember(null)}>
              Cancel
            </ActionButton>
            <ActionButton
              variant="danger"
              size="sm"
              loading={submitting}
              onClick={handleDeleteStaff}
            >
              {submitting ? "Deleting..." : "Permanently Delete"}
            </ActionButton>
          </>
        }
      >
        {deleteConfirmMember && (
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Permanently remove{" "}
              <span className="font-semibold text-[var(--ink-primary)]">{deleteConfirmMember.name}</span> (
              <span className="font-mono">{deleteConfirmMember.email}</span>) from staff access?
            </p>
          </div>
        )}
      </FluidModal>
    </div>
  );
}
