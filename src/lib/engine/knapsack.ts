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
  InventoryMetrics, NormalBaseline, PoRecommendation, ServiceLevel,
  SimulationSummary, SkuItem, SkuSimulation, SupplyShock,
} from "@/lib/types";

export interface OptimizeInput {
  skus: readonly SkuItem[];
  shocks: readonly SupplyShock[];
  serviceLevel: ServiceLevel;
  budgetInr: number;
  allowExpedited?: boolean;
  expeditedEtaDays?: number;
  expeditedPremiumPct?: number;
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
  sku: SkuItem, demandMatrix: Float64Array, iterations: number, etaDays: number,
  orderQty: number, costMult: number, isExpedited: boolean, probBefore: number, lossBeforeInr: number
): CandidatePo | null {
  const totalCostInr = Math.round(orderQty * sku.unitCostInr * costMult);
  if (totalCostInr <= 0) return null;
  const afterSim = runMonteCarloWithMatrix({ sku, demandMatrix, iterations, effectiveLeadTimeDays: etaDays, extraOrderQty: orderQty });
  const lossAvoidedInr = Math.max(0, lossBeforeInr - afterSim.expectedLossInr);
  if (lossAvoidedInr <= 0) return null;
  return {
    sku, etaDays, isExpedited, orderQty, totalCostInr, probBefore,
    probAfter: afterSim.stockoutProb, lossAfterInr: afterSim.expectedLossInr,
    lossAvoidedInr, benefitPerRupee: lossAvoidedInr / totalCostInr, bandsAfter: afterSim.bands,
  };
}

function buildCandidates(
  sku: SkuItem, metrics: InventoryMetrics, demandMatrix: Float64Array, iterations: number,
  probBefore: number, lossBeforeInr: number, input: OptimizeInput
): CandidatePo[] {
  if (probBefore <= 0) return [];
  const threeDay = Math.max(1, Math.round(metrics.effectiveDailyDemand * 3));
  const sevenDay = Math.max(1, Math.round(metrics.effectiveDailyDemand * 7));
  const halfEoq = Math.max(1, Math.round(metrics.eoq * 0.5));
  const slOrderQty = Math.max(1, Math.round(metrics.reorderPoint - (sku.currentStock + sku.onOrderQty)));
  const tiers = Array.from(new Set([threeDay, sevenDay, halfEoq, Math.max(1, metrics.eoq), slOrderQty]));
  const list: CandidatePo[] = [];

  for (const qty of tiers) {
    const c = evalTier(sku, demandMatrix, iterations, metrics.effectiveLeadTimeDays, qty, 1, false, probBefore, lossBeforeInr);
    if (c) list.push(c);
  }
  const expEta = Math.min(5, Math.max(2, Math.round(input.expeditedEtaDays ?? 3)));
  const expMult = 1 + Math.min(40, Math.max(15, input.expeditedPremiumPct ?? 25)) / 100;
  if (input.allowExpedited && metrics.effectiveLeadTimeDays > expEta) {
    for (const qty of [sevenDay, halfEoq]) {
      const c = evalTier(sku, demandMatrix, iterations, expEta, qty, expMult, true, probBefore, lossBeforeInr);
      if (c) list.push(c);
    }
  }
  return list;
}

