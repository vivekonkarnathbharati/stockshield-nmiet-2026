"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PRESET_SCENARIOS } from "@/data/presets";
import { buildTemplateBullets } from "@/lib/ai/template";
import type {
  AnalyzeResponse,
  AuditEntry,
  PoRecommendation,
  PresetScenario,
  ServiceLevel,
  SimulationSummary,
  SupplyShock,
} from "@/lib/types";

const INITIAL_PRESET = PRESET_SCENARIOS[1];

interface WorkspaceState {
  activePresetId: string;
  budgetInr: number;
  serviceLevel: ServiceLevel;
  shocks: SupplyShock[];
  message: string;
  selectedSkuId: string;
  auditLog: AuditEntry[];
  source: "preset" | "gemini" | "fallback";
  fallbackReason?: string;
  explanationBullets: string[];
  explanationSource: "gemini" | "template";
  simulation: SimulationSummary;
}

function buildInitialAudit(preset: PresetScenario): AuditEntry[] {
  return preset.shocks.map((s) => ({
    target: s.targetId,
    proposed: `delay=${s.delayDays}d, mult=${s.demandMultiplier}x`,
    status: "accepted",
    reason: `Loaded from Judge Mode preset: ${preset.label}.`,
    evidenceQuote: s.evidenceQuote,
  }));
}

function createInitialState(initialSimulation: SimulationSummary): WorkspaceState {
  return {
    activePresetId: INITIAL_PRESET.id,
    budgetInr: INITIAL_PRESET.budgetInr,
    serviceLevel: INITIAL_PRESET.serviceLevel,
    shocks: INITIAL_PRESET.shocks,
    message: INITIAL_PRESET.sampleMessage,
    selectedSkuId: initialSimulation.recommendations[0]?.skuId ?? "SKU-001",
    auditLog: buildInitialAudit(INITIAL_PRESET),
    source: "preset",
    fallbackReason: undefined,
    explanationBullets: buildTemplateBullets(initialSimulation),
    explanationSource: "template",
    simulation: initialSimulation,
  };
}

function downloadPoCsv(recommendations: PoRecommendation[]): void {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = "SKU ID,Component,Supplier,Order Qty,Total Cost (INR),ETA (Days),Risk Before,Risk After,SKU Loss Proxy Avoided (INR)";
  const rows = recommendations.map((r) =>
    [esc(r.skuId), esc(r.skuName), esc(r.supplierId), r.orderQty, r.totalCostInr, r.etaDays,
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

async function fetchSimulation(shocks: SupplyShock[], budgetInr: number, serviceLevel: ServiceLevel) {
  try {
    const res = await fetch("/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shocks, budgetInr, serviceLevel }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { simulation: SimulationSummary; explanationBullets: string[] };
  } catch {
    return null;
  }
}

async function fetchAnalysis(message: string, budgetInr: number, serviceLevel: ServiceLevel) {
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, budgetInr, serviceLevel }),
    });
    const data = (await res.json()) as AnalyzeResponse & { error?: string };
    if (!res.ok) return { ok: false as const, error: data.error ?? "Failed to analyze disruption." };
    return { ok: true as const, data };
  } catch {
    return { ok: false as const, error: "Network error while contacting /api/analyze." };
  }
}

export function useStockShield(initialSimulation: SimulationSummary) {
  const [st, setSt] = useState<WorkspaceState>(() => createInitialState(initialSimulation));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const syncSeq = useRef(0);

  useEffect(() => {
    const seq = ++syncSeq.current;
    const t = setTimeout(async () => {
      const res = await fetchSimulation(st.shocks, st.budgetInr, st.serviceLevel);
      if (!res || seq !== syncSeq.current) return;
      setSt((prev) => ({
        ...prev,
        simulation: res.simulation,
        explanationBullets: res.explanationBullets,
        explanationSource: "template",
        selectedSkuId: res.simulation.recommendations[0]?.skuId ?? prev.selectedSkuId,
      }));
    }, 120);
    return () => clearTimeout(t);
  }, [st.shocks, st.budgetInr, st.serviceLevel]);

  const selectPreset = useCallback((presetId: string) => {
    const found = PRESET_SCENARIOS.find((p) => p.id === presetId);
    if (!found) return;
    setError(null);
    setSt((p) => ({
      ...p, activePresetId: found.id, budgetInr: found.budgetInr, serviceLevel: found.serviceLevel,
      shocks: found.shocks, message: found.sampleMessage, auditLog: buildInitialAudit(found),
      source: "preset", fallbackReason: undefined,
    }));
  }, []);

  const analyzeMessage = useCallback(async () => {
    const trimmed = st.message.trim();
    if (!trimmed) return setError("Please paste a supplier email or disruption note first.");
    setLoading(true);
    setError(null);
    const result = await fetchAnalysis(trimmed, st.budgetInr, st.serviceLevel);
    setLoading(false);
    if (!result.ok) return setError(result.error);
    const { data } = result;
    syncSeq.current += 1;
    setSt((p) => ({
      ...p, activePresetId: "custom", shocks: data.shocks, auditLog: data.auditLog,
      source: data.source, fallbackReason: data.fallbackReason, simulation: data.simulation,
      explanationBullets: data.explanationBullets, explanationSource: data.explanationSource,
      selectedSkuId: data.simulation.recommendations[0]?.skuId ?? p.selectedSkuId,
    }));
  }, [st.message, st.budgetInr, st.serviceLevel]);

  return {
    ...st, loading, error, selectPreset, analyzeMessage,
    setMessage: (message: string) => setSt((p) => ({ ...p, message })),
    setBudgetInr: (budgetInr: number) => setSt((p) => ({ ...p, budgetInr })),
    setServiceLevel: (serviceLevel: ServiceLevel) => setSt((p) => ({ ...p, serviceLevel })),
    setSelectedSkuId: (selectedSkuId: string) => setSt((p) => ({ ...p, selectedSkuId })),
    removeShock: (idx: number) => setSt((p) => ({ ...p, shocks: p.shocks.filter((_, i) => i !== idx) })),
    exportCsv: () => downloadPoCsv(st.simulation.recommendations),
  };
}
