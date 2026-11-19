export default function Loading() {
  return <div aria-busy="true" aria-label="Loading recruiting" className="space-y-5"><div className="h-20 animate-pulse rounded-2xl bg-[var(--surface)]" /><div className="grid gap-5 md:grid-cols-2">{[0, 1, 2, 3].map(i => <div key={i} className="card h-64 animate-pulse" />)}</div></div>;
}
