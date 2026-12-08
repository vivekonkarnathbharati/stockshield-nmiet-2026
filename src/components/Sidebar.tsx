"use client";

import { memo } from "react";
import { Download, Link2, RotateCcw, Settings } from "lucide-react";
import { PRESET_SCENARIOS } from "@/data/presets";
import type { ServiceLevel } from "@/lib/types";

interface SidebarProps {
  open: boolean;
  activePresetId: string;
  onSelectPreset: (id: string) => void;
  budgetInr: number;
  onBudgetChange: (val: number) => void;
  serviceLevel: ServiceLevel;
  onServiceLevelChange: (val: ServiceLevel) => void;
  allowExpedited: boolean;
  onToggleExpedited: () => void;
  expeditedEtaDays: number;
  expeditedPremiumPct: number;
  onExportCsv: () => void;
  hasRecommendations: boolean;
  onOpenSettings: () => void;
  onOpenShare: () => void;
  onResetAll: () => void;
}

const SERVICE_LEVELS: readonly ServiceLevel[] = [90, 95, 99];
const QUICK_BUDGETS: ReadonlyArray<{ label: string; val: number }> = [
  { label: "₹90k", val: 90000 },
  { label: "₹2L", val: 200000 },
  { label: "₹3.5L", val: 350000 },
  { label: "₹5L", val: 500000 },
];

function PresetSection({ activePresetId, onSelectPreset }: { activePresetId: string; onSelectPreset: (id: string) => void }) {
  const activePreset = PRESET_SCENARIOS.find((p) => p.id === activePresetId);
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Scenario Presets</p>
      <div className="mt-2 flex flex-col gap-1.5" role="group" aria-label="Judge Mode Preset Scenarios">
        {PRESET_SCENARIOS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={activePresetId === preset.id}
            onClick={() => onSelectPreset(preset.id)}
            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
              activePresetId === preset.id ? "border-[#4f46e5] bg-[#4f46e5] text-white shadow-xs" : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#4f46e5] hover:bg-slate-50"
            }`}
          >
            <span>{preset.label}</span>
            <span className="rounded bg-black/10 px-1.5 py-0.5 text-[10px]">{preset.badge}</span>
          </button>
        ))}
      </div>
      {activePreset && <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{activePreset.description}</p>}
    </div>
  );
}

function ControlsSection(props: Pick<
  SidebarProps,
  "budgetInr" | "onBudgetChange" | "serviceLevel" | "onServiceLevelChange" | "allowExpedited" | "onToggleExpedited" | "expeditedEtaDays" | "expeditedPremiumPct"
>) {
  return (
    <div className="space-y-4 border-t border-slate-200 pt-4">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Policy &amp; Capital Controls</p>
      <div>
        <label htmlFor="budget-slider" className="flex items-center justify-between text-xs font-semibold text-slate-700">
          <span>Working Capital PO Budget</span>
          <span className="font-mono font-bold text-slate-900">₹{props.budgetInr.toLocaleString("en-IN")}</span>
        </label>
        <input id="budget-slider" type="range" min={50000} max={1000000} step={10000} value={props.budgetInr} onChange={(e) => props.onBudgetChange(Number(e.target.value))} className="mt-2 w-full accent-[#4f46e5]" />
        <div className="mt-1.5 flex gap-1.5">
          {QUICK_BUDGETS.map((q) => (
            <button key={q.val} type="button" onClick={() => props.onBudgetChange(q.val)} className={`flex-1 rounded border py-1 text-[11px] font-semibold ${props.budgetInr === q.val ? "border-[#4f46e5] bg-indigo-50 text-indigo-900" : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#4f46e5]"}`}>
              {q.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="block text-xs font-semibold text-slate-700">Target Cycle Service Level (Z-Score)</span>
        <div className="mt-1.5 flex gap-1.5" role="group" aria-label="Target Service Level">
          {SERVICE_LEVELS.map((sl) => (
            <button key={sl} type="button" aria-pressed={props.serviceLevel === sl} onClick={() => props.onServiceLevelChange(sl)} className={`min-h-[36px] flex-1 rounded-lg border py-1 text-xs font-semibold ${props.serviceLevel === sl ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5]"}`}>
              {sl}%
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="block text-xs font-semibold text-slate-700">Alternate / Expedited Sourcing</span>
        <button type="button" aria-pressed={props.allowExpedited} onClick={props.onToggleExpedited} className={`mt-1.5 min-h-[38px] w-full rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${props.allowExpedited ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5]"}`}>
          {props.allowExpedited ? `Expedited ON (+${props.expeditedPremiumPct}%, ${props.expeditedEtaDays}d)` : `Enable Expedited (+${props.expeditedPremiumPct}%, ${props.expeditedEtaDays}d)`}
        </button>
      </div>
    </div>
  );
}

function ActionsSection({ onExportCsv, hasRecommendations, onOpenSettings, onOpenShare, onResetAll }: Pick<SidebarProps, "onExportCsv" | "hasRecommendations" | "onOpenSettings" | "onOpenShare" | "onResetAll">) {
  return (
    <div className="space-y-2 border-t border-slate-200 pt-4">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tools &amp; Settings</p>
      <button type="button" onClick={onOpenSettings} className="flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
        <Settings className="h-3.5 w-3.5" aria-hidden="true" />Open Simulation Settings
      </button>
      <button type="button" onClick={onExportCsv} disabled={!hasRecommendations} className="flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50">
        <Download className="h-3.5 w-3.5" aria-hidden="true" />Export PO CSV
      </button>
      <button type="button" onClick={onOpenShare} className="flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />Share Scenario Link
      </button>
      <button type="button" onClick={onResetAll} className="flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />Reset All Defaults
      </button>
    </div>
  );
}

export const Sidebar = memo(function Sidebar(props: SidebarProps) {
  return (
    <aside id="controls-sidebar" aria-label="Simulation Controls Sidebar" className={`${props.open ? "block" : "hidden"} w-full shrink-0 border-b border-slate-200 bg-white p-4 lg:sticky lg:top-[61px] lg:max-h-[calc(100vh-61px)] lg:w-72 lg:self-start lg:overflow-y-auto lg:border-b-0 lg:border-r`}>
      <div className="space-y-5">
        <PresetSection activePresetId={props.activePresetId} onSelectPreset={props.onSelectPreset} />
        <ControlsSection
          budgetInr={props.budgetInr} onBudgetChange={props.onBudgetChange}
          serviceLevel={props.serviceLevel} onServiceLevelChange={props.onServiceLevelChange}
          allowExpedited={props.allowExpedited} onToggleExpedited={props.onToggleExpedited}
          expeditedEtaDays={props.expeditedEtaDays} expeditedPremiumPct={props.expeditedPremiumPct}
        />
        <ActionsSection
          onExportCsv={props.onExportCsv} hasRecommendations={props.hasRecommendations}
          onOpenSettings={props.onOpenSettings} onOpenShare={props.onOpenShare} onResetAll={props.onResetAll}
        />
      </div>
    </aside>
  );
});
