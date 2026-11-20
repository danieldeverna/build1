import "server-only";

const API_ROOT = "https://gmail.googleapis.com/gmail/v1/users/me";

type GmailHeader = { name?: string; value?: string };
type GmailPart = { mimeType?: string; body?: { data?: string }; parts?: GmailPart[] };
type GmailApiMessage = { id?: string; threadId?: string; labelIds?: string[]; snippet?: string; internalDate?: string; payload?: { headers?: GmailHeader[]; mimeType?: string; body?: { data?: string }; parts?: GmailPart[] } };
type GmailListResponse = { messages?: Array<{ id?: string }>; nextPageToken?: string; error?: { message?: string } };

export type GmailMessageSummary = { id: string; threadId: string; from: string; to: string; subject: string; receivedAt: string | null; labels: string[]; snippet: string };
export type GmailMessage = GmailMessageSummary & { body: string };

function header(headers: GmailHeader[] | undefined, name: string) {
  return headers?.find((item) => item.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

function summary(message: GmailApiMessage): GmailMessageSummary | null {
  if (!message.id || !message.threadId) return null;
  const time = Number(message.internalDate);
  return { id: message.id, threadId: message.threadId, from: header(message.payload?.headers, "From"), to: header(message.payload?.headers, "To"), subject: header(message.payload?.headers, "Subject") || "(No subject)", receivedAt: Number.isFinite(time) ? new Date(time).toISOString() : null, labels: message.labelIds ?? [], snippet: message.snippet ?? "" };
}

function decode(data?: string) {
  if (!data) return "";
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

function bodyFromPart(part: GmailPart | undefined): string {
  if (!part) return "";
  if (part.mimeType === "text/plain") return decode(part.body?.data);
  if (part.mimeType === "text/html") return decode(part.body?.data).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?\s*>|<\/(?:p|div|tr)>/gi, "\n").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"');
  const plain = part.parts?.filter(p=>p.mimeType === "text/plain").map(bodyFromPart).find(Boolean);
  if(plain) return plain;
  return part.parts?.map(bodyFromPart).find(Boolean) ?? "";
}

export class GmailApiAdapter {
  constructor(private readonly accessToken: string) {}

  private async request<T>(url: URL) {
    const response = await fetch(url, { headers: { authorization: `Bearer ${this.accessToken}`, accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const result = await response.json() as T & { error?: { message?: string } };
    if (!response.ok) throw new Error(result.error?.message || `Gmail request failed (${response.status})`);
    return result;
  }

  async listRecentMessages(limit = 12) {
    const url = new URL(`${API_ROOT}/messages`);
    url.searchParams.set("maxResults", String(Math.min(Math.max(limit, 1), 25)));
    const result = await this.request<GmailListResponse>(url);
    const messages = await Promise.all((result.messages ?? []).filter((item) => item.id).map(async (item) => {
      const detailUrl = new URL(`${API_ROOT}/messages/${item.id}`);
      detailUrl.searchParams.set("format", "metadata");
      detailUrl.searchParams.append("metadataHeaders", "From");
      detailUrl.searchParams.append("metadataHeaders", "To");
      detailUrl.searchParams.append("metadataHeaders", "Subject");
      return summary(await this.request<GmailApiMessage>(detailUrl));
    }));
    return messages.filter((message): message is GmailMessageSummary => Boolean(message));
  }

  async searchMessages(query: string, pageToken?: string, limit = 50) {
    const url = new URL(`${API_ROOT}/messages`);
    url.searchParams.set("q", query);
    url.searchParams.set("maxResults", String(Math.min(Math.max(limit, 1), 50)));
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const result = await this.request<GmailListResponse>(url);
    return { ids: (result.messages ?? []).flatMap(m => m.id ? [m.id] : []), nextPageToken: result.nextPageToken ?? null };
  }

  async historySince(historyId: string, pageToken?: string) {
    const url = new URL(`${API_ROOT}/history`);
    url.searchParams.set("startHistoryId", historyId);
    url.searchParams.set("historyTypes", "messageAdded");
    url.searchParams.set("maxResults", "100");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const result = await this.request<{ history?: Array<{ messagesAdded?: Array<{ message?: { id?: string } }> }>; nextPageToken?: string; historyId?: string }>(url);
    return { ids: [...new Set((result.history ?? []).flatMap(h => (h.messagesAdded ?? []).flatMap(m => m.message?.id ? [m.message.id] : [])))], nextPageToken: result.nextPageToken ?? null, historyId: result.historyId ?? historyId };
  }

  async profile() { return this.request<{ historyId: string; emailAddress: string }>(new URL(`${API_ROOT}/profile`)); }

  async readMessageSummary(messageId: string): Promise<GmailMessageSummary> {
    const url = new URL(`${API_ROOT}/messages/${encodeURIComponent(messageId)}`);
    url.searchParams.set("format", "metadata");
    for (const name of ["From", "To", "Subject"]) url.searchParams.append("metadataHeaders", name);
    const result = summary(await this.request<GmailApiMessage>(url));
    if (!result) throw new Error("Gmail returned an invalid message");
    return result;
  }

  async readMessage(messageId: string): Promise<GmailMessage> {
    const result = await this.request<GmailApiMessage>(new URL(`${API_ROOT}/messages/${encodeURIComponent(messageId)}`));
    const base = summary(result);
    if (!base) throw new Error("Gmail returned an invalid message");
    return { ...base, body: bodyFromPart(result.payload) };
  }
}
