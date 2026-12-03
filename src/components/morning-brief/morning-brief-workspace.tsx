"use client";

import { AlertTriangle, CalendarDays, CheckCircle2, CloudSun, Dumbbell, MapPin, RefreshCw, SquareCheckBig, Sunrise } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useCalendarData } from "@/components/calendar/calendar-data-provider";
import { composeMorningBrief, dateKeyInTimeZone, formatBriefTime, MORNING_BRIEF_TIME_ZONE, type SourceSnapshot } from "@/domain/morning-brief";
import { composeBriefSummary, type RecruitingGlance } from "@/domain/brief-summary";
import type { BriefNews } from "@/domain/brief-news";
import { BriefNewsSection } from "./brief-news";
import type { Task } from "@/domain/tasks";
import { formatWeatherTime, type WeatherForecast } from "@/domain/weather";
import { useCurrentTime } from "@/hooks/use-current-time";

function retainSnapshot<T>(previous: SourceSnapshot<T>, incoming: SourceSnapshot<T>): SourceSnapshot<T> {
  if (incoming.status !== "error" || previous.status === "error") return incoming;
  return { status: "stale", data: previous.data, loadedAt: previous.loadedAt, message: incoming.message };
}

function useRetainedSnapshot<T>(incoming: SourceSnapshot<T>) {
  const [state, setState] = useState({ incoming, value: incoming });
  if (state.incoming !== incoming) {
    const value = retainSnapshot(state.value, incoming);
    setState({ incoming, value });
    return value;
  }
  return state.value;
}

type RefreshState = {
  serverKey: string;
  awaiting: boolean;
  serverArrived: boolean;
  serverPartial: boolean;
  calendarReady: boolean | null;
  markStale: boolean;
  announcement: string;
};

function completedRefresh(state: RefreshState): RefreshState {
  if (!state.serverArrived || state.calendarReady === null) return state;
  const partial = state.serverPartial || !state.calendarReady;
  return { ...state, awaiting: false, markStale: false, announcement: partial ? "Brief refreshed with one or more sources unavailable. Previous useful data was retained when possible." : "Brief refreshed. Cached weather may retain the same observation for up to 15 minutes." };
}

