import { z } from "zod";
export const contactStages = ["Not contacted", "Contacted", "Replied", "Call scheduled", "Active relationship", "Paused", "Closed"] as const;
export const applicationStages = ["Saved", "Preparing", "Submitted", "Assessment", "First round", "Further rounds", "Offer", "Rejected", "Withdrawn", "Closed"] as const;
export const callStages = ["Scheduled", "Completed", "Canceled"] as const;
export const assessments = ["Again", "Learning", "Confident"] as const;
const short = z.string().trim().max(240);
const notes = z.string().trim().max(20_000).default("");
const link = z.union([z.literal(""), z.url().refine(v => ["https:", "http:"].includes(new URL(v).protocol), "Use an http or https link")]).default("");
export const firmInput = z.object({
  name: short.min(1),
  industry: short.default("Unclassified"),
  website: link,
  notes,
  talkingPoints: notes,
  sources: notes,
  suggested: z.boolean().default(false)
});
export const contactInput = z.object({
  firmId: z.uuid(),
  name: short.min(1),
  email: z.union([z.literal(""), z.email()]).default(""),
  group: short.default(""),
  role: short.default(""),
  office: short.default(""),
  profileUrl: link,
  stage: z.enum(contactStages).default("Not contacted"),
  notes,
  background: notes,
  priority: z.enum(["High", "Normal", "Low"]).default("Normal"),
  nextDate: z.union([z.literal(""), z.iso.date()]).default(""),
  emailOrigin: z.enum(["Provided", "Published", "Inferred", "Unknown"]).default("Provided"),
  source: short.default("Manual"),
  sourceKey: short.default(""),
  raw: z.record(z.string(), z.string()).default({})
});
export const applicationInput = z.object({
  firmId: z.uuid(),
  role: short.min(1),
  group: short.default(""),
  office: short.default(""),
  cycle: short.default(""),
  stage: z.enum(applicationStages).default("Saved"),
  deadline: z.union([z.literal(""), z.iso.date()]).default(""),
  url: link,
  notes,
  nextStep: short.default(""),
  sourceKey: short.default(""),
  raw: z.record(z.string(), z.string()).default({})
});
export const callInput = z.object({
  contactId: z.uuid(),
  title: short.min(1),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  stage: z.enum(callStages).default("Scheduled"),
  location: short.default(""),
  notes,
  questions: notes,
  eventId: short.default("")
}).refine(v => new Date(v.endsAt) > new Date(v.startsAt), "End time must follow start time");
export const questionInput = z.object({
  key: short.min(1),
  category: short.min(1),
  number: z.number().int().positive(),
  prompt: z.string().trim().min(1).max(20_000),
  answer: z.string().trim().min(1).max(40_000),
  page: z.number().int().positive(),
  sourceUrl: link,
  resourceUrl: link,
  document: short.default("M&I 400"),
  verified: z.boolean().default(false)
});
export const defaultSubject = "Georgetown Sophomore Daniel DeVerna";
export const defaultTemplate = "Hi {{firstName}},\n\nMy name is Daniel DeVerna, and I am a sophomore at Georgetown involved in the university's Public Real Estate Fund. I am interested in learning more about {{firm}}{{groupPhrase}}.\n\nWould you have 15 to 20 minutes over the next few weeks for a brief call about your experience?\n\nBest,\nDaniel DeVerna";
export const settingsInput = z.object({
  subject: short.min(1).default(defaultSubject),
  template: z.string().trim().min(1).max(10_000).default(defaultTemplate),
  weeklyGoal: z.number().int().min(0).max(100).default(12),
  followUpDays: z.number().int().min(1).max(90).default(7),
  syncDays: z.number().int().min(30).max(1825).default(365),
  dailyHour: z.number().int().min(0).max(23).default(8),
  dailyEnabled: z.boolean().default(true)
});
export type FirmInput = z.infer<typeof firmInput>;
export type ContactInput = z.infer<typeof contactInput>;
export type ApplicationInput = z.infer<typeof applicationInput>;
export type CallInput = z.infer<typeof callInput>;
export type QuestionInput = z.infer<typeof questionInput>;
export type RecruitingSettings = z.infer<typeof settingsInput>;
export type Firm = FirmInput & {
  id: string;
};
export type Contact = ContactInput & {
  id: string;
  stageLocked: boolean;
  lastActivity: string | null;
};
export type Application = ApplicationInput & {
  id: string;
  stageLocked: boolean;
};
export type Call = CallInput & {
  id: string;
};
export type Question = QuestionInput & {
  id: string;
};
export type Draft = {
  id: string;
  contactId: string;
  subject: string;
  body: string;
  kind: "Introduction" | "Follow-up" | "Thank-you";
  edited: boolean;
  state: "Draft" | "Copied" | "Sent" | "Archived";
  createdAt: string;
};
export type Attempt = {
  id: string;
  questionId: string;
  assessment: typeof assessments[number];
  reviewedAt: string;
  dueAt: string;
};
export type Evidence = {
  id: string;
  contactId: string | null;
  applicationId: string | null;
  kind: string;
  message: string;
  url: string;
  happenedAt: string;
  needsReview: boolean;
};
export type ImportReport = {
  id: string;
  name: string;
  createdAt: string;
  contacts: number;
  applications: number;
  firms: number;
  skipped: number;
  warnings: string[];
};
export type RecruitingSnapshot = {
  firms: Firm[];
  contacts: Contact[];
  applications: Application[];
  calls: Call[];
  drafts: Draft[];
  questions: Question[];
  attempts: Attempt[];
  evidence: Evidence[];
  imports: ImportReport[];
  settings: RecruitingSettings;
  sync: {
    connected: boolean;
    email: string;
    lastRun: string | null;
    message: string;
    running: boolean;
  };
};
export function normalizeFirm(value: string) {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
}
export function renderDraft(contact: Pick<Contact, "name" | "group">, firm: Pick<Firm, "name">, settings: RecruitingSettings) {
  const fields: Record<string, string> = {
    firstName: contact.name.trim().split(/\s+/)[0],
    name: contact.name,
    firm: firm.name,
    group: contact.group,
    groupPhrase: contact.group ? ` and your work in ${contact.group}` : ""
  };
  const render = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (whole, key: string) => fields[key] ?? whole);
  return {
    subject: render(settings.subject),
    body: render(settings.template)
  };
}
export function draftReady(draft: Draft, contact?: Contact) {
  return Boolean(contact?.email && contact.emailOrigin !== "Inferred" && !/\{\{.*?\}\}/.test(draft.body + draft.subject) && !["Paused", "Closed"].includes(contact.stage));
}
export function localDateKey(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}
export function reviewDue(assessment: typeof assessments[number], previousSuccesses: number, now = new Date()) {
  const days = assessment === "Again" ? 0 : assessment === "Learning" ? 1 : [1, 3, 7, 14][Math.min(previousSuccesses, 3)];
  return new Date(now.getTime() + days * 86_400_000).toISOString();
}
export function callQuestions(contact: Pick<Contact, "name" | "group" | "role">, firm: Pick<Firm, "name">) {
  return [`What led you to ${firm.name}, and what has shaped your experience there?`, `What does your work${contact.group ? ` in ${contact.group}` : " on your team"} look like across a typical project?`, "What distinguishes a strong junior team member, and what should I work on now?", "How did your expectations of the role compare with your experience?", "Is there anyone else you would recommend I speak with to learn more about the firm?"].join("\n\n");
}
export function latestAttempts(attempts: Attempt[]) {
  const result = new Map<string, Attempt>();
  for (const a of attempts) if (!result.has(a.questionId) || result.get(a.questionId)!.reviewedAt < a.reviewedAt) result.set(a.questionId, a);
  return result;
}
export function recruitingMetrics(s: RecruitingSnapshot, now = new Date()) {
  const today = localDateKey(now);
  const latest = latestAttempts(s.attempts);
  return {
    contacts: s.contacts.filter(c => c.stage !== "Closed").length,
    drafts: s.drafts.filter(d => ["Draft", "Copied"].includes(d.state) && draftReady(d, s.contacts.find(c => c.id === d.contactId))).length,
    applications: s.applications.filter(a => !["Rejected", "Withdrawn", "Closed"].includes(a.stage)).length,
    calls: s.calls.filter(c => c.stage === "Scheduled" && c.endsAt > now.toISOString()).length,
    confident: [...latest.values()].filter(a => a.assessment === "Confident").length,
    review: s.questions.filter(q => !latest.has(q.id) || latest.get(q.id)!.dueAt <= now.toISOString()).length,
    deadlines: s.applications.filter(a => a.deadline && a.deadline >= today && !["Submitted", "Offer", "Rejected", "Withdrawn", "Closed"].includes(a.stage)).sort((a, b) => a.deadline.localeCompare(b.deadline))
  };
}
export function csvEncode(rows: string[][]) {
  return rows.map(row => row.map(value => {
    const safe = /^[=+@\-\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n");
}
