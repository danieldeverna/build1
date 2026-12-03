import { CalendarWorkspace } from "@/components/calendar/calendar-workspace";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Calendar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string; view?: string; event?: string }> }) {
  const params = await searchParams;
  return <>
    <PageHeader title="Calendar" description="Your schedule combines connected events with private Jarvis changes and workouts." />
    <CalendarWorkspace key={JSON.stringify(params)} initialNew={params.new === "true"} initialView={params.view === "day" ? "day" : undefined} initialEvent={params.event} />
  </>;
}
