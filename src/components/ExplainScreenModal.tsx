"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Loader2, Volume2, VolumeX } from "lucide-react";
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

function tryLocalSpeechFallback(text: string, lang: VoiceLang, onDone: () => void): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    return false;
  }
  const voices = typeof window.speechSynthesis.getVoices === "function" ? window.speechSynthesis.getVoices() : [];
  const prefix = lang.slice(0, 2).toLowerCase();
  const localVoice = voices.find((v) => v.localService && v.lang.toLowerCase().startsWith(prefix));
  if (lang !== "en-IN" && !localVoice) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    if (localVoice) utterance.voice = localVoice;
    utterance.onend = onDone;
    utterance.onerror = onDone;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

function haltExternalAudio(
  abortRef: React.MutableRefObject<AbortController | null>,
  audioRef: React.MutableRefObject<HTMLAudioElement | null>
): void {
  abortRef.current?.abort();
  abortRef.current = null;
  if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    audioRef.current = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
}

async function fetchTtsObjectUrl(text: string, lang: VoiceLang, signal: AbortSignal): Promise<string> {
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, lang }),
    signal,
  });
  if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
  return URL.createObjectURL(await res.blob());
}

function useNaturalAudioPlayback() {
  const [speaking, setSpeaking] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());

  const stop = useCallback(() => {
    haltExternalAudio(abortRef, audioRef);
    setLoadingAudio(false);
    setSpeaking(false);
  }, []);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      haltExternalAudio(abortRef, audioRef);
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const playUrl = (url: string) => {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => setSpeaking(false);
    audio.onerror = () => { setSpeaking(false); setAudioError("Audio playback failed in this browser."); };
    setSpeaking(true);
    void audio.play().catch(() => { setSpeaking(false); setAudioError("Browser blocked audio playback. Click Read Aloud again."); });
  };

  const toggleSpeak = async (text: string, lang: VoiceLang) => {
    if (speaking || loadingAudio) { stop(); return; }
    setAudioError(null);
    const key = `${lang}:${text}`;
    const cachedUrl = cacheRef.current.get(key);
    if (cachedUrl) { playUrl(cachedUrl); return; }

    const controller = new AbortController();
    abortRef.current = controller;
    setLoadingAudio(true);
    try {
      const url = await fetchTtsObjectUrl(text, lang, controller.signal);
      cacheRef.current.set(key, url);
      if (abortRef.current === controller) { setLoadingAudio(false); playUrl(url); }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setLoadingAudio(false);
      if (tryLocalSpeechFallback(text, lang, () => setSpeaking(false))) setSpeaking(true);
      else setAudioError("Native voice audio is temporarily unavailable. Check the text briefing above.");
    }
  };

  return { speaking, loadingAudio, audioError, clearError: () => setAudioError(null), toggleSpeak, stop };
}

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

function SpeakButton({ speaking, loading, onClick }: { speaking: boolean; loading: boolean; onClick: () => void }) {
  const Icon = loading ? Loader2 : speaking ? VolumeX : Volume2;
  const label = loading ? "Generating Voice..." : speaking ? "Stop Speaking" : "Read Aloud";
  return (
    <button type="button" onClick={onClick} aria-busy={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 font-semibold text-[#4f46e5] hover:bg-slate-50">
      <Icon className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
      {label}
    </button>
  );
}

function ExplainActionBar(props: {
  lang: VoiceLang;
  onLangChange: (next: VoiceLang) => void;
  speaking: boolean;
  loadingAudio: boolean;
  copied: boolean;
  onToggleSpeak: () => void;
  onCopy: () => void;
  onDownload: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 text-xs">
      <label htmlFor="explain-speech-lang" className="sr-only">Read aloud language</label>
      <select id="explain-speech-lang" aria-label="Read aloud language" value={props.lang} onChange={(e) => props.onLangChange(e.target.value as VoiceLang)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700">
        {VOICE_LANG_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.longLabel}</option>)}
      </select>
      <SpeakButton speaking={props.speaking} loading={props.loadingAudio} onClick={props.onToggleSpeak} />
      <button type="button" onClick={props.onCopy} className="inline-flex items-center gap-1.5 rounded-lg bg-[#4f46e5] px-3 py-2 font-semibold text-white hover:bg-[#4338ca]">
        {props.copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {props.copied ? "Copied Briefing" : "Copy Briefing"}
      </button>
      <button type="button" onClick={props.onDownload} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
        <Download className="h-3.5 w-3.5" aria-hidden="true" />Save .txt
      </button>
    </div>
  );
}

function ExplainSectionsBody({ explanation, lang, spokenText, audioError }: { explanation: ScreenExplanation; lang: VoiceLang; spokenText: string; audioError: string | null }) {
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
            {section.bullets.map((bullet, idx) => <li key={idx} className="leading-relaxed">• {bullet}</li>)}
          </ul>
        </section>
      ))}
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-950">
        <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Voice Narration Preview ({lang})</p>
        <p className="mt-1 leading-relaxed">{spokenText}</p>
      </div>
      {audioError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-800">{audioError}</p>}
    </div>
  );
}

/** Accessible live screen explainer dialog with Gemini natural EN/HI/MR speech playback. */
export function ExplainScreenModal({ open, onClose, context }: ExplainScreenModalProps) {
  const [lang, setLang] = useState<VoiceLang>("en-IN");
  const explanation = useMemo(() => buildScreenExplanation(context), [context]);
  const spokenText = explanation.spokenSummaries[lang];
  const fullText = useMemo(() => formatExplanationText(explanation, spokenText), [explanation, spokenText]);
  const { copied, copy, resetCopied } = useCopyToClipboard();
  const { speaking, loadingAudio, audioError, clearError, toggleSpeak, stop } = useNaturalAudioPlayback();

  const handleLangChange = (next: VoiceLang) => { stop(); clearError(); resetCopied(); setLang(next); };
  const handleClose = () => { stop(); onClose(); };

  return (
    <ModalDialog open={open} onClose={handleClose} titleId="explain-screen-title" title="Live Screen Briefing & Walkthrough" closeLabel="Close screen briefing" panelClassName="max-h-[90vh] max-w-2xl overflow-y-auto">
      <ExplainSectionsBody explanation={explanation} lang={lang} spokenText={spokenText} audioError={audioError} />
      <ExplainActionBar
        lang={lang} onLangChange={handleLangChange} speaking={speaking} loadingAudio={loadingAudio} copied={copied}
        onToggleSpeak={() => void toggleSpeak(spokenText, lang)} onCopy={() => void copy(fullText)}
        onDownload={() => downloadTextFile("stockshield-screen-briefing.txt", fullText, "text/plain;charset=utf-8;")}
      />
    </ModalDialog>
  );
}
