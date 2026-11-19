// @vitest-environment node
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import type { Database } from "@/db/client";
import { commitImport, importQuestions, linkWorkTask, recruitingSnapshot, recordReview, saveApplication, saveCall, saveContact, saveDraft, saveFirm, stageImport } from "@/data/recruiting";
import { previewWorkbook } from "@/domain/recruiting-import";
import { runRecruitingForUser } from "@/jobs/recruiting";
const auth = vi.hoisted(() => ({
  viewer: vi.fn()
}));
vi.mock("@/lib/auth", () => ({
  getCurrentViewer: auth.viewer
}));
describe("persistent recruiting lifecycle", () => {
  let client: PGlite;
  let db: Database;
  let contactId: string;
  let firmId: string;
  beforeAll(async () => {
    auth.viewer.mockResolvedValue({
      email: "owner@example.com",
      name: "Owner",
      image: null
    });
    client = new PGlite();
    const d = drizzle(client, {
      schema
    });
    await migrate(d, {
      migrationsFolder: path.resolve("drizzle")
    });
    db = d as unknown as Database;
  });
  afterAll(async () => {
    await client?.close();
  });
  it("creates a firm/contact and exactly one introduction, independent from applications", async () => {
    firmId = await saveFirm({
      name: "Example Partners"
    }, undefined, db);
    contactId = await saveContact({
      firmId,
      name: "Alex Example",
      email: "alex@example.com"
    }, undefined, db);
    await saveContact({
      firmId,
      name: "Alex Example",
      email: "alex@example.com"
    }, undefined, db);
    await saveApplication({
      firmId,
      role: "Summer Analyst",
      cycle: "2027"
    }, undefined, db);
    await saveApplication({
      firmId,
      role: "Summer Analyst",
      cycle: "2028"
    }, undefined, db);
    const s = await recruitingSnapshot(db);
    expect(s.contacts).toHaveLength(1);
    expect(s.drafts).toHaveLength(1);
    expect(s.applications).toHaveLength(2);
    expect(s.drafts[0].body).toContain("Hi Alex");
  });
  it("does not treat copying as sending, and preserves edited drafts", async () => {
    let s = await recruitingSnapshot(db);
    const d = s.drafts[0];
    await saveDraft({
      id: d.id,
      subject: d.subject,
      body: "A personally edited message",
      state: "Copied"
    }, db);
    s = await recruitingSnapshot(db);
    expect(s.contacts[0].stage).toBe("Not contacted");
    expect(s.drafts[0]).toMatchObject({
      edited: true,
      state: "Copied",
      body: "A personally edited message"
    });
    await saveContact({
      ...s.contacts[0],
      notes: "Updated notes"
    }, contactId, db);
    expect((await recruitingSnapshot(db)).drafts[0].body).toBe("A personally edited message");
  });
  it("creates a thank-you only after a call is explicitly completed", async () => {
    const id = await saveCall({
      contactId,
      title: "Networking call",
      startsAt: "2026-11-10T15:00:00Z",
      endsAt: "2026-11-10T15:30:00Z"
    }, undefined, db);
    let s = await recruitingSnapshot(db);
    expect(s.drafts.some(d => d.kind === "Thank-you")).toBe(false);
    await saveCall({
      ...s.calls[0],
      stage: "Completed"
    }, id, db);
    s = await recruitingSnapshot(db);
    expect(s.drafts.filter(d => d.kind === "Thank-you")).toHaveLength(1);
  });
  it("links one persistent Work task per action across retries", async () => {
    const a = await linkWorkTask("contact:" + contactId, "Follow up with Alex", "2026-11-20", "/recruiting/contacts", db);
    const b = await linkWorkTask("contact:" + contactId, "Follow up with Alex", "2026-11-20", "/recruiting/contacts", db);
    expect(a).toBe(b);
    expect(await db.select().from(schema.tasks)).toHaveLength(1);
  });
  it("reconciles imports and does not overwrite user edits on rerun", async () => {
    const p = previewWorkbook("network.csv", Buffer.from("Name,Firm,Email\nJordan,Second Firm,jordan@example.com\nUnknown,,"));
    const batch = await stageImport(p, db);
    const report = await commitImport(batch.id, p.rows, db);
    expect(report).toMatchObject({
      contacts: 1,
      firms: 1,
      skipped: 2
    });
    expect(await commitImport(batch.id, p.rows, db)).toEqual(report);
    const s = await recruitingSnapshot(db);
    expect(s.contacts.filter(c => c.email === "jordan@example.com")).toHaveLength(1);
  });
  it("records source-keyed questions once and retains separate review attempts", async () => {
    const q = {
      key: "guide:accounting:1",
      category: "Accounting",
      number: 1,
      prompt: "Explain the statements.",
      answer: "Income, balance sheet, cash flow.",
      page: 76,
      verified: true
    };
    expect(await importQuestions([q], db)).toBe(1);
    expect(await importQuestions([q], db)).toBe(0);
    const s = await recruitingSnapshot(db);
    await recordReview(s.questions[0].id, "Again", db);
    await recordReview(s.questions[0].id, "Confident", db);
    expect((await recruitingSnapshot(db)).attempts).toHaveLength(2);
  });
  it("runs daily preparation once and preserves edited outreach on retries", async () => {
    const [user] = await db.select().from(schema.users);
    const first = await runRecruitingForUser(user.id, false, db);
    const second = await runRecruitingForUser(user.id, false, db);
    expect(first.state).toBe("succeeded");
    expect(second.state).toBe("skipped");
    expect((await recruitingSnapshot(db)).drafts.find(d => d.contactId === contactId && d.kind === "Introduction")?.body).toBe("A personally edited message");
  });
  it("rejects another viewer's record identifiers", async () => {
    auth.viewer.mockResolvedValue({
      email: "other@example.com",
      name: "Other",
      image: null
    });
    await expect(saveContact({
      firmId,
      name: "Other"
    }, contactId, db)).rejects.toThrow("unavailable");
    expect((await recruitingSnapshot(db)).contacts).toHaveLength(0);
    auth.viewer.mockResolvedValue({
      email: "owner@example.com",
      name: "Owner",
      image: null
    });
  });
});
