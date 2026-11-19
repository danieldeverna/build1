import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OutreachView, PreparationView } from "@/components/recruiting/workflows";
import { ContactsView } from "@/components/recruiting/trackers";
import { settingsInput, type RecruitingSnapshot } from "@/domain/recruiting";
const snapshot = (): RecruitingSnapshot => ({
  firms: [{
    id: "f",
    name: "Example Partners",
    industry: "Private equity",
    website: "",
    notes: "",
    talkingPoints: "",
    sources: "",
    suggested: false
  }],
  contacts: [{
    id: "c",
    firmId: "f",
    name: "Alex Example",
    email: "alex@example.com",
    group: "Buyouts",
    role: "Associate",
    office: "New York",
    profileUrl: "",
    stage: "Not contacted",
    notes: "",
    background: "",
    priority: "Normal",
    nextDate: "",
    emailOrigin: "Provided",
    source: "Manual",
    sourceKey: "",
    raw: {},
    stageLocked: false,
    lastActivity: null
  }],
  applications: [],
  calls: [],
  drafts: [{
    id: "d",
    contactId: "c",
    subject: "Georgetown Sophomore Daniel DeVerna",
    body: "Hi Alex,\n\nCould we arrange a call?",
    kind: "Introduction",
    edited: false,
    state: "Draft",
    createdAt: "2026-11-18T12:00:00Z"
  }],
  questions: [{
    id: "q",
    key: "accounting:1",
    category: "Accounting",
    number: 1,
    prompt: "How do the statements link?",
    answer: "Net income links the statements.",
    page: 76,
    sourceUrl: "https://example.com/guide",
    resourceUrl: "",
    document: "Example guide",
    verified: true
  }],
  attempts: [],
  evidence: [],
  imports: [],
  settings: settingsInput.parse({}),
  sync: {
    connected: false,
    email: "",
    lastRun: null,
    message: "",
    running: false
  }
});
describe("recruiting interactions", () => {
  it("copies a reviewed message without reporting it as sent", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText
      }
    });
    const perform = vi.fn().mockResolvedValue({
      ok: true
    });
    render(<OutreachView s={snapshot()} perform={perform} busy={false} />);
    await user.click(screen.getByRole("button", {
      name: "Copy email"
    }));
    await waitFor(() => expect(perform).toHaveBeenCalledWith("draft", expect.objectContaining({
      state: "Copied"
    })));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Subject: Georgetown Sophomore"));
    expect(perform).not.toHaveBeenCalledWith("draft", expect.objectContaining({
      state: "Sent"
    }));
  });
  it("blocks copy for inferred addresses", () => {
    const s = snapshot();
    s.contacts[0].emailOrigin = "Inferred";
    render(<OutreachView s={s} perform={vi.fn()} busy={false} />);
    expect(screen.getByRole("button", {
      name: "Copy email"
    })).toBeDisabled();
    expect(screen.getByText(/Verify this inferred email/)).toBeInTheDocument();
  });
  it("requires revealing an answer before recording a self-assessment", async () => {
    const user = userEvent.setup();
    const perform = vi.fn().mockResolvedValue({
      ok: true
    });
    render(<PreparationView s={snapshot()} perform={perform} busy={false} />);
    expect(screen.queryByText("Net income links the statements.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", {
      name: "Confident"
    })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", {
      name: "Reveal answer"
    }));
    expect(screen.getByText("Net income links the statements.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", {
      name: "Confident"
    }));
    expect(perform).toHaveBeenCalledWith("review", {
      questionId: "q",
      assessment: "Confident"
    });
  });
  it("groups contacts through industry, firm, group, and role and filters empty results", () => {
    render(<ContactsView s={snapshot()} search="Alex" edit={vi.fn()} perform={vi.fn()} busy={false} />);
    for (const text of ["Private equity", "Example Partners", "Buyouts", "Associate · 1"]) expect(screen.getByText(text, {
      selector: "summary"
    })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", {
      name: "Filter connection status"
    }), {
      target: {
        value: "Closed"
      }
    });
    expect(screen.getByText("No contacts match your filters")).toBeInTheDocument();
  });
});
