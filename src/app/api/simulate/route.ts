import { NextResponse } from "next/server";
import { SKUS } from "@/data/skus";
import { buildTemplateBullets } from "@/lib/ai/template";
import { sanitizeCustomSkus } from "@/lib/engine/csvImport";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import { readBoundedJson } from "@/lib/security/bodyLimit";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { validateStructuredShocks } from "@/lib/security/validator";
import type { ServiceLevel } from "@/lib/types";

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

  const allowExpedited = Boolean(body.data.allowExpedited);
  const iterations = typeof body.data.iterations === "number" ? body.data.iterations : undefined;
  const expeditedEtaDays = typeof body.data.expeditedEtaDays === "number" ? body.data.expeditedEtaDays : undefined;
  const expeditedPremiumPct = typeof body.data.expeditedPremiumPct === "number" ? body.data.expeditedPremiumPct : undefined;
  const activeSkus = sanitizeCustomSkus(body.data.customSkus) ?? SKUS;
  const rawShocks = Array.isArray(body.data.shocks) ? body.data.shocks : [];
  const validated = validateStructuredShocks(rawShocks, activeSkus.map((s) => s.id));
  const simulation = runSimulationAndOptimize({
    skus: activeSkus,
    shocks: validated.shocks,
    serviceLevel,
    budgetInr,
    allowExpedited,
    expeditedEtaDays,
    expeditedPremiumPct,
    iterations,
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
