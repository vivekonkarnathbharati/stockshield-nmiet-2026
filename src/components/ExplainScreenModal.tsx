"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, Volume2, VolumeX } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { buildScreenExplanation, type ExplainScreenInput } from "@/lib/export/screenExplain";
import { downloadTextFile } from "@/lib/format";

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

function useSpeechPlayback(open: boolean) {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!open) cancelSpeech();
    return () => cancelSpeech();
  }, [open]);

  const toggleSpeak = (text: string) => {
    if (!canUseSpeechSynthesis()) return;
    if (speaking) {
      cancelSpeech();
      setSpeaking(false);
      return;
    }
    try {
      cancelSpeech();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-IN";
      utterance.rate = 1.0;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  };

  return { speaking, speechSupported: canUseSpeechSynthesis(), toggleSpeak };
}

/** Formats all sections and the headline into a single plain-text briefing for copy/download. */
function formatExplanationText(headline: string, sections: Array<{ title: string; bullets: string[] }>): string {
  return [
    "STOCKSHIELD — LIVE SCREEN BRIEFING",
    headline,
    "",
    ...sections.flatMap((sec) => [sec.title, ...sec.bullets.map((b) => `• ${b}`), ""]),
  ].join("\n");
}

function ExplainActionBar({
  speaking,
  speechSupported,
  copied,
  onToggleSpeak,
  onCopy,
  onDownload,
}: {
  speaking: boolean;
  speechSupported: boolean;
  copied: boolean;
  onToggleSpeak: () => void;
  onCopy: () => void;
  onDownload: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-3 text-xs">
      <button
        type="button"
        onClick={onToggleSpeak}
        disabled={!speechSupported}
        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 font-semibold text-[#4f46e5] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {speaking ? <VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
        {speaking ? "Stop Speaking" : "Read Aloud"}
      </button>
      <button
        type="button"
        onClick={onCopy}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#4f46e5] px-3 py-2 font-semibold text-white hover:bg-[#4338ca]"
      >
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {copied ? "Copied Briefing" : "Copy Briefing"}
      </button>
      <button
        type="button"
        onClick={onDownload}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Save .txt
      </button>
    </div>
  );
}

/** Accessible live screen explainer dialog summarizing all visible metrics, shocks, and POs. */
export function ExplainScreenModal({ open, onClose, context }: ExplainScreenModalProps) {
  const explanation = useMemo(() => buildScreenExplanation(context), [context]);
  const fullText = useMemo(
    () => formatExplanationText(explanation.headline, explanation.sections),
    [explanation]
  );
  const { copied, copy } = useCopyToClipboard();
  const { speaking, speechSupported, toggleSpeak } = useSpeechPlayback(open);

  const handleClose = () => {
    cancelSpeech();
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
      </div>

      <ExplainActionBar
        speaking={speaking}
        speechSupported={speechSupported}
        copied={copied}
        onToggleSpeak={() => toggleSpeak(explanation.spokenSummary)}
        onCopy={() => void copy(fullText)}
        onDownload={() => downloadTextFile("stockshield-screen-briefing.txt", fullText)}
      />
    </ModalDialog>
  );
}
