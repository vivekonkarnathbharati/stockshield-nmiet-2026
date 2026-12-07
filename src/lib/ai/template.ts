import type { SimulationSummary } from "@/lib/types";

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/** Pure deterministic brief template safe for both client and server bundles. */
export function buildTemplateBullets(summary: SimulationSummary): string[] {
  const top = summary.recommendations[0];
  const topLine = top
    ? `Top PO: ${top.orderQty.toLocaleString("en-IN")} units of ${top.skuName} (${formatInr(top.totalCostInr)}) reduces its SKU-level loss proxy by ${formatInr(top.expectedLossAvoidedInr)}.`
    : "No purchase orders fit within the current budget or no SKUs face stockout risk.";

  return [
    `Criticality-weighted 30-day stockout risk moves from ${summary.weightedRiskBeforePct}% to ${summary.weightedRiskAfterPct}% across ${summary.atRiskSkuCount} at-risk SKUs.`,
    `Recommended POs allocate ${formatInr(summary.capitalUsedInr)} of ${formatInr(summary.budgetInr)}, avoiding ${formatInr(summary.expectedLossAvoidedInr)} in estimated SKU-level line-stop proxy loss.`,
    topLine,
  ];
}
