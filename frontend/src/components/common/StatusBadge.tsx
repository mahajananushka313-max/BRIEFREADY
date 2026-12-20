interface StatusBadgeProps {
  status: string;
}

const STYLES: Record<string, string> = {
  confirmed: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  completed: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  resolved: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  final: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  active: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  answered: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  in_progress: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  needs_clarification: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  open: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  pending: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  missing: 'bg-rose-500/10 text-rose-300 border-rose-500/20',
  failed: 'bg-rose-500/10 text-rose-300 border-rose-500/20',
  demo: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  gemini: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const cls = STYLES[status] || 'bg-slate-800 text-slate-300 border-slate-700';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${cls}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}
