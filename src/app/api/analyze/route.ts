import { NextResponse } from "next/server";
import { SKUS } from "@/data/skus";
import { generateTradeoffBrief } from "@/lib/ai/explainer";
import { parseDisruptionMessage } from "@/lib/ai/parser";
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

export async function POST(req: Request) {
  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please retry in a moment." },
      { status: 429, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(req);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }

  const message = typeof body.data.message === "string" ? body.data.message.trim() : "";
  if (!message) {
    return NextResponse.json(
      { error: "Disruption message cannot be empty." },
      { status: 400, headers: NO_STORE }
    );
  }

  const budgetRaw = body.data.budgetInr;
  const budgetInr =
    typeof budgetRaw === "number" && Number.isFinite(budgetRaw)
      ? Math.min(2_000_000, Math.max(0, budgetRaw))
      : 150_000;

  const slRaw = body.data.serviceLevel;
  const serviceLevel: ServiceLevel =
    typeof slRaw === "number" && VALID_SERVICE_LEVELS.has(slRaw)
      ? (slRaw as ServiceLevel)
      : 95;

  const injectionDetected = hasPromptInjection(message);
  const parsed = await parseDisruptionMessage(message);
  const validated = validateProposedShocks(parsed.rawShocks, message);

  if (injectionDetected) {
    validated.auditLog.unshift({
      target: "security-guardrail",
      proposed: "Prompt-injection phrase detected",
      status: "rejected",
      reason: "Suspicious instruction override ignored; only validated entities kept.",
    });
  }

  const simulation = runSimulationAndOptimize({
    skus: SKUS,
    shocks: validated.shocks,
    serviceLevel,
    budgetInr,
  });

  const brief = await generateTradeoffBrief(simulation);
  const payload: AnalyzeResponse = {
    shocks: validated.shocks,
    auditLog: validated.auditLog,
    source: parsed.source,
    fallbackReason: parsed.fallbackReason,
    simulation,
    explanationBullets: brief.bullets,
    explanationSource: brief.source,
  };

  return NextResponse.json(payload, { status: 200, headers: NO_STORE });
}
