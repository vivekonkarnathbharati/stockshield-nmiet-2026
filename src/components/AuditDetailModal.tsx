"use client";

import { CheckCircle2 } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import type { AuditEntry, PoRecommendation } from "@/lib/types";

interface AuditDetailModalProps {
  open: boolean;
  onClose: () => void;
  rec?: PoRecommendation;
  explanationBullets: string[];
  explanationSource: "gemini" | "template";
  auditLog: AuditEntry[];
  simulationIterations: number;
}

function AuditBriefSection({ explanationBullets, explanationSource }: { explanationBullets: string[]; explanationSource: "gemini" | "template" }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <h3 className="font-bold uppercase tracking-wide text-slate-600">Executive Trade-Off Brief</h3>
        <span className="text-[11px] text-slate-500">Source: {explanationSource}</span>
      </div>
      <ul className="mt-2 space-y-1.5 text-slate-700">
        {explanationBullets.map((b, i) => (
          <li key={i} className="flex items-start gap-1.5">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4f46e5]" aria-hidden="true" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AuditDetailModal(props: AuditDetailModalProps) {
  return (
    <ModalDialog
      open={props.open}
      onClose={props.onClose}
      titleId="audit-detail-title"
      title={<>Full Reasoning &amp; Audit Details</>}
      closeLabel="Close reasoning dialog"
      panelClassName="max-h-[85vh] max-w-lg overflow-y-auto"
    >
      <div className="mt-4 space-y-4 text-xs">
        {props.rec && (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3">
            <p className="font-bold text-indigo-950">Why {props.rec.skuId} ({props.rec.skuName})?</p>
            <p className="mt-1 text-slate-700">
              Highest expected SKU-level loss reduction per rupee within remaining budget; shortens expected shortage duration even if residual 30d stockout probability remains {Math.round(props.rec.stockoutProbAfter * 100)}%.
            </p>
          </div>
        )}
        <AuditBriefSection explanationBullets={props.explanationBullets} explanationSource={props.explanationSource} />
        <div>
          <h3 className="font-bold uppercase tracking-wide text-slate-600">Validation Log ({props.auditLog.length})</h3>
          <ul className="mt-2 space-y-1.5">
            {props.auditLog.map((entry, idx) => (
              <li key={`${entry.target}-${idx}`} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                <p className="font-bold text-slate-900">{entry.target} · {entry.status.toUpperCase()}</p>
                <p className="text-slate-600">{entry.reason}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="rounded bg-slate-100 px-2.5 py-1.5 text-[11px] text-slate-600">
          Model: 30d horizon · {props.simulationIterations} seeded CRN runs · Non-negative normal demand · Greedy benefit/₹ heuristic · Synthetic/imported catalog
        </p>
      </div>
    </ModalDialog>
  );
}
