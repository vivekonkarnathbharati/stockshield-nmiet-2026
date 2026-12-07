"use client";

import type { SkuItem, SimulationSummary } from "@/lib/types";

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

function HealthBarRow({
  label,
  counts,
  total,
}: {
  label: string;
  counts: { critical: number; watch: number; healthy: number };
  total: number;
}) {
  const denom = Math.max(1, total);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
        <span>{label}</span>
        <span>
          {counts.critical} Critical · {counts.watch} Watch · {counts.healthy} Healthy
        </span>
      </div>
      <div className="flex h-5 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
        <div style={{ width: `${(counts.critical / denom) * 100}%` }} className="bg-rose-600" title={`Critical: ${counts.critical}`} />
        <div style={{ width: `${(counts.watch / denom) * 100}%` }} className="bg-amber-500" title={`Watch: ${counts.watch}`} />
        <div style={{ width: `${(counts.healthy / denom) * 100}%` }} className="bg-emerald-600" title={`Healthy: ${counts.healthy}`} />
      </div>
    </div>
  );
}

function MatrixCell({
  code,
  skus,
  simulation,
  onInspectSku,
}: {
  code: string;
  skus: readonly SkuItem[];
  simulation: SimulationSummary;
  onInspectSku: (skuId: string) => void;
}) {
  const matching = skus.filter((s) => simulation.abcXyzMap[s.id]?.combined === code);
  const totalSpend = matching.reduce((sum, s) => sum + (simulation.abcXyzMap[s.id]?.annualValueInr ?? 0), 0);
  const atRisk = matching.filter((s) => (simulation.skuResults[s.id]?.stockoutProbBefore ?? 0) > 0.05).length;

  return (
    <button
      type="button"
      disabled={matching.length === 0}
      onClick={() => matching[0] && onInspectSku(matching[0].id)}
      className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-[#4f46e5] hover:bg-indigo-50/40 disabled:cursor-default disabled:opacity-50"
    >
      <div className="flex w-full items-center justify-between">
        <span className="rounded bg-[#4f46e5] px-2 py-0.5 font-mono text-xs font-bold text-white">{code}</span>
        <span className="text-xs font-semibold text-slate-700">{matching.length} SKUs</span>
      </div>
      <p className="mt-2 text-sm font-bold text-slate-900">
        ₹{Math.round(totalSpend / 100000).toLocaleString("en-IN")}L / yr
      </p>
      <p className="mt-0.5 text-xs text-slate-600">
        {atRisk > 0 ? `${atRisk} at risk under active shocks` : "All healthy"}
      </p>
    </button>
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

      <section aria-label="ABC-XYZ Classification Matrix" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">ABC-XYZ Inventory Classification Matrix</h2>
        <p className="mt-0.5 text-xs text-slate-600">
          Annual consumption value (A/B/C) vs. demand volatility CV (X/Y/Z). Click any populated cell to inspect its top SKU.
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
