"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, Volume2, VolumeX } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { VOICE_LANG_OPTIONS } from "@/lib/constants";
import { buildScreenExplanation, type ExplainScreenInput, type ScreenExplanation } from "@/lib/export/screenExplain";
import { downloadTextFile } from "@/lib/format";
import type { VoiceLang } from "@/lib/types";

interface ExplainScreenModalProps {
  open: boolean;
  onClose: () => void;
  context: ExplainScreenInput;
}

function canUseSpeechSynthesis(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

function cancelSpeech(): void {
  if (!canUseSpeechSynthesis()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore speech cancellation errors in sandboxed browsers */
  }
}

function findMatchingVoice(lang: VoiceLang): SpeechSynthesisVoice | undefined {
  if (!canUseSpeechSynthesis() || typeof window.speechSynthesis.getVoices !== "function") return undefined;
  const voices = window.speechSynthesis.getVoices();
  const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
  if (exact) return exact;
  const prefix = lang.slice(0, 2).toLowerCase();
  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
}

function useSpeechPlayback(open: boolean) {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!open) cancelSpeech();
    return () => cancelSpeech();
  }, [open]);

  const stop = () => {
    cancelSpeech();
    setSpeaking(false);
  };

  const toggleSpeak = (text: string, lang: VoiceLang) => {
    if (!canUseSpeechSynthesis()) return;
    if (speaking) {
      stop();
      return;
    }
    try {
      cancelSpeech();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      const voice = findMatchingVoice(lang);
      if (voice) utterance.voice = voice;
      utterance.rate = 1.0;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  };

  return { speaking, speechSupported: canUseSpeechSynthesis(), toggleSpeak, stop };
}

/** Formats all sections, the headline, and the active spoken script into a plain-text briefing. */
function formatExplanationText(explanation: ScreenExplanation, spokenText: string): string {
  return [
    "STOCKSHIELD — LIVE SCREEN BRIEFING",
    explanation.headline,
    "",
    ...explanation.sections.flatMap((sec) => [sec.title, ...sec.bullets.map((b) => `• ${b}`), ""]),
    "Voice Narration Script:",
    spokenText,
  ].join("\n");
}

function SpeechLangSelect({ lang, onLangChange }: { lang: VoiceLang; onLangChange: (next: VoiceLang) => void }) {
  return (
    <>
      <label htmlFor="explain-speech-lang" className="sr-only">
        Read aloud language
      </label>
      <select
        id="explain-speech-lang"
        aria-label="Read aloud language"
        value={lang}
        onChange={(e) => onLangChange(e.target.value as VoiceLang)}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700"
      >
        {VOICE_LANG_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.longLabel}
          </option>
        ))}
      </select>
    </>
  );
}

function ExplainActionBar(props: {
  lang: VoiceLang;
  onLangChange: (next: VoiceLang) => void;
  speaking: boolean;
  speechSupported: boolean;
  copied: boolean;
  onToggleSpeak: () => void;
  onCopy: () => void;
  onDownload: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 text-xs">
      <SpeechLangSelect lang={props.lang} onLangChange={props.onLangChange} />
      <button
        type="button"
        onClick={props.onToggleSpeak}
        disabled={!props.speechSupported}
        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 font-semibold text-[#4f46e5] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {props.speaking ? <VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
        {props.speaking ? "Stop Speaking" : "Read Aloud"}
      </button>
      <button
        type="button"
        onClick={props.onCopy}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#4f46e5] px-3 py-2 font-semibold text-white hover:bg-[#4338ca]"
      >
        {props.copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {props.copied ? "Copied Briefing" : "Copy Briefing"}
      </button>
      <button
        type="button"
        onClick={props.onDownload}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Save .txt
      </button>
    </div>
  );
}

function ExplainSectionsBody({
  explanation,
  lang,
  spokenText,
}: {
  explanation: ScreenExplanation;
  lang: VoiceLang;
  spokenText: string;
}) {
  return (
    <div className="mt-4 space-y-3 text-xs">
      <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-indigo-950">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#4f46e5]">Executive Summary</p>
        <p className="mt-1 font-medium leading-relaxed">{explanation.headline}</p>
      </div>
      {explanation.sections.map((section) => (
        <section key={section.title} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <h3 className="font-bold text-slate-900">{section.title}</h3>
          <ul className="mt-1.5 space-y-1 text-slate-700">
            {section.bullets.map((bullet, idx) => (
              <li key={idx} className="leading-relaxed">• {bullet}</li>
            ))}
          </ul>
        </section>
      ))}
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-950">
        <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
          Voice Narration Preview ({lang})
        </p>
        <p className="mt-1 leading-relaxed">{spokenText}</p>
      </div>
    </div>
  );
}

/** Accessible live screen explainer dialog with EN/HI/MR read-aloud support. */
export function ExplainScreenModal({ open, onClose, context }: ExplainScreenModalProps) {
  const [lang, setLang] = useState<VoiceLang>("en-IN");
  const explanation = useMemo(() => buildScreenExplanation(context), [context]);
  const spokenText = explanation.spokenSummaries[lang];
  const fullText = useMemo(() => formatExplanationText(explanation, spokenText), [explanation, spokenText]);
  const { copied, copy, resetCopied } = useCopyToClipboard();
  const { speaking, speechSupported, toggleSpeak, stop } = useSpeechPlayback(open);

  const handleLangChange = (next: VoiceLang) => {
    stop();
    resetCopied();
    setLang(next);
  };

  const handleClose = () => {
    stop();
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      titleId="explain-screen-title"
      title="Live Screen Briefing & Walkthrough"
      closeLabel="Close screen briefing"
      panelClassName="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <ExplainSectionsBody explanation={explanation} lang={lang} spokenText={spokenText} />
      <ExplainActionBar
        lang={lang}
        onLangChange={handleLangChange}
        speaking={speaking}
        speechSupported={speechSupported}
        copied={copied}
        onToggleSpeak={() => toggleSpeak(spokenText, lang)}
        onCopy={() => void copy(fullText)}
        onDownload={() => downloadTextFile("stockshield-screen-briefing.txt", fullText)}
      />
    </ModalDialog>
  );
}
