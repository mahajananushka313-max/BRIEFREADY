import { CheckCircle2, FileText, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type HeroState = 'CHAOS' | 'ANALYSING' | 'SORTING' | 'STRUCTURED';

interface ThoughtCard {
  id: string;
  raw: string;
  sortedLabel: string;
  category: 'confirmed' | 'clarification' | 'missing';
  rotate: string;
  hideOnMobile?: boolean;
}

const THOUGHT_CARDS: ThoughtCard[] = [
  {
    id: 't1',
    raw: 'Need a website ASAP!',
    sortedLabel: 'Website required',
    category: 'confirmed',
    rotate: '-rotate-3',
  },
  {
    id: 't2',
    raw: 'Budget maybe ₹80,000?',
    sortedLabel: 'Exact budget',
    category: 'clarification',
    rotate: 'rotate-2',
  },
  {
    id: 't3',
    raw: 'Launch in two months.',
    sortedLabel: 'Order tracking & timeline',
    category: 'confirmed',
    rotate: '-rotate-2',
    hideOnMobile: true,
  },
  {
    id: 't4',
    raw: 'Make it mobile friendly.',
    sortedLabel: 'Mobile responsiveness',
    category: 'confirmed',
    rotate: 'rotate-3',
  },
  {
    id: 't5',
    raw: 'Need an admin dashboard.',
    sortedLabel: 'Admin dashboard',
    category: 'confirmed',
    rotate: '-rotate-1',
    hideOnMobile: true,
  },
  {
    id: 't6',
    raw: 'Which payment gateway?',
    sortedLabel: 'Payment gateway',
    category: 'clarification',
    rotate: 'rotate-2',
  },
  {
    id: 't7',
    raw: "Hosting isn't decided.",
    sortedLabel: 'Hosting provider',
    category: 'clarification',
    rotate: '-rotate-3',
    hideOnMobile: true,
  },
  {
    id: 't8',
    raw: 'Client will provide images.',
    sortedLabel: 'Final content ownership',
    category: 'missing',
    rotate: 'rotate-1',
  },
  {
    id: 't9',
    raw: 'Product catalogue required.',
    sortedLabel: 'Product catalogue',
    category: 'confirmed',
    rotate: '-rotate-2',
    hideOnMobile: true,
  },
  {
    id: 't10',
    raw: 'What about acceptance criteria?',
    sortedLabel: 'Acceptance criteria',
    category: 'missing',
    rotate: 'rotate-2',
  },
];

const ANALYSING_MESSAGES = [
  'Reading client conversation...',
  'Identifying requirements...',
  'Finding missing details...',
];

const STATES: HeroState[] = ['CHAOS', 'ANALYSING', 'SORTING', 'STRUCTURED'];

export function ChaosToClarityHeroVisual() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<HeroState>('CHAOS');
  const [msgIdx, setMsgIdx] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [inView, setInView] = useState(false);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion) {
      setState('STRUCTURED');
      return;
    }

    setState('CHAOS');
    const t1 = setTimeout(() => {
      if (document.visibilityState === 'visible') setState('ANALYSING');
    }, 3000);
    const t2 = setTimeout(() => {
      if (document.visibilityState === 'visible') setState('SORTING');
    }, 5200);
    const t3 = setTimeout(() => {
      if (document.visibilityState === 'visible') setState('STRUCTURED');
    }, 9000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [inView, cycle, prefersReducedMotion]);

  useEffect(() => {
    if (state !== 'ANALYSING' || prefersReducedMotion) return;
    setMsgIdx(0);
    const interval = setInterval(() => {
      setMsgIdx((i) => (i + 1) % ANALYSING_MESSAGES.length);
    }, 700);
    return () => clearInterval(interval);
  }, [state, prefersReducedMotion]);

  return (
    <div
      ref={containerRef}
      className="rounded-2xl border border-white/[0.09] bg-[#13151C] p-4 sm:p-5 shadow-2xl space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
        <div className="flex items-center gap-1.5">
          {STATES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setState(s)}
              className={`font-display rounded-md px-2 py-0.5 text-[10px] font-semibold tracking-wider transition-colors ${
                state === s
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-[#191B24] text-[#A4A2AF] hover:text-[#F4F1FA]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setCycle((c) => c + 1)}
          aria-label="Replay animation"
          className="inline-flex items-center gap-1 rounded-md border border-white/[0.09] bg-[#191B24] px-2.5 py-1 text-[11px] font-medium text-[#A4A2AF] hover:text-[#F4F1FA]"
        >
          <RotateCcw className="h-3 w-3" />
          Replay
        </button>
      </div>

      {/* SCENE 1: CHAOS */}
      {state === 'CHAOS' && (
        <div className="min-h-[320px] flex flex-col justify-center">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {THOUGHT_CARDS.map((card, idx) => (
              <div
                key={card.id}
                style={{ animationDelay: `${idx * 100}ms` }}
                className={`${
                  card.hideOnMobile ? 'hidden sm:block' : ''
                } animate-float-slow font-display rounded-lg border border-white/[0.09] bg-[#191B24] px-3 py-2.5 text-xs font-medium text-[#F4F1FA] shadow-md ${card.rotate}`}
              >
                “{card.raw}”
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SCENE 2: ANALYSING */}
      {state === 'ANALYSING' && (
        <div className="min-h-[320px] flex flex-col items-center justify-center text-center space-y-4 rounded-xl border border-[#A78BFA]/25 bg-[#191B24]/80 p-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#A78BFA]/40 bg-[#A78BFA]/15">
            <Sparkles className="h-6 w-6 text-[#A78BFA] animate-pulse" />
          </div>
          <div className="space-y-1">
            <p className="font-display text-sm font-semibold text-[#F4F1FA]">
              Intelligence Activation
            </p>
            <p className="text-xs text-[#A78BFA]">{ANALYSING_MESSAGES[msgIdx]}</p>
          </div>
          <div className="w-full max-w-xs h-1 overflow-hidden rounded-full bg-[#20222D]">
            <div className="h-full w-3/4 rounded-full bg-[#8B5CF6] transition-all duration-700" />
          </div>
        </div>
      )}

      {/* SCENE 3: SORTING */}
      {state === 'SORTING' && (
        <div className="min-h-[320px] grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-start">
          <div className="rounded-lg border border-[#91D6AD]/30 bg-[#91D6AD]/5 p-3 space-y-2">
            <p className="font-display text-[10px] font-semibold uppercase tracking-wider text-[#91D6AD]">
              Confirmed
            </p>
            <div className="space-y-1.5">
              {THOUGHT_CARDS.filter((c) => c.category === 'confirmed').map((c) => (
                <div
                  key={c.id}
                  className="rounded border border-[#91D6AD]/25 bg-[#191B24] px-2.5 py-1.5 text-[11px] text-[#F4F1FA]"
                >
                  {c.sortedLabel}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#E7BD77]/30 bg-[#E7BD77]/5 p-3 space-y-2">
            <p className="font-display text-[10px] font-semibold uppercase tracking-wider text-[#E7BD77]">
              Needs Clarification
            </p>
            <div className="space-y-1.5">
              {THOUGHT_CARDS.filter((c) => c.category === 'clarification').map((c) => (
                <div
                  key={c.id}
                  className="rounded border border-[#E7BD77]/25 bg-[#191B24] px-2.5 py-1.5 text-[11px] text-[#F4F1FA]"
                >
                  {c.sortedLabel}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#B69AFF]/30 bg-[#B69AFF]/10 p-3 space-y-2">
            <p className="font-display text-[10px] font-semibold uppercase tracking-wider text-[#B69AFF]">
              Missing
            </p>
            <div className="space-y-1.5">
              {THOUGHT_CARDS.filter((c) => c.category === 'missing').map((c) => (
                <div
                  key={c.id}
                  className="rounded border border-[#B69AFF]/25 bg-[#191B24] px-2.5 py-1.5 text-[11px] text-[#F4F1FA]"
                >
                  {c.sortedLabel}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SCENE 4: STRUCTURED */}
      {state === 'STRUCTURED' && (
        <div className="min-h-[320px] rounded-xl border border-[#A78BFA]/30 bg-[#191B24] p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#A78BFA]" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#A4A2AF]">
                  PROJECT: Urban Aura
                </p>
                <p className="font-display text-sm font-semibold text-[#F4F1FA]">
                  DOCUMENT: Project Brief
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded bg-[#91D6AD]/15 px-2 py-0.5 text-[10px] font-medium text-[#91D6AD]">
              <CheckCircle2 className="h-3 w-3" />
              Structured
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {[
              ['Project overview', 'Mobile-first fashion storefront'],
              ['Confirmed requirements', 'Website, Mobile, Admin, Catalogue'],
              ['Clarification questions', 'Budget, Gateway, Hosting'],
              ['Missing information', 'Acceptance criteria, Content owner'],
              ['Suggested deliverables', 'Storefront UI, Admin, QA'],
              ['Timeline', '2-month target launch'],
            ].map(([label, val]) => (
              <div
                key={label}
                className="rounded-lg border border-white/[0.06] bg-[#13151C] px-3 py-2"
              >
                <span className="block text-[10px] uppercase tracking-wider text-[#A78BFA]">
                  {label}
                </span>
                <span className="text-[11px] text-[#F4F1FA]">{val}</span>
              </div>
            ))}
          </div>

          <p className="font-display text-xs font-medium text-[#A78BFA]">
            “From scattered conversations to structured clarity.”
          </p>
        </div>
      )}
    </div>
  );
}
