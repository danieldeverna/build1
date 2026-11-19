import Link from "next/link";
import { BriefcaseBusiness } from "lucide-react";
import { localDateKey, recruitingMetrics, type RecruitingSnapshot } from "@/domain/recruiting";
const prettyDate = (value: string, withTime = false) => new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
  ...(withTime ? {
    hour: "numeric",
    minute: "2-digit"
  } : {})
}).format(new Date(value.length === 10 ? `${value}T12:00:00-05:00` : value));
export function RecruitingBrief({
  snapshot: s
}: {
  snapshot: RecruitingSnapshot | null;
}) {
  if (!s) return <section className="card mt-4 p-5"><h2 className="font-bold">Recruiting</h2><p className="mt-2 text-sm text-[var(--muted)]">Recruiting is temporarily unavailable. Other sources remain current.</p><Link href="/recruiting" className="mt-3 block text-xs font-semibold text-yellow-700 dark:text-yellow-300">Open recruiting ↗</Link></section>;
  const m = recruitingMetrics(s);
  const today = localDateKey();
  const calls = s.calls.filter(c => c.stage === "Scheduled" && localDateKey(new Date(c.startsAt)) === today);
  const deadline = m.deadlines[0];
  return <section className="card mt-4 border-yellow-200 p-5 dark:border-yellow-900"><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-sm font-bold"><BriefcaseBusiness size={17} className="text-yellow-600" />Recruiting today</h2><Link href="/recruiting" className="text-xs font-semibold text-yellow-700 dark:text-yellow-300">Open recruiting ↗</Link></div><div className="mt-4 grid gap-4 sm:grid-cols-3"><Link href="/recruiting/outreach"><p className="text-xl font-bold">{m.drafts}</p><p className="mt-1 text-xs text-[var(--muted)]">outreach drafts ready for review</p></Link><Link href="/recruiting/calls"><p className="text-xl font-bold">{calls.length}</p><p className="mt-1 text-xs text-[var(--muted)]">networking calls today</p></Link><Link href="/recruiting/applications"><p className="text-sm font-semibold">{deadline ? `${s.firms.find(f => f.id === deadline.firmId)?.name} · ${prettyDate(deadline.deadline)}` : "No upcoming deadlines recorded"}</p><p className="mt-1 text-xs text-[var(--muted)]">next application deadline</p></Link></div>{calls.length > 0 && <ul className="mt-4 space-y-2 border-t pt-4 text-sm">{calls.map(c => <li key={c.id}><Link href={`/recruiting/calls#${c.id}`}>{prettyDate(c.startsAt, true)} · {c.title} ↗</Link></li>)}</ul>}<p className="mt-4 text-[.65rem] text-[var(--muted)]">Recruiting source: {s.sync.connected ? s.sync.email : "saved records; Gmail checks disabled"}{s.sync.lastRun ? ` · Last check ${prettyDate(s.sync.lastRun, true)}` : " · No email check completed"}. Work task totals already include linked recruiting actions.</p></section>;
}
