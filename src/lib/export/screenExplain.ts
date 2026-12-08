import { buildCustomerRow, CUSTOMER_IDS } from "@/lib/engine/continuity";
import { computeBudgetFrontier } from "@/lib/engine/frontier";
import { formatSpokenInr, formatSpokenNumber, replaceAsciiDigitsForSpeech } from "@/lib/export/indicNumbers";
import { formatPhoneticInr, formatPhoneticNumber, replaceDigitsPhonetic } from "@/lib/export/indicPhonetics";
import { fmtInr, roundTo } from "@/lib/format";
import type { AuditEntry, ServiceLevel, SimulationSummary, SkuItem, SupplyShock, VoiceLang } from "@/lib/types";

export type ExplainWorkspaceTab = "simulator" | "matrix" | "catalog";

export interface ExplainScreenInput {
  presetLabel: string;
  activeTab: ExplainWorkspaceTab;
  selectedSkuId: string;
  serviceLevel: ServiceLevel;
  budgetInr: number;
  shocks: readonly SupplyShock[];
  skus: readonly SkuItem[];
  simulation: SimulationSummary;
  source: "gemini" | "fallback" | "preset";
  auditLog: readonly AuditEntry[];
}

export interface ExplainSection {
  title: string;
  bullets: string[];
}

export interface ScreenExplanation {
  headline: string;
  sections: ExplainSection[];
  spokenSummary: string;
  spokenSummaries: Record<VoiceLang, string>;
  spokenPhonetics: Record<VoiceLang, string>;
}

const TAB_DESCRIPTIONS: Record<ExplainWorkspaceTab, string> = {
  simulator: "Disruption & Order Plan (Fan Chart, Guardrail Audit, Continuity, Frontier, and PO Plan)",
  matrix: "Portfolio & ABC-XYZ Matrix (3x3 value-vs-volatility segmentation across active SKUs)",
  catalog: "SKU Catalog & Exposure (full part table, CSV import, and line-stop cost exposure)",
};

function buildTabAndSkuSection(input: ExplainScreenInput): ExplainSection {
  const { activeTab, skus, selectedSkuId, simulation } = input;
  const sku = skus.find((s) => s.id === selectedSkuId) ?? skus[0];
  const sim = sku ? simulation.skuResults[sku.id] : undefined;
  const metrics = sku ? simulation.metricsMap[sku.id] : undefined;
  const cls = sku ? simulation.abcXyzMap[sku.id]?.combined : undefined;

  const bullets = [`Current View: ${TAB_DESCRIPTIONS[activeTab]}`];
  if (sku && sim && metrics) {
    const beforePct = Math.round(sim.stockoutProbBefore * 100);
    const afterPct = Math.round(sim.stockoutProbAfter * 100);
    bullets.push(
      `Inspected SKU: ${sku.id} (${sku.name}) · Class ${cls ?? "N/A"} · On-hand ${sku.currentStock} units (${roundTo(metrics.daysOfCover, 1)}d cover at ${roundTo(metrics.effectiveDailyDemand, 1)}/day).`,
      `SKU Risk & Policy: 30d stockout probability moves ${beforePct}% -> ${afterPct}% · EOQ ${metrics.eoq}, Safety Stock ${metrics.safetyStock}, ROP ${metrics.reorderPoint} (effective lead time ${metrics.effectiveLeadTimeDays}d).`
    );
  }
  return { title: "1. What You Are Viewing", bullets };
}

function buildDisruptionSection(input: ExplainScreenInput): ExplainSection {
  const { presetLabel, shocks, source, auditLog } = input;
  const accepted = auditLog.filter((e) => e.status === "accepted").length;
  const clamped = auditLog.filter((e) => e.status === "clamped").length;
  const rejected = auditLog.filter((e) => e.status === "rejected").length;

  const shockSummary =
    shocks.length > 0
      ? shocks.map((s) => `${s.targetId} (+${s.delayDays}d delay, ${roundTo(s.demandMultiplier, 2)}x demand)`).join("; ")
      : "No active shock applied (running steady-state baseline parameters).";

  const engineLabel =
    source === "gemini"
      ? "Gemini LLM + Deterministic Validator"
      : source === "preset"
        ? "Pre-validated Judge Mode Preset"
        : "Deterministic Regex Fallback + Validator";

  return {
    title: "2. Active Disruption & AI Guardrails",
    bullets: [
      `Scenario: ${presetLabel} · Parser engine: ${engineLabel}.`,
      `Validated Shocks (${shocks.length}): ${shockSummary}`,
      `Audit Trail: ${accepted} accepted, ${clamped} clamped, ${rejected} rejected checks logged under "AI Proposes, App Decides".`,
    ],
  };
}

