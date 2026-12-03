"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export function Modal({ title, description, children, onClose, className, fallbackFocus }: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
  fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    const fallback = fallbackFocus?.current;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-dialog-autofocus]")?.focus();
    return () => {
      dialog.close();
      if (document.activeElement === document.body) {
        const target = trigger instanceof HTMLElement && trigger !== document.body && trigger.isConnected ? trigger : fallback;
        target?.focus({ preventScroll: true });
      }
    };
  }, [fallbackFocus]);

  return <dialog ref={dialogRef} className={cn("app-dialog", className)} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <header className="app-dialog-header">
      <div className="min-w-0 py-1.5">
        <h2 id={titleId} className="text-lg font-bold [overflow-wrap:anywhere]">{title}</h2>
        {description && <p id={descriptionId} className="mt-1 text-sm text-[var(--muted)]">{description}</p>}
      </div>
      <button type="button" aria-label="Close dialog" onClick={onClose} className="focus-ring grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[var(--surface-subtle)]"><X size={18} aria-hidden="true" /></button>
    </header>
    <div className="p-4 sm:p-5">{children}</div>
  </dialog>;
}
