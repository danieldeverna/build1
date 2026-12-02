"use client";

import { ArrowUpRight, Sunrise } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useCalendarData } from "@/components/calendar/calendar-data-provider";
import { composeMorningBrief, formatBriefTime, type SourceSnapshot } from "@/domain/morning-brief";
import type { Task } from "@/domain/tasks";
import type { WeatherForecast } from "@/domain/weather";
import { useCurrentTime } from "@/hooks/use-current-time";

export function MorningBriefTile({ renderedAt, tasks, weather }: { renderedAt: string; tasks: SourceSnapshot<Task[]>; weather: SourceSnapshot<WeatherForecast> }) {
  const calendar = useCalendarData();
  const currentTime = useCurrentTime();
  const fallbackNow = useMemo(() => new Date(renderedAt), [renderedAt]);
  const now = currentTime ?? fallbackNow;
  const brief = useMemo(() => composeMorningBrief({ now, renderedAt, calendar: { events: calendar.events, syncState: calendar.syncState, lastSyncedAt: calendar.lastSyncedAt, connected: calendar.googleCalendarConnected }, tasks, weather }), [calendar.events, calendar.googleCalendarConnected, calendar.lastSyncedAt, calendar.syncState, now, renderedAt, tasks, weather]);
  const metric = brief.metrics.commitments === null || brief.metrics.priorities === null ? "Sources are still updating" : `${brief.metrics.commitments} commitments · ${brief.metrics.priorities} priorities`;
  const next = calendar.syncState === "preview" ? "Preview schedule · connect Google for live events" : calendar.syncState === "syncing" && !calendar.lastSyncedAt ? "Syncing calendar…" : calendar.syncState === "error" && !calendar.lastSyncedAt ? "Calendar unavailable" : brief.currentOrNextEvent ? `Next: ${brief.currentOrNextEvent.title} at ${formatBriefTime(brief.currentOrNextEvent.start)}` : "No more timed events today";
  return <Link href="/morning-brief" aria-label={`Morning Brief: ${metric}`} className="dashboard-panel dashboard-link dashboard-brief focus-ring">
    <div className="dashboard-brief-main">
      <h2><Sunrise size={20} aria-hidden="true" />Morning Brief</h2>
      <p className="dashboard-brief-summary">
        <span>{metric.replace(" · ", ", ")}</span>
        <span>{next}</span>
      </p>
      {brief.headline === "Brief temporarily incomplete." && <p>{brief.headline}</p>}
    </div>
    <span className="dashboard-brief-cta">Read your brief<ArrowUpRight size={17} aria-hidden="true" /></span>
  </Link>;
}
