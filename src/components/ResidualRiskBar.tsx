"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, X, Zap } from "lucide-react";
import type { PoRecommendation, SkuItem, SkuSimulation } from "@/lib/types";

function UnfundedModal({ open, onClose, unresolved, skuResults }: { open: boolean; onClose: () => void; unresolved: SkuItem[]; skuResults: Record<string, SkuSimulation> }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) closeRef.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="unresolved-title" className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 id="unresolved-title" className="text-sm font-bold text-slate-900">Unresolved Risk Under Current Budget</h3>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close unresolved risk dialog" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <ul className="mt-3 space-y-2 text-xs text-slate-700">
          {unresolved.map((u) => (
            <li key={u.id} className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
              <strong>{u.id} · {u.name}</strong>: {Math.round((skuResults[u.id]?.stockoutProbAfter ?? 0) * 100)}% stockout risk · ₹{(skuResults[u.id]?.expectedLossAfterInr ?? 0).toLocaleString("en-IN")} loss proxy
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-slate-600">Next action: Increase working-capital budget or enable Expedited Sourcing.</p>
      </div>
    </div>
  );
}

export function ResidualRiskBox({ skus, recommendations, skuResults, allowExpedited, onEnableExpedited }: {
  skus: readonly SkuItem[]; recommendations: PoRecommendation[]; skuResults: Record<string, SkuSimulation>;
  allowExpedited?: boolean; onEnableExpedited?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const funded = new Set(recommendations.map((r) => r.skuId));
  const unresolved = skus
    .filter((s) => !funded.has(s.id) && (skuResults[s.id]?.stockoutProbAfter ?? 0) > 0.2)
    .sort((a, b) => (skuResults[b.id]?.expectedLossAfterInr ?? 0) - (skuResults[a.id]?.expectedLossAfterInr ?? 0))
    .slice(0, 3);

  if (unresolved.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs">
      <p className="inline-flex items-center gap-2 font-semibold text-amber-950">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        Unresolved Risk: {unresolved.length} top unfunded SKUs under current budget or lead time
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {!allowExpedited && onEnableExpedited && (
          <button type="button" onClick={onEnableExpedited} className="inline-flex items-center gap-1 rounded-md bg-[#4f46e5] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#4338ca]">
            <Zap className="h-3 w-3" aria-hidden="true" />Try Expedited 3d
          </button>
        )}
        <button type="button" onClick={() => setOpen(true)} className="rounded-md border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
          View Unfunded SKUs
        </button>
      </div>
      <UnfundedModal open={open} onClose={() => setOpen(false)} unresolved={unresolved} skuResults={skuResults} />
    </div>
  );
}
