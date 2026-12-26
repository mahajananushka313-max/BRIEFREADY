import { AlertCircle, Eye } from 'lucide-react';
import { useState } from 'react';
import { MISSING_INFO_ITEMS } from '../../data/landingDemoData';

export function MissingInformationChallenge() {
  const [revealedIds, setRevealedIds] = useState<string[]>([]);

  const allRevealed = revealedIds.length === MISSING_INFO_ITEMS.length;

  function toggleAll() {
    setRevealedIds(allRevealed ? [] : MISSING_INFO_ITEMS.map((m) => m.id));
  }

  function toggleOne(id: string) {
    setRevealedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  return (
    <section className="border-b border-[#4B3041] bg-[#170F15] py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-5 sm:px-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E85D87]">
              Information Gap Challenge
            </p>
            <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-[#FFF0F4] sm:text-3xl">
              Think the project brief has everything? Look closer.
            </h2>
          </div>

          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#E85D87] px-4 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#E85D87] hover:text-[#170F15] transition-colors"
          >
            <Eye className="h-3.5 w-3.5" />
            {allRevealed ? 'Hide Missing Details' : 'Reveal Missing Details'}
          </button>
        </div>

        <div className="rounded-xl border border-[#4B3041] bg-[#20131D] p-4 text-xs text-[#E0C9D2]">
          <span className="font-semibold text-[#FFF0F4]">Client Request: </span>
          “Build an online fashion store with cart, online payment, order tracking, and mobile
          support in two months.”
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {MISSING_INFO_ITEMS.map((item) => {
            const isRevealed = revealedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleOne(item.id)}
                className={`text-left rounded-xl border p-4 transition-colors ${
                  isRevealed
                    ? 'border-amber-500/30 bg-amber-500/5'
                    : 'border-[#4B3041] bg-[#291923] hover:border-[#4B3041]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#FFF0F4]">
                    <AlertCircle
                      className={`h-3.5 w-3.5 ${isRevealed ? 'text-amber-300' : 'text-[#E0C9D2]'}`}
                    />
                    {item.title}
                  </span>
                  <span className="text-[10px] text-[#E85D87]">
                    {isRevealed ? 'Revealed' : 'Click to inspect'}
                  </span>
                </div>
                {isRevealed && (
                  <p className="mt-2 text-xs text-[#E0C9D2] leading-relaxed">{item.impact}</p>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
