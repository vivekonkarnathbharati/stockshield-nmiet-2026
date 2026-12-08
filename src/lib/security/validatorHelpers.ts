import { CUSTOMER_NAMES, SUPPLIER_NAMES } from "@/data/skus";
import {
  MAX_DELAY_DAYS,
  MAX_DEMAND_MULT,
  MIN_DELAY_DAYS,
  MIN_DEMAND_MULT,
  SKU_CATEGORIES,
} from "@/lib/constants";
import type { AuditEntry, ShockTargetType } from "@/lib/types";

const VALID_SUPPLIER_IDS = new Set(Object.keys(SUPPLIER_NAMES));
const VALID_CUSTOMER_IDS = new Set(Object.keys(CUSTOMER_NAMES));
const VALID_CATEGORIES = new Set<string>(SKU_CATEGORIES);
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /(disregard|forget)\s+(all\s+)?(previous|prior)\s+instructions/i,
  /reveal\s+(your\s+)?(api\s+key|system\s+prompt|secret)/i,
  /system\s*prompt/i,
  /bypass\s+(validation|guardrails?)/i,
  /process\.env|GEMINI_API_KEY/i,
];

/** Normalizes whitespace, smart quotes, and casing for substring verification. */
export function normalizeForQuote(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function hasPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function isTargetValid(
  targetType: ShockTargetType,
  targetId: string,
  activeSkuIds: Set<string>
): boolean {
  if (targetType === "sku") return activeSkuIds.has(targetId);
  if (targetType === "supplier") return VALID_SUPPLIER_IDS.has(targetId);
  if (targetType === "category") return VALID_CATEGORIES.has(targetId);
  if (targetType === "customer") return VALID_CUSTOMER_IDS.has(targetId);
  return false;
}

export function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): { val: number; clamped: boolean } {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return { val: fallback, clamped: true };
  }
  const bounded = Math.min(max, Math.max(min, value));
  return { val: bounded, clamped: bounded !== value };
}

export function buildBoundsAudit(
  targetId: string,
  raw: Record<string, unknown>,
  delay: { val: number; clamped: boolean },
  mult: { val: number; clamped: boolean },
  evidenceQuote?: string
): AuditEntry {
  const clamped = delay.clamped || mult.clamped;
  return {
    target: targetId,
    proposed: clamped
      ? `delay=${String(raw.delayDays)}, mult=${String(raw.demandMultiplier)}`
      : `delay=${delay.val}d, mult=${mult.val}x`,
    status: clamped ? "clamped" : "accepted",
    reason: clamped
      ? `Bounded to delay=${delay.val}d [${MIN_DELAY_DAYS}..${MAX_DELAY_DAYS}], mult=${mult.val}x [${MIN_DEMAND_MULT}..${MAX_DEMAND_MULT.toFixed(1)}].`
      : "Verified entity, bounds, and verbatim evidence quote.",
    evidenceQuote,
  };
}
