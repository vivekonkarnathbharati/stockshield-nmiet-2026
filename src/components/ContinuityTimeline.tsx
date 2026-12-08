"use client";

import { memo, useMemo } from "react";
import { ClockAlert } from "lucide-react";
import {
  buildCustomerRow,
  CUSTOMER_IDS,
  HORIZON_DAYS,
  type CustomerTimelineRowData,
  type TimelineStatus,
} from "@/lib/engine/continuity";
import type { SimulationSummary, SkuItem } from "@/lib/types";

interface ContinuityTimelineProps {
  skus: readonly SkuItem[];
  simulation: SimulationSummary;
}

function statusBadgeClass(status: TimelineStatus): string {
  if (status === "AT RISK") return "border-rose-300 bg-rose-100 text-rose-900";
  if (status === "MITIGATED") return "border-indigo-200 bg-indigo-50 text-indigo-900";
  return "border-emerald-300 bg-emerald-100 text-emerald-900";
}

function TimelineBarRow({ row }: { row: CustomerTimelineRowData }) {
  const pct = (days: number) => `${((days / HORIZON_DAYS) * 100).toFixed(2)}%`;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="font-semibold text-slate-900">{row.callout}</p>
        <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${statusBadgeClass(row.status)}`}>
          {row.status}
        </span>
      </div>
      <div
        className="mt-2 flex h-3.5 w-full overflow-hidden rounded-full border border-slate-200 bg-slate-200"
        role="img"
        aria-label={`${row.customerName} 30-day continuity bar (${row.status})`}
      >
        {row.greenDays > 0 && <div style={{ width: pct(row.greenDays) }} className="bg-emerald-500" title={`Covered without PO: ${row.greenDays}d`} />}
        {row.mitigatedDays > 0 && <div style={{ width: pct(row.mitigatedDays) }} className="bg-[#4f46e5]" title={`Extended by PO: +${row.mitigatedDays}d`} />}
        {row.amberDays > 0 && <div style={{ width: pct(row.amberDays) }} className="bg-amber-500" title="Tail shortage risk" />}
        {row.shortageDays > 0 && <div style={{ width: pct(row.shortageDays) }} className="bg-rose-500" title={`Projected shortage window: ${row.shortageDays}d`} />}
      </div>
      <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-500">
        <span>Day 1</span>
        <span>
          {row.beforeDay !== null
            ? `Before PO break: Day ${row.beforeDay}${row.afterDay !== null ? ` · After PO: Day ${row.afterDay}` : " · After PO: >30d"}`
            : "Day 15"}
        </span>
        <span>Day 30</span>
      </div>
    </div>
  );
}

export const ContinuityTimeline = memo(function ContinuityTimeline({ skus, simulation }: ContinuityTimelineProps) {
  const rows = useMemo(
    () => CUSTOMER_IDS.map((custId) => buildCustomerRow(custId, skus, simulation)),
    [skus, simulation]
  );

  return (
    <section aria-label="Production Continuity Timeline" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
            <ClockAlert className="h-4 w-4 text-[#4f46e5]" aria-hidden="true" />
            Production Continuity Timeline (&ldquo;What Breaks First?&rdquo;)
          </h2>
          <p className="text-xs text-slate-600">
            Modeled SKU-to-Customer Bottleneck Exposure (not a confirmed BOM factory shutdown)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" aria-hidden="true" />Covered</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-[#4f46e5]" aria-hidden="true" />PO Buffer</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-xs bg-rose-500" aria-hidden="true" />Shortage</span>
        </div>
      </div>
      <div className="mt-3 space-y-2.5">
        {rows.map((row) => (<TimelineBarRow key={row.customerId} row={row} />))}
      </div>
    </section>
  );
});
