"use client";

import { useState } from "react";
import { Check, Download, Link2, RotateCcw, Settings } from "lucide-react";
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
  onResetAll: () => void;
}

const SERVICE_LEVELS: readonly ServiceLevel[] = [90, 95, 99];

function PresetSection({ activePresetId, onSelectPreset }: { activePresetId: string; onSelectPreset: (id: string) => void }) {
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
              activePresetId === preset.id ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#4f46e5] hover:bg-white"
            }`}
          >
            <span>{preset.label}</span>
            <span className="text-[10px] opacity-85">{preset.badge}</span>
          </button>
        ))}
      </div>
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
          <span className="font-bold text-slate-900">₹{props.budgetInr.toLocaleString("en-IN")}</span>
        </label>
        <input id="budget-slider" type="range" min={30000} max={300000} step={10000} value={props.budgetInr} onChange={(e) => props.onBudgetChange(Number(e.target.value))} className="mt-2 w-full accent-[#4f46e5]" />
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

function ActionsSection({ onExportCsv, hasRecommendations, onOpenSettings, onResetAll }: Pick<SidebarProps, "onExportCsv" | "hasRecommendations" | "onOpenSettings" | "onResetAll">) {
  const [copied, setCopied] = useState(false);
  const handleCopyLink = () => {
    if (typeof window === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="space-y-2 border-t border-slate-200 pt-4">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tools &amp; Settings</p>
      <button type="button" onClick={onOpenSettings} aria-label="Open simulation settings" className="flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
        <Settings className="h-3.5 w-3.5" aria-hidden="true" />Simulation &amp; Voice Settings
      </button>
      <button type="button" onClick={onExportCsv} disabled={!hasRecommendations} className="flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50">
        <Download className="h-3.5 w-3.5" aria-hidden="true" />Export PO CSV
      </button>
      <button type="button" onClick={handleCopyLink} className="flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" /> : <Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
        {copied ? "Copied Share Link" : "Copy Share Link"}
      </button>
      <button type="button" onClick={onResetAll} className="flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />Reset All Defaults
      </button>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  return (
    <aside aria-label="Simulation Controls Sidebar" className={`${props.open ? "block" : "hidden"} w-full shrink-0 border-b border-slate-200 bg-white p-4 lg:block lg:w-72 lg:border-b-0 lg:border-r`}>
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
          onOpenSettings={props.onOpenSettings} onResetAll={props.onResetAll}
        />
      </div>
    </aside>
  );
}
