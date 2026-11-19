import { MorningBriefWorkspace } from "@/components/morning-brief/morning-brief-workspace";
import { loadTaskSnapshot, loadWeatherSnapshot } from "@/data/morning-brief";
import { recruitingSnapshot } from "@/data/recruiting";
import { RecruitingBrief } from "@/components/recruiting/brief";

export const metadata = { title: "Morning Brief" };

export default async function MorningBriefPage() {
  const renderedAt = new Date().toISOString();
  const [tasks, weather, recruiting] = await Promise.all([loadTaskSnapshot(), loadWeatherSnapshot(), recruitingSnapshot().catch(()=>null)]);
  return <><MorningBriefWorkspace renderedAt={renderedAt} tasks={tasks} weather={weather}/><RecruitingBrief snapshot={recruiting}/></>;
}
