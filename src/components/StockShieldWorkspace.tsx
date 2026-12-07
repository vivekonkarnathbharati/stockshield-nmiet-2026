"use client";

import { AuditPanel } from "@/components/AuditPanel";
import { DisruptionPanel } from "@/components/DisruptionPanel";
import { FanChart } from "@/components/FanChart";
import { HeaderBar } from "@/components/HeaderBar";
import { ImpactStrip } from "@/components/ImpactStrip";
import { PoTable } from "@/components/PoTable";
import { useStockShield } from "@/hooks/useStockShield";
import type { SimulationSummary } from "@/lib/types";

export function StockShieldWorkspace({
  initialSimulation,
}: {
  initialSimulation: SimulationSummary;
}) {
  const s = useStockShield(initialSimulation);
  const skuResult = s.simulation.skuResults[s.selectedSkuId] ?? Object.values(s.simulation.skuResults)[0];
  const skuMetrics = s.simulation.metricsMap[s.selectedSkuId] ?? Object.values(s.simulation.metricsMap)[0];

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
          shocks={s.shocks}
          onRemoveShock={s.removeShock}
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {skuResult && skuMetrics && (
              <FanChart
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

        <PoTable
          recommendations={s.simulation.recommendations}
          abcXyzMap={s.simulation.abcXyzMap}
          onSelectSku={s.setSelectedSkuId}
        />
      </main>
    </div>
  );
}
