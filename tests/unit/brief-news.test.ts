import { afterEach, describe, expect, it, vi } from "vitest";
import { newsText, parseFinanceFeed } from "@/domain/brief-news";
import { loadFinanceNews } from "@/integrations/finance-news";

const now = new Date("2026-11-19T15:00:00Z");
const item = (title: string, link: string, date = "Thu, 19 Nov 2026 13:00:00 GMT") => `<item><title><![CDATA[${title}]]></title><link>${link}</link><description><![CDATA[<p>Markets &amp; business</p>]]></description><pubDate>${date}</pubDate></item>`;

describe("brief news", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  it("normalizes publisher markup and rejects unsafe, duplicate, undated, and old stories", () => {
    const xml = `<rss><channel>${item("Markets &amp; rates", "https://example.com/a")}${item("Duplicate", "https://example.com/a")}${item("Unsafe", "javascript:alert(1)")}${item("Old", "https://example.com/b", "Mon, 01 Jan 2024 10:00:00 GMT")}${item("Missing date", "https://example.com/c", "")}</channel></rss>`;
    expect(parseFinanceFeed(xml, "Publisher", now)).toEqual([{ id: "https://example.com/a", title: "Markets & rates", summary: "Markets & business", url: "https://example.com/a", publishedAt: "2026-11-19T13:00:00.000Z", source: "Publisher" }]);
    expect(newsText('<script>alert(1)</script><b>Hello</b> &#x2019; &#99999999;')).toBe("Hello ’");
  });
  it("falls back when Yahoo fails and identifies the actual publisher", async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response("Rate limited", { status: 429 })).mockResolvedValueOnce(new Response(`<rss>${item("Business headline", "https://example.com/a")}</rss>`));
    vi.stubGlobal("fetch", fetchMock);
    const result = await loadFinanceNews();
    expect(result.state).toBe("ready");
    expect(result.label).toBe("CNBC Business · Yahoo unavailable");
    expect(result.items[0].source).toBe("CNBC Business");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("reports feed failures honestly and labels older weekend headlines", async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    expect(await loadFinanceNews()).toMatchObject({ state: "error", items: [] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(`<rss>${item("Earlier story", "https://example.com/a", "Mon, 16 Nov 2026 13:00:00 GMT")}</rss>`)));
    expect(await loadFinanceNews()).toMatchObject({ state: "stale" });
  });
});
