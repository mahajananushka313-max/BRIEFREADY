export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-800/80 bg-[#14171d] p-4 space-y-3">
      <div className="h-3.5 w-1/3 rounded bg-slate-800" />
      <div className="h-6 w-1/2 rounded bg-slate-800/80" />
      <div className="h-2.5 w-2/3 rounded bg-slate-800/60" />
    </div>
  );
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse h-12 rounded-lg border border-slate-800/60 bg-[#14171d]"
        />
      ))}
    </div>
  );
}
