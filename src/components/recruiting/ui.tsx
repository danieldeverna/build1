"use client";

export { Modal } from "@/components/modal";
import Link from "next/link";
import { cn } from "@/lib/cn";
export const button = "button-secondary focus-ring";
export const primaryButton = "button-primary focus-ring";
export const input = "focus-ring mt-1.5 w-full rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)]";
export function Badge({
  children,
  tone = "neutral"
}: {
  children: React.ReactNode;
  tone?: "neutral" | "yellow" | "green" | "red";
}) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", tone === "yellow" ? "bg-[var(--warm-soft)] text-[var(--warm)]" : tone === "green" ? "bg-[var(--now-soft)] text-[var(--now)]" : tone === "red" ? "bg-[var(--danger-soft)] text-[var(--danger)]" : "bg-[var(--surface-subtle)] text-[var(--muted)]")}>{children}</span>;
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
  return <section className="card min-w-0 p-5 sm:p-6"><div className="mb-4 flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h2 className="font-bold tracking-[-.025em]">{title}</h2>{description && <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{description}</p>}</div>{action}</div>{children}</section>;
}
export function OpenLink({
  href,
  children = "View all"
}: {
  href: string;
  children?: React.ReactNode;
}) {
  return <Link href={href} className="focus-ring shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-[var(--accent)]">{children} ↗</Link>;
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
