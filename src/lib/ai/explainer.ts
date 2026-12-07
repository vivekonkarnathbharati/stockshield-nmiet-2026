import { callGeminiWithTimeout } from "@/lib/ai/client";
import { buildTemplateBullets, formatInr } from "@/lib/ai/template";
import type { SimulationSummary } from "@/lib/types";

/**
 * Generates an executive 3-bullet brief from sanitized engine numbers only.
 * Never receives the raw supplier email.
 */
export async function generateTradeoffBrief(
  summary: SimulationSummary
): Promise<{ bullets: string[]; source: "gemini" | "template" }> {
  const topIds = summary.recommendations
    .slice(0, 3)
    .map(
      (r) =>
        `${r.skuId} (qty ${r.orderQty}, cost ${formatInr(r.totalCostInr)}, proxy loss avoided ${formatInr(r.expectedLossAvoidedInr)})`
    )
    .join("; ");

  const prompt = `Summarize this MSME inventory simulation in exactly 3 concise bullet points (plain text, one per line, no markdown asterisks):
- Weighted risk before: ${summary.weightedRiskBeforePct}%, after: ${summary.weightedRiskAfterPct}%
- Weighted stockout days before: ${summary.expectedStockoutDaysBefore ?? 0}d, after: ${summary.expectedStockoutDaysAfter ?? 0}d
- SKU-level proxy loss before: ${formatInr(summary.expectedLossBeforeInr)}, avoided: ${formatInr(summary.expectedLossAvoidedInr)}
- Capital used: ${formatInr(summary.capitalUsedInr)} / ${formatInr(summary.budgetInr)}
- Top POs: ${topIds || "None"}`;

  const res = await callGeminiWithTimeout(prompt, 5000);
  if (!res.ok) {
    return { bullets: buildTemplateBullets(summary), source: "template" };
  }

  const lines = res.text
    .split("\n")
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter(Boolean);

  if (lines.length < 3) {
    return { bullets: buildTemplateBullets(summary), source: "template" };
  }
  return { bullets: lines.slice(0, 3), source: "gemini" };
}
