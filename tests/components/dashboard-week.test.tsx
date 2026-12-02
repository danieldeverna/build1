import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardWeekCard } from "@/components/dashboard/dashboard-calendar";

const { state } = vi.hoisted(() => ({ state: {
  events: [{ id: "appointment", title: "Synthetic appointment", start: "2026-12-02T16:00:00Z", end: "2026-12-02T17:00:00Z", allDay: false, source: "google", color: "blue" }],
  syncState: "preview", lastSyncedAt: null as string | null,
} }));
vi.mock("@/components/calendar/calendar-data-provider", () => ({ useCalendarData: () => state }));
vi.mock("@/hooks/use-current-time", () => ({ useCurrentTime: () => new Date("2026-12-02T17:00:00Z"), useInitialTimeScroll: () => {} }));

describe("dashboard week states", () => {
  beforeEach(() => { state.syncState = "preview"; state.lastSyncedAt = null; });

  it("labels preview counts and keeps the calendar destination", () => {
    render(<DashboardWeekCard renderedAt="2026-12-02T17:00:00Z" />);
    expect(screen.getByRole("link", { name: "Calendar Your week at a glance" })).toHaveAttribute("href", "/calendar");
    expect(screen.getByText(/Preview event counts/)).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "Wednesday, December 2: 1 event" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
  });

  it("does not present missing calendar data as zero events", () => {
    state.syncState = "error";
    render(<DashboardWeekCard renderedAt="2026-12-02T17:00:00Z" />);
    expect(screen.getAllByRole("listitem", { name: /events unavailable/ })).toHaveLength(7);
    expect(within(screen.getByRole("list")).queryByText("0")).not.toBeInTheDocument();
  });

  it("retains existing counts with an explicit stale label after a failed refresh", () => {
    state.syncState = "error";
    state.lastSyncedAt = "2026-12-02T16:30:00Z";
    render(<DashboardWeekCard renderedAt="2026-12-02T17:00:00Z" />);
    expect(screen.getByRole("listitem", { name: "Wednesday, December 2: 1 event" })).toBeInTheDocument();
    expect(screen.getByText(/Showing the last synced events/)).toBeInTheDocument();
  });
});
