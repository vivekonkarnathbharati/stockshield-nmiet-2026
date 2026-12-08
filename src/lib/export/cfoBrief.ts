import type { SimulationSummary } from "@/lib/types";

function fmtInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/** Deterministic executive PO approval brief built strictly from simulation metrics. */
export function buildCfoBrief(simulation: SimulationSummary): string {
  if (simulation.recommendations.length === 0) {
    return "No emergency PO spend required under current parameters.";
  }

  const recs = simulation.recommendations;
  const expeditedCount = recs.filter((r) => r.isExpedited).length;
  const roiMultiple =
    simulation.capitalUsedInr > 0
      ? (simulation.expectedLossAvoidedInr / simulation.capitalUsedInr).toFixed(1)
      : "0.0";

  const fundedIds = new Set(recs.map((r) => r.skuId));
  const unfundedHighRisk = Object.values(simulation.skuResults)
    .filter((s) => !fundedIds.has(s.skuId) && s.stockoutProbAfter > 0.2)
    .sort((a, b) => b.expectedLossAfterInr - a.expectedLossAfterInr);

  const residualLine =
    unfundedHighRisk.length > 0
      ? `${unfundedHighRisk.length} high-risk SKUs remain unfunded (top: ${unfundedHighRisk
          .slice(0, 3)
          .map((u) => `${u.skuId} at ${Math.round(u.stockoutProbAfter * 100)}%`)
          .join(", ")}); residual 30d modeled exposure ${fmtInr(simulation.expectedLossAfterInr)}.`
      : `Residual 30d modeled exposure: ${fmtInr(simulation.expectedLossAfterInr)} (no unfunded SKU >20% stockout risk).`;

  return [
    "STOCKSHIELD — CFO PO APPROVAL BRIEF (30-DAY HORIZON)",
    `• Proposed Spend: ${fmtInr(simulation.capitalUsedInr)} of ${fmtInr(simulation.budgetInr)} budget (${recs.length} SKUs; ${expeditedCount} expedited)`,
    `• Modeled 30d Exposure Avoided: ${fmtInr(simulation.expectedLossAvoidedInr)} (${fmtInr(simulation.expectedLossBeforeInr)} → ${fmtInr(simulation.expectedLossAfterInr)})`,
    `• Capital Efficiency: ${roiMultiple}x SKU-level loss proxy avoided per ₹1 spent · Weighted risk ${simulation.weightedRiskBeforePct}% → ${simulation.weightedRiskAfterPct}%`,
    `• Unfunded Residual Risk: ${residualLine}`,
  ].join("\n");
}
