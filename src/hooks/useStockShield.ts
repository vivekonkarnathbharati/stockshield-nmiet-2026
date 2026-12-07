"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceLang } from "@/components/SettingsModal";
import { PRESET_SCENARIOS } from "@/data/presets";
import { SKUS } from "@/data/skus";
import { buildTemplateBullets } from "@/lib/ai/template";
import { parseAndValidateSkuCsv, type CsvImportSummary } from "@/lib/engine/csvImport";
import type {
  AnalyzeResponse, AuditEntry, PoRecommendation, PresetScenario,
  ServiceLevel, SimulationSummary, SkuItem, SupplyShock,
} from "@/lib/types";

const INITIAL_PRESET = PRESET_SCENARIOS[1];

interface WorkspaceState {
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

function buildInitialAudit(preset: PresetScenario): AuditEntry[] {
  return preset.shocks.map((s) => ({
    target: s.targetId, proposed: `delay=${s.delayDays}d, mult=${s.demandMultiplier}x`,
    status: "accepted", reason: `Loaded from Judge Mode preset: ${preset.label}.`, evidenceQuote: s.evidenceQuote,
  }));
}

function createInitialState(initialSimulation: SimulationSummary): WorkspaceState {
  return {
    activePresetId: INITIAL_PRESET.id, budgetInr: INITIAL_PRESET.budgetInr, serviceLevel: INITIAL_PRESET.serviceLevel,
    allowExpedited: false, expeditedEtaDays: 3, expeditedPremiumPct: 25, simIterations: 500, voiceLang: "en-IN",
    shocks: INITIAL_PRESET.shocks, message: INITIAL_PRESET.sampleMessage,
    selectedSkuId: initialSimulation.recommendations[0]?.skuId ?? "SKU-001", activeSkus: SKUS, isCustomCatalog: false,
    csvSummary: null, auditLog: buildInitialAudit(INITIAL_PRESET), source: "preset", fallbackReason: undefined,
    explanationBullets: buildTemplateBullets(initialSimulation), explanationSource: "template", simulation: initialSimulation,
  };
}

function downloadPoCsv(recommendations: PoRecommendation[]): void {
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

async function fetchSimulation(st: WorkspaceState) {
  try {
    const res = await fetch("/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
  } catch {
    return { ok: false as const, error: "Network error recalculating simulation." };
  }
}

async function fetchAnalysis(st: WorkspaceState, trimmed: string) {
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

function readUrlScenario(): Partial<WorkspaceState> | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const presetId = params.get("preset");
  const found = presetId ? PRESET_SCENARIOS.find((p) => p.id === presetId) : undefined;
  const b = Number(params.get("budget"));
  const sl = Number(params.get("sl"));
  const exp = params.get("exp") === "1";
  if (!found && !Number.isFinite(b) && !exp) return null;
  return {
    ...(found ? { activePresetId: found.id, shocks: found.shocks, message: found.sampleMessage, auditLog: buildInitialAudit(found) } : {}),
    ...(Number.isFinite(b) && b >= 50000 && b <= 2000000 ? { budgetInr: b } : {}),
    ...(sl === 90 || sl === 95 || sl === 99 ? { serviceLevel: sl } : {}),
    allowExpedited: exp,
  };
}

function writeUrlScenario(st: WorkspaceState) {
  if (typeof window === "undefined") return;
  const q = new URLSearchParams({ preset: st.activePresetId, budget: String(st.budgetInr), sl: String(st.serviceLevel), exp: st.allowExpedited ? "1" : "0" });
  window.history.replaceState(null, "", `?${q.toString()}`);
}

function buildSimpleSetters(
  setSt: React.Dispatch<React.SetStateAction<WorkspaceState>>,
  setCsvError: (e: string | null) => void,
  initialSimulation: SimulationSummary
) {
  return {
    importCsvText: (text: string) => {
      const parsed = parseAndValidateSkuCsv(text);
      if (!parsed.ok) return setCsvError(parsed.error);
      setCsvError(null);
      setSt((p) => ({ ...p, activeSkus: parsed.skus, isCustomCatalog: true, csvSummary: parsed.summary, selectedSkuId: parsed.skus[0].id }));
    },
    resetCatalog: () => { setCsvError(null); setSt((p) => ({ ...p, activeSkus: SKUS, isCustomCatalog: false, csvSummary: null, selectedSkuId: "SKU-001" })); },
    resetAll: () => { setCsvError(null); setSt(createInitialState(initialSimulation)); },
    loadExample: () => setSt((p) => ({ ...p, message: PRESET_SCENARIOS[0].sampleMessage })),
    setMessage: (message: string) => setSt((p) => ({ ...p, message })),
    setBudgetInr: (budgetInr: number) => setSt((p) => ({ ...p, budgetInr })),
    setServiceLevel: (serviceLevel: ServiceLevel) => setSt((p) => ({ ...p, serviceLevel })),
    toggleExpedited: () => setSt((p) => ({ ...p, allowExpedited: !p.allowExpedited })),
    setSimIterations: (simIterations: number) => setSt((p) => ({ ...p, simIterations })),
    setExpeditedEtaDays: (expeditedEtaDays: number) => setSt((p) => ({ ...p, expeditedEtaDays })),
    setExpeditedPremiumPct: (expeditedPremiumPct: number) => setSt((p) => ({ ...p, expeditedPremiumPct })),
    setVoiceLang: (voiceLang: VoiceLang) => setSt((p) => ({ ...p, voiceLang })),
    setSelectedSkuId: (selectedSkuId: string) => setSt((p) => ({ ...p, selectedSkuId })),
    removeShock: (idx: number) => setSt((p) => ({ ...p, shocks: p.shocks.filter((_, i) => i !== idx) })),
  };
}

export function useStockShield(initialSimulation: SimulationSummary) {
  const [st, setSt] = useState<WorkspaceState>(() => createInitialState(initialSimulation));
  const [loading, setLoading] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simError, setSimError] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const syncSeq = useRef(0);
  const mounted = useRef(false);
  const skipNextSync = useRef(false);
  const stRef = useRef(st);
  useEffect(() => {
    stRef.current = st;
  });

  useEffect(() => {
    const fromUrl = readUrlScenario();
    if (fromUrl) {
      queueMicrotask(() => setSt((p) => ({ ...p, ...fromUrl })));
    }
  }, []);

  useEffect(() => {
    writeUrlScenario(stRef.current);
  }, [st.activePresetId, st.budgetInr, st.serviceLevel, st.allowExpedited]);

  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    if (skipNextSync.current) { skipNextSync.current = false; return; }
    const seq = ++syncSeq.current;
    const t = setTimeout(async () => {
      setRecalculating(true);
      setSimError(null);
      const res = await fetchSimulation(stRef.current);
      if (seq !== syncSeq.current) return;
      setRecalculating(false);
      if (!res.ok) return setSimError(res.error);
      setSt((p) => ({ ...p, simulation: res.simulation, explanationBullets: res.explanationBullets, explanationSource: "template", selectedSkuId: res.simulation.recommendations[0]?.skuId ?? p.selectedSkuId }));
    }, 300);
    return () => clearTimeout(t);
  }, [st.shocks, st.budgetInr, st.serviceLevel, st.allowExpedited, st.expeditedEtaDays, st.expeditedPremiumPct, st.simIterations, st.isCustomCatalog, st.activeSkus]);

