import { SKUS } from "@/data/skus";
import { roundTo } from "@/lib/format";
import type { AbcXyzClass, SkuItem } from "@/lib/types";

function getXyzClass(cv: number): "X" | "Y" | "Z" {
  if (cv < 0.15) return "X";
  if (cv <= 0.3) return "Y";
  return "Z";
}

function getAbcClass(cumulativeShare: number): "A" | "B" | "C" {
  if (cumulativeShare <= 0.7) return "A";
  if (cumulativeShare <= 0.9) return "B";
  return "C";
}

/**
 * Classifies SKUs along annual consumption value (ABC) and demand CV (XYZ).
 */
export function classifyAbcXyz(
  skus: readonly SkuItem[]
): Record<string, AbcXyzClass> {
  const enriched = skus.map((sku) => {
    const annualValueInr = sku.dailyDemandMean * 365 * sku.unitCostInr;
    const cv =
      sku.dailyDemandMean > 0 ? sku.dailyDemandStd / sku.dailyDemandMean : 0;
    return { id: sku.id, annualValueInr, cv };
  });

  const totalValue = enriched.reduce((sum, item) => sum + item.annualValueInr, 0);
  const sorted = [...enriched].sort((a, b) => b.annualValueInr - a.annualValueInr);

  const result: Record<string, AbcXyzClass> = {};
  let running = 0;

  for (const item of sorted) {
    const share = totalValue > 0 ? running / totalValue : 0;
    running += item.annualValueInr;
    const abc = getAbcClass(share);
    const xyz = getXyzClass(item.cv);
    result[item.id] = {
      abc,
      xyz,
      combined: `${abc}${xyz}`,
      annualValueInr: Math.round(item.annualValueInr),
      cv: roundTo(item.cv, 3),
    };
  }

  return result;
}

export const PRECOMPUTED_ABC_XYZ: Record<string, AbcXyzClass> =
  classifyAbcXyz(SKUS);
