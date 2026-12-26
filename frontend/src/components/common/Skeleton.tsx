export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
      <div className="h-3.5 w-1/3 rounded bg-[#382131]" />
      <div className="h-6 w-1/2 rounded bg-[#382131]" />
      <div className="h-2.5 w-2/3 rounded bg-[#382131]/70" />
    </div>
  );
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse h-12 rounded-xl border border-[#4B3041] bg-[#291923]"
        />
      ))}
    </div>
  );
}