  const selectPreset = useCallback((presetId: string) => {
    const found = PRESET_SCENARIOS.find((p) => p.id === presetId);
    if (!found) return;
    setError(null);
    setSt((p) => ({ ...p, activePresetId: found.id, budgetInr: found.budgetInr, serviceLevel: found.serviceLevel, shocks: found.shocks, message: found.sampleMessage, auditLog: buildInitialAudit(found), source: "preset", fallbackReason: undefined }));
  }, []);

  const analyzeMessage = useCallback(async () => {
    const trimmed = st.message.trim();
    if (!trimmed) return setError("Please paste a supplier email or disruption note first.");
    setLoading(true);
    setError(null);
    const result = await fetchAnalysis(st, trimmed);
    setLoading(false);
    if (!result.ok) return setError(result.error);
    syncSeq.current += 1;
    skipNextSync.current = true;
    const { data } = result;
    setSt((p) => ({ ...p, activePresetId: "custom", shocks: data.shocks, auditLog: data.auditLog, source: data.source, fallbackReason: data.fallbackReason, simulation: data.simulation, explanationBullets: data.explanationBullets, explanationSource: data.explanationSource, selectedSkuId: data.simulation.recommendations[0]?.skuId ?? p.selectedSkuId }));
  }, [st]);

  return { ...st, loading, recalculating, error, simError, csvError, selectPreset, analyzeMessage, ...buildSimpleSetters(setSt, setCsvError, initialSimulation), exportCsv: () => downloadPoCsv(st.simulation.recommendations) };
}
