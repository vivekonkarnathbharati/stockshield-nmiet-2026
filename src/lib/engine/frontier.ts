import type { SimulationSummary, SkuItem } from "@/lib/types";

export interface FrontierStep {
  step: number;
  skuId: string;
  skuName: string;
  cumCostInr: number;
  cumAvoidedInr: number;
  normCost: number;
  normAvoided: number;
  marginalGain: number;
}

export interface BudgetFrontierResult {
  steps: FrontierStep[];
  kneeIndex: number;
  sweetSpotCostInr: number;
  sweetSpotAvoidedInr: number;
  sweetSpotBudgetInr: number;
  totalCostInr: number;
  totalAvoidedInr: number;
  unfundedAtRiskCount: number;
}

function countUnfundedAtRisk(simulation: SimulationSummary, skus?: readonly SkuItem[]): number {
  const funded = new Set(simulation.recommendations.map((r) => r.skuId));
  const ids = skus ? skus.map((s) => s.id) : Object.keys(simulation.skuResults);
  return ids.filter((id) => !funded.has(id) && (simulation.skuResults[id]?.stockoutProbAfter ?? 0) > 0.2).length;
}

/** Computes a normalized [0, 1] Pareto frontier from ranked POs and locates the max (y_i - x_i) knee. */
export function computeBudgetFrontier(
  simulation: SimulationSummary,
  skus?: readonly SkuItem[]
): BudgetFrontierResult {
  const source = simulation.frontierSteps ?? simulation.recommendations;
  const ordered = [...source].sort((a, b) => (b.expectedLossAvoidedInr / Math.max(1, b.totalCostInr)) - (a.expectedLossAvoidedInr / Math.max(1, a.totalCostInr)));
  const unfundedAtRiskCount = countUnfundedAtRisk(simulation, skus);

  if (ordered.length === 0) {
    return {
      steps: [], kneeIndex: -1, sweetSpotCostInr: 0, sweetSpotAvoidedInr: 0,
      sweetSpotBudgetInr: simulation.budgetInr, totalCostInr: 0, totalAvoidedInr: 0, unfundedAtRiskCount,
    };
  }

  const totalCostInr = ordered.reduce((sum, r) => sum + r.totalCostInr, 0);
  const totalAvoidedInr = ordered.reduce((sum, r) => sum + r.expectedLossAvoidedInr, 0);

  let cumCost = 0;
  let cumAvoided = 0;
  const rawSteps = ordered.map((rec, idx) => {
    cumCost += rec.totalCostInr;
    cumAvoided += rec.expectedLossAvoidedInr;
    const normCost = totalCostInr > 0 ? cumCost / totalCostInr : 0;
    const normAvoided = totalAvoidedInr > 0 ? cumAvoided / totalAvoidedInr : 0;
    return {
      step: idx + 1, skuId: rec.skuId, skuName: rec.skuName,
      cumCostInr: cumCost, cumAvoidedInr: cumAvoided,
      normCost, normAvoided, marginalGain: normAvoided - normCost,
    };
  });

  let kneeIndex = 0;
  if (rawSteps.length > 1 && totalAvoidedInr > 0) {
    let bestGain = -Infinity;
    rawSteps.forEach((s, i) => {
      if (s.marginalGain > bestGain) { bestGain = s.marginalGain; kneeIndex = i; }
    });
  }

  const knee = rawSteps[kneeIndex];
  const sweetSpotBudgetInr = Math.min(1_000_000, Math.max(50_000, Math.ceil(knee.cumCostInr / 10_000) * 10_000));
  return {
    steps: rawSteps, kneeIndex,
    sweetSpotCostInr: knee.cumCostInr, sweetSpotAvoidedInr: knee.cumAvoidedInr,
    sweetSpotBudgetInr, totalCostInr, totalAvoidedInr, unfundedAtRiskCount,
  };
}
