"use client";

import { IndianRupee, PackageCheck, ShieldAlert, Wallet } from "lucide-react";
import type { SimulationSummary } from "@/lib/types";

function fmtInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function KpiCard({
  title,
  icon,
  accentClass,
  value,
  sub,
  extra,
}: {
  title: string;
  icon: React.ReactNode;
  accentClass: string;
  value: React.ReactNode;
  sub: string;
  extra?: React.ReactNode;
}) {
  return (
    <div className={`rounded-xl border border-slate-200 border-t-2 ${accentClass} bg-white p-4 shadow-xs`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{title}</p>
        {icon}
      </div>
      <p className="mt-1.5 text-2xl font-bold text-slate-900">{value}</p>
      {extra}
      <p className="mt-1 text-xs text-slate-600">{sub}</p>
    </div>
  );
}

export function ImpactStrip({ simulation }: { simulation: SimulationSummary }) {
  const budgetPct = simulation.budgetInr > 0 ? Math.min(100, Math.round((simulation.capitalUsedInr / simulation.budgetInr) * 100)) : 0;
  const riskDelta = Math.max(0, Number((simulation.weightedRiskBeforePct - simulation.weightedRiskAfterPct).toFixed(1)));

  return (
    <section aria-label="Scenario Impact Summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        title="Criticality-Weighted Risk"
        accentClass="border-t-rose-500"
        icon={<ShieldAlert className="h-4 w-4 text-rose-600" aria-hidden="true" />}
        value={
          <>
            <span className="font-mono text-rose-700">{simulation.weightedRiskBeforePct}%</span>
            <span className="mx-1.5 text-slate-400" aria-hidden="true">→</span>
            <span className="font-mono text-emerald-700">{simulation.weightedRiskAfterPct}%</span>
            {riskDelta > 0 && (
              <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-xs text-emerald-700">-{riskDelta}pt</span>
            )}
          </>
        }
        sub={`Weighted stockout days: ${simulation.expectedStockoutDaysBefore ?? 0}d → ${simulation.expectedStockoutDaysAfter ?? 0}d (${simulation.simulationIterations} runs)`}
      />
      <KpiCard
        title="SKU-Level Loss Proxy Avoided"
        accentClass="border-t-emerald-500"
        icon={<IndianRupee className="h-4 w-4 text-emerald-600" aria-hidden="true" />}
        value={<span className="text-emerald-700">{fmtInr(simulation.expectedLossAvoidedInr)}</span>}
        sub={`Estimated proxy: ${fmtInr(simulation.expectedLossBeforeInr)} → ${fmtInr(simulation.expectedLossAfterInr)}`}
      />
      <KpiCard
        title="Working Capital Allocated"
        accentClass="border-t-[#4f46e5]"
        icon={<Wallet className="h-4 w-4 text-[#4f46e5]" aria-hidden="true" />}
        value={
          <>
            {fmtInr(simulation.capitalUsedInr)}{" "}
            <span className="text-sm font-medium text-slate-500">/ {fmtInr(simulation.budgetInr)}</span>
          </>
        }
        extra={
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
            <div style={{ width: `${budgetPct}%` }} className="h-full rounded-full bg-[#4f46e5] transition-all" />
          </div>
        }
        sub={`${budgetPct}% deployed · Marginal ROI-ranked PO tiers`}
      />
      <KpiCard
        title="At-Risk SKUs With POs"
        accentClass="border-t-amber-500"
        icon={<PackageCheck className="h-4 w-4 text-amber-600" aria-hidden="true" />}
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
