"use client";

import type { SimulationSummary } from "@/lib/types";

function fmtInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function KpiCard({
  title,
  value,
  sub,
}: {
  title: string;
  value: React.ReactNode;
  sub: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {title}
      </p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-600">{sub}</p>
    </div>
  );
}

export function ImpactStrip({ simulation }: { simulation: SimulationSummary }) {
  return (
    <section
      aria-label="Scenario Impact Summary"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <KpiCard
        title="Criticality-Weighted Risk"
        value={
          <>
            <span className="font-mono text-rose-700">{simulation.weightedRiskBeforePct}%</span>
            <span className="mx-2 text-slate-400" aria-hidden="true">→</span>
            <span className="font-mono text-emerald-700">{simulation.weightedRiskAfterPct}%</span>
          </>
        }
        sub={`Weighted stockout days: ${simulation.expectedStockoutDaysBefore ?? 0}d → ${simulation.expectedStockoutDaysAfter ?? 0}d (${simulation.simulationIterations} runs)`}
      />
      <KpiCard
        title="SKU-Level Loss Proxy Avoided"
        value={<span className="text-emerald-700">{fmtInr(simulation.expectedLossAvoidedInr)}</span>}
        sub={`Estimated proxy: ${fmtInr(simulation.expectedLossBeforeInr)} → ${fmtInr(simulation.expectedLossAfterInr)}`}
      />
      <KpiCard
        title="Working Capital Allocated"
        value={
          <>
            {fmtInr(simulation.capitalUsedInr)}{" "}
            <span className="text-sm font-medium text-slate-500">/ {fmtInr(simulation.budgetInr)}</span>
          </>
        }
        sub="Greedy risk-reduction-per-₹ heuristic within cap"
      />
      <KpiCard
        title="At-Risk SKUs With POs"
        value={
          <>
            {simulation.skusProtectedCount}{" "}
            <span className="text-sm font-medium text-slate-500">/ {simulation.atRiskSkuCount} at risk</span>
          </>
        }
        sub={`${simulation.probReducedCount} with lowered stockout prob.`}
      />
    </section>
  );
}
