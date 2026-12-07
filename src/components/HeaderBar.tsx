"use client";

import { useState } from "react";
import { Check, Download, Link2, Settings, ShieldAlert } from "lucide-react";
import { PRESET_SCENARIOS } from "@/data/presets";

interface HeaderBarProps {
  activePresetId: string;
  onSelectPreset: (id: string) => void;
  onExportCsv: () => void;
  onOpenSettings: () => void;
  hasRecommendations: boolean;
}

function BrandTitle() {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#4f46e5] text-white">
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">StockShield</h1>
          <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#4f46e5]">
            Demo Mode · Synthetic Data
          </span>
        </div>
        <p className="text-sm text-slate-600">
          Disruption-first procurement decision layer for Indian auto-component MSMEs
        </p>
      </div>
    </div>
  );
}

export function HeaderBar({
  activePresetId,
  onSelectPreset,
  onExportCsv,
  onOpenSettings,
  hasRecommendations,
}: HeaderBarProps) {
  const [copied, setCopied] = useState(false);
  const handleCopyLink = () => {
    if (typeof window === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <BrandTitle />
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Judge Mode Preset Scenarios">
          {PRESET_SCENARIOS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={activePresetId === preset.id}
              onClick={() => onSelectPreset(preset.id)}
              className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                activePresetId === preset.id ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5] hover:text-[#4f46e5]"
              }`}
            >
              {preset.label} <span className="ml-1 opacity-85">({preset.badge})</span>
            </button>
          ))}
          <button type="button" onClick={handleCopyLink} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" /> : <Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? "Copied Link" : "Copy Link"}
          </button>
          <button type="button" onClick={onExportCsv} disabled={!hasRecommendations} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export PO CSV
          </button>
          <button type="button" onClick={onOpenSettings} aria-label="Open simulation settings" className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Settings
          </button>
        </div>
      </div>
    </header>
  );
}
