import { addDays, format, startOfWeek } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { dayBounds, MORNING_BRIEF_TIME_ZONE } from "@/domain/morning-brief";
import { eventOccursOn, type CalendarEvent } from "@/domain/calendar";

export function dashboardWeek(events: CalendarEvent[], now: Date, timeZone = "America/New_York") {
  const today = toZonedTime(now, timeZone);
  const start = startOfWeek(today, { weekStartsOn: 0 });
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(start, index);
    return {
      dateKey: format(date, "yyyy-MM-dd"),
      label: format(date, "EEE"),
      fullLabel: format(date, "EEEE, MMMM d"),
      day: date.getDate(),
      isToday: format(date, "yyyy-MM-dd") === format(today, "yyyy-MM-dd"),
      count: events.filter(event => eventOccursOn(event, date, timeZone)).length,
    };
  });
}

export function dashboardAgenda(events: CalendarEvent[], now: Date) {
  const { dateKey, todayStart, tomorrowStart } = dayBounds(now, MORNING_BRIEF_TIME_ZONE);
  const todayEvents = events.filter(event => event.allDay
    ? event.start.slice(0, 10) <= dateKey && dateKey < event.end.slice(0, 10)
    : new Date(event.start) < tomorrowStart && new Date(event.end) > todayStart);
  const allDay = todayEvents.filter(event => event.allDay).sort((a, b) => a.title.localeCompare(b.title));
  const timed = todayEvents.filter(event => !event.allDay).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const current = timed.filter(event => new Date(event.start) <= now && new Date(event.end) > now);
  const upcoming = timed.filter(event => new Date(event.start) > now);
  const earlier = timed.filter(event => new Date(event.end) <= now);
  const focus = current[0] ?? upcoming[0];
  return { allDay, current, upcoming, earlier, focus, count: todayEvents.length };
}
