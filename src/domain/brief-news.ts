export type BriefNewsItem = {
  id: string;
  title: string;
  summary: string;
  url: string;
  publishedAt: string;
  source: string;
};

export type BriefNewsSource = {
  state: "ready" | "empty" | "disconnected" | "error" | "stale";
  label: string;
  checkedAt: string;
  items: BriefNewsItem[];
};

export type BriefNews = { cre: BriefNewsSource; finance: BriefNewsSource };

// Feed content is always rendered as text. Never render publisher HTML.
export function newsText(value: string, limit = 240) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp);|&#(?:x[\da-f]+|\d+);/gi, entity => {
      const named: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&nbsp;": " " };
      if (named[entity.toLowerCase()]) return named[entity.toLowerCase()];
      const code = entity.slice(2, -1);
      const point = code[0].toLowerCase() === "x" ? parseInt(code.slice(1), 16) : Number(code);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
    }).replace(/\s+/g, " ").trim().slice(0, limit);
}

export function parseFinanceFeed(xml: string, source: string, now = new Date()): BriefNewsItem[] {
  if (xml.length > 2_000_000) throw new Error("News feed is too large");
  const read = (item: string, tag: string) => item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"))?.[1] ?? "";
  const seen = new Set<string>();
  return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].flatMap(([, item]) => {
    const title = newsText(read(item, "title"), 180);
    const url = newsText(read(item, "link"), 2048);
    const date = new Date(newsText(read(item, "pubDate")));
    // Keep dates honest and exclude obsolete cached stories and unsafe links.
    if (!title || !/^https?:\/\//i.test(url) || !Number.isFinite(date.getTime()) || date > new Date(now.getTime() + 3_600_000) || now.getTime() - date.getTime() > 7 * 86_400_000 || seen.has(url)) return [];
    seen.add(url);
    return [{ id: url, title, summary: newsText(read(item, "description")), url, publishedAt: date.toISOString(), source }];
  }).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 3);
}
