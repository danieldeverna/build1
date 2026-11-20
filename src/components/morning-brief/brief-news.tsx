import Link from "next/link";
import { Newspaper } from "lucide-react";
import type { BriefNews, BriefNewsSource } from "@/domain/brief-news";
import { MORNING_BRIEF_TIME_ZONE } from "@/domain/morning-brief";

export function BriefNewsSection({ news }: { news: BriefNews }) {
  return <section className="card mt-4 p-5" aria-labelledby="brief-news"><h2 id="brief-news" className="flex items-center gap-2 font-bold"><Newspaper size={18} className="text-amber-600"/>Finance &amp; real estate</h2><div className="mt-4 grid gap-6 md:grid-cols-2"><NewsColumn title="CRE Daily" source={news.cre}/><NewsColumn title="Finance headlines" source={news.finance}/></div></section>;
}

function NewsColumn({ title, source }: { title: string; source: BriefNewsSource }) {
  return <div className="min-w-0"><h3 className="text-sm font-semibold">{title}</h3><p className="mt-1 text-xs text-[var(--muted)]">{source.label}</p>{source.items.length > 0 && <ul className="mt-4 space-y-4">{source.items.map(item => <li key={item.id}><a href={item.url} target="_blank" rel="noreferrer" className="focus-ring break-words text-sm font-semibold text-[var(--foreground)] hover:text-amber-600">{item.title} ↗</a>{item.summary && <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{item.summary}</p>}<p className="mt-1 text-xs text-[var(--muted)]">{item.source} · {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: MORNING_BRIEF_TIME_ZONE }).format(new Date(item.publishedAt))}</p></li>)}</ul>}{["disconnected", "error"].includes(source.state) && title === "CRE Daily" && <Link href="/settings" className="mt-3 inline-block text-xs font-semibold text-amber-700 dark:text-amber-300">Gmail settings ↗</Link>}</div>;
}
