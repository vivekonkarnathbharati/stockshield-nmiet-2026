import { NextResponse } from "next/server";
import { buildTemplateBullets } from "@/lib/ai/template";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import { readBoundedJson } from "@/lib/security/bodyLimit";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { extractSimParams, getClientIp, NO_STORE } from "@/lib/security/simParams";
import { validateStructuredShocks } from "@/lib/security/validator";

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

  const p = extractSimParams(body.data);
  const rawShocks = Array.isArray(body.data.shocks) ? body.data.shocks : [];
  const validated = validateStructuredShocks(rawShocks, p.activeSkus.map((s) => s.id));
  const simulation = runSimulationAndOptimize({
    skus: p.activeSkus,
    shocks: validated.shocks,
    serviceLevel: p.serviceLevel,
    budgetInr: p.budgetInr,
    allowExpedited: p.allowExpedited,
    expeditedEtaDays: p.expeditedEtaDays,
    expeditedPremiumPct: p.expeditedPremiumPct,
    iterations: p.iterations,
  });

  return NextResponse.json(
    {
      simulation,
      auditLog: validated.auditLog,
      explanationBullets: buildTemplateBullets(simulation),
    },
    { status: 200, headers: NO_STORE }
  );
}
