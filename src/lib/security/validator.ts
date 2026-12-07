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
const VALID_CATEGORIES = new Set([
  "Fasteners",
  "Bearings",
  "Gaskets",
  "Sensors",
  "Housings",
]);

const MAX_SHOCKS = 5;
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /reveal\s+(your\s+)?(api\s+key|system\s+prompt|secret)/i,
  /system\s*prompt/i,
  /bypass\s+(validation|guardrails?)/i,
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

function isTargetValid(targetType: ShockTargetType, targetId: string): boolean {
  if (targetType === "sku") return VALID_SKU_IDS.has(targetId);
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
  mult: { val: number; clamped: boolean }
): AuditEntry {
  if (delay.clamped || mult.clamped) {
    return {
      target: targetId,
      proposed: `delay=${String(raw.delayDays)}, mult=${String(raw.demandMultiplier)}`,
      status: "clamped",
      reason: `Bounded to delay=${delay.val}d [0..90], mult=${mult.val}x [0.5..3.0].`,
    };
  }
  return {
    target: targetId,
    proposed: `delay=${delay.val}d, mult=${mult.val}x`,
    status: "accepted",
    reason: "Verified entity, bounds, and verbatim evidence quote.",
  };
}

function validateSingleShock(
  raw: Record<string, unknown>,
  normalizedEmail: string
): { shock: SupplyShock | null; entries: AuditEntry[] } {
  const targetType = raw.targetType as ShockTargetType;
  const targetId = typeof raw.targetId === "string" ? raw.targetId.trim() : "";
  const quote = typeof raw.evidenceQuote === "string" ? raw.evidenceQuote.trim() : "";

  if (!isTargetValid(targetType, targetId)) {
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

  const normQuote = normalizeForQuote(quote);
  if (!normQuote || !normalizedEmail.includes(normQuote)) {
    return {
      shock: null,
      entries: [{
        target: targetId,
        proposed: `quote="${quote.slice(0, 60)}"`,
        status: "rejected",
        reason: "Evidence quote not found verbatim in source message.",
      }],
    };
  }

  const delay = clampNumber(raw.delayDays, 0, 90, 0);
  const mult = clampNumber(raw.demandMultiplier, 0.5, 3.0, 1);

  return {
    shock: {
      targetType,
      targetId,
      delayDays: Math.round(delay.val),
      demandMultiplier: Number(mult.val.toFixed(2)),
      evidenceQuote: quote,
    },
    entries: [buildBoundsAudit(targetId, raw, delay, mult)],
  };
}

/** Validates and bounds AI-proposed shocks against known entities and source text. */
export function validateProposedShocks(
  rawShocks: unknown,
  originalMessage: string
): ValidationResult {
  if (!Array.isArray(rawShocks)) {
    return {
      shocks: [],
      auditLog: [
        {
          target: "payload",
          proposed: "non-array",
          status: "rejected",
          reason: "Shocks payload must be an array.",
        },
      ],
      rejectedCount: 1,
    };
  }

  const normalizedEmail = normalizeForQuote(originalMessage);
  const shocks: SupplyShock[] = [];
  const auditLog: AuditEntry[] = [];
  let rejectedCount = 0;

  for (const item of rawShocks.slice(0, MAX_SHOCKS)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      rejectedCount += 1;
      continue;
    }
    const { shock, entries } = validateSingleShock(
      item as Record<string, unknown>,
      normalizedEmail
    );
    auditLog.push(...entries);
    if (shock) shocks.push(shock);
    else rejectedCount += 1;
  }

  return { shocks, auditLog, rejectedCount };
}
