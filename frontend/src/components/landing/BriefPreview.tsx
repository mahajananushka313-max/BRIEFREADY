import { FileText } from 'lucide-react';
import { useState } from 'react';
import { BRIEF_PREVIEW_TABS } from '../../data/landingDemoData';

export function BriefPreview() {
  const [activeKey, setActiveKey] = useState<string>(BRIEF_PREVIEW_TABS[0].key);
  const current = BRIEF_PREVIEW_TABS.find((t) => t.key === activeKey) || BRIEF_PREVIEW_TABS[0];

  return (
    <section className="border-b border-white/[0.09] bg-[#0D0E12] py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-5 sm:px-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A78BFA]">
            Interactive Brief Preview • Sample Document
          </p>
          <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-[#F4F1FA] sm:text-3xl">
            From scattered details to a brief everyone understands.
          </h2>
        </div>

        <div className="rounded-2xl border border-white/[0.09] bg-[#191B24] shadow-2xl overflow-hidden">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.09] bg-[#13151C] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-[#A78BFA]" />
              <div>
                <h3 className="text-sm font-semibold text-[#F4F1FA]">
                  Urban Aura — E-Commerce Storefront Brief
                </h3>
                <p className="text-[11px] text-[#A4A2AF]">Sample Document Preview • v1.0</p>
              </div>
            </div>
            <span className="self-start sm:self-auto rounded-md border border-[#A78BFA]/30 bg-[#A78BFA]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#A78BFA]">
              Sample Draft
            </span>
          </div>

          <div className="flex gap-1 overflow-x-auto border-b border-white/[0.09] bg-[#13151C]/60 px-6 py-2">
            {BRIEF_PREVIEW_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveKey(tab.key)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeKey === tab.key
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA]'
                }`}
              >
                {tab.key}
              </button>
            ))}
          </div>

          <div className="p-6 sm:p-8 space-y-3 min-h-[180px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-base font-semibold text-[#F4F1FA]">{current.heading}</h4>
              <span className="text-[11px] font-mono text-[#A78BFA]">{current.meta}</span>
            </div>
            <p className="text-sm leading-relaxed text-[#A4A2AF]">{current.body}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
