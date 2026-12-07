import { classifyAbcXyz } from "@/lib/engine/abcXyz";
import { applyShocksToSku, computeInventoryMetrics } from "@/lib/engine/inventoryMath";
import {
  DEFAULT_SIM_ITERATIONS,
  MAX_SIM_ITERATIONS,
  generateDemandMatrix,
  hashSkuSeed,
  runMonteCarloWithMatrix,
} from "@/lib/engine/monteCarlo";
import type {
  InventoryMetrics,
  PoRecommendation,
  ServiceLevel,
  SimulationSummary,
  SkuItem,
  SkuSimulation,
  SupplyShock,
} from "@/lib/types";

export interface OptimizeInput {
  skus: readonly SkuItem[];
  shocks: readonly SupplyShock[];
  serviceLevel: ServiceLevel;
  budgetInr: number;
  allowExpedited?: boolean;
  iterations?: number;
  seed?: number;
}

interface CandidatePo {
  sku: SkuItem;
  etaDays: number;
  isExpedited: boolean;
  orderQty: number;
  totalCostInr: number;
  probBefore: number;
  probAfter: number;
  lossAfterInr: number;
  lossAvoidedInr: number;
  benefitPerRupee: number;
  bandsAfter: SkuSimulation["bandsAfter"];
}

function evalTier(
  sku: SkuItem,
  demandMatrix: Float64Array,
  iterations: number,
  etaDays: number,
  orderQty: number,
  costMultiplier: number,
  isExpedited: boolean,
  probBefore: number,
  lossBeforeInr: number
): CandidatePo | null {
  const totalCostInr = Math.round(orderQty * sku.unitCostInr * costMultiplier);
  if (totalCostInr <= 0) return null;
  const afterSim = runMonteCarloWithMatrix({
    sku,
    demandMatrix,
    iterations,
    effectiveLeadTimeDays: etaDays,
    extraOrderQty: orderQty,
  });
  const lossAvoidedInr = Math.max(0, lossBeforeInr - afterSim.expectedLossInr);
  if (lossAvoidedInr <= 0) return null;
  return {
    sku, etaDays, isExpedited, orderQty, totalCostInr, probBefore,
    probAfter: afterSim.stockoutProb, lossAfterInr: afterSim.expectedLossInr,
    lossAvoidedInr, benefitPerRupee: lossAvoidedInr / totalCostInr, bandsAfter: afterSim.bands,
  };
}

function buildCandidates(
  sku: SkuItem,
  metrics: InventoryMetrics,
  demandMatrix: Float64Array,
  iterations: number,
  probBefore: number,
  lossBeforeInr: number,
  allowExpedited: boolean
): CandidatePo[] {
  if (probBefore <= 0) return [];
  const sevenDay = Math.max(1, Math.round(metrics.effectiveDailyDemand * 7));
  const halfEoq = Math.max(1, Math.round(metrics.eoq * 0.5));
  const fullEoq = Math.max(1, metrics.eoq);
  const tiers = Array.from(new Set([sevenDay, halfEoq, fullEoq]));
  const list: CandidatePo[] = [];

  for (const qty of tiers) {
    const stdCand = evalTier(
      sku, demandMatrix, iterations, metrics.effectiveLeadTimeDays, qty, 1, false, probBefore, lossBeforeInr
    );
    if (stdCand) list.push(stdCand);
  }
  if (allowExpedited && metrics.effectiveLeadTimeDays > 3) {
    for (const qty of [sevenDay, halfEoq]) {
      const expCand = evalTier(
        sku, demandMatrix, iterations, 3, qty, 1.25, true, probBefore, lossBeforeInr
      );
      if (expCand) list.push(expCand);
    }
  }
  return list;
}

function simulateSingleSku(sku: SkuItem, input: OptimizeInput, iterations: number, baseSeed: number) {
  const metrics = computeInventoryMetrics(sku, input.shocks, input.serviceLevel);
  const { effectiveDailyDemand, effectiveDemandStd } = applyShocksToSku(sku, input.shocks);
  const demandMatrix = generateDemandMatrix(
    effectiveDailyDemand,
    effectiveDemandStd,
    iterations,
    hashSkuSeed(sku.id, baseSeed)
  );
  const beforeSim = runMonteCarloWithMatrix({
    sku, demandMatrix, iterations, effectiveLeadTimeDays: metrics.effectiveLeadTimeDays, extraOrderQty: 0,
  });
  return { metrics, demandMatrix, beforeSim };
}

