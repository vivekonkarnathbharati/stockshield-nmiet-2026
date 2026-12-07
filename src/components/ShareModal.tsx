"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Mail, MessageCircle, Share2, X } from "lucide-react";

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  scenarioLabel: string;
}

function ShareChannelRow({ waHref, mailHref, onNativeShare }: { waHref: string; mailHref: string; onNativeShare: () => void }) {
  return (
    <div className="mt-4 flex flex-wrap gap-2 text-xs">
      <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-semibold text-emerald-700 hover:bg-slate-50">
        <MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp
      </a>
      <a href={mailHref} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
        <Mail className="h-4 w-4" aria-hidden="true" />Email
      </a>
      <button type="button" onClick={onNativeShare} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
        <Share2 className="h-4 w-4" aria-hidden="true" />System Share
      </button>
    </div>
  );
}

export function ShareModal({ open, onClose, scenarioLabel }: ShareModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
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

  if (!open) return null;

  const shareUrl = typeof window !== "undefined" ? window.location.href : "https://stockshield-nmiet-2026.vercel.app/";
  const shareText = `StockShield Scenario (${scenarioLabel}): ${shareUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(`StockShield Scenario: ${scenarioLabel}`)}&body=${encodeURIComponent(shareText)}`;

  const handleCopy = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const handleNativeShare = () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title: `StockShield — ${scenarioLabel}`, text: shareText, url: shareUrl });
    }
  };

  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="share-title" className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="share-title" className="text-base font-bold text-slate-900">Share Preset &amp; Controls</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close share dialog" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <ShareChannelRow waHref={waHref} mailHref={mailHref} onNativeShare={handleNativeShare} />
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 p-1.5">
          <input type="text" readOnly value={shareUrl} aria-label="Shareable scenario URL" className="min-w-0 flex-1 bg-transparent px-2 py-1 font-mono text-xs text-slate-800 focus:outline-none" />
          <button type="button" onClick={handleCopy} className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#4f46e5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca]">
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
