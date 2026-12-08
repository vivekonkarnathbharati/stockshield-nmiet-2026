import { PRESET_SCENARIOS } from "@/data/presets";
import { validateStructuredShocks } from "@/lib/security/validator";
import type {
  AnalyzeResponse, AuditEntry, PoRecommendation, PresetScenario,
  ServiceLevel, SimulationSummary, SkuItem, SupplyShock, VoiceLang,
} from "@/lib/types";
import type { CsvImportSummary } from "@/lib/engine/csvImport";

export interface WorkspaceState {
  activePresetId: string;
  budgetInr: number;
  serviceLevel: ServiceLevel;
  allowExpedited: boolean;
  expeditedEtaDays: number;
  expeditedPremiumPct: number;
  simIterations: number;
  voiceLang: VoiceLang;
  shocks: SupplyShock[];
  message: string;
  selectedSkuId: string;
  activeSkus: readonly SkuItem[];
  isCustomCatalog: boolean;
  csvSummary: CsvImportSummary | null;
  auditLog: AuditEntry[];
  source: "preset" | "gemini" | "fallback";
  fallbackReason?: string;
  explanationBullets: string[];
  explanationSource: "gemini" | "template";
  simulation: SimulationSummary;
}

export function buildInitialAudit(preset: PresetScenario): AuditEntry[] {
  return preset.shocks.map((s) => ({
    target: s.targetId, proposed: `delay=${s.delayDays}d, mult=${s.demandMultiplier}x`,
    status: "accepted", reason: `Loaded from Judge Mode preset: ${preset.label}.`, evidenceQuote: s.evidenceQuote,
  }));
}

export function buildSimKey(st: Pick<
  WorkspaceState,
  "shocks" | "budgetInr" | "serviceLevel" | "allowExpedited" | "expeditedEtaDays" | "expeditedPremiumPct" | "simIterations" | "isCustomCatalog" | "activeSkus"
>): string {
  return JSON.stringify([
    st.shocks, st.budgetInr, st.serviceLevel, st.allowExpedited, st.expeditedEtaDays,
    st.expeditedPremiumPct, st.simIterations, st.isCustomCatalog, st.activeSkus.map((s) => s.id),
  ]);
}

export function downloadPoCsv(recommendations: PoRecommendation[]): void {
  const esc = (v: string | number) => {
    const raw = String(v);
    const safe = /^[\t\r=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const header = "SKU ID,Component,Supplier,Order Qty,Total Cost (INR),ETA (Days),Expedited,Risk Before,Risk After,SKU Loss Proxy Avoided (INR)";
  const rows = recommendations.map((r) =>
    [esc(r.skuId), esc(r.skuName), esc(r.supplierId), r.orderQty, r.totalCostInr, r.etaDays, r.isExpedited ? "Yes" : "No",
      `${Math.round(r.stockoutProbBefore * 100)}%`, `${Math.round(r.stockoutProbAfter * 100)}%`, r.expectedLossAvoidedInr].join(",")
  );
  const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "stockshield-po-plan.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export async function fetchSimulation(st: WorkspaceState, signal: AbortSignal) {
  try {
    const res = await fetch("/api/simulate", {
      method: "POST", signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shocks: st.shocks, budgetInr: st.budgetInr, serviceLevel: st.serviceLevel,
        allowExpedited: st.allowExpedited, expeditedEtaDays: st.expeditedEtaDays,
        expeditedPremiumPct: st.expeditedPremiumPct, iterations: st.simIterations,
        customSkus: st.isCustomCatalog ? st.activeSkus : null,
      }),
    });
    const data = (await res.json()) as { simulation?: SimulationSummary; explanationBullets?: string[]; error?: string };
    if (!res.ok || !data.simulation) return { ok: false as const, error: data.error ?? "Simulation request failed." };
    return { ok: true as const, simulation: data.simulation, explanationBullets: data.explanationBullets ?? [] };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return { ok: false as const, aborted: true as const, error: "" };
    return { ok: false as const, error: "Network error recalculating simulation." };
  }
}

export async function fetchAnalysis(st: WorkspaceState, trimmed: string) {
  try {
    const res = await fetch("/api/analyze", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: trimmed, budgetInr: st.budgetInr, serviceLevel: st.serviceLevel,
        allowExpedited: st.allowExpedited, expeditedEtaDays: st.expeditedEtaDays,
        expeditedPremiumPct: st.expeditedPremiumPct, iterations: st.simIterations,
        customSkus: st.isCustomCatalog ? st.activeSkus : null,
      }),
    });
    const data = (await res.json()) as AnalyzeResponse & { error?: string };
    if (!res.ok) return { ok: false as const, error: data.error ?? "Failed to analyze disruption." };
    return { ok: true as const, data };
  } catch {
    return { ok: false as const, error: "Network error while contacting /api/analyze." };
  }
}

function readCustomShocksParam(raw: string | null): SupplyShock[] | null {
  if (!raw || raw.length > 1500) return null;
  try {
    const validated = validateStructuredShocks(JSON.parse(raw));
    return validated.shocks.length > 0 ? validated.shocks : null;
  } catch {
    return null;
  }
}

function applyControlParams(params: URLSearchParams, patch: Partial<WorkspaceState>): void {
  const b = params.has("budget") ? Number(params.get("budget")) : NaN;
  if (Number.isFinite(b) && b >= 50000 && b <= 2000000) patch.budgetInr = b;
  const sl = params.has("sl") ? Number(params.get("sl")) : NaN;
  if (sl === 90 || sl === 95 || sl === 99) patch.serviceLevel = sl;
  if (params.has("exp")) patch.allowExpedited = params.get("exp") === "1";
}

export function readUrlScenario(): Partial<WorkspaceState> | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const presetId = params.get("preset");
  const found = presetId ? PRESET_SCENARIOS.find((p) => p.id === presetId) : undefined;
  const customShocks = presetId === "custom" ? readCustomShocksParam(params.get("shocks")) : null;
  const patch: Partial<WorkspaceState> = {};
  if (found) Object.assign(patch, { activePresetId: found.id, shocks: found.shocks, message: found.sampleMessage, auditLog: buildInitialAudit(found) });
  else if (customShocks) Object.assign(patch, { activePresetId: "custom", shocks: customShocks, source: "fallback" as const });
  applyControlParams(params, patch);
  return Object.keys(patch).length > 0 ? patch : null;
}

export function writeUrlScenario(st: WorkspaceState) {
  if (typeof window === "undefined") return;
  const q = new URLSearchParams({ preset: st.activePresetId, budget: String(st.budgetInr), sl: String(st.serviceLevel), exp: st.allowExpedited ? "1" : "0" });
  if (st.activePresetId === "custom" && st.shocks.length > 0) {
    const compact = JSON.stringify(st.shocks.map((s) => ({ targetType: s.targetType, targetId: s.targetId, delayDays: s.delayDays, demandMultiplier: s.demandMultiplier })));
    if (compact.length <= 1400) q.set("shocks", compact);
  }
  try {
    window.history.replaceState(null, "", `?${q.toString()}`);
  } catch {
    // Ignore SecurityError when browsers throttle rapid replaceState calls.
  }
}
