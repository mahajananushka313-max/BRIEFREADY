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
    <section className="border-b border-[#4B3041] bg-[#20131D] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 flex flex-col items-center rounded-2xl border border-[#4B3041] bg-[#291923] p-8 text-center">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#E85D87] mb-4">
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
                  stroke="#E85D87"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-3xl font-semibold text-[#FFF0F4]">{score}</span>
                <span className="text-[11px] text-[#E0C9D2]">/ 100</span>
              </div>
            </div>

            <p className="mt-5 text-xs text-[#E0C9D2] leading-relaxed">{lastChanged}</p>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-[#FFF0F4] sm:text-3xl">
                Know exactly how clear your project really is.
              </h2>
              <p className="text-sm text-[#E0C9D2]">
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
                        ? 'border-[#E85D87]/40 bg-[#E85D87]/10 text-[#FFF0F4]'
                        : 'border-[#4B3041] bg-[#291923] text-[#E0C9D2] hover:border-[#4B3041] hover:text-[#FFF0F4]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <CheckCircle2
                        className={`h-4 w-4 ${checked ? 'text-[#E85D87]' : 'text-[#C4AAB7]'}`}
                      />
                      {cond.label}
                    </span>
                    <span className="font-mono text-[11px] text-[#E85D87]">+{cond.points} pts</span>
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