function buildImpactSection(input: ExplainScreenInput): ExplainSection {
  const { simulation, budgetInr, serviceLevel, skus } = input;
  const frontier = computeBudgetFrontier(simulation, skus);
  const roi = simulation.capitalUsedInr > 0
    ? roundTo(simulation.expectedLossAvoidedInr / simulation.capitalUsedInr, 1)
    : 0;

  const bullets = [
    `Portfolio Stockout Risk: ${simulation.weightedRiskBeforePct}% -> ${simulation.weightedRiskAfterPct}% across ${simulation.atRiskSkuCount} disrupted SKU(s) (${simulation.simulationIterations} seeded CRN runs, ${serviceLevel}% service target).`,
    `Financial Impact: ${fmtInr(simulation.expectedLossAvoidedInr)} modeled 30d line-stop exposure avoided (${fmtInr(simulation.expectedLossBeforeInr)} -> ${fmtInr(simulation.expectedLossAfterInr)}).`,
    `Capital Allocation: Deploying ${fmtInr(simulation.capitalUsedInr)} of ${fmtInr(budgetInr)} budget (${roi}x avoided-proxy return; ${simulation.skusProtectedCount} SKUs funded).`,
  ];

  if (frontier.steps.length > 0) {
    const gap = budgetInr - frontier.sweetSpotBudgetInr;
    const position = Math.abs(gap) <= 25_000
      ? "currently near the Pareto Sweet Spot"
      : gap < 0
        ? `${fmtInr(Math.abs(gap))} below the Pareto Sweet Spot (${fmtInr(frontier.sweetSpotBudgetInr)})`
        : `${fmtInr(gap)} above the Pareto Sweet Spot (${fmtInr(frontier.sweetSpotBudgetInr)})`;
    bullets.push(`Efficiency Frontier: Your budget is ${position}; ${frontier.unfundedAtRiskCount} unfunded SKU(s) remain above 20% stockout risk.`);
  }
  return { title: "3. Risk Reduction & Budget Efficiency", bullets };
}

function buildCustomerAndPoSections(input: ExplainScreenInput): ExplainSection[] {
  const { skus, simulation } = input;
  const customerBullets = CUSTOMER_IDS.map((id) => {
    const row = buildCustomerRow(id, skus, simulation);
    return `${row.status}: ${row.callout}`;
  });

  const poBullets =
    simulation.recommendations.length > 0
      ? simulation.recommendations.slice(0, 3).map((rec, idx) => {
          const before = Math.round(rec.stockoutProbBefore * 100);
          const after = Math.round(rec.stockoutProbAfter * 100);
          return `#${idx + 1} ${rec.skuId} (${rec.skuName}) — Order ${rec.orderQty.toLocaleString("en-IN")} units for ${fmtInr(rec.totalCostInr)}, ETA ${rec.etaDays}d (${rec.isExpedited ? "Expedited" : "Standard"}), risk ${before}% -> ${after}%, saves ${fmtInr(rec.expectedLossAvoidedInr)}.`;
        })
      : ["No emergency Purchase Orders required within current horizon and budget constraints."];

  return [
    { title: "4. Customer Line Continuity (30-Day Horizon)", bullets: customerBullets },
    { title: "5. Top Recommended Purchase Orders", bullets: poBullets },
  ];
}

