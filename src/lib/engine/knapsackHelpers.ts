import { SKUS } from "@/data/skus";
import { computeInventoryMetrics } from "@/lib/engine/inventoryMath";
import {
  generateDemandMatrix,
  hashSkuSeed,
  runMonteCarloWithMatrix,
} from "@/lib/engine/monteCarlo";
import { roundTo } from "@/lib/format";
import type {
  InventoryMetrics, NormalBaseline, ServiceLevel, SkuItem, SupplyShock,
} from "@/lib/types";

const BASELINE_CACHE_MAX = 24;
const normalBaselineCache = new Map<string, NormalBaseline>();

export function getCatalogSignature(skus: readonly SkuItem[]): string {
  if (skus === SKUS) return "default";
  return skus
    .map(
      (s) =>
        `${s.id}:${s.supplierId}:${s.category}:${s.isImported ? 1 : 0}:${s.unitCostInr}:${s.holdingCostPct}:${s.orderCostInr}:${s.lineStopCostPerDayInr}:${s.dailyDemandMean}:${s.dailyDemandStd}:${s.baseLeadTimeDays}:${s.currentStock}:${s.onOrderQty}:${s.onOrderEtaDays}:${s.customerIds.join(",")}`
    )
    .join("|");
}

function buildBaselineCacheKey(
  skus: readonly SkuItem[],
  serviceLevel: ServiceLevel,
  iterations: number,
  baseSeed: number
): string {
  return `${serviceLevel}:${iterations}:${baseSeed}:${getCatalogSignature(skus)}`;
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

interface TierContext {
  sku: SkuItem;
  demandMatrix: Float64Array;
  iterations: number;
  inTransitEtaDays: number;
  probBefore: number;
  daysBefore: number;
  lossBeforeInr: number;
}

interface TierSpec {
  etaDays: number;
  orderQty: number;
  costMult: number;
  isExpedited: boolean;
}

export interface BuildCandidatesInput extends TierContext {
  metrics: InventoryMetrics;
  input: OptimizeInput;
}

function evalTier(ctx: TierContext, spec: TierSpec): CandidatePo | null {
  const totalCostInr = Math.round(spec.orderQty * ctx.sku.unitCostInr * spec.costMult);
  if (totalCostInr <= 0) return null;
  const afterSim = runMonteCarloWithMatrix({
    sku: ctx.sku,
    demandMatrix: ctx.demandMatrix,
    iterations: ctx.iterations,
    effectiveLeadTimeDays: spec.etaDays,
    inTransitEtaDays: ctx.inTransitEtaDays,
    extraOrderQty: spec.orderQty,
    skipBands: true,
  });
  const lossAvoidedInr = Math.max(0, ctx.lossBeforeInr - afterSim.expectedLossInr);
  if (lossAvoidedInr <= 0) return null;
  return {
    sku: ctx.sku,
    demandMatrix: ctx.demandMatrix,
    inTransitEtaDays: ctx.inTransitEtaDays,
    etaDays: spec.etaDays,
    isExpedited: spec.isExpedited,
    orderQty: spec.orderQty,
    totalCostInr,
    probBefore: ctx.probBefore,
    probAfter: afterSim.stockoutProb,
    daysBefore: ctx.daysBefore,
    daysAfter: afterSim.expectedStockoutDays,
    lossAfterInr: afterSim.expectedLossInr,
    lossAvoidedInr,
    benefitPerRupee: lossAvoidedInr / totalCostInr,
  };
}

export function buildCandidates(params: BuildCandidatesInput): CandidatePo[] {
  const { sku, metrics, probBefore, input } = params;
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

  for (const orderQty of tiers) {
    const c = evalTier(params, { etaDays: metrics.effectiveLeadTimeDays, orderQty, costMult: 1, isExpedited: false });
    if (c) list.push(c);
  }
  const expEta = Math.min(5, Math.max(2, Math.round(input.expeditedEtaDays ?? 3)));
  const expMult = 1 + Math.min(40, Math.max(15, input.expeditedPremiumPct ?? 25)) / 100;
  if (input.allowExpedited && metrics.effectiveLeadTimeDays > expEta) {
    for (const orderQty of [threeDay, sevenDay, halfEoq]) {
      const c = evalTier(params, { etaDays: expEta, orderQty, costMult: expMult, isExpedited: true });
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
  const result = { weightedRiskPct: weight > 0 ? roundTo((weightedProb / weight) * 100, 1) : 0, atRiskSkuCount, expectedLossInr };
  if (normalBaselineCache.size >= BASELINE_CACHE_MAX) {
    const oldest = normalBaselineCache.keys().next().value;
    if (oldest) normalBaselineCache.delete(oldest);
  }
  normalBaselineCache.set(key, result);
  return result;
}
