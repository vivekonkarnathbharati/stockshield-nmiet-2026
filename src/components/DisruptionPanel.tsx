"use client";

import { Sparkles, X } from "lucide-react";
import type { VoiceLang } from "@/components/SettingsModal";
import { VoiceAndFileBar } from "@/components/VoiceAndFileBar";
import type { ServiceLevel, SupplyShock } from "@/lib/types";

interface DisruptionPanelProps {
  message: string;
  onMessageChange: (val: string) => void;
  onAnalyze: () => void;
  onLoadExample: () => void;
  loading: boolean;
  error: string | null;
  budgetInr: number;
  onBudgetChange: (val: number) => void;
  serviceLevel: ServiceLevel;
  onServiceLevelChange: (val: ServiceLevel) => void;
  allowExpedited: boolean;
  onToggleExpedited: () => void;
  expeditedEtaDays: number;
  expeditedPremiumPct: number;
  voiceLang: VoiceLang;
  onVoiceLangChange: (val: VoiceLang) => void;
  shocks: SupplyShock[];
  onRemoveShock: (idx: number) => void;
}

const SERVICE_LEVELS: readonly ServiceLevel[] = [90, 95, 99];

function ExpeditedControl({
  allowExpedited, onToggleExpedited, expeditedEtaDays, expeditedPremiumPct,
}: {
  allowExpedited: boolean; onToggleExpedited: () => void; expeditedEtaDays: number; expeditedPremiumPct: number;
}) {
  return (
    <div>
      <span className="block text-xs font-semibold text-slate-700">Alternate / Expedited Sourcing</span>
      <button
        type="button"
        aria-pressed={allowExpedited}
        onClick={onToggleExpedited}
        className={`mt-1.5 min-h-[38px] w-full rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
          allowExpedited ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5]"
        }`}
      >
        {allowExpedited
          ? `Expedited ON (+${expeditedPremiumPct}% cost, ${expeditedEtaDays}d)`
          : `Enable Expedited (+${expeditedPremiumPct}% cost, ${expeditedEtaDays}d)`}
      </button>
      <p className="mt-1 text-[11px] text-slate-500">Assumes an eligible expedited route exists.</p>
    </div>
  );
}

function BudgetAndServiceControls(props: Pick<
  DisruptionPanelProps,
  "budgetInr" | "onBudgetChange" | "serviceLevel" | "onServiceLevelChange" | "allowExpedited" | "onToggleExpedited" | "expeditedEtaDays" | "expeditedPremiumPct"
>) {
  return (
    <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-3 sm:grid-cols-3">
      <div>
        <label htmlFor="budget-slider" className="flex items-center justify-between text-xs font-semibold text-slate-700">
          <span>Working Capital PO Budget</span>
          <span className="text-sm font-bold text-slate-900">₹{props.budgetInr.toLocaleString("en-IN")}</span>
        </label>
        <input id="budget-slider" type="range" min={30000} max={300000} step={10000} value={props.budgetInr} onChange={(e) => props.onBudgetChange(Number(e.target.value))} className="mt-2 w-full accent-[#4f46e5]" />
      </div>
      <div>
        <span className="block text-xs font-semibold text-slate-700">Target Cycle Service Level (Z-Score)</span>
        <div className="mt-1.5 flex gap-2" role="group" aria-label="Target Service Level">
          {SERVICE_LEVELS.map((sl) => (
            <button key={sl} type="button" aria-pressed={props.serviceLevel === sl} onClick={() => props.onServiceLevelChange(sl)} className={`min-h-[38px] flex-1 rounded-lg border py-1.5 text-xs font-semibold ${props.serviceLevel === sl ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5]"}`}>
              {sl}%
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-slate-500">Higher service levels require larger protective buffers.</p>
      </div>
      <ExpeditedControl allowExpedited={props.allowExpedited} onToggleExpedited={props.onToggleExpedited} expeditedEtaDays={props.expeditedEtaDays} expeditedPremiumPct={props.expeditedPremiumPct} />
    </div>
  );
}

function ShockChips({ shocks, onRemoveShock }: { shocks: SupplyShock[]; onRemoveShock: (idx: number) => void }) {
  if (shocks.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
      <span className="text-xs font-semibold text-slate-600">Active Shocks:</span>
      {shocks.map((shock, idx) => (
        <span key={`${shock.targetId}-${idx}`} className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-900">
          {shock.targetId}: +{shock.delayDays}d, {shock.demandMultiplier}x
          <button type="button" aria-label={`Remove shock ${shock.targetId}`} onClick={() => onRemoveShock(idx)} className="rounded-full p-0.5 hover:bg-indigo-200">
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ))}
    </div>
  );
}

export function DisruptionPanel(props: DisruptionPanelProps) {
  return (
    <section aria-label="Disruption Input and Controls" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-col gap-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="disruption-message" className="block text-sm font-semibold text-slate-900">
              Supplier Email, WhatsApp, or Voice Disruption Note
            </label>
            <span className="text-[11px] text-slate-500">Supports English, Hinglish, Hindi &amp; Marathi · Sent to Gemini for extraction</span>
          </div>
          <textarea
            id="disruption-message"
            rows={3}
            value={props.message}
            onChange={(e) => props.onMessageChange(e.target.value)}
            placeholder="Type, speak, or attach a supplier delay note in English, Hindi, or Marathi..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#4f46e5] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
          />
          <VoiceAndFileBar
            voiceLang={props.voiceLang}
            onVoiceLangChange={props.onVoiceLangChange}
            onTranscriptAppend={(t) => props.onMessageChange(props.message ? `${props.message.trim()} ${t}` : t)}
            onAttachFileText={(txt) => props.onMessageChange(txt.slice(0, 20_000))}
            onClearMessage={() => props.onMessageChange("")}
            onLoadExample={props.onLoadExample}
            charCount={props.message.length}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={props.onAnalyze} disabled={props.loading} className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#4f46e5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {props.loading ? "Analyzing Shock..." : "Analyze Shock (AI + Validator)"}
            </button>
            {props.error && <p role="alert" className="text-xs font-medium text-rose-700">{props.error}</p>}
          </div>
        </div>
        <BudgetAndServiceControls
          budgetInr={props.budgetInr} onBudgetChange={props.onBudgetChange}
          serviceLevel={props.serviceLevel} onServiceLevelChange={props.onServiceLevelChange}
          allowExpedited={props.allowExpedited} onToggleExpedited={props.onToggleExpedited}
          expeditedEtaDays={props.expeditedEtaDays} expeditedPremiumPct={props.expeditedPremiumPct}
        />
        <ShockChips shocks={props.shocks} onRemoveShock={props.onRemoveShock} />
      </div>
    </section>
  );
}
