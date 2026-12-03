export function PageHeader({ title, description, actions }: { title: React.ReactNode; description?: string; actions?: React.ReactNode }) {
  return <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0">
      <h1 className="page-title">{title}</h1>
      {description && <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-[var(--muted)]">{description}</p>}
    </div>
    {actions && <div>{actions}</div>}
  </header>;
}
