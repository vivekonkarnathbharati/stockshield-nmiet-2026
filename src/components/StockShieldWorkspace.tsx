"use client";

import { useEffect, useState } from "react";
import { AuditPanel } from "@/components/AuditPanel";
import { BudgetFrontier } from "@/components/BudgetFrontier";
import { ContinuityTimeline } from "@/components/ContinuityTimeline";
import { DisruptionPanel } from "@/components/DisruptionPanel";
import { FanChart } from "@/components/FanChart";
import { HeaderBar } from "@/components/HeaderBar";
import { ImpactStrip } from "@/components/ImpactStrip";
import { PortfolioMatrixTab } from "@/components/PortfolioMatrixTab";
import { PoTable } from "@/components/PoTable";
import { SettingsModal, type ThemeMode } from "@/components/SettingsModal";
import { ShareModal } from "@/components/ShareModal";
import { Sidebar } from "@/components/Sidebar";
import { SkuCatalogTab } from "@/components/SkuCatalogTab";
import { ThreeStageStrip } from "@/components/ThreeStageStrip";
import { PRESET_SCENARIOS } from "@/data/presets";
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
    <div className="flex flex-col gap-5">
      <ThreeStageStrip simulation={s.simulation} />
      <DisruptionPanel
        message={s.message} onMessageChange={s.setMessage} onAnalyze={s.analyzeMessage} onLoadExample={s.loadExample}
        loading={s.loading} error={s.error} voiceLang={s.voiceLang} onVoiceLangChange={s.setVoiceLang}
        shocks={s.shocks} onRemoveShock={s.removeShock}
      />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {skuResult && skuMetrics && (
            <FanChart skus={s.activeSkus} selectedSkuId={s.selectedSkuId} onSelectSku={s.setSelectedSkuId} skuResult={skuResult} metrics={skuMetrics} recommendation={selectedRec} />
          )}
        </div>
        <AuditPanel
          auditLog={s.auditLog} source={s.source} fallbackReason={s.fallbackReason}
          explanationBullets={s.explanationBullets} explanationSource={s.explanationSource}
          simulationIterations={s.simulation.simulationIterations} skuCount={s.activeSkus.length}
          topRecommendation={s.simulation.recommendations[0]}
        />
      </div>
      <ContinuityTimeline skus={s.activeSkus} simulation={s.simulation} />
      <BudgetFrontier
        simulation={s.simulation}
        skus={s.activeSkus}
        budgetInr={s.budgetInr}
        onSelectBudget={s.setBudgetInr}
      />
      <PoTable
        skus={s.activeSkus} recommendations={s.simulation.recommendations} skuResults={s.simulation.skuResults}
        abcXyzMap={s.simulation.abcXyzMap} budgetInr={s.simulation.budgetInr}
        capitalUsedInr={s.simulation.capitalUsedInr} simulation={s.simulation} selectedSkuId={s.selectedSkuId}
        allowExpedited={s.allowExpedited} onEnableExpedited={s.toggleExpedited} onSelectSku={s.setSelectedSkuId}
      />
    </div>
  );
}

