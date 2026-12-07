"use client";

import { useEffect, useRef } from "react";
import { Moon, RotateCcw, Sun, X } from "lucide-react";

export type VoiceLang = "en-IN" | "hi-IN" | "mr-IN";
export type ThemeMode = "dark" | "light";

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
          <option value="en-IN">English / Hinglish (en-IN)</option>
          <option value="hi-IN">Hindi (hi-IN)</option>
          <option value="mr-IN">Marathi (mr-IN)</option>
        </select>
      </div>
    </div>
  );
}

export function SettingsModal(props: SettingsModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const { open, onClose } = props;

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="settings-title" className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="settings-title" className="text-base font-bold text-slate-900">Simulation &amp; Appearance Settings</h2>
          <button ref={closeRef} type="button" onClick={props.onClose} aria-label="Close settings" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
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
      </div>
    </div>
  );
}
