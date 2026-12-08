import { NextResponse } from "next/server";
import { generateTradeoffBrief } from "@/lib/ai/explainer";
import { parseDisruptionMessage, parseWithDeterministicFallback } from "@/lib/ai/parser";
import { buildTemplateBullets } from "@/lib/ai/template";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import { MAX_MESSAGE_CHARS } from "@/lib/constants";
import { buildOptimizeInput, extractSimParams, guardJsonPost, jsonError, NO_STORE } from "@/lib/security/simParams";
import { hasPromptInjection, validateProposedShocks } from "@/lib/security/validator";
import type { AnalyzeResponse } from "@/lib/types";

export const maxDuration = 30;

export async function POST(req: Request) {
  const guarded = await guardJsonPost(req);
  if (!guarded.ok) return guarded.response;
  const message = typeof guarded.data.message === "string" ? guarded.data.message.trim() : "";
  if (!message) return jsonError("Disruption message cannot be empty.", 400);
  if (message.length > MAX_MESSAGE_CHARS) {
    return jsonError(`Disruption message exceeds ${MAX_MESSAGE_CHARS.toLocaleString("en-IN")} character limit.`, 400);
  }
  if (hasPromptInjection(message)) {
    return jsonError("Suspicious instructions detected. Please submit a clean disruption message.", 400);
  }

  const p = extractSimParams(guarded.data);
  const skuIds = p.activeSkus.map((s) => s.id);
  const parsed = await parseDisruptionMessage(message);
  let validated = validateProposedShocks(parsed.rawShocks, message, skuIds);
  let source = parsed.source;
  let fallbackReason = parsed.fallbackReason;

  if (validated.shocks.length === 0 && parsed.source === "gemini") {
    const fb = validateProposedShocks(parseWithDeterministicFallback(message), message, skuIds);
    if (fb.shocks.length > 0) {
      validated = fb;
      source = "fallback";
      fallbackReason = "Gemini yielded 0 valid shocks — deterministic fallback used";
    }
  }
  const auditLog = validated.auditLog.length > 0 ? validated.auditLog : [{ target: "SYSTEM", proposed: "none", status: "rejected" as const, reason: "No actionable disruption matched." }];
  const simulation = runSimulationAndOptimize(buildOptimizeInput(p, validated.shocks));
  const brief = source === "gemini" ? await generateTradeoffBrief(simulation) : { bullets: buildTemplateBullets(simulation), source: "template" as const };
  const payload: AnalyzeResponse = { shocks: validated.shocks, auditLog, source, fallbackReason, simulation, explanationBullets: brief.bullets, explanationSource: brief.source };
  return NextResponse.json(payload, { status: 200, headers: NO_STORE });
}
