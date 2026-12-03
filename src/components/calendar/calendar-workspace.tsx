"use client";

import {
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  MapPin,
  Plus,
} from "lucide-react";
import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { useCalendarData } from "@/components/calendar/calendar-data-provider";
import { Modal } from "@/components/modal";
import { DayAgenda } from "@/components/dashboard/day-agenda";
import { eventOccursOn, getCurrentTimeOffset, positionDayEvent, type CalendarEvent } from "@/domain/calendar";
import { MORNING_BRIEF_TIME_ZONE as CALENDAR_TIME_ZONE } from "@/domain/morning-brief";
import { useCurrentTime, useInitialTimeScroll } from "@/hooks/use-current-time";
import { cn } from "@/lib/cn";
import { addLocalEvent, deleteEventFromOverlay, saveEventToOverlay } from "@/lib/calendar-overlay";

type CalendarView = "day" | "week" | "month";
const views: CalendarView[] = ["day", "week", "month"];
const START_HOUR = 0;
const END_HOUR = 24;
const HOUR_HEIGHT = 58;

const colorStyles = {
  blue: "border-blue-200 bg-blue-50 text-blue-950 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100",
  violet: "border-violet-200 bg-violet-50 text-violet-950 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-100",
  amber: "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100",
  slate: "border-slate-200 bg-slate-50 text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100",
};

