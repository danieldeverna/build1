import { describe, expect, it } from "vitest";
import { applicationSignal, emailAddresses } from "@/domain/recruiting-mail";
import { callInput, csvEncode, defaultTemplate, draftReady, renderDraft, reviewDue, settingsInput } from "@/domain/recruiting";
import type { Contact, Draft } from "@/domain/recruiting";
describe("recruiting workflow rules", () => {
  it("personalizes the supplied template without inventing a referral or affiliation", () => {
    const draft = renderDraft({
      name: "Alex Example",
      group: "Real Estate"
    }, {
      name: "Example Partners"
    }, settingsInput.parse({}));
    expect(draft.subject).toContain("Daniel DeVerna");
    expect(draft.body).toContain("Hi Alex");
    expect(draft.body).toContain("Example Partners and your work in Real Estate");
    expect(draft.body).not.toMatch(/GUSIF|Naveen|referred/i);
    expect(draft.body).not.toContain("{{");
  });
  it("keeps unknown template fields unresolved and blocks the send-ready queue", () => {
    const contact = {
      name: "Alex",
      group: "",
      email: "alex@example.com",
      emailOrigin: "Provided",
      stage: "Not contacted"
    } as Contact;
    const rendered = renderDraft(contact, {
      name: "Example"
    }, settingsInput.parse({
      template: defaultTemplate + " {{unknown}}"
    }));
    expect(draftReady({
      ...rendered,
      state: "Draft"
    } as Draft, contact)).toBe(false);
    expect(draftReady({
      body: "hello",
      subject: "hi"
    } as Draft, {
      ...contact,
      emailOrigin: "Inferred"
    })).toBe(false);
    expect(draftReady({
      body: "hello",
      subject: "hi"
    } as Draft, contact)).toBe(true);
  });
  it("does not infer meeting completion from a time and rejects reversed dates", () => {
    expect(callInput.safeParse({
      contactId: "11111111-1111-4111-8111-111111111111",
      title: "Call",
      startsAt: "2026-11-19T15:00:00Z",
      endsAt: "2026-11-19T14:00:00Z"
    }).success).toBe(false);
  });
  it("schedules explicit self-assessments without awarding mastery for a reveal", () => {
    const now = new Date("2026-11-19T12:00:00Z");
    expect(reviewDue("Again", 0, now)).toBe(now.toISOString());
    expect(reviewDue("Confident", 2, now)).toBe("2026-11-26T12:00:00.000Z");
  });
  it("escapes exported spreadsheet formulas and embedded quotes", () => {
    expect(csvEncode([["=SUM(A1)", 'A "quote"', "a,b"]])).toBe('"\'=SUM(A1)","A ""quote""","a,b"');
  });
  it("extracts exact mailbox identities rather than substring matching", () => {
    expect(emailAddresses('Alex <ALEX@example.com>, Other <other@example.com>')).toEqual(["alex@example.com", "other@example.com"]);
  });
  it("requires explicit application language and does not classify ordinary networking replies", () => {
    const base = {
      id: "1",
      threadId: "1",
      from: "a@firm.test",
      to: "d@example.com",
      subject: "Coffee chat",
      receivedAt: null,
      labels: [],
      snippet: "",
      body: "Happy to chat. What time works?"
    };
    expect(applicationSignal(base)).toBeNull();
    expect(applicationSignal({
      ...base,
      subject: "Application received",
      body: "Thank you for applying."
    })).toBe("Submitted");
    expect(applicationSignal({
      ...base,
      subject: "Application update",
      body: "Unfortunately we are not proceeding with your candidacy."
    })).toBe("Rejected");
  });
});
