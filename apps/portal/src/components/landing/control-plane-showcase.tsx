"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  Server,
  Receipt,
  Code2,
  RotateCw,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { StatefulCopyButton } from "@/components/ui/motion-primitives";

type ShowcaseTab = "gate" | "fleet" | "billing" | "embeds";
type GateStateKey = "active" | "grace" | "paused";
type WidgetKey = "billing-summary" | "server-status" | "ticket-desk";

const GATE_STATES: Record<
  GateStateKey,
  {
    label: string;
    httpStatus: number;
    tone: string;
    payload: string;
  }
> = {
  active: {
    label: "Active",
    httpStatus: 200,
    tone: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
    payload: `{
  "allowed": true,
  "state": "Active",
  "httpStatus": 200,
  "signature": "Ed25519",
  "cacheMode": "fail-open",
  "ttlSeconds": 300
}`,
  },
  grace: {
    label: "Grace Period",
    httpStatus: 200,
    tone: "bg-amber-500/15 text-amber-300 border-amber-500/35",
    payload: `{
  "allowed": true,
  "state": "Overdue",
  "httpStatus": 200,
  "graceDaysRemaining": 4,
  "cacheMode": "fail-open",
  "banner": "invoice_due"
}`,
  },
  paused: {
    label: "Payment Required",
    httpStatus: 402,
    tone: "bg-rose-500/15 text-rose-300 border-rose-500/35",
    payload: `{
  "allowed": false,
  "state": "Payment Required",
  "httpStatus": 402,
  "redirect": "/payment-required",
  "cacheMode": "fail-open"
}`,
  },
};

const EMBED_SNIPPETS: Record<WidgetKey, { title: string; code: string }> = {
  "billing-summary": {
    title: "Billing Summary & Instant Settlement",
    code: `<script src="https://rsl.alaqmar.dev/embed.js" defer></script>
<rapidshift-widget
  widget="billing-summary"
  token="rpk_live_..."
  theme="dark"
></rapidshift-widget>`,
  },
  "server-status": {
    title: "PM2 Fleet & Live Telemetry",
    code: `<script src="https://rsl.alaqmar.dev/embed.js" defer></script>
<rapidshift-widget
  widget="server-status"
  token="rpk_live_..."
  theme="dark"
></rapidshift-widget>`,
  },
  "ticket-desk": {
    title: "SLA Support Desk Thread",
    code: `<script src="https://rsl.alaqmar.dev/embed.js" defer></script>
<rapidshift-widget
  widget="ticket-desk"
  token="rpk_live_..."
  theme="dark"
></rapidshift-widget>`,
  },
};

const INITIAL_PROCESSES = [
  { name: "rapidshift-portal", cpu: "4.2%", ram: "184 MB", loadPct: 28, uptime: "14d" },
  { name: "rapidshift-worker", cpu: "1.8%", ram: "96 MB", loadPct: 14, uptime: "14d" },
  { name: "client-api-edge", cpu: "6.4%", ram: "212 MB", loadPct: 36, uptime: "9d" },
];

