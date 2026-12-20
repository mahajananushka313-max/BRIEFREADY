import { GripVertical, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import {
  INITIAL_SORTER_CARDS,
  type SorterCardItem,
  type SorterColumn,
} from '../../data/landingDemoData';

const COLUMNS: Array<{ key: SorterColumn; label: string; accent: string }> = [
  { key: 'confirmed', label: 'CONFIRMED', accent: 'border-emerald-500/30 text-emerald-300' },
  {
    key: 'needs_clarification',
    label: 'NEEDS CLARIFICATION',
    accent: 'border-amber-500/30 text-amber-300',
  },
  { key: 'missing', label: 'MISSING', accent: 'border-rose-500/30 text-rose-300' },
];

export function RequirementSorter() {
  const [cards, setCards] = useState<SorterCardItem[]>(INITIAL_SORTER_CARDS);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverCol, setHoverCol] = useState<SorterColumn | null>(null);

  function moveCard(cardId: string, targetCol: SorterColumn) {
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, column: targetCol } : c))
    );
    setDraggedId(null);
    setSelectedId(null);
    setHoverCol(null);
  }

  return (
    <section id="features" className="border-b border-white/[0.09] bg-[#0D0E12] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A78BFA]">
              Interactive Classification • Learning Demo
            </p>
            <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-[#F4F1FA] sm:text-3xl">
              Not every client statement is a confirmed requirement.
            </h2>
            <p className="text-sm text-[#A4A2AF]">
              BriefReady separates what is known, what needs clarification and what is still
              missing. Drag cards between columns—or click a card, then click a column header to
              move it.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setCards(INITIAL_SORTER_CARDS);
              setSelectedId(null);
            }}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-white/[0.09] bg-[#191B24] px-3 py-1.5 text-xs font-medium text-[#A4A2AF] hover:text-[#F4F1FA]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Board
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const colCards = cards.filter((c) => c.column === col.key);
            const isDropTarget = hoverCol === col.key;
            return (
              <div
                key={col.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  setHoverCol(col.key);
                }}
                onDragLeave={() => setHoverCol(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedId) moveCard(draggedId, col.key);
                }}
                className={`rounded-xl border p-4 transition-colors min-h-[240px] ${
                  isDropTarget
                    ? 'border-[#A78BFA] bg-[#20222D]'
                    : 'border-white/[0.09] bg-[#13151C]'
                }`}
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedId) moveCard(selectedId, col.key);
                    }}
                    className={`text-[11px] font-semibold tracking-wider ${col.accent} ${
                      selectedId ? 'underline cursor-pointer' : ''
                    }`}
                  >
                    {col.label}
                  </button>
                  <span className="rounded-md bg-[#191B24] px-2 py-0.5 text-[11px] font-medium text-[#A4A2AF]">
                    {colCards.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {colCards.map((card) => {
                    const isSelected = selectedId === card.id;
                    return (
                      <div
                        key={card.id}
                        draggable
                        onDragStart={() => setDraggedId(card.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setHoverCol(null);
                        }}
                        onClick={() => setSelectedId(isSelected ? null : card.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedId(isSelected ? null : card.id);
                          }
                        }}
                        aria-pressed={isSelected}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs cursor-grab active:cursor-grabbing transition-all ${
                          isSelected
                            ? 'border-[#A78BFA] bg-[#20222D] text-[#F4F1FA]'
                            : 'border-white/[0.07] bg-[#191B24] text-[#F4F1FA] hover:border-white/20'
                        }`}
                      >
                        <span>{card.title}</span>
                        <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#A4A2AF]" />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
