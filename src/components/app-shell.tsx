"use client";

import { BriefcaseBusiness, CalendarDays, CloudSun, Dumbbell, HeartPulse, Home, Menu, Settings, SquareCheckBig, Sunrise } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { CalendarDataProvider } from "@/components/calendar/calendar-data-provider";
import { Modal } from "@/components/modal";
import type { CalendarEvent } from "@/domain/calendar";
import "./app-shell.css";

const primary = [
  { href: "/dashboard", label: "Today", icon: Home },
  { href: "/morning-brief", label: "Morning Brief", icon: Sunrise },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/work", label: "Work", icon: SquareCheckBig },
  { href: "/recruiting", label: "Recruiting", icon: BriefcaseBusiness },
];
const spaces = [
  { href: "/fitness", label: "Fitness", icon: Dumbbell },
  { href: "/weather", label: "Weather", icon: CloudSun },
  { href: "/health", label: "Health", icon: HeartPulse },
];
const settings = { href: "/settings", label: "Settings", icon: Settings };
const mobile = primary.filter(item => item.href !== "/morning-brief");

export function AppShell({ children, viewerName, googleCalendarConnected, initialCalendarEvents }: {
  children: React.ReactNode;
  viewerName: string;
  googleCalendarConnected: boolean;
  initialCalendarEvents: CalendarEvent[];
}) {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const current = [...primary, ...spaces, settings].find(item => active(item.href));

  return <CalendarDataProvider key={googleCalendarConnected ? "connected" : "preview"} initialEvents={initialCalendarEvents} googleCalendarConnected={googleCalendarConnected} recruitingEnabled>
    <div className="app-shell">
      <a className="app-skip" href="#main-content">Skip to main content</a>
      <aside className="app-sidebar">
        <Brand />
        <nav aria-label="Main pages">{primary.map(item => <NavItem key={item.href} item={item} active={active(item.href)} />)}</nav>
        <nav aria-label="Spaces" className="app-space-nav">{spaces.map(item => <NavItem key={item.href} item={item} active={active(item.href)} />)}</nav>
        <div className="app-sidebar-footer">
          <NavItem item={settings} active={active(settings.href)} />
          <p>{viewerName}</p>
        </div>
      </aside>
      <div className="app-content">
        <header className="app-topbar">
          <div className="app-mobile-brand"><Brand /></div>
          <span className="app-location">{current?.label}</span>
          <div className="flex items-center gap-2 sm:gap-3">
            {!googleCalendarConnected && <span className="status-label" data-tone="notice">Local preview</span>}
            <ThemeToggle />
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="app-main">{children}</main>
      </div>
      <nav aria-label="Mobile pages" className="app-mobile-nav">
        {mobile.map(item => <NavItem key={item.href} item={item} active={active(item.href)} />)}
        <button type="button" className="app-nav-item focus-ring" aria-label="More pages" aria-haspopup="dialog" aria-expanded={more} onClick={() => setMore(true)}>
          <Menu size={19} aria-hidden="true" /><span>More</span>
        </button>
      </nav>
      {more && <Modal title="All pages" onClose={() => setMore(false)}>
        <nav aria-label="All pages" className="grid gap-1">
          {[...primary, ...spaces, settings].map(item => <NavItem key={item.href} item={item} active={active(item.href)} onClick={() => setMore(false)} />)}
        </nav>
      </Modal>}
    </div>
  </CalendarDataProvider>;
}

function Brand() {
  return <Link href="/dashboard" className="app-brand focus-ring">
    <span className="jarvis-mark" aria-hidden="true">J</span>
    Jarvis
  </Link>;
}

function NavItem({ item, active, onClick }: { item: typeof settings; active: boolean; onClick?: () => void }) {
  const Icon = item.icon;
  return <Link href={item.href} aria-current={active ? "page" : undefined} onClick={onClick} className="app-nav-item focus-ring">
    <Icon size={19} aria-hidden="true" /><span>{item.label}</span>
  </Link>;
}
