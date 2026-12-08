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
  demandMatrix: Float64Array;
  inTransitEtaDays: number;
  etaDays: number;
  isExpedited: boolean;
  orderQty: number;
  totalCostInr: number;
  probBefore: number;
  probAfter: number;
  daysBefore: number;
  daysAfter: number;
  lossAfterInr: number;
  lossAvoidedInr: number;
  benefitPerRupee: number;
}

function evalTier(
  sku: SkuItem, demandMatrix: Float64Array, iterations: number, inTransitEtaDays: number, etaDays: number,
  orderQty: number, costMult: number, isExpedited: boolean, probBefore: number, daysBefore: number, lossBeforeInr: number
): CandidatePo | null {
  const totalCostInr = Math.round(orderQty * sku.unitCostInr * costMult);
  if (totalCostInr <= 0) return null;
  const afterSim = runMonteCarloWithMatrix({
    sku, demandMatrix, iterations, effectiveLeadTimeDays: etaDays, inTransitEtaDays, extraOrderQty: orderQty, skipBands: true,
  });
  const lossAvoidedInr = Math.max(0, lossBeforeInr - afterSim.expectedLossInr);
  if (lossAvoidedInr <= 0) return null;
  return {
    sku, demandMatrix, inTransitEtaDays, etaDays, isExpedited, orderQty, totalCostInr, probBefore,
    probAfter: afterSim.stockoutProb, daysBefore, daysAfter: afterSim.expectedStockoutDays,
    lossAfterInr: afterSim.expectedLossInr, lossAvoidedInr, benefitPerRupee: lossAvoidedInr / totalCostInr,
  };
}