function WorkspaceTabBar({ activeTab, onSelect, skuCount }: { activeTab: WorkspaceTab; onSelect: (t: WorkspaceTab) => void; skuCount: number }) {
  const tabs: Array<{ id: WorkspaceTab; label: string }> = [
    TABS[0], TABS[1], { id: "catalog", label: `${skuCount}-SKU Catalog & Exposure` },
  ];
  return (
    <div aria-label="Workspace Views" className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" role="tablist">
      {tabs.map((tab) => (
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

function useThemeMode() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem("stockshield-theme") : null;
    const initial: ThemeMode = saved === "light" ? "light" : "dark";
    if (typeof document !== "undefined") document.documentElement.classList.toggle("theme-dark", initial === "dark");
    if (initial === "light") queueMicrotask(() => setTheme("light"));
  }, []);
  const onThemeChange = (next: ThemeMode) => {
    setTheme(next);
    if (typeof window !== "undefined") window.localStorage.setItem("stockshield-theme", next);
    if (typeof document !== "undefined") document.documentElement.classList.toggle("theme-dark", next === "dark");
  };
  return { theme, onThemeChange };
}

function WorkspaceModals(props: {
  s: ReturnType<typeof useStockShield>;
  settingsOpen: boolean;
  onCloseSettings: () => void;
  shareOpen: boolean;
  onCloseShare: () => void;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  activePresetLabel: string;
}) {
  const { s } = props;
  return (
    <>
      <SettingsModal
        open={props.settingsOpen} onClose={props.onCloseSettings}
        theme={props.theme} onThemeChange={props.onThemeChange}
        simIterations={s.simIterations} onSimIterationsChange={s.setSimIterations}
        expeditedEtaDays={s.expeditedEtaDays} onExpeditedEtaChange={s.setExpeditedEtaDays}
        expeditedPremiumPct={s.expeditedPremiumPct} onExpeditedPremiumChange={s.setExpeditedPremiumPct}
        voiceLang={s.voiceLang} onVoiceLangChange={s.setVoiceLang} onResetAll={s.resetAll}
      />
      <ShareModal open={props.shareOpen} onClose={props.onCloseShare} scenarioLabel={props.activePresetLabel} />
    </>
  );
}

function useResponsiveSidebar() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      queueMicrotask(() => setSidebarOpen(false));
    }
  }, []);
  return [sidebarOpen, setSidebarOpen] as const;
}

export function StockShieldWorkspace({ initialSimulation }: { initialSimulation: SimulationSummary }) {
  const s = useStockShield(initialSimulation);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("simulator");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useResponsiveSidebar();
  const { theme, onThemeChange } = useThemeMode();
  const activePresetLabel = PRESET_SCENARIOS.find((p) => p.id === s.activePresetId)?.label ?? "Custom Disruption";

  const handleInspectSku = (skuId: string) => {
    s.setSelectedSkuId(skuId);
    setActiveTab("simulator");
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-slate-50 text-slate-900">
      <HeaderBar
        sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebarOpen((p) => !p)}
        recalculating={s.recalculating} simIterations={s.simIterations} activePresetLabel={activePresetLabel}
      />
      <div className="flex w-full flex-1 flex-col lg:flex-row">
        <Sidebar
          open={sidebarOpen} activePresetId={s.activePresetId} onSelectPreset={s.selectPreset}
          budgetInr={s.budgetInr} onBudgetChange={s.setBudgetInr}
          serviceLevel={s.serviceLevel} onServiceLevelChange={s.setServiceLevel}
          allowExpedited={s.allowExpedited} onToggleExpedited={s.toggleExpedited}
          expeditedEtaDays={s.expeditedEtaDays} expeditedPremiumPct={s.expeditedPremiumPct}
          onExportCsv={s.exportCsv} hasRecommendations={s.simulation.recommendations.length > 0}
          onOpenSettings={() => setSettingsOpen(true)} onOpenShare={() => setShareOpen(true)} onResetAll={s.resetAll}
        />
        <main id="main-content" className="flex min-w-0 flex-1 flex-col gap-5 p-4 sm:p-6">
          <div className="sr-only" aria-live="polite">
            {s.recalculating ? "Recalculating simulation..." : `Simulation ready: weighted risk ${s.simulation.weightedRiskAfterPct}%`}
          </div>
          {s.simError && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">{s.simError} (showing previous result)</p>}
          <ImpactStrip simulation={s.simulation} />
          <WorkspaceTabBar activeTab={activeTab} onSelect={setActiveTab} skuCount={s.activeSkus.length} />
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
      </div>
      <WorkspaceModals
        s={s} settingsOpen={settingsOpen} onCloseSettings={() => setSettingsOpen(false)}
        shareOpen={shareOpen} onCloseShare={() => setShareOpen(false)}
        theme={theme} onThemeChange={onThemeChange} activePresetLabel={activePresetLabel}
      />
      <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-500">
        StockShield Demo · Synthetic manufacturing data · Simulation-based estimates · No purchase orders are executed
      </footer>
    </div>
  );
}
