import type { CustomerId, SkuCategory, SkuItem, SupplierId } from "@/lib/types";

const VALID_CATEGORIES = new Set<SkuCategory>([
  "Fasteners",
  "Bearings",
  "Gaskets",
  "Sensors",
  "Housings",
]);

const VALID_SUPPLIERS = new Set<SupplierId>([
  "SUP-CHAKAN",
  "SUP-PCMC",
  "SUP-TALEGAON",
  "SUP-IMPORT",
]);

export const MAX_CUSTOM_SKUS = 40;
export const MAX_CSV_BYTES = 20_480;

export const SAMPLE_SKU_CSV = [
  "id,name,category,supplierId,unitCostInr,lineStopCostPerDayInr,dailyDemandMean,dailyDemandStd,baseLeadTimeDays,currentStock",
  "SKU-101,Caliper Pin M10,Fasteners,SUP-CHAKAN,42,950000,450,50,4,3200",
  "SKU-102,Hub Bearing 6205,Bearings,SUP-PCMC,820,700000,35,6,5,320",
  "SKU-103,Manifold Gasket,Gaskets,SUP-TALEGAON,68,520000,190,25,3,1800",
  "SKU-104,ABS Wheel Sensor,Sensors,SUP-IMPORT,1400,880000,20,5,8,210",
].join("\n");

function toNum(raw: string, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function parseCsvLine(line: string): string[] {
  return line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
}

/** Parses and validates user-uploaded SKU CSV text (max 20 KB, max 40 SKUs). */
export function parseAndValidateSkuCsv(
  csvText: string
): { ok: true; skus: SkuItem[] } | { ok: false; error: string } {
  if (new Blob([csvText]).size > MAX_CSV_BYTES) {
    return { ok: false, error: "CSV file exceeds 20 KB limit." };
  }
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { ok: false, error: "CSV must include a header row and at least 1 SKU row." };
  }

  const rows = lines.slice(1, MAX_CUSTOM_SKUS + 1);
  const skus: SkuItem[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const cols = parseCsvLine(rows[i]);
    if (cols.length < 10) {
      return { ok: false, error: `Row ${i + 2} has fewer than 10 required columns.` };
    }
    const id = cols[0] || `CUSTOM-${i + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const category = VALID_CATEGORIES.has(cols[2] as SkuCategory)
      ? (cols[2] as SkuCategory)
      : "Fasteners";
    const supplierId = VALID_SUPPLIERS.has(cols[3] as SupplierId)
      ? (cols[3] as SupplierId)
      : "SUP-CHAKAN";

    skus.push({
      id,
      name: (cols[1] || `Custom Part ${i + 1}`).slice(0, 60),
      category,
      supplierId,
      isImported: supplierId === "SUP-IMPORT",
      customerIds: ["CUST-PUNE-MOTORS"] as readonly CustomerId[],
      unitCostInr: toNum(cols[4], 100, 1, 500_000),
      holdingCostPct: 0.2,
      orderCostInr: 500,
      lineStopCostPerDayInr: toNum(cols[5], 300_000, 1_000, 10_000_000),
      dailyDemandMean: toNum(cols[6], 50, 1, 50_000),
      dailyDemandStd: toNum(cols[7], 8, 0, 20_000),
      baseLeadTimeDays: Math.round(toNum(cols[8], 4, 1, 60)),
      currentStock: Math.round(toNum(cols[9], 500, 0, 1_000_000)),
      onOrderQty: 0,
      onOrderEtaDays: 0,
    });
  }

  return skus.length > 0 ? { ok: true, skus } : { ok: false, error: "No valid SKU rows found." };
}

/** Validates structured customSkus sent to /api/simulate (capped at 40). */
export function sanitizeCustomSkus(raw: unknown): SkuItem[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: SkuItem[] = [];
  for (const item of raw.slice(0, MAX_CUSTOM_SKUS)) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    if (typeof r.id !== "string" || typeof r.name !== "string") continue;
    out.push({
      id: r.id.slice(0, 32),
      name: r.name.slice(0, 60),
      category: VALID_CATEGORIES.has(r.category as SkuCategory) ? (r.category as SkuCategory) : "Fasteners",
      supplierId: VALID_SUPPLIERS.has(r.supplierId as SupplierId) ? (r.supplierId as SupplierId) : "SUP-CHAKAN",
      isImported: Boolean(r.isImported),
      customerIds: ["CUST-PUNE-MOTORS"],
      unitCostInr: toNum(String(r.unitCostInr), 100, 1, 500_000),
      holdingCostPct: 0.2,
      orderCostInr: 500,
      lineStopCostPerDayInr: toNum(String(r.lineStopCostPerDayInr), 300_000, 1_000, 10_000_000),
      dailyDemandMean: toNum(String(r.dailyDemandMean), 50, 1, 50_000),
      dailyDemandStd: toNum(String(r.dailyDemandStd), 8, 0, 20_000),
      baseLeadTimeDays: Math.round(toNum(String(r.baseLeadTimeDays), 4, 1, 60)),
      currentStock: Math.round(toNum(String(r.currentStock), 500, 0, 1_000_000)),
      onOrderQty: 0,
      onOrderEtaDays: 0,
    });
  }
  return out.length > 0 ? out : null;
}
