"use client";

import type { DailyBand, InventoryMetrics, PoRecommendation, SkuItem, SkuSimulation } from "@/lib/types";

interface FanChartProps {
  skus: readonly SkuItem[];
  selectedSkuId: string;
  onSelectSku: (skuId: string) => void;
  skuResult: SkuSimulation;
  metrics: InventoryMetrics;
  recommendation?: PoRecommendation;
}

function buildPolyline(bands: DailyBand[], key: "p10" | "p50" | "p90", maxVal: number, w: number, h: number): string {
  return bands
    .map((b, idx) => {
      const x = 52 + (idx / Math.max(1, bands.length - 1)) * (w - 64);
      const y = h - 24 - (b[key] / maxVal) * (h - 40);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function buildBandPolygon(bands: DailyBand[], maxVal: number, w: number, h: number): string {
  const top = bands.map((b, idx) => {
    const x = 52 + (idx / Math.max(1, bands.length - 1)) * (w - 64);
    const y = h - 24 - (b.p90 / maxVal) * (h - 40);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const bottom = [...bands].reverse().map((b, revIdx) => {
    const idx = bands.length - 1 - revIdx;
    const x = 52 + (idx / Math.max(1, bands.length - 1)) * (w - 64);
    const y = h - 24 - (b.p10 / maxVal) * (h - 40);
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
              <tr key={b.day} className="border-b border-slate-100 font-mono">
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

function FanChartSvg({
  selectedSkuId, skuResult, safetyStock, etaDay,
}: {
  selectedSkuId: string; skuResult: SkuSimulation; safetyStock: number; etaDay?: number;
}) {
  const w = 580;
  const h = 220;
  const maxVal = Math.max(...skuResult.bandsBefore.map((b) => b.p90), ...skuResult.bandsAfter.map((b) => b.p90), safetyStock, 10);
  const ssY = h - 24 - (safetyStock / maxVal) * (h - 40);
  const etaX = etaDay && etaDay <= 30 ? 52 + ((etaDay - 1) / 29) * (w - 64) : null;

  return (
    <figure className="mt-3">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-56 w-full rounded-lg border border-slate-100 bg-slate-50" role="img" aria-label={`30-day stock fan chart for ${selectedSkuId}`}>
        <defs>
          <pattern id="danger-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(244,63,94,0.22)" strokeWidth="3" />
          </pattern>
        </defs>
        <line x1="52" y1="18" x2={w - 12} y2="18" stroke="var(--chart-grid)" strokeWidth="1" />
        <line x1="52" y1={(h - 10) / 2} x2={w - 12} y2={(h - 10) / 2} stroke="var(--chart-grid)" strokeWidth="1" />
        <line x1="52" y1={h - 24} x2={w - 12} y2={h - 24} stroke="var(--chart-grid)" strokeWidth="1" />
        <text x="6" y="20" fontSize="11" fill="var(--chart-axis)">{maxVal.toLocaleString("en-IN")}</text>
        <text x="6" y={(h - 8) / 2} fontSize="11" fill="var(--chart-axis)">{Math.round(maxVal / 2).toLocaleString("en-IN")}</text>
        <text x="6" y={h - 22} fontSize="11" fill="var(--chart-axis)">0</text>
        <rect x="52" y={ssY} width={w - 64} height={Math.max(0, h - 24 - ssY)} fill="url(#danger-hatch)" />
        <line x1="52" y1={ssY} x2={w - 12} y2={ssY} stroke="var(--chart-safety)" strokeDasharray="4 3" strokeWidth="1" />
        <text x="56" y={Math.max(14, ssY - 4)} fontSize="11" fill="var(--chart-safety)">Safety stock ({safetyStock})</text>
        {etaX !== null && (
          <>
            <line x1={etaX} y1="12" x2={etaX} y2={h - 24} stroke="var(--chart-eta)" strokeDasharray="3 3" strokeWidth="1.5" />
            <text x={Math.min(w - 115, etaX + 4)} y="22" fontSize="11" fontWeight="bold" fill="var(--chart-eta)">PO arrives (Day {etaDay})</text>
          </>
        )}
        <polygon points={buildBandPolygon(skuResult.bandsAfter, maxVal, w, h)} fill="var(--chart-with-po-band)" />
        <polyline fill="none" stroke="var(--chart-without-po)" strokeWidth="2" strokeDasharray="5 3" points={buildPolyline(skuResult.bandsBefore, "p50", maxVal, w, h)} />
        <polyline fill="none" stroke="var(--chart-with-po)" strokeWidth="2.5" points={buildPolyline(skuResult.bandsAfter, "p50", maxVal, w, h)} />
        <text x="52" y={h - 6} fontSize="11" fill="var(--chart-axis)">Day 1</text>
        <text x={w - 46} y={h - 6} fontSize="11" fill="var(--chart-axis)">Day 30</text>
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
        <span><strong style={{ color: "var(--chart-with-po)" }}>Solid Line:</strong> With PO (P50 + P10–P90 band)</span>
        <span><strong style={{ color: "var(--chart-without-po)" }}>Dashed Line:</strong> Without PO (P50)</span>
        <span><strong>Hatched Area:</strong> Below safety stock</span>
      </figcaption>
    </figure>
  );
}

export function FanChart({ skus, selectedSkuId, onSelectSku, skuResult, metrics, recommendation }: FanChartProps) {
  const firstZeroBefore = skuResult.bandsBefore.find((b) => b.p50 <= 0)?.day;

  return (
    <section aria-label="30-Day Monte Carlo Inventory Fan Chart" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">30-Day Monte Carlo Trajectory (P10–P90)</h2>
          <p className="text-xs text-slate-600">
            EOQ: {metrics.eoq} | Safety Stock: {metrics.safetyStock} | ROP: {metrics.reorderPoint} | Cover: {metrics.daysOfCover}d
            {firstZeroBefore ? ` · Median stockout: Day ${firstZeroBefore} without PO` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="sku-select" className="text-xs font-semibold text-slate-700">Inspect SKU:</label>
          <select id="sku-select" value={selectedSkuId} onChange={(e) => onSelectSku(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900">
            {skus.map((sku) => (<option key={sku.id} value={sku.id}>{sku.id} — {sku.name}</option>))}
          </select>
        </div>
      </div>
      <FanChartSvg selectedSkuId={selectedSkuId} skuResult={skuResult} safetyStock={metrics.safetyStock} etaDay={recommendation?.etaDays} />
      <FanChartTable skuResult={skuResult} />
    </section>
  );
}
