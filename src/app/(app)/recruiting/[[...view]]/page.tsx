import { notFound } from "next/navigation";
import { recruitingSnapshot } from "@/data/recruiting";
import { RecruitingWorkspace } from "@/components/recruiting/recruiting-workspace";
export const metadata = {
  title: "Recruiting"
};
export default async function RecruitingPage({
  params
}: {
  params: Promise<{
    view?: string[];
  }>;
}) {
  const {
    view
  } = await params;
  const section = view?.[0] ?? "overview";
  if (!["overview", "contacts", "applications", "outreach", "calls", "firms", "prep", "settings"].includes(section) || view && view.length > 1) notFound();
  return <RecruitingWorkspace initial={await recruitingSnapshot()} section={section} />;
}
