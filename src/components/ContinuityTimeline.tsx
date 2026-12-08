"use client";

import { ClockAlert } from "lucide-react";
import { CUSTOMER_NAMES } from "@/data/skus";
import type { CustomerId, DailyBand, SimulationSummary, SkuItem } from "@/lib/types";

interface ContinuityTimelineProps {
  skus: readonly SkuItem[];
  simulation: SimulationSummary;
}

type TimelineStatus = "AT RISK" | "MITIGATED" | "STABLE";

interface CustomerTimelineRowData {
  customerId: CustomerId;
  customerName: string;
  status: TimelineStatus;
  callout: string;
  greenDays: number;
  mitigatedDays: number;
  amberDays: number;
  shortageDays: number;
  beforeDay: number | null;
  afterDay: number | null;
}

const HORIZON_DAYS = 30;
const CUSTOMER_IDS = Object.keys(CUSTOMER_NAMES) as CustomerId[];

function findFirstZeroDay(bands: DailyBand[] | undefined): number | null {
  if (!bands || bands.length === 0) return null;
  const hit = bands.find((b) => b.p50 <= 0);
  return hit ? hit.day : null;
}

interface CandidateMetrics {
  sku: SkuItem;
  beforeDay: number | null;
  afterDay: number | null;
  probBefore: number;
  probAfter: number;
  shortageDaysBefore: number;
  shortageDaysAfter: number;
}

function compareBottleneck(a: CandidateMetrics, b: CandidateMetrics): number {
  if (a.beforeDay !== null && b.beforeDay === null) return -1;
  if (a.beforeDay === null && b.beforeDay !== null) return 1;
  if (a.beforeDay !== null && b.beforeDay !== null && a.beforeDay !== b.beforeDay) {
    return a.beforeDay - b.beforeDay;
  }
  if (b.probBefore !== a.probBefore) return b.probBefore - a.probBefore;
  return b.sku.lineStopCostPerDayInr - a.sku.lineStopCostPerDayInr;
}

function comparePostPo(a: CandidateMetrics, b: CandidateMetrics): number {
  if (a.afterDay !== null && b.afterDay === null) return -1;
  if (a.afterDay === null && b.afterDay !== null) return 1;
  if (a.afterDay !== null && b.afterDay !== null && a.afterDay !== b.afterDay) {
    return a.afterDay - b.afterDay;
  }
  if (b.probAfter !== a.probAfter) return b.probAfter - a.probAfter;
  return b.sku.lineStopCostPerDayInr - a.sku.lineStopCostPerDayInr;
}

function formatOutcome(
  customerName: string,
  linkedCount: number,
  top: CandidateMetrics,
  postTop: CandidateMetrics
): Omit<CustomerTimelineRowData, "customerId" | "customerName"> {
  const riskBefore = Math.round(top.probBefore * 100);
  const skuLabel = `${top.sku.name} (₹${top.sku.unitCostInr.toLocaleString("en-IN")})`;

  if (top.beforeDay === null && postTop.afterDay === null) {
    if (top.probBefore <= 0.05) {
      return { status: "STABLE", callout: `${customerName} · No shortage projected (${linkedCount} linked SKUs)`, greenDays: HORIZON_DAYS, mitigatedDays: 0, amberDays: 0, shortageDays: 0, beforeDay: null, afterDay: null };
    }
    const mitigated = postTop.probAfter <= 0.05;
    return {
      status: mitigated ? "MITIGATED" : "AT RISK",
      callout: `${customerName} · Tail risk on ${skuLabel} · ${riskBefore}% → ${Math.round(postTop.probAfter * 100)}% risk (median > 0)`,
      greenDays: mitigated ? HORIZON_DAYS : 24, mitigatedDays: 0, amberDays: mitigated ? 0 : 6, shortageDays: 0, beforeDay: null, afterDay: null,
    };
  }

  const startBreak = top.beforeDay ?? HORIZON_DAYS + 1;
  if (postTop.afterDay === null) {
    return {
      status: "MITIGATED",
      callout: `${customerName} · Bottleneck Day ${startBreak}: ${skuLabel} · ${riskBefore}% risk → Mitigated past Day 30`,
      greenDays: startBreak - 1, mitigatedDays: HORIZON_DAYS - (startBreak - 1), amberDays: 0, shortageDays: 0, beforeDay: top.beforeDay, afterDay: null,
    };
  }

  const residualSku = postTop.sku.id === top.sku.id ? "" : ` (next: ${postTop.sku.name} Day ${postTop.afterDay})`;
  const recovered = postTop.afterDay > startBreak || postTop.shortageDaysAfter < top.shortageDaysBefore;
  const greenDays = Math.min(startBreak - 1, postTop.afterDay - 1);
  const shortageDays = Math.max(1, postTop.shortageDaysAfter);
  const mitigatedDays = Math.max(0, HORIZON_DAYS - greenDays - shortageDays);
  return {
    status: recovered ? "MITIGATED" : "AT RISK",
    callout: `${customerName} · Bottleneck Day ${startBreak}: ${skuLabel} · ${riskBefore}% risk → ${recovered ? `Reduced to ${shortageDays}d shortage` : `Unmitigated (${Math.round(postTop.probAfter * 100)}% residual)`}${residualSku}`,
    greenDays, mitigatedDays, amberDays: 0, shortageDays, beforeDay: top.beforeDay, afterDay: postTop.afterDay,
  };
}

function buildCustomerRow(
  customerId: CustomerId,
  skus: readonly SkuItem[],
  simulation: SimulationSummary
): CustomerTimelineRowData {
  const customerName = CUSTOMER_NAMES[customerId];
  const linked = skus.filter((s) => s.customerIds.includes(customerId));
  if (linked.length === 0) {
    return {
      customerId, customerName, status: "STABLE",
      callout: `${customerName} · No shortage projected (0 linked SKUs)`,
      greenDays: HORIZON_DAYS, mitigatedDays: 0, amberDays: 0, shortageDays: 0,
      beforeDay: null, afterDay: null,
    };
  }

  const candidates: CandidateMetrics[] = linked.map((sku) => {
    const sim = simulation.skuResults[sku.id];
    return {
      sku,
      beforeDay: findFirstZeroDay(sim?.bandsBefore),
      afterDay: findFirstZeroDay(sim?.bandsAfter),
      probBefore: sim?.stockoutProbBefore ?? 0,
      probAfter: sim?.stockoutProbAfter ?? 0,
      shortageDaysBefore: sim?.bandsBefore.filter((b) => b.p50 <= 0).length ?? 0,
      shortageDaysAfter: sim?.bandsAfter.filter((b) => b.p50 <= 0).length ?? 0,
    };
  });
  const preSorted = [...candidates].sort(compareBottleneck);
  const postSorted = [...candidates].sort(comparePostPo);
  return { customerId, customerName, ...formatOutcome(customerName, linked.length, preSorted[0], postSorted[0]) };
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

export function ContinuityTimeline({ skus, simulation }: ContinuityTimelineProps) {
  const rows = CUSTOMER_IDS.map((custId) => buildCustomerRow(custId, skus, simulation));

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
}
