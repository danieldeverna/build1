"use client";

import { ArrowRight, ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import Link from "next/link";
import { useCalendarData } from "@/components/calendar/calendar-data-provider";
import type { CalendarEvent } from "@/domain/calendar";
import { dashboardAgenda, dashboardWeek } from "@/domain/dashboard";
import { formatBriefTime, MORNING_BRIEF_TIME_ZONE } from "@/domain/morning-brief";
import { useCurrentTime } from "@/hooks/use-current-time";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "long", month: "long", day: "numeric", timeZone: MORNING_BRIEF_TIME_ZONE,
});
const agendaLimit = 4;

export function DashboardDate({ renderedAt }: { renderedAt: string }) {
  const now = useCurrentTime() ?? new Date(renderedAt);
  return <p className="dashboard-date"><CalendarDays size={16} aria-hidden="true" /><time dateTime={now.toISOString()}>{dateFormat.format(now)}</time></p>;
}

export function DashboardAgendaCard({ renderedAt }: { renderedAt: string }) {
  const { events, syncState, lastSyncedAt } = useCalendarData();
  const now = useCurrentTime() ?? new Date(renderedAt);
  const { allDay, current, upcoming, earlier, focus, count } = dashboardAgenda(events, now);
  const unavailable = (syncState === "error" || syncState === "syncing") && !lastSyncedAt;
  const sourceLabel = { preview: "Preview schedule", syncing: "Calendar syncing", live: "Calendar live", error: lastSyncedAt ? "Calendar data may be stale" : "Calendar unavailable" }[syncState];
  const remaining = [...current, ...upcoming].filter(event => event.id !== focus?.id);
  const shownRows = [...remaining.map(event => ({ event, state: current.includes(event) ? "In progress" : undefined })), ...allDay.map(event => ({ event, state: undefined }))];
  const pastCount = earlier.length;
  const focusState = current.length ? "In progress" : "Up next";

  return <section className="dashboard-panel dashboard-agenda" aria-labelledby="dashboard-agenda-title">
    <div className="dashboard-panel-heading agenda-heading">
      <h2 id="dashboard-agenda-title">Daily agenda</h2>
      <span className="status-label" data-tone={syncState === "live" ? "ready" : syncState === "error" && !lastSyncedAt ? "error" : "notice"}>{sourceLabel}</span>
    </div>
    {unavailable ? <div className="agenda-focus" role="status">
      <p className="agenda-focus-title">{syncState === "error" ? "Schedule unavailable" : "Loading your schedule…"}</p>
      {syncState === "error" && <Link href="/settings" className="dashboard-text-link focus-ring">Check connection <ArrowRight size={15} aria-hidden="true" /></Link>}
    </div> : <>
      <div className="agenda-focus" data-current={current.length > 0}>
        {focus ? <>
          <span className="agenda-focus-state"><span aria-hidden="true" />{focusState}</span>
          <h3 className="agenda-focus-title"><Link href={eventHref(focus)} className="focus-ring">{focus.title}</Link></h3>
          <div className="agenda-focus-meta"><EventTime event={focus} />{focus.location && <span><MapPin size={14} aria-hidden="true" />{focus.location}</span>}</div>
          {current.length > 1 && <p className="agenda-conflict">{current.length - 1} overlapping {current.length === 2 ? "event" : "events"} in progress</p>}
        </> : <>
          <p className="agenda-focus-title">{pastCount ? "You’re done for today" : allDay.length ? "No timed events today" : "Your day is clear"}</p>
          <p className="agenda-focus-meta">{pastCount ? "No more timed events today." : allDay.length ? "Your all-day commitments are below." : "No events on this schedule today."}</p>
        </>}
      </div>
      {shownRows.length > 0 && <ol className="agenda-list" aria-label="Other events today">
        {shownRows.slice(0, agendaLimit).map(({ event, state }) => <AgendaRow key={event.id} event={event} state={state} />)}
      </ol>}
      {pastCount > 0 && <details className="agenda-history">
        <summary className="focus-ring">Earlier today <span>{pastCount}</span></summary>
        <ol className="agenda-list" aria-label="Earlier events today">{earlier.map(event => <AgendaRow key={event.id} event={event} />)}</ol>
      </details>}
    </>}
    <div className="agenda-footer">
      <span>{unavailable ? "Eastern time" : `${count} ${count === 1 ? "event" : "events"} today${shownRows.length > agendaLimit ? ` · ${shownRows.length - agendaLimit} more in Calendar` : ""}`}</span>
      <Link href="/calendar?view=day" className="dashboard-text-link focus-ring">Open Calendar <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </div>
  </section>;
}

function eventHref(event: CalendarEvent) {
  return `/calendar?view=day&event=${encodeURIComponent(event.id)}`;
}

function EventTime({ event }: { event: CalendarEvent }) {
  if (event.allDay) return <span className="data-text">All day</span>;
  return <span className="data-text"><time dateTime={event.start}>{formatBriefTime(event.start)}</time><span className="agenda-end"> to <time dateTime={event.end}>{formatBriefTime(event.end)}</time></span></span>;
}

function AgendaRow({ event, state }: { event: CalendarEvent; state?: string }) {
  return <li><Link href={eventHref(event)} className="agenda-row focus-ring">
    {event.allDay ? <span className="data-text">All day</span> : <time className="data-text" dateTime={event.start}>{formatBriefTime(event.start)}</time>}
    <span className="agenda-row-event"><strong>{event.title}</strong>{event.location && <span>{event.location}</span>}</span>
    {state && <span className="status-label" data-tone="ready">{state}</span>}
  </Link></li>;
}

export function DashboardWeekCard({ renderedAt }: { renderedAt: string }) {
  const { events, syncState, lastSyncedAt } = useCalendarData();
  const currentTime = useCurrentTime();
  const days = dashboardWeek(events, currentTime ?? new Date(renderedAt));
  const unavailable = (syncState === "syncing" || syncState === "error") && !lastSyncedAt;
  const note = syncState === "preview" ? "Preview event counts. Connect Google for live events." : syncState === "error" ? (lastSyncedAt ? "Showing the last synced events. Open Calendar to retry." : "Calendar unavailable. Open Calendar to retry.") : syncState === "syncing" ? "Updating your week…" : "Event counts include your private Jarvis schedule.";
  return <Link href="/calendar" className="dashboard-panel dashboard-link focus-ring" aria-label="Calendar Your week at a glance">
    <div className="dashboard-panel-heading"><h2><span className="dashboard-panel-icon"><CalendarDays size={19} aria-hidden="true" /></span>Calendar</h2><ArrowUpRight size={17} aria-hidden="true" /></div>
    <ol className="dashboard-week" aria-label="Events this week">
      {days.map(day => <li key={day.dateKey} aria-label={`${day.fullLabel}: ${unavailable ? "events unavailable" : `${day.count} ${day.count === 1 ? "event" : "events"}`}`}>
        <span className="dashboard-week-label" aria-hidden="true">{day.label}</span>
        <time className="dashboard-week-date" dateTime={day.dateKey} aria-current={day.isToday ? "date" : undefined}>{day.day}</time>
        <span className="dashboard-week-count" aria-hidden="true">{unavailable ? "?" : day.count}</span>
      </li>)}
    </ol>
    <p className="dashboard-week-note">{note}</p>
  </Link>;
}

export function DashboardCalendarStatus() {
  const { syncMessage, syncState } = useCalendarData();
  return <div className="dashboard-source-status" role="status">
    <p>{syncMessage} Canvas remains setup-pending.</p>
    {syncState === "error" && <Link href="/settings" className="focus-ring">Check connection</Link>}
  </div>;
}
