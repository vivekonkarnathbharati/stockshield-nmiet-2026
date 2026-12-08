"use client";

import { memo, useMemo, useState } from "react";
import type { DailyBand, InventoryMetrics, PoRecommendation, SkuItem, SkuSimulation } from "@/lib/types";

interface FanChartProps {
  skus: readonly SkuItem[];
  selectedSkuId: string;
  onSelectSku: (skuId: string) => void;
  skuResult: SkuSimulation;
  metrics: InventoryMetrics;
  recommendation?: PoRecommendation;
}

const W = 580;
const H = 220;
const PAD_L = 52;
const PAD_R = 12;
const PAD_T = 16;
const PAD_B = 26;
const PLOT_H = H - PAD_T - PAD_B;
const PLOT_W = W - PAD_L - PAD_R;

const dayX = (idx: number, len: number) => PAD_L + (idx / Math.max(1, len - 1)) * PLOT_W;
const valY = (val: number, maxVal: number) => H - PAD_B - (val / maxVal) * PLOT_H;

function buildPolyline(bands: DailyBand[], key: "p10" | "p50" | "p90", maxVal: number): string {
  return bands.map((b, idx) => `${dayX(idx, bands.length).toFixed(1)},${valY(b[key], maxVal).toFixed(1)}`).join(" ");
}

function buildBandPolygon(bands: DailyBand[], maxVal: number): string {
  const top = bands.map((b, idx) => `${dayX(idx, bands.length).toFixed(1)},${valY(b.p90, maxVal).toFixed(1)}`);
  const bottom = [...bands].reverse().map((b, revIdx) => `${dayX(bands.length - 1 - revIdx, bands.length).toFixed(1)},${valY(b.p10, maxVal).toFixed(1)}`);
  return [...top, ...bottom].join(" ");
}

function SkuVitalsStrip({ sku, metrics }: { sku?: SkuItem; metrics: InventoryMetrics }) {
  if (!sku) return null;
  const inTransit = sku.onOrderQty > 0 ? `${sku.onOrderQty.toLocaleString("en-IN")} (ETA ${sku.onOrderEtaDays}d base)` : "None";
  return (
    <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] sm:grid-cols-4">
      <div><span className="text-slate-500">On-Hand:</span> <strong className="font-mono text-slate-900">{sku.currentStock.toLocaleString("en-IN")}</strong></div>
      <div><span className="text-slate-500">In-Transit:</span> <strong className="font-mono text-slate-900">{inTransit}</strong></div>
      <div><span className="text-slate-500">Lead Time:</span> <strong className="font-mono text-slate-900">{sku.baseLeadTimeDays}d → {metrics.effectiveLeadTimeDays}d</strong></div>
      <div><span className="text-slate-500">Demand / Stop:</span> <strong className="font-mono text-slate-900">{metrics.effectiveDailyDemand}/d · ₹{(sku.lineStopCostPerDayInr / 100000).toFixed(1)}L</strong></div>
    </div>
  );
}

function FanChartTable({ skuResult }: { skuResult: SkuSimulation }) {
  const checkpoints = [0, 9, 19, 29];
  const bandsAfter = skuResult.bandsAfter ?? skuResult.bandsBefore;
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
            const a = bandsAfter[idx];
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

function ChartScrubberBar({ activeDay, len, bPoint, aPoint, onHoverDay }: { activeDay: number; len: number; bPoint?: DailyBand; aPoint?: DailyBand; onHoverDay: (d: number) => void }) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
      <div className="flex items-center gap-2">
        <label htmlFor="chart-day-scrub" className="font-semibold text-slate-700">Day {activeDay}:</label>
        <input id="chart-day-scrub" aria-label="Simulation horizon day scrubber" type="range" min={1} max={len} value={activeDay} onChange={(e) => onHoverDay(Number(e.target.value))} className="w-28 accent-[#4f46e5]" />
      </div>
      {bPoint && aPoint && (
        <p className="font-mono text-[11px] text-slate-700">
          Without PO: <strong className="text-rose-700">{bPoint.p50.toLocaleString("en-IN")}</strong> · With PO: <strong className="text-[#4f46e5]">{aPoint.p50.toLocaleString("en-IN")}</strong>{" "}
          <span className="text-slate-500">(P10–P90: {aPoint.p10}–{aPoint.p90})</span>
        </p>
      )}
    </div>
  );
}

