import { NextResponse } from "next/server";
import { SKUS } from "@/data/skus";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import { readBoundedJson } from "@/lib/security/bodyLimit";
import { validateProposedShocks } from "@/lib/security/validator";
import type { ServiceLevel } from "@/lib/types";

const VALID_SERVICE_LEVELS = new Set<number>([90, 95, 99]);

export async function POST(req: Request) {
  const body = await readBoundedJson(req);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: { "Cache-Control": "no-store" } }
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

  const rawShocks = Array.isArray(body.data.shocks) ? body.data.shocks : [];
  const syntheticSource = rawShocks
    .map((s) => (s && typeof s === "object" ? String((s as Record<string, unknown>).evidenceQuote ?? "") : ""))
    .join(" ");

  const validated = validateProposedShocks(rawShocks, syntheticSource);
  const simulation = runSimulationAndOptimize({
    skus: SKUS,
    shocks: validated.shocks,
    serviceLevel,
    budgetInr,
  });

  return NextResponse.json(
    { simulation, auditLog: validated.auditLog },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
