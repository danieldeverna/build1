import { describe, expect, it } from "vitest";
import { dashboardAgenda, dashboardWeek } from "@/domain/dashboard";
import type { CalendarEvent } from "@/domain/calendar";

const event = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  id: "event", title: "Synthetic appointment", start: "2026-12-02T16:00:00Z", end: "2026-12-02T17:00:00Z",
  allDay: false, source: "google", color: "blue", ...overrides,
});

describe("dashboard week", () => {
  it("rolls dates across month and year boundaries", () => {
    const days = dashboardWeek([], new Date("2027-01-01T17:00:00Z"));
    expect(days.map(day => day.dateKey)).toEqual(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(days.find(day => day.isToday)?.day).toBe(1);
    expect(days.every(day => day.count === 0)).toBe(true);
  });

  it("uses Georgetown's day even when UTC is already tomorrow", () => {
    const days = dashboardWeek([event({ start: "2026-12-03T02:00:00Z", end: "2026-12-03T03:00:00Z" })], new Date("2026-12-03T02:30:00Z"));
    expect(days.find(day => day.isToday)).toMatchObject({ dateKey: "2026-12-02", count: 1 });
    expect(days.find(day => day.dateKey === "2026-12-03")?.count).toBe(0);
  });

  it("counts all-day events only up to their exclusive end date", () => {
    const days = dashboardWeek([event({ allDay: true, start: "2026-12-01", end: "2026-12-03" })], new Date("2026-12-02T17:00:00Z"));
    expect(days.filter(day => day.count).map(day => day.dateKey)).toEqual(["2026-12-01", "2026-12-02"]);
  });

  it("counts provider and private events together, without decorative events", () => {
    const days = dashboardWeek([event({}), event({ id: "private", source: "jarvis" })], new Date("2026-12-02T17:00:00Z"));
    expect(days.find(day => day.isToday)?.count).toBe(2);
    expect(days.reduce((total, day) => total + day.count, 0)).toBe(2);
  });

  it("keeps seven consecutive dates over daylight saving time", () => {
    const days = dashboardWeek([], new Date("2026-11-01T06:30:00Z"));
    expect(days.map(day => day.dateKey)).toEqual(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07"]);
    expect(days.filter(day => day.isToday)).toHaveLength(1);
  });
});

describe("dashboard agenda", () => {
  it("chooses a current commitment and retains overlapping, all-day and earlier events", () => {
    const entries = [
      event({ id: "later", start: "2026-12-02T18:00:00Z", end: "2026-12-02T19:00:00Z" }),
      event({ id: "overlap", start: "2026-12-02T16:45:00Z", end: "2026-12-02T17:15:00Z" }),
      event({ id: "current", start: "2026-12-02T16:00:00Z", end: "2026-12-02T17:00:00Z" }),
      event({ id: "earlier", start: "2026-12-02T14:00:00Z", end: "2026-12-02T15:00:00Z" }),
      event({ id: "all-day", allDay: true, start: "2026-12-02", end: "2026-12-03" }),
    ];
    const agenda = dashboardAgenda(entries, new Date("2026-12-02T16:50:00Z"));
    expect(agenda.focus?.id).toBe("current");
    expect(agenda.current.map(item => item.id)).toEqual(["current", "overlap"]);
    expect(agenda.upcoming.map(item => item.id)).toEqual(["later"]);
    expect(agenda.earlier.map(item => item.id)).toEqual(["earlier"]);
    expect(agenda.allDay.map(item => item.id)).toEqual(["all-day"]);
    expect(agenda.count).toBe(5);
  });

  it("keeps completed events available late in the Georgetown day", () => {
    const agenda = dashboardAgenda([event({})], new Date("2026-12-03T02:00:00Z"));
    expect(agenda.focus).toBeUndefined();
    expect(agenda.earlier).toHaveLength(1);
  });
});
