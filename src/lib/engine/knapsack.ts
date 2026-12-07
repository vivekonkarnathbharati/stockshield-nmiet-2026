import { PRECOMPUTED_ABC_XYZ } from "@/lib/engine/abcXyz";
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
  iterations?: number;
  seed?: number;
}

interface CandidatePo {
  sku: SkuItem;
  metrics: InventoryMetrics;
  orderQty: number;
  totalCostInr: number;
  probBefore: number;
  probAfter: number;
  lossAfterInr: number;
  lossAvoidedInr: number;
  benefitPerRupee: number;
  bandsAfter: SkuSimulation["bandsAfter"];
}

function buildCandidate(
  sku: SkuItem,
  metrics: InventoryMetrics,
  demandMatrix: Float64Array,
  iterations: number,
  probBefore: number,
  lossBeforeInr: number
): CandidatePo[] {
  if (probBefore <= 0) return [];
  const rawTiers = [
    Math.max(1, Math.round(metrics.effectiveDailyDemand * 7)),
    Math.max(1, Math.round(metrics.eoq * 0.5)),
    Math.max(1, metrics.eoq),
  ];
  const uniqueTiers = Array.from(new Set(rawTiers));
  const list: CandidatePo[] = [];

  for (const orderQty of uniqueTiers) {
    const totalCostInr = orderQty * sku.unitCostInr;
    if (totalCostInr <= 0) continue;
    const afterSim = runMonteCarloWithMatrix({
      sku,
      demandMatrix,
      iterations,
      effectiveLeadTimeDays: metrics.effectiveLeadTimeDays,
      extraOrderQty: orderQty,
    });
    const lossAvoidedInr = Math.max(0, lossBeforeInr - afterSim.expectedLossInr);
    if (lossAvoidedInr <= 0) continue;
    list.push({
      sku,
      metrics,
      orderQty,
      totalCostInr,
      probBefore,
      probAfter: afterSim.stockoutProb,
      lossAfterInr: afterSim.expectedLossInr,
      lossAvoidedInr,
      benefitPerRupee: lossAvoidedInr / totalCostInr,
      bandsAfter: afterSim.bands,
    });
  }
  return list;
}

function simulateSingleSku(
  sku: SkuItem,
  input: OptimizeInput,
  iterations: number,
  baseSeed: number
) {
  const metrics = computeInventoryMetrics(sku, input.shocks, input.serviceLevel);
  const { effectiveDailyDemand, effectiveDemandStd } = applyShocksToSku(sku, input.shocks);
  const demandMatrix = generateDemandMatrix(
    effectiveDailyDemand,
    effectiveDemandStd,
    iterations,
    hashSkuSeed(sku.id, baseSeed)
  );
  const beforeSim = runMonteCarloWithMatrix({
    sku,
    demandMatrix,
    iterations,
    effectiveLeadTimeDays: metrics.effectiveLeadTimeDays,
    extraOrderQty: 0,
  });
  return { metrics, demandMatrix, beforeSim };
}

function evaluateBaseline(
  input: OptimizeInput,
  iterations: number,
  baseSeed: number
) {
  const metricsMap: Record<string, InventoryMetrics> = {};
  const skuResults: Record<string, SkuSimulation> = {};
  const candidates: CandidatePo[] = [];
  let totalCriticalityWeight = 0;
  let weightedProbBefore = 0;
  let expectedLossBeforeInr = 0;
  let atRiskSkuCount = 0;

  for (const sku of input.skus) {
    const { metrics, demandMatrix, beforeSim } = simulateSingleSku(
      sku,
      input,
      iterations,
      baseSeed
    );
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
      ...buildCandidate(
        sku,
        metrics,
        demandMatrix,
        iterations,
        beforeSim.stockoutProb,
        beforeSim.expectedLossInr
      )
    );
  }

  return {
    metricsMap,
    skuResults,
    candidates,
    totalCriticalityWeight,
    weightedProbBefore,
    expectedLossBeforeInr,
    atRiskSkuCount,
  };
}

function selectGreedyPos(
  candidates: CandidatePo[],
  skuResults: Record<string, SkuSimulation>,
  budgetInr: number
) {
  candidates.sort((a, b) => b.benefitPerRupee - a.benefitPerRupee);
  let capitalUsedInr = 0;
  const recommendations: PoRecommendation[] = [];
  const chosenSkus = new Set<string>();

  for (const cand of candidates) {
    if (chosenSkus.has(cand.sku.id)) continue;
    if (capitalUsedInr + cand.totalCostInr > budgetInr) continue;
    chosenSkus.add(cand.sku.id);
    capitalUsedInr += cand.totalCostInr;
    skuResults[cand.sku.id] = {
      ...skuResults[cand.sku.id],
      stockoutProbAfter: cand.probAfter,
      expectedLossAfterInr: cand.lossAfterInr,
      bandsAfter: cand.bandsAfter,
    };
    recommendations.push({
      skuId: cand.sku.id,
      skuName: cand.sku.name,
      supplierId: cand.sku.supplierId,
      category: cand.sku.category,
      orderQty: cand.orderQty,
      totalCostInr: cand.totalCostInr,
      etaDays: cand.metrics.effectiveLeadTimeDays,
      stockoutProbBefore: cand.probBefore,
      stockoutProbAfter: cand.probAfter,
      expectedLossAvoidedInr: cand.lossAvoidedInr,
      benefitPerRupee: Number(cand.benefitPerRupee.toFixed(2)),
    });
  }

  return { capitalUsedInr, recommendations };
}

/**
 * Evaluates all SKUs via seeded CRN Monte Carlo and greedily selects POs
 * by expected line-stop loss avoided per rupee within the budget cap.
 */
export function runSimulationAndOptimize(input: OptimizeInput): SimulationSummary {
  const iterations = Math.min(
    MAX_SIM_ITERATIONS,
    Math.max(50, input.iterations ?? DEFAULT_SIM_ITERATIONS)
  );
  const baseSeed = input.seed ?? 20261208;
  const budgetInr = Math.max(0, input.budgetInr);

  const base = evaluateBaseline(input, iterations, baseSeed);
  const { capitalUsedInr, recommendations } = selectGreedyPos(
    base.candidates,
    base.skuResults,
    budgetInr
  );

  let weightedProbAfter = 0;
  let expectedLossAfterInr = 0;
  let probReducedCount = 0;
  for (const sku of input.skus) {
    const res = base.skuResults[sku.id];
    weightedProbAfter += res.stockoutProbAfter * sku.lineStopCostPerDayInr;
    expectedLossAfterInr += res.expectedLossAfterInr;
  }
  for (const rec of recommendations) {
    if (rec.stockoutProbAfter < rec.stockoutProbBefore) probReducedCount += 1;
  }

  const w = base.totalCriticalityWeight;
  return {
    budgetInr,
    capitalUsedInr,
    weightedRiskBeforePct: w > 0 ? Number(((base.weightedProbBefore / w) * 100).toFixed(1)) : 0,
    weightedRiskAfterPct: w > 0 ? Number(((weightedProbAfter / w) * 100).toFixed(1)) : 0,
    expectedLossBeforeInr: base.expectedLossBeforeInr,
    expectedLossAfterInr,
    expectedLossAvoidedInr: Math.max(0, base.expectedLossBeforeInr - expectedLossAfterInr),
    skusProtectedCount: recommendations.length,
    probReducedCount,
    atRiskSkuCount: base.atRiskSkuCount,
    simulationIterations: iterations,
    recommendations,
    skuResults: base.skuResults,
    abcXyzMap: PRECOMPUTED_ABC_XYZ,
    metricsMap: base.metricsMap,
  };
}
