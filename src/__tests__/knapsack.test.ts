import { describe, expect, it } from "vitest";
import { PRESET_SCENARIOS } from "@/data/presets";
import { SKUS } from "@/data/skus";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";

describe("knapsack optimizer", () => {
  it("never exceeds the available working capital budget", () => {
    const preset = PRESET_SCENARIOS[3]; // Working Capital Crunch ₹2L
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

  it("supports expedited 3-day sourcing (+25% cost) when supplier delay exceeds horizon", () => {
    const urgentSkus = SKUS.map((s) => (s.id === "SKU-001" ? { ...s, currentStock: 2000, onOrderQty: 0 } : s));
    const expResult = runSimulationAndOptimize({
      skus: urgentSkus,
      shocks: [{ targetType: "supplier", targetId: "SUP-CHAKAN", delayDays: 28, demandMultiplier: 1, evidenceQuote: "28 days" }],
      serviceLevel: 95,
      budgetInr: 250000,
      allowExpedited: true,
      iterations: 200,
    });

    expect(expResult.expeditedEnabled).toBe(true);
    expect(expResult.capitalUsedInr).toBeLessThanOrEqual(250000);
    expect(expResult.recommendations.some((r) => r.isExpedited && r.etaDays === 3)).toBe(true);
  });

  it("reuses deterministic baselineNormal consistently across budget tiers", () => {
    const shocks = PRESET_SCENARIOS[1].shocks;
    const lowBudget = runSimulationAndOptimize({
      skus: SKUS, shocks, serviceLevel: 95, budgetInr: 100000, iterations: 150,
    });
    const highBudget = runSimulationAndOptimize({
      skus: SKUS, shocks, serviceLevel: 95, budgetInr: 500000, iterations: 150,
    });

    expect(lowBudget.baselineNormal).toEqual(highBudget.baselineNormal);
    expect(lowBudget.abcXyzMap["SKU-001"]).toEqual(highBudget.abcXyzMap["SKU-001"]);
  });

  it("omits bandsAfter on unfunded SKUs and populates it on funded SKUs", () => {
    const result = runSimulationAndOptimize({
      skus: SKUS,
      shocks: PRESET_SCENARIOS[1].shocks,
      serviceLevel: 95,
      budgetInr: 120000,
      iterations: 150,
    });
    const fundedIds = new Set(result.recommendations.map((r) => r.skuId));
    const unfunded = Object.values(result.skuResults).find((r) => !fundedIds.has(r.skuId));
    const funded = result.recommendations[0] ? result.skuResults[result.recommendations[0].skuId] : undefined;

    expect(unfunded?.bandsAfter).toBeUndefined();
    expect(funded?.bandsAfter?.length).toBe(30);
  });

  it("busts evaluateBaseline cache when custom catalog unitCostInr or lineStopCostPerDayInr changes", () => {
    const shocks = PRESET_SCENARIOS[1].shocks;
    const baseCustom = SKUS.slice(0, 3).map((s) => ({ ...s }));
    const costModifiedCustom = baseCustom.map((s) => ({
      ...s,
      unitCostInr: s.unitCostInr * 4,
      lineStopCostPerDayInr: s.lineStopCostPerDayInr * 3,
    }));

    const resA = runSimulationAndOptimize({ skus: baseCustom, shocks, serviceLevel: 95, budgetInr: 200000, iterations: 100 });
    const resB = runSimulationAndOptimize({ skus: costModifiedCustom, shocks, serviceLevel: 95, budgetInr: 200000, iterations: 100 });

    expect(resB.expectedLossBeforeInr).toBeGreaterThan(resA.expectedLossBeforeInr);
  });
});