function buildIndicNarration(input: ExplainScreenInput, lang: "hi-IN" | "mr-IN"): string {
  const { simulation, presetLabel, shocks, budgetInr } = input;
  const label = replaceAsciiDigitsForSpeech(presetLabel, lang);
  const shockCount = formatSpokenNumber(shocks.length, lang);
  const runs = formatSpokenNumber(simulation.simulationIterations, lang);
  const days = formatSpokenNumber(30, lang);
  const before = formatSpokenNumber(simulation.weightedRiskBeforePct, lang);
  const after = formatSpokenNumber(simulation.weightedRiskAfterPct, lang);
  const used = formatSpokenInr(simulation.capitalUsedInr, lang);
  const budget = formatSpokenInr(budgetInr, lang);
  const avoided = formatSpokenInr(simulation.expectedLossAvoidedInr, lang);
  const topPo = simulation.recommendations[0];

  if (lang === "hi-IN") {
    const poPart = topPo
      ? `सबसे ज़रूरी परचेज़ ऑर्डर ${replaceAsciiDigitsForSpeech(topPo.skuName, lang)} का है, जिसकी लागत ${formatSpokenInr(topPo.totalCostInr, lang)} है और यह स्टॉकआउट जोखिम को ${formatSpokenNumber(Math.round(topPo.stockoutProbBefore * 100), lang)} प्रतिशत से घटाकर ${formatSpokenNumber(Math.round(topPo.stockoutProbAfter * 100), lang)} प्रतिशत कर देता है।`
      : "अभी किसी आपातकालीन परचेज़ ऑर्डर की आवश्यकता नहीं है।";
    return `आप अभी ${label} परिदृश्य देख रहे हैं, जिसमें ${shockCount} सत्यापित सप्लाई शॉक सक्रिय हैं। ${runs} मोंटे कार्लो सिमुलेशन में ${days} दिनों का स्टॉकआउट जोखिम ${before} प्रतिशत से घटकर ${after} प्रतिशत हो जाता है। ${budget} के बजट में से ${used} खर्च करने पर लगभग ${avoided} का संभावित नुकसान बचता है। ${poPart}`;
  }

  const poPart = topPo
    ? `सर्वात महत्त्वाची परचेस ऑर्डर ${replaceAsciiDigitsForSpeech(topPo.skuName, lang)} साठी ${formatSpokenInr(topPo.totalCostInr, lang)} इतकी आहे, ज्यामुळे स्टॉकआउट धोका ${formatSpokenNumber(Math.round(topPo.stockoutProbBefore * 100), lang)} टक्क्यांवरून ${formatSpokenNumber(Math.round(topPo.stockoutProbAfter * 100), lang)} टक्क्यांपर्यंत कमी होतो.`
    : "सध्या कोणत्याही तात्काळ परचेस ऑर्डरची आवश्यकता नाही.";
  return `आपण सध्या ${label} परिस्थिती पाहत आहात, ज्यामध्ये ${shockCount} प्रमाणित सप्लाय शॉक्स सक्रिय आहेत. ${runs} मॉन्टे कार्लो सिम्युलेशनमध्ये ${days} दिवसांचा स्टॉकआउट धोका ${before} टक्क्यांवरून ${after} टक्क्यांपर्यंत खाली येतो. ${budget} बजेटमधून ${used} वापरून अंदाजे ${avoided} इतका संभाव्य तोटा वाचवता येतो. ${poPart}`;
}

