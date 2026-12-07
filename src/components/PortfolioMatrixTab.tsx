"use client";

import { SKUS } from "@/data/skus";
import type { SimulationSummary } from "@/lib/types";

interface PortfolioMatrixTabProps {
  simulation: SimulationSummary;
  onInspectSku: (skuId: string) => void;
}

const ABC_ROWS = ["A", "B", "C"] as const;
const XYZ_COLS = ["X", "Y", "Z"] as const;

function countHealth(simulation: SimulationSummary, mode: "before" | "after") {
  let critical = 0;
  let watch = 0;
  let healthy = 0;
  for (const sku of SKUS) {
    const res = simulation.skuResults[sku.id];
    const p = mode === "before" ? res.stockoutProbBefore : res.stockoutProbAfter;
    if (p > 0.5) critical += 1;
    else if (p > 0.05) watch += 1;
    else healthy += 1;
  }
  return { critical, watch, healthy };
}

function HealthBarRow({
  label,
  counts,
}: {
  label: string;
  counts: { critical: number; watch: number; healthy: number };
}) {
  const total = SKUS.length;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
        <span>{label}</span>
        <span>
          {counts.critical} Critical · {counts.watch} Watch · {counts.healthy} Healthy
        </span>
      </div>
      <div className="flex h-5 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
        <div
          style={{ width: `${(counts.critical / total) * 100}%` }}
          className="bg-rose-600"
          title={`Critical: ${counts.critical}`}
        />
        <div
          style={{ width: `${(counts.watch / total) * 100}%` }}
          className="bg-amber-500"
          title={`Watch: ${counts.watch}`}
        />
        <div
          style={{ width: `${(counts.healthy / total) * 100}%` }}
          className="bg-emerald-600"
          title={`Healthy: ${counts.healthy}`}
        />
      </div>
    </div>
  );
}

function MatrixCell({
  code,
  simulation,
  onInspectSku,
}: {
  code: string;
  simulation: SimulationSummary;
  onInspectSku: (skuId: string) => void;
}) {
  const matching = SKUS.filter((s) => simulation.abcXyzMap[s.id]?.combined === code);
  const totalSpend = matching.reduce(
    (sum, s) => sum + (simulation.abcXyzMap[s.id]?.annualValueInr ?? 0),
    0
  );
  const atRisk = matching.filter(
    (s) => (simulation.skuResults[s.id]?.stockoutProbBefore ?? 0) > 0.05
  ).length;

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

export function PortfolioMatrixTab({
  simulation,
  onInspectSku,
}: PortfolioMatrixTabProps) {
  const before = countHealth(simulation, "before");
  const after = countHealth(simulation, "after");

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Portfolio Stock Health Distribution" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">32-SKU Stock Health Breakdown (Before vs. After POs)</h2>
        <p className="mt-0.5 text-xs text-slate-600">Critical (&gt;50% stockout risk) · Watch (5–50%) · Healthy (&le;5%)</p>
        <div className="mt-4 space-y-3">
          <HealthBarRow label="Without Recommended POs" counts={before} />
          <HealthBarRow label="With Recommended POs" counts={after} />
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
              <MatrixCell key={`${abc}${xyz}`} code={`${abc}${xyz}`} simulation={simulation} onInspectSku={onInspectSku} />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
