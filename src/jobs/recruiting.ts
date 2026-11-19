import "server-only";
import { cookies } from "next/headers";
import { and, eq, lt, ne, or, sql } from "drizzle-orm";
import { getDatabase, type Database } from "@/db/client";
import { users, recruitingContacts as contacts, recruitingDrafts as drafts, recruitingEvidence as evidence, recruitingMailAccounts as accounts, recruitingJobs as jobs, recruitingApplications as applications, recruitingFirms as firms, recruitingPreferences as preferences } from "@/db/schema";
import { recruitingUser } from "@/data/recruiting";
import { GMAIL_SESSION_COOKIE, sealGmailSession, unsealGmailSession, type GmailSession } from "@/integrations/gmail/session";
import { getGmailOAuthConfig, refreshGmailAccessToken } from "@/integrations/gmail/oauth";
import { GmailApiAdapter } from "@/integrations/gmail/adapter";
import { applicationSignal, emailAddresses } from "@/domain/recruiting-mail";
import { localDateKey, renderDraft, settingsInput } from "@/domain/recruiting";
export async function enableRecruitingMail() {
  const {
    db,
    userId
  } = await recruitingUser();
  const jar = await cookies();
  const session = unsealGmailSession(jar.get(GMAIL_SESSION_COOKIE)?.value);
  if (!session) throw new Error("Connect Gmail in Settings first, then enable recruiting checks.");
  await db.insert(accounts).values({
    userId,
    email: session.email,
    encryptedSession: sealGmailSession(session)
  }).onConflictDoUpdate({
    target: accounts.userId,
    set: {
      email: session.email,
      encryptedSession: sealGmailSession(session),
      cursor: null,
      baselineHistory: null,
      pageToken: null,
      lastSyncedAt: null,
      message: "Ready for initial recruiting sync",
      updatedAt: new Date()
    }
  });
}
export async function disableRecruitingMail() {
  const {
    db,
    userId
  } = await recruitingUser();
  await db.delete(accounts).where(eq(accounts.userId, userId));
}
async function tokenSession(db: Database, userId: string, encrypted: string): Promise<GmailSession> {
  const old = unsealGmailSession(encrypted);
  if (!old) throw new Error("Reconnect Gmail to restore recruiting checks.");
  if (old.expiresAt > Date.now() + 60_000) return old;
  const refreshed = await refreshGmailAccessToken(getGmailOAuthConfig(), old.refreshToken);
  const session = {
    ...old,
    ...refreshed
  };
  await db.update(accounts).set({
    encryptedSession: sealGmailSession(session),
    updatedAt: new Date()
  }).where(eq(accounts.userId, userId));
  return session;
}
export async function runRecruitingForUser(userId: string, manual = false, database?: Database) {
  const db = database ?? (await getDatabase());
  const now = new Date();
  const runKey = manual ? `manual:${Math.floor(now.getTime() / 60_000)}` : `daily:${localDateKey(now)}`;
  const job = await db.transaction(async tx => {
    await tx.select({
      id: users.id
    }).from(users).where(eq(users.id, userId)).for("update");
    const [active] = await tx.select().from(jobs).where(and(eq(jobs.userId, userId), eq(jobs.state, "running"), sql`${jobs.leaseUntil} > ${now}`)).limit(1);
    if (active) return null;
    const [row] = await tx.insert(jobs).values({
      userId,
      runKey,
      state: "running",
      leaseUntil: new Date(Date.now() + 5 * 60_000)
    }).onConflictDoUpdate({
      target: [jobs.userId, jobs.runKey],
      set: {
        state: "running",
        leaseUntil: new Date(Date.now() + 5 * 60_000),
        updatedAt: now
      },
      setWhere: or(eq(jobs.state, "failed"), eq(jobs.state, "partial"), and(ne(jobs.state, "succeeded"), lt(jobs.leaseUntil, now)))
    }).returning();
    return row;
  });
  if (!job) return {
    message: "This check already ran or is running.",
    state: "skipped"
  };
  // Completed daily runs are not repeated, even after their lease expires.
  const [pref] = await db.select().from(preferences).where(eq(preferences.userId, userId));
  const settings = pref?.data ?? settingsInput.parse({});
  let processed = 0;
  let partial = false;
  let message = "Draft preparation complete. Gmail is not enabled.";
  try {
    const people = await db.select().from(contacts).where(eq(contacts.userId, userId));
    const companies = await db.select().from(firms).where(eq(firms.userId, userId));
    for (const c of people) {
      if (["Paused", "Closed"].includes(c.data.stage)) continue;
      const f = companies.find(f => f.id === c.firmId);
      if (!f) continue;
      if (c.data.stage === "Not contacted") {
        const intro = renderDraft(c.data, f.data, settings);
        await db.insert(drafts).values({
          userId,
          contactId: c.id,
          ...intro,
          kind: "Introduction"
        }).onConflictDoNothing();
      }
      if (c.data.stage === "Contacted" && c.lastActivity && now.getTime() - c.lastActivity.getTime() >= settings.followUpDays * 86_400_000) {
        await db.insert(drafts).values({
          userId,
          contactId: c.id,
          kind: "Follow-up",
          subject: `Following up: ${f.data.name}`,
          body: `Hi ${c.data.name.split(/\s+/)[0]},\n\nI wanted to follow up on my earlier note. I would appreciate the chance to hear about your experience at ${f.data.name} if you have a few minutes over the coming weeks.\n\nBest,\nDaniel DeVerna`
        }).onConflictDoNothing();
      }
    }
    const [account] = await db.select().from(accounts).where(eq(accounts.userId, userId));
    if (account) {
      const session = await tokenSession(db, userId, account.encryptedSession);
      const adapter = new GmailApiAdapter(session.accessToken);
      const initialHistory = account.cursor ?? account.baselineHistory ?? (await adapter.profile()).historyId;
      if (!account.cursor && !account.baselineHistory) await db.update(accounts).set({
        baselineHistory: initialHistory
      }).where(eq(accounts.userId, userId));
      let ids: string[] = [];
      let next: string | null = null;
      let historyId = initialHistory;
      if (account.cursor) {
        try {
          const h = await adapter.historySince(account.cursor, account.pageToken ?? undefined);
          ids = h.ids;
          next = h.nextPageToken;
          historyId = h.historyId;
        } catch (error) {
          if (!(error instanceof Error) || !/404|history/i.test(error.message)) throw error;
          await db.update(accounts).set({
            cursor: null,
            baselineHistory: null,
            pageToken: null,
            message: "Mail history expired. Restarting bounded backfill."
          }).where(eq(accounts.userId, userId));
          throw new Error("Mail history expired. Run checks again to complete a fresh backfill.");
        }
      } else {
        const page = await adapter.searchMessages(`newer_than:${settings.syncDays}d -in:spam -in:trash`, account.pageToken ?? undefined);
        ids = page.ids;
        next = page.nextPageToken;
      }
      const appRows = await db.select().from(applications).where(eq(applications.userId, userId));
      for (const id of ids) {
        const m = await adapter.readMessage(id);
        const from = emailAddresses(m.from);
        const to = emailAddresses(m.to);
        const sent = m.labels.includes("SENT");
        const happenedAt = m.receivedAt ? new Date(m.receivedAt) : now;
        for (const c of people) {
          if (!c.data.email) continue;
          const email = c.data.email.toLowerCase();
          if (!(sent ? to.includes(email) : from.includes(email))) continue;
          const kind = sent ? "Sent email" : "Reply received";
          const [inserted] = await db.insert(evidence).values({
            userId,
            sourceKey: `gmail:${session.email}:${id}:${c.id}`,
            contactId: c.id,
            kind,
            message: m.subject,
            url: `https://mail.google.com/mail/u/${encodeURIComponent(session.email)}/#all/${m.threadId}`,
            happenedAt
          }).onConflictDoNothing().returning();
          if (inserted && (!c.lastActivity || happenedAt > c.lastActivity)) {
            const stage = c.stageLocked || ["Paused", "Closed", "Call scheduled", "Active relationship"].includes(c.data.stage) ? c.data.stage : sent ? "Contacted" : "Replied";
            await db.update(contacts).set({
              data: {
                ...c.data,
                stage
              },
              lastActivity: happenedAt,
              updatedAt: now
            }).where(eq(contacts.id, c.id));
            c.data.stage = stage;
            c.lastActivity = happenedAt;
            if (!sent) await db.update(drafts).set({
              state: "Archived",
              updatedAt: now
            }).where(and(eq(drafts.contactId, c.id), eq(drafts.kind, "Follow-up"), eq(drafts.state, "Draft")));
          }
          if (sent) await db.update(drafts).set({
            state: "Sent",
            updatedAt: now
          }).where(and(eq(drafts.userId, userId), eq(drafts.contactId, c.id), eq(drafts.subject, m.subject), or(eq(drafts.state, "Copied"), eq(drafts.state, "Draft"))));
        }
        const signal = sent ? null : applicationSignal(m);
        if (signal) {
          const possible = appRows.filter(a => {
            const f = companies.find(f => f.id === a.firmId);
            return f && m.subject.toLowerCase().includes(f.data.name.toLowerCase());
          });
          for (const a of possible) {
            await db.insert(evidence).values({
              userId,
              sourceKey: `gmail:${session.email}:${id}:application:${a.id}`,
              applicationId: a.id,
              kind: `Application: ${signal}`,
              message: m.subject,
              url: `https://mail.google.com/mail/u/${encodeURIComponent(session.email)}/#all/${m.threadId}`,
              happenedAt,
              needsReview: true
            }).onConflictDoNothing();
          }
        }
        processed++;
      }
      partial = Boolean(next);
      message = `Checked ${processed} messages. ${next ? "More mail remains. Continue checks to resume." : "Recruiting mail is current."}`;
      await db.update(accounts).set({
        cursor: next ? account.cursor : historyId,
        baselineHistory: next ? initialHistory : null,
        pageToken: next,
        lastSyncedAt: next ? account.lastSyncedAt : now,
        message,
        updatedAt: now
      }).where(eq(accounts.userId, userId));
    }
    await db.update(jobs).set({
      state: partial ? "partial" : "succeeded",
      message,
      updatedAt: new Date(),
      leaseUntil: new Date(Date.now() + 86400_000)
    }).where(eq(jobs.id, job.id));
    return {
      state: partial ? "partial" : "succeeded",
      message
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Recruiting checks failed.";
    await db.update(jobs).set({
      state: "failed",
      message: msg,
      updatedAt: new Date(),
      leaseUntil: new Date()
    }).where(eq(jobs.id, job.id));
    return {
      state: "failed",
      message: msg
    };
  }
}
export async function runRecruitingChecks() {
  const {
    userId
  } = await recruitingUser();
  return runRecruitingForUser(userId, true);
}
export async function runScheduledRecruiting() {
  const db = await getDatabase();
  const people = await db.select({
    userId: contacts.userId
  }).from(contacts).groupBy(contacts.userId);
  const results = [];
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    hourCycle: "h23"
  }).format(new Date()));
  for (const p of people) {
    const [s] = await db.select().from(preferences).where(eq(preferences.userId, p.userId));
    const settings = s?.data ?? settingsInput.parse({});
    if (settings.dailyEnabled && hour >= settings.dailyHour) results.push(await runRecruitingForUser(p.userId));
  }
  return results;
}
