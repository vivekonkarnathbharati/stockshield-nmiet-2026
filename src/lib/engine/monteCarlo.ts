import type { DailyBand, SkuItem } from "@/lib/types";

export const DEFAULT_SIM_ITERATIONS = 500;
export const MAX_SIM_ITERATIONS = 1000;
export const HORIZON_DAYS = 30;

/** Deterministic seeded PRNG (Mulberry32). */
export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSkuSeed(skuId: string, baseSeed: number): number {
  let hash = baseSeed >>> 0;
  for (let i = 0; i < skuId.length; i++) {
    hash = Math.imul(hash ^ skuId.charCodeAt(i), 16777619) >>> 0;
  }
  return hash;
}

function sampleNormalNonNegative(
  rng: () => number,
  mean: number,
  std: number
): number {
  const u1 = Math.max(1e-9, rng());
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.max(0, mean + std * z);
}

/** Pre-generates Common Random Numbers demand paths for a SKU. */
export function generateDemandMatrix(
  mean: number,
  std: number,
  iterations: number,
  seed: number
): Float64Array {
  const rng = createMulberry32(seed);
  const matrix = new Float64Array(iterations * HORIZON_DAYS);
  for (let i = 0; i < matrix.length; i++) {
    matrix[i] = sampleNormalNonNegative(rng, mean, std);
  }
  return matrix;
}

function percentile(sorted: Float64Array, p: number): number {
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((sorted.length - 1) * p))
  );
  return Math.round(sorted[idx]);
}

export interface MonteCarloInput {
  sku: SkuItem;
  demandMatrix: Float64Array;
  iterations: number;
  effectiveLeadTimeDays: number;
  inTransitEtaDays?: number;
  extraOrderQty: number;
  skipBands?: boolean;
}

export interface MonteCarloOutput {
  stockoutProb: number;
  expectedStockoutDays: number;
  expectedLossInr: number;
  bands: DailyBand[];
}

/**
 * Simulates 30-day stock trajectories using shared CRN demand paths.
 * Higher starting stock or extraOrderQty monotonically reduces or holds stockout risk.
 */
export function runMonteCarloWithMatrix(input: MonteCarloInput): MonteCarloOutput {
  const { sku, demandMatrix, iterations, effectiveLeadTimeDays, extraOrderQty, skipBands } = input;
  const onOrderEta = input.inTransitEtaDays ?? sku.onOrderEtaDays;
  const dailySnapshots: Float64Array[] | null = skipBands
    ? null
    : Array.from({ length: HORIZON_DAYS }, () => new Float64Array(iterations));
  let stockoutRuns = 0;
  let totalStockoutDays = 0;

  for (let run = 0; run < iterations; run++) {
    let stock = sku.currentStock;
    let hadStockout = false;
    const offset = run * HORIZON_DAYS;

    for (let day = 0; day < HORIZON_DAYS; day++) {
      const dayNumber = day + 1;
      if (sku.onOrderQty > 0 && onOrderEta <= HORIZON_DAYS && dayNumber === onOrderEta) {
        stock += sku.onOrderQty;
      }
      if (extraOrderQty > 0 && effectiveLeadTimeDays <= HORIZON_DAYS && dayNumber === effectiveLeadTimeDays) {
        stock += extraOrderQty;
      }
      stock -= demandMatrix[offset + day];
      if (stock < 0) {
        hadStockout = true;
        totalStockoutDays += 1;
        stock = 0;
      }
      if (dailySnapshots) dailySnapshots[day][run] = stock;
    }

    if (hadStockout) stockoutRuns += 1;
  }

  const bands: DailyBand[] = dailySnapshots
    ? dailySnapshots.map((arr, idx) => {
        const sorted = Float64Array.from(arr).sort();
        return { day: idx + 1, p10: percentile(sorted, 0.1), p50: percentile(sorted, 0.5), p90: percentile(sorted, 0.9) };
      })
    : [];

  const stockoutProb = Number((stockoutRuns / iterations).toFixed(4));
  const expectedStockoutDays = Number((totalStockoutDays / iterations).toFixed(1));
  const expectedLossInr = Math.round((totalStockoutDays / iterations) * sku.lineStopCostPerDayInr);

  return { stockoutProb, expectedStockoutDays, expectedLossInr, bands };
}