const easternToday = () => toZonedTime(new Date(), CALENDAR_TIME_ZONE);
const compactCalendar = "(max-width: 47.99rem)";
function subscribeToCalendarWidth(onChange: () => void) {
  const query = window.matchMedia(compactCalendar);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function CalendarWorkspace({ initialNew = false, initialEvent, initialView }: { initialNew?: boolean; initialEvent?: string; initialView?: CalendarView }) {
  const compact = useSyncExternalStore(subscribeToCalendarWidth, () => window.matchMedia(compactCalendar).matches, () => false);
  const [chosenView, setView] = useState<CalendarView | undefined>(initialView);
  const view = chosenView ?? (compact ? "day" : "week");
  const [selectedDate, setSelectedDate] = useState(easternToday);
  const { events, overlay, saveOverlay, syncMessage, syncState } = useCalendarData();
  const [draftOpen, setDraftOpen] = useState(initialNew);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [dismissedInitialEvent, setDismissedInitialEvent] = useState(false);
  const eventInDialog = selectedEvent ?? (!dismissedInitialEvent && !draftOpen ? events.find(event => event.id === initialEvent) : undefined);
  const suppressSelectionRef = useRef(false);
  const newEventTrigger = useRef<HTMLButtonElement>(null);

  const title = view === "month" ? format(selectedDate, "MMMM yyyy") : view === "week" ? `${format(startOfWeek(selectedDate, { weekStartsOn: 1 }), "MMM d")} – ${format(endOfWeek(selectedDate, { weekStartsOn: 1 }), "MMM d, yyyy")}` : format(selectedDate, "EEEE, MMMM d");

  function navigate(direction: -1 | 1) {
    if (view === "month") setSelectedDate(direction === 1 ? addMonths(selectedDate, 1) : subMonths(selectedDate, 1));
    else if (view === "week") setSelectedDate(direction === 1 ? addWeeks(selectedDate, 1) : subWeeks(selectedDate, 1));
    else setSelectedDate(addDays(selectedDate, direction));
  }

  async function addDraft(formData: FormData) {
    const title = String(formData.get("title") ?? "").trim();
    const start = String(formData.get("start") ?? "");
    const end = String(formData.get("end") ?? "");
    if (!title || !start || !end) return;
    const startDate = fromZonedTime(start, CALENDAR_TIME_ZONE);
    const endDate = fromZonedTime(end, CALENDAR_TIME_ZONE);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) return;
    const localEvent: CalendarEvent = {
        id: crypto.randomUUID(),
        title,
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        allDay: false,
        source: "jarvis",
        location: String(formData.get("location") ?? "") || undefined,
        color: "blue",
      };
    saveOverlay(addLocalEvent(localEvent, overlay));
    setDraftOpen(false);
  }

  function persistEvent(nextEvent: CalendarEvent) {
    saveOverlay(saveEventToOverlay(nextEvent, overlay));
  }

  function updateEvent(nextEvent: CalendarEvent) {
    persistEvent(nextEvent);
    setSelectedEvent(nextEvent);
  }

  function closeEvent() {
    setSelectedEvent(null);
    setDismissedInitialEvent(true);
  }

  function deleteEvent(event: CalendarEvent) {
    saveOverlay(deleteEventFromOverlay(event, overlay));
    closeEvent();
  }

  function moveEvent(event: CalendarEvent, targetDay: Date) {
    suppressSelectionRef.current = true;
    window.setTimeout(() => { suppressSelectionRef.current = false; }, 300);
    if (event.allDay) {
      const startDate = new Date(`${event.start.slice(0, 10)}T12:00:00`);
      const endDate = new Date(`${event.end.slice(0, 10)}T12:00:00`);
      const durationDays = Math.max(1, differenceInCalendarDays(endDate, startDate));
      const nextStartDate = format(targetDay, "yyyy-MM-dd");
      const nextEndDate = format(addDays(targetDay, durationDays), "yyyy-MM-dd");
      persistEvent({ ...event, start: `${nextStartDate}T00:00:00.000Z`, end: `${nextEndDate}T00:00:00.000Z` });
      return;
    }
    const start = new Date(event.start);
    const end = new Date(event.end);
    const duration = end.getTime() - start.getTime();
    const time = formatInTimeZone(start, CALENDAR_TIME_ZONE, "HH:mm:ss");
    const nextStart = fromZonedTime(`${format(targetDay, "yyyy-MM-dd")}T${time}`, CALENDAR_TIME_ZONE);
    const next = { ...event, start: nextStart.toISOString(), end: new Date(nextStart.getTime() + duration).toISOString() };
    persistEvent(next);
  }

  function selectEvent(event: CalendarEvent) {
    if (suppressSelectionRef.current) return;
    setSelectedEvent(event);
  }

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 card p-2 sm:p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <button onClick={() => navigate(-1)} className="focus-ring grid size-11 shrink-0 place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-subtle)]" aria-label="Previous period"><ChevronLeft size={17} /></button>
          <button onClick={() => setSelectedDate(easternToday())} className="focus-ring min-h-11 rounded-lg px-2.5 text-xs font-semibold hover:bg-[var(--surface-subtle)]">Today</button>
          <button onClick={() => navigate(1)} className="focus-ring grid size-11 shrink-0 place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-subtle)]" aria-label="Next period"><ChevronRight size={17} /></button>
          <h2 className="ml-1 min-w-0 text-sm font-bold sm:text-base">{title}</h2>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex rounded-lg bg-[var(--surface-subtle)] p-1">
            {views.map((item) => (
              <button key={item} onClick={() => setView(item)} aria-pressed={view === item} className={cn("focus-ring min-h-11 rounded-md px-2.5 text-xs font-semibold capitalize text-[var(--muted)]", view === item && "bg-[var(--accent-soft)] text-[var(--accent)]")}>{item}</button>
            ))}
          </div>
          <button ref={newEventTrigger} onClick={() => setDraftOpen(true)} className="button-primary focus-ring shrink-0" aria-label="New event"><Plus size={16} aria-hidden="true" /> <span className="hidden sm:inline">New event</span></button>
        </div>
      </div>

      <div className={cn("mb-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs", syncState === "live" && "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200", syncState === "syncing" && "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200", syncState === "error" && "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200", syncState === "preview" && "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200")}>
        {syncState === "preview" ? <CloudOff size={15} className="shrink-0" /> : <Cloud size={15} className="shrink-0" />}
        {syncMessage}
      </div>

      {compact && view !== "day" && <p className="mb-2 text-xs text-[var(--muted)]">Scroll within the calendar to see every day.</p>}
      <section className="card overflow-hidden">
        {view === "day" && <div className="p-3 sm:p-5"><DayAgenda events={events} date={selectedDate} onEventClick={setSelectedEvent} /></div>}
        {view === "week" && <WeekView date={selectedDate} events={events} onSelectDate={(date) => { setSelectedDate(date); setView("day"); }} onSelectEvent={selectEvent} onMoveEvent={moveEvent} />}
        {view === "month" && <MonthView date={selectedDate} events={events} onSelectDate={(date) => { setSelectedDate(date); setView("day"); }} onSelectEvent={selectEvent} onMoveEvent={moveEvent} />}
      </section>

      {draftOpen && <DraftDialog selectedDate={selectedDate} onClose={() => setDraftOpen(false)} onSubmit={addDraft} fallbackFocus={newEventTrigger} />}
      {eventInDialog && <EventDialog key={eventInDialog.id} event={eventInDialog} onClose={closeEvent} onSave={updateEvent} onDelete={deleteEvent} fallbackFocus={newEventTrigger} />}
    </>
  );
}

