import { FitnessWorkspace } from "@/components/fitness/fitness-workspace";
import { PageHeader } from "@/components/page-header";
import { getMockFitnessPlan } from "@/lib/mock-data";

export const metadata = { title: "Fitness" };

export default async function Page() {
  return <><PageHeader title="Fitness planner" description="Three protected lifts, intelligently fitted around your week."/><FitnessWorkspace initialPlan={getMockFitnessPlan()}/></>;
}
