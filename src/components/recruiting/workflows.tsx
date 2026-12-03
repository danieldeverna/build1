"use client";

import { useState } from "react";
import { BookOpen, Check, ChevronLeft, ChevronRight, Copy, ExternalLink, RefreshCw, Upload } from "lucide-react";
import { defaultTemplate, latestAttempts, draftReady, type RecruitingSnapshot, type Draft, type Question, type RecruitingSettings } from "@/domain/recruiting";
import type { ImportPreview, ImportRow } from "@/domain/recruiting-import";
import type { Perform } from "./recruiting-workspace";
import { Badge, button, Empty, Field, input, Modal, prettyDate, Section, primaryButton } from "./ui";
export function OutreachView({
  s,
  perform,
  busy
}: {
  s: RecruitingSnapshot;
  perform: Perform;
  busy: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const rows = s.drafts.filter(d => showAll || ["Draft", "Copied"].includes(d.state)).filter(d => showAll || !s.contacts.find(c => c.id === d.contactId && ["Paused", "Closed"].includes(c.stage)));
  return <><div className="mb-4 flex items-center justify-between gap-3"><p className="text-xs text-[var(--muted)]">Review each draft. Copying does not mark an email as sent.</p><label className="flex shrink-0 items-center gap-2 text-xs"><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} />Show history</label></div>{rows.length ? <div className="space-y-4">{rows.map(d => <DraftEditor key={`${d.id}:${d.state}:${d.subject}:${d.body}`} draft={d} s={s} perform={perform} busy={busy} />)}</div> : <Empty title="No drafts waiting">Add a contact to generate a draft, or show history to review previous outreach.</Empty>}</>;
}
function DraftEditor({
  draft: d,
  s,
  perform,
  busy
}: {
  draft: Draft;
  s: RecruitingSnapshot;
  perform: Perform;
  busy: boolean;
}) {
  const [subject, setSubject] = useState(d.subject);
  const [body, setBody] = useState(d.body);
  const [copyError, setCopyError] = useState("");
  const [copied, setCopied] = useState(false);
  const contact = s.contacts.find(c => c.id === d.contactId);
  const firm = s.firms.find(f => f.id === contact?.firmId);
  const ready = draftReady({
    ...d,
    subject,
    body
  }, contact);
  async function copy() {
    setCopyError("");
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopied(true);
      await perform("draft", {
        id: d.id,
        subject,
        body,
        state: "Copied"
      });
    } catch {
      setCopyError("Clipboard access is unavailable. Select and copy the subject and message below.");
    }
  }
  return <div id={d.id} className="scroll-mt-24"><Section title={`${contact?.name ?? "Contact"} · ${firm?.name ?? "Firm"}`} description={`${contact?.email || "Email address needed"} · ${d.kind}`} action={<Badge tone={d.state === "Sent" ? "green" : ready ? "yellow" : "neutral"}>{d.state}{d.edited ? " · edited" : ""}</Badge>}>
  {!ready && <p className="mb-4 rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-xs leading-5 text-yellow-900 dark:border-yellow-900 dark:bg-yellow-950 dark:text-yellow-100">{contact?.emailOrigin === "Inferred" ? "Verify this inferred email address before outreach." : !contact?.email ? "Add an email address to this contact before outreach." : "Resolve template fields or the paused contact status before outreach."}</p>}
  <Field label="Subject" name={`subject-${d.id}`} value={subject} onChange={setSubject} /><label className="mt-4 block text-xs font-semibold text-[var(--muted)]">Message<textarea value={body} onChange={e => setBody(e.target.value)} rows={10} className={input} /></label><p className="mt-3 text-xs text-[var(--muted)]">Resume reminder: attach your current resume in your email client when appropriate.</p>{copyError && <p role="alert" className="mt-3 text-xs text-rose-600">{copyError}</p>}<div className="mt-5 flex flex-wrap gap-2"><button className={primaryButton} disabled={busy || !ready} onClick={() => void copy()}>{copied ? <Check size={14} /> : <Copy size={14} />}Copy email</button><button className={button} disabled={busy} onClick={() => void perform("draft", {
          id: d.id,
          subject,
          body,
          state: d.state
        })}>Save edits</button>{d.kind === "Introduction" && <button className={button} disabled={busy} onClick={() => {
          if (window.confirm("Replace this draft with the current template? Your edits to this draft will be replaced.")) void perform("draft", {
            id: d.id,
            subject,
            body,
            state: d.state,
            regenerate: true
          });
        }}><RefreshCw size={14} />Regenerate</button>}{d.state !== "Sent" && <button className={button} disabled={busy || !ready} onClick={() => void perform("draft", {
          id: d.id,
          subject,
          body,
          state: "Sent"
        })}>Confirm sent</button>}{d.state !== "Archived" && <button className={button} disabled={busy} onClick={() => void perform("draft", {
          id: d.id,
          subject,
          body,
          state: "Archived"
        })}>Archive</button>}</div></Section></div>;
}
export function PreparationView({
  s,
  perform,
  busy
}: {
  s: RecruitingSnapshot;
  perform: Perform;
  busy: boolean;
}) {
  const [category, setCategory] = useState("");
  const [filter, setFilter] = useState("all");
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState("");
  const [importError, setImportError] = useState("");
  const latest = latestAttempts(s.attempts);
  const categories = [...new Set(s.questions.map(q => q.category))];
  const selected = s.questions.filter(q => (!category || q.category === category) && (filter === "all" || filter === "review" && (!latest.has(q.id) || latest.get(q.id)!.dueAt <= new Date().toISOString()) || filter === "confident" && latest.get(q.id)?.assessment === "Confident"));
  const currentChoice = category + filter;
  if (choice !== currentChoice) {
    setChoice(currentChoice);
    setIndex(0);
  }
  const q = selected[Math.min(index, selected.length - 1)];
  async function upload(file?: File) {
    if (!file) return;
    setImportError("");
    try {
      if (file.size > 10_000_000) throw new Error("Question bank must be under 10 MB.");
      const data = JSON.parse(await file.text());
      const r = await perform("questions", Array.isArray(data) ? data : data.questions);
      if (!r.ok) setImportError("The question bank could not be imported. Check its format.");
    } catch (e) {
      setImportError(e instanceof Error ? e.message : "Could not read that question bank.");
    }
  }
  return <div className="space-y-5"><Section title="M&I interview preparation" description="Read the question, reveal the reference answer, and assess your understanding." action={<label className={button + " cursor-pointer"}><Upload size={14} />Import question bank<input type="file" accept=".json" className="sr-only" aria-label="Import question bank" onChange={e => void upload(e.target.files?.[0])} /></label>}><div className="grid gap-4 sm:grid-cols-3"><div><p className="text-3xl font-bold">{s.questions.length}</p><p className="mt-1 text-xs text-[var(--muted)]">questions in your guide</p></div><div><p className="text-3xl font-bold">{[...latest.values()].filter(a => a.assessment === "Confident").length}</p><p className="mt-1 text-xs text-[var(--muted)]">currently marked confident</p></div><div><p className="text-3xl font-bold">{s.attempts.length}</p><p className="mt-1 text-xs text-[var(--muted)]">recorded reviews</p></div></div>{importError && <p role="alert" className="mt-4 text-sm text-rose-600">{importError}</p>}</Section>
  {categories.length > 0 && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{categories.map(c => {
        const all = s.questions.filter(q => q.category === c);
        const count = all.filter(q => latest.get(q.id)?.assessment === "Confident").length;
        return <button key={c} onClick={() => setCategory(c === category ? "" : c)} className={`card focus-ring p-4 text-left ${c === category ? "!border-yellow-400" : ""}`}><span className="block text-xs font-semibold">{c}</span><span className="mt-2 block text-xs text-[var(--muted)]">{count} / {all.length} confident</span><span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[var(--surface-subtle)]"><span className="block h-full bg-yellow-400" style={{
              width: `${all.length ? count / all.length * 100 : 0}%`
            }} /></span></button>;
      })}</div>}
  <div className="flex flex-wrap items-center gap-2"><label><span className="sr-only">Question category</span><select className={input + " !mt-0 w-auto max-w-full"} value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label><span className="sr-only">Practice filter</span><select className={input + " !mt-0 w-auto"} value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All questions</option><option value="review">New and due for review</option><option value="confident">Confident</option></select></label><span className="ml-auto text-xs text-[var(--muted)]">{selected.length} questions</span></div>
  {q ? <QuestionCard key={q.id} q={q} previous={latest.get(q.id)?.assessment} busy={busy} perform={perform} next={() => setIndex(i => (i + 1) % selected.length)} /> : <Empty title={s.questions.length ? "No questions match this view" : "Your M&I question bank is not imported yet"}>{s.questions.length ? "Choose another category or practice filter." : "Import the extracted guide as a JSON question bank. Each question retains its source page."}</Empty>}
  {selected.length > 1 && <div className="flex items-center justify-between"><button className={button} disabled={index === 0} onClick={() => setIndex(i => i - 1)}><ChevronLeft size={14} />Previous</button><span className="text-xs text-[var(--muted)]">{Math.min(index + 1, selected.length)} of {selected.length}</span><button className={button} onClick={() => setIndex(i => (i + 1) % selected.length)}>Next<ChevronRight size={14} /></button></div>}
  </div>;
}
function QuestionCard({
  q,
  previous,
  busy,
  perform,
  next
}: {
  q: Question;
  previous?: string;
  busy: boolean;
  perform: Perform;
  next: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [updated, setUpdated] = useState(q);
  return <Section title={`${q.category} · Question ${q.number}`} description={`${q.document}, page ${q.page}`} action={previous ? <Badge tone={previous === "Confident" ? "green" : "yellow"}>{previous}</Badge> : <Badge>Not reviewed</Badge>}><h3 className="whitespace-pre-wrap text-lg font-semibold leading-8 tracking-tight">{q.prompt}</h3>{!q.verified && <p className="mt-3 text-xs leading-5 text-[var(--muted)]">Extracted source text. Check the original guide if a symbol or passage looks unclear.</p>}{revealed ? <div className="mt-5 rounded-xl border border-yellow-200 bg-yellow-50 p-5 dark:border-yellow-900 dark:bg-yellow-950/30"><p className="eyebrow mb-3 text-yellow-800 dark:text-yellow-200">Reference answer</p><div className="whitespace-pre-wrap text-sm leading-7">{q.answer}</div>{q.resourceUrl && <a href={q.resourceUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-yellow-700 dark:text-yellow-300">Learning resource <ExternalLink size={12} /></a>}<div className="mt-5 border-t border-yellow-200 pt-4 dark:border-yellow-900"><p className="mb-3 text-xs font-semibold">How well did you understand it?</p><div className="flex flex-wrap gap-2">{[{
            value: "Again",
            label: "Review again"
          }, {
            value: "Learning",
            label: "Getting there"
          }, {
            value: "Confident",
            label: "Confident"
          }].map(a => <button key={a.value} className={a.value === "Confident" ? primaryButton : button} disabled={busy} onClick={async () => {
            const r = await perform("review", {
              questionId: q.id,
              assessment: a.value
            });
            if (r.ok) next();
          }}>{a.label}</button>)}</div></div></div> : <button className={primaryButton + " mt-5"} onClick={() => setRevealed(true)}><BookOpen size={15} />Reveal answer</button>}{q.sourceUrl && <a href={q.sourceUrl} target="_blank" rel="noreferrer" className="mt-4 block text-xs font-semibold text-yellow-700 dark:text-yellow-300">Open original guide ↗</a>}<button className={button + " mt-4"} onClick={() => setEditing(true)}>Correct source text</button>{editing && <Modal title="Review question text" onClose={() => setEditing(false)}><form className="space-y-4" onSubmit={async e => {
        e.preventDefault();
        const r = await perform("question", updated, q.id);
        if (r.ok) setEditing(false);
      }}><Field name="prompt" label="Question" type="textarea" value={updated.prompt} onChange={prompt => setUpdated(v => ({
          ...v,
          prompt
        }))} /><Field name="answer" label="Reference answer and explanation" type="textarea" value={updated.answer} onChange={answer => setUpdated(v => ({
          ...v,
          answer
        }))} /><Field name="resource" label="Learning resource URL" type="url" value={updated.resourceUrl} onChange={resourceUrl => setUpdated(v => ({
          ...v,
          resourceUrl
        }))} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={updated.verified} onChange={e => setUpdated(v => ({
            ...v,
            verified: e.target.checked
          }))} />I checked this text against the original guide</label><button className={primaryButton} disabled={busy}>Save question text</button></form></Modal>}</Section>;
}
export function SettingsView({
  s,
  perform,
  busy
}: {
  s: RecruitingSnapshot;
  perform: Perform;
  busy: boolean;
}) {
  const [settings, setSettings] = useState<RecruitingSettings>(s.settings);
  return <div className="grid gap-5 xl:grid-cols-2"><Section title="Outreach template" description="Based on your recruiting timeline guide. Your edits become the default for new contacts."><form onSubmit={e => {
        e.preventDefault();
        void perform("settings", settings);
      }} className="space-y-4"><Field name="subject" label="Default subject" value={settings.subject} onChange={subject => setSettings(v => ({
          ...v,
          subject
        }))} /><Field name="template" label="Default message" type="textarea" value={settings.template} onChange={template => setSettings(v => ({
          ...v,
          template
        }))} /><p className="text-xs leading-6 text-[var(--muted)]">Available fields: {"{{firstName}}, {{name}}, {{firm}}, {{group}}, {{groupPhrase}}"}. Existing edited drafts remain unchanged.</p><div className="grid grid-cols-2 gap-4"><Field name="weeklyGoal" label="Weekly outreach goal" type="number" value={String(settings.weeklyGoal)} onChange={v => setSettings(s => ({
            ...s,
            weeklyGoal: Number(v)
          }))} /><Field name="followUpDays" label="Days before follow-up" type="number" value={String(settings.followUpDays)} onChange={v => setSettings(s => ({
            ...s,
            followUpDays: Number(v)
          }))} /></div><div className="flex flex-wrap gap-2"><button className={primaryButton} disabled={busy}>Save preferences</button><button type="button" className={button} onClick={() => setSettings(v => ({
            ...v,
            template: defaultTemplate
          }))}>Restore message template</button></div></form></Section>
  <div className="space-y-5"><Section title="Read-only Gmail checks" description="Use the Gmail account already connected in Jarvis. Messages stay read-only."><p className="mb-4 text-sm leading-6 text-[var(--muted)]">{s.sync.connected ? `Recruiting checks are enabled for ${s.sync.email}.` : "Connect Gmail in Jarvis Settings, then enable recruiting checks here."}</p><p className="mb-4 text-xs leading-6 text-[var(--muted)]">{s.sync.message}</p><div className="flex flex-wrap gap-2"><button className={primaryButton} disabled={busy} onClick={() => void perform("enable-mail")}>{s.sync.connected ? "Refresh connected account" : "Enable recruiting checks"}</button>{s.sync.connected && <button className={button} disabled={busy} onClick={() => void perform("disable-mail")}>Disable recruiting checks</button>}<button className={button} disabled={busy} onClick={() => void perform("run")}>Check now / continue backfill</button></div></Section>
  <Section title="Daily preparation" description="Eastern time. Daily checks catch up when Jarvis is opened."><form onSubmit={e => {
          e.preventDefault();
          void perform("settings", settings);
        }} className="space-y-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.dailyEnabled} onChange={e => setSettings(v => ({
              ...v,
              dailyEnabled: e.target.checked
            }))} />Enable daily recruiting preparation</label><div className="grid grid-cols-2 gap-4"><Field label="Daily hour (0–23)" name="dailyHour" value={String(settings.dailyHour)} type="number" onChange={v => setSettings(s => ({
              ...s,
              dailyHour: Number(v)
            }))} /><Field label="Initial email history (days)" name="syncDays" value={String(settings.syncDays)} type="number" onChange={v => setSettings(s => ({
              ...s,
              syncDays: Number(v)
            }))} /></div><p className="text-xs leading-6 text-[var(--muted)]">Daily preparation creates missing drafts and checks enabled email. Background scheduling requires the Jarvis scheduler and app to stay running. A sleeping or offline computer resumes checks when available.</p><button className={primaryButton} disabled={busy}>Save schedule</button></form></Section></div>
  <div className="xl:col-span-2"><Section title="Import history" description="Original source rows remain stored privately for reconciliation.">{s.imports.length ? <div className="space-y-4">{s.imports.map(i => <details key={i.id} className="rounded-xl border p-4"><summary className="cursor-pointer text-sm font-semibold">{i.name} <span className="font-normal text-[var(--muted)]">· {prettyDate(i.createdAt, true)}</span></summary><p className="mt-3 text-xs text-[var(--muted)]">{i.contacts} contacts · {i.applications} applications · {i.firms} new firms · {i.skipped} headers, duplicates, or retained rows</p><a href={`/api/recruiting/imports/${i.id}`} className="mt-2 block text-xs font-semibold text-yellow-700 dark:text-yellow-300">Download original source</a>{i.warnings.length > 0 && <ul className="mt-3 max-h-60 space-y-1 overflow-y-auto text-xs text-[var(--muted)]">{i.warnings.map((w, n) => <li key={n}>{w}</li>)}</ul>}</details>)}</div> : <Empty title="No workbook imports yet">Import the BIG recruiting sheet from the page header.</Empty>}</Section></div></div>;
}
type Staged = ImportPreview & {
  id: string;
  committed: boolean;
};
export function ImportDialog({
  close,
  perform
}: {
  close: () => void;
  perform: Perform;
}) {
  const [preview, setPreview] = useState<Staged | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/recruiting", {
        method: "POST",
        body: form
      });
      const r = await response.json();
      if (!response.ok) throw new Error(r.error || "Could not preview the workbook.");
      setPreview(r.result);
      setPage(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not import the file.");
    } finally {
      setBusy(false);
    }
  }
  function change(index: number, key: string, value: string) {
    setPreview(p => p ? {
      ...p,
      rows: p.rows.map((r, i) => i === index ? key === "kind" ? {
        ...r,
        kind: value as ImportRow["kind"]
      } : {
        ...r,
        mapped: {
          ...r.mapped,
          [key]: value
        }
      } : r)
    } : p);
  }
  const counts = preview ? {
    contacts: preview.rows.filter(r => r.kind === "contact").length,
    applications: preview.rows.filter(r => r.kind === "application").length,
    review: preview.rows.filter(r => r.kind === "review" || r.kind === "contact" && !r.mapped.firm).length
  } : null;
  return <Modal title="Import the BIG recruiting workbook" onClose={close}><p className="mb-4 text-sm leading-6 text-[var(--muted)]">Choose an XLSX or CSV file. Review the mapping before import. Unknown fields and source rows remain preserved.</p><label className={button + " cursor-pointer"}><Upload size={15} />{busy ? "Reading workbook…" : "Choose workbook"}<input type="file" accept=".xlsx,.csv" className="sr-only" aria-label="Choose recruiting workbook" disabled={busy} onChange={e => void upload(e.target.files?.[0])} /></label>{error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}{preview && <div className="mt-5 space-y-4"><div className="rounded-xl bg-[var(--surface-subtle)] p-4"><p className="text-sm font-semibold">{preview.name}</p><p className="mt-1 text-xs leading-6 text-[var(--muted)]">{preview.sheets.length} worksheets · {preview.rows.length} populated rows<br />{counts?.contacts} contacts · {counts?.applications} applications · {counts?.review} need review</p></div>{preview.committed ? <p className="text-sm">This exact workbook has already been imported. Your subsequent edits are preserved.</p> : <><p className="text-xs leading-6 text-[var(--muted)]">Correct the detected record type or firm below. Rows marked Retain for review remain in the source without creating a contact or application.</p><div className="max-h-[40vh] space-y-3 overflow-y-auto">{preview.rows.slice(page * 20, page * 20 + 20).map((r, n) => {
            const idx = page * 20 + n;
            return <details key={`${r.sheet}:${r.row}`} className="rounded-xl border p-3"><summary className="cursor-pointer text-xs font-semibold">{r.sheet} · row {r.row} · {r.mapped.name || r.mapped.firm || Object.values(r.values).find(Boolean) || "Source row"}<span className="ml-2 font-normal text-[var(--muted)]">{r.kind}</span></summary><div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Record type" name={`type-${idx}`} value={r.kind} onChange={v => change(idx, "kind", v)} options={[{
                  value: "contact",
                  label: "Networking contact"
                }, {
                  value: "application",
                  label: "Application"
                }, {
                  value: "firm",
                  label: "Firm only"
                }, {
                  value: "review",
                  label: "Retain for review"
                }, {
                  value: "header",
                  label: "Header"
                }]} />{["firm", "name", "email", "role", "group"].map(key => <Field key={key} label={key[0].toUpperCase() + key.slice(1)} name={`${key}-${idx}`} value={r.mapped[key] ?? ""} onChange={v => change(idx, key, v)} />)}<div className="sm:col-span-2"><p className="mb-2 text-xs text-yellow-700 dark:text-yellow-300">{r.warning}</p><dl className="space-y-1 text-xs text-[var(--muted)]">{Object.entries(r.values).filter(([, v]) => v).map(([k, v]) => <div key={k} className="break-words"><dt className="inline font-semibold">{k}: </dt><dd className="inline">{v}</dd></div>)}</dl></div></div></details>;
          })}</div>{preview.rows.length > 20 && <div className="flex items-center justify-between"><button className={button} disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><span className="text-xs">{page + 1} / {Math.ceil(preview.rows.length / 20)}</span><button className={button} disabled={(page + 1) * 20 >= preview.rows.length} onClick={() => setPage(p => p + 1)}>Next</button></div>}<button className={primaryButton + " w-full"} disabled={busy} onClick={async () => {
          setBusy(true);
          const r = await perform("import", preview.rows, preview.id);
          setBusy(false);
          if (r.ok) close();else setError("Import could not complete. Check the mapped values and retry.");
        }}>Import reviewed records</button></>}</div>}</Modal>;
}
