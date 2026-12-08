"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, MessageSquareText, X, Zap } from "lucide-react";
import { PoMessageModal } from "@/components/PoMessageModal";
import { buildCfoBrief } from "@/lib/export/cfoBrief";
import type { AbcXyzClass, PoRecommendation, SimulationSummary, SkuItem, SkuSimulation } from "@/lib/types";

interface PoTableProps {
  skus: readonly SkuItem[];
  recommendations: PoRecommendation[];
  skuResults: Record<string, SkuSimulation>;
  abcXyzMap: Record<string, AbcXyzClass>;
  budgetInr: number;
  capitalUsedInr: number;
  simulation?: SimulationSummary;
  selectedSkuId?: string;
  allowExpedited?: boolean;
  onEnableExpedited?: () => void;
  onSelectSku: (skuId: string) => void;
}

function PoRow({ rank, rec, cls, isSelected, onSelectSku, onDraftMessage }: {
  rank: number; rec: PoRecommendation; cls: string; isSelected: boolean; onSelectSku: (skuId: string) => void; onDraftMessage: (rec: PoRecommendation) => void;
}) {
  return (
    <tr className={`border-b border-slate-100 transition hover:bg-indigo-50/50 ${isSelected ? "bg-indigo-50" : ""}`}>
      <td className="py-2 pr-2 font-bold text-slate-500">#{rank}</td>
      <td className="py-2 pr-3">
        <button type="button" onClick={() => onSelectSku(rec.skuId)} className="text-left font-semibold text-slate-900 underline-offset-2 hover:text-[#4f46e5] hover:underline focus-visible:outline-2 focus-visible:outline-[#4f46e5]">
          {rec.skuId} · {rec.skuName}
        </button>
        {isSelected && <span className="ml-1.5 rounded bg-[#4f46e5] px-1.5 py-0.5 text-[10px] font-bold text-white">Inspecting</span>}
      </td>
      <td className="py-2 pr-3"><span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">{cls}</span></td>
      <td className="py-2 pr-3">
        {rec.supplierId} ({rec.etaDays}d)
        {rec.isExpedited && <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-[#4f46e5]">EXPEDITED</span>}
      </td>
      <td className="py-2 pr-3 font-medium">{rec.orderQty.toLocaleString("en-IN")}</td>
      <td className="py-2 pr-3 font-mono">₹{rec.totalCostInr.toLocaleString("en-IN")}</td>
      <td className="py-2 pr-3">
        <div className="flex items-center gap-2">
          <div className="h-2 w-14 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
            <div style={{ width: `${Math.round(rec.stockoutProbAfter * 100)}%` }} className="h-full bg-[#4f46e5]" />
          </div>
          <span className="font-mono">
            <span className="text-rose-700">{Math.round(rec.stockoutProbBefore * 100)}%</span> →{" "}
            <span className="font-bold text-emerald-700">{Math.round(rec.stockoutProbAfter * 100)}%</span>
            {rec.expectedStockoutDaysBefore !== undefined && rec.expectedStockoutDaysAfter !== undefined && (
              <span className="ml-1.5 text-[11px] text-slate-500">({rec.expectedStockoutDaysBefore}d→{rec.expectedStockoutDaysAfter}d)</span>
            )}
          </span>
        </div>
      </td>
      <td className="py-2 pr-3 font-semibold text-emerald-700">₹{rec.expectedLossAvoidedInr.toLocaleString("en-IN")}</td>
      <td className="py-2 font-bold text-[#4f46e5]">₹{rec.benefitPerRupee.toFixed(1)}</td>
      <td className="py-2 pl-2">
        <button
          type="button"
          onClick={() => onDraftMessage(rec)}
          aria-label={`Draft supplier message for ${rec.skuName}`}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#4f46e5] hover:bg-slate-50"
        >
          <MessageSquareText className="h-3 w-3" aria-hidden="true" />
          Draft Message
        </button>
      </td>
    </tr>
  );
}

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

function ResidualRiskBox({ skus, recommendations, skuResults, allowExpedited, onEnableExpedited }: {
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

function PoTableHeader({
  budgetInr, capitalUsedInr, copiedBrief, onCopyBrief,
}: { budgetInr: number; capitalUsedInr: number; copiedBrief: boolean; onCopyBrief: () => void }) {
  const remaining = Math.max(0, budgetInr - capitalUsedInr);
  const pctUsed = budgetInr > 0 ? Math.min(100, Math.round((capitalUsedInr / budgetInr) * 100)) : 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-bold text-slate-900">Budget-Capped Purchase Order Plan</h2>
        <p className="text-xs text-slate-600">Ranked by SKU-level loss proxy avoided per ₹1 spent (select any component to inspect fan chart)</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-col items-end gap-1">
          <p className="text-xs font-semibold text-slate-800">
            Budget Used: {pctUsed}% · ₹{capitalUsedInr.toLocaleString("en-IN")} allocated ·{" "}
            <span className="text-emerald-700">₹{remaining.toLocaleString("en-IN")} remaining</span>
          </p>
          <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
            <div style={{ width: `${pctUsed}%` }} className="h-full rounded-full bg-[#4f46e5]" />
          </div>
        </div>
        <button
          type="button"
          onClick={onCopyBrief}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#4f46e5] hover:bg-slate-50"
        >
          {copiedBrief ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copiedBrief ? "Copied Brief" : "Copy CFO Brief"}
        </button>
      </div>
    </div>
  );
}

export function PoTable({ skus, recommendations, skuResults, abcXyzMap, budgetInr, capitalUsedInr, simulation, selectedSkuId, allowExpedited, onEnableExpedited, onSelectSku }: PoTableProps) {
  const [draftRec, setDraftRec] = useState<PoRecommendation | null>(null);
  const [copiedBrief, setCopiedBrief] = useState(false);

  const handleCopyBrief = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    const summary: SimulationSummary = simulation ?? {
      budgetInr, capitalUsedInr, expeditedEnabled: recommendations.some((r) => r.isExpedited),
      weightedRiskBeforePct: 0, weightedRiskAfterPct: 0,
      expectedLossBeforeInr: Object.values(skuResults).reduce((s, r) => s + r.expectedLossBeforeInr, 0),
      expectedLossAfterInr: Object.values(skuResults).reduce((s, r) => s + r.expectedLossAfterInr, 0),
      expectedLossAvoidedInr: recommendations.reduce((s, r) => s + r.expectedLossAvoidedInr, 0),
      skusProtectedCount: recommendations.length,
      probReducedCount: recommendations.filter((r) => r.stockoutProbAfter < r.stockoutProbBefore).length,
      atRiskSkuCount: Object.values(skuResults).filter((r) => r.stockoutProbBefore > 0.05).length,
      simulationIterations: 500, recommendations, skuResults, abcXyzMap, metricsMap: {},
    };
    void navigator.clipboard.writeText(buildCfoBrief(summary)).then(() => {
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 1800);
    });
  };

  return (
    <section aria-label="Recommended Purchase Orders" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <PoTableHeader budgetInr={budgetInr} capitalUsedInr={capitalUsedInr} copiedBrief={copiedBrief} onCopyBrief={handleCopyBrief} />

      {recommendations.length === 0 ? (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          No purchase orders recommended within the current budget or no SKUs face stockout risk.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-800">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-2">Rank</th><th className="py-2 pr-3">SKU & Component</th><th className="py-2 pr-3">Class</th>
                <th className="py-2 pr-3">Supplier (ETA)</th><th className="py-2 pr-3">Order Qty</th><th className="py-2 pr-3">PO Cost</th>
                <th className="py-2 pr-3">Stockout Risk</th><th className="py-2 pr-3">Proxy Loss Avoided</th><th className="py-2">ROI / ₹1</th><th className="py-2 pl-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {recommendations.map((rec, idx) => (
                <PoRow key={rec.skuId} rank={idx + 1} rec={rec} cls={abcXyzMap[rec.skuId]?.combined ?? "—"} isSelected={selectedSkuId === rec.skuId} onSelectSku={onSelectSku} onDraftMessage={setDraftRec} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ResidualRiskBox skus={skus} recommendations={recommendations} skuResults={skuResults} allowExpedited={allowExpedited} onEnableExpedited={onEnableExpedited} />
      <PoMessageModal open={draftRec !== null} rec={draftRec} onClose={() => setDraftRec(null)} />
    </section>
  );
}
