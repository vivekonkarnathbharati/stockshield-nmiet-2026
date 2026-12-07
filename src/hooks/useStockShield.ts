"use client";

import { useCallback, useMemo, useState } from "react";
import { PRESET_SCENARIOS } from "@/data/presets";
import { SKUS } from "@/data/skus";
import { buildTemplateBullets } from "@/lib/ai/explainer";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import type {
  AnalyzeResponse,
  AuditEntry,
  PoRecommendation,
  PresetScenario,
  ServiceLevel,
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
  aiBullets: string[] | null;
  explanationSource: "gemini" | "template";
}

function buildInitialAudit(preset: PresetScenario): AuditEntry[] {
  return preset.shocks.map((s) => ({
    target: s.targetId,
    proposed: `delay=${s.delayDays}d, mult=${s.demandMultiplier}x`,
    status: "accepted",
    reason: `Loaded from Judge Mode preset: ${preset.label}.`,
  }));
}

function downloadPoCsv(recommendations: PoRecommendation[]): void {
  const header = "SKU ID,Component,Supplier,Order Qty,Total Cost (INR),ETA (Days),Risk Before,Risk After,Expected Loss Avoided (INR)";
  const rows = recommendations.map((r) =>
    [r.skuId, `"${r.skuName}"`, r.supplierId, r.orderQty, r.totalCostInr, r.etaDays,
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

const INITIAL_STATE: WorkspaceState = {
  activePresetId: INITIAL_PRESET.id,
  budgetInr: INITIAL_PRESET.budgetInr,
  serviceLevel: INITIAL_PRESET.serviceLevel,
  shocks: INITIAL_PRESET.shocks,
  message: INITIAL_PRESET.sampleMessage,
  selectedSkuId: "SKU-001",
  auditLog: buildInitialAudit(INITIAL_PRESET),
  source: "preset",
  fallbackReason: undefined,
  aiBullets: null,
  explanationSource: "template",
};

async function requestShockAnalysis(
  message: string,
  budgetInr: number,
  serviceLevel: ServiceLevel
): Promise<{ ok: true; data: AnalyzeResponse } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, budgetInr, serviceLevel }),
    });
    const data = (await res.json()) as AnalyzeResponse & { error?: string };
    if (!res.ok) return { ok: false, error: data.error ?? "Failed to analyze disruption." };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Network error while contacting /api/analyze." };
  }
}

export function useStockShield() {
  const [st, setSt] = useState<WorkspaceState>(INITIAL_STATE);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const simulation = useMemo(
    () => runSimulationAndOptimize({
      skus: SKUS, shocks: st.shocks, serviceLevel: st.serviceLevel, budgetInr: st.budgetInr, iterations: 300,
    }),
    [st.shocks, st.serviceLevel, st.budgetInr]
  );

  const explanationBullets = useMemo(
    () => st.aiBullets ?? buildTemplateBullets(simulation),
    [st.aiBullets, simulation]
  );

  const selectPreset = useCallback((presetId: string) => {
    const found = PRESET_SCENARIOS.find((p) => p.id === presetId);
    if (!found) return;
    setError(null);
    setSt((prev) => ({
      ...prev, activePresetId: found.id, budgetInr: found.budgetInr, serviceLevel: found.serviceLevel,
      shocks: found.shocks, message: found.sampleMessage, auditLog: buildInitialAudit(found),
      source: "preset", fallbackReason: undefined, aiBullets: null, explanationSource: "template",
    }));
  }, []);

  const analyzeMessage = useCallback(async () => {
    const trimmed = st.message.trim();
    if (!trimmed) return setError("Please paste a supplier email or disruption note first.");
    setLoading(true);
    setError(null);
    const result = await requestShockAnalysis(trimmed, st.budgetInr, st.serviceLevel);
    setLoading(false);
    if (!result.ok) return setError(result.error);
    const { data } = result;
    setSt((prev) => ({
      ...prev, activePresetId: "custom", shocks: data.shocks, auditLog: data.auditLog,
      source: data.source, fallbackReason: data.fallbackReason, aiBullets: data.explanationBullets,
      explanationSource: data.explanationSource,
      selectedSkuId: data.simulation.recommendations[0]?.skuId ?? prev.selectedSkuId,
    }));
  }, [st.message, st.budgetInr, st.serviceLevel]);

  return {
    ...st, loading, error, simulation, explanationBullets, selectPreset, analyzeMessage,
    setMessage: (message: string) => setSt((p) => ({ ...p, message })),
    setBudgetInr: (budgetInr: number) => setSt((p) => ({ ...p, budgetInr })),
    setServiceLevel: (serviceLevel: ServiceLevel) => setSt((p) => ({ ...p, serviceLevel })),
    setSelectedSkuId: (selectedSkuId: string) => setSt((p) => ({ ...p, selectedSkuId })),
    removeShock: (idx: number) => setSt((p) => ({ ...p, shocks: p.shocks.filter((_, i) => i !== idx), aiBullets: null })),
    exportCsv: () => downloadPoCsv(simulation.recommendations),
  };
}
