import { describe, expect, it } from "vitest";
import { SKUS } from "@/data/skus";
import {
  applyShocksToSku,
  calculateEoq,
  calculateReorderPoint,
  calculateSafetyStock,
  computeInventoryMetrics,
} from "@/lib/engine/inventoryMath";

describe("inventoryMath", () => {
  it("computes EOQ using sqrt(2DS/H)", () => {
    // D = 500 * 365 = 182500, S = 500, H = 40 * 0.2 = 8 -> sqrt(22812500) ≈ 4776.24
    const eoq = calculateEoq(182500, 500, 8);
    expect(eoq).toBeCloseTo(4776.24, 1);
  });

  it("computes Safety Stock using Z * sigma * sqrt(L)", () => {
    // 1.645 * 50 * sqrt(16) = 329
    expect(calculateSafetyStock(1.645, 50, 16)).toBeCloseTo(329, 2);
  });

  it("computes Reorder Point = mu_d * L + SS", () => {
    expect(calculateReorderPoint(500, 16, 329)).toBe(8329);
  });

  it("applies supplier and customer shocks only to matching SKUs", () => {
    const bolt = SKUS[0]; // SUP-CHAKAN, CUST-PUNE-MOTORS
    const bearing = SKUS[8]; // SUP-PCMC

    const shockedBolt = applyShocksToSku(bolt, [
      {
        targetType: "supplier",
        targetId: "SUP-CHAKAN",
        delayDays: 12,
        demandMultiplier: 1.3,
        evidenceQuote: "Chakan",
      },
    ]);
    const shockedBearing = applyShocksToSku(bearing, [
      {
        targetType: "supplier",
        targetId: "SUP-CHAKAN",
        delayDays: 12,
        demandMultiplier: 1.3,
        evidenceQuote: "Chakan",
      },
    ]);

    expect(shockedBolt.effectiveLeadTimeDays).toBe(bolt.baseLeadTimeDays + 12);
    expect(shockedBolt.effectiveDailyDemand).toBeCloseTo(bolt.dailyDemandMean * 1.3);
    expect(shockedBearing.effectiveLeadTimeDays).toBe(bearing.baseLeadTimeDays);
    expect(shockedBearing.effectiveDailyDemand).toBe(bearing.dailyDemandMean);
  });

  it("computes full metrics with daysOfCover", () => {
    const metrics = computeInventoryMetrics(SKUS[0], [], 95);
    expect(metrics.eoq).toBeGreaterThan(4000);
    expect(metrics.daysOfCover).toBe(19);
  });
});
