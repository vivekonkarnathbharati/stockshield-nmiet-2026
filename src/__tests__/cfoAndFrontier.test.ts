import { describe, expect, it } from "vitest";
import { PRESET_SCENARIOS } from "@/data/presets";
import { SKUS } from "@/data/skus";
import { computeBudgetFrontier } from "@/lib/engine/frontier";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import { buildCfoBrief } from "@/lib/export/cfoBrief";
import { validateProposedShocks } from "@/lib/security/validator";

describe("cfoBrief, budget frontier, and dirty-input guardrails", () => {
  it("builds a deterministic CFO brief and handles zero recommendations", () => {
    const emptySim = runSimulationAndOptimize({
      skus: SKUS,
      shocks: PRESET_SCENARIOS[1].shocks,
      serviceLevel: 95,
      budgetInr: 0,
      iterations: 100,
    });
    expect(buildCfoBrief(emptySim)).toBe(
      "No emergency PO spend required under current parameters."
    );

    const activeSim = runSimulationAndOptimize({
      skus: SKUS,
      shocks: PRESET_SCENARIOS[1].shocks,
      serviceLevel: 95,
      budgetInr: 350000,
      iterations: 100,
    });
    const brief = buildCfoBrief(activeSim);
    expect(brief).toContain("CFO PO APPROVAL BRIEF");
    expect(brief).toContain("Proposed Spend:");
    expect(brief).toContain("Modeled 30d Exposure Avoided:");
    expect(brief).toContain("Unfunded Residual Risk:");
  });

  it("computes normalized frontier knee safely including 1-step and 0-avoided edge cases", () => {
    const sim = runSimulationAndOptimize({
      skus: SKUS,
      shocks: PRESET_SCENARIOS[1].shocks,
      serviceLevel: 95,
      budgetInr: 450000,
      iterations: 100,
    });
    const frontier = computeBudgetFrontier(sim, SKUS);
    expect(frontier.steps.length).toBeGreaterThanOrEqual(1);
    expect(frontier.kneeIndex).toBeGreaterThanOrEqual(0);
    expect(frontier.sweetSpotBudgetInr).toBeGreaterThanOrEqual(50000);

    const oneStepZeroAvoided = {
      ...sim,
      frontierSteps: undefined,
      recommendations: [{ ...sim.recommendations[0], expectedLossAvoidedInr: 0 }],
    };
    const edge = computeBudgetFrontier(oneStepZeroAvoided, SKUS);
    expect(edge.steps).toHaveLength(1);
    expect(edge.kneeIndex).toBe(0);
    expect(edge.steps[0].normAvoided).toBe(0);
    expect(Number.isNaN(edge.steps[0].marginalGain)).toBe(false);
  });

  it("clamps 400-day shock to 90 days and rejects unknown SUP-MARS / SKU-999", () => {
    const dirtyMsg =
      "Chakan Foundry delayed 400 days due to strike, and SUP-MARS shipment delayed 20 days for SKU-999.";
    const res = validateProposedShocks(
      [
        {
          targetType: "supplier",
          targetId: "SUP-CHAKAN",
          delayDays: 400,
          demandMultiplier: 1,
          evidenceQuote: "Chakan Foundry delayed 400 days",
        },
        {
          targetType: "supplier",
          targetId: "SUP-MARS",
          delayDays: 20,
          demandMultiplier: 1,
          evidenceQuote: "SUP-MARS shipment delayed 20 days",
        },
        {
          targetType: "sku",
          targetId: "SKU-999",
          delayDays: 20,
          demandMultiplier: 1,
          evidenceQuote: "SKU-999",
        },
      ],
      dirtyMsg
    );

    expect(res.shocks).toHaveLength(1);
    expect(res.shocks[0].delayDays).toBe(90);
    expect(res.rejectedCount).toBe(2);
    expect(res.auditLog.some((e) => e.status === "clamped")).toBe(true);
    expect(res.auditLog.filter((e) => e.status === "rejected")).toHaveLength(2);
  });
});