export function ControlPlaneShowcase() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("gate");
  const [gateState, setGateState] = useState<GateStateKey>("active");
  const [widgetKey, setWidgetKey] = useState<WidgetKey>("billing-summary");
  const [restartingProc, setRestartingProc] = useState<string | null>(null);
  const [lastRestartedProc, setLastRestartedProc] = useState<string | null>(null);

  const handleSimulatedRestart = (procName: string) => {
    if (restartingProc) return;
    setRestartingProc(procName);
    setTimeout(() => {
      setRestartingProc(null);
      setLastRestartedProc(procName);
    }, 600);
  };

  const tabs: Array<{ id: ShowcaseTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "gate", label: "Access Gate", icon: ShieldCheck },
    { id: "fleet", label: "Fleet & PM2", icon: Server },
    { id: "billing", label: "GST Billing", icon: Receipt },
    { id: "embeds", label: "23 Embeds", icon: Code2 },
  ];

  const currentGate = GATE_STATES[gateState];
  const currentEmbed = EMBED_SNIPPETS[widgetKey];

  return (
    <div
      className="w-full min-w-0 rounded-2xl border border-slate-700/80 bg-[#0c1324] text-slate-100 shadow-[0_24px_60px_-20px_rgba(37,99,235,0.35)] overflow-hidden text-left"
      data-testid="control-plane-showcase"
    >
      {/* Top Instrument Header */}
      <div className="border-b border-slate-800/90 bg-[#070b15]/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-xs font-semibold text-white truncate">
              Interactive Control Plane
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium shrink-0">
            Node ready
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Control plane preview modules"
          className="flex flex-wrap items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-8 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  selected
                    ? "bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-sm shadow-blue-600/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/80"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Panel Body */}
      <div className="p-4 sm:p-5 space-y-4 min-h-[304px]">
        {activeTab === "gate" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">Ed25519 Entitlement Pass</h3>
                <p className="text-xs text-slate-400">
                  Simulate how client middleware responds across billing states
                </p>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold border tabular-nums shrink-0 ${currentGate.tone}`}>
                HTTP {currentGate.httpStatus}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(GATE_STATES) as GateStateKey[]).map((key) => {
                const active = gateState === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setGateState(key)}
                    className={`min-h-10 px-2.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? "bg-blue-500/20 border-blue-500 text-blue-300 shadow-xs"
                        : "bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    {GATE_STATES[key].label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-mono text-cyan-400 truncate">
                  GET /api/v1/access/status
                </span>
                <StatefulCopyButton
                  value={currentGate.payload}
                  label="Copy"
                  toastTitle="Copied entitlement payload"
                  size="xs"
                  className="bg-slate-900 border border-slate-700 text-slate-200 hover:text-white shrink-0"
                />
              </div>
              <pre className="text-xs font-mono text-sky-300 overflow-x-auto leading-relaxed tabular-nums">
                <code>{currentGate.payload}</code>
              </pre>
            </div>
          </div>
        )}

        {activeTab === "fleet" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">Oracle Node Fleet &amp; Nginx SSL</h3>
                <p className="text-xs text-slate-400">
                  Live PM2 daemon telemetry with safe restart controls
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-medium shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>TLS 1.3 Valid</span>
              </span>
            </div>

            <div className="divide-y divide-slate-800/90 rounded-xl border border-slate-800 bg-[#070b15]/80 overflow-hidden">
              {INITIAL_PROCESSES.map((proc) => {
                const isRestarting = restartingProc === proc.name;
                const justRestarted = lastRestartedProc === proc.name;
                return (
                  <div
                    key={proc.name}
                    className="px-3.5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-semibold text-white truncate">
                          {proc.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-[11px] font-medium shrink-0">
                          {justRestarted ? "Reloaded" : "Online"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 tabular-nums">
                        <span>CPU {proc.cpu}</span>
                        <span>RAM {proc.ram}</span>
                        <span className="hidden sm:inline">Up {proc.uptime}</span>
                      </div>
                      <div className="w-full max-w-[200px] h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-[width] duration-300"
                          style={{ width: `${proc.loadPct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isRestarting}
                      onClick={() => handleSimulatedRestart(proc.name)}
                      className="inline-flex items-center gap-1.5 px-3 min-h-9 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-100 cursor-pointer disabled:opacity-60 shrink-0 transition-colors"
                    >
                      <RotateCw className={`w-3.5 h-3.5 shrink-0 ${isRestarting ? "animate-spin text-cyan-400" : ""}`} />
                      <span>{isRestarting ? "Restarting" : "Restart"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "billing" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">Automated GST Billing &amp; Retainers</h3>
                <p className="text-xs text-slate-400">
                  SAC 998311 invoices tied to contract tenure cycles
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30 text-xs font-mono tabular-nums shrink-0">
                SAC 998311
              </span>
            </div>

            <div className="divide-y divide-slate-800/90 rounded-xl border border-slate-800 bg-[#070b15]/80 overflow-hidden">
              {[
                {
                  id: "INV-2026-0142",
                  label: "Managed Platform Retainer + 18% IGST",
                  amount: "₹47,200",
                  status: "Settled",
                  statusCls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
                },
                {
                  id: "INV-2026-0143",
                  label: "Dedicated Fleet Add-on + 18% IGST",
                  amount: "₹21,240",
                  status: "Due in 5d",
                  statusCls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
                },
                {
                  id: "CN-2026-0018",
                  label: "SLA Uptime Credit Adjustment",
                  amount: "-₹3,540",
                  status: "Applied",
                  statusCls: "bg-blue-500/15 text-blue-300 border-blue-500/30",
                },
              ].map((row) => (
                <div
                  key={row.id}
                  className="px-3.5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-white tabular-nums">
                      {row.id}
                    </div>
                    <div className="text-xs text-slate-400 truncate">{row.label}</div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono text-xs font-bold text-white tabular-nums">
                      {row.amount}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${row.statusCls}`}>
                      {row.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "embeds" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">Drop-In Shadow DOM Widgets</h3>
                <p className="text-xs text-slate-400">
                  Embed billing, PM2 controls, and tickets with one script tag
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-xs font-mono shrink-0">
                rpk_live
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {(Object.keys(EMBED_SNIPPETS) as WidgetKey[]).map((key) => {
                const active = widgetKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setWidgetKey(key)}
                    className={`min-h-9 px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer transition-colors ${
                      active
                        ? "bg-blue-500/20 border-blue-500 text-blue-300"
                        : "bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-medium text-cyan-300 truncate">
                  {currentEmbed.title}
                </span>
                <StatefulCopyButton
                  value={currentEmbed.code}
                  label="Copy snippet"
                  toastTitle="Copied embed snippet"
                  size="xs"
                  className="bg-slate-900 border border-slate-700 text-slate-200 hover:text-white shrink-0"
                />
              </div>
              <pre className="text-xs font-mono text-sky-300 overflow-x-auto leading-relaxed">
                <code>{currentEmbed.code}</code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
