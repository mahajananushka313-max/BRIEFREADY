import { type ReactNode, useEffect, useRef, useState } from 'react';

export function Panel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[#4B3041] bg-[#291923] p-5 shadow-[0_6px_24px_rgba(0,0,0,0.3)] ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="font-display text-base font-semibold text-[#FFF0F4] flex items-center gap-2">
          {icon}
          {title}
        </h3>
        {subtitle && <p className="text-xs text-[#E0C9D2] mt-0.5">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export function MetricTile({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
}) {
  const [displayValue, setDisplayValue] = useState<string | number>(value);
  const animatedRef = useRef<string | number | null>(null);

  useEffect(() => {
    const str = String(value);
    const match = str.match(/^(\d+)(.*)$/);
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!match || prefersReduced || animatedRef.current === value) {
      setDisplayValue(value);
      return;
    }

    const target = Number(match[1]);
    const suffix = match[2];
    animatedRef.current = value;

    if (target === 0) {
      setDisplayValue(value);
      return;
    }

    const duration = 450;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const current = Math.round(target * progress);
      setDisplayValue(suffix ? `${current}${suffix}` : current);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  const toneClass =
    tone === 'accent'
      ? 'text-[#FF7FA8]'
      : tone === 'success'
      ? 'text-[#65DDA5]'
      : tone === 'warning'
      ? 'text-[#FFC16E]'
      : tone === 'danger'
      ? 'text-[#FF7185]'
      : 'text-[#FFF0F4]';

  return (
    <div className="rounded-xl border border-[#4B3041] bg-[#382131]/85 p-3.5 transition duration-200 hover:-translate-y-0.5 hover:border-[#FF7FA8]/50 hover:bg-[#45283A] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="text-[11px] font-medium text-[#E0C9D2]">{label}</div>
      <div className={`text-sm font-semibold mt-0.5 ${toneClass}`}>{displayValue}</div>
    </div>
  );
}

export function StatusChip({
  label,
  variant = 'neutral',
}: {
  label: string;
  variant?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
}) {
  const styles =
    variant === 'accent'
      ? 'bg-[#FF7FA8]/15 text-[#FF7FA8] border-[#FF7FA8]/40'
      : variant === 'success'
      ? 'bg-[#65DDA5]/15 text-[#65DDA5] border-[#65DDA5]/40'
      : variant === 'warning'
      ? 'bg-[#FFC16E]/15 text-[#FFC16E] border-[#FFC16E]/40'
      : variant === 'danger'
      ? 'bg-[#FF7185]/15 text-[#FF7185] border-[#FF7185]/40'
      : 'bg-[#382131] text-[#E0C9D2] border-[#4B3041]';

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${styles}`}
    >
      {label}
    </span>
  );
}