function computeNormalBaseline(skus: readonly SkuItem[], serviceLevel: ServiceLevel, iterations: number, baseSeed: number): NormalBaseline {
  let weight = 0;
  let weightedProb = 0;
  let expectedLossInr = 0;
  let atRiskSkuCount = 0;

  for (const sku of skus) {
    const m = computeInventoryMetrics(sku, [], serviceLevel);
    const matrix = generateDemandMatrix(sku.dailyDemandMean, sku.dailyDemandStd, iterations, hashSkuSeed(sku.id, baseSeed));
    const sim = runMonteCarloWithMatrix({ sku, demandMatrix: matrix, iterations, effectiveLeadTimeDays: m.effectiveLeadTimeDays, extraOrderQty: 0 });
    if (sim.stockoutProb > 0.05) atRiskSkuCount += 1;
    weight += sku.lineStopCostPerDayInr;
    weightedProb += sim.stockoutProb * sku.lineStopCostPerDayInr;
    expectedLossInr += sim.expectedLossInr;
  }
  return { weightedRiskPct: weight > 0 ? Number(((weightedProb / weight) * 100).toFixed(1)) : 0, atRiskSkuCount, expectedLossInr };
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
    const metrics = computeInventoryMetrics(sku, input.shocks, input.serviceLevel);
    metricsMap[sku.id] = metrics;
    const { effectiveDailyDemand, effectiveDemandStd } = applyShocksToSku(sku, input.shocks);
    const demandMatrix = generateDemandMatrix(effectiveDailyDemand, effectiveDemandStd, iterations, hashSkuSeed(sku.id, baseSeed));
    const beforeSim = runMonteCarloWithMatrix({ sku, demandMatrix, iterations, effectiveLeadTimeDays: metrics.effectiveLeadTimeDays, extraOrderQty: 0 });

    if (beforeSim.stockoutProb > 0.05) atRiskSkuCount += 1;
    totalCriticalityWeight += sku.lineStopCostPerDayInr;
    weightedProbBefore += beforeSim.stockoutProb * sku.lineStopCostPerDayInr;
    expectedLossBeforeInr += beforeSim.expectedLossInr;

    skuResults[sku.id] = {
      skuId: sku.id, stockoutProbBefore: beforeSim.stockoutProb, stockoutProbAfter: beforeSim.stockoutProb,
      expectedLossBeforeInr: beforeSim.expectedLossInr, expectedLossAfterInr: beforeSim.expectedLossInr,
      bandsBefore: beforeSim.bands, bandsAfter: beforeSim.bands,
    };
    candidates.push(...buildCandidates(sku, metrics, demandMatrix, iterations, beforeSim.stockoutProb, beforeSim.expectedLossInr, input));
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
    skuResults[cand.sku.id] = { ...skuResults[cand.sku.id], stockoutProbAfter: cand.probAfter, expectedLossAfterInr: cand.lossAfterInr, bandsAfter: cand.bandsAfter };
    recommendations.push({
      skuId: cand.sku.id, skuName: cand.sku.name, supplierId: cand.sku.supplierId, category: cand.sku.category,
      orderQty: cand.orderQty, totalCostInr: cand.totalCostInr, etaDays: cand.etaDays, isExpedited: cand.isExpedited,
      stockoutProbBefore: cand.probBefore, stockoutProbAfter: cand.probAfter, expectedLossAvoidedInr: cand.lossAvoidedInr,
      benefitPerRupee: Number(cand.benefitPerRupee.toFixed(2)),
    });
  }
  return { capitalUsedInr, recommendations };
}

/** Evaluates all SKUs via seeded CRN Monte Carlo and greedily selects POs within budget. */
export function runSimulationAndOptimize(input: OptimizeInput): SimulationSummary {
  const iterations = Math.min(MAX_SIM_ITERATIONS, Math.max(50, input.iterations ?? DEFAULT_SIM_ITERATIONS));
  const baseSeed = input.seed ?? 20261208;
  const budgetInr = Math.max(0, input.budgetInr);
  const baselineNormal = input.shocks.length > 0 ? computeNormalBaseline(input.skus, input.serviceLevel, iterations, baseSeed) : undefined;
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
    budgetInr, capitalUsedInr, expeditedEnabled: Boolean(input.allowExpedited), baselineNormal,
    weightedRiskBeforePct: w > 0 ? Number(((base.weightedProbBefore / w) * 100).toFixed(1)) : 0,
    weightedRiskAfterPct: w > 0 ? Number(((weightedProbAfter / w) * 100).toFixed(1)) : 0,
    expectedLossBeforeInr: base.expectedLossBeforeInr, expectedLossAfterInr,
    expectedLossAvoidedInr: Math.max(0, base.expectedLossBeforeInr - expectedLossAfterInr),
    skusProtectedCount: recommendations.length, probReducedCount, atRiskSkuCount: base.atRiskSkuCount,
    simulationIterations: iterations, recommendations, skuResults: base.skuResults,
    abcXyzMap: classifyAbcXyz(input.skus), metricsMap: base.metricsMap,
  };
}
