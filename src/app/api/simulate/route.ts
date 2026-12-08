import { NextResponse } from "next/server";
import { buildTemplateBullets } from "@/lib/ai/template";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import { buildOptimizeInput, extractSimParams, guardJsonPost, NO_STORE } from "@/lib/security/simParams";
import { validateStructuredShocks } from "@/lib/security/validator";

export async function POST(req: Request) {
  const guarded = await guardJsonPost(req);
  if (!guarded.ok) return guarded.response;

  const p = extractSimParams(guarded.data);
  const rawShocks = Array.isArray(guarded.data.shocks) ? guarded.data.shocks : [];
  const validated = validateStructuredShocks(rawShocks, p.activeSkus.map((s) => s.id));
  const simulation = runSimulationAndOptimize(buildOptimizeInput(p, validated.shocks));

  return NextResponse.json(
    {
      simulation,
      auditLog: validated.auditLog,
      explanationBullets: buildTemplateBullets(simulation),
    },
    { status: 200, headers: NO_STORE }
  );
}
