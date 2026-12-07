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
      sku,
      demandMatrix: matrixA,
      iterations: 200,
      effectiveLeadTimeDays: 16,
      extraOrderQty: 0,
    });
    const simB = runMonteCarloWithMatrix({
      sku,
      demandMatrix: matrixB,
      iterations: 200,
      effectiveLeadTimeDays: 16,
      extraOrderQty: 0,
    });

    expect(simA.stockoutProb).toBe(simB.stockoutProb);
    expect(simA.expectedLossInr).toBe(simB.expectedLossInr);
    expect(simA.bands).toEqual(simB.bands);
  });

  it("satisfies CRN monotonicity: more starting stock never raises stockout probability", () => {
    const sku = SKUS[0];
    const seed = hashSkuSeed(sku.id, 999);
    const matrix = generateDemandMatrix(sku.dailyDemandMean, sku.dailyDemandStd, 300, seed);

    const lowStock = runMonteCarloWithMatrix({
      sku: { ...sku, currentStock: 1000 },
      demandMatrix: matrix,
      iterations: 300,
      effectiveLeadTimeDays: 16,
      extraOrderQty: 0,
    });
    const highStock = runMonteCarloWithMatrix({
      sku: { ...sku, currentStock: 6000 },
      demandMatrix: matrix,
      iterations: 300,
      effectiveLeadTimeDays: 16,
      extraOrderQty: 0,
    });

    expect(highStock.stockoutProb).toBeLessThanOrEqual(lowStock.stockoutProb);
    expect(highStock.expectedLossInr).toBeLessThanOrEqual(lowStock.expectedLossInr);
  });
});