export function MorningBriefWorkspace({ renderedAt, tasks: incomingTasks, weather: incomingWeather, recruiting, news: incomingNews }: { renderedAt: string; tasks: SourceSnapshot<Task[]>; weather: SourceSnapshot<WeatherForecast>; recruiting?: RecruitingGlance | null; news?: BriefNews }) {
  const router = useRouter();
  const calendar = useCalendarData();
  const currentTime = useCurrentTime();
  const fallbackNow = useMemo(() => new Date(renderedAt), [renderedAt]);
  const now = currentTime ?? fallbackNow;
  const tasks = useRetainedSnapshot(incomingTasks);
  const weather = useRetainedSnapshot(incomingWeather);
  const creSnapshot = useMemo<SourceSnapshot<BriefNews["cre"]>>(() => incomingNews && incomingNews.cre.state !== "error" ? { status: "ready", data: incomingNews.cre, loadedAt: incomingNews.cre.checkedAt } : { status: "error", data: null, attemptedAt: renderedAt, message: "CRE Daily is unavailable." }, [incomingNews, renderedAt]);
  const retainedCre = useRetainedSnapshot(creSnapshot);
  const financeSnapshot = useMemo<SourceSnapshot<BriefNews["finance"]>>(() => incomingNews && incomingNews.finance.state !== "error" ? { status: "ready", data: incomingNews.finance, loadedAt: incomingNews.finance.checkedAt } : { status: "error", data: null, attemptedAt: renderedAt, message: "Finance news is unavailable." }, [incomingNews, renderedAt]);
  const retainedFinance = useRetainedSnapshot(financeSnapshot);
  const news: BriefNews | undefined = incomingNews ? {
    cre: retainedCre.status === "error" ? incomingNews.cre : retainedCre.status === "stale" ? { ...retainedCre.data, state: "stale", label: "CRE Daily · last successful load; refresh failed" } : retainedCre.data,
    finance: retainedFinance.status === "error" ? incomingNews.finance : retainedFinance.status === "stale" ? { ...retainedFinance.data, state: "stale", label: "Finance news · last successful load; refresh failed" } : retainedFinance.data,
  } : undefined;
  const [refreshState, setRefreshState] = useState<RefreshState>({ serverKey: renderedAt, awaiting: false, serverArrived: false, serverPartial: false, calendarReady: null, markStale: false, announcement: "" });
  const [, startTransition] = useTransition();
  const lastDateKey = useRef(dateKeyInTimeZone(now));

  let currentRefresh = refreshState;
  if (refreshState.serverKey !== renderedAt) {
    currentRefresh = completedRefresh({ ...refreshState, serverKey: renderedAt, serverArrived: true, serverPartial: incomingTasks.status === "error" || incomingWeather.status === "error" || incomingNews?.cre.state === "error" || incomingNews?.finance.state === "error", markStale: false });
    setRefreshState(currentRefresh);
  }

  const visibleTasks: SourceSnapshot<Task[]> = useMemo(() => currentRefresh.markStale && tasks.status !== "error" ? { status: "stale", data: tasks.data, loadedAt: tasks.loadedAt, message: "Refreshing for the new local day." } : tasks, [currentRefresh.markStale, tasks]);
  const visibleWeather: SourceSnapshot<WeatherForecast> = useMemo(() => currentRefresh.markStale && weather.status !== "error" ? { status: "stale", data: weather.data, loadedAt: weather.loadedAt, message: "Refreshing for the new local day." } : weather, [currentRefresh.markStale, weather]);

  const refresh = useCallback((reason: "manual" | "midnight" = "manual") => {
    if (refreshState.awaiting) return;
    setRefreshState((previous) => ({ ...previous, awaiting: true, serverArrived: false, serverPartial: false, calendarReady: null, markStale: reason === "midnight", announcement: "Refreshing tasks, calendar, news, recruiting, and cached weather…" }));
    void calendar.refreshCalendar().then((calendarReady) => setRefreshState((previous) => completedRefresh({ ...previous, calendarReady })));
    startTransition(() => router.refresh());
  }, [calendar, refreshState.awaiting, router]);

  useEffect(() => {
    const dateKey = dateKeyInTimeZone(now);
    if (dateKey !== lastDateKey.current) {
      lastDateKey.current = dateKey;
      refresh("midnight");
    }
  }, [now, refresh]);

  const brief = useMemo(() => composeMorningBrief({ now, renderedAt, calendar: { events: calendar.events, syncState: calendar.syncState, lastSyncedAt: calendar.lastSyncedAt, connected: calendar.googleCalendarConnected }, tasks: visibleTasks, weather: visibleWeather }), [calendar.events, calendar.googleCalendarConnected, calendar.lastSyncedAt, calendar.syncState, now, renderedAt, visibleTasks, visibleWeather]);
  const summary = composeBriefSummary(brief, recruiting, news);
  const localDate = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: MORNING_BRIEF_TIME_ZONE }).format(now);
  const busy = currentRefresh.awaiting;
  const fitnessState = brief.sources.find((source) => source.source === "fitness")?.state;

  return <>
    <header className="mb-4 flex flex-wrap justify-between gap-3 sm:items-end"><div><h1 className="page-title flex items-center gap-2.5"><Sunrise className="text-[var(--warm)]"/>Morning Brief</h1><p className="mt-2 text-sm text-[var(--muted)]">{localDate} · Each source reports its own freshness below.</p></div><button type="button" onClick={() => refresh()} disabled={busy} aria-busy={busy} className="button-secondary focus-ring self-start sm:self-auto"><RefreshCw size={16} className={busy ? "motion-safe:animate-spin" : ""}/>{busy ? "Refreshing…" : "Refresh brief"}</button></header>
    <p className="sr-only" aria-live="polite">{currentRefresh.announcement}</p>
    <section className="card p-4 sm:p-5" aria-labelledby="brief-glance"><h2 id="brief-glance" className="font-bold text-[var(--warm)]">At a glance</h2><div className="mt-2 max-w-[70ch] space-y-2 text-sm leading-relaxed text-[var(--foreground)]">{summary.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div></section>
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-3">
        <BriefSection icon={<CalendarDays size={18}/>} eyebrow="Up next" title={brief.currentOrNextEvent?.title ?? "No more timed events today"} href="/calendar">{brief.currentOrNextEvent ? <div className="mt-3 text-sm text-[var(--muted)]"><p>{brief.currentOrNextEvent.state === "current" ? "Happening now" : `${formatBriefTime(brief.currentOrNextEvent.start)}–${formatBriefTime(brief.currentOrNextEvent.end)}`}</p>{brief.currentOrNextEvent.location && <p className="mt-1 flex items-center gap-1.5"><MapPin size={14}/>{brief.currentOrNextEvent.location}</p>}</div> : <p className="mt-3 text-sm text-[var(--muted)]">Your remaining calendar is open.</p>}</BriefSection>
        <BriefSection icon={<CalendarDays size={18}/>} eyebrow="Today’s shape" title={`${brief.metrics.commitments ?? "—"} commitments`} href="/calendar">{brief.allDayEvents.length > 0 && <ul className="mt-4 space-y-2">{brief.allDayEvents.map((event) => <li key={event.id} className="flex gap-3 text-sm"><span className="w-20 shrink-0 font-semibold text-[var(--warm)]">All day</span><span>{event.title}</span></li>)}</ul>}{brief.timedEvents.length ? <ol className="mt-4 space-y-3">{brief.timedEvents.map((event) => <li key={event.id} className={`flex gap-3 text-sm ${event.state === "earlier" ? "text-[var(--muted)]" : ""}`}><time className="w-20 shrink-0 font-semibold tabular-nums">{formatBriefTime(event.start)}</time><span className="min-w-0"><span className="font-medium">{event.title}</span>{event.location && <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">{event.location}</span>}</span></li>)}</ol> : <p className="mt-3 text-sm text-[var(--muted)]">No timed commitments today.</p>}</BriefSection>
      </div>
      <div className="min-w-0 space-y-3">
        <BriefSection icon={<SquareCheckBig size={18}/>} eyebrow="Priority work" title={brief.metrics.priorities === null ? "Tasks unavailable" : `${brief.metrics.priorities} priorities`} href="/work">{brief.priorityTasks.length ? <ol className="mt-4 space-y-3">{brief.priorityTasks.map((task, index) => <li key={task.id} className="flex gap-3 text-sm"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">{index + 1}</span><span><span className="font-medium">{task.title}</span><span className="mt-0.5 block text-xs capitalize text-[var(--muted)]">{task.bucket}{task.dueDate ? ` · ${task.dueDate}` : ""}</span></span></li>)}</ol> : <p className="mt-3 text-sm text-[var(--muted)]">{brief.metrics.priorities === null ? "Work remains accessible while Jarvis retries this source." : "No urgent or upcoming tasks."}</p>}</BriefSection>
        <BriefSection icon={<Dumbbell size={18}/>} eyebrow="Movement" title={brief.workout?.title ?? (fitnessState === "empty" ? "No workout scheduled today" : fitnessState === "syncing" ? "Workout schedule syncing" : fitnessState === "preview" ? "Preview workout schedule" : "Workout schedule unknown")} href="/fitness">{brief.workout ? <p className="mt-3 text-sm text-[var(--muted)]">{brief.workout.timing === "today" ? "Today" : "Next seven days"} · {formatBriefTime(brief.workout.start)}–{formatBriefTime(brief.workout.end)}<span className="mt-1 block">{brief.workout.confidence === "jarvis-local-only" ? "Local Jarvis schedule · Google unavailable" : brief.workout.confidence === "preview" ? "Preview schedule" : brief.workout.confidence === "calendar-stale" ? "Last synced calendar · may be stale" : "Calendar live"}</span></p> : <p className="mt-3 text-sm text-[var(--muted)]">{fitnessState === "empty" ? "Open Fitness to plan a session." : "Connect or refresh Calendar before treating the day as open."}</p>}</BriefSection>
        <BriefSection icon={<CloudSun size={18}/>} eyebrow="Conditions" title={brief.weather ? `${Math.round(brief.weather.temperature)}° · ${brief.weather.condition}` : "Live conditions unavailable"} href="/weather">{brief.weather ? <p className="mt-3 text-sm text-[var(--muted)]">H {Math.round(brief.weather.high)}° / L {Math.round(brief.weather.low)}°{Math.abs(brief.weather.feelsLike - brief.weather.temperature) >= 3 ? ` · Feels like ${Math.round(brief.weather.feelsLike)}°` : ""}<span className="mt-1 block">{brief.weather.nextSixHoursPrecipitationMax}% rain chance · Observed {formatWeatherTime(brief.weather.observedAt)}</span></p> : <p className="mt-3 text-sm text-[var(--muted)]">Weather trouble does not hide the rest of your brief.</p>}</BriefSection>
      </div>
    </div>
    {news && <BriefNewsSection news={news}/>}
    <section className="card mt-4 p-5" aria-labelledby="source-status"><h2 id="source-status" className="text-sm font-bold">Source status</h2><ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{[...brief.sources, ...(news ? [{ source: "CRE Daily", state: news.cre.state, label: news.cre.label, updatedAt: news.cre.checkedAt }, { source: "Finance news", state: news.finance.state, label: news.finance.label, updatedAt: news.finance.checkedAt }] : [])].map((source) => <li key={source.source} className="flex items-start gap-2 text-xs text-[var(--muted)]">{["ready", "empty"].includes(source.state) ? <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600"/> : <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[var(--warm)]"/>}<span><strong className="block capitalize text-[var(--foreground)]">{source.source}</strong>{source.label}{source.updatedAt && <span className="block">Updated {new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: MORNING_BRIEF_TIME_ZONE }).format(new Date(source.updatedAt))}</span>}</span></li>)}</ul></section>
  </>;
}

function BriefSection({ icon, eyebrow, title, href, children }: { icon: React.ReactNode; eyebrow: string; title: string; href: string; children: React.ReactNode }) {
  return <section className="card p-4 sm:p-5">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-bold text-[var(--muted)]"><span className="shrink-0 text-[var(--warm)]" aria-hidden="true">{icon}</span>{eyebrow}</p>
        <h2 className="mt-1.5 text-lg font-bold tracking-tight [overflow-wrap:anywhere]">{title}</h2>
      </div>
      <Link href={href} className="focus-ring shrink-0 rounded-md px-2 py-1 text-xs font-bold text-[var(--accent)]">Open <span className="sr-only">{eyebrow}</span></Link>
    </div>
    {children}
  </section>;
}
