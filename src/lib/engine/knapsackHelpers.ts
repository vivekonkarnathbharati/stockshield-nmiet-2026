import { SKUS } from "@/data/skus";
import { computeInventoryMetrics } from "@/lib/engine/inventoryMath";
import {
  generateDemandMatrix,
  hashSkuSeed,
  runMonteCarloWithMatrix,
} from "@/lib/engine/monteCarlo";
import type {
  InventoryMetrics, NormalBaseline, ServiceLevel, SkuItem, SupplyShock,
} from "@/lib/types";

const BASELINE_CACHE_MAX = 24;
const normalBaselineCache = new Map<string, NormalBaseline>();

function buildBaselineCacheKey(
  skus: readonly SkuItem[],
  serviceLevel: ServiceLevel,
  iterations: number,
  baseSeed: number
): string {
  const catalogSig =
    skus === SKUS
      ? "default"
      : skus.map((s) => `${s.id}:${s.currentStock}:${s.onOrderQty}:${s.dailyDemandMean}:${s.baseLeadTimeDays}`).join("|");
  return `${serviceLevel}:${iterations}:${baseSeed}:${catalogSig}`;
}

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

export interface CandidatePo {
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

export function buildCandidates(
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

export function computeNormalBaseline(skus: readonly SkuItem[], serviceLevel: ServiceLevel, iterations: number, baseSeed: number): NormalBaseline {
  const key = buildBaselineCacheKey(skus, serviceLevel, iterations, baseSeed);
  const cached = normalBaselineCache.get(key);
  if (cached) return cached;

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
  const result = { weightedRiskPct: weight > 0 ? Number(((weightedProb / weight) * 100).toFixed(1)) : 0, atRiskSkuCount, expectedLossInr };
  if (normalBaselineCache.size >= BASELINE_CACHE_MAX) {
    const oldest = normalBaselineCache.keys().next().value;
    if (oldest) normalBaselineCache.delete(oldest);
  }
  normalBaselineCache.set(key, result);
  return result;
}
