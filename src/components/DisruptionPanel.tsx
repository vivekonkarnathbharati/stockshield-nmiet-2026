"use client";

import { Sparkles, X } from "lucide-react";
import type { VoiceLang } from "@/components/SettingsModal";
import { VoiceAndFileBar } from "@/components/VoiceAndFileBar";
import type { SupplyShock } from "@/lib/types";

interface DisruptionPanelProps {
  message: string;
  onMessageChange: (val: string) => void;
  onAnalyze: () => void;
  onLoadExample: () => void;
  loading: boolean;
  error: string | null;
  voiceLang: VoiceLang;
  onVoiceLangChange: (val: VoiceLang) => void;
  shocks: SupplyShock[];
  onRemoveShock: (idx: number) => void;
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
      <div className="flex flex-col gap-3">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="disruption-message" className="block text-sm font-semibold text-slate-900">
              Supplier Email, WhatsApp, or Voice Disruption Note
            </label>
            <span className="text-[11px] text-slate-500">Supports English, Hinglish, Hindi &amp; Marathi · Sent to Gemini for extraction</span>
          </div>
          <textarea
            id="disruption-message"
            value={props.message}
            onChange={(e) => props.onMessageChange(e.target.value)}
            placeholder="Type, speak, or attach a supplier delay note in English, Hindi, or Marathi..."
            className="mt-1.5 h-24 w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#4f46e5] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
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
        <ShockChips shocks={props.shocks} onRemoveShock={props.onRemoveShock} />
      </div>
    </section>
  );
}
