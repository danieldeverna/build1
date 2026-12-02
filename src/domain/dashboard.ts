import { addDays, format, startOfWeek } from "date-fns";
import { toZonedTime } from "date-fns-tz";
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
