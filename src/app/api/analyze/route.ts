import { NextResponse } from "next/server";
import { SKUS } from "@/data/skus";
import { generateTradeoffBrief } from "@/lib/ai/explainer";
import { buildTemplateBullets } from "@/lib/ai/template";
import { parseDisruptionMessage } from "@/lib/ai/parser";
import { sanitizeCustomSkus } from "@/lib/engine/csvImport";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import { readBoundedJson } from "@/lib/security/bodyLimit";
import { checkRateLimit } from "@/lib/security/rateLimit";
import {
  hasPromptInjection,
  validateProposedShocks,
} from "@/lib/security/validator";
import type { AnalyzeResponse, ServiceLevel } from "@/lib/types";

const VALID_SERVICE_LEVELS = new Set<number>([90, 95, 99]);
const NO_STORE = { "Cache-Control": "no-store" };

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd ? fwd.split(",")[0].trim() : "local";
}

function extractSimParams(data: Record<string, unknown>) {
  const budgetRaw = data.budgetInr;
  const budgetInr =
    typeof budgetRaw === "number" && Number.isFinite(budgetRaw)
      ? Math.min(2_000_000, Math.max(0, budgetRaw))
      : 150_000;
  const slRaw = data.serviceLevel;
  const serviceLevel: ServiceLevel =
    typeof slRaw === "number" && VALID_SERVICE_LEVELS.has(slRaw) ? (slRaw as ServiceLevel) : 95;
  const allowExpedited = Boolean(data.allowExpedited);
  const iterations = typeof data.iterations === "number" ? data.iterations : undefined;
  const expeditedEtaDays = typeof data.expeditedEtaDays === "number" ? data.expeditedEtaDays : undefined;
  const expeditedPremiumPct = typeof data.expeditedPremiumPct === "number" ? data.expeditedPremiumPct : undefined;
  const activeSkus = sanitizeCustomSkus(data.customSkus) ?? SKUS;
  return { budgetInr, serviceLevel, allowExpedited, expeditedEtaDays, expeditedPremiumPct, iterations, activeSkus };
}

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
  if (hasPromptInjection(message)) {
    return NextResponse.json({ error: "Suspicious instructions detected. Please submit a clean disruption message." }, { status: 400, headers: NO_STORE });
  }

  const { budgetInr, serviceLevel, allowExpedited, expeditedEtaDays, expeditedPremiumPct, iterations, activeSkus } = extractSimParams(body.data);
  const parsed = await parseDisruptionMessage(message);
  const validated = validateProposedShocks(parsed.rawShocks, message, activeSkus.map((s) => s.id));
  const simulation = runSimulationAndOptimize({
    skus: activeSkus, shocks: validated.shocks, serviceLevel, budgetInr,
    allowExpedited, expeditedEtaDays, expeditedPremiumPct, iterations,
  });
  const brief = parsed.source === "gemini"
    ? await generateTradeoffBrief(simulation)
    : { bullets: buildTemplateBullets(simulation), source: "template" as const };

  const payload: AnalyzeResponse = {
    shocks: validated.shocks, auditLog: validated.auditLog, source: parsed.source, fallbackReason: parsed.fallbackReason,
    simulation, explanationBullets: brief.bullets, explanationSource: brief.source,
  };
  return NextResponse.json(payload, { status: 200, headers: NO_STORE });
}
