"use client";

import { Download, ShieldAlert } from "lucide-react";
import { PRESET_SCENARIOS } from "@/data/presets";

interface HeaderBarProps {
  activePresetId: string;
  onSelectPreset: (id: string) => void;
  onExportCsv: () => void;
  hasRecommendations: boolean;
}

export function HeaderBar({
  activePresetId,
  onSelectPreset,
  onExportCsv,
  hasRecommendations,
}: HeaderBarProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#4f46e5] text-white">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              StockShield
            </h1>
            <p className="text-sm text-slate-600">
              Disruption-first procurement decision layer for Indian auto-component MSMEs
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Judge Mode Preset Scenarios">
          {PRESET_SCENARIOS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectPreset(preset.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "border-[#4f46e5] bg-[#4f46e5] text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5] hover:text-[#4f46e5]"
                }`}
              >
                {preset.label}{" "}
                <span className="ml-1 opacity-85">({preset.badge})</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onExportCsv}
            disabled={!hasRecommendations}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export PO CSV
          </button>
        </div>
      </div>
    </header>
  );
}
