import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#4B3041] bg-[#20131D]/75 px-6 py-12 text-center">
      <div className="mb-3 rounded-xl border border-[#4B3041] bg-[#382131] p-3 text-[#FF7FA8] shadow-sm">
        {icon}
      </div>
      <h3 className="font-display text-sm font-semibold text-[#FFF0F4]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#E0C9D2]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
