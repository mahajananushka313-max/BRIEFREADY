import { Calendar, CheckSquare, FileText, HelpCircle } from 'lucide-react';
import { useEffect, useState } from 'react';

interface FloatingElement {
  id: string;
  label: string;
  kind: 'note' | 'tag' | 'status-green' | 'status-amber' | 'icon-doc' | 'icon-cal';
  chaosPos: { top: string; left: string; rotate: string };
  organisedPos: { top: string; left: string; rotate: string };
  hideOnMobile?: boolean;
  delayMs: number;
}

const ELEMENTS: FloatingElement[] = [
  {
    id: 'e1',
    label: 'Need a website ASAP',
    kind: 'note',
    chaosPos: { top: '10%', left: '5%', rotate: '-rotate-6' },
    organisedPos: { top: '14%', left: '6%', rotate: 'rotate-0' },
    delayMs: 0,
  },
  {
    id: 'e2',
    label: 'Budget: ₹80,000',
    kind: 'status-amber',
    chaosPos: { top: '14%', left: '76%', rotate: 'rotate-6' },
    organisedPos: { top: '14%', left: '74%', rotate: 'rotate-0' },
    delayMs: 120,
  },
  {
    id: 'e3',
    label: 'Launch in 2 months',
    kind: 'icon-cal',
    chaosPos: { top: '74%', left: '8%', rotate: 'rotate-3' },
    organisedPos: { top: '72%', left: '6%', rotate: 'rotate-0' },
    delayMs: 240,
  },
  {
    id: 'e4',
    label: 'Mobile responsive',
    kind: 'status-green',
    chaosPos: { top: '78%', left: '74%', rotate: '-rotate-3' },
    organisedPos: { top: '72%', left: '74%', rotate: 'rotate-0' },
    delayMs: 360,
  },
  {
    id: 'e5',
    label: 'Payment gateway?',
    kind: 'status-amber',
    chaosPos: { top: '34%', left: '82%', rotate: '-rotate-6' },
    organisedPos: { top: '28%', left: '76%', rotate: 'rotate-0' },
    hideOnMobile: true,
    delayMs: 180,
  },
  {
    id: 'e6',
    label: 'Admin dashboard',
    kind: 'tag',
    chaosPos: { top: '42%', left: '4%', rotate: 'rotate-6' },
    organisedPos: { top: '28%', left: '6%', rotate: 'rotate-0' },
    hideOnMobile: true,
    delayMs: 300,
  },
  {
    id: 'e7',
    label: 'Images pending',
    kind: 'note',
    chaosPos: { top: '58%', left: '80%', rotate: 'rotate-3' },
    organisedPos: { top: '42%', left: '76%', rotate: 'rotate-0' },
    hideOnMobile: true,
    delayMs: 420,
  },
  {
    id: 'e8',
    label: 'Confirmed',
    kind: 'status-green',
    chaosPos: { top: '56%', left: '7%', rotate: '-rotate-3' },
    organisedPos: { top: '42%', left: '6%', rotate: 'rotate-0' },
    hideOnMobile: true,
    delayMs: 210,
  },
  {
    id: 'e9',
    label: 'Project Brief v1',
    kind: 'icon-doc',
    chaosPos: { top: '82%', left: '44%', rotate: 'rotate-2' },
    organisedPos: { top: '82%', left: '44%', rotate: 'rotate-0' },
    hideOnMobile: true,
    delayMs: 150,
  },
];

export function HeroBackgroundChaosToClarity() {
  const [organised, setOrganised] = useState(false);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (prefersReducedMotion) {
      setOrganised(true);
      return;
    }

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        setOrganised((prev) => !prev);
      }
    }, 4500);

    return () => clearInterval(interval);
  }, [prefersReducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {ELEMENTS.map((el) => {
        const pos = organised ? el.organisedPos : el.chaosPos;
        const baseStyle =
          el.kind === 'status-green'
            ? 'border-[#91D6AD]/25 bg-[#131917]/80 text-[#91D6AD]'
            : el.kind === 'status-amber'
              ? 'border-[#E7BD77]/25 bg-[#1B1813]/80 text-[#E7BD77]'
              : el.kind === 'tag'
                ? 'border-[#A78BFA]/25 bg-[#181622]/80 text-[#A78BFA]'
                : 'border-white/[0.08] bg-[#191B24]/75 text-[#F4F1FA]/85';

        return (
          <div
            key={el.id}
            style={{
              top: pos.top,
              left: pos.left,
              transitionDelay: `${el.delayMs}ms`,
            }}
            className={`${
              el.hideOnMobile ? 'hidden md:flex' : 'flex'
            } absolute items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium shadow-lg backdrop-blur-sm transition-all duration-[2200ms] ease-in-out ${baseStyle} ${pos.rotate} ${
              !organised && !prefersReducedMotion ? 'animate-float-slow' : ''
            }`}
          >
            {el.kind === 'icon-cal' && <Calendar className="h-3 w-3 text-[#A78BFA]" />}
            {el.kind === 'icon-doc' && <FileText className="h-3 w-3 text-[#A78BFA]" />}
            {el.kind === 'status-green' && <CheckSquare className="h-3 w-3" />}
            {el.kind === 'status-amber' && <HelpCircle className="h-3 w-3" />}
            <span className={el.kind === 'note' ? 'font-display' : 'font-landing-body'}>
              {el.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