function WeekView({ date, events, onSelectDate, onSelectEvent, onMoveEvent }: { date: Date; events: CalendarEvent[]; onSelectDate: (date: Date) => void; onSelectEvent: (event: CalendarEvent) => void; onMoveEvent: (event: CalendarEvent, day: Date) => void }) {
  const days = eachDayOfInterval({ start: startOfWeek(date, { weekStartsOn: 1 }), end: endOfWeek(date, { weekStartsOn: 1 }) });
  const totalHeight = (END_HOUR - START_HOUR) * HOUR_HEIGHT;
  const now = useCurrentTime();
  const scrollRef = useRef<HTMLDivElement>(null);
  const easternNow = now && toZonedTime(now, CALENDAR_TIME_ZONE);
  const showsToday = Boolean(easternNow && days.some(day => isSameDay(day, easternNow)));
  const currentOffset = now && showsToday ? getCurrentTimeOffset(now, START_HOUR, HOUR_HEIGHT) : -1;
  useInitialTimeScroll(scrollRef, currentOffset + 88, showsToday ? format(days[0], "yyyy-MM-dd") : null);
  return (
    <div ref={scrollRef} aria-label="Weekly calendar timeline" role="region" tabIndex={0} className="h-[36rem] overflow-auto lg:h-[calc(100vh-18rem)] lg:min-h-[36rem]">
      <div className="min-w-[58rem]">
        <div className="sticky top-0 z-10 grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b bg-[var(--surface)]">
          <div />
          {days.map((day) => (
            <button key={day.toISOString()} onClick={() => onSelectDate(day)} className="focus-ring border-l py-3 text-center hover:bg-[var(--surface-subtle)]">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{format(day, "EEE")}</p>
              <span className={cn("mx-auto mt-1 grid size-8 place-items-center rounded-full text-sm font-bold", isSameDay(day, easternToday()) && "bg-[var(--action)] text-[var(--action-text)]")}>{format(day, "d")}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b bg-[var(--surface-subtle)]">
          <div className="px-2 py-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">All day</div>
          {days.map((day) => <div key={`all-day-${day.toISOString()}`} aria-label={`${format(day, "EEEE, MMMM d")} all-day events`} onDragOver={(event) => event.preventDefault()} onDrop={(dropEvent) => { const eventId = dropEvent.dataTransfer.getData("text/plain"); const calendarEvent = events.find((event) => event.id === eventId); if (calendarEvent) onMoveEvent(calendarEvent, day); }} className="min-h-10 border-l p-1">{events.filter((event) => event.allDay && eventOccursOn(event, day)).map((event) => <button draggable type="button" key={event.id} onDragStart={(dragEvent) => dragEvent.dataTransfer.setData("text/plain", event.id)} onClick={() => onSelectEvent(event)} className={cn("focus-ring w-full cursor-grab truncate rounded border px-1.5 py-1 text-left text-xs font-bold", colorStyles[event.color])}>{event.title}</button>)}</div>)}
        </div>
        <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]">
          <div className="relative" style={{ height: totalHeight }}>
            {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, index) => <span key={index} className="absolute right-2 -translate-y-1/2 text-xs font-medium text-[var(--muted-2)]" style={{ top: index * HOUR_HEIGHT }}>{format(new Date(2026, 0, 1, START_HOUR + index), "h a")}</span>)}
          </div>
          {days.map((day) => (
            <div key={day.toISOString()} aria-label={`${format(day, "EEEE, MMMM d")} timeline`} onDragOver={(event) => event.preventDefault()} onDrop={(dropEvent) => { const eventId = dropEvent.dataTransfer.getData("text/plain"); const calendarEvent = events.find((event) => event.id === eventId); if (calendarEvent) onMoveEvent(calendarEvent, day); }} className="relative border-l" style={{ height: totalHeight }}>
              {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, index) => <div key={index} className="absolute inset-x-0 border-t" style={{ top: index * HOUR_HEIGHT }} />)}
              {events.filter((event) => !event.allDay && eventOccursOn(event, day)).map((event) => {
                const positioned = positionDayEvent(event, START_HOUR, HOUR_HEIGHT);
                return <button draggable type="button" onDragStart={(dragEvent) => dragEvent.dataTransfer.setData("text/plain", event.id)} onClick={() => onSelectEvent(event)} key={event.id} className={cn("focus-ring absolute inset-x-1 cursor-grab overflow-hidden rounded-lg border p-1.5 text-left text-xs shadow-sm active:cursor-grabbing", colorStyles[event.color])} style={{ top: positioned.top + 2, height: Math.max(28, positioned.height - 4) }}><p className="truncate font-bold">{event.title}</p><p className="mt-0.5 truncate opacity-60">{formatInTimeZone(event.start, CALENDAR_TIME_ZONE, "h:mm a")}</p></button>;
              })}
              {easternNow && isSameDay(day, easternNow) && currentOffset >= 0 && currentOffset <= totalHeight && <div aria-label="Current time" className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: currentOffset }}><span className="size-2.5 -translate-x-1/2 rounded-full bg-rose-500"/><span className="h-px flex-1 bg-rose-500"/></div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MonthView({ date, events, onSelectDate, onSelectEvent, onMoveEvent }: { date: Date; events: CalendarEvent[]; onSelectDate: (date: Date) => void; onSelectEvent: (event: CalendarEvent) => void; onMoveEvent: (event: CalendarEvent, day: Date) => void }) {
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(date), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(date), { weekStartsOn: 1 }) });
  return (
    <div className="overflow-x-auto" role="region" aria-label="Monthly calendar grid" tabIndex={0}>
      <div className="min-w-[48rem]">
        <div className="grid grid-cols-7 border-b">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div key={day} className="py-3 text-center text-xs font-bold uppercase tracking-wider text-[var(--muted)]">{day}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const dayEvents = events.filter((event) => eventOccursOn(event, day));
            return (
              <div key={day.toISOString()} onDragOver={(event) => event.preventDefault()} onDrop={(dropEvent) => { const eventId = dropEvent.dataTransfer.getData("text/plain"); const calendarEvent = events.find((event) => event.id === eventId); if (calendarEvent) onMoveEvent(calendarEvent, day); }} className="min-h-32 border-b border-r p-2 text-left align-top transition hover:bg-[var(--surface-subtle)]">
                <button type="button" onClick={() => onSelectDate(day)} className={cn("focus-ring grid size-7 place-items-center rounded-full text-xs font-semibold", !isSameMonth(day, date) && "text-[var(--muted-2)]", isSameDay(day, easternToday()) && "bg-[var(--action)] text-[var(--action-text)]")}>{format(day, "d")}</button>
                <div className="mt-2 space-y-1">
                  {dayEvents.slice(0, 3).map((event) => <button draggable type="button" onDragStart={(dragEvent) => dragEvent.dataTransfer.setData("text/plain", event.id)} onClick={() => onSelectEvent(event)} key={event.id} className={cn("focus-ring block w-full truncate rounded px-1.5 py-1 text-left text-xs font-semibold", colorStyles[event.color])}>{event.title}</button>)}
                  {dayEvents.length > 3 && <button type="button" onClick={() => onSelectDate(day)} className="focus-ring px-1 text-xs text-[var(--muted)]">+{dayEvents.length - 3} more</button>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DraftDialog({ selectedDate, onClose, onSubmit, fallbackFocus }: { selectedDate: Date; onClose: () => void; onSubmit: (formData: FormData) => void | Promise<void>; fallbackFocus: RefObject<HTMLButtonElement | null> }) {
  const defaultStart = `${format(selectedDate, "yyyy-MM-dd")}T09:00`;
  const defaultEnd = `${format(selectedDate, "yyyy-MM-dd")}T10:00`;
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Create event" description="Times are Eastern. Changes are saved to your private Jarvis calendar." onClose={onClose} fallbackFocus={fallbackFocus} className="max-w-lg">
        <form onSubmit={event => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          const start = fromZonedTime(String(formData.get("start")), CALENDAR_TIME_ZONE);
          const end = fromZonedTime(String(formData.get("end")), CALENDAR_TIME_ZONE);
          if (!String(formData.get("title") ?? "").trim()) return setError("Enter an event title.");
          if (!(end > start)) return setError("End time must be after the start time.");
          void onSubmit(formData);
        }} className="space-y-4">
          <label className="block text-xs font-semibold">Title<input required name="title" data-dialog-autofocus placeholder="What’s happening?" className="mt-1.5 w-full rounded-xl border bg-[var(--surface)] px-3.5 py-3 text-sm" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold">Starts<input required name="start" type="datetime-local" defaultValue={defaultStart} className="mt-1.5 w-full rounded-xl border bg-[var(--surface)] px-3 py-3 text-sm" /></label>
            <label className="block text-xs font-semibold">Ends<input required name="end" type="datetime-local" defaultValue={defaultEnd} className="mt-1.5 w-full rounded-xl border bg-[var(--surface)] px-3 py-3 text-sm" /></label>
          </div>
          <label className="block text-xs font-semibold">Location <span className="font-normal text-[var(--muted)]">optional</span><span className="relative mt-1.5 block"><MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={15} /><input name="location" placeholder="Add a location" className="w-full rounded-xl border bg-[var(--surface)] py-3 pl-9 pr-3 text-sm" /></span></label>
          {error && <p role="alert" className="text-sm font-semibold text-[var(--danger)]">{error}</p>}
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} className="button-secondary focus-ring">Cancel</button><button className="button-primary focus-ring">Save event</button></div>
        </form>
    </Modal>
  );
}

