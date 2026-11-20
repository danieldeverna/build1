import { MorningBriefWorkspace } from "@/components/morning-brief/morning-brief-workspace";
import { loadTaskSnapshot, loadWeatherSnapshot } from "@/data/morning-brief";
import { recruitingSnapshot } from "@/data/recruiting";
import { RecruitingBrief } from "@/components/recruiting/brief";

import { loadBriefNews } from "@/data/brief-news";
import { recruitingGlance } from "@/domain/brief-summary";

export const metadata = { title: "Morning Brief" };

export default async function MorningBriefPage() {
  const renderedAt = new Date().toISOString();
  const [tasks, weather, recruiting, news] = await Promise.all([loadTaskSnapshot(), loadWeatherSnapshot(), recruitingSnapshot().catch(()=>null), loadBriefNews()]);
  return <><MorningBriefWorkspace renderedAt={renderedAt} tasks={tasks} weather={weather} recruiting={recruitingGlance(recruiting, new Date(renderedAt))} news={news}/><RecruitingBrief snapshot={recruiting}/></>;
}
