"use client";

import type { DailyBand, InventoryMetrics, SkuItem, SkuSimulation } from "@/lib/types";

interface FanChartProps {
  skus: readonly SkuItem[];
  selectedSkuId: string;
  onSelectSku: (skuId: string) => void;
  skuResult: SkuSimulation;
  metrics: InventoryMetrics;
}

function buildPolyline(bands: DailyBand[], key: "p10" | "p50" | "p90", maxVal: number, w: number, h: number): string {
  return bands
    .map((b, idx) => {
      const x = 36 + (idx / Math.max(1, bands.length - 1)) * (w - 48);
      const y = h - 22 - (b[key] / maxVal) * (h - 36);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function buildBandPolygon(bands: DailyBand[], maxVal: number, w: number, h: number): string {
  const top = bands.map((b, idx) => {
    const x = 36 + (idx / Math.max(1, bands.length - 1)) * (w - 48);
    const y = h - 22 - (b.p90 / maxVal) * (h - 36);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const bottom = [...bands].reverse().map((b, revIdx) => {
    const idx = bands.length - 1 - revIdx;
    const x = 36 + (idx / Math.max(1, bands.length - 1)) * (w - 48);
    const y = h - 22 - (b.p10 / maxVal) * (h - 36);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return [...top, ...bottom].join(" ");
}

function FanChartTable({ skuResult }: { skuResult: SkuSimulation }) {
  const checkpoints = [0, 9, 19, 29];
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-xs text-slate-700" aria-label="Fan chart percentile summary">
        <thead className="border-b border-slate-200 text-slate-500">
          <tr>
            <th className="py-1 pr-2">Day</th>
            <th className="py-1 pr-2">Without PO (P10 / P50 / P90)</th>
            <th className="py-1">With PO (P10 / P50 / P90)</th>
          </tr>
        </thead>
        <tbody>
          {checkpoints.map((idx) => {
            const b = skuResult.bandsBefore[idx];
            const a = skuResult.bandsAfter[idx];
            if (!b || !a) return null;
            return (
              <tr key={b.day} className="border-b border-slate-100">
                <td className="py-1 pr-2 font-semibold">Day {b.day}</td>
                <td className="py-1 pr-2">{b.p10} / {b.p50} / {b.p90}</td>
                <td className="py-1 font-medium text-indigo-900">{a.p10} / {a.p50} / {a.p90}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function FanChart({ skus, selectedSkuId, onSelectSku, skuResult, metrics }: FanChartProps) {
  const w = 560;
  const h = 210;
  const maxVal = Math.max(
    ...skuResult.bandsBefore.map((b) => b.p90),
    ...skuResult.bandsAfter.map((b) => b.p90),
    metrics.safetyStock,
    10
  );
  const ssY = h - 22 - (metrics.safetyStock / maxVal) * (h - 36);

  return (
    <section aria-label="30-Day Monte Carlo Inventory Fan Chart" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">30-Day Monte Carlo Trajectory (P10–P90)</h2>
          <p className="text-xs text-slate-600">
            EOQ: {metrics.eoq} | Safety Stock: {metrics.safetyStock} | ROP: {metrics.reorderPoint} | Cover: {metrics.daysOfCover}d
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="sku-select" className="text-xs font-semibold text-slate-700">Inspect SKU:</label>
          <select
            id="sku-select"
            value={selectedSkuId}
            onChange={(e) => onSelectSku(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
          >
            {skus.map((sku) => (
              <option key={sku.id} value={sku.id}>{sku.id} — {sku.name}</option>
            ))}
          </select>
        </div>
      </div>

      <figure className="mt-3">
        <svg viewBox={`0 0 ${w} ${h}`} className="h-52 w-full rounded-lg border border-slate-100 bg-slate-50" role="img" aria-label={`30-day stock fan chart for ${selectedSkuId}`}>
          <defs>
            <pattern id="danger-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#fecdd3" strokeWidth="3" />
            </pattern>
          </defs>
          <rect x="36" y={ssY} width={w - 48} height={Math.max(0, h - 22 - ssY)} fill="url(#danger-hatch)" />
          <line x1="36" y1={ssY} x2={w - 12} y2={ssY} stroke="#be123c" strokeDasharray="4 3" strokeWidth="1" />
          <text x="40" y={Math.max(12, ssY - 4)} fontSize="9" fill="#9f1239">Safety Stock Zone ({metrics.safetyStock} units)</text>
          <polygon points={buildBandPolygon(skuResult.bandsAfter, maxVal, w, h)} fill="rgba(79, 70, 229, 0.16)" />
          <polyline fill="none" stroke="#be123c" strokeWidth="2" strokeDasharray="5 3" points={buildPolyline(skuResult.bandsBefore, "p50", maxVal, w, h)} />
          <polyline fill="none" stroke="#4f46e5" strokeWidth="2.5" points={buildPolyline(skuResult.bandsAfter, "p50", maxVal, w, h)} />
          <text x="36" y={h - 6} fontSize="9" fill="#475569">Day 1</text>
          <text x={w - 42} y={h - 6} fontSize="9" fill="#475569">Day 30</text>
        </svg>
        <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
          <span><strong className="text-[#4f46e5]">Solid Indigo:</strong> With PO (P50 + P10–P90 band)</span>
          <span><strong className="text-rose-700">Dashed Rose:</strong> Without PO (P50)</span>
          <span><strong>Hatched Area:</strong> Below Safety Stock</span>
        </figcaption>
      </figure>
      <FanChartTable skuResult={skuResult} />
    </section>
  );
}
