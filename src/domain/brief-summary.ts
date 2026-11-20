import { formatBriefTime, type MorningBriefModel } from "@/domain/morning-brief";
import type { BriefNews } from "@/domain/brief-news";
import { localDateKey, recruitingMetrics, type RecruitingSnapshot } from "@/domain/recruiting";

export type RecruitingGlance = {
  dateKey: string;
  drafts: number;
  calls: { title: string; start: string }[];
  deadline: { firm: string; date: string } | null;
};

export function recruitingGlance(snapshot: RecruitingSnapshot | null, now: Date): RecruitingGlance | null {
  if (!snapshot) return null;
  const metrics = recruitingMetrics(snapshot, now);
  const deadline = metrics.deadlines[0];
  const dateKey = localDateKey(now);
  return {
    dateKey,
    drafts: metrics.drafts,
    calls: snapshot.calls.filter(c => c.stage === "Scheduled" && localDateKey(new Date(c.startsAt)) === dateKey).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map(c => ({ title: c.title, start: c.startsAt })),
    deadline: deadline ? { firm: snapshot.firms.find(f => f.id === deadline.firmId)?.name ?? "Application", date: deadline.deadline } : null,
  };
}

export function composeBriefSummary(brief: MorningBriefModel, recruiting?: RecruitingGlance | null, news?: BriefNews): string[] {
  const calendar = brief.sources.find(s => s.source === "calendar");
  const schedule = brief.timedEvents.filter(e => !e.workout);
  const first: string[] = [];
  if (calendar?.state === "error" || calendar?.state === "syncing") first.push("Your calendar is still updating, so today's schedule is incomplete.");
  else if (schedule.length) first.push(`${calendar?.state === "preview" ? "On the preview calendar" : "Today"}: ${schedule.slice(0, 6).map(e => `${e.title} at ${formatBriefTime(e.start)}${e.state === "earlier" ? " (finished)" : e.state === "current" ? " (happening now)" : ""}`).join(", ")}${schedule.length > 6 ? `, plus ${schedule.length - 6} more commitments below` : ""}.`);
  else first.push(calendar?.state === "preview" ? "No classes or meetings appear on today's preview calendar." : "No classes or meetings are recorded for today.");
  if (brief.allDayEvents.length) first.push(`All day: ${brief.allDayEvents.map(e => e.title).join(", ")}.`);
  if (brief.priorityTasks.length) first.push(`Focus on ${brief.priorityTasks.slice(0, 2).map(t => `${t.title}${t.bucket === "overdue" ? " (overdue)" : t.bucket === "today" ? " (due today)" : ""}`).join(" and ")}${brief.priorityTasks.length > 2 ? `, with ${brief.priorityTasks.length - 2} more priorities below` : ""}.`);
  else first.push(brief.metrics.priorities === null ? "Work priorities are temporarily unavailable." : "No urgent or upcoming work is recorded.");

  const second: string[] = [];
  if (brief.workout) second.push(`${brief.workout.timing === "today" ? "Movement today" : "Next workout"}: ${brief.workout.title}${brief.workout.timing === "today" ? "" : ` on ${localDateKey(new Date(brief.workout.start))}`} at ${formatBriefTime(brief.workout.start)}.`);
  else second.push(brief.sources.find(s => s.source === "fitness")?.state === "empty" ? "No workout is scheduled today." : "The workout schedule is not confirmed.");
  if (brief.weather) second.push(`Georgetown is ${Math.round(brief.weather.temperature)}° and ${brief.weather.condition.toLowerCase()}, with a high of ${Math.round(brief.weather.high)}° and a low of ${Math.round(brief.weather.low)}°${Math.abs(brief.weather.feelsLike - brief.weather.temperature) >= 3 ? `, feeling like ${Math.round(brief.weather.feelsLike)}°` : ""}.`);
  else second.push("Live weather is unavailable.");
  if (recruiting?.dateKey === brief.dateKey) {
    second.push(`Recruiting has ${recruiting.drafts} outreach ${recruiting.drafts === 1 ? "draft" : "drafts"} ready${recruiting.calls.length ? ` and ${recruiting.calls.length} networking ${recruiting.calls.length === 1 ? "call" : "calls"} today (${recruiting.calls.map(c => `${c.title} at ${formatBriefTime(c.start)}`).join(", ")})` : " and no networking calls recorded today"}${recruiting.deadline ? `. The next application deadline is ${recruiting.deadline.firm} on ${recruiting.deadline.date}` : ". No upcoming application deadlines are recorded"}.`);
  } else if (recruiting !== undefined) second.push("Recruiting is awaiting an update.");
  if (news) {
    const headlines = [news.cre.items[0], news.finance.items[0]].filter(Boolean);
    if (headlines.length) second.push(`In the latest headlines: ${headlines.map(item => `${item.source}: “${item.title}”`).join(". ")}.`);
    if (!news.cre.items.length || !news.finance.items.length) second.push(`${!news.cre.items.length ? "CRE Daily" : "Finance news"}${!news.cre.items.length && !news.finance.items.length ? " and finance news are" : " is"} unavailable${news.cre.state === "disconnected" ? "; connect Gmail for CRE Daily" : ""}.`);
    if ([news.cre, news.finance].some(s => s.state === "stale")) second.push("Some headlines may be stale; check source dates below.");
  }
  const watchouts = brief.watchouts.filter(w => w.category !== "source");
  if (watchouts.length) second.push(`Watch for ${watchouts.map(w => w.label.charAt(0).toLowerCase() + w.label.slice(1)).join(" and ")}.`);
  const uncertain = brief.sources.filter(s => ["preview", "stale", "error", "syncing"].includes(s.state));
  if (uncertain.length) second.push(`Source notes: ${uncertain.map(s => s.label.toLowerCase()).join(", ")}.`);
  return [first.join(" "), second.join(" ")];
}
