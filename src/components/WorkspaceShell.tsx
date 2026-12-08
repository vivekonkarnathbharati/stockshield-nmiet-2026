"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { useStockShield } from "@/hooks/useStockShield";
import type { ThemeMode } from "@/lib/types";

const SettingsModal = dynamic(() => import("@/components/SettingsModal").then((m) => m.SettingsModal));
const ShareModal = dynamic(() => import("@/components/ShareModal").then((m) => m.ShareModal));
const ExplainScreenModal = dynamic(() => import("@/components/ExplainScreenModal").then((m) => m.ExplainScreenModal));

export type WorkspaceTab = "simulator" | "matrix" | "catalog";

export function WorkspaceTabBar({
  activeTab,
  onSelect,
  skuCount,
}: {
  activeTab: WorkspaceTab;
  onSelect: (t: WorkspaceTab) => void;
  skuCount: number;
}) {
  const tabs: Array<{ id: WorkspaceTab; label: string }> = [
    { id: "simulator", label: "Disruption & Order Plan" },
    { id: "matrix", label: "Portfolio & ABC-XYZ Matrix" },
    { id: "catalog", label: `${skuCount}-SKU Catalog & Exposure` },
  ];
  return (
    <div aria-label="Workspace Views" className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`tab-${tab.id}`}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          aria-controls={`panel-${tab.id}`}
          onClick={() => onSelect(tab.id)}
          className={`min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === tab.id
              ? "bg-[#4f46e5] text-white"
              : "border border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5]"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function useThemeMode() {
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

export function useResponsiveSidebar() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      queueMicrotask(() => setSidebarOpen(false));
    }
  }, []);
  return [sidebarOpen, setSidebarOpen] as const;
}

export function WorkspaceModals(props: {
  s: ReturnType<typeof useStockShield>;
  settingsOpen: boolean;
  onCloseSettings: () => void;
  shareOpen: boolean;
  onCloseShare: () => void;
  explainOpen: boolean;
  onCloseExplain: () => void;
  activeTab: WorkspaceTab;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  activePresetLabel: string;
}) {
  const { s } = props;
  return (
    <>
      {props.settingsOpen && (
        <SettingsModal
          open
          onClose={props.onCloseSettings}
          theme={props.theme}
          onThemeChange={props.onThemeChange}
          simIterations={s.simIterations}
          onSimIterationsChange={s.setSimIterations}
          expeditedEtaDays={s.expeditedEtaDays}
          onExpeditedEtaChange={s.setExpeditedEtaDays}
          expeditedPremiumPct={s.expeditedPremiumPct}
          onExpeditedPremiumChange={s.setExpeditedPremiumPct}
          voiceLang={s.voiceLang}
          onVoiceLangChange={s.setVoiceLang}
          onResetAll={s.resetAll}
        />
      )}
      {props.shareOpen && (
        <ShareModal open onClose={props.onCloseShare} scenarioLabel={props.activePresetLabel} />
      )}
      {props.explainOpen && (
        <ExplainScreenModal
          open
          onClose={props.onCloseExplain}
          context={{
            presetLabel: props.activePresetLabel,
            activeTab: props.activeTab,
            selectedSkuId: s.selectedSkuId,
            serviceLevel: s.serviceLevel,
            budgetInr: s.budgetInr,
            shocks: s.shocks,
            skus: s.activeSkus,
            simulation: s.simulation,
            source: s.source,
            auditLog: s.auditLog,
          }}
        />
      )}
    </>
  );
}
