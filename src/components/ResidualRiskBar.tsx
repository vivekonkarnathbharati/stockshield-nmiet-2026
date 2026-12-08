"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Zap } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import type { PoRecommendation, SkuItem, SkuSimulation } from "@/lib/types";

export function ResidualRiskBox({ skus, recommendations, skuResults, allowExpedited, onEnableExpedited }: {
  skus: readonly SkuItem[]; recommendations: PoRecommendation[]; skuResults: Record<string, SkuSimulation>;
  allowExpedited?: boolean; onEnableExpedited?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const unresolved = useMemo(() => {
    const funded = new Set(recommendations.map((r) => r.skuId));
    return skus
      .filter((s) => !funded.has(s.id) && (skuResults[s.id]?.stockoutProbAfter ?? 0) > 0.2)
      .sort((a, b) => (skuResults[b.id]?.expectedLossAfterInr ?? 0) - (skuResults[a.id]?.expectedLossAfterInr ?? 0))
      .slice(0, 3);
  }, [skus, recommendations, skuResults]);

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
      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        titleId="unresolved-title"
        title="Unresolved Risk Under Current Budget"
        titleTag="h3"
        closeLabel="Close unresolved risk dialog"
      >
        <ul className="mt-3 space-y-2 text-xs text-slate-700">
          {unresolved.map((u) => (
            <li key={u.id} className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
              <strong>{u.id} · {u.name}</strong>: {Math.round((skuResults[u.id]?.stockoutProbAfter ?? 0) * 100)}% stockout risk · ₹{(skuResults[u.id]?.expectedLossAfterInr ?? 0).toLocaleString("en-IN")} loss proxy
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-slate-600">Next action: Increase working-capital budget or enable Expedited Sourcing.</p>
      </ModalDialog>
    </div>
  );
}
