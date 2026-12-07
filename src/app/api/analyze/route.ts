import { NextResponse } from "next/server";
import { generateTradeoffBrief } from "@/lib/ai/explainer";
import { parseDisruptionMessage, parseWithDeterministicFallback } from "@/lib/ai/parser";
import { buildTemplateBullets } from "@/lib/ai/template";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import { readBoundedJson } from "@/lib/security/bodyLimit";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { extractSimParams, getClientIp, NO_STORE } from "@/lib/security/simParams";
import { hasPromptInjection, validateProposedShocks } from "@/lib/security/validator";
import type { AnalyzeResponse } from "@/lib/types";

export const maxDuration = 30;
const MAX_MESSAGE_CHARS = 6_000;

export async function POST(req: Request) {
  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json({ error: "Rate limit exceeded. Please retry in a moment." }, { status: 429, headers: NO_STORE });
  }
  const body = await readBoundedJson(req);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const message = typeof body.data.message === "string" ? body.data.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "Disruption message cannot be empty." }, { status: 400, headers: NO_STORE });
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return NextResponse.json({ error: `Disruption message exceeds ${MAX_MESSAGE_CHARS.toLocaleString("en-IN")} character limit.` }, { status: 400, headers: NO_STORE });
  }
  if (hasPromptInjection(message)) {
    return NextResponse.json({ error: "Suspicious instructions detected. Please submit a clean disruption message." }, { status: 400, headers: NO_STORE });
  }

  const p = extractSimParams(body.data);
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
  const simulation = runSimulationAndOptimize({
    skus: p.activeSkus, shocks: validated.shocks, serviceLevel: p.serviceLevel, budgetInr: p.budgetInr,
    allowExpedited: p.allowExpedited, expeditedEtaDays: p.expeditedEtaDays, expeditedPremiumPct: p.expeditedPremiumPct, iterations: p.iterations,
  });
  const brief = source === "gemini" ? await generateTradeoffBrief(simulation) : { bullets: buildTemplateBullets(simulation), source: "template" as const };
  const payload: AnalyzeResponse = { shocks: validated.shocks, auditLog, source, fallbackReason, simulation, explanationBullets: brief.bullets, explanationSource: brief.source };
  return NextResponse.json(payload, { status: 200, headers: NO_STORE });
}
