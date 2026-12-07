import { describe, expect, it } from "vitest";
import { PRESET_SCENARIOS } from "@/data/presets";
import { SKUS } from "@/data/skus";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";

describe("knapsack optimizer", () => {
  it("never exceeds the available working capital budget", () => {
    const preset = PRESET_SCENARIOS[3]; // Working Capital Crunch ₹90k
    const result = runSimulationAndOptimize({
      skus: SKUS,
      shocks: preset.shocks,
      serviceLevel: preset.serviceLevel,
      budgetInr: preset.budgetInr,
      iterations: 200,
    });

    expect(result.capitalUsedInr).toBeLessThanOrEqual(preset.budgetInr);
    const summed = result.recommendations.reduce((s, r) => s + r.totalCostInr, 0);
    expect(summed).toBe(result.capitalUsedInr);
  });

  it("reduces or maintains criticality-weighted risk and expected loss", () => {
    const preset = PRESET_SCENARIOS[1]; // Festive OEM Surge
    const result = runSimulationAndOptimize({
      skus: SKUS,
      shocks: preset.shocks,
      serviceLevel: 95,
      budgetInr: 150000,
      iterations: 200,
    });

    expect(result.weightedRiskAfterPct).toBeLessThanOrEqual(
      result.weightedRiskBeforePct
    );
    expect(result.expectedLossAfterInr).toBeLessThanOrEqual(
      result.expectedLossBeforeInr
    );
    expect(result.recommendations.length).toBeGreaterThan(0);
  });
});
