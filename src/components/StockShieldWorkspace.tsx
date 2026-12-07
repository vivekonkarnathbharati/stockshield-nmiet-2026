"use client";

import { useState } from "react";
import { AuditPanel } from "@/components/AuditPanel";
import { DisruptionPanel } from "@/components/DisruptionPanel";
import { FanChart } from "@/components/FanChart";
import { HeaderBar } from "@/components/HeaderBar";
import { ImpactStrip } from "@/components/ImpactStrip";
import { PortfolioMatrixTab } from "@/components/PortfolioMatrixTab";
import { PoTable } from "@/components/PoTable";
import { SettingsModal } from "@/components/SettingsModal";
import { SkuCatalogTab } from "@/components/SkuCatalogTab";
import { ThreeStageStrip } from "@/components/ThreeStageStrip";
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
  const selectedRec = s.simulation.recommendations.find((r) => r.skuId === s.selectedSkuId);

  return (
    <>
      <ThreeStageStrip simulation={s.simulation} />
      <DisruptionPanel
        message={s.message} onMessageChange={s.setMessage} onAnalyze={s.analyzeMessage} onLoadExample={s.loadExample}
        loading={s.loading} error={s.error} budgetInr={s.budgetInr} onBudgetChange={s.setBudgetInr}
        serviceLevel={s.serviceLevel} onServiceLevelChange={s.setServiceLevel}
        allowExpedited={s.allowExpedited} onToggleExpedited={s.toggleExpedited}
        expeditedEtaDays={s.expeditedEtaDays} expeditedPremiumPct={s.expeditedPremiumPct}
        voiceLang={s.voiceLang} onVoiceLangChange={s.setVoiceLang} shocks={s.shocks} onRemoveShock={s.removeShock}
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {skuResult && skuMetrics && (
            <FanChart skus={s.activeSkus} selectedSkuId={s.selectedSkuId} onSelectSku={s.setSelectedSkuId} skuResult={skuResult} metrics={skuMetrics} recommendation={selectedRec} />
          )}
        </div>
        <AuditPanel
          auditLog={s.auditLog} source={s.source} fallbackReason={s.fallbackReason}
          explanationBullets={s.explanationBullets} explanationSource={s.explanationSource}
          simulationIterations={s.simulation.simulationIterations} topRecommendation={s.simulation.recommendations[0]}
        />
      </div>
      <PoTable
        skus={s.activeSkus} recommendations={s.simulation.recommendations} skuResults={s.simulation.skuResults}
        abcXyzMap={s.simulation.abcXyzMap} budgetInr={s.simulation.budgetInr}
        capitalUsedInr={s.simulation.capitalUsedInr} onSelectSku={s.setSelectedSkuId}
      />
    </>
  );
}

function WorkspaceTabBar({ activeTab, onSelect }: { activeTab: WorkspaceTab; onSelect: (t: WorkspaceTab) => void }) {
  return (
    <div aria-label="Workspace Views" className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" role="tablist">
      {TABS.map((tab) => (
        <button
          key={tab.id} id={`tab-${tab.id}`} type="button" role="tab"
          aria-selected={activeTab === tab.id} aria-controls={`panel-${tab.id}`} onClick={() => onSelect(tab.id)}
          className={`min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === tab.id ? "bg-[#4f46e5] text-white" : "border border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5]"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function StockShieldWorkspace({ initialSimulation }: { initialSimulation: SimulationSummary }) {
  const s = useStockShield(initialSimulation);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("simulator");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleInspectSku = (skuId: string) => {
    s.setSelectedSkuId(skuId);
    setActiveTab("simulator");
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <HeaderBar
        activePresetId={s.activePresetId} onSelectPreset={s.selectPreset}
        onExportCsv={s.exportCsv} onOpenSettings={() => setSettingsOpen(true)}
        hasRecommendations={s.simulation.recommendations.length > 0}
      />
      <main id="main-content" className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6">
        <div className="sr-only" aria-live="polite">
          {s.recalculating ? "Recalculating simulation..." : `Simulation ready: weighted risk ${s.simulation.weightedRiskAfterPct}%`}
        </div>
        {s.simError && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">{s.simError} (showing previous result)</p>}
        {s.recalculating && <p className="text-xs font-semibold text-[#4f46e5]">Recalculating {s.simIterations}-run simulation...</p>}
        <ImpactStrip simulation={s.simulation} />
        <WorkspaceTabBar activeTab={activeTab} onSelect={setActiveTab} />
        <div id={`panel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
          {activeTab === "simulator" && <SimulatorTabView s={s} />}
          {activeTab === "matrix" && <PortfolioMatrixTab skus={s.activeSkus} simulation={s.simulation} onInspectSku={handleInspectSku} />}
          {activeTab === "catalog" && (
            <SkuCatalogTab
              skus={s.activeSkus} isCustomCatalog={s.isCustomCatalog} csvError={s.csvError} csvSummary={s.csvSummary}
              onImportCsvText={s.importCsvText} onResetCatalog={s.resetCatalog} simulation={s.simulation} onInspectSku={handleInspectSku}
            />
          )}
        </div>
      </main>
      <SettingsModal
        open={settingsOpen} onClose={() => setSettingsOpen(false)}
        simIterations={s.simIterations} onSimIterationsChange={s.setSimIterations}
        expeditedEtaDays={s.expeditedEtaDays} onExpeditedEtaChange={s.setExpeditedEtaDays}
        expeditedPremiumPct={s.expeditedPremiumPct} onExpeditedPremiumChange={s.setExpeditedPremiumPct}
        voiceLang={s.voiceLang} onVoiceLangChange={s.setVoiceLang} onResetAll={s.resetAll}
      />
      <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-500">
        StockShield Demo · Synthetic manufacturing data · Simulation-based estimates · No purchase orders are executed
      </footer>
    </div>
  );
}
