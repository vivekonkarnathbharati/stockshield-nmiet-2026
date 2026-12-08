import { CUSTOMER_NAMES } from "@/data/skus";
import { CUSTOMER_IDS, HORIZON_DAYS } from "@/lib/constants";
import type { CustomerId, DailyBand, SimulationSummary, SkuItem } from "@/lib/types";

export type TimelineStatus = "AT RISK" | "MITIGATED" | "STABLE";

export interface CustomerTimelineRowData {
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

export { CUSTOMER_IDS, HORIZON_DAYS };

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

export function buildCustomerRow(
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
    const bandsAfter = sim?.bandsAfter ?? sim?.bandsBefore;
    return {
      sku,
      beforeDay: findFirstZeroDay(sim?.bandsBefore),
      afterDay: findFirstZeroDay(bandsAfter),
      probBefore: sim?.stockoutProbBefore ?? 0,
      probAfter: sim?.stockoutProbAfter ?? 0,
      shortageDaysBefore: sim?.bandsBefore.filter((b) => b.p50 <= 0).length ?? 0,
      shortageDaysAfter: bandsAfter?.filter((b) => b.p50 <= 0).length ?? 0,
    };
  });
  const preSorted = [...candidates].sort(compareBottleneck);
  const postSorted = [...candidates].sort(comparePostPo);
  return { customerId, customerName, ...formatOutcome(customerName, linked.length, preSorted[0], postSorted[0]) };
}
