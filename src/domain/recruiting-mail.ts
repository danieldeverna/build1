import type { GmailMessage } from "@/integrations/gmail/adapter";
export function emailAddresses(value: string) {
  return [...new Set((value.match(/[A-Z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []).map(s => s.toLowerCase()))];
}
export function newMessageText(message: GmailMessage) {
  return `${message.subject}\n${message.body.split(/\n(?:On .+wrote:|From:|_{4,}|>{1})/i)[0]}`.slice(0, 15_000);
}
export function applicationSignal(message: GmailMessage): "Submitted" | "Assessment" | "First round" | "Rejected" | null {
  const text = newMessageText(message);
  if (/(?:unfortunately|regret to inform|not (?:be )?(?:moving|proceeding)|unable to (?:offer|move forward)|not selected)/i.test(text) && /(?:application|candidacy|position|recruit)/i.test(text)) return "Rejected";
  if (/(?:thank you for (?:your interest|applying)|application (?:has been |was )?(?:received|submitted)|received your application)/i.test(text)) return "Submitted";
  if (/(?:invite|invitation|please complete|next step)/i.test(text) && /(?:assessment|hirevue|online test)/i.test(text)) return "Assessment";
  if (/(?:invite you|invitation|schedule your)/i.test(text) && /interview/i.test(text)) return "First round";
  return null;
}
