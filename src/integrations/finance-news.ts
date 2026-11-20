import "server-only";
import { parseFinanceFeed, type BriefNewsSource } from "@/domain/brief-news";

const feeds = [
  { name: "Yahoo Finance", url: "https://finance.yahoo.com/news/rssindex" },
  { name: "CNBC Business", url: "https://www.cnbc.com/id/10001147/device/rss/rss.html" },
  { name: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
];

export async function loadFinanceNews(): Promise<BriefNewsSource> {
  const checkedAt = new Date().toISOString();
  for (const feed of feeds) {
    try {
      const response = await fetch(feed.url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(4_000), headers: { accept: "application/rss+xml, application/xml, text/xml" } });
      if (!response.ok) continue;
      if (Number(response.headers.get("content-length")) > 2_000_000) continue;
      const items = parseFinanceFeed(await response.text(), feed.name);
      if (!items.length) continue;
      const stale = Date.now() - new Date(items[0].publishedAt).getTime() > 48 * 3_600_000;
      return { state: stale ? "stale" : "ready", label: `${feed.name}${feed.name !== "Yahoo Finance" ? " · Yahoo unavailable" : ""}${stale ? " · older headlines" : ""}`, checkedAt, items };
    } catch { /* Each public feed fails independently of the rest of the brief. */ }
  }
  return { state: "error", label: "Finance news is temporarily unavailable. Refresh to retry.", checkedAt, items: [] };
}
