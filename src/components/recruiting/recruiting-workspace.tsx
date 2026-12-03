"use client";

import { ArrowUpRight, ChevronRight, Download, FileSpreadsheet, Plus, RefreshCw, Search, BookOpenCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { dateKeyInTimeZone } from "@/domain/morning-brief";
import { recruitingMetrics, csvEncode, type RecruitingSnapshot, type Contact, type Application, type Firm, type Call } from "@/domain/recruiting";
import { Badge, button, Empty, input, OpenLink, Section, primaryButton, prettyDate } from "./ui";
import { RecordEditor } from "./record-editor";
import { ContactsView, ApplicationsView, FirmsView, CallsView } from "./trackers";
import { OutreachView, PreparationView, SettingsView, ImportDialog } from "./workflows";
export type Perform = (action: string, data?: unknown, id?: string) => Promise<{
  ok: boolean;
  result?: unknown;
}>;
type Edit = {
  kind: "firm" | "contact" | "application" | "call";
  record?: Firm | Contact | Application | Call;
  suggested?: boolean;
};
const tabs = [{
  key: "overview",
  label: "Overview"
}, {
  key: "contacts",
  label: "Networking"
}, {
  key: "applications",
  label: "Applications"
}, {
  key: "outreach",
  label: "Outreach"
}, {
  key: "calls",
  label: "Calls"
}, {
  key: "firms",
  label: "Firm information"
}, {
  key: "prep",
  label: "Technical prep"
}, {
  key: "settings",
  label: "Preferences"
}];
export function RecruitingWorkspace({
  initial: s,
  section
}: {
  initial: RecruitingSnapshot;
  section: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<Edit | null>(null);
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState("");
  const perform: Perform = useCallback(async (action, data, id) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/recruiting", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          action,
          data,
          id
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save that change.");
      window.dispatchEvent(new Event("jarvis:recruiting-changed"));
      setNotice(action === "run" ? result.result?.message || "Checks completed." : action === "task" ? "Task is available in Work." : "Saved.");
      startTransition(() => router.refresh());
      return {
        ok: true,
        result: result.result
      };
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save that change.");
      return {
        ok: false
      };
    } finally {
      setBusy(false);
    }
  }, [router]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch("/api/recruiting", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          action: "daily"
        })
      }).then(r => r.json()).then(r => {
        if (r.result?.state && r.result.state !== "skipped") router.refresh();
      }).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [router]);
  const metrics = recruitingMetrics(s);
  const working = busy || pending;
  const firmName = (id: string) => s.firms.find(f => f.id === id)?.name ?? "Unknown firm";
  const add = () => setEdit({
    kind: section === "applications" ? "application" : section === "firms" ? "firm" : section === "calls" ? "call" : "contact"
  });
  function exportData() {
    const rows = section === "applications" ? [["Firm", "Role", "Group", "Office", "Cycle", "Stage", "Deadline", "Link", "Notes"], ...s.applications.map(a => [firmName(a.firmId), a.role, a.group, a.office, a.cycle, a.stage, a.deadline, a.url, a.notes])] : [["Industry", "Firm", "Group", "Role", "Name", "Email", "Email origin", "Status", "Office", "Profile", "Notes"], ...s.contacts.map(c => [s.firms.find(f => f.id === c.firmId)?.industry ?? "", firmName(c.firmId), c.group, c.role, c.name, c.email, c.emailOrigin, c.stage, c.office, c.profileUrl, c.notes])];
    const url = URL.createObjectURL(new Blob([csvEncode(rows)], {
      type: "text/csv;charset=utf-8"
    }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `jarvis-${section === "applications" ? "applications" : "contacts"}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="recruiting-space min-w-0 [overflow-wrap:anywhere]">
    <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <h1 className="page-title">Recruiting</h1>
      <div className="flex flex-wrap items-center gap-2">
        <details className="relative">
          <summary className="button-secondary focus-ring cursor-pointer list-none">Manage</summary>
          <div className="absolute top-full z-20 mt-1 grid w-max max-w-[calc(100vw-2rem)] gap-1 rounded-[var(--radius)] border bg-[var(--surface-elevated)] p-2">
            <button className={button} onClick={() => setImporting(true)}><FileSpreadsheet size={15} />Import workbook</button>
            <button className={button} onClick={() => void perform("run")} disabled={working}><RefreshCw size={15} className={working ? "motion-safe:animate-spin" : ""} />Run checks</button>
          </div>
        </details>
        <button className={primaryButton} onClick={add}><Plus size={16} />{section === "applications" ? "Add application" : section === "firms" ? "Add firm" : section === "calls" ? "Schedule call" : "Add contact"}</button>
      </div>
    </header>
    <nav aria-label="Recruiting sections" className="card mb-4 p-1.5">
      <label className="flex flex-wrap items-center gap-2 px-2 sm:hidden">
        <span className="text-xs font-bold text-[var(--muted)]">Section</span>
        <select className="focus-ring min-h-11 min-w-0 flex-1 rounded-md bg-[var(--surface-subtle)] px-3 text-sm font-bold" value={section} onChange={event => router.push(event.target.value === "overview" ? "/recruiting" : `/recruiting/${event.target.value}`)}>
          {tabs.map(tab => <option key={tab.key} value={tab.key}>{tab.label}</option>)}
        </select>
      </label>
      <div className="hidden flex-wrap gap-1 sm:flex">{tabs.map(tab => <Link key={tab.key} href={tab.key === "overview" ? "/recruiting" : `/recruiting/${tab.key}`} aria-current={section === tab.key ? "page" : undefined}
        className={`focus-ring inline-flex min-h-11 items-center rounded-md px-2.5 text-sm font-semibold ${section === tab.key ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--muted)] hover:bg-[var(--surface-subtle)]"}`}>{tab.label}</Link>)}</div>
    </nav>
    {section === "overview" && <>
      <RecruitingNextAction snapshot={s} deadline={metrics.deadlines[0]} />
      <dl className="mb-4 grid grid-cols-2 gap-2 border-y py-2 sm:grid-cols-4">
        {[{ label: "In your network", value: metrics.contacts }, { label: "Outreach ready", value: metrics.drafts }, { label: "Active applications", value: metrics.applications }, { label: "Upcoming calls", value: metrics.calls }].map(({ label, value }) => <div key={label} className="flex flex-wrap items-baseline gap-x-2 px-2 py-1">
          <dt className="order-2 text-xs text-[var(--muted)]">{label}</dt><dd className="data-text text-base font-bold">{value}</dd>
        </div>)}
      </dl>
    </>}
    {notice && <p role="status" className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{notice}<button className="ml-3 text-xs underline" onClick={() => setNotice("")}>Dismiss</button></p>}
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:bg-rose-950 dark:text-rose-200">{error}</p>}
    {section === "overview" ? <Overview s={s} addContact={() => setEdit({
      kind: "contact"
    })} /> : null}
    {["contacts", "applications", "firms"].includes(section) && <div className="mb-4 flex items-center justify-between gap-3"><label className="relative w-full max-w-md"><span className="sr-only">Search recruiting</span><Search size={16} className="absolute left-3 top-3.5 text-[var(--muted)]" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${section}…`} className={input + " !mt-0 pl-10"} /></label>{section !== "firms" && <button className={button} onClick={exportData}><Download size={14} /><span className="hidden sm:inline">Export CSV</span></button>}</div>}
    {section === "contacts" && <ContactsView s={s} search={search} edit={record => setEdit({
      kind: "contact",
      record
    })} perform={perform} busy={working} />}
    {section === "applications" && <ApplicationsView s={s} search={search} edit={record => setEdit({
      kind: "application",
      record
    })} perform={perform} busy={working} />}
    {section === "firms" && <FirmsView s={s} search={search} edit={record => setEdit({
      kind: "firm",
      record
    })} addSuggestion={() => setEdit({
      kind: "firm",
      suggested: true
    })} />}
    {section === "calls" && <CallsView s={s} edit={record => setEdit({
      kind: "call",
      record
    })} perform={perform} busy={working} />}
    {section === "outreach" && <OutreachView s={s} perform={perform} busy={working} />}
    {section === "prep" && <PreparationView s={s} perform={perform} busy={working} />}
    {section === "settings" && <SettingsView s={s} perform={perform} busy={working} />}
    <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-[var(--surface-subtle)] px-4 py-3 text-xs text-[var(--muted)]"><span>{s.sync.running ? "Recruiting checks are running" : s.sync.connected ? `Gmail: ${s.sync.email}` : "Gmail recruiting checks are not enabled"}{s.sync.lastRun ? ` · Last check ${prettyDate(s.sync.lastRun, true)}` : ""}</span><Link href="/recruiting/settings" className="font-semibold text-[var(--accent)]">Connection and schedule settings</Link></footer>
    {edit && <RecordEditor kind={edit.kind} record={edit.record} suggested={edit.suggested} s={s} busy={working} perform={perform} close={() => setEdit(null)} />}
    {importing && <ImportDialog close={() => setImporting(false)} perform={perform} />}
  </div>;
}
function RecruitingNextAction({ snapshot, deadline }: { snapshot: RecruitingSnapshot; deadline?: Application }) {
  const now = new Date().toISOString();
  const call = snapshot.calls.filter(item => item.stage === "Scheduled" && item.endsAt > now).sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const draft = snapshot.drafts.find(item => ["Draft", "Copied"].includes(item.state) && snapshot.contacts.some(contact => contact.id === item.contactId && contact.email && contact.emailOrigin !== "Inferred" && !["Paused", "Closed"].includes(contact.stage)));
  const callIsFirst = call && (!deadline?.deadline || dateKeyInTimeZone(new Date(call.startsAt)) <= deadline.deadline.slice(0, 10));
  const next = callIsFirst ? { label: "Upcoming call", title: call.title, detail: prettyDate(call.startsAt, true), href: `/recruiting/calls#${call.id}`, action: "Prepare for call" }
    : deadline?.deadline ? { label: "Application deadline", title: deadline.role, detail: `${snapshot.firms.find(firm => firm.id === deadline.firmId)?.name ?? "Unknown firm"} · ${prettyDate(deadline.deadline)}`, href: "/recruiting/applications", action: "Review applications" }
    : draft ? { label: "Outreach draft", title: snapshot.contacts.find(contact => contact.id === draft.contactId)?.name ?? "Draft ready", detail: draft.kind, href: `/recruiting/outreach#${draft.id}`, action: "Review draft" }
    : null;
  if (!next) return null;
  return <section aria-label="Next recruiting action" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] bg-[var(--accent-soft)] p-4">
    <div className="min-w-0"><p className="text-xs font-bold text-[var(--accent)]">{next.label}</p><h2 className="mt-1 text-xl leading-tight font-bold tracking-tight">{next.title}</h2><p className="mt-1 text-sm text-[var(--muted)]">{next.detail}</p></div>
    <Link href={next.href} className="button-primary focus-ring">{next.action}<ArrowUpRight size={16} aria-hidden="true" /></Link>
  </section>;
}

function Overview({
  s,
  addContact
}: {
  s: RecruitingSnapshot;
  addContact: () => void;
}) {
  const metrics = recruitingMetrics(s);
  const upcoming = s.calls.filter(c => c.stage === "Scheduled" && c.endsAt > new Date().toISOString()).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const queued = s.drafts.filter(d => ["Draft", "Copied"].includes(d.state) && !s.contacts.find(c => c.id === d.contactId && ["Paused", "Closed"].includes(c.stage))).slice(0, 3);
  const suggestions = s.firms.filter(f => f.suggested);
  const firmName = (id: string) => s.firms.find(f => f.id === id)?.name ?? "Unknown firm";
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
    <Section title="Emails to Send" description="A thoughtful next step for each connection." action={<OpenLink href="/recruiting/outreach" />}>{queued.length ? <div className="divide-y">{queued.map(d => {
          const c = s.contacts.find(c => c.id === d.contactId);
          return <Link key={d.id} href={`/recruiting/outreach#${d.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0"><span className="min-w-0"><strong className="block text-sm">{c?.name}</strong><span className="mt-1 block text-xs text-[var(--muted)]">{c ? firmName(c.firmId) : ""} · {d.kind}</span></span><Badge tone={c?.email && c.emailOrigin !== "Inferred" ? "yellow" : "neutral"}>{c?.email ? c.emailOrigin === "Inferred" ? "Verify address" : "Review draft" : "Email needed"}</Badge></Link>;
        })}</div> : <Empty title="Your outreach starts here">Add a contact and Jarvis will prepare a draft.</Empty>}</Section>
    <Section title="Upcoming Calls" description="Arrive with context and useful questions." action={<OpenLink href="/recruiting/calls" />}>{upcoming.length ? <div className="divide-y">{upcoming.slice(0, 3).map(c => <Link key={c.id} href={`/recruiting/calls#${c.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0"><span className="min-w-0"><strong className="block text-sm">{c.title}</strong><span className="mt-1 block text-xs text-[var(--muted)]">{s.contacts.find(p => p.id === c.contactId)?.name}</span></span><span className="text-right text-xs font-semibold text-[var(--accent)]">{prettyDate(c.startsAt, true)}</span></Link>)}</div> : <Empty title="No upcoming networking calls">Schedule a call or link one from your calendar.</Empty>}</Section>
    <Section title="Applications" description="Keep each opportunity moving." action={<OpenLink href="/recruiting/applications" />}>{metrics.deadlines.length ? <ul className="space-y-4">{metrics.deadlines.slice(0, 3).map(a => <li key={a.id} className="flex justify-between gap-3"><span><strong className="block text-sm">{firmName(a.firmId)}</strong><span className="mt-1 block text-xs text-[var(--muted)]">{a.role} · {a.stage}</span></span><span className="text-xs font-semibold">{prettyDate(a.deadline)}</span></li>)}</ul> : <Empty title={metrics.applications ? `${metrics.applications} active applications` : "No applications tracked yet"}>Add upcoming opportunities and their deadlines.</Empty>}</Section>
    <Section title="Technical Preparation" description="Review the guide, then assess your understanding." action={<OpenLink href="/recruiting/prep" />}><div className="flex items-end justify-between"><div><p className="text-4xl font-bold tracking-tight">{metrics.confident}<span className="ml-1 text-lg font-medium text-[var(--muted)]">/ {s.questions.length}</span></p><p className="mt-1 text-xs text-[var(--muted)]">questions marked confident</p></div><BookOpenCheck size={32} className="text-[var(--accent)]" /></div><div className="my-4 h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><div className="h-full rounded-full bg-[var(--action)]" style={{
          width: `${s.questions.length ? metrics.confident / s.questions.length * 100 : 0}%`
        }} /></div><p className="text-xs text-[var(--muted)]">{s.questions.length ? `${metrics.review} questions ready to study or review.` : "Import your question bank to begin. No AI billing is required."}</p></Section>
    <div className="min-w-0 xl:col-span-2"><Section title="The BIG Recruiting Table" description="Your network, organized by firm and group." action={<OpenLink href="/recruiting/contacts">Open full table</OpenLink>}>{s.contacts.length ? <div className="max-w-full overflow-x-auto" role="region" aria-label="Recruiting contacts table" tabIndex={0}><table className="w-full min-w-[33rem] text-left text-sm"><thead><tr className="border-b text-xs text-[var(--muted)]">{["Firm", "Group", "Contact", "Role", "Status"].map(h => <th key={h} className="whitespace-nowrap pb-3 pr-5 font-medium">{h}</th>)}</tr></thead><tbody>{s.contacts.slice(0, 6).map(c => <tr key={c.id} className="border-b last:border-0"><td className="py-3 pr-5 font-semibold">{firmName(c.firmId)}</td><td className="py-3 pr-5 text-[var(--muted)]">{c.group || "Unassigned"}</td><td className="py-3 pr-5">{c.name}</td><td className="py-3 pr-5 text-[var(--muted)]">{c.role || "Not specified"}</td><td className="py-3"><Badge>{c.stage}</Badge></td></tr>)}</tbody></table></div> : <Empty title="Bring your existing network into Jarvis"><p>Import the BIG recruiting workbook, or start with one contact.</p><button className={primaryButton + " mt-4"} onClick={addContact}><Plus size={14} />Add a contact</button></Empty>}</Section></div>
    <Section title="Firm Information" description="Your notes and talking points, together." action={<OpenLink href="/recruiting/firms" />}>{s.firms.filter(f => !f.suggested).length ? <div className="flex flex-wrap gap-2">{s.firms.filter(f => !f.suggested).slice(0, 10).map(f => <Link key={f.id} href={`/recruiting/firms#${f.id}`} className="focus-ring rounded-xl border px-3 py-2 text-xs font-semibold">{f.name}</Link>)}</div> : <Empty title="Firm pages appear with your network">Add verified notes and source links when you research a firm.</Empty>}</Section>
    <Section title="Other Firms to Consider" description="Keep possibilities separate from current targets." action={<OpenLink href="/recruiting/firms" />}>{suggestions.length ? <ul className="space-y-3">{suggestions.slice(0, 3).map(f => <li key={f.id}><Link href={`/recruiting/firms#${f.id}`} className="text-sm font-semibold">{f.name}<ChevronRight size={13} className="ml-1 inline" /></Link><p className="mt-1 text-xs text-[var(--muted)]">{f.notes || f.industry}</p></li>)}</ul> : <Empty title="Room for your next discovery">Save firms here when you find an opportunity worth considering.</Empty>}</Section>
    {s.evidence.length > 0 && <div className="min-w-0 xl:col-span-2"><Section title="Recent recruiting activity" description="Email evidence stays linked to the original message."><ul className="space-y-3">{s.evidence.slice(0, 6).map(e => <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{e.kind}: {e.message} {e.needsReview && <Badge tone="yellow">Review required</Badge>}</span><a href={e.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[var(--accent)]">Open email ↗</a></li>)}</ul></Section></div>}
  </div>;
}
