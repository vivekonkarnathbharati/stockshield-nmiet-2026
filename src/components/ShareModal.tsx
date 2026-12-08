"use client";

import { useState } from "react";
import { Check, Copy, Mail, MessageCircle, Share2 } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";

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
  const [copied, setCopied] = useState(false);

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
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="share-title"
      title={<>Share Preset &amp; Controls</>}
      closeLabel="Close share dialog"
    >
      <ShareChannelRow waHref={waHref} mailHref={mailHref} onNativeShare={handleNativeShare} />
      <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 p-1.5">
        <input type="text" readOnly value={shareUrl} aria-label="Shareable scenario URL" className="min-w-0 flex-1 bg-transparent px-2 py-1 font-mono text-xs text-slate-800 focus:outline-none" />
        <button type="button" onClick={handleCopy} className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#4f46e5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4338ca]">
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </ModalDialog>
  );
}
