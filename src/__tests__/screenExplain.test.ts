import { describe, expect, it } from "vitest";
import { PRESET_SCENARIOS } from "@/data/presets";
import { SKUS } from "@/data/skus";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import { formatSpokenInr, formatSpokenNumber, integerToIndicWords } from "@/lib/export/indicNumbers";
import { formatPhoneticInr, formatPhoneticNumber, integerToPhoneticWords } from "@/lib/export/indicPhonetics";
import { buildScreenExplanation } from "@/lib/export/screenExplain";

describe("indicNumbers & indicPhonetics", () => {
  it("converts integers, decimals, and INR amounts into Marathi and Hindi words and phonetics", () => {
    expect(integerToIndicWords(500, "mr-IN")).toBe("पाचशे");
    expect(integerToIndicWords(30, "mr-IN")).toBe("तीस");
    expect(formatSpokenInr(350000, "mr-IN")).toBe("तीन लाख पन्नास हजार रुपये");
    expect(formatSpokenNumber(14.5, "mr-IN")).toBe("चौदा दशांश पाच");

    expect(integerToIndicWords(500, "hi-IN")).toBe("पांच सौ");
    expect(formatSpokenInr(350000, "hi-IN")).toBe("तीन लाख पचास हजार रुपये");
    expect(formatSpokenNumber(14.5, "hi-IN")).toBe("चौदह दशमलव पांच");

    expect(integerToPhoneticWords(500, "mr-IN")).toBe("paach-she");
    expect(formatPhoneticInr(350000, "mr-IN")).toBe("teen laakh pannaas hazaar rupaye");
    expect(formatPhoneticNumber(14.5, "mr-IN")).toBe("chauda point paach");
    expect(formatPhoneticInr(350000, "hi-IN")).toBe("teen laakh pachaas hazaar rupaye");
  });
});

describe("buildScreenExplanation", () => {
  it("explains an active disruption preset with 5 sections and digit-free EN/HI/MR spoken summaries", () => {
    const preset = PRESET_SCENARIOS[1];
    const sim = runSimulationAndOptimize({
      skus: SKUS,
      shocks: preset.shocks,
      serviceLevel: preset.serviceLevel,
      budgetInr: preset.budgetInr,
    });

    const res = buildScreenExplanation({
      presetLabel: preset.label,
      activeTab: "simulator",
      selectedSkuId: SKUS[0].id,
      serviceLevel: preset.serviceLevel,
      budgetInr: preset.budgetInr,
      shocks: preset.shocks,
      skus: SKUS,
      simulation: sim,
      source: "gemini",
      auditLog: [
        { target: "SUP-CHAKAN", proposed: "+10d delay", status: "accepted", reason: "Verified quote" },
      ],
    });

    expect(res.headline).toContain(preset.label);
    expect(res.sections).toHaveLength(5);
    expect(res.sections[0].bullets[0]).toContain("Disruption & Order Plan");
    expect(res.sections[1].bullets[0]).toContain("Gemini LLM");
    expect(res.sections[2].bullets.some((b) => b.includes("Efficiency Frontier"))).toBe(true);
    expect(res.sections[3].bullets).toHaveLength(3);
    expect(res.spokenSummary).toContain(preset.label);
    expect(res.spokenSummary).toContain(`${sim.simulationIterations} Monte Carlo runs`);
    expect(res.spokenSummaries["hi-IN"]).toContain("मोंटे कार्लो");
    expect(res.spokenSummaries["hi-IN"]).not.toMatch(/[0-9]/);
    expect(res.spokenSummaries["mr-IN"]).toContain("मॉन्टे कार्लो");
    expect(res.spokenSummaries["mr-IN"]).not.toMatch(/[0-9]/);
    expect(res.spokenPhonetics["hi-IN"]).toContain("rupaye");
    expect(res.spokenPhonetics["hi-IN"]).not.toMatch(/[0-9]/);
    expect(res.spokenPhonetics["mr-IN"]).toContain("rupaye");
    expect(res.spokenPhonetics["mr-IN"]).not.toMatch(/[0-9]/);
  });

  it("handles steady-state zero-shock runs cleanly", () => {
    const sim = runSimulationAndOptimize({
      skus: SKUS,
      shocks: [],
      serviceLevel: 95,
      budgetInr: 0,
    });

    const res = buildScreenExplanation({
      presetLabel: "Steady State",
      activeTab: "matrix",
      selectedSkuId: SKUS[0].id,
      serviceLevel: 95,
      budgetInr: 0,
      shocks: [],
      skus: SKUS,
      simulation: sim,
      source: "fallback",
      auditLog: [],
    });

    expect(res.sections[0].bullets[0]).toContain("ABC-XYZ Matrix");
    expect(res.sections[1].bullets[1]).toContain("No active shock applied");
    expect(res.sections[4].bullets[0]).toContain("No emergency Purchase Orders");
  });
});
