import { callGeminiWithTimeout } from "@/lib/ai/client";
import type { SimulationSummary } from "@/lib/types";

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/** Deterministic fallback brief so the dashboard never renders an empty explanation. */
export function buildTemplateBullets(summary: SimulationSummary): string[] {
  const top = summary.recommendations[0];
  const topLine = top
    ? `Top priority PO: ${top.orderQty.toLocaleString("en-IN")} units of ${top.skuName} (${formatInr(top.totalCostInr)}) avoids ${formatInr(top.expectedLossAvoidedInr)} modeled line-stop loss.`
    : "No purchase orders fit within the current budget or no SKUs face stockout risk.";

  return [
    `Criticality-weighted stockout risk shifts from ${summary.weightedRiskBeforePct}% to ${summary.weightedRiskAfterPct}% across ${summary.atRiskSkuCount} at-risk SKUs.`,
    `Recommended POs allocate ${formatInr(summary.capitalUsedInr)} of ${formatInr(summary.budgetInr)}, avoiding ${formatInr(summary.expectedLossAvoidedInr)} in expected downtime loss.`,
    topLine,
  ];
}

/**
 * Generates an executive 3-bullet brief from sanitized engine numbers only.
 * Never receives the raw supplier email.
 */
export async function generateTradeoffBrief(
  summary: SimulationSummary
): Promise<{ bullets: string[]; source: "gemini" | "template" }> {
  const topNames = summary.recommendations
    .slice(0, 3)
    .map((r) => `${r.skuName} (qty ${r.orderQty}, cost ${formatInr(r.totalCostInr)}, loss avoided ${formatInr(r.expectedLossAvoidedInr)})`)
    .join("; ");

  const prompt = `Summarize this MSME inventory simulation in exactly 3 concise bullet points (plain text, one per line, no markdown asterisks):
- Risk before: ${summary.weightedRiskBeforePct}%, Risk after: ${summary.weightedRiskAfterPct}%
- Expected loss before: ${formatInr(summary.expectedLossBeforeInr)}, avoided: ${formatInr(summary.expectedLossAvoidedInr)}
- Capital used: ${formatInr(summary.capitalUsedInr)} / ${formatInr(summary.budgetInr)}
- Top POs: ${topNames || "None"}`;

  const res = await callGeminiWithTimeout(prompt, 5000);
  if (!res.ok) {
    return { bullets: buildTemplateBullets(summary), source: "template" };
  }

  const lines = res.text
    .split("\n")
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter(Boolean)
    .slice(0, 3);

  if (lines.length === 0) {
    return { bullets: buildTemplateBullets(summary), source: "template" };
  }
  return { bullets: lines, source: "gemini" };
}