function buildPhoneticNarration(input: ExplainScreenInput, lang: "hi-IN" | "mr-IN"): string {
  const { simulation, presetLabel, shocks, budgetInr } = input;
  const label = replaceDigitsPhonetic(presetLabel, lang);
  const shockCount = formatPhoneticNumber(shocks.length, lang);
  const runs = formatPhoneticNumber(simulation.simulationIterations, lang);
  const days = formatPhoneticNumber(30, lang);
  const before = formatPhoneticNumber(simulation.weightedRiskBeforePct, lang);
  const after = formatPhoneticNumber(simulation.weightedRiskAfterPct, lang);
  const used = formatPhoneticInr(simulation.capitalUsedInr, lang);
  const budget = formatPhoneticInr(budgetInr, lang);
  const avoided = formatPhoneticInr(simulation.expectedLossAvoidedInr, lang);
  const topPo = simulation.recommendations[0];

  if (lang === "hi-IN") {
    const poPart = topPo
      ? `Sabse zaroori purchase order ${replaceDigitsPhonetic(topPo.skuName, lang)} ka hai, jiski laagat ${formatPhoneticInr(topPo.totalCostInr, lang)} hai aur yeh stockout risk ko ${formatPhoneticNumber(Math.round(topPo.stockoutProbBefore * 100), lang)} pratishat se ghatakar ${formatPhoneticNumber(Math.round(topPo.stockoutProbAfter * 100), lang)} pratishat kar deta hai.`
      : "Abhi kisi emergency purchase order ki zaroorat nahi hai.";
    return `Aap abhi ${label} scenario dekh rahe hain, jisme ${shockCount} supply shocks active hain. ${runs} Monte Carlo runs mein ${days} dinon ka stockout risk ${before} pratishat se ghatkar ${after} pratishat ho jaata hai. ${budget} ke budget mein se ${used} kharch karke lagbhag ${avoided} ka nuksaan bachta hai. ${poPart}`;
  }

  const poPart = topPo
    ? `Sarvaat mahattvachi purchase order ${replaceDigitsPhonetic(topPo.skuName, lang)} saathi ${formatPhoneticInr(topPo.totalCostInr, lang)} itki aahe, jyamule stockout dhoka ${formatPhoneticNumber(Math.round(topPo.stockoutProbBefore * 100), lang)} takkyavarun ${formatPhoneticNumber(Math.round(topPo.stockoutProbAfter * 100), lang)} takkyaparyant kami hoto.`
    : "Sadhya konatyahi emergency purchase orderchi garaj naahi.";
  return `Aapan sadhya ${label} scenario pahat aahat, jyamadhye ${shockCount} supply shocks active aahet. ${runs} Monte Carlo runs madhye ${days} divsaancha stockout dhoka ${before} takkyavarun ${after} takkyaparyant khaali yeto. ${budget} budget madhun ${used} vaaprun andaaje ${avoided} itka sambhavya tota vaachavta yeto. ${poPart}`;
}

function buildSpokenSummaries(input: ExplainScreenInput): {
  spokenSummaries: Record<VoiceLang, string>;
  spokenPhonetics: Record<VoiceLang, string>;
} {
  const { simulation, presetLabel, shocks, budgetInr } = input;
  const topPo = simulation.recommendations[0];
  const enPo = topPo
    ? `Top priority purchase order is ${topPo.skuName} for ${fmtInr(topPo.totalCostInr)}, cutting its stockout risk from ${Math.round(topPo.stockoutProbBefore * 100)} percent to ${Math.round(topPo.stockoutProbAfter * 100)} percent.`
    : "No emergency purchase orders are needed right now.";
  const enText = `You are viewing ${presetLabel} with ${shocks.length} validated disruption shock${shocks.length === 1 ? "" : "s"}. Across ${simulation.simulationIterations} Monte Carlo runs, weighted 30-day stockout risk moves from ${simulation.weightedRiskBeforePct} percent to ${simulation.weightedRiskAfterPct} percent. Deploying ${fmtInr(simulation.capitalUsedInr)} of your ${fmtInr(budgetInr)} budget avoids ${fmtInr(simulation.expectedLossAvoidedInr)} in modeled line-stop exposure. ${enPo}`;

  return {
    spokenSummaries: { "en-IN": enText, "hi-IN": buildIndicNarration(input, "hi-IN"), "mr-IN": buildIndicNarration(input, "mr-IN") },
    spokenPhonetics: { "en-IN": enText, "hi-IN": buildPhoneticNarration(input, "hi-IN"), "mr-IN": buildPhoneticNarration(input, "mr-IN") },
  };
}

/** Builds a detailed, deterministic explanation of everything currently visible in StockShield. */
export function buildScreenExplanation(input: ExplainScreenInput): ScreenExplanation {
  const { simulation, presetLabel } = input;
  const headline = `${presetLabel}: Weighted 30-day stockout risk drops ${simulation.weightedRiskBeforePct}% -> ${simulation.weightedRiskAfterPct}%, avoiding ${fmtInr(simulation.expectedLossAvoidedInr)} with ${fmtInr(simulation.capitalUsedInr)} across ${simulation.recommendations.length} PO(s).`;

  const sections = [
    buildTabAndSkuSection(input),
    buildDisruptionSection(input),
    buildImpactSection(input),
    ...buildCustomerAndPoSections(input),
  ];

  const { spokenSummaries, spokenPhonetics } = buildSpokenSummaries(input);
  return { headline, sections, spokenSummary: spokenSummaries["en-IN"], spokenSummaries, spokenPhonetics };
}
