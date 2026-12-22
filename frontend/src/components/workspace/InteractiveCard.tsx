import { type MouseEvent, type ReactNode, useState } from 'react';

interface InteractiveCardProps {
  children: ReactNode;
  className?: string;
}

export function InteractiveCard({ children, className = '' }: InteractiveCardProps) {
  const [transform, setTransform] = useState('');
  const [glow, setGlow] = useState({ x: 50, y: 50, active: false });

  const canHover =
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!canHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 5;
    const ry = (px - 0.5) * 5;
    setTransform(`perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`);
    setGlow({ x: px * 100, y: py * 100, active: true });
  }

  function handleMouseLeave() {
    setTransform('');
    setGlow((g) => ({ ...g, active: false }));
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transform: transform || undefined }}
      className={`relative overflow-hidden rounded-xl border border-white/[0.09] bg-[#191B24] transition-all duration-200 hover:border-[#A78BFA]/40 ${className}`}
    >
      {glow.active && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 transition-opacity"
          style={{
            background: `radial-gradient(280px circle at ${glow.x}% ${glow.y}%, rgba(167,139,250,0.12), transparent 65%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
