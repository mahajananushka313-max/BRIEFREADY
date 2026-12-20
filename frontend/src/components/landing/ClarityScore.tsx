import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { CLARITY_BASE_SCORE, CLARITY_CONDITIONS } from '../../data/landingDemoData';

export function ClarityScore() {
  const [selected, setSelected] = useState<string[]>([]);
  const [lastChanged, setLastChanged] = useState<string>(
    'Toggle conditions to see how resolving gaps improves project readiness.'
  );

  const score = Math.min(
    100,
    CLARITY_BASE_SCORE +
      CLARITY_CONDITIONS.filter((c) => selected.includes(c.id)).reduce(
        (sum, c) => sum + c.points,
        0
      )
  );

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  function toggleCondition(id: string) {
    const cond = CLARITY_CONDITIONS.find((c) => c.id === id);
    if (!cond) return;
    setSelected((prev) => {
      const exists = prev.includes(id);
      setLastChanged(
        exists
          ? `Unchecked "${cond.label}" (-${cond.points} pts): ${cond.explanation}`
          : `Confirmed "${cond.label}" (+${cond.points} pts): ${cond.explanation}`
      );
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  }

  return (
    <section className="border-b border-white/[0.09] bg-[#13151C] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 flex flex-col items-center rounded-2xl border border-white/[0.09] bg-[#191B24] p-8 text-center">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#A78BFA] mb-4">
              Illustrative Project-Readiness Score
            </span>

            <div className="relative flex items-center justify-center">
              <svg className="h-36 w-36 -rotate-90" viewBox="0 0 128 128">
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="10"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="#A78BFA"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-3xl font-semibold text-[#F4F1FA]">{score}</span>
                <span className="text-[11px] text-[#A4A2AF]">/ 100</span>
              </div>
            </div>

            <p className="mt-5 text-xs text-[#A4A2AF] leading-relaxed">{lastChanged}</p>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-[#F4F1FA] sm:text-3xl">
                Know exactly how clear your project really is.
              </h2>
              <p className="text-sm text-[#A4A2AF]">
                Every confirmed decision—from budget to hosting—measurably reduces delivery risk.
              </p>
            </div>

            <div className="space-y-2.5">
              {CLARITY_CONDITIONS.map((cond) => {
                const checked = selected.includes(cond.id);
                return (
                  <button
                    key={cond.id}
                    type="button"
                    onClick={() => toggleCondition(cond.id)}
                    aria-pressed={checked}
                    className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left text-xs transition-colors ${
                      checked
                        ? 'border-[#A78BFA]/40 bg-[#A78BFA]/10 text-[#F4F1FA]'
                        : 'border-white/[0.09] bg-[#191B24] text-[#A4A2AF] hover:border-white/20 hover:text-[#F4F1FA]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <CheckCircle2
                        className={`h-4 w-4 ${checked ? 'text-[#A78BFA]' : 'text-slate-600'}`}
                      />
                      {cond.label}
                    </span>
                    <span className="font-mono text-[11px] text-[#A78BFA]">+{cond.points} pts</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
