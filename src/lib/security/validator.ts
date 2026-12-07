import { CUSTOMER_NAMES, SKUS, SUPPLIER_NAMES } from "@/data/skus";
import type {
  AuditEntry,
  ShockTargetType,
  SupplyShock,
  ValidationResult,
} from "@/lib/types";

const VALID_SKU_IDS = new Set(SKUS.map((s) => s.id));
const VALID_SUPPLIER_IDS = new Set(Object.keys(SUPPLIER_NAMES));
const VALID_CUSTOMER_IDS = new Set(Object.keys(CUSTOMER_NAMES));
const VALID_CATEGORIES = new Set(["Fasteners", "Bearings", "Gaskets", "Sensors", "Housings"]);
const MAX_SHOCKS = 5;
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

function isTargetValid(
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

function clampNumber(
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

function buildBoundsAudit(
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
      ? `Bounded to delay=${delay.val}d [0..90], mult=${mult.val}x [0.5..3.0].`
      : "Verified entity, bounds, and verbatim evidence quote.",
    evidenceQuote,
  };
}

function validateSingleShock(
  raw: Record<string, unknown>,
  normalizedEmail: string | null,
  activeSkuIds: Set<string>
): { shock: SupplyShock | null; entries: AuditEntry[] } {
  const targetType = raw.targetType as ShockTargetType;
  const targetId = typeof raw.targetId === "string" ? raw.targetId.trim() : "";
  const quote = typeof raw.evidenceQuote === "string" ? raw.evidenceQuote.trim() : "";

  if (!isTargetValid(targetType, targetId, activeSkuIds)) {
    return {
      shock: null,
      entries: [{
        target: `${String(targetType)}:${targetId || "?"}`,
        proposed: JSON.stringify(raw).slice(0, 80),
        status: "rejected",
        reason: "Unknown entity ID or invalid targetType.",
      }],
    };
  }

  if (normalizedEmail !== null) {
    const normQuote = normalizeForQuote(quote);
    if (!normQuote || !normalizedEmail.includes(normQuote)) {
      return {
        shock: null,
        entries: [{
          target: targetId,
          proposed: `quote="${quote.slice(0, 60)}"`,
          status: "rejected",
          reason: "Evidence quote not found verbatim in source message.",
          evidenceQuote: quote,
        }],
      };
    }
  }

  const delay = clampNumber(raw.delayDays, 0, 90, 0);
  const mult = clampNumber(raw.demandMultiplier, 0.5, 3.0, 1);
  const delayDays = Math.round(delay.val);
  const demandMultiplier = Number(mult.val.toFixed(2));
  if (delayDays === 0 && demandMultiplier === 1) {
    return {
      shock: null,
      entries: [{ target: targetId, proposed: "delay=0d, mult=1x", status: "rejected", reason: "No-op shock (0d delay and 1x demand).", evidenceQuote: quote || undefined }],
    };
  }
  return {
    shock: { targetType, targetId, delayDays, demandMultiplier, evidenceQuote: quote || "Structured parameter input" },
    entries: [buildBoundsAudit(targetId, raw, delay, mult, quote || undefined)],
  };
}

function mergeDuplicateShock(shocks: SupplyShock[], next: SupplyShock, auditLog: AuditEntry[]): boolean {
  const existingIdx = shocks.findIndex((s) => s.targetType === next.targetType && s.targetId === next.targetId);
  if (existingIdx < 0) return false;
  const prev = shocks[existingIdx];
  const prevSeverity = prev.delayDays + Math.abs(prev.demandMultiplier - 1) * 30;
  const nextSeverity = next.delayDays + Math.abs(next.demandMultiplier - 1) * 30;
  if (nextSeverity > prevSeverity) shocks[existingIdx] = next;
  auditLog.push({
    target: next.targetId,
    proposed: `delay=${next.delayDays}d, mult=${next.demandMultiplier}x`,
    status: "clamped",
    reason: "Deduplicated repeated target; retained stronger disruption.",
    evidenceQuote: next.evidenceQuote,
  });
  return true;
}

function runValidationLoop(
  rawShocks: unknown,
  normalizedEmail: string | null,
  customSkuIds?: readonly string[]
): ValidationResult {
  if (!Array.isArray(rawShocks)) {
    return { shocks: [], auditLog: [{ target: "payload", proposed: "non-array", status: "rejected", reason: "Shocks payload must be an array." }], rejectedCount: 1 };
  }
  const activeSkuIds = customSkuIds?.length ? new Set(customSkuIds) : VALID_SKU_IDS;
  const shocks: SupplyShock[] = [];
  const auditLog: AuditEntry[] = [];
  let rejectedCount = 0;

  for (const item of rawShocks.slice(0, MAX_SHOCKS)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      rejectedCount += 1;
      auditLog.push({ target: "item", proposed: String(item), status: "rejected", reason: "Shock entry must be an object." });
      continue;
    }
    const { shock, entries } = validateSingleShock(item as Record<string, unknown>, normalizedEmail, activeSkuIds);
    if (!shock) {
      auditLog.push(...entries);
      rejectedCount += 1;
      continue;
    }
    if (!mergeDuplicateShock(shocks, shock, auditLog)) {
      auditLog.push(...entries);
      shocks.push(shock);
    }
  }

  if (rawShocks.length > MAX_SHOCKS) {
    rejectedCount += rawShocks.length - MAX_SHOCKS;
    auditLog.push({ target: "shock-cap", proposed: `${rawShocks.length} shocks`, status: "rejected", reason: `Truncated to max ${MAX_SHOCKS} shocks per request.` });
  }
  return { shocks, auditLog, rejectedCount };
}

/** Validates AI-proposed shocks against known entities, bounds, and source message. */
export function validateProposedShocks(
  rawShocks: unknown,
  originalMessage: string,
  customSkuIds?: readonly string[]
): ValidationResult {
  return runValidationLoop(rawShocks, normalizeForQuote(originalMessage), customSkuIds);
}

/** Validates structured simulation parameters directly (no email quote claim). */
export function validateStructuredShocks(
  rawShocks: unknown,
  customSkuIds?: readonly string[]
): ValidationResult {
  return runValidationLoop(rawShocks, null, customSkuIds);
}
