"use client";

import type { SimulationSummary } from "@/lib/types";

function fmtLakh(amount: number): string {
  return `₹${(amount / 100000).toFixed(1)}L`;
}

export function ThreeStageStrip({ simulation }: { simulation: SimulationSummary }) {
  const normal = simulation.baselineNormal;
  if (!normal) return null;

  const stages = [
    {
      label: "Stage 1 · Normal Baseline",
      risk: `${normal.weightedRiskPct}%`,
      sub: `${normal.atRiskSkuCount} at-risk SKUs · ${fmtLakh(normal.expectedLossInr)} proxy`,
      tone: "border-slate-200 bg-white",
      riskColor: "text-slate-900",
    },
    {
      label: "Stage 2 · Disrupted (No POs)",
      risk: `${simulation.weightedRiskBeforePct}%`,
      sub: `${simulation.atRiskSkuCount} at-risk SKUs · ${fmtLakh(simulation.expectedLossBeforeInr)} proxy`,
      tone: "border-rose-200 bg-rose-50",
      riskColor: "text-rose-700",
    },
    {
      label: "Stage 3 · Optimized (With POs)",
      risk: `${simulation.weightedRiskAfterPct}%`,
      sub: `${simulation.skusProtectedCount} POs funded · ${fmtLakh(simulation.expectedLossAfterInr)} proxy`,
      tone: "border-emerald-200 bg-emerald-50",
      riskColor: "text-emerald-700",
    },
  ];

  return (
    <section aria-label="Three-Stage Scenario Comparison" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {stages.map((st) => (
        <div key={st.label} className={`rounded-xl border p-3 shadow-xs ${st.tone}`}>
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{st.label}</p>
          <p className={`mt-1 font-mono text-lg font-bold ${st.riskColor}`}>{st.risk} weighted risk</p>
          <p className="mt-0.5 text-xs text-slate-600">{st.sub}</p>
        </div>
      ))}
    </section>
  );
}
