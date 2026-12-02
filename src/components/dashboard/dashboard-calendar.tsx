"use client";

import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useCalendarData } from "@/components/calendar/calendar-data-provider";
import { DayAgenda } from "@/components/dashboard/day-agenda";
import { eventOccursOn } from "@/domain/calendar";
import { dashboardWeek } from "@/domain/dashboard";
import { useCurrentTime } from "@/hooks/use-current-time";

export function DashboardAgendaCard({ renderedAt }: { renderedAt?: string }) {
  const { events, syncState, lastSyncedAt } = useCalendarData();
  const currentTime = useCurrentTime();
  const [initialTime] = useState(() => new Date(renderedAt ?? new Date().toISOString()));
  const today = toZonedTime(currentTime ?? initialTime, "America/New_York");
  const todayEvents = events.filter(event => eventOccursOn(event, today));
  const unavailable = (syncState === "error" || syncState === "syncing") && !lastSyncedAt;
  return <section className="dashboard-panel dashboard-agenda" aria-labelledby="dashboard-agenda-title">
    <div className="dashboard-agenda-heading">
      <div><h2 id="dashboard-agenda-title">Daily agenda</h2><p>{format(today, "EEEE, MMMM d")}</p></div>
      <span>{unavailable ? (syncState === "error" ? "Calendar unavailable" : "Updating calendar") : `${todayEvents.length} ${todayEvents.length === 1 ? "event" : "events"} today`}</span>
    </div>
    <div className="dashboard-agenda-body">
      {unavailable ? <div role="status" className="p-4 text-sm leading-6 text-[var(--muted)]">{syncState === "error" ? "Your calendar could not be loaded. Open Settings to check the connection." : "Loading your schedule…"}</div> : <DayAgenda events={events} date={today} compact />}
    </div>
  </section>;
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
