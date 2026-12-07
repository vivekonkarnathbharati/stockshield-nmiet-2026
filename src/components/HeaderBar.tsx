"use client";

import { Menu, ShieldAlert, X } from "lucide-react";

interface HeaderBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  recalculating: boolean;
  simIterations: number;
  activePresetLabel: string;
}

export function HeaderBar({
  sidebarOpen,
  onToggleSidebar,
  recalculating,
  simIterations,
  activePresetLabel,
}: HeaderBarProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? "Close controls sidebar" : "Open controls sidebar"}
            aria-expanded={sidebarOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
          >
            {sidebarOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#4f46e5] text-white">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">StockShield</h1>
              <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#4f46e5]">
                Demo Mode · Synthetic Data
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Disruption-first procurement decision layer for Indian auto-component MSMEs
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-700">
            Scenario: {activePresetLabel}
          </span>
          <span className={`rounded-full border px-3 py-1 font-semibold ${recalculating ? "border-indigo-200 bg-indigo-50 text-[#4f46e5]" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            {recalculating ? `Recalculating ${simIterations} runs...` : `Ready · ${simIterations} CRN runs`}
          </span>
        </div>
      </div>
    </header>
  );
}
