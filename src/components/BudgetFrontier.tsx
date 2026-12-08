"use client";

import { memo, useMemo } from "react";
import { Target, TrendingUp } from "lucide-react";
import { computeBudgetFrontier, type BudgetFrontierResult } from "@/lib/engine/frontier";
import type { SimulationSummary, SkuItem } from "@/lib/types";

interface BudgetFrontierProps {
  simulation: SimulationSummary;
  skus: readonly SkuItem[];
  budgetInr: number;
  onSelectBudget: (budgetInr: number) => void;
}

const W = 520;
const H = 176;
const PAD_L = 46;
const PAD_R = 18;
const PAD_T = 18;
const PAD_B = 26;
const PLOT_W = W - PAD_L - PAD_R;
const PLOT_H = H - PAD_T - PAD_B;

function toX(norm: number): number {
  return PAD_L + Math.min(1, Math.max(0, norm)) * PLOT_W;
}

function toY(norm: number): number {
  return H - PAD_B - Math.min(1, Math.max(0, norm)) * PLOT_H;
}

function FrontierSvg({ frontier, budgetInr }: { frontier: BudgetFrontierResult; budgetInr: number }) {
  const { steps, kneeIndex } = frontier;
  const points = [{ x: 0, y: 0 }, ...steps.map((s) => ({ x: s.normCost, y: s.normAvoided }))];
  const polylinePts = points.map((p) => `${toX(p.x).toFixed(1)},${toY(p.y).toFixed(1)}`).join(" ");
  const areaPts = [polylinePts, `${toX(1).toFixed(1)},${toY(0).toFixed(1)}`, `${toX(0).toFixed(1)},${toY(0).toFixed(1)}`].join(" ");
  const knee = steps[kneeIndex];
  const kneeX = knee ? toX(knee.normCost) : toX(0);
  const kneeY = knee ? toY(knee.normAvoided) : toY(0);
  const activeX = toX(frontier.totalCostInr > 0 ? budgetInr / frontier.totalCostInr : 1);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-3 h-44 w-full rounded-lg border border-slate-100 bg-slate-50"
      role="img"
      aria-label={`Budget efficiency frontier with ${steps.length} PO steps and sweet spot at ₹${frontier.sweetSpotCostInr.toLocaleString("en-IN")}`}
    >
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line x1={PAD_L} y1={toY(t)} x2={W - PAD_R} y2={toY(t)} stroke="var(--chart-grid)" strokeWidth="1" />
          <text x="6" y={toY(t) + 4} fontSize="10" fill="var(--chart-axis)">{Math.round(t * 100)}%</text>
        </g>
      ))}
      <line x1={toX(0)} y1={toY(0)} x2={toX(1)} y2={toY(1)} stroke="var(--chart-grid)" strokeDasharray="4 3" strokeWidth="1.2" />
      <polygon points={areaPts} fill="var(--chart-with-po-band)" />
      <polyline fill="none" stroke="var(--chart-with-po)" strokeWidth="2.5" points={polylinePts} />
      {steps.map((s, idx) => (
        <circle
          key={s.skuId}
          cx={toX(s.normCost)}
          cy={toY(s.normAvoided)}
          r={idx === kneeIndex ? 5.5 : 3.5}
          fill={idx === kneeIndex ? "var(--chart-without-po)" : "var(--chart-with-po)"}
        />
      ))}
      {knee && (
        <>
          <line x1={kneeX} y1={kneeY} x2={kneeX} y2={toY(0)} stroke="var(--chart-without-po)" strokeDasharray="3 3" strokeWidth="1.2" />
          <text x={Math.min(W - 140, kneeX + 6)} y={Math.max(14, kneeY - 6)} fontSize="10" fontWeight="bold" fill="var(--chart-without-po)">
            Sweet Spot (₹{Math.round(knee.cumCostInr / 1000)}k)
          </text>
        </>
      )}
      <line x1={activeX} y1={PAD_T} x2={activeX} y2={toY(0)} stroke="var(--chart-eta)" strokeDasharray="2 2" strokeWidth="1.5" />
      <text x={PAD_L} y={H - 6} fontSize="10" fill="var(--chart-axis)">₹0 Spend</text>
      <text x={W - 95} y={H - 6} fontSize="10" fill="var(--chart-axis)">100% (₹{Math.round(frontier.totalCostInr / 1000)}k)</text>
    </svg>
  );
}

function FrontierSummary({ frontier, budgetInr }: { frontier: BudgetFrontierResult; budgetInr: number }) {
  const knee = frontier.steps[frontier.kneeIndex];
  const avoidedShare = frontier.totalAvoidedInr > 0
    ? Math.round((frontier.sweetSpotAvoidedInr / frontier.totalAvoidedInr) * 100)
    : 0;

  return (
    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
      <span>
        Sweet Spot: <strong className="font-mono text-slate-900">₹{frontier.sweetSpotCostInr.toLocaleString("en-IN")}</strong>{" "}
        ({knee ? `${knee.step} of ${frontier.steps.length} POs` : "0 POs"} · {avoidedShare}% of funded loss avoided)
      </span>
      <span className="font-mono text-[11px] text-slate-600">
        Active Cap: ₹{budgetInr.toLocaleString("en-IN")}
        {frontier.unfundedAtRiskCount > 0 ? ` · ${frontier.unfundedAtRiskCount} unfunded >20%` : ""}
      </span>
    </div>
  );
}

export const BudgetFrontier = memo(function BudgetFrontier({ simulation, skus, budgetInr, onSelectBudget }: BudgetFrontierProps) {
  const frontier = useMemo(() => computeBudgetFrontier(simulation, skus), [simulation, skus]);
  const atSweetSpot = budgetInr === frontier.sweetSpotBudgetInr;

  return (
    <section aria-label="Working Capital Efficiency Frontier" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
            <TrendingUp className="h-4 w-4 text-[#4f46e5]" aria-hidden="true" />
            Working Capital Efficiency Frontier
          </h2>
          <p className="text-xs text-slate-600">
            Cumulative normalized risk reduction vs. spend · Knee maximizes marginal gain (y − x)
          </p>
        </div>
        <button
          type="button"
          disabled={frontier.steps.length === 0 || atSweetSpot}
          onClick={() => onSelectBudget(frontier.sweetSpotBudgetInr)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#4f46e5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:cursor-not-allowed disabled:opacity-55"
        >
          <Target className="h-3.5 w-3.5" aria-hidden="true" />
          Snap to Sweet Spot
        </button>
      </div>
      {frontier.steps.length === 0 ? (
        <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          No funded purchase orders in the active scenario to plot a frontier curve.
        </p>
      ) : (
        <>
          <FrontierSvg frontier={frontier} budgetInr={budgetInr} />
          <FrontierSummary frontier={frontier} budgetInr={budgetInr} />
        </>
      )}
    </section>
  );
});
