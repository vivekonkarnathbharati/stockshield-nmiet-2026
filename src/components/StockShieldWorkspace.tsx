"use client";

import { useState } from "react";
import { AuditPanel } from "@/components/AuditPanel";
import { DisruptionPanel } from "@/components/DisruptionPanel";
import { FanChart } from "@/components/FanChart";
import { HeaderBar } from "@/components/HeaderBar";
import { ImpactStrip } from "@/components/ImpactStrip";
import { PortfolioMatrixTab } from "@/components/PortfolioMatrixTab";
import { PoTable } from "@/components/PoTable";
import { SkuCatalogTab } from "@/components/SkuCatalogTab";
import { useStockShield } from "@/hooks/useStockShield";
import type { SimulationSummary } from "@/lib/types";

type WorkspaceTab = "simulator" | "matrix" | "catalog";

const TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: "simulator", label: "Disruption & Order Plan" },
  { id: "matrix", label: "Portfolio & ABC-XYZ Matrix" },
  { id: "catalog", label: "32-SKU Catalog & Exposure" },
];

function SimulatorTabView({ s }: { s: ReturnType<typeof useStockShield> }) {
  const skuResult = s.simulation.skuResults[s.selectedSkuId] ?? Object.values(s.simulation.skuResults)[0];
  const skuMetrics = s.simulation.metricsMap[s.selectedSkuId] ?? Object.values(s.simulation.metricsMap)[0];

  return (
    <>
      <DisruptionPanel
        message={s.message}
        onMessageChange={s.setMessage}
        onAnalyze={s.analyzeMessage}
        loading={s.loading}
        error={s.error}
        budgetInr={s.budgetInr}
        onBudgetChange={s.setBudgetInr}
        serviceLevel={s.serviceLevel}
        onServiceLevelChange={s.setServiceLevel}
        allowExpedited={s.allowExpedited}
        onToggleExpedited={s.toggleExpedited}
        shocks={s.shocks}
        onRemoveShock={s.removeShock}
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {skuResult && skuMetrics && (
            <FanChart
              skus={s.activeSkus}
              selectedSkuId={s.selectedSkuId}
              onSelectSku={s.setSelectedSkuId}
              skuResult={skuResult}
              metrics={skuMetrics}
            />
          )}
        </div>
        <AuditPanel
          auditLog={s.auditLog}
          source={s.source}
          fallbackReason={s.fallbackReason}
          explanationBullets={s.explanationBullets}
          explanationSource={s.explanationSource}
          simulationIterations={s.simulation.simulationIterations}
        />
      </div>
      <PoTable recommendations={s.simulation.recommendations} abcXyzMap={s.simulation.abcXyzMap} onSelectSku={s.setSelectedSkuId} />
    </>
  );
}

export function StockShieldWorkspace({ initialSimulation }: { initialSimulation: SimulationSummary }) {
  const s = useStockShield(initialSimulation);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("simulator");

  const handleInspectSku = (skuId: string) => {
    s.setSelectedSkuId(skuId);
    setActiveTab("simulator");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderBar
        activePresetId={s.activePresetId}
        onSelectPreset={s.selectPreset}
        onExportCsv={s.exportCsv}
        hasRecommendations={s.simulation.recommendations.length > 0}
      />
      <main id="main-content" className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6">
        <ImpactStrip simulation={s.simulation} />
        <nav aria-label="Workspace Views" className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-[#4f46e5] text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        {activeTab === "simulator" && <SimulatorTabView s={s} />}
        {activeTab === "matrix" && <PortfolioMatrixTab skus={s.activeSkus} simulation={s.simulation} onInspectSku={handleInspectSku} />}
        {activeTab === "catalog" && (
          <SkuCatalogTab
            skus={s.activeSkus}
            isCustomCatalog={s.isCustomCatalog}
            csvError={s.csvError}
            onImportCsvText={s.importCsvText}
            onResetCatalog={s.resetCatalog}
            simulation={s.simulation}
            onInspectSku={handleInspectSku}
          />
        )}
      </main>
    </div>
  );
}
