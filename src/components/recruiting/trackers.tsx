"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, ExternalLink, FileCheck2, Plus, SquareCheckBig } from "lucide-react";
import { applicationStages, contactStages, localDateKey, type RecruitingSnapshot, type Contact, type Application, type Firm, type Call } from "@/domain/recruiting";
import type { Perform } from "./recruiting-workspace";
import { Badge, button, Empty, input, prettyDate, Section } from "./ui";
export function ContactsView({
  s,
  search,
  edit,
  perform,
  busy
}: {
  s: RecruitingSnapshot;
  search: string;
  edit: (c: Contact) => void;
  perform: Perform;
  busy: boolean;
}) {
  const [stage, setStage] = useState("");
  const [firm, setFirm] = useState("");
  const [page, setPage] = useState(0);
  const [selection, setSelection] = useState(search + stage + firm);
  if (selection !== search + stage + firm) {
    setSelection(search + stage + firm);
    setPage(0);
  }
  const filtered = s.contacts.filter(c => (!stage || c.stage === stage) && (!firm || c.firmId === firm) && [c.name, c.email, c.group, c.role, c.office, s.firms.find(f => f.id === c.firmId)?.name].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  const shown = filtered.slice(page * 50, page * 50 + 50);
  const grouped = new Map<string, Map<string, Map<string, Map<string, Contact[]>>>>();
  for (const c of shown) {
    const f = s.firms.find(f => f.id === c.firmId);
    const industry = f?.industry || "Unclassified";
    const firm = f?.name || "Unknown firm";
    if (!grouped.has(industry)) grouped.set(industry, new Map());
    const byFirm = grouped.get(industry)!;
    if (!byFirm.has(firm)) byFirm.set(firm, new Map());
    const byGroup = byFirm.get(firm)!;
    if (!byGroup.has(c.group || "Unassigned group")) byGroup.set(c.group || "Unassigned group", new Map());
    const roles = byGroup.get(c.group || "Unassigned group")!;
    if (!roles.has(c.role || "Role not specified")) roles.set(c.role || "Role not specified", []);
    roles.get(c.role || "Role not specified")!.push(c);
  }
  return <><div className="mb-4 flex flex-wrap items-center gap-2"><label><span className="sr-only">Filter connection status</span><select className={input + " !mt-0 w-auto"} value={stage} onChange={e => setStage(e.target.value)}><option value="">All statuses</option>{contactStages.map(t => <option key={t}>{t}</option>)}</select></label><label><span className="sr-only">Filter firm</span><select className={input + " !mt-0 w-auto max-w-64"} value={firm} onChange={e => setFirm(e.target.value)}><option value="">All firms</option>{s.firms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label><span className="ml-auto text-xs text-[var(--muted)]">{filtered.length} contacts</span></div>
  {shown.length ? <div className="space-y-4">{[...grouped].map(([industry, companies]) => <details key={industry} open className="card overflow-hidden"><summary className="cursor-pointer px-5 py-4 text-sm font-bold">{industry}</summary><div className="border-t px-3 pb-3 sm:px-5">{[...companies].map(([name, groups]) => <details key={name} open className="mt-4 rounded-xl border"><summary className="cursor-pointer bg-[var(--surface-subtle)] px-4 py-3 text-sm font-semibold">{name}</summary><div className="px-3 pb-3">{[...groups].map(([group, roles]) => <details key={group} open className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-yellow-700 dark:text-yellow-300">{group}</summary>{[...roles].map(([role, people]) => <details key={role} open className="ml-2 mt-3"><summary className="cursor-pointer text-xs text-[var(--muted)]">{role} · {people.length}</summary><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b text-[.65rem] uppercase tracking-wide text-[var(--muted)]">{["Contact", "Email", "Connection status", "Next action", ""].map((h, i) => <th key={i} className="pb-2 pr-4 font-medium">{h}</th>)}</tr></thead><tbody>{people.map(c => <tr key={c.id} className="border-b last:border-0"><td className="py-3 pr-4"><button className="focus-ring text-left font-semibold hover:underline" onClick={() => edit(c)}>{c.name}</button><span className="mt-1 block text-xs text-[var(--muted)]">{c.office}</span></td><td className="py-3 pr-4"><span className="block text-xs">{c.email || "Email needed"}</span>{c.emailOrigin === "Inferred" && <Badge tone="yellow">Inferred address</Badge>}</td><td className="py-3 pr-4"><Badge tone={c.stage === "Replied" || c.stage === "Active relationship" ? "green" : "neutral"}>{c.stage}</Badge>{c.stageLocked && <span className="mt-1 block text-[.65rem] text-[var(--muted)]">Manual status protected</span>}</td><td className="py-3 pr-4 text-xs">{c.nextDate ? prettyDate(c.nextDate) : "No date"}</td><td className="py-3 text-right"><button disabled={busy} className="focus-ring rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--surface-subtle)]" title="Add contact follow-up to Work" aria-label={`Add follow-up task for ${c.name}`} onClick={() => void perform("task", {
                              key: `contact:${c.id}`,
                              title: `Follow up with ${c.name}`,
                              date: c.nextDate,
                              href: "/recruiting/contacts"
                            })}><SquareCheckBig size={16} /></button></td></tr>)}</tbody></table></div></details>)}</details>)}</div></details>)}</div></details>)}</div> : <Empty title={s.contacts.length ? "No contacts match your filters" : "No networking contacts yet"}>Import your workbook or add your first contact above.</Empty>}
  {filtered.length > 50 && <div className="mt-4 flex items-center justify-between"><button className={button} disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><span className="text-xs text-[var(--muted)]">Page {page + 1} of {Math.ceil(filtered.length / 50)}</span><button className={button} disabled={(page + 1) * 50 >= filtered.length} onClick={() => setPage(p => p + 1)}>Next</button></div>}</>;
}
export function ApplicationsView({
  s,
  search,
  edit,
  perform,
  busy
}: {
  s: RecruitingSnapshot;
  search: string;
  edit: (a: Application) => void;
  perform: Perform;
  busy: boolean;
}) {
  const [stage, setStage] = useState("");
  const rows = s.applications.filter(a => (!stage || a.stage === stage) && [s.firms.find(f => f.id === a.firmId)?.name, a.role, a.group, a.office, a.cycle].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  return <><div className="mb-4 flex items-center justify-between"><label><span className="sr-only">Filter application stage</span><select className={input + " !mt-0 w-auto"} value={stage} onChange={e => setStage(e.target.value)}><option value="">All stages</option>{applicationStages.map(t => <option key={t}>{t}</option>)}</select></label><span className="text-xs text-[var(--muted)]">{rows.length} applications</span></div>{rows.length ? <div className="grid gap-4 lg:grid-cols-2">{rows.map(a => <Section key={a.id} title={s.firms.find(f => f.id === a.firmId)?.name ?? "Firm"} description={[a.office, a.cycle].filter(Boolean).join(" · ")} action={<Badge tone={a.stage === "Offer" ? "green" : a.stage === "Rejected" ? "red" : "yellow"}>{a.stage}</Badge>}><h3 className="text-lg font-semibold tracking-tight">{a.role}</h3><p className="mt-1 text-sm text-[var(--muted)]">{a.group}</p><div className="mt-4 flex flex-wrap gap-3 text-xs"><span>Deadline: {a.deadline ? prettyDate(a.deadline) : "Not specified"}</span>{a.url && <a href={a.url} target="_blank" rel="noreferrer" className="font-semibold text-yellow-700 dark:text-yellow-300">Application page ↗</a>}</div>{a.nextStep && <p className="mt-4 rounded-xl bg-[var(--surface-subtle)] p-3 text-sm">Next: {a.nextStep}</p>}{a.notes && <p className="mt-3 whitespace-pre-wrap text-xs leading-6 text-[var(--muted)]">{a.notes}</p>}<div className="mt-5 flex flex-wrap gap-2"><button className={button} onClick={() => edit(a)}>Edit application</button><button disabled={busy} className={button} onClick={() => void perform("task", {
            key: `application:${a.id}:${a.stage}:${a.nextStep.slice(0, 120) || "prepare"}`,
            title: (a.nextStep || `Prepare ${a.role} application`).slice(0, 160),
            date: a.deadline,
            href: "/recruiting/applications"
          })}><SquareCheckBig size={14} />Add next step to Work</button></div></Section>)}</div> : <Empty title="No applications to show">Save opportunities here independently from networking contacts.</Empty>}</>;
}
export function FirmsView({
  s,
  search,
  edit,
  addSuggestion
}: {
  s: RecruitingSnapshot;
  search: string;
  edit: (f: Firm) => void;
  addSuggestion: () => void;
}) {
  const [sort, setSort] = useState("name-asc");
  const [industry, setIndustry] = useState("");
  const count = (firmId: string, kind: "contacts" | "applications") => s[kind].filter(record => record.firmId === firmId).length;
  const rows = s.firms.filter(f => (!industry || f.industry === industry) && [f.name, f.industry, f.notes, f.talkingPoints].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a, b) => {
    const nameOrder = a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }) || a.id.localeCompare(b.id);
    if (sort === "name-desc") return -nameOrder;
    if (sort === "industry") return a.industry.localeCompare(b.industry) || nameOrder;
    if (sort === "contacts" || sort === "applications") return count(b.id, sort) - count(a.id, sort) || nameOrder;
    return nameOrder;
  });
  return <div className="space-y-6"><div className="flex flex-wrap items-end gap-3"><label className="text-xs font-semibold text-[var(--muted)]">Sort firms<select className={input} value={sort} onChange={e => setSort(e.target.value)}><option value="name-asc">Name A to Z</option><option value="name-desc">Name Z to A</option><option value="industry">Industry</option><option value="contacts">Most contacts</option><option value="applications">Most applications</option></select></label><label className="text-xs font-semibold text-[var(--muted)]">Filter industry<select className={input} value={industry} onChange={e => setIndustry(e.target.value)}><option value="">All industries</option>{[...new Set(s.firms.map(f => f.industry))].sort().map(value => <option key={value} value={value}>{value || "Unclassified"}</option>)}</select></label><p className="pb-3 text-xs text-[var(--muted)]">{rows.length} firms</p></div>{[false, true].map(suggested => <div key={String(suggested)}><div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-bold">{suggested ? "Other Firms to Consider" : "Target firms"}</h2>{suggested && <button className={button} onClick={addSuggestion}><Plus size={14} />Save a suggestion</button>}</div>{rows.filter(f => f.suggested === suggested).length ? <div className="grid gap-4 lg:grid-cols-2">{rows.filter(f => f.suggested === suggested).map(f => <div id={f.id} key={f.id} className="scroll-mt-24"><Section title={f.name} description={f.industry} action={<button className="text-xs font-semibold text-yellow-700 dark:text-yellow-300" onClick={() => edit(f)}>Edit</button>}><div className="mb-4 flex flex-wrap gap-2"><Badge>{s.contacts.filter(c => c.firmId === f.id).length} contacts</Badge><Badge>{s.applications.filter(a => a.firmId === f.id).length} applications</Badge>{f.website && <a href={f.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-yellow-700 dark:text-yellow-300">Firm website <ExternalLink size={12} /></a>}</div><p className="whitespace-pre-wrap text-sm leading-7 text-[var(--muted)]">{f.talkingPoints || f.notes || "No firm research saved yet. Add verified information when you research this firm."}</p>{f.talkingPoints && f.notes && <p className="mt-3 whitespace-pre-wrap text-xs leading-6 text-[var(--muted)]">{f.notes}</p>}{f.sources && <div className="mt-4 border-t pt-3"><p className="eyebrow mb-2">Sources</p><p className="break-words whitespace-pre-wrap text-xs leading-6 text-[var(--muted)]">{f.sources}</p></div>}</Section></div>)}</div> : <Empty title={suggested ? "No suggestions saved" : "No target firms yet"}>{suggested ? "Add firms as you discover them. Research is manual for now." : "Your imported contacts and applications will link to firm information here."}</Empty>}</div>)}</div>;
}
export function CallsView({
  s,
  edit,
  perform,
  busy
}: {
  s: RecruitingSnapshot;
  edit: (c: Call) => void;
  perform: Perform;
  busy: boolean;
}) {
  const [history, setHistory] = useState(false);
  const rows = s.calls.filter(c => history || c.stage === "Scheduled").sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return <><div className="mb-4 flex items-center justify-between"><p className="text-xs text-[var(--muted)]">All times shown in Eastern time.</p><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={history} onChange={e => setHistory(e.target.checked)} />Show completed and canceled</label></div>{rows.length ? <div className="space-y-4">{rows.map(call => {
        const c = s.contacts.find(c => c.id === call.contactId);
        const f = s.firms.find(f => f.id === c?.firmId);
        return <div id={call.id} key={call.id} className="scroll-mt-24"><Section title={call.title} description={`${prettyDate(call.startsAt, true)} · ${call.location || "Location not specified"}`} action={<Badge tone={call.stage === "Completed" ? "green" : "yellow"}>{call.stage}</Badge>}><div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]"><div><h3 className="text-lg font-semibold">{c?.name}</h3><p className="mt-1 text-sm text-[var(--muted)]">{[c?.role, c?.group, f?.name].filter(Boolean).join(" · ")}</p>{c?.profileUrl && <a href={c.profileUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-yellow-700 dark:text-yellow-300">Professional profile <ArrowUpRight size={13} /></a>}<p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--muted)]">{c?.background || "Add background information in the contact record."}</p>{f?.talkingPoints && <p className="mt-4 whitespace-pre-wrap border-t pt-3 text-xs leading-6 text-[var(--muted)]">{f.talkingPoints}</p>}</div><div className="rounded-xl bg-[var(--surface-subtle)] p-4"><p className="eyebrow mb-3">Questions for the conversation</p><div className="whitespace-pre-wrap text-sm leading-7">{call.questions}</div></div></div>{call.notes && <p className="mt-4 whitespace-pre-wrap border-t pt-4 text-sm leading-6 text-[var(--muted)]">{call.notes}</p>}<div className="mt-5 flex flex-wrap gap-2"><button className={button} onClick={() => edit(call)}>Edit call and notes</button>{call.stage === "Scheduled" && <button className={button} disabled={busy} onClick={() => void perform("call", {
                ...call,
                stage: "Completed"
              }, call.id)}><FileCheck2 size={14} />Mark completed</button>}<button className={button} disabled={busy} onClick={() => void perform("task", {
                key: `call:${call.id}`,
                title: `Prepare for ${c?.name ?? "networking call"}`,
                date: localDateKey(new Date(call.startsAt)),
                href: "/recruiting/calls"
              })}><SquareCheckBig size={14} />Add prep to Work</button><Link href="/calendar" className={button}><CalendarDays size={14} />View calendar</Link></div></Section></div>;
      })}</div> : <Empty title="No networking calls scheduled">Use Schedule call above. Jarvis will prepare a starting set of questions.</Empty>}</>;
}