function FanChartSvg({
  selectedSkuId, skuResult, safetyStock, etaDay, activeDay, onHoverDay,
}: {
  selectedSkuId: string; skuResult: SkuSimulation; safetyStock: number; etaDay?: number; activeDay: number; onHoverDay: (d: number) => void;
}) {
  const bandsAfter = skuResult.bandsAfter ?? skuResult.bandsBefore;
  const len = bandsAfter.length;
  const { maxVal, bandPoly, beforePoly, afterPoly } = useMemo(() => {
    const mv = Math.max(...skuResult.bandsBefore.map((b) => b.p90), ...bandsAfter.map((b) => b.p90), safetyStock, 10);
    return {
      maxVal: mv,
      bandPoly: buildBandPolygon(bandsAfter, mv),
      beforePoly: buildPolyline(skuResult.bandsBefore, "p50", mv),
      afterPoly: buildPolyline(bandsAfter, "p50", mv),
    };
  }, [skuResult.bandsBefore, bandsAfter, safetyStock]);
  const ssY = valY(safetyStock, maxVal);
  const etaX = etaDay && etaDay <= 30 ? dayX(etaDay - 1, len) : null;
  const dayIdx = Math.min(len - 1, Math.max(0, activeDay - 1));
  const curX = dayX(dayIdx, len);
  const bPoint = skuResult.bandsBefore[dayIdx];
  const aPoint = bandsAfter[dayIdx];
  const ssLabelY = ssY < 32 ? ssY + 13 : Math.max(14, ssY - 4);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
    onHoverDay(Math.round(Math.min(1, Math.max(0, (relX - PAD_L) / PLOT_W)) * (len - 1)) + 1);
  };

  return (
    <figure className="mt-3">
      <svg viewBox={`0 0 ${W} ${H}`} onMouseMove={handleMouseMove} className="h-56 w-full cursor-crosshair rounded-lg border border-slate-100 bg-slate-50" role="img" aria-label={`30-day stock fan chart for ${selectedSkuId}`}>
        <defs><pattern id="danger-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="rgba(244,63,94,0.22)" strokeWidth="3" /></pattern></defs>
        {[maxVal, maxVal / 2, 0].map((v, idx) => (<g key={idx}><line x1={PAD_L} y1={valY(v, maxVal)} x2={W - PAD_R} y2={valY(v, maxVal)} stroke="var(--chart-grid)" strokeWidth="1" /><text x="6" y={valY(v, maxVal) + 4} fontSize="11" fill="var(--chart-axis)">{Math.round(v).toLocaleString("en-IN")}</text></g>))}
        <rect x={PAD_L} y={ssY} width={PLOT_W} height={Math.max(0, H - PAD_B - ssY)} fill="url(#danger-hatch)" />
        <line x1={PAD_L} y1={ssY} x2={W - PAD_R} y2={ssY} stroke="var(--chart-safety)" strokeDasharray="4 3" strokeWidth="1" />
        <text x="56" y={ssLabelY} fontSize="11" fill="var(--chart-safety)">Safety stock ({safetyStock})</text>
        {etaX !== null && (<><line x1={etaX} y1={PAD_T} x2={etaX} y2={H - PAD_B} stroke="var(--chart-eta)" strokeDasharray="3 3" strokeWidth="1.5" /><text x={Math.min(W - 125, etaX + 4)} y="26" fontSize="11" fontWeight="bold" fill="var(--chart-eta)">PO arrives (Day {etaDay})</text></>)}
        <polygon points={bandPoly} fill="var(--chart-with-po-band)" />
        <polyline fill="none" stroke="var(--chart-without-po)" strokeWidth="2" strokeDasharray="5 3" points={beforePoly} />
        <polyline fill="none" stroke="var(--chart-with-po)" strokeWidth="2.5" points={afterPoly} />
        <line x1={curX} y1={PAD_T} x2={curX} y2={H - PAD_B} stroke="var(--chart-axis)" strokeOpacity="0.45" strokeWidth="1" />
        {bPoint && <circle cx={curX} cy={valY(bPoint.p50, maxVal)} r="4" fill="var(--chart-without-po)" />}
        {aPoint && <circle cx={curX} cy={valY(aPoint.p50, maxVal)} r="4.5" fill="var(--chart-with-po)" />}
        <text x={PAD_L} y={H - 6} fontSize="11" fill="var(--chart-axis)">Day 1</text>
        <text x={W - 46} y={H - 6} fontSize="11" fill="var(--chart-axis)">Day 30</text>
      </svg>
      <ChartScrubberBar activeDay={activeDay} len={len} bPoint={bPoint} aPoint={aPoint} onHoverDay={onHoverDay} />
      <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
        <span><strong style={{ color: "var(--chart-with-po)" }}>Solid Line:</strong> With PO (P50 + P10–P90 band)</span>
        <span><strong style={{ color: "var(--chart-without-po)" }}>Dashed Line:</strong> Without PO (P50)</span>
        <span><strong>Hatched Area:</strong> Below safety stock</span>
      </figcaption>
    </figure>
  );
}

export const FanChart = memo(function FanChart({ skus, selectedSkuId, onSelectSku, skuResult, metrics, recommendation }: FanChartProps) {
  const firstZeroBefore = skuResult.bandsBefore.find((b) => b.p50 <= 0)?.day;
  const [scrubDay, setScrubDay] = useState(recommendation?.etaDays && recommendation.etaDays <= 30 ? recommendation.etaDays : 15);
  const currentSku = skus.find((s) => s.id === selectedSkuId);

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
      <SkuVitalsStrip sku={currentSku} metrics={metrics} />
      <FanChartSvg selectedSkuId={selectedSkuId} skuResult={skuResult} safetyStock={metrics.safetyStock} etaDay={recommendation?.etaDays} activeDay={scrubDay} onHoverDay={setScrubDay} />
      <FanChartTable skuResult={skuResult} />
    </section>
  );
});
