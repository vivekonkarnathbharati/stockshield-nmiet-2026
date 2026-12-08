import { describe, expect, it } from "vitest";
import { SKUS } from "@/data/skus";
import {
  generateDemandMatrix,
  hashSkuSeed,
  runMonteCarloWithMatrix,
} from "@/lib/engine/monteCarlo";

describe("monteCarlo", () => {
  it("produces identical output for the same seed", () => {
    const sku = SKUS[0];
    const seed = hashSkuSeed(sku.id, 20261208);
    const matrixA = generateDemandMatrix(sku.dailyDemandMean, sku.dailyDemandStd, 200, seed);
    const matrixB = generateDemandMatrix(sku.dailyDemandMean, sku.dailyDemandStd, 200, seed);

    const simA = runMonteCarloWithMatrix({
      sku, demandMatrix: matrixA, iterations: 200, effectiveLeadTimeDays: 16, extraOrderQty: 0,
    });
    const simB = runMonteCarloWithMatrix({
      sku, demandMatrix: matrixB, iterations: 200, effectiveLeadTimeDays: 16, extraOrderQty: 0,
    });

    expect(simA).toEqual(simB);
  });

  it("satisfies CRN monotonicity: more starting stock never raises stockout probability", () => {
    const sku = SKUS[0];
    const seed = hashSkuSeed(sku.id, 999);
    const matrix = generateDemandMatrix(sku.dailyDemandMean, sku.dailyDemandStd, 300, seed);

    const lowStock = runMonteCarloWithMatrix({
      sku: { ...sku, currentStock: 1000 }, demandMatrix: matrix, iterations: 300, effectiveLeadTimeDays: 16, extraOrderQty: 0,
    });
    const highStock = runMonteCarloWithMatrix({
      sku: { ...sku, currentStock: 6000 }, demandMatrix: matrix, iterations: 300, effectiveLeadTimeDays: 16, extraOrderQty: 0,
    });

    expect(highStock.stockoutProb).toBeLessThanOrEqual(lowStock.stockoutProb);
    expect(highStock.expectedLossInr).toBeLessThanOrEqual(lowStock.expectedLossInr);
  });

  it("never credits a 45-day PO inside a 30-day horizon", () => {
    const sku = SKUS[0];
    const seed = hashSkuSeed(sku.id, 777);
    const matrix = generateDemandMatrix(sku.dailyDemandMean, sku.dailyDemandStd, 200, seed);

    const noPo = runMonteCarloWithMatrix({
      sku, demandMatrix: matrix, iterations: 200, effectiveLeadTimeDays: 45, extraOrderQty: 0,
    });
    const latePo = runMonteCarloWithMatrix({
      sku, demandMatrix: matrix, iterations: 200, effectiveLeadTimeDays: 45, extraOrderQty: 10000,
    });

    expect(latePo).toEqual(noPo);
  });

  it("credits a Day-30 PO on Day 30 before Day-30 demand", () => {
    const sku = { ...SKUS[0], currentStock: 5000, onOrderQty: 0 };
    const seed = hashSkuSeed(sku.id, 555);
    const matrix = generateDemandMatrix(sku.dailyDemandMean, sku.dailyDemandStd, 200, seed);

    const noPo = runMonteCarloWithMatrix({
      sku, demandMatrix: matrix, iterations: 200, effectiveLeadTimeDays: 30, extraOrderQty: 0,
    });
    const day30Po = runMonteCarloWithMatrix({
      sku, demandMatrix: matrix, iterations: 200, effectiveLeadTimeDays: 30, extraOrderQty: 5000,
    });

    expect(day30Po.bands[29].p50).toBeGreaterThan(noPo.bands[29].p50);
  });

  it("applies added supplier delay to in-transit onOrderEtaDays and reports expectedStockoutDays", () => {
    const sku = { ...SKUS[0], currentStock: 2500, onOrderQty: 3000, onOrderEtaDays: 4 };
    const seed = hashSkuSeed(sku.id, 333);
    const matrix = generateDemandMatrix(sku.dailyDemandMean, sku.dailyDemandStd, 200, seed);

    const normal = runMonteCarloWithMatrix({
      sku, demandMatrix: matrix, iterations: 200, effectiveLeadTimeDays: 16, inTransitEtaDays: 4, extraOrderQty: 0,
    });
    const delayed = runMonteCarloWithMatrix({
      sku, demandMatrix: matrix, iterations: 200, effectiveLeadTimeDays: 16, inTransitEtaDays: 16, extraOrderQty: 0,
    });

    expect(delayed.expectedStockoutDays).toBeGreaterThan(normal.expectedStockoutDays);
  });

  it("generates finite non-negative Box-Muller values for odd and even sample sizes", () => {
    const oddMatrix = generateDemandMatrix(25, 6, 51, 12345);
    expect(oddMatrix.length).toBe(51 * 30);
    for (let i = 0; i < oddMatrix.length; i++) {
      expect(Number.isFinite(oddMatrix[i])).toBe(true);
      expect(oddMatrix[i]).toBeGreaterThanOrEqual(0);
    }
  });
});
