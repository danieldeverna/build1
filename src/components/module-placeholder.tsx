import Link from "next/link";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";

export function ModulePlaceholder({ title, description, icon: Icon, emptyTitle, emptyDescription }: {
  title: string;
  description: string;
  icon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
}) {
  return <>
    <PageHeader title={title} description={description} />
    <section className="card max-w-[44rem] p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <Icon size={22} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold">{emptyTitle}</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{emptyDescription}</p>
          <Link href="/dashboard" className="button-secondary focus-ring mt-4"><ArrowLeft size={15} aria-hidden="true" />Back to Today</Link>
        </div>
      </div>
    </section>
  </>;
}
