"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2, X } from "lucide-react";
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
  const closeRef = useRef<HTMLButtonElement>(null);
  const { open, onClose } = props;

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="audit-detail-title" className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="audit-detail-title" className="text-base font-bold text-slate-900">Full Reasoning &amp; Audit Details</h2>
          <button ref={closeRef} type="button" onClick={props.onClose} aria-label="Close reasoning dialog" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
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
            Model: 30d horizon · {props.simulationIterations} seeded CRN runs · Non-negative normal demand · Greedy benefit/₹ heuristic · 32 synthetic SKUs
          </p>
        </div>
      </div>
    </div>
  );
}
