import { fmtInr } from "@/lib/format";
import type { SimulationSummary } from "@/lib/types";

export { fmtInr as formatInr };

/** Pure deterministic brief template safe for both client and server bundles. */
export function buildTemplateBullets(summary: SimulationSummary): string[] {
  const top = summary.recommendations[0];
  const topLine = top
    ? `Top PO: ${top.orderQty.toLocaleString("en-IN")} units of ${top.skuName} (${fmtInr(top.totalCostInr)}) reduces its SKU-level loss proxy by ${fmtInr(top.expectedLossAvoidedInr)}.`
    : "No purchase orders fit within the current budget or no SKUs face stockout risk.";

  return [
    `Criticality-weighted 30-day stockout risk moves from ${summary.weightedRiskBeforePct}% to ${summary.weightedRiskAfterPct}% across ${summary.atRiskSkuCount} at-risk SKUs.`,
    `Recommended POs allocate ${fmtInr(summary.capitalUsedInr)} of ${fmtInr(summary.budgetInr)}, avoiding ${fmtInr(summary.expectedLossAvoidedInr)} in estimated SKU-level line-stop proxy loss.`,
    topLine,
  ];
}
