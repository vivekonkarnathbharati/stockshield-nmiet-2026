"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { StockShieldLogo } from "@/components/StockShieldLogo";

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
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            aria-expanded={sidebarOpen}
            aria-controls="controls-sidebar"
            title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          >
            {sidebarOpen ? <PanelLeftClose className="h-4 w-4" aria-hidden="true" /> : <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />}
          </button>
          <StockShieldLogo className="h-9 w-9 shrink-0" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">StockShield</h1>
              <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#4f46e5]">
                Industrial Supply Chain Intelligence
              </span>
            </div>
            <p className="text-xs text-slate-600">Protecting Production. Empowering Decisions.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-700">
            {activePresetLabel}
          </span>
          <span className={`rounded-full border px-3 py-1 font-mono font-semibold ${recalculating ? "border-indigo-200 bg-indigo-50 text-[#4f46e5]" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            {recalculating ? `Recalculating ${simIterations}...` : `Ready · ${simIterations} CRN`}
          </span>
        </div>
      </div>
    </header>
  );
}
