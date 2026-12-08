"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  title: React.ReactNode;
  closeLabel: string;
  titleTag?: "h2" | "h3";
  panelClassName?: string;
  backdropClassName?: string;
  children: React.ReactNode;
}

function useModalEffects(open: boolean, onClose: () => void, closeRef: React.RefObject<HTMLButtonElement | null>) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      if (prevFocused?.isConnected) prevFocused.focus();
    };
  }, [open, closeRef]);
}

/** Accessible modal wrapper with focus management, Escape key close, and scroll lock. */
export function ModalDialog({
  open,
  onClose,
  titleId,
  title,
  closeLabel,
  titleTag = "h2",
  panelClassName = "max-w-md",
  backdropClassName = "bg-slate-950/65",
  children,
}: ModalDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalEffects(open, onClose, closeRef);

  if (!open) return null;
  const Heading = titleTag;

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${backdropClassName}`}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full rounded-xl border border-slate-200 bg-white p-5 shadow-lg ${panelClassName}`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <Heading id={titleId} className="text-base font-bold text-slate-900">
            {title}
          </Heading>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
