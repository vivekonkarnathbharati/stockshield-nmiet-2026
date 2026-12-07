"use client";

import { ArrowRight } from "lucide-react";
import type { SimulationSummary } from "@/lib/types";

function fmtLakh(amount: number): string {
  return `₹${(amount / 100000).toFixed(1)}L`;
}

export function ThreeStageStrip({ simulation }: { simulation: SimulationSummary }) {
  const normal = simulation.baselineNormal;
  if (!normal) return null;

  const stages = [
    {
      step: "01",
      label: "Stage 1 · Normal Baseline",
      risk: `${normal.weightedRiskPct}%`,
      sub: `${normal.atRiskSkuCount} at-risk SKUs · ${fmtLakh(normal.expectedLossInr)} proxy`,
      tone: "border-slate-200 bg-white",
      badge: "bg-slate-100 text-slate-700",
      riskColor: "text-slate-900",
    },
    {
      step: "02",
      label: "Stage 2 · Disrupted (No POs)",
      risk: `${simulation.weightedRiskBeforePct}%`,
      sub: `${simulation.atRiskSkuCount} at-risk SKUs · ${fmtLakh(simulation.expectedLossBeforeInr)} proxy`,
      tone: "border-rose-200 bg-rose-50",
      badge: "bg-rose-100 text-rose-800",
      riskColor: "text-rose-700",
    },
    {
      step: "03",
      label: "Stage 3 · Optimized (With POs)",
      risk: `${simulation.weightedRiskAfterPct}%`,
      sub: `${simulation.skusProtectedCount} POs funded · ${fmtLakh(simulation.expectedLossAfterInr)} proxy (-${fmtLakh(simulation.expectedLossAvoidedInr)})`,
      tone: "border-emerald-200 bg-emerald-50",
      badge: "bg-emerald-100 text-emerald-800",
      riskColor: "text-emerald-700",
    },
  ];

  return (
    <section aria-label="Three-Stage Scenario Comparison" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {stages.map((st, idx) => (
        <div key={st.label} className={`relative rounded-xl border p-3.5 shadow-xs ${st.tone}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${st.badge}`}>STEP {st.step}</span>
            {idx < 2 && <ArrowRight className="hidden h-3.5 w-3.5 text-slate-400 sm:block" aria-hidden="true" />}
          </div>
          <p className="mt-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">{st.label}</p>
          <p className={`mt-0.5 font-mono text-lg font-bold ${st.riskColor}`}>{st.risk} weighted risk</p>
          <p className="mt-0.5 text-xs text-slate-600">{st.sub}</p>
        </div>
      ))}
    </section>
  );
}
