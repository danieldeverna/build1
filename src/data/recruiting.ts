import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDatabase, type Database } from "@/db/client";
import { users, activityLogs, tasks, recruitingFirms as firms, recruitingContacts as contacts, recruitingApplications as applications, recruitingDrafts as drafts, recruitingCalls as calls, recruitingQuestions as questions, recruitingAttempts as attempts, recruitingPreferences as preferences, recruitingImports as imports, recruitingEvidence as evidence, recruitingMailAccounts as mailAccounts, recruitingJobs as jobs, recruitingTaskLinks as taskLinks } from "@/db/schema";
import { getCurrentViewer } from "@/lib/auth";
import { applicationInput, callInput, callQuestions, contactInput, firmInput, normalizeFirm, questionInput, renderDraft, reviewDue, settingsInput, type Attempt, type Draft, type RecruitingSnapshot } from "@/domain/recruiting";
import { importDate, type ImportPreview } from "@/domain/recruiting-import";
import { z } from "zod";
export class RecruitingError extends Error {}
export async function recruitingUser(database?: Database) {
  const db = database ?? (await getDatabase());
  const viewer = await getCurrentViewer();
  if (!viewer?.email) throw new RecruitingError("Sign in to access recruiting.");
  const [user] = await db.insert(users).values({
    email: viewer.email.toLowerCase(),
    name: viewer.name,
    imageUrl: viewer.image
  }).onConflictDoUpdate({
    target: users.email,
    set: {
      name: viewer.name,
      updatedAt: new Date()
    }
  }).returning({
    id: users.id
  });
  if (!user) throw new RecruitingError("Could not resolve your private workspace.");
  return {
    db,
    userId: user.id
  };
}
export async function recruitingSnapshot(database?: Database): Promise<RecruitingSnapshot> {
  const {
    db,
    userId
  } = await recruitingUser(database);
  const [f, c, a, d, cl, q, at, p, im, ev, mail, job] = await Promise.all([db.select().from(firms).where(eq(firms.userId, userId)), db.select().from(contacts).where(eq(contacts.userId, userId)), db.select().from(applications).where(eq(applications.userId, userId)), db.select().from(drafts).where(eq(drafts.userId, userId)), db.select().from(calls).where(eq(calls.userId, userId)), db.select().from(questions).where(eq(questions.userId, userId)), db.select().from(attempts).where(eq(attempts.userId, userId)).orderBy(desc(attempts.createdAt)).limit(10_000), db.select().from(preferences).where(eq(preferences.userId, userId)), db.select().from(imports).where(and(eq(imports.userId, userId), eq(imports.committed, true))).orderBy(desc(imports.createdAt)).limit(20), db.select().from(evidence).where(eq(evidence.userId, userId)).orderBy(desc(evidence.happenedAt)).limit(100), db.select({
    email: mailAccounts.email,
    lastSyncedAt: mailAccounts.lastSyncedAt,
    message: mailAccounts.message
  }).from(mailAccounts).where(eq(mailAccounts.userId, userId)), db.select().from(jobs).where(eq(jobs.userId, userId)).orderBy(desc(jobs.createdAt)).limit(1)]);
  return {
    firms: f.map(r => ({
      id: r.id,
      ...r.data
    })),
    contacts: c.map(r => ({
      id: r.id,
      ...r.data,
      stageLocked: r.stageLocked,
      lastActivity: r.lastActivity?.toISOString() ?? null
    })),
    applications: a.map(r => ({
      id: r.id,
      ...r.data,
      stageLocked: r.stageLocked
    })),
    drafts: d.map(r => ({
      id: r.id,
      contactId: r.contactId,
      kind: r.kind as Draft["kind"],
      subject: r.subject,
      body: r.body,
      state: r.state as Draft["state"],
      edited: r.edited,
      createdAt: r.createdAt.toISOString()
    })),
    calls: cl.map(r => ({
      id: r.id,
      ...r.data
    })),
    questions: q.map(r => ({
      id: r.id,
      ...r.data
    })),
    attempts: at.map(r => ({
      id: r.id,
      questionId: r.questionId,
      assessment: r.assessment as Attempt["assessment"],
      reviewedAt: r.createdAt.toISOString(),
      dueAt: r.dueAt.toISOString()
    })),
    settings: p[0]?.data ?? settingsInput.parse({}),
    imports: im.map(r => ({
      id: r.id,
      name: r.name,
      createdAt: r.createdAt.toISOString(),
      ...r.report
    })),
    evidence: ev.map(r => ({
      id: r.id,
      contactId: r.contactId,
      applicationId: r.applicationId,
      kind: r.kind,
      message: r.message,
      url: r.url,
      happenedAt: r.happenedAt.toISOString(),
      needsReview: r.needsReview
    })),
    sync: {
      connected: Boolean(mail[0]),
      email: mail[0]?.email ?? "",
      lastRun: job[0]?.updatedAt?.toISOString() ?? mail[0]?.lastSyncedAt?.toISOString() ?? null,
      message: job[0]?.message || mail[0]?.message || "Enable the connected Gmail account to check recruiting mail.",
      running: job[0]?.state === "running" && job[0].leaseUntil > new Date()
    }
  };
}
async function log(db: Database, userId: string, action: string, targetId: string) {
  await db.insert(activityLogs).values({
    userId,
    action: `recruiting.${action}`,
    targetType: "recruiting",
    targetId,
    summary: `Recruiting ${action}`,
    metadata: {}
  });
}
async function ownFirm(db: Database, userId: string, id: string) {
  const [f] = await db.select().from(firms).where(and(eq(firms.id, id), eq(firms.userId, userId)));
  if (!f) throw new RecruitingError("That firm is unavailable.");
  return f;
}
async function ownContact(db: Database, userId: string, id: string) {
  const [c] = await db.select().from(contacts).where(and(eq(contacts.id, id), eq(contacts.userId, userId)));
  if (!c) throw new RecruitingError("That contact is unavailable.");
  return c;
}
export async function saveFirm(input: unknown, id?: string, database?: Database) {
  const {
    db,
    userId
  } = await recruitingUser(database);
  const data = firmInput.parse(input);
  if (id) {
    await ownFirm(db, userId, id);
    const [r] = await db.update(firms).set({
      data,
      nameKey: normalizeFirm(data.name),
      updatedAt: new Date()
    }).where(and(eq(firms.id, id), eq(firms.userId, userId))).returning();
    return r.id;
  }
  const [r] = await db.insert(firms).values({
    userId,
    nameKey: normalizeFirm(data.name),
    data
  }).onConflictDoNothing().returning();
  if (r) return r.id;
  const [f] = await db.select().from(firms).where(and(eq(firms.userId, userId), eq(firms.nameKey, normalizeFirm(data.name))));
  return f.id;
}
async function createDraft(db: Database, userId: string, contact: typeof contacts.$inferSelect, requestedKind?: Draft["kind"]) {
  const kind = requestedKind ?? (contact.data.stage === "Not contacted" ? "Introduction" : "Follow-up");
  const firm = await ownFirm(db, userId, contact.firmId);
  const [p] = await db.select().from(preferences).where(eq(preferences.userId, userId));
  const rendered = renderDraft(contact.data, firm.data, p?.data ?? settingsInput.parse({}));
  if (kind === "Follow-up") {
    rendered.subject = `Following up: ${firm.data.name}`;
    rendered.body = `Hi ${contact.data.name.split(/\s+/)[0]},\n\nI wanted to follow up on my earlier note. I would appreciate the chance to hear about your experience at ${firm.data.name} if you have a few minutes over the coming weeks.\n\nBest,\nDaniel DeVerna`;
  }
  if (kind === "Thank-you") {
    rendered.subject = `Thank you: ${firm.data.name}`;
    rendered.body = `Hi ${contact.data.name.split(/\s+/)[0]},\n\nThank you for taking the time to speak with me. I appreciated learning about your experience at ${firm.data.name}. I will keep you updated as I continue recruiting.\n\nBest,\nDaniel DeVerna`;
  }
  await db.insert(drafts).values({
    userId,
    contactId: contact.id,
    kind,
    ...rendered,
    state: ["Paused", "Closed", "Call scheduled"].includes(contact.data.stage) ? "Archived" : "Draft"
  }).onConflictDoNothing();
}
export async function saveContact(input: unknown, id?: string, database?: Database) {
  const {
    db,
    userId
  } = await recruitingUser(database);
  const data = contactInput.parse(input);
  await ownFirm(db, userId, data.firmId);
  const identityKey = data.email ? `email:${data.email.toLowerCase()}` : `person:${data.firmId}:${data.name.toLowerCase()}:${data.group.toLowerCase()}`;
  if (id) {
    const old = await ownContact(db, userId, id);
    const [r] = await db.update(contacts).set({
      firmId: data.firmId,
      identityKey,
      data,
      stageLocked: old.stageLocked || old.data.stage !== data.stage,
      updatedAt: new Date()
    }).where(and(eq(contacts.id, id), eq(contacts.userId, userId))).returning();
    await createDraft(db, userId, r);
    await log(db, userId, "contact.updated", id);
    return id;
  }
  const [r] = await db.insert(contacts).values({
    userId,
    firmId: data.firmId,
    identityKey,
    data
  }).onConflictDoNothing().returning();
  if (r) {
    await createDraft(db, userId, r);
    return r.id;
  }
  const [old] = await db.select().from(contacts).where(and(eq(contacts.userId, userId), eq(contacts.identityKey, identityKey)));
  return old.id;
}
export async function saveApplication(input: unknown, id?: string, database?: Database) {
  const {
    db,
    userId
  } = await recruitingUser(database);
  const data = applicationInput.parse(input);
  await ownFirm(db, userId, data.firmId);
  const sourceKey = data.sourceKey || [data.firmId, data.role, data.group, data.office, data.cycle].join(":").toLowerCase();
  if (id) {
    const [old] = await db.select().from(applications).where(and(eq(applications.id, id), eq(applications.userId, userId)));
    if (!old) throw new RecruitingError("That application is unavailable.");
    await db.update(applications).set({
      firmId: data.firmId,
      data,
      stageLocked: old.stageLocked || old.data.stage !== data.stage,
      updatedAt: new Date()
    }).where(and(eq(applications.id, id), eq(applications.userId, userId)));
    return id;
  }
  const [r] = await db.insert(applications).values({
    userId,
    firmId: data.firmId,
    sourceKey,
    data
  }).onConflictDoNothing().returning();
  return r?.id ?? "";
}
export async function saveCall(input: unknown, id?: string, database?: Database) {
  const {
    db,
    userId
  } = await recruitingUser(database);
  let data = callInput.parse(input);
  const contact = await ownContact(db, userId, data.contactId);
  const firm = await ownFirm(db, userId, contact.firmId);
  if (!data.questions) data = {
    ...data,
    questions: callQuestions(contact.data, firm.data)
  };
  if (id) {
    const [r] = await db.update(calls).set({
      contactId: data.contactId,
      data,
      updatedAt: new Date()
    }).where(and(eq(calls.id, id), eq(calls.userId, userId))).returning();
    if (!r) throw new RecruitingError("That call is unavailable.");
  } else {
    const [r] = await db.insert(calls).values({
      userId,
      contactId: data.contactId,
      data
    }).returning();
    id = r.id;
  }
  if (data.stage === "Completed") await createDraft(db, userId, contact, "Thank-you");
  return id;
}
export async function saveDraft(input: unknown, database?: Database) {
  const v = z.object({
    id: z.uuid(),
    subject: z.string().trim().min(1).max(240),
    body: z.string().trim().min(1).max(20_000),
    state: z.enum(["Draft", "Copied", "Sent", "Archived"]),
    regenerate: z.boolean().optional()
  }).parse(input);
  const {
    db,
    userId
  } = await recruitingUser(database);
  const [old] = await db.select().from(drafts).where(and(eq(drafts.id, v.id), eq(drafts.userId, userId)));
  if (!old) throw new RecruitingError("That draft is unavailable.");
  if (v.regenerate) {
    const c = await ownContact(db, userId, old.contactId);
    const f = await ownFirm(db, userId, c.firmId);
    const [p] = await db.select().from(preferences).where(eq(preferences.userId, userId));
    const next = renderDraft(c.data, f.data, p?.data ?? settingsInput.parse({}));
    await db.update(drafts).set({
      ...next,
      kind: "Introduction",
      edited: false,
      state: "Draft",
      updatedAt: new Date()
    }).where(eq(drafts.id, v.id));
    return;
  }
  await db.update(drafts).set({
    subject: v.subject,
    body: v.body,
    state: v.state,
    edited: old.edited || old.subject !== v.subject || old.body !== v.body,
    updatedAt: new Date()
  }).where(and(eq(drafts.id, v.id), eq(drafts.userId, userId)));
  if (v.state === "Sent" && old.state !== "Sent") {
    const c = await ownContact(db, userId, old.contactId);
    await db.update(contacts).set({
      data: {
        ...c.data,
        stage: c.stageLocked ? c.data.stage : "Contacted"
      },
      lastActivity: new Date(),
      updatedAt: new Date()
    }).where(eq(contacts.id, c.id));
    await log(db, userId, "outreach.manually-confirmed", v.id);
  }
}
export async function saveRecruitingSettings(input: unknown, database?: Database) {
  const data = settingsInput.parse(input);
  if (/\{\{(?!firstName\}\}|name\}\}|firm\}\}|group\}\}|groupPhrase\}\})/.test(data.template + data.subject)) throw new RecruitingError("Supported template fields: firstName, name, firm, group, groupPhrase.");
  const {
    db,
    userId
  } = await recruitingUser(database);
  await db.insert(preferences).values({
    userId,
    data
  }).onConflictDoUpdate({
    target: preferences.userId,
    set: {
      data,
      updatedAt: new Date()
    }
  });
}
export async function recordReview(questionId: string, assessment: Attempt["assessment"], database?: Database) {
  z.uuid().parse(questionId);
  z.enum(["Again", "Learning", "Confident"]).parse(assessment);
  const {
    db,
    userId
  } = await recruitingUser(database);
  const [q] = await db.select().from(questions).where(and(eq(questions.id, questionId), eq(questions.userId, userId)));
  if (!q) throw new RecruitingError("That question is unavailable.");
  const previous = await db.select().from(attempts).where(and(eq(attempts.questionId, questionId), eq(attempts.userId, userId))).orderBy(desc(attempts.createdAt)).limit(4);
  let successes = 0;
  for (const a of previous) {
    if (a.assessment !== "Confident") break;
    successes++;
  }
  await db.insert(attempts).values({
    userId,
    questionId,
    assessment,
    dueAt: new Date(reviewDue(assessment, successes))
  });
}
export async function importQuestions(input: unknown, database?: Database) {
  const data = z.array(questionInput).min(1).max(1000).parse(input);
  const {
    db,
    userId
  } = await recruitingUser(database);
  let count = 0;
  for (const q of data) {
    const [r] = await db.insert(questions).values({
      userId,
      sourceKey: q.key,
      data: q
    }).onConflictDoNothing().returning({
      id: questions.id
    });
    if (r) count++;
  }
  return count;
}
export async function saveQuestion(id: string, input: unknown, database?: Database) {
  const data = questionInput.parse(input);
  const {
    db,
    userId
  } = await recruitingUser(database);
  const [r] = await db.update(questions).set({
    data,
    updatedAt: new Date()
  }).where(and(eq(questions.id, id), eq(questions.userId, userId))).returning();
  if (!r) throw new RecruitingError("That question is unavailable.");
  await log(db, userId, "question.updated", id);
}
export async function linkWorkTask(actionKey: string, title: string, dueDate: string, href: string, database?: Database) {
  z.string().max(240).parse(actionKey);
  const {
    db,
    userId
  } = await recruitingUser(database);
  return db.transaction(async tx => {
    await tx.select({
      id: users.id
    }).from(users).where(eq(users.id, userId)).for("update");
    const [old] = await tx.select().from(taskLinks).where(and(eq(taskLinks.userId, userId), eq(taskLinks.actionKey, actionKey)));
    if (old) return old.taskId;
    const [t] = await tx.insert(tasks).values({
      userId,
      title: title.slice(0, 160),
      category: "recruiting",
      dueDate: dueDate || null,
      notes: `Recruiting details: ${href}`,
      source: "build1",
      priority: "medium"
    }).returning();
    await tx.insert(taskLinks).values({
      userId,
      actionKey,
      taskId: t.id
    });
    await log(tx as Database, userId, "task.created", t.id);
    return t.id;
  });
}
export async function stageImport(preview: ImportPreview, database?: Database, sourceArchive?: string) {
  const {
    db,
    userId
  } = await recruitingUser(database);
  const [r] = await db.insert(imports).values({
    userId,
    fingerprint: preview.fingerprint,
    name: preview.name,
    raw: sourceArchive ? {
      preview,
      sourceArchive
    } : preview,
    report: {
      contacts: 0,
      applications: 0,
      firms: 0,
      skipped: 0,
      warnings: []
    }
  }).onConflictDoNothing().returning();
  if (r) return {
    id: r.id,
    committed: false
  };
  const [old] = await db.select().from(imports).where(and(eq(imports.userId, userId), eq(imports.fingerprint, preview.fingerprint)));
  return {
    id: old.id,
    committed: old.committed
  };
}
const importRowSchema = z.object({
  sheet: z.string().max(240),
  row: z.number().int().positive(),
  kind: z.enum(["contact", "application", "firm", "review", "header"]),
  values: z.record(z.string(), z.string().max(30_000)),
  mapped: z.record(z.string(), z.string().max(30_000)),
  warning: z.string().max(1000)
});
export async function commitImport(id: string, input: unknown, database?: Database) {
  z.uuid().parse(id);
  const rows = z.array(importRowSchema).max(15_000).parse(input);
  const {
    db,
    userId
  } = await recruitingUser(database);
  return db.transaction(async tx => {
    await tx.select({
      id: users.id
    }).from(users).where(eq(users.id, userId)).for("update");
    const [batch] = await tx.select().from(imports).where(and(eq(imports.id, id), eq(imports.userId, userId)));
    if (!batch) throw new RecruitingError("Import preview is unavailable.");
    if (batch.committed) return batch.report;
    const original = (batch.raw as {
      preview?: ImportPreview;
    }).preview ?? batch.raw as ImportPreview;
    const allowed = new Set(original.rows.map(r => `${r.sheet}:${r.row}`));
    if (new Set(rows.map(r => `${r.sheet}:${r.row}`)).size !== rows.length || rows.some(r => !allowed.has(`${r.sheet}:${r.row}`))) throw new RecruitingError("Import row does not belong to the source workbook.");
    const report = {
      contacts: 0,
      applications: 0,
      firms: 0,
      skipped: 0,
      warnings: [] as string[]
    };
    for (const row of rows) {
      const m = row.mapped;
      if (row.kind === "header" || row.kind === "review" || !m.firm) {
        report.skipped++;
        if (row.kind !== "header") report.warnings.push(`${row.sheet}, row ${row.row}: ${row.warning || "Retained for review"}`);
        continue;
      }
      let [f] = await tx.select().from(firms).where(and(eq(firms.userId, userId), eq(firms.nameKey, normalizeFirm(m.firm))));
      if (!f) {
        [f] = await tx.insert(firms).values({
          userId,
          nameKey: normalizeFirm(m.firm),
          data: firmInput.parse({
            name: m.firm,
            industry: m.industry || "Unclassified",
            website: /^https?:/.test(m.website ?? "") ? m.website : ""
          })
        }).returning();
        report.firms++;
      }
      if (row.kind === "contact") {
        const stage = matchContactStage(m.stage);
        const sourceKey = `${row.sheet}:${row.row}`;
        const email = z.email().safeParse(m.email);
        const data = contactInput.parse({
          firmId: f.id,
          name: m.name,
          email: email.success ? email.data : "",
          group: m.group || "",
          role: m.role || "",
          office: m.office || "",
          profileUrl: /^https?:/.test(m.profileUrl ?? "") ? m.profileUrl : "",
          stage,
          notes: [m.notes, m.email && !email.success ? `Original email: ${m.email}` : "", m.stage ? `Imported status: ${m.stage}` : ""].filter(Boolean).join("\n"),
          background: m.background || "",
          source: batch.name,
          sourceKey,
          raw: row.values,
          nextDate: importDate(m.nextDate)
        });
        const identityKey = data.email ? `email:${data.email.toLowerCase()}` : `source:${normalizeFirm(m.firm)}:${data.name.toLowerCase()}:${data.group.toLowerCase()}`;
        const [c] = await tx.insert(contacts).values({
          userId,
          firmId: f.id,
          identityKey,
          data
        }).onConflictDoNothing().returning();
        if (c) {
          await createDraft(tx as Database, userId, c);
          report.contacts++;
        } else report.skipped++;
      }
      if (row.kind === "application") {
        const data = applicationInput.parse({
          firmId: f.id,
          role: m.program || m.role || "Application",
          group: m.group || "",
          office: m.office || "",
          cycle: m.cycle || "",
          stage: matchApplicationStage(m.stage),
          deadline: importDate(m.deadline),
          url: /^https?:/.test(m.url ?? "") ? m.url : "",
          notes: [m.notes, m.stage ? `Imported status: ${m.stage}` : "", m.deadline && !importDate(m.deadline) ? `Original deadline: ${m.deadline}` : ""].filter(Boolean).join("\n"),
          nextStep: m.nextStep || "",
          sourceKey: `${normalizeFirm(m.firm)}:${m.program || m.role}:${m.group || ""}:${m.office || ""}:${m.cycle || ""}`.toLowerCase(),
          raw: row.values
        });
        const [a] = await tx.insert(applications).values({
          userId,
          firmId: f.id,
          sourceKey: data.sourceKey,
          data
        }).onConflictDoNothing().returning();
        if (a) report.applications++;else report.skipped++;
      }
    }
    const omitted = original.rows.length - rows.length;
    if (omitted > 0) {
      report.skipped += omitted;
      report.warnings.push(`${omitted} source rows excluded in preview and retained in the original import.`);
    }
    await tx.update(imports).set({
      committed: true,
      report,
      updatedAt: new Date()
    }).where(eq(imports.id, id));
    await log(tx as Database, userId, "import.completed", id);
    return report;
  });
}
export function matchContactStage(value = "") {
  const s = value.toLowerCase();
  return /not contacted|not yet|to contact/.test(s) ? "Not contacted" : /schedul/.test(s) ? "Call scheduled" : /repli|respond/.test(s) ? "Replied" : /active|spoke|completed|call done/.test(s) ? "Active relationship" : /sent|contacted|emailed/.test(s) ? "Contacted" : /pause/.test(s) ? "Paused" : /closed/.test(s) ? "Closed" : "Not contacted";
}
export function matchApplicationStage(value = "") {
  const s = value.toLowerCase();
  return /reject/.test(s) ? "Rejected" : /withdraw/.test(s) ? "Withdrawn" : /offer/.test(s) ? "Offer" : /superday|final|further|second round/.test(s) ? "Further rounds" : /first round|interview/.test(s) ? "First round" : /assessment|hirevue|test/.test(s) ? "Assessment" : /submitted|applied/.test(s) ? "Submitted" : /prepar|in progress/.test(s) ? "Preparing" : "Saved";
}
