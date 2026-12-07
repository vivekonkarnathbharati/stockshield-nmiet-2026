"use client";

import { CheckCircle2, Info, ShieldCheck } from "lucide-react";
import type { AuditEntry } from "@/lib/types";

interface AuditPanelProps {
  auditLog: AuditEntry[];
  source: "preset" | "gemini" | "fallback";
  fallbackReason?: string;
  explanationBullets: string[];
  explanationSource: "gemini" | "template";
  simulationIterations: number;
}

function statusBadgeClass(status: AuditEntry["status"]): string {
  if (status === "accepted") return "bg-emerald-100 text-emerald-900 border-emerald-300";
  if (status === "clamped") return "bg-amber-100 text-amber-900 border-amber-300";
  return "bg-rose-100 text-rose-900 border-rose-300";
}

function BriefSection({
  explanationBullets,
  explanationSource,
  simulationIterations,
}: {
  explanationBullets: string[];
  explanationSource: "gemini" | "template";
  simulationIterations: number;
}) {
  return (
    <div className="border-t border-slate-200 pt-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">Executive Trade-Off Brief</h3>
        <span className="text-[11px] font-medium text-slate-500">Source: {explanationSource}</span>
      </div>
      <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
        {explanationBullets.map((bullet, i) => (
          <li key={i} className="flex items-start gap-1.5">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4f46e5]" aria-hidden="true" />
            <span>{bullet}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded bg-slate-100 px-2.5 py-1.5 text-[11px] text-slate-600">
        Assumptions: 30d horizon · {simulationIterations} seeded CRN runs · Non-negative normal demand · Greedy benefit/₹ heuristic · 32 synthetic SKUs
      </p>
    </div>
  );
}

export function AuditPanel({
  auditLog,
  source,
  fallbackReason,
  explanationBullets,
  explanationSource,
  simulationIterations,
}: AuditPanelProps) {
  return (
    <section
      aria-label="AI Validation Audit and Executive Brief"
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-[#4f46e5]" aria-hidden="true" />
          AI Proposes, App Decides
        </h2>
        <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
          Parser: {source.toUpperCase()}
        </span>
      </div>

      {fallbackReason && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span><strong>Fallback Activated:</strong> {fallbackReason}</span>
        </div>
      )}

      <ul className="space-y-2 text-xs">
        {auditLog.map((entry, idx) => (
          <li key={`${entry.target}-${idx}`} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900">{entry.target}</span>
              <span className={`rounded border px-1.5 py-0.5 text-[11px] font-bold uppercase ${statusBadgeClass(entry.status)}`}>
                {entry.status}
              </span>
            </div>
            <p className="mt-1 text-slate-700">Proposed: {entry.proposed}</p>
            {entry.evidenceQuote && (
              <p className="mt-0.5 italic text-slate-600">
                Evidence: &ldquo;{entry.evidenceQuote}&rdquo;
              </p>
            )}
            <p className="mt-0.5 text-slate-600">{entry.reason}</p>
          </li>
        ))}
      </ul>

      <BriefSection
        explanationBullets={explanationBullets}
        explanationSource={explanationSource}
        simulationIterations={simulationIterations}
      />
    </section>
  );
}
