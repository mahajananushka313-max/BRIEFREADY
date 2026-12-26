interface StatusBadgeProps {
  status: string;
}

const STYLES: Record<string, string> = {
  confirmed: 'bg-[#65DDA5]/15 text-[#65DDA5] border-[#65DDA5]/40',
  completed: 'bg-[#65DDA5]/15 text-[#65DDA5] border-[#65DDA5]/40',
  resolved: 'bg-[#65DDA5]/15 text-[#65DDA5] border-[#65DDA5]/40',
  final: 'bg-[#65DDA5]/15 text-[#65DDA5] border-[#65DDA5]/40',
  active: 'bg-[#83BDFF]/15 text-[#83BDFF] border-[#83BDFF]/40',
  answered: 'bg-[#83BDFF]/15 text-[#83BDFF] border-[#83BDFF]/40',
  in_progress: 'bg-[#FFC16E]/15 text-[#FFC16E] border-[#FFC16E]/40',
  needs_clarification: 'bg-[#FFC16E]/15 text-[#FFC16E] border-[#FFC16E]/40',
  open: 'bg-[#FFC16E]/15 text-[#FFC16E] border-[#FFC16E]/40',
  pending: 'bg-[#FFC16E]/15 text-[#FFC16E] border-[#FFC16E]/40',
  missing: 'bg-[#FF7185]/15 text-[#FF7185] border-[#FF7185]/40',
  failed: 'bg-[#FF7185]/15 text-[#FF7185] border-[#FF7185]/40',
  demo: 'bg-[#C6A2FF]/15 text-[#C6A2FF] border-[#C6A2FF]/40',
  gemini: 'bg-[#C6A2FF]/15 text-[#C6A2FF] border-[#C6A2FF]/40',
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const cls = STYLES[status] || 'bg-[#382131] text-[#E0C9D2] border-[#4B3041]';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${cls}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}
