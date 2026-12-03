import { HeartPulse } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";

export const metadata = { title: "Health" };

export default function Page() {
  return <ModulePlaceholder title="Health" description="Wellbeing check-ins" icon={HeartPulse}
    emptyTitle="No check-in yet" emptyDescription="Health-platform sync is outside this release." />;
}
