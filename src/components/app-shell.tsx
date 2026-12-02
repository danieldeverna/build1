"use client";

import { BriefcaseBusiness, CalendarDays, CloudSun, Dumbbell, HeartPulse, Home, Menu, Settings, Sparkles, SquareCheckBig, Sunrise } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { CalendarDataProvider } from "@/components/calendar/calendar-data-provider";
import { Modal } from "@/components/recruiting/ui";
import type { CalendarEvent } from "@/domain/calendar";
import { cn } from "@/lib/cn";
const primary = [{
  href: "/dashboard",
  label: "Today",
  icon: Home
}, {
  href: "/morning-brief",
  label: "Daily Brief",
  icon: Sunrise
}, {
  href: "/calendar",
  label: "Calendar",
  icon: CalendarDays
}, {
  href: "/work",
  label: "Work",
  icon: SquareCheckBig
}, {
  href: "/recruiting",
  label: "Recruiting",
  icon: BriefcaseBusiness
}];
const spaces = [{
  href: "/health",
  label: "Health",
  icon: HeartPulse
}, {
  href: "/fitness",
  label: "Fitness",
  icon: Dumbbell
}, {
  href: "/weather",
  label: "Weather",
  icon: CloudSun
}];
const mobile = primary.filter(i => ["/dashboard", "/calendar", "/work"].includes(i.href));
const settings = {
  href: "/settings",
  label: "Settings",
  icon: Settings
};
export function AppShell({
  children,
  viewerName,
  googleCalendarConnected,
  initialCalendarEvents
}: {
  children: React.ReactNode;
  viewerName: string;
  googleCalendarConnected: boolean;
  initialCalendarEvents: CalendarEvent[];
}) {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "America/New_York"
  }).format(new Date());
  const active = (href: string) => pathname === href || pathname.startsWith(href + "/");
  return <CalendarDataProvider key={googleCalendarConnected ? "connected" : "preview"} initialEvents={initialCalendarEvents} googleCalendarConnected={googleCalendarConnected} recruitingEnabled><div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r bg-[var(--surface-elevated)] px-4 py-6 backdrop-blur-xl lg:flex"><Link href="/dashboard" className="mb-8 flex items-center gap-3 rounded-xl px-2"><span className="grid size-9 place-items-center rounded-xl bg-[var(--navy)] text-white dark:bg-[var(--accent)]"><Sparkles size={17} /></span><b className="text-lg tracking-[-.04em]">Jarvis</b></Link><nav aria-label="Main pages" className="space-y-1">{primary.map(i => <NavItem key={i.href} item={i} active={active(i.href)} />)}</nav><p className="mb-2 mt-8 px-3 text-xs font-medium text-[var(--muted)]">Spaces</p><nav aria-label="Spaces" className="space-y-1">{spaces.map(i => <NavItem key={i.href} item={i} active={active(i.href)} />)}</nav><div className="mt-auto border-t pt-4"><NavItem item={settings} active={active(settings.href)} /><p className="px-3 pt-4 text-sm font-semibold">{viewerName}<span className="block text-xs font-normal text-[var(--muted)]">Private workspace</span></p></div></aside>
    <div className="min-w-0 lg:col-start-2"><header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-[color-mix(in_srgb,var(--background)_82%,transparent)] px-4 backdrop-blur-xl sm:px-6 lg:px-9"><Link href="/dashboard" className="flex items-center gap-2 lg:hidden"><span className="grid size-8 place-items-center rounded-lg bg-[var(--navy)] text-white dark:bg-[var(--accent)]"><Sparkles size={15} /></span><b>Jarvis</b></Link><p className="hidden text-sm text-[var(--muted)] lg:block">{today}</p><div className="flex items-center gap-2"><span className="hidden rounded-full border bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--muted)] sm:block">● {googleCalendarConnected ? "Live calendar" : "Local preview"}</span><ThemeToggle /></div></header>
    <main className={cn("mx-auto w-full max-w-[96rem] px-4 pb-28 sm:px-6 lg:px-9", pathname === "/dashboard" ? "pt-6 lg:pb-6" : "pt-7 lg:pb-12 lg:pt-9")}>{children}</main>
    <nav aria-label="Mobile pages" className="fixed inset-x-3 bottom-3 z-50 grid grid-cols-4 rounded-2xl border bg-[var(--surface-elevated)] p-1.5 shadow-2xl backdrop-blur-xl lg:hidden">{mobile.map(item => {
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} aria-current={active(item.href) ? "page" : undefined} className={cn("focus-ring flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[.68rem] font-semibold text-[var(--muted)]", active(item.href) && "bg-[var(--accent-soft)] text-[var(--accent)]")}><Icon size={18} />{item.label}</Link>;
          })}<button onClick={() => setMore(true)} aria-label="More pages" className={cn("focus-ring flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[.68rem] font-semibold text-[var(--muted)]", !mobile.some(i => active(i.href)) && "bg-[var(--accent-soft)] text-[var(--accent)]")}><Menu size={18} />More</button></nav></div>
    {more && <Modal title="All pages" onClose={() => setMore(false)}><nav className="grid gap-2" onClick={() => setMore(false)}>{[...primary, ...spaces, settings].map(i => <NavItem key={i.href} item={i} active={active(i.href)} />)}</nav></Modal>}
  </div></CalendarDataProvider>;
}
function NavItem({
  item,
  active
}: {
  item: {
    href: string;
    label: string;
    icon: React.ComponentType<{
      size?: number;
    }>;
  };
  active: boolean;
}) {
  const Icon = item.icon;
  return <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("focus-ring flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--muted)] hover:bg-[var(--surface-subtle)]", active && (item.href === "/recruiting" ? "bg-yellow-100 font-semibold text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200" : "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"))}><Icon size={17} />{item.label}</Link>;
}