function buildCandidates(
  sku: SkuItem, metrics: InventoryMetrics, demandMatrix: Float64Array, iterations: number,
  inTransitEtaDays: number, probBefore: number, daysBefore: number, lossBeforeInr: number, input: OptimizeInput
): CandidatePo[] {
  if (probBefore <= 0) return [];
  const threeDay = Math.max(1, Math.round(metrics.effectiveDailyDemand * 3));
  const sevenDay = Math.max(1, Math.round(metrics.effectiveDailyDemand * 7));
  const halfEoq = Math.max(1, Math.round(metrics.eoq * 0.5));
  const rawSlQty = Math.round(metrics.reorderPoint - (sku.currentStock + sku.onOrderQty));
  const tiers = Array.from(new Set([
    threeDay, sevenDay, halfEoq, Math.max(1, metrics.eoq),
    ...(rawSlQty >= Math.max(1, Math.round(metrics.effectiveDailyDemand)) ? [rawSlQty] : []),
  ]));
  const list: CandidatePo[] = [];

  for (const qty of tiers) {
    const c = evalTier(sku, demandMatrix, iterations, inTransitEtaDays, metrics.effectiveLeadTimeDays, qty, 1, false, probBefore, daysBefore, lossBeforeInr);
    if (c) list.push(c);
  }
  const expEta = Math.min(5, Math.max(2, Math.round(input.expeditedEtaDays ?? 3)));
  const expMult = 1 + Math.min(40, Math.max(15, input.expeditedPremiumPct ?? 25)) / 100;
  if (input.allowExpedited && metrics.effectiveLeadTimeDays > expEta) {
    for (const qty of [threeDay, sevenDay, halfEoq]) {
      const c = evalTier(sku, demandMatrix, iterations, inTransitEtaDays, expEta, qty, expMult, true, probBefore, daysBefore, lossBeforeInr);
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
    const sim = runMonteCarloWithMatrix({ sku, demandMatrix: matrix, iterations, effectiveLeadTimeDays: m.effectiveLeadTimeDays, extraOrderQty: 0, skipBands: true });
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
  let totalWeight = 0;
  let weightedProbBefore = 0;
  let weightedDaysBefore = 0;
  let expectedLossBeforeInr = 0;
  let atRiskSkuCount = 0;

  for (const sku of input.skus) {
    const metrics = computeInventoryMetrics(sku, input.shocks, input.serviceLevel);
    metricsMap[sku.id] = metrics;
    const { addedDelayDays, effectiveDailyDemand, effectiveDemandStd } = applyShocksToSku(sku, input.shocks);
    const inTransitEtaDays = sku.onOrderEtaDays + addedDelayDays;
    const demandMatrix = generateDemandMatrix(effectiveDailyDemand, effectiveDemandStd, iterations, hashSkuSeed(sku.id, baseSeed));
    const beforeSim = runMonteCarloWithMatrix({ sku, demandMatrix, iterations, effectiveLeadTimeDays: metrics.effectiveLeadTimeDays, inTransitEtaDays, extraOrderQty: 0 });

    if (beforeSim.stockoutProb > 0.05) atRiskSkuCount += 1;
    totalWeight += sku.lineStopCostPerDayInr;
    weightedProbBefore += beforeSim.stockoutProb * sku.lineStopCostPerDayInr;
    weightedDaysBefore += beforeSim.expectedStockoutDays * sku.lineStopCostPerDayInr;
    expectedLossBeforeInr += beforeSim.expectedLossInr;

    skuResults[sku.id] = {
      skuId: sku.id, stockoutProbBefore: beforeSim.stockoutProb, stockoutProbAfter: beforeSim.stockoutProb,
      expectedStockoutDaysBefore: beforeSim.expectedStockoutDays, expectedStockoutDaysAfter: beforeSim.expectedStockoutDays,
      expectedLossBeforeInr: beforeSim.expectedLossInr, expectedLossAfterInr: beforeSim.expectedLossInr,
      bandsBefore: beforeSim.bands, bandsAfter: beforeSim.bands,
    };
    candidates.push(...buildCandidates(sku, metrics, demandMatrix, iterations, inTransitEtaDays, beforeSim.stockoutProb, beforeSim.expectedStockoutDays, beforeSim.expectedLossInr, input));
  }
  return { metricsMap, skuResults, candidates, totalWeight, weightedProbBefore, weightedDaysBefore, expectedLossBeforeInr, atRiskSkuCount };
}

function findBestUpgrade(chosen: Map<string, CandidatePo>, bySku: Map<string, CandidatePo[]>, remainingBudget: number) {
  let best: { cand: CandidatePo; deltaCost: number; roi: number } | null = null;
  for (const [skuId, cur] of chosen.entries()) {
    for (const next of bySku.get(skuId) ?? []) {
      if (next.lossAvoidedInr <= cur.lossAvoidedInr) continue;
      if (next.probAfter > cur.probAfter || next.daysAfter > cur.daysAfter) continue;
      const deltaCost = next.totalCostInr - cur.totalCostInr;
      if (deltaCost > remainingBudget) continue;
      const roi = (next.lossAvoidedInr - cur.lossAvoidedInr) / Math.max(1, deltaCost);
      if (!best || roi > best.roi) best = { cand: next, deltaCost, roi };
    }
  }
  return best;
}

function upgradeChosenPos(chosen: Map<string, CandidatePo>, allCandidates: CandidatePo[], capitalUsedInr: number, budgetInr: number): number {
  const bySku = new Map<string, CandidatePo[]>();
  for (const c of allCandidates) {
    const arr = bySku.get(c.sku.id);
    if (arr) arr.push(c);
    else bySku.set(c.sku.id, [c]);
  }
  let used = capitalUsedInr;
  for (let step = 0; step < allCandidates.length; step++) {
    const best = findBestUpgrade(chosen, bySku, budgetInr - used);
    if (!best) break;
    used += best.deltaCost;
    chosen.set(best.cand.sku.id, best.cand);
  }
  return used;
}

function selectGreedyPos(candidates: CandidatePo[], skuResults: Record<string, SkuSimulation>, budgetInr: number, iterations: number) {
  const sorted = [...candidates].sort((a, b) => b.benefitPerRupee - a.benefitPerRupee);
  const fullChosen = new Map<string, CandidatePo>();
  for (const cand of sorted) { if (!fullChosen.has(cand.sku.id)) fullChosen.set(cand.sku.id, cand); }
  const frontierSteps = Array.from(fullChosen.values()).map((c) => ({
    skuId: c.sku.id, skuName: c.sku.name, totalCostInr: c.totalCostInr, expectedLossAvoidedInr: c.lossAvoidedInr,
  }));
  let capitalUsedInr = 0;
  const chosen = new Map<string, CandidatePo>();

  for (const cand of sorted) {
    if (chosen.has(cand.sku.id) || capitalUsedInr + cand.totalCostInr > budgetInr) continue;
    chosen.set(cand.sku.id, cand);
    capitalUsedInr += cand.totalCostInr;
  }
  capitalUsedInr = upgradeChosenPos(chosen, sorted, capitalUsedInr, budgetInr);

  const recommendations: PoRecommendation[] = Array.from(chosen.values())
    .sort((a, b) => b.benefitPerRupee - a.benefitPerRupee)
    .map((cand) => {
      const withBands = runMonteCarloWithMatrix({
        sku: cand.sku, demandMatrix: cand.demandMatrix, iterations, effectiveLeadTimeDays: cand.etaDays,
        inTransitEtaDays: cand.inTransitEtaDays, extraOrderQty: cand.orderQty,
      });
      skuResults[cand.sku.id] = {
        ...skuResults[cand.sku.id], stockoutProbAfter: cand.probAfter,
        expectedStockoutDaysAfter: cand.daysAfter, expectedLossAfterInr: cand.lossAfterInr, bandsAfter: withBands.bands,
      };
      return {
        skuId: cand.sku.id, skuName: cand.sku.name, supplierId: cand.sku.supplierId, category: cand.sku.category,
        orderQty: cand.orderQty, totalCostInr: cand.totalCostInr, etaDays: cand.etaDays, isExpedited: cand.isExpedited,
        stockoutProbBefore: cand.probBefore, stockoutProbAfter: cand.probAfter,
        expectedStockoutDaysBefore: cand.daysBefore, expectedStockoutDaysAfter: cand.daysAfter,
        expectedLossAvoidedInr: cand.lossAvoidedInr, benefitPerRupee: Number(cand.benefitPerRupee.toFixed(2)),
      };
    });
  return { capitalUsedInr, recommendations, frontierSteps };
}

/** Evaluates all SKUs via seeded CRN Monte Carlo and optimizes PO tiers within budget. */
export function runSimulationAndOptimize(input: OptimizeInput): SimulationSummary {
  const iterations = Math.min(MAX_SIM_ITERATIONS, Math.max(50, input.iterations ?? DEFAULT_SIM_ITERATIONS));
  const baseSeed = input.seed ?? 20261208;
  const budgetInr = Math.max(0, input.budgetInr);
  const baselineNormal = input.shocks.length > 0 ? computeNormalBaseline(input.skus, input.serviceLevel, iterations, baseSeed) : undefined;
  const base = evaluateBaseline(input, iterations, baseSeed);
  const { capitalUsedInr, recommendations, frontierSteps } = selectGreedyPos(base.candidates, base.skuResults, budgetInr, iterations);

  let weightedProbAfter = 0;
  let weightedDaysAfter = 0;
  let expectedLossAfterInr = 0;
  for (const sku of input.skus) {
    const res = base.skuResults[sku.id];
    weightedProbAfter += res.stockoutProbAfter * sku.lineStopCostPerDayInr;
    weightedDaysAfter += (res.expectedStockoutDaysAfter ?? 0) * sku.lineStopCostPerDayInr;
    expectedLossAfterInr += res.expectedLossAfterInr;
  }
  const probReducedCount = recommendations.filter((r) => r.stockoutProbAfter < r.stockoutProbBefore).length;
  const w = base.totalWeight;
  return {
    budgetInr, capitalUsedInr, expeditedEnabled: Boolean(input.allowExpedited), baselineNormal,
    weightedRiskBeforePct: w > 0 ? Number(((base.weightedProbBefore / w) * 100).toFixed(1)) : 0,
    weightedRiskAfterPct: w > 0 ? Number(((weightedProbAfter / w) * 100).toFixed(1)) : 0,
    expectedStockoutDaysBefore: w > 0 ? Number((base.weightedDaysBefore / w).toFixed(1)) : 0,
    expectedStockoutDaysAfter: w > 0 ? Number((weightedDaysAfter / w).toFixed(1)) : 0,
    expectedLossBeforeInr: base.expectedLossBeforeInr, expectedLossAfterInr,
    expectedLossAvoidedInr: Math.max(0, base.expectedLossBeforeInr - expectedLossAfterInr),
    skusProtectedCount: recommendations.length, probReducedCount, atRiskSkuCount: base.atRiskSkuCount,
    simulationIterations: iterations, recommendations, frontierSteps, skuResults: base.skuResults,
    abcXyzMap: classifyAbcXyz(input.skus), metricsMap: base.metricsMap,
  };
}
