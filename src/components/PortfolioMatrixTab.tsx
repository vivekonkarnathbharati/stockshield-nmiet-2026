"use client";

import { SUPPLIER_NAMES } from "@/data/skus";
import type { SimulationSummary, SkuItem, SupplierId } from "@/lib/types";

interface PortfolioMatrixTabProps {
  skus: readonly SkuItem[];
  simulation: SimulationSummary;
  onInspectSku: (skuId: string) => void;
}

const ABC_ROWS = ["A", "B", "C"] as const;
const XYZ_COLS = ["X", "Y", "Z"] as const;

function countHealth(skus: readonly SkuItem[], simulation: SimulationSummary, mode: "before" | "after") {
  let critical = 0;
  let watch = 0;
  let healthy = 0;
  for (const sku of skus) {
    const res = simulation.skuResults[sku.id];
    const p = mode === "before" ? (res?.stockoutProbBefore ?? 0) : (res?.stockoutProbAfter ?? 0);
    if (p > 0.5) critical += 1;
    else if (p > 0.05) watch += 1;
    else healthy += 1;
  }
  return { critical, watch, healthy };
}

function HealthBarRow({ label, counts, total }: { label: string; counts: { critical: number; watch: number; healthy: number }; total: number }) {
  const denom = Math.max(1, total);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
        <span>{label}</span>
        <span>{counts.critical} Critical · {counts.watch} Watch · {counts.healthy} Healthy</span>
      </div>
      <div className="flex h-5 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
        <div style={{ width: `${(counts.critical / denom) * 100}%` }} className="bg-rose-600" title={`Critical: ${counts.critical}`} />
        <div style={{ width: `${(counts.watch / denom) * 100}%` }} className="bg-amber-500" title={`Watch: ${counts.watch}`} />
        <div style={{ width: `${(counts.healthy / denom) * 100}%` }} className="bg-emerald-600" title={`Healthy: ${counts.healthy}`} />
      </div>
    </div>
  );
}

function MatrixCell({ code, skus, simulation, onInspectSku }: { code: string; skus: readonly SkuItem[]; simulation: SimulationSummary; onInspectSku: (skuId: string) => void }) {
  const matching = skus.filter((s) => simulation.abcXyzMap[s.id]?.combined === code);
  const totalSpend = matching.reduce((sum, s) => sum + (simulation.abcXyzMap[s.id]?.annualValueInr ?? 0), 0);
  const atRisk = matching.filter((s) => (simulation.skuResults[s.id]?.stockoutProbBefore ?? 0) > 0.05).length;
  const topExposed = [...matching].sort(
    (a, b) => (simulation.skuResults[b.id]?.expectedLossBeforeInr ?? 0) - (simulation.skuResults[a.id]?.expectedLossBeforeInr ?? 0)
  )[0];

  return (
    <button
      type="button"
      disabled={!topExposed}
      onClick={() => topExposed && onInspectSku(topExposed.id)}
      className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-[#4f46e5] hover:bg-indigo-50/40 disabled:cursor-default disabled:opacity-50"
    >
      <div className="flex w-full items-center justify-between">
        <span className="rounded bg-[#4f46e5] px-2 py-0.5 font-mono text-xs font-bold text-white">{code}</span>
        <span className="text-xs font-semibold text-slate-700">{matching.length} SKUs</span>
      </div>
      <p className="mt-2 text-sm font-bold text-slate-900">₹{Math.round(totalSpend / 100000).toLocaleString("en-IN")}L / yr</p>
      <p className="mt-0.5 text-xs text-slate-600">
        {atRisk > 0 ? `${atRisk} at risk · Top: ${topExposed?.id}` : "All healthy"}
      </p>
    </button>
  );
}

function SupplierExposureSection({ skus, simulation }: { skus: readonly SkuItem[]; simulation: SimulationSummary }) {
  const suppliers = (Object.keys(SUPPLIER_NAMES) as SupplierId[]).map((supId) => {
    const items = skus.filter((s) => s.supplierId === supId);
    const atRisk = items.filter((s) => (simulation.skuResults[s.id]?.stockoutProbBefore ?? 0) > 0.05).length;
    const proxyLoss = items.reduce((sum, s) => sum + (simulation.skuResults[s.id]?.expectedLossBeforeInr ?? 0), 0);
    const poSpend = simulation.recommendations.filter((r) => r.supplierId === supId).reduce((sum, r) => sum + r.totalCostInr, 0);
    return { supId, name: SUPPLIER_NAMES[supId], count: items.length, atRisk, proxyLoss, poSpend };
  }).sort((a, b) => b.proxyLoss - a.proxyLoss);

  return (
    <section aria-label="Supplier Disruption Exposure" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <h2 className="text-base font-bold text-slate-900">Supplier Disruption Exposure</h2>
      <p className="mt-0.5 text-xs text-slate-600">Aggregated SKU-level exposure proxy per supplier (not additive factory-wide downtime)</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-800">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-2 pr-3">Supplier</th><th className="py-2 pr-3">SKUs</th>
              <th className="py-2 pr-3">At Risk</th><th className="py-2 pr-3">SKU Loss Proxy</th><th className="py-2">PO Allocated</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.map((s) => (
              <tr key={s.supId} className="border-b border-slate-100">
                <td className="py-2 pr-3 font-semibold text-slate-900">{s.supId} · {s.name}</td>
                <td className="py-2 pr-3">{s.count}</td>
                <td className="py-2 pr-3 font-semibold text-rose-700">{s.atRisk}</td>
                <td className="py-2 pr-3">₹{s.proxyLoss.toLocaleString("en-IN")}</td>
                <td className="py-2 font-semibold text-[#4f46e5]">₹{s.poSpend.toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function PortfolioMatrixTab({ skus, simulation, onInspectSku }: PortfolioMatrixTabProps) {
  const before = countHealth(skus, simulation, "before");
  const after = countHealth(skus, simulation, "after");

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Portfolio Stock Health Distribution" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">{skus.length}-SKU Stock Health Breakdown (Before vs. After POs)</h2>
        <p className="mt-0.5 text-xs text-slate-600">Critical (&gt;50% stockout risk) · Watch (5–50%) · Healthy (&le;5%)</p>
        <div className="mt-4 space-y-3">
          <HealthBarRow label="Without Recommended POs" counts={before} total={skus.length} />
          <HealthBarRow label="With Recommended POs" counts={after} total={skus.length} />
        </div>
      </section>

      <SupplierExposureSection skus={skus} simulation={simulation} />

      <section aria-label="ABC-XYZ Classification Matrix" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">ABC-XYZ Inventory Classification Matrix</h2>
        <p className="mt-0.5 text-xs text-slate-600">
          Annual consumption value (A/B/C) vs. demand volatility CV (X/Y/Z). Click any populated cell to inspect its highest-exposure SKU.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {ABC_ROWS.map((abc) =>
            XYZ_COLS.map((xyz) => (
              <MatrixCell key={`${abc}${xyz}`} code={`${abc}${xyz}`} skus={skus} simulation={simulation} onInspectSku={onInspectSku} />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
