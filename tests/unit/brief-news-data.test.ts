// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadCreNews } from "@/data/brief-news";
const mocks = vi.hoisted(() => ({ viewer: vi.fn(), cookies: vi.fn(), unseal: vi.fn(), search: vi.fn(), read: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentViewer: mocks.viewer }));
vi.mock("next/headers", () => ({ cookies: mocks.cookies }));
vi.mock("@/integrations/gmail/session", () => ({ GMAIL_SESSION_COOKIE: "jarvis_gmail", unsealGmailSession: mocks.unseal }));
vi.mock("@/integrations/gmail/oauth", () => ({ getGmailOAuthConfig: () => ({}), refreshGmailAccessToken: mocks.refresh }));
vi.mock("@/integrations/gmail/adapter", () => ({ GmailApiAdapter: class { searchMessages = mocks.search; readMessageSummary = mocks.read; } }));

describe("private CRE Daily source", () => {
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-19T15:00:00Z"));
    vi.resetAllMocks();
    mocks.viewer.mockResolvedValue({ email: "owner@example.com" });
    mocks.cookies.mockResolvedValue({ get: () => ({ value: "encrypted-cookie" }) });
    mocks.unseal.mockReturnValue({ email: "owner@example.com", accessToken: "test", refreshToken: "test-refresh", expiresAt: Date.now() + 3600_000 });
  });
  afterEach(() => vi.useRealTimers());
  it("requires a signed-in viewer and an existing Gmail connection", async () => {
    mocks.viewer.mockResolvedValue(null);
    expect((await loadCreNews()).state).toBe("disconnected");
    expect(mocks.cookies).not.toHaveBeenCalled();
    mocks.viewer.mockResolvedValue({ email: "owner@example.com" }); mocks.unseal.mockReturnValue(null);
    expect((await loadCreNews()).state).toBe("disconnected");
    expect(mocks.search).not.toHaveBeenCalled();
  });
  it("bounds the search, checks exact sender domains, and preserves useful partial results", async () => {
    mocks.search.mockResolvedValue({ ids: ["bad", "good", "failed"] });
    mocks.read.mockImplementation(async (id: string) => {
      if (id === "failed") throw new Error("Missing");
      return { id, subject: "Synthetic newsletter", snippet: "A short market update", from: id === "good" ? "CRE Daily <mail@news.credaily.com>" : "CRE Daily <mail@credaily.com.attacker.test>", receivedAt: "2026-11-19T11:00:00Z" };
    });
    const result = await loadCreNews();
    expect(result.state).toBe("ready"); expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe("good");
    expect(mocks.search).toHaveBeenCalledWith(expect.stringContaining("newer_than:7d"), undefined, 4);
    expect(result.items[0].url).toContain("authuser=owner%40example.com#all/good");
  });
  it("refreshes expired access and separates an empty mailbox from provider failure", async () => {
    mocks.unseal.mockReturnValue({ email: "owner@example.com", refreshToken: "test-refresh", expiresAt: 0 });
    mocks.refresh.mockResolvedValue({ accessToken: "fresh-test-token" }); mocks.search.mockResolvedValue({ ids: [] });
    expect((await loadCreNews()).state).toBe("empty"); expect(mocks.refresh).toHaveBeenCalled();
    mocks.search.mockRejectedValue(new Error("Provider failed"));
    expect((await loadCreNews()).state).toBe("error");
  });
});