function evaluateBaseline(input: OptimizeInput, iterations: number, baseSeed: number) {
  const metricsMap: Record<string, InventoryMetrics> = {};
  const skuResults: Record<string, SkuSimulation> = {};
  const candidates: CandidatePo[] = [];
  let totalCriticalityWeight = 0;
  let weightedProbBefore = 0;
  let expectedLossBeforeInr = 0;
  let atRiskSkuCount = 0;

  for (const sku of input.skus) {
    const { metrics, demandMatrix, beforeSim } = simulateSingleSku(sku, input, iterations, baseSeed);
    metricsMap[sku.id] = metrics;
    if (beforeSim.stockoutProb > 0.05) atRiskSkuCount += 1;
    totalCriticalityWeight += sku.lineStopCostPerDayInr;
    weightedProbBefore += beforeSim.stockoutProb * sku.lineStopCostPerDayInr;
    expectedLossBeforeInr += beforeSim.expectedLossInr;

    skuResults[sku.id] = {
      skuId: sku.id,
      stockoutProbBefore: beforeSim.stockoutProb,
      stockoutProbAfter: beforeSim.stockoutProb,
      expectedLossBeforeInr: beforeSim.expectedLossInr,
      expectedLossAfterInr: beforeSim.expectedLossInr,
      bandsBefore: beforeSim.bands,
      bandsAfter: beforeSim.bands,
    };
    candidates.push(
      ...buildCandidates(
        sku, metrics, demandMatrix, iterations, beforeSim.stockoutProb, beforeSim.expectedLossInr, Boolean(input.allowExpedited)
      )
    );
  }
  return { metricsMap, skuResults, candidates, totalCriticalityWeight, weightedProbBefore, expectedLossBeforeInr, atRiskSkuCount };
}

function selectGreedyPos(candidates: CandidatePo[], skuResults: Record<string, SkuSimulation>, budgetInr: number) {
  candidates.sort((a, b) => b.benefitPerRupee - a.benefitPerRupee);
  let capitalUsedInr = 0;
  const recommendations: PoRecommendation[] = [];
  const chosenSkus = new Set<string>();

  for (const cand of candidates) {
    if (chosenSkus.has(cand.sku.id) || capitalUsedInr + cand.totalCostInr > budgetInr) continue;
    chosenSkus.add(cand.sku.id);
    capitalUsedInr += cand.totalCostInr;
    skuResults[cand.sku.id] = {
      ...skuResults[cand.sku.id],
      stockoutProbAfter: cand.probAfter,
      expectedLossAfterInr: cand.lossAfterInr,
      bandsAfter: cand.bandsAfter,
    };
    recommendations.push({
      skuId: cand.sku.id, skuName: cand.sku.name, supplierId: cand.sku.supplierId,
      category: cand.sku.category, orderQty: cand.orderQty, totalCostInr: cand.totalCostInr,
      etaDays: cand.etaDays, isExpedited: cand.isExpedited, stockoutProbBefore: cand.probBefore,
      stockoutProbAfter: cand.probAfter, expectedLossAvoidedInr: cand.lossAvoidedInr,
      benefitPerRupee: Number(cand.benefitPerRupee.toFixed(2)),
    });
  }
  return { capitalUsedInr, recommendations };
}

/**
 * Evaluates all SKUs via seeded CRN Monte Carlo and greedily selects POs
 * by expected SKU-level loss proxy avoided per rupee within the budget cap.
 */
export function runSimulationAndOptimize(input: OptimizeInput): SimulationSummary {
  const iterations = Math.min(MAX_SIM_ITERATIONS, Math.max(50, input.iterations ?? DEFAULT_SIM_ITERATIONS));
  const baseSeed = input.seed ?? 20261208;
  const budgetInr = Math.max(0, input.budgetInr);
  const base = evaluateBaseline(input, iterations, baseSeed);
  const { capitalUsedInr, recommendations } = selectGreedyPos(base.candidates, base.skuResults, budgetInr);

  let weightedProbAfter = 0;
  let expectedLossAfterInr = 0;
  for (const sku of input.skus) {
    const res = base.skuResults[sku.id];
    weightedProbAfter += res.stockoutProbAfter * sku.lineStopCostPerDayInr;
    expectedLossAfterInr += res.expectedLossAfterInr;
  }
  const probReducedCount = recommendations.filter((r) => r.stockoutProbAfter < r.stockoutProbBefore).length;
  const w = base.totalCriticalityWeight;
  return {
    budgetInr, capitalUsedInr, expeditedEnabled: Boolean(input.allowExpedited),
    weightedRiskBeforePct: w > 0 ? Number(((base.weightedProbBefore / w) * 100).toFixed(1)) : 0,
    weightedRiskAfterPct: w > 0 ? Number(((weightedProbAfter / w) * 100).toFixed(1)) : 0,
    expectedLossBeforeInr: base.expectedLossBeforeInr, expectedLossAfterInr,
    expectedLossAvoidedInr: Math.max(0, base.expectedLossBeforeInr - expectedLossAfterInr),
    skusProtectedCount: recommendations.length, probReducedCount,
    atRiskSkuCount: base.atRiskSkuCount, simulationIterations: iterations,
    recommendations, skuResults: base.skuResults, abcXyzMap: classifyAbcXyz(input.skus), metricsMap: base.metricsMap,
  };
}
