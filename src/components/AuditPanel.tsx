"use client";

import { memo, useState } from "react";
import dynamic from "next/dynamic";
import { CheckCircle2, FileText, Info, ShieldCheck } from "lucide-react";
import type { AuditEntry, PoRecommendation } from "@/lib/types";

const AuditDetailModal = dynamic(() => import("@/components/AuditDetailModal").then((m) => m.AuditDetailModal));

interface AuditPanelProps {
  auditLog: AuditEntry[];
  source: "preset" | "gemini" | "fallback";
  fallbackReason?: string;
  explanationBullets: string[];
  explanationSource: "gemini" | "template";
  simulationIterations: number;
  skuCount: number;
  topRecommendation?: PoRecommendation;
}

function statusBadgeClass(status: AuditEntry["status"]): string {
  if (status === "accepted") return "bg-emerald-100 text-emerald-900 border-emerald-300";
  if (status === "clamped") return "bg-amber-100 text-amber-900 border-amber-300";
  return "bg-rose-100 text-rose-900 border-rose-300";
}

function sourceBadgeClass(source: AuditPanelProps["source"]): string {
  if (source === "gemini") return "border-emerald-300 bg-emerald-50 text-emerald-900";
  if (source === "fallback") return "border-amber-300 bg-amber-50 text-amber-900";
  return "border-slate-300 bg-slate-100 text-slate-800";
}

function TopDecisionCard({ rec, onOpenDetails }: { rec?: PoRecommendation; onOpenDetails: () => void }) {
  if (!rec) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
        No purchase order fits within the active budget or no SKU faces stockout risk.
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs">
      <p className="font-bold text-indigo-950">
        Recommended Action: Order {rec.orderQty.toLocaleString("en-IN")} units of {rec.skuName}
      </p>
      <p className="mt-1 font-mono text-slate-700">
        Cost: <strong>₹{rec.totalCostInr.toLocaleString("en-IN")}</strong> · ETA: <strong>{rec.etaDays}d</strong> ({rec.isExpedited ? "Expedited" : "Standard"}) · ROI: <strong>₹{rec.benefitPerRupee.toFixed(1)}</strong>/₹1
      </p>
      <button type="button" onClick={onOpenDetails} className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
        <FileText className="h-3 w-3" aria-hidden="true" />
        View Full Reasoning &amp; Brief
      </button>
    </div>
  );
}

function AuditListSection({ auditLog }: { auditLog: AuditEntry[] }) {
  const acceptedCount = auditLog.filter((e) => e.status === "accepted").length;
  const clampedRejectedCount = auditLog.length - acceptedCount;
  return (
    <div className="space-y-2 border-t border-slate-200 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-slate-800">AI Extraction &amp; Validation ({auditLog.length})</p>
        <div className="flex items-center gap-1.5 text-[10px] font-bold">
          <span className="rounded border border-emerald-300 bg-emerald-100 px-1.5 py-0.5 text-emerald-900">Accepted: {acceptedCount}</span>
          <span className="rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-amber-900">Clamped/Rejected: {clampedRejectedCount}</span>
        </div>
      </div>
      <ul className="space-y-1.5 text-xs">
        {auditLog.map((entry, idx) => (
          <li key={`${entry.target}-${idx}`} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900">{entry.target} <span className="font-normal text-slate-600">({entry.proposed})</span></span>
              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${statusBadgeClass(entry.status)}`}>{entry.status}</span>
            </div>
            {entry.evidenceQuote && <p className="mt-0.5 italic text-slate-600">Evidence: &ldquo;{entry.evidenceQuote}&rdquo;</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export const AuditPanel = memo(function AuditPanel({
  auditLog, source, fallbackReason, explanationBullets, explanationSource, simulationIterations, skuCount, topRecommendation,
}: AuditPanelProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  return (
    <section aria-label="Decision Brief and AI Validation Audit" className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-[#4f46e5]" aria-hidden="true" />
          Decision Brief &amp; Audit
        </h2>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${sourceBadgeClass(source)}`}>
          Parser: {source === "gemini" ? "GEMINI AI" : source.toUpperCase()}
        </span>
      </div>
      <TopDecisionCard rec={topRecommendation} onOpenDetails={() => setDetailsOpen(true)} />
      {explanationBullets.length > 0 && (
        <ul className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700">
          {explanationBullets.slice(0, 2).map((b, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#4f46e5]" aria-hidden="true" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      )}
      {fallbackReason && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span><strong>Fallback Activated:</strong> {fallbackReason}</span>
        </div>
      )}
      <AuditListSection auditLog={auditLog} />
      <p className="rounded bg-slate-100 px-2.5 py-1.5 text-[11px] text-slate-600">
        {simulationIterations} seeded CRN runs · 30d horizon · {skuCount} SKUs
      </p>
      {detailsOpen && (
        <AuditDetailModal
          open onClose={() => setDetailsOpen(false)}
          rec={topRecommendation} explanationBullets={explanationBullets}
          explanationSource={explanationSource} auditLog={auditLog}
          simulationIterations={simulationIterations}
        />
      )}
    </section>
  );
});
