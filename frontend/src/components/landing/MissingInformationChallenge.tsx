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
    <section className="border-b border-white/[0.09] bg-[#0D0E12] py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-5 sm:px-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A78BFA]">
              Information Gap Challenge
            </p>
            <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-[#F4F1FA] sm:text-3xl">
              Think the project brief has everything? Look closer.
            </h2>
          </div>

          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] transition-colors"
          >
            <Eye className="h-3.5 w-3.5" />
            {allRevealed ? 'Hide Missing Details' : 'Reveal Missing Details'}
          </button>
        </div>

        <div className="rounded-xl border border-white/[0.09] bg-[#13151C] p-4 text-xs text-[#A4A2AF]">
          <span className="font-semibold text-[#F4F1FA]">Client Request: </span>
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
                    : 'border-white/[0.09] bg-[#191B24] hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#F4F1FA]">
                    <AlertCircle
                      className={`h-3.5 w-3.5 ${isRevealed ? 'text-amber-300' : 'text-[#A4A2AF]'}`}
                    />
                    {item.title}
                  </span>
                  <span className="text-[10px] text-[#A78BFA]">
                    {isRevealed ? 'Revealed' : 'Click to inspect'}
                  </span>
                </div>
                {isRevealed && (
                  <p className="mt-2 text-xs text-[#A4A2AF] leading-relaxed">{item.impact}</p>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