function EventDialog({ event, onClose, onSave, onDelete, fallbackFocus }: { event: CalendarEvent; onClose: () => void; onSave: (event: CalendarEvent) => void; onDelete: (event: CalendarEvent) => void; fallbackFocus: RefObject<HTMLButtonElement | null> }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const deleteCancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (editing) titleInput.current?.focus();
    if (confirmDelete) deleteCancel.current?.focus();
  }, [editing, confirmDelete]);

  function finishEditing() {
    setError(null);
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  const defaultStart = event.allDay ? event.start.slice(0, 10) : formatInTimeZone(event.start, CALENDAR_TIME_ZONE, "yyyy-MM-dd'T'HH:mm");
  const defaultEnd = event.allDay ? event.end.slice(0, 10) : formatInTimeZone(event.end, CALENDAR_TIME_ZONE, "yyyy-MM-dd'T'HH:mm");
  const inputType = event.allDay ? "date" : "datetime-local";
  function submit(formData: FormData) {
    const title = String(formData.get("title") ?? "").trim();
    const startInput = String(formData.get("start") ?? "");
    const endInput = String(formData.get("end") ?? "");
    const start = event.allDay ? new Date(startInput) : fromZonedTime(startInput, CALENDAR_TIME_ZONE);
    const end = event.allDay ? new Date(endInput) : fromZonedTime(endInput, CALENDAR_TIME_ZONE);
    if (!title) return setError("Enter an event title.");
    if (!(end > start)) return setError("End time must be after the start time.");
    onSave({ ...event, title, start: start.toISOString(), end: end.toISOString(), location: String(formData.get("location") ?? "").trim() || undefined, notes: String(formData.get("notes") ?? "").trim() || undefined });
    finishEditing();
  }
  const description = event.source === "google" ? "Google event · local Jarvis copy" : event.automationType === "workout" ? "Workout · Jarvis calendar" : "Jarvis event";
  return <Modal title={editing ? "Edit event" : event.title} description={editing && !event.allDay ? `${description} · Eastern time` : description} onClose={onClose} fallbackFocus={fallbackFocus} className="max-w-lg">{editing ? <form onSubmit={event => { event.preventDefault(); submit(new FormData(event.currentTarget)); }} className="space-y-4"><label className="block text-xs font-semibold">Title<input required ref={titleInput} name="title" defaultValue={event.title} className="mt-1.5 w-full rounded-xl border bg-[var(--surface)] px-3.5 py-3 text-sm" /></label><div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-semibold">Starts<input required name="start" type={inputType} defaultValue={defaultStart} className="mt-1.5 w-full rounded-xl border bg-[var(--surface)] px-3 py-3 text-sm" /></label><label className="block text-xs font-semibold">Ends<input required name="end" type={inputType} defaultValue={defaultEnd} className="mt-1.5 w-full rounded-xl border bg-[var(--surface)] px-3 py-3 text-sm" /></label></div><label className="block text-xs font-semibold">Location<input name="location" defaultValue={event.location ?? ""} className="mt-1.5 w-full rounded-xl border bg-[var(--surface)] px-3 py-3 text-sm" /></label><label className="block text-xs font-semibold">Notes<textarea name="notes" defaultValue={event.notes ?? ""} rows={3} className="mt-1.5 w-full rounded-xl border bg-[var(--surface)] px-3 py-3 text-sm" /></label>{error && <p role="alert" className="text-sm font-semibold text-[var(--danger)]">{error}</p>}<div className="flex justify-end gap-2"><button type="button" onClick={finishEditing} className="button-secondary focus-ring">Cancel</button><button className="button-primary focus-ring">Save in Jarvis</button></div></form> : <><dl className="mt-6 space-y-4 text-sm"><div><dt className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">When</dt><dd className="mt-1">{event.allDay ? "All day" : `${formatInTimeZone(event.start, CALENDAR_TIME_ZONE, "EEEE, MMMM d · h:mm a")} – ${formatInTimeZone(event.end, CALENDAR_TIME_ZONE, "h:mm a zzz")}`}</dd></div>{event.location && <div><dt className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Location</dt><dd className="mt-1">{event.location}</dd></div>}{event.notes && <div><dt className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Notes</dt><dd className="mt-1 whitespace-pre-wrap leading-6 text-[var(--muted)]">{event.notes}</dd></div>}</dl>{confirmDelete ? <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-950 dark:bg-red-950/30 dark:text-red-200"><p>Delete this event from Jarvis? Its Google Calendar original will remain untouched.</p><div className="mt-3 flex gap-2"><button onClick={() => onDelete(event)} className="focus-ring rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white">Delete from Jarvis</button><button ref={deleteCancel} onClick={() => setConfirmDelete(false)} className="focus-ring rounded-lg px-3 py-2 text-xs font-bold">Cancel</button></div></div> : <div className="mt-6 flex flex-wrap gap-2"><button ref={editButton} onClick={() => setEditing(true)} className="button-primary focus-ring">Edit in Jarvis</button><button onClick={() => setConfirmDelete(true)} className="focus-ring rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300">Delete</button>{event.url && <a href={event.url} target="_blank" rel="noreferrer" className="focus-ring rounded-xl border px-4 py-2.5 text-sm font-semibold">View original</a>}</div>}</>}</Modal>;
}
