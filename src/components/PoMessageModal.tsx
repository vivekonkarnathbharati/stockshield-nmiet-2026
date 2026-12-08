"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Copy, MessageCircle, X } from "lucide-react";
import { buildDraftText, type DraftIntent, type DraftLang } from "@/lib/export/poMessageDrafts";
import type { PoRecommendation } from "@/lib/types";

interface PoMessageModalProps {
  open: boolean;
  rec: PoRecommendation | null;
  onClose: () => void;
}

const INTENTS: ReadonlyArray<{ id: DraftIntent; label: string }> = [
  { id: "expedite", label: "Expedite" },
  { id: "split", label: "Split Delivery" },
  { id: "confirm", label: "Confirm Dispatch" },
];

const LANGS: ReadonlyArray<{ id: DraftLang; label: string }> = [
  { id: "en", label: "English" },
  { id: "hinglish", label: "Hinglish" },
  { id: "mr", label: "Marathi" },
];

function OptionGroup<T extends string>({
  label, options, value, onChange,
}: { label: string; options: ReadonlyArray<{ id: T; label: string }>; value: T; onChange: (val: T) => void }) {
  return (
    <div>
      <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">{label}</span>
      <div className="mt-1.5 flex gap-1.5" role="group" aria-label={label}>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            aria-pressed={value === opt.id}
            onClick={() => onChange(opt.id)}
            className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
              value === opt.id ? "border-[#4f46e5] bg-[#4f46e5] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function PoFactsBar({ rec }: { rec: PoRecommendation }) {
  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-2.5 text-xs text-indigo-950">
      <p className="font-bold">{rec.skuId} · {rec.skuName}</p>
      <p className="mt-0.5 font-mono text-[11px] text-slate-700">
        {rec.supplierId} · Qty: {rec.orderQty.toLocaleString("en-IN")} · Cost: ₹{rec.totalCostInr.toLocaleString("en-IN")} · ETA: {rec.etaDays}d ({rec.isExpedited ? "Expedited" : "Standard"})
      </p>
    </div>
  );
}

function DraftActionsBar({ copied, waHref, onCopy }: { copied: boolean; waHref: string; onCopy: () => void }) {
  return (
    <div className="flex flex-wrap gap-2 pt-1 text-xs">
      <button type="button" onClick={onCopy} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#4f46e5] px-3 py-2 font-semibold text-white hover:bg-[#4338ca]">
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {copied ? "Copied Draft" : "Copy Draft"}
      </button>
      <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-semibold text-emerald-700 hover:bg-slate-50">
        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />Open in WhatsApp
      </a>
    </div>
  );
}

export function PoMessageModal({ open, rec, onClose }: PoMessageModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [intent, setIntent] = useState<DraftIntent>("expedite");
  const [lang, setLang] = useState<DraftLang>("en");
  const [copied, setCopied] = useState(false);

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

  if (!open || !rec) return null;

  const draft = buildDraftText(rec, intent, lang);
  const waHref = `https://wa.me/?text=${encodeURIComponent(draft)}`;
  const handleCopy = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(draft).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="po-message-modal-title" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="po-message-modal-title" className="text-base font-bold text-slate-900">Supplier Action Copilot</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close supplier message dialog" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-4 space-y-3">
          <PoFactsBar rec={rec} />
          <OptionGroup label="Message Intent" options={INTENTS} value={intent} onChange={(v) => { setCopied(false); setIntent(v); }} />
          <OptionGroup label="Language" options={LANGS} value={lang} onChange={(v) => { setCopied(false); setLang(v); }} />
          <div>
            <label htmlFor="po-draft-preview" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Generated Draft</label>
            <textarea id="po-draft-preview" readOnly value={draft} className="mt-1.5 h-36 w-full resize-none rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 focus:border-[#4f46e5] focus:outline-none" />
          </div>
          <p className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-950">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Review commercial terms before sending.
          </p>
          <DraftActionsBar copied={copied} waHref={waHref} onCopy={handleCopy} />
        </div>
      </div>
    </div>
  );
}
