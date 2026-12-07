"use client";

import type { AbcXyzClass, PoRecommendation, SkuItem, SkuSimulation } from "@/lib/types";

interface PoTableProps {
  skus: readonly SkuItem[];
  recommendations: PoRecommendation[];
  skuResults: Record<string, SkuSimulation>;
  abcXyzMap: Record<string, AbcXyzClass>;
  budgetInr: number;
  capitalUsedInr: number;
  onSelectSku: (skuId: string) => void;
}

function PoRow({ rank, rec, cls, onSelectSku }: { rank: number; rec: PoRecommendation; cls: string; onSelectSku: (skuId: string) => void }) {
  return (
    <tr className="border-b border-slate-100 hover:bg-indigo-50/50">
      <td className="py-2 pr-2 font-bold text-slate-500">#{rank}</td>
      <td className="py-2 pr-3">
        <button type="button" onClick={() => onSelectSku(rec.skuId)} className="text-left font-semibold text-slate-900 underline-offset-2 hover:text-[#4f46e5] hover:underline focus-visible:outline-2 focus-visible:outline-[#4f46e5]">
          {rec.skuId} · {rec.skuName}
        </button>
      </td>
      <td className="py-2 pr-3"><span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">{cls}</span></td>
      <td className="py-2 pr-3">
        {rec.supplierId} ({rec.etaDays}d)
        {rec.isExpedited && <span className="ml-1.5 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-[#4f46e5]">EXPEDITED</span>}
      </td>
      <td className="py-2 pr-3 font-medium">{rec.orderQty.toLocaleString("en-IN")}</td>
      <td className="py-2 pr-3">₹{rec.totalCostInr.toLocaleString("en-IN")}</td>
      <td className="py-2 pr-3">
        <div className="flex items-center gap-2">
          <div className="h-2 w-14 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
            <div style={{ width: `${Math.round(rec.stockoutProbAfter * 100)}%` }} className="h-full bg-[#4f46e5]" />
          </div>
          <span>
            <span className="text-rose-700">{Math.round(rec.stockoutProbBefore * 100)}%</span> →{" "}
            <span className="font-bold text-emerald-700">{Math.round(rec.stockoutProbAfter * 100)}%</span>
          </span>
        </div>
      </td>
      <td className="py-2 pr-3 font-semibold text-emerald-700">₹{rec.expectedLossAvoidedInr.toLocaleString("en-IN")}</td>
      <td className="py-2 font-bold text-[#4f46e5]">₹{rec.benefitPerRupee.toFixed(1)}</td>
    </tr>
  );
}

function ResidualRiskBox({ skus, recommendations, skuResults }: { skus: readonly SkuItem[]; recommendations: PoRecommendation[]; skuResults: Record<string, SkuSimulation> }) {
  const funded = new Set(recommendations.map((r) => r.skuId));
  const unresolved = skus
    .filter((s) => !funded.has(s.id) && (skuResults[s.id]?.stockoutProbAfter ?? 0) > 0.2)
    .sort((a, b) => (skuResults[b.id]?.expectedLossAfterInr ?? 0) - (skuResults[a.id]?.expectedLossAfterInr ?? 0))
    .slice(0, 3);

  if (unresolved.length === 0) return null;
  return (
    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs">
      <p className="font-bold text-amber-950">Unresolved Risk Under Current Budget ({unresolved.length} top unfunded SKUs)</p>
      <ul className="mt-1.5 space-y-1 text-amber-900">
        {unresolved.map((u) => (
          <li key={u.id}>
            <strong>{u.id} · {u.name}:</strong> {Math.round((skuResults[u.id]?.stockoutProbAfter ?? 0) * 100)}% stockout risk · ₹{(skuResults[u.id]?.expectedLossAfterInr ?? 0).toLocaleString("en-IN")} loss proxy
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[11px] text-amber-800">Next action: Increase working-capital budget or enable Expedited Sourcing.</p>
    </div>
  );
}

export function PoTable({ skus, recommendations, skuResults, abcXyzMap, budgetInr, capitalUsedInr, onSelectSku }: PoTableProps) {
  const remaining = Math.max(0, budgetInr - capitalUsedInr);
  const pctUsed = budgetInr > 0 ? Math.min(100, Math.round((capitalUsedInr / budgetInr) * 100)) : 0;

  return (
    <section aria-label="Recommended Purchase Orders" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Budget-Capped Purchase Order Plan</h2>
          <p className="text-xs text-slate-600">Ranked by SKU-level loss proxy avoided per ₹1 spent (select any component to inspect fan chart)</p>
        </div>
        <p className="text-xs font-semibold text-slate-800">
          Budget Used: {pctUsed}% · ₹{capitalUsedInr.toLocaleString("en-IN")} allocated ·{" "}
          <span className="text-emerald-700">₹{remaining.toLocaleString("en-IN")} remaining</span>
        </p>
      </div>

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
                <th className="py-2 pr-3">Stockout Risk</th><th className="py-2 pr-3">Proxy Loss Avoided</th><th className="py-2">ROI / ₹1</th>
              </tr>
            </thead>
            <tbody>
              {recommendations.map((rec, idx) => (
                <PoRow key={rec.skuId} rank={idx + 1} rec={rec} cls={abcXyzMap[rec.skuId]?.combined ?? "—"} onSelectSku={onSelectSku} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ResidualRiskBox skus={skus} recommendations={recommendations} skuResults={skuResults} />
    </section>
  );
}
