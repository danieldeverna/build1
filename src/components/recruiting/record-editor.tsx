"use client";

import { useState } from "react";
import { format } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { applicationStages, contactStages, callStages, type RecruitingSnapshot, type Contact, type Application, type Firm, type Call } from "@/domain/recruiting";
import { useCalendarData } from "@/components/calendar/calendar-data-provider";
import type { Perform } from "./recruiting-workspace";
import { button, Field, Modal, primaryButton } from "./ui";
const options = (values: readonly string[]) => values.map(value => ({
  value,
  label: value
}));
export function RecordEditor({
  kind,
  record,
  suggested = false,
  s,
  busy,
  perform,
  close
}: {
  kind: "firm" | "contact" | "application" | "call";
  record?: Firm | Contact | Application | Call;
  suggested?: boolean;
  s: RecruitingSnapshot;
  busy: boolean;
  perform: Perform;
  close: () => void;
}) {
  const calendar = useCalendarData();
  const initial: Record<string, string> = {
    name: "",
    firmId: s.firms.find(f => !f.suggested)?.id ?? "",
    email: "",
    group: "",
    role: "",
    office: "",
    profileUrl: "",
    stage: kind === "application" ? "Saved" : kind === "call" ? "Scheduled" : "Not contacted",
    notes: "",
    background: "",
    priority: "Normal",
    nextDate: "",
    emailOrigin: "Provided",
    industry: "",
    website: "",
    talkingPoints: "",
    sources: "",
    cycle: "",
    deadline: "",
    url: "",
    nextStep: "",
    contactId: s.contacts[0]?.id ?? "",
    title: "Networking call",
    location: "",
    questions: "",
    eventId: ""
  };
  if (record) for (const [k, v] of Object.entries(record)) if (typeof v === "string") initial[k] = v;
  const local = (date: string) => format(toZonedTime(new Date(date), "America/New_York"), "yyyy-MM-dd'T'HH:mm");
  if (kind === "call" && record && "startsAt" in record) {
    initial.startsAt = local(record.startsAt);
    initial.endsAt = local(record.endsAt);
  }
  const [values, setValues] = useState(() => kind === "call" && !record ? {
    ...initial,
    startsAt: local(new Date(Date.now() + 86_400_000).toISOString()),
    endsAt: local(new Date(Date.now() + 86_400_000 + 30 * 60_000).toISOString())
  } : initial);
  const [isSuggestion, setSuggestion] = useState(record && "suggested" in record ? record.suggested : suggested);
  const [newFirm, setNewFirm] = useState("");
  const [addingFirm, setAddingFirm] = useState(s.firms.length === 0 && ["contact", "application"].includes(kind));
  const [error, setError] = useState("");
  const change = (key: string, value: string) => setValues(v => ({
    ...v,
    [key]: value
  }));
  const field = (name: string, label: string, type = "text", wide = false, required = false, choices?: {
    value: string;
    label: string;
  }[]) => <Field key={name} name={name} label={label} value={values[name] ?? ""} onChange={v => change(name, v)} type={type} wide={wide} required={required} options={choices} />;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const data: Record<string, unknown> = {
      ...record,
      ...values
    };
    if (addingFirm) {
      if (!newFirm.trim()) {
        setError("Enter a firm name.");
        return;
      }
      const f = await perform("firm", {
        name: newFirm.trim(),
        industry: "Unclassified"
      });
      if (!f.ok) {
        setError("Could not add the firm. Please retry.");
        return;
      }
      data.firmId = f.result;
    }
    if (kind === "firm") data.suggested = isSuggestion;
    if (kind === "call") {
      try {
        data.startsAt = fromZonedTime(values.startsAt, "America/New_York").toISOString();
        data.endsAt = fromZonedTime(values.endsAt, "America/New_York").toISOString();
      } catch {
        setError("Enter valid call dates and times.");
        return;
      }
    }
    const result = await perform(kind, data, record?.id);
    if (result.ok) close();else setError("Could not save. Check the required fields and dates, then retry.");
  }
  return <Modal title={`${record ? "Edit" : "Add"} ${kind}`} onClose={close}><form onSubmit={e => void submit(e)} className="space-y-5"><div className="grid gap-4 sm:grid-cols-2">
    {kind === "firm" && <>{field("name", "Firm name", "text", true, true)}{field("industry", "Industry")}{field("website", "Website", "url")}{field("notes", "Notes and fit", "textarea", true)}{field("talkingPoints", "Firm information and talking points", "textarea", true)}{field("sources", "Source links and dates", "textarea", true)}<label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={isSuggestion} onChange={e => setSuggestion(e.target.checked)} />Keep in Other Firms to Consider</label></>}
    {["contact", "application"].includes(kind) && <div className="sm:col-span-2">{addingFirm ? <Field name="newFirm" label="New firm name" value={newFirm} onChange={setNewFirm} required /> : field("firmId", "Firm", "text", true, true, [{
            value: "",
            label: "Choose a firm"
          }, ...s.firms.map(f => ({
            value: f.id,
            label: f.name
          }))])}<button type="button" className="mt-2 text-xs font-semibold text-yellow-700 dark:text-yellow-300" onClick={() => setAddingFirm(v => !v)}>{addingFirm ? "Choose an existing firm" : "Add a new firm"}</button></div>}
    {kind === "contact" && <>{field("name", "Full name", "text", true, true)}{field("email", "Email address", "email")}{field("emailOrigin", "Email source", "text", false, false, options(["Provided", "Published", "Inferred", "Unknown"]))}{field("group", "Coverage / product group")}{field("role", "Role / title")}{field("office", "Office")}{field("profileUrl", "LinkedIn or profile URL", "url")}{field("stage", "Connection status", "text", false, false, options(contactStages))}{field("priority", "Priority", "text", false, false, options(["High", "Normal", "Low"]))}{field("nextDate", "Next action date", "date")}{field("background", "Person background", "textarea", true)}{field("notes", "Notes", "textarea", true)}{record && <p className="text-xs leading-5 text-[var(--muted)] sm:col-span-2">Changing the connection status protects your correction from automatic email updates.</p>}</>}
    {kind === "application" && <>{field("role", "Program / role", "text", true, true)}{field("group", "Coverage / product group")}{field("office", "Office")}{field("cycle", "Internship year / cycle")}{field("stage", "Application stage", "text", false, false, options(applicationStages))}{field("deadline", "Deadline", "date")}{field("url", "Application URL", "url")}{field("nextStep", "Next step", "text", true)}{field("notes", "Notes and interview history", "textarea", true)}</>}
    {kind === "call" && <>{field("contactId", "Contact", "text", true, true, [{
            value: "",
            label: "Choose a contact"
          }, ...s.contacts.map(c => ({
            value: c.id,
            label: `${c.name} · ${s.firms.find(f => f.id === c.firmId)?.name ?? ""}`
          }))])}{field("title", "Call title", "text", true, true)}<label className="block text-xs font-semibold text-[var(--muted)] sm:col-span-2">Link an existing calendar event<select className="mt-1.5 w-full rounded-xl border bg-[var(--surface-subtle)] px-3 py-2.5 text-sm" value={values.eventId} onChange={e => {
              const event = calendar.events.find(c => c.id === e.target.value);
              if (event) setValues(v => ({
                ...v,
                eventId: event.id,
                title: event.title,
                startsAt: local(event.start),
                endsAt: local(event.end),
                location: event.location ?? ""
              }));else change("eventId", "");
            }}><option value="">No linked event</option>{calendar.events.filter(e => !e.allDay && new Date(e.end) > new Date()).slice(0, 100).map(e => <option key={e.id} value={e.id}>{e.title} · {local(e.start)}</option>)}</select></label>{field("startsAt", "Start (Eastern time)", "datetime-local", false, true)}{field("endsAt", "End (Eastern time)", "datetime-local", false, true)}{field("location", "Location / video link")}{field("stage", "Call status", "text", false, false, options(callStages))}{field("questions", "Questions to ask", "textarea", true)}{field("notes", "Call notes and follow-ups", "textarea", true)}<p className="text-xs leading-5 text-[var(--muted)] sm:col-span-2">Leave questions blank for a starting set. Calls appear on the private Jarvis calendar. Linked Google events remain read-only.</p></>}
  </div>{error && <p role="alert" className="text-sm text-rose-600">{error}</p>}<div className="flex justify-end gap-2 border-t pt-4"><button type="button" className={button} onClick={close}>Cancel</button><button type="submit" disabled={busy} className={primaryButton}>{busy ? "Saving…" : "Save"}</button></div></form></Modal>;
}
