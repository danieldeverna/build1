"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
export const button = "focus-ring inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition hover:bg-[var(--surface-subtle)] disabled:cursor-wait disabled:opacity-50";
export const yellowButton = button + " border-transparent bg-yellow-400 text-slate-950 hover:bg-yellow-300";
export const input = "focus-ring mt-1.5 w-full rounded-xl border bg-[var(--surface-subtle)] px-3 py-2.5 text-sm text-[var(--foreground)]";
export function Badge({
  children,
  tone = "neutral"
}: {
  children: React.ReactNode;
  tone?: "neutral" | "yellow" | "green" | "red";
}) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-[.68rem] font-semibold", tone === "yellow" ? "bg-yellow-100 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200" : tone === "green" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200" : tone === "red" ? "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-200" : "bg-[var(--surface-subtle)] text-[var(--muted)]")}>{children}</span>;
}
export function Empty({
  title,
  children
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return <div className="rounded-2xl border border-dashed p-7 text-center"><p className="text-sm font-semibold">{title}</p>{children && <div className="mt-2 text-sm leading-6 text-[var(--muted)]">{children}</div>}</div>;
}
export function Section({
  title,
  description,
  children,
  action
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return <section className="card min-w-0 p-5 sm:p-6"><div className="mb-5 flex items-start justify-between gap-4"><div><h2 className="font-bold tracking-[-.025em]">{title}</h2>{description && <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{description}</p>}</div>{action}</div>{children}</section>;
}
export function OpenLink({
  href,
  children = "View all"
}: {
  href: string;
  children?: React.ReactNode;
}) {
  return <Link href={href} className="focus-ring shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-yellow-700 dark:text-yellow-300">{children} ↗</Link>;
}
export function Modal({
  title,
  onClose,
  children
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={onClose} onClick={e => {
    if (e.target === ref.current) onClose();
  }} className="m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border bg-[var(--surface)] p-0 text-[var(--foreground)] shadow-2xl backdrop:bg-black/55"><div className="sticky top-0 z-10 flex items-center justify-between border-b bg-[var(--surface)] px-6 py-4"><h2 className="text-lg font-bold">{title}</h2><button type="button" aria-label="Close dialog" onClick={onClose} className="focus-ring rounded-lg p-2"><X size={18} /></button></div><div className="p-6">{children}</div></dialog>;
}
export function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  options,
  required = false,
  wide = false
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  options?: {
    value: string;
    label: string;
  }[];
  required?: boolean;
  wide?: boolean;
}) {
  return <label className={cn("block text-xs font-semibold text-[var(--muted)]", wide && "sm:col-span-2")}>{label}{options ? <select name={name} value={value} required={required} onChange={e => onChange(e.target.value)} className={input}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select> : type === "textarea" ? <textarea name={name} value={value} onChange={e => onChange(e.target.value)} rows={5} required={required} className={input} /> : <input name={name} type={type} value={value} onChange={e => onChange(e.target.value)} required={required} className={input} />}</label>;
}
export function prettyDate(value: string, withTime = false) {
  if (!value) return "No date";
  const date = new Date(value.length === 10 ? `${value}T12:00:00-05:00` : value);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    ...(withTime ? {
      hour: "numeric",
      minute: "2-digit"
    } : {
      year: "numeric"
    })
  }).format(date);
}
