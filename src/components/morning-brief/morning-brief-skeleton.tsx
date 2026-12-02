export function MorningBriefTileSkeleton() {
  return <div className="dashboard-panel dashboard-brief animate-pulse" role="status" aria-label="Loading Morning Brief"><div className="dashboard-brief-main"><div className="h-5 w-36 rounded bg-[var(--surface-subtle)]"/><div className="mt-3 h-5 w-3/4 rounded bg-[var(--surface-subtle)]"/></div><div className="h-5 w-28 rounded bg-[var(--surface-subtle)]"/></div>;
}

export function MorningBriefPageSkeleton() {
  return <div className="animate-pulse" aria-label="Loading Morning Brief"><div className="h-9 w-64 rounded bg-[var(--surface-subtle)]"/><div className="mt-3 h-4 w-80 max-w-full rounded bg-[var(--surface-subtle)]"/><div className="mt-7 grid gap-4 lg:grid-cols-[1.4fr_1fr]"><div className="card h-72 bg-[var(--surface-subtle)]"/><div className="space-y-4"><div className="card h-32 bg-[var(--surface-subtle)]"/><div className="card h-32 bg-[var(--surface-subtle)]"/></div></div></div>;
}
