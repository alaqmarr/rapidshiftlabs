"use client";

import { useState, useEffect, useRef } from "react";
import {
  Send,
  AlertTriangle,
  CheckCircle2,
  Flame,
  PlusCircle,
  MessageSquare,
  Star,
  Search,
  User,
  Terminal,
  Sparkles,
} from "lucide-react";
import { useAlert } from "@/components/ui/alert-popup";
import { IosSpinner } from "@/components/ui/ios-spinner";
import type { SerializedTicket } from "./admin-support-view";
import {
  PageHeader,
  StatusPill,
  ActionButton,
  FluidModal,
} from "@/components/ui/rsl-kit";

export interface IncidentItem {
  id: string;
  type: string;
  status: string;
  startedAt: number;
  resolvedAt?: number | null;
  summary: string;
}

export interface TicketMessageItem {
  id: string;
  ticketId: string;
  senderId: string;
  senderName: string;
  senderType: "client" | "staff" | "system";
  body: string;
  isInternal: boolean;
  createdAt: number;
}

interface PortalSupportViewProps {
  clientId: string;
  clientName: string;
  userEmail: string;
  userRole: string;
  initialTickets?: SerializedTicket[];
  incidents?: IncidentItem[];
}

const formatDate = (ms: number | string | undefined) => {
  if (!ms) return "—";
  const d = new Date(ms);
  if (isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

const formatTime = (ms: number | string | undefined) => {
  if (!ms) return "—";
  const d = new Date(ms);
  if (isNaN(d.getTime())) return "—";
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  return `${hours}:${mins}`;
};

const formatDateTime = (ms: number | string | undefined) => {
  if (!ms) return "—";
  return `${formatDate(ms)} ${formatTime(ms)}`;
};

export function PortalSupportView({
  clientId,
  clientName,
  userEmail,
  initialTickets = [],
  incidents = [],
}: PortalSupportViewProps) {
  const { showSuccess, showError } = useAlert();
  const [tickets, setTickets] = useState<SerializedTicket[]>(initialTickets);
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [activeTicket, setActiveTicket] = useState<SerializedTicket | null>(
    () => initialTickets[0] ?? null
  );
  const [messages, setMessages] = useState<TicketMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const [showEscalateModal, setShowEscalateModal] = useState(false);
  const [escalationReason, setEscalationReason] = useState("");
  const [escalating, setEscalating] = useState(false);

  const [csatRating, setCsatRating] = useState<number>(5);
  const [csatFeedback, setCsatFeedback] = useState<string>("");
  const [submittingCsat, setSubmittingCsat] = useState(false);

  const [ticketForm, setTicketForm] = useState({
    subject: "",
    priority: "P3" as "P1" | "P2" | "P3" | "P4",
    category: "question" as
      | "bug"
      | "outage"
      | "change-request"
      | "billing"
      | "access"
      | "question",
    message: "",
  });

  const activeTicketRef = useRef<SerializedTicket | null>(activeTicket);
  useEffect(() => {
    activeTicketRef.current = activeTicket;
  }, [activeTicket]);

  // Realtime SSE Listener for instant ticket updates
  useEffect(() => {
    let es: EventSource | null = null;
    try {
      const sseUrl = `/api/stream?topics=client:${clientId}:tickets,tickets`;
      es = new EventSource(sseUrl);

      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data && data.type === "ticket.updated") {
            const updatedTicket = data.payload || data.data;
            if (updatedTicket) {
              setTickets((prev) =>
                prev.map((t) =>
                  t.id === updatedTicket.id ? { ...t, ...updatedTicket } : t
                )
              );
              if (
                activeTicketRef.current &&
                activeTicketRef.current.id === updatedTicket.id
              ) {
                setActiveTicket((prev) =>
                  prev ? { ...prev, ...updatedTicket } : null
                );
              }
            }
          } else if (data && data.type === "ticket.created") {
            const created = data.payload || data.data;
            if (created) {
              setTickets((prev) => [
                created,
                ...prev.filter((t) => t.id !== created.id),
              ]);
            }
          } else if (data && data.type === "ticket.message_added") {
            const payload = data.payload || data.data;
            if (
              payload &&
              activeTicketRef.current &&
              payload.ticketId === activeTicketRef.current.id
            ) {
              const mappedMsg: TicketMessageItem = {
                id: payload.id,
                ticketId: payload.ticketId,
                senderId: payload.senderId || payload.authorId || "",
                senderName:
                  payload.senderName ||
                  payload.authorName ||
                  (payload.authorType === "admin"
                    ? "RapidShift Support"
                    : "Client"),
                senderType: (payload.senderType ||
                  (payload.authorType === "admin"
                    ? "staff"
                    : payload.authorType) ||
                  "client") as TicketMessageItem["senderType"],
                body: payload.body,
                isInternal: Boolean(payload.isInternal),
                createdAt: payload.createdAt || Date.now(),
              };

              if (!mappedMsg.isInternal) {
                setMessages((prev) => {
                  if (prev.some((m) => m.id === mappedMsg.id)) return prev;
                  return [...prev, mappedMsg];
                });
              }
            }
          }
        } catch (parseErr) {
          console.warn("[PortalSupportView] SSE Parse error:", parseErr);
        }
      };
      es.onerror = (err) => {
        console.warn("[PortalSupportView] SSE Connection warning:", err);
      };
    } catch (sseErr) {
      console.warn("[PortalSupportView] SSE Connection init error:", sseErr);
    }

    return () => {
      if (es) es.close();
    };
  }, [clientId]);

  const activeTicketId = activeTicket?.id;

  useEffect(() => {
    if (!activeTicketId) {
      const clearId = setTimeout(() => setMessages([]), 0);
      return () => clearTimeout(clearId);
    }

    let isMounted = true;
    const initTimer = setTimeout(() => {
      if (!isMounted) return;
      setLoadingMessages(true);

      fetch(`/api/v1/tickets/${activeTicketId}/messages`)
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data) => {
          if (!isMounted) return;
          const rawList = Array.isArray(data)
            ? data
            : data.data || data.items || data.messages || [];

          const publicOnly = rawList
            .filter((m: any) => !m.isInternal)
            .map((m: any) => ({
              id: m.id,
              ticketId: m.ticketId,
              senderId: m.senderId || m.authorId || "",
              senderName:
                m.senderName ||
                m.authorName ||
                (m.authorType === "admin" ? "RapidShift Support" : userEmail),
              senderType: (m.senderType ||
                (m.authorType === "admin" ? "staff" : m.authorType) ||
                "client") as TicketMessageItem["senderType"],
              body: m.body,
              isInternal: Boolean(m.isInternal),
              createdAt: m.createdAt || Date.now(),
            }));

          setMessages(publicOnly);
        })
        .catch(() => {
          if (isMounted) setMessages([]);
        })
        .finally(() => {
          if (isMounted) setLoadingMessages(false);
        });
    }, 0);

    return () => {
      isMounted = false;
      clearTimeout(initTimer);
    };
  }, [activeTicketId, userEmail]);

  const filteredTickets = tickets.filter((t) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      t.subject.toLowerCase().includes(q) ||
      t.number.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q);
    const matchesPriority =
      priorityFilter === "all" || t.priority === priorityFilter;
    const matchesStatus = statusFilter === "all" || t.status === statusFilter;
    return matchesSearch && matchesPriority && matchesStatus;
  });

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;

    try {
      setSendingReply(true);
      const res = await fetch(`/api/v1/tickets/${activeTicket.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: replyText.trim(),
          isInternal: false,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to post message");
      }

      const msgData = data.data || data;
      const newMsg: TicketMessageItem = {
        id: msgData.id || `msg_${Date.now().toString(36)}`,
        ticketId: activeTicket.id,
        senderId: msgData.senderId || clientId,
        senderName: msgData.senderName || userEmail,
        senderType: "client",
        body: msgData.body || replyText.trim(),
        isInternal: false,
        createdAt: msgData.createdAt || Date.now(),
      };

      setMessages((prev) => {
        if (prev.some((m) => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
      setReplyText("");
      showSuccess(
        "Message Sent",
        "Your response has been added to the live ticket thread."
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not deliver your reply.";
      showError("Reply Failed", msg);
    } finally {
      setSendingReply(false);
    }
  };

  const handleConfirmEscalate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;

    try {
      setEscalating(true);
      const reason =
        escalationReason.trim() ||
        "Client requested urgent escalation via portal SLA command center";
      const res = await fetch(`/api/v1/tickets/${activeTicket.id}/escalate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to escalate");
      }
      const nextTier = activeTicket.level === "L1" ? "L2" : "L3";
      const updated = {
        ...activeTicket,
        level: nextTier as SerializedTicket["level"],
        status: "escalated" as SerializedTicket["status"],
      };
      setTickets((prev) =>
        prev.map((t) => (t.id === activeTicket.id ? updated : t))
      );
      setActiveTicket(updated);
      setShowEscalateModal(false);
      setEscalationReason("");
      showSuccess(
        `Escalated to ${nextTier}`,
        `Ticket ${activeTicket.number} escalated to Tier ${nextTier.slice(1)} engineering lead.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to escalate ticket.";
      showError("Escalation Failed", msg);
    } finally {
      setEscalating(false);
    }
  };

  const handleSubmitCsat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;

    try {
      setSubmittingCsat(true);
      const res = await fetch(`/api/v1/tickets/${activeTicket.id}/csat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: csatRating,
          feedback: csatFeedback.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to record rating");
      }

      const updated = { ...activeTicket, csatRating };
      setTickets((prev) =>
        prev.map((t) => (t.id === activeTicket.id ? updated : t))
      );
      setActiveTicket(updated);
      showSuccess(
        "Feedback Recorded",
        "Thank you for rating our support engineering team!"
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not record feedback.";
      showError("Submission Failed", msg);
    } finally {
      setSubmittingCsat(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketForm.subject.trim() || !ticketForm.message.trim()) {
      showError(
        "Validation Error",
        "Please provide a subject and detailed description."
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/v1/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          subject: ticketForm.subject.trim(),
          message: ticketForm.message.trim(),
          priority: ticketForm.priority,
          category: ticketForm.category,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to register ticket");
      }

      const ticketObj = data.ticket || data.data?.ticket || data;
      const created: SerializedTicket = {
        id: ticketObj.id || data.id,
        number:
          ticketObj.number ||
          data.number ||
          `TICK-${Math.floor(1000 + Math.random() * 9000)}`,
        clientId: ticketObj.clientId || clientId,
        clientName: clientName,
        category: ticketObj.category || ticketForm.category,
        subject: ticketObj.subject || ticketForm.subject,
        priority: ticketObj.priority || ticketForm.priority,
        level: ticketObj.level || "L1",
        status: ticketObj.status || "open",
        source: ticketObj.source || "portal",
        firstResponseDueAt:
          ticketObj.firstResponseDueAt || Date.now() + 60 * 60 * 1000,
        resolutionDueAt:
          ticketObj.resolutionDueAt || Date.now() + 8 * 60 * 60 * 1000,
        slaBreached: Boolean(ticketObj.slaBreached),
        createdAt: ticketObj.createdAt || Date.now(),
        updatedAt: ticketObj.updatedAt || Date.now(),
      };

      setTickets((prev) => [created, ...prev]);
      setActiveTicket(created);
      setShowCreateModal(false);
      setTicketForm({
        subject: "",
        priority: "P3",
        category: "question",
        message: "",
      });

      showSuccess(
        "Support Ticket Raised",
        `Ticket ${created.number} has been logged. Our 24×7 operations team is on it.`,
        [
          { label: "Ticket Number", value: created.number, isMonospace: true },
          { label: "Priority", value: created.priority },
          {
            label: "SLA Target",
            value: created.priority === "P1" ? "15 Minutes" : "1 Hour",
          },
        ]
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to submit ticket.";
      showError("Ticket Submission Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const getPriorityTone = (p: string) => {
    switch (p) {
      case "P1":
        return "danger" as const;
      case "P2":
        return "warning" as const;
      case "P3":
        return "info" as const;
      default:
        return "neutral" as const;
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          <span title={`Technical Support & SLA — ${clientName}`}>
            Technical Support &amp; SLA
          </span>
        }
        meta={<StatusPill tone="success">99.9% SLA Guarantee</StatusPill>}
        subtitle={
          <span>
            24×7 dedicated engineering desk for{" "}
            <strong title={clientName} className="text-[var(--ink-primary)]">
              {clientName}
            </strong>
            .
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
              <StatusPill tone="danger">P1: 15m</StatusPill>
              <StatusPill tone="warning">P2: 1h</StatusPill>
              <StatusPill tone="info">P3: 4h</StatusPill>
            </div>
            <ActionButton variant="primary" size="sm" onClick={() => setShowCreateModal(true)}>
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Raise support ticket</span>
            </ActionButton>
          </div>
        }
      />

      {incidents.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-medium min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="truncate">
              <strong>Active monitor alert:</strong> {incidents[0].summary}
            </span>
          </div>
          <StatusPill tone="danger">{incidents[0].status}</StatusPill>
        </div>
      )}

      {/* Split-Pane Workspace */}
      <div className="lg:h-[calc(100dvh-14.5rem)] lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Pane: Ticket List & Filters */}
        <div className="lg:col-span-5 xl:col-span-4 rsl-surface-card flex flex-col h-full overflow-hidden scroll-contain">
          <div className="p-3.5 border-b border-[var(--border-hairline)] space-y-2.5 shrink-0 bg-[var(--bg-subtle)]/40">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tickets by #number or subject..."
                className="w-full pl-8 pr-3 py-1.5 min-h-9 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)] font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="px-2.5 min-h-8 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-mono"
              >
                <option value="all">Priority: All</option>
                <option value="P1">P1 Critical (15m)</option>
                <option value="P2">P2 High (1h)</option>
                <option value="P3">P3 Normal (4h)</option>
                <option value="P4">P4 Low (24h)</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 min-h-8 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-mono"
              >
                <option value="all">Status: All</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="escalated">Escalated</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
            {filteredTickets.length === 0 ? (
              <div className="p-10 text-center space-y-2.5">
                <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
                <div className="text-xs font-bold text-[var(--ink-primary)]">
                  No Tickets Found
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  No support tickets match your filter criteria.
                </p>
              </div>
            ) : (
              filteredTickets.map((t) => {
                const isSelected = activeTicket?.id === t.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => setActiveTicket(t)}
                    className={`p-3.5 transition-colors cursor-pointer border-l-4 ${
                      isSelected
                        ? "bg-[var(--accent-signal-soft)] border-l-[var(--accent-signal)]"
                        : "border-l-transparent hover:bg-[var(--bg-subtle)]/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs font-bold text-[var(--accent-signal)]">
                          {t.number}
                        </span>
                        <StatusPill tone={getPriorityTone(t.priority)}>{t.priority}</StatusPill>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border border-[var(--border-hairline)]">
                          Tier {t.level}
                        </span>
                      </div>

                      <StatusPill
                        tone={
                          t.status === "resolved"
                            ? "success"
                            : t.status === "escalated"
                              ? "danger"
                              : "info"
                        }
                      >
                        {t.status.replace(/_/g, " ")}
                      </StatusPill>
                    </div>

                    <div title={t.subject} className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                      {t.subject}
                    </div>

                    <div className="flex items-center justify-between mt-2 text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                      <span className="capitalize font-sans">{t.category}</span>
                      <span>{formatDateTime(t.createdAt)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Conversation Thread & Self-Service Escalation */}
        <div className="lg:col-span-7 xl:col-span-8 rsl-surface-card flex flex-col h-full overflow-hidden">
          {!activeTicket ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--ink-muted)]">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div className="text-base font-bold text-[var(--ink-primary)]">
                Select or Raise a Support Ticket
              </div>
              <p className="text-xs text-[var(--ink-secondary)] max-w-sm">
                Select a ticket on the left to view live updates from RapidShift Systems Engineering or raise a new support request.
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 sm:p-5 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 bg-[var(--bg-subtle)]/40">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--accent-signal)] bg-[var(--accent-signal-soft)] px-2 py-0.5 rounded border border-[var(--border-hairline)]">
                      {activeTicket.number}
                    </span>
                    <StatusPill tone={getPriorityTone(activeTicket.priority)}>
                      {activeTicket.priority}
                    </StatusPill>
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">
                      Tier {activeTicket.level} Engineering
                    </span>
                    <span className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                      / Resolution due: {formatTime(activeTicket.resolutionDueAt)}
                    </span>
                  </div>
                  <h3 title={activeTicket.subject} className="text-base font-bold text-[var(--ink-primary)] truncate">
                    {activeTicket.subject}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {activeTicket.status !== "resolved" && activeTicket.level !== "L3" && (
                    <ActionButton
                      variant="danger"
                      size="sm"
                      onClick={() => setShowEscalateModal(true)}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>
                        Escalate to {activeTicket.level === "L1" ? "L2 Lead" : "L3 Exec"}
                      </span>
                    </ActionButton>
                  )}
                </div>
              </div>

              <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4">
                <div className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-hairline)]">
                  <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)] mb-1">
                    <span className="font-semibold flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      Logged by {clientName}
                    </span>
                    <span className="font-mono tabular-nums text-[11px]">
                      {formatDateTime(activeTicket.createdAt)}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">
                    {activeTicket.subject}
                  </div>
                </div>

                {loadingMessages ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                    <IosSpinner size="md" className="text-[var(--accent-signal)]" />
                    <span>Loading messages...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-8 text-xs text-[var(--ink-muted)] border border-dashed border-[var(--border-strong)] rounded-xl">
                    Ticket is in the active engineering queue. Post additional logs or notes below at any time.
                  </div>
                ) : (
                  messages.map((m) => {
                    if (m.body && m.body.trim().startsWith("[SYSTEM TELEMETRY SNAPSHOT]")) {
                      const rows = m.body
                        .split("\n")
                        .map((l) => l.trim())
                        .filter((l) => l && !l.startsWith("[SYSTEM TELEMETRY SNAPSHOT]"))
                        .map((l) => {
                          const cleaned = l.replace(/^[•\-*]\s*/, "");
                          const idx = cleaned.indexOf(":");
                          if (idx === -1) return { label: "Telemetry", value: cleaned };
                          return {
                            label: cleaned.slice(0, idx).trim(),
                            value: cleaned.slice(idx + 1).trim(),
                          };
                        });

                      return (
                        <div
                          key={m.id}
                          className="rounded-2xl border border-emerald-500/30 dark:border-emerald-700/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-emerald-200/70 dark:border-emerald-800/50 pb-2">
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              <Terminal className="w-3.5 h-3.5 text-emerald-500" />
                              Live System Telemetry Snapshot
                            </span>
                            <span className="font-mono tabular-nums text-[11px] text-[var(--ink-muted)]">
                              {formatDateTime(m.createdAt)}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {rows.map((r, idx) => (
                              <div
                                key={idx}
                                className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs"
                              >
                                <div className="text-[11px] font-mono font-semibold text-[var(--accent-signal)]">
                                  {r.label}
                                </div>
                                <div className="text-[var(--ink-primary)] font-medium mt-0.5 leading-snug">
                                  {r.value}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    const isStaff =
                      m.senderType === "staff" || m.senderType === "system";
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${
                          isStaff ? "items-start" : "items-end"
                        }`}
                      >
                        <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)] mb-1">
                          <span className="font-semibold text-[var(--ink-secondary)]">
                            {isStaff ? "RapidShift Support" : m.senderName}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatTime(m.createdAt)}
                          </span>
                        </div>
                        <div
                          className={`p-3.5 rounded-2xl max-w-lg text-xs leading-relaxed whitespace-pre-wrap ${
                            isStaff
                              ? "bg-[var(--bg-subtle)] text-[var(--ink-primary)] rounded-tl-sm border border-[var(--border-hairline)]"
                              : "bg-[var(--accent-signal)] text-white rounded-tr-sm"
                          }`}
                        >
                          {m.body}
                        </div>
                      </div>
                    );
                  })
                )}

                {activeTicket.status === "resolved" && (
                  <div className="mt-4 p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-950/60 dark:bg-emerald-950/20 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Ticket Resolved / Rate Support Experience</span>
                    </div>
                    {activeTicket.csatRating ? (
                      <div className="text-xs text-[var(--ink-secondary)] flex items-center gap-1.5">
                        <span>Your rating:</span>
                        <div className="flex text-amber-500">
                          {Array.from({ length: activeTicket.csatRating }).map((_, i) => (
                            <Star key={i} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitCsat} className="space-y-3">
                        <div className="flex items-center gap-1 text-amber-400">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              type="button"
                              key={star}
                              onClick={() => setCsatRating(star)}
                              className="p-1 hover:scale-110 transition-transform cursor-pointer"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= csatRating
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-[var(--ink-muted)]"
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          placeholder="Optional feedback comment..."
                          value={csatFeedback}
                          onChange={(e) => setCsatFeedback(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                        />
                        <ActionButton type="submit" variant="primary" size="sm" loading={submittingCsat}>
                          {submittingCsat ? "Saving..." : "Submit CSAT feedback"}
                        </ActionButton>
                      </form>
                    )}
                  </div>
                )}
              </div>

              {activeTicket.status !== "resolved" &&
                activeTicket.status !== "closed" && (
                  <form
                    onSubmit={handleSendReply}
                    className="p-4 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 flex items-center gap-2 shrink-0"
                  >
                    <input
                      type="text"
                      placeholder="Type your reply to the support engineering team..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="flex-1 px-3.5 py-2 min-h-10 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
                    />
                    <ActionButton
                      type="submit"
                      variant="primary"
                      size="md"
                      loading={sendingReply}
                      disabled={!replyText.trim()}
                    >
                      {!sendingReply && <Send className="w-3.5 h-3.5" />}
                      <span>Send</span>
                    </ActionButton>
                  </form>
                )}
            </>
          )}
        </div>
      </div>

      {/* Self-Service Escalation Modal */}
      <FluidModal
        open={Boolean(showEscalateModal && activeTicket)}
        onClose={() => setShowEscalateModal(false)}
        title={
          activeTicket
            ? `Escalate ${activeTicket.number} to ${activeTicket.level === "L1" ? "Tier 2" : "Tier 3"}`
            : ""
        }
        subtitle="Notifies the on-call RapidShift duty lead and upgrades SLA response priority."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmEscalate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
              Escalation reason / business impact *
            </label>
            <textarea
              rows={3}
              required
              placeholder="Describe business impact or urgency reason for escalating..."
              value={escalationReason}
              onChange={(e) => setEscalationReason(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
            <ActionButton variant="ghost" size="sm" onClick={() => setShowEscalateModal(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" variant="danger" size="sm" loading={escalating}>
              {escalating ? "Escalating..." : "Confirm escalation"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>

      {/* Raise Support Ticket Modal */}
      <FluidModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Raise 24×7 Support Ticket"
        subtitle="Route your request directly to our systems engineering queue."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreateTicket} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
              Subject / Summary *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Memory spike on PM2 worker after background sync"
              value={ticketForm.subject}
              onChange={(e) =>
                setTicketForm({ ...ticketForm, subject: e.target.value })
              }
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                Category
              </label>
              <select
                value={ticketForm.category}
                onChange={(e) =>
                  setTicketForm({
                    ...ticketForm,
                    category: e.target.value as typeof ticketForm.category,
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              >
                <option value="bug">Software Defect / Bug</option>
                <option value="outage">Service Outage / Downtime</option>
                <option value="change-request">Change Request</option>
                <option value="billing">Billing Inquiry</option>
                <option value="access">Access &amp; Keys</option>
                <option value="question">General Question</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                Priority / SLA
              </label>
              <select
                value={ticketForm.priority}
                onChange={(e) =>
                  setTicketForm({
                    ...ticketForm,
                    priority: e.target.value as typeof ticketForm.priority,
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
              >
                <option value="P1">P1 Critical Outage (15m SLA)</option>
                <option value="P2">P2 High Degraded (1h SLA)</option>
                <option value="P3">P3 Normal Priority (4h SLA)</option>
                <option value="P4">P4 Low Inquiry (24h SLA)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
              Detailed description *
            </label>
            <textarea
              rows={4}
              required
              placeholder="Provide context, reproduction steps, affected endpoints, or error stack traces..."
              value={ticketForm.message}
              onChange={(e) =>
                setTicketForm({ ...ticketForm, message: e.target.value })
              }
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-signal)]"
            />
          </div>

          {(() => {
            const combinedText = `${ticketForm.subject} ${ticketForm.message}`.toLowerCase();
            const criticalKeywords = [
              "502",
              "500",
              "down",
              "outage",
              "crash",
              "ssl expired",
              "payment failed",
            ];
            const matchedKeyword = criticalKeywords.find((kw) =>
              combinedText.includes(kw)
            );
            return (
              <div
                className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                  matchedKeyword
                    ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                    : "bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200"
                }`}
              >
                <Sparkles className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold flex items-center gap-2 flex-wrap">
                    <span>Smart Context-Aware Triage</span>
                    {matchedKeyword && (
                      <StatusPill tone="danger">
                        Urgent signal: &ldquo;{matchedKeyword}&rdquo;
                      </StatusPill>
                    )}
                  </div>
                  <p className="leading-relaxed">
                    Live PM2, Domain SSL, and Contract Tenure telemetry will be automatically attached to this ticket.
                  </p>
                </div>
              </div>
            );
          })()}

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-hairline)]">
            <ActionButton variant="ghost" size="sm" onClick={() => setShowCreateModal(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" variant="primary" size="sm" loading={submitting}>
              {submitting ? "Submitting..." : "Submit support ticket"}
            </ActionButton>
          </div>
        </form>
      </FluidModal>
    </div>
  );
}
