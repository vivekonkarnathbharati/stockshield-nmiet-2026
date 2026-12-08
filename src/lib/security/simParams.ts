import { SKUS } from "@/data/skus";
import { sanitizeCustomSkus } from "@/lib/engine/csvImport";
import type { ServiceLevel, SkuItem } from "@/lib/types";

export const VALID_SERVICE_LEVELS = new Set<number>([90, 95, 99]);
export const NO_STORE = { "Cache-Control": "no-store" };

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd ? fwd.split(",")[0].trim() : "local";
}

export interface ExtractedSimParams {
  budgetInr: number;
  serviceLevel: ServiceLevel;
  allowExpedited: boolean;
  expeditedEtaDays?: number;
  expeditedPremiumPct?: number;
  iterations?: number;
  activeSkus: readonly SkuItem[];
}

export function extractSimParams(data: Record<string, unknown>): ExtractedSimParams {
  const budgetRaw = data.budgetInr;
  const budgetInr =
    typeof budgetRaw === "number" && Number.isFinite(budgetRaw)
      ? Math.min(2_000_000, Math.max(0, budgetRaw))
      : 150_000;
  const slRaw = data.serviceLevel;
  const serviceLevel: ServiceLevel =
    typeof slRaw === "number" && VALID_SERVICE_LEVELS.has(slRaw) ? (slRaw as ServiceLevel) : 95;
  const allowExpedited = Boolean(data.allowExpedited);
  const iterations = typeof data.iterations === "number" && Number.isFinite(data.iterations) ? data.iterations : undefined;
  const expeditedEtaDays = typeof data.expeditedEtaDays === "number" && Number.isFinite(data.expeditedEtaDays) ? data.expeditedEtaDays : undefined;
  const expeditedPremiumPct = typeof data.expeditedPremiumPct === "number" && Number.isFinite(data.expeditedPremiumPct) ? data.expeditedPremiumPct : undefined;
  const activeSkus = sanitizeCustomSkus(data.customSkus) ?? SKUS;
  return { budgetInr, serviceLevel, allowExpedited, expeditedEtaDays, expeditedPremiumPct, iterations, activeSkus };
}
