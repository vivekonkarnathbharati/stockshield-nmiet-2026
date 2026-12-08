"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, Mic, MicOff, Paperclip, Sparkles } from "lucide-react";
import { MAX_BODY_BYTES, MAX_MESSAGE_CHARS, VOICE_LANG_OPTIONS } from "@/lib/constants";
import type { VoiceLang } from "@/lib/types";

interface VoiceAndFileBarProps {
  voiceLang: VoiceLang;
  onVoiceLangChange: (lang: VoiceLang) => void;
  onTranscriptAppend: (text: string) => void;
  onAttachFileText: (text: string) => void;
  onClearMessage: () => void;
  onLoadExample: () => void;
  charCount: number;
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop?: () => void;
  abort?: () => void;
}

interface SpeechHandlers {
  voiceLang: VoiceLang;
  onTranscript: (text: string) => void;
  setListening: (v: boolean) => void;
  setNote: (v: string | null) => void;
  recRef: React.RefObject<SpeechRecLike | null>;
}

function toggleSpeechRecognition({ voiceLang, onTranscript, setListening, setNote, recRef }: SpeechHandlers) {
  if (recRef.current) {
    recRef.current.stop?.();
    recRef.current = null;
    setListening(false);
    return;
  }
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  const Rec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  if (!Rec) return setNote("Voice input unsupported in this browser — type or attach a file.");

  setNote(null);
  const rec = new Rec();
  rec.lang = voiceLang;
  rec.interimResults = false;
  rec.onresult = (e) => {
    const spoken = e.results?.[0]?.[0]?.transcript?.trim();
    if (spoken) onTranscript(spoken);
  };
  rec.onerror = () => {
    recRef.current = null;
    setListening(false);
    setNote("Mic permission denied or unavailable.");
  };
  rec.onend = () => {
    recRef.current = null;
    setListening(false);
  };
  try {
    recRef.current = rec;
    setListening(true);
    rec.start();
  } catch {
    recRef.current = null;
    setListening(false);
    setNote("Unable to start voice recognition.");
  }
}

export function VoiceAndFileBar(props: VoiceAndFileBarProps) {
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recRef = useRef<SpeechRecLike | null>(null);

  useEffect(() => () => recRef.current?.abort?.(), []);

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="voice-lang-select" className="sr-only">Voice input language</label>
        <select id="voice-lang-select" value={props.voiceLang} onChange={(e) => props.onVoiceLangChange(e.target.value as VoiceLang)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-medium text-slate-700">
          {VOICE_LANG_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.shortLabel}</option>
          ))}
        </select>

        <button
          type="button"
          aria-pressed={listening}
          onClick={() => toggleSpeechRecognition({ voiceLang: props.voiceLang, onTranscript: props.onTranscriptAppend, setListening, setNote: setVoiceNote, recRef })}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold ${listening ? "border-rose-600 bg-rose-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-[#4f46e5]"}`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Mic className="h-3.5 w-3.5" aria-hidden="true" />}
          {listening ? "Listening..." : "Speak"}
        </button>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 focus-within:ring-2 focus-within:ring-[#4f46e5] hover:border-[#4f46e5]">
          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
          Attach .txt/.eml
          <input
            type="file" accept=".txt,.eml,.md,text/plain" className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (file.size > MAX_BODY_BYTES) return setVoiceNote("Attached file exceeds 20 KB limit.");
              setVoiceNote(null);
              void file.text().then(props.onAttachFileText).catch(() => setVoiceNote("Failed to read attached file."));
            }}
          />
        </label>

        <button type="button" onClick={props.onLoadExample} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50">
          <Sparkles className="h-3 w-3" aria-hidden="true" />Example
        </button>
        <button type="button" onClick={props.onClearMessage} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50">
          <Eraser className="h-3 w-3" aria-hidden="true" />Clear
        </button>
      </div>

      <div className="flex items-center gap-3">
        {voiceNote && <span role="status" className="font-medium text-amber-800">{voiceNote}</span>}
        <span className={`font-mono ${props.charCount > MAX_MESSAGE_CHARS - 500 ? "font-semibold text-amber-700" : "text-slate-500"}`}>
          {props.charCount.toLocaleString("en-IN")} / {MAX_MESSAGE_CHARS.toLocaleString("en-IN")} chars
        </span>
      </div>
    </div>
  );
}
