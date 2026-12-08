"use client";

import { Moon, RotateCcw, Sun } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { VOICE_LANG_OPTIONS } from "@/lib/constants";
import type { ThemeMode, VoiceLang } from "@/lib/types";

export type { ThemeMode, VoiceLang };

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onThemeChange: (val: ThemeMode) => void;
  simIterations: number;
  onSimIterationsChange: (val: number) => void;
  expeditedEtaDays: number;
  onExpeditedEtaChange: (val: number) => void;
  expeditedPremiumPct: number;
  onExpeditedPremiumChange: (val: number) => void;
  voiceLang: VoiceLang;
  onVoiceLangChange: (val: VoiceLang) => void;
  onResetAll: () => void;
}

const ITERATION_OPTIONS = [300, 500, 800] as const;

function SettingsFields(props: Omit<SettingsModalProps, "open" | "onClose" | "onResetAll">) {
  return (
    <div className="mt-4 space-y-4 text-xs">
      <div>
        <span className="block font-semibold text-slate-700">Appearance Theme</span>
        <div className="mt-1.5 flex gap-2" role="group" aria-label="Appearance Theme">
          <button type="button" aria-pressed={props.theme === "dark"} onClick={() => props.onThemeChange("dark")} className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-1.5 font-semibold ${props.theme === "dark" ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-300 text-slate-700"}`}>
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />Midnight Navy (Dark)
          </button>
          <button type="button" aria-pressed={props.theme === "light"} onClick={() => props.onThemeChange("light")} className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-1.5 font-semibold ${props.theme === "light" ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-300 text-slate-700"}`}>
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />Classic Bright (Light)
          </button>
        </div>
      </div>
      <div>
        <span className="block font-semibold text-slate-700">Monte Carlo Precision (Seeded CRN Runs)</span>
        <div className="mt-1.5 flex gap-2">
          {ITERATION_OPTIONS.map((n) => (
            <button key={n} type="button" aria-pressed={props.simIterations === n} onClick={() => props.onSimIterationsChange(n)} className={`flex-1 rounded-lg border py-1.5 font-semibold ${props.simIterations === n ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-300 text-slate-700"}`}>
              {n} runs
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="set-exp-eta" className="block font-semibold text-slate-700">Expedited ETA (Days)</label>
          <input id="set-exp-eta" type="number" min={2} max={5} value={props.expeditedEtaDays} onChange={(e) => props.onExpeditedEtaChange(Math.min(5, Math.max(2, Number(e.target.value) || 3)))} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
        </div>
        <div>
          <label htmlFor="set-exp-prem" className="block font-semibold text-slate-700">Expedited Premium (%)</label>
          <input id="set-exp-prem" type="number" min={15} max={40} value={props.expeditedPremiumPct} onChange={(e) => props.onExpeditedPremiumChange(Math.min(40, Math.max(15, Number(e.target.value) || 25)))} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
        </div>
      </div>
      <div>
        <label htmlFor="set-voice-lang" className="block font-semibold text-slate-700">Default Voice Recognition Language</label>
        <select id="set-voice-lang" value={props.voiceLang} onChange={(e) => props.onVoiceLangChange(e.target.value as VoiceLang)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
          {VOICE_LANG_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.longLabel}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function SettingsModal(props: SettingsModalProps) {
  return (
    <ModalDialog
      open={props.open}
      onClose={props.onClose}
      titleId="settings-title"
      title={<>Simulation &amp; Appearance Settings</>}
      closeLabel="Close settings"
      backdropClassName="bg-slate-950/60"
    >
      <SettingsFields
        theme={props.theme} onThemeChange={props.onThemeChange}
        simIterations={props.simIterations} onSimIterationsChange={props.onSimIterationsChange}
        expeditedEtaDays={props.expeditedEtaDays} onExpeditedEtaChange={props.onExpeditedEtaChange}
        expeditedPremiumPct={props.expeditedPremiumPct} onExpeditedPremiumChange={props.onExpeditedPremiumChange}
        voiceLang={props.voiceLang} onVoiceLangChange={props.onVoiceLangChange}
      />
      <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-3">
        <button type="button" onClick={() => { props.onResetAll(); props.onClose(); }} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset All Defaults
        </button>
        <button type="button" onClick={props.onClose} className="rounded-lg bg-[#4f46e5] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca]">Done</button>
      </div>
    </ModalDialog>
  );
}
