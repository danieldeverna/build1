"use client";

export default function RecruitingError({
  reset
}: {
  reset: () => void;
}) {
  return <section className="card p-8"><h1 className="text-2xl font-bold">Recruiting is temporarily unavailable</h1><p className="my-4 text-[var(--muted)]">Your saved records remain in your private workspace. Retry the connection.</p><button className="focus-ring rounded-xl bg-yellow-400 px-4 py-2 font-semibold text-slate-950" onClick={reset}>Try again</button></section>;
}
