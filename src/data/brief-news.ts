import "server-only";
import { cookies } from "next/headers";
import { getCurrentViewer } from "@/lib/auth";
import { GmailApiAdapter } from "@/integrations/gmail/adapter";
import { getGmailOAuthConfig, refreshGmailAccessToken } from "@/integrations/gmail/oauth";
import { GMAIL_SESSION_COOKIE, unsealGmailSession } from "@/integrations/gmail/session";
import { newsText, type BriefNews, type BriefNewsSource } from "@/domain/brief-news";
import { loadFinanceNews } from "@/integrations/finance-news";

export async function loadCreNews(): Promise<BriefNewsSource> {
  const checkedAt = new Date().toISOString();
  try {
    if (!await getCurrentViewer()) return { state: "disconnected", label: "Sign in to read CRE Daily.", checkedAt, items: [] };
    const jar = await cookies();
    const session = unsealGmailSession(jar.get(GMAIL_SESSION_COOKIE)?.value);
    if (!session) return { state: "disconnected", label: "Connect Gmail in Settings to include CRE Daily.", checkedAt, items: [] };
    const token = session.expiresAt > Date.now() + 60_000 ? session.accessToken : (await refreshGmailAccessToken(getGmailOAuthConfig(), session.refreshToken)).accessToken;
    const gmail = new GmailApiAdapter(token);
    const result = await gmail.searchMessages("{from:news.credaily.com from:newyork.credaily.com from:credaily.com} newer_than:7d -in:trash -in:spam", undefined, 4);
    const messages = await Promise.allSettled(result.ids.map(id => gmail.readMessageSummary(id)));
    const items = messages.flatMap(result => {
      if (result.status !== "fulfilled") return [];
      const m = result.value;
      const sender = m.from.match(/<([^>]+)>/)?.[1] ?? m.from.trim();
      if (!/^[^\s@<>]+@(?:[a-z0-9-]+\.)*credaily\.com$/i.test(sender) || !m.receivedAt || Date.now() - new Date(m.receivedAt).getTime() > 7 * 86_400_000) return [];
      return [{ id: m.id, title: newsText(m.subject, 180), summary: newsText(m.snippet), source: /newyork\.credaily\.com/i.test(sender) ? "CRE Daily New York" : "CRE Daily", publishedAt: m.receivedAt, url: `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(session.email)}#all/${encodeURIComponent(m.id)}` }];
    }).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 2);
    if (!items.length && messages.some(m => m.status === "rejected")) throw new Error("Newsletter metadata unavailable");
    const stale = items.length > 0 && Date.now() - new Date(items[0].publishedAt).getTime() > 48 * 3_600_000;
    return { state: stale ? "stale" : items.length ? "ready" : "empty", label: items.length ? `CRE Daily · read-only Gmail${stale ? " · older newsletters" : ""}` : "No CRE Daily newsletters received in the last seven days.", checkedAt, items };
  } catch {
    return { state: "error", label: "CRE Daily could not be loaded. Refresh or reconnect Gmail in Settings.", checkedAt, items: [] };
  }
}

export async function loadBriefNews(): Promise<BriefNews> {
  const [cre, finance] = await Promise.all([loadCreNews(), loadFinanceNews()]);
  return { cre, finance };
}
