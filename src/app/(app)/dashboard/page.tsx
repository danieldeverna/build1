import { ArrowUpRight, BriefcaseBusiness, CloudSun, Dumbbell, HeartPulse, Plus, SquareCheckBig } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { DashboardAgendaCard, DashboardCalendarStatus, DashboardWeekCard } from "@/components/dashboard/dashboard-calendar";
import { TimeAwareGreeting } from "@/components/dashboard/time-aware-greeting";
import { MorningBriefTileSkeleton } from "@/components/morning-brief/morning-brief-skeleton";
import { MorningBriefTile } from "@/components/morning-brief/morning-brief-tile";
import { incompleteTaskCounts } from "@/domain/tasks";
import { loadTaskSnapshot, loadWeatherSnapshot } from "@/data/morning-brief";
import type { SourceSnapshot } from "@/domain/morning-brief";
import type { Task } from "@/domain/tasks";
import { weatherCodeInfo, type WeatherForecast } from "@/domain/weather";
import "@/components/dashboard/dashboard.css";

export const metadata = { title: "Today" };

export default async function DashboardPage() {
  const renderedAt = new Date().toISOString();
  const taskPromise = loadTaskSnapshot();
  const weatherPromise = loadWeatherSnapshot();
  return (
    <div className="dashboard-workspace">
      <header className="dashboard-header">
        <div><h1><TimeAwareGreeting name="Daniel" /></h1></div>
        <Link href="/calendar?new=true" className="dashboard-primary focus-ring"><Plus size={16} aria-hidden="true" /> New event</Link>
      </header>
      <Suspense fallback={<MorningBriefTileSkeleton />}>
        <MorningBriefTileData renderedAt={renderedAt} taskPromise={taskPromise} weatherPromise={weatherPromise} />
      </Suspense>
      <div className="dashboard-main-grid">
        <DashboardAgendaCard renderedAt={renderedAt} />
        <div className="dashboard-side-stack">
          <DashboardWeekCard renderedAt={renderedAt} />
          <Suspense fallback={<DashboardSkeleton label="Loading work" />}><WorkTile taskPromise={taskPromise} /></Suspense>
        </div>
      </div>
      <section className="dashboard-shortcuts" aria-label="Your spaces">
        <Suspense fallback={<DashboardSkeleton label="Loading weather" />}><WeatherTile weatherPromise={weatherPromise} /></Suspense>
        <DashboardTile href="/recruiting" icon={<BriefcaseBusiness size={19} />} title="Recruiting" tone="recruiting">
          <p>Manage applications, grow your network, and prepare for interviews.</p>
        </DashboardTile>
        <DashboardTile href="/fitness" icon={<Dumbbell size={19} />} title="Fitness"><p>View your training plan and schedule your next session.</p></DashboardTile>
        <DashboardTile href="/health" icon={<HeartPulse size={19} />} title="Health"><p>No summary yet. Open Health for your manual check-in.</p></DashboardTile>
      </section>
      <DashboardCalendarStatus />
    </div>
  );
}

async function WorkTile({ taskPromise }: { taskPromise: Promise<SourceSnapshot<Task[]>> }) {
  const snapshot = await taskPromise;
  if (snapshot.status === "error") return <DashboardTile href="/work" icon={<SquareCheckBig size={19} />} title="Work unavailable"><p>Open Work to retry. Your other dashboard sections are still available.</p></DashboardTile>;
  const counts = incompleteTaskCounts(snapshot.data);
  return <DashboardTile href="/work" icon={<SquareCheckBig size={19} />} title="Work">
    <div className="dashboard-work-summary"><div className="dashboard-work-total"><strong>{counts.all}</strong><span>open {counts.all === 1 ? "task" : "tasks"}</span></div>
    <dl className="dashboard-task-counts">
      <div><dt>Academic</dt><dd>{counts.academic}</dd></div>
      <div><dt>Recruiting</dt><dd>{counts.recruiting}</dd></div>
      <div><dt>Projects</dt><dd>{counts.projects}</dd></div>
    </dl></div>
  </DashboardTile>;
}

async function WeatherTile({ weatherPromise }: { weatherPromise: Promise<SourceSnapshot<WeatherForecast>> }) {
  const snapshot = await weatherPromise;
  const forecast = snapshot.status === "error" ? null : snapshot.data;
  return <DashboardTile href="/weather" icon={<CloudSun size={19} />} title="Weather">
    {forecast ? <>
      <div className="dashboard-weather-reading"><strong>{Math.round(forecast.current.temperature)}°</strong><span>{weatherCodeInfo(forecast.current.weatherCode).label}</span></div>
      <p className="dashboard-weather-detail">Georgetown, D.C. <span>High {Math.round(forecast.daily[0]?.high ?? forecast.current.temperature)}° / Low {Math.round(forecast.daily[0]?.low ?? forecast.current.temperature)}°</span></p>
      {snapshot.status === "stale" && <p className="dashboard-empty-note">Weather may be stale.</p>}
    </> : <p>Live conditions unavailable. Open Weather to retry.</p>}
  </DashboardTile>;
}

async function MorningBriefTileData({ renderedAt, taskPromise, weatherPromise }: { renderedAt: string; taskPromise: Promise<SourceSnapshot<Task[]>>; weatherPromise: Promise<SourceSnapshot<WeatherForecast>> }) {
  const [tasks, weather] = await Promise.all([taskPromise, weatherPromise]);
  return <MorningBriefTile renderedAt={renderedAt} tasks={tasks} weather={weather} />;
}

function DashboardSkeleton({ label }: { label: string }) {
  return <div className="dashboard-panel dashboard-skeleton animate-pulse" role="status" aria-label={label}><div className="h-5 w-24 rounded bg-[var(--surface-subtle)]" /><div className="mt-4 h-8 w-20 rounded bg-[var(--surface-subtle)]" /><div className="mt-3 h-4 w-3/4 rounded bg-[var(--surface-subtle)]" /></div>;
}

function DashboardTile({ href, icon, title, tone, children }: { href: string; icon: ReactNode; title: string; tone?: "recruiting"; children: ReactNode }) {
  return <Link href={href} aria-label={tone === "recruiting" ? "Your next opportunity Recruiting" : undefined} className="dashboard-panel dashboard-link focus-ring">
    <div className="dashboard-panel-heading"><h2><span className={tone === "recruiting" ? "dashboard-recruiting-icon" : "dashboard-panel-icon"} aria-hidden="true">{icon}</span>{title}</h2><ArrowUpRight size={17} aria-hidden="true" /></div>
    <div className="dashboard-panel-body">{children}</div>
  </Link>;
}
