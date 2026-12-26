import { FileText } from 'lucide-react';
import { useState } from 'react';
import { BRIEF_PREVIEW_TABS } from '../../data/landingDemoData';

export function BriefPreview() {
  const [activeKey, setActiveKey] = useState<string>(BRIEF_PREVIEW_TABS[0].key);
  const current = BRIEF_PREVIEW_TABS.find((t) => t.key === activeKey) || BRIEF_PREVIEW_TABS[0];

  return (
    <section className="border-b border-[#4B3041] bg-[#170F15] py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-5 sm:px-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E85D87]">
            Interactive Brief Preview • Sample Document
          </p>
          <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-[#FFF0F4] sm:text-3xl">
            From scattered details to a brief everyone understands.
          </h2>
        </div>

        <div className="rounded-2xl border border-[#4B3041] bg-[#291923] shadow-2xl overflow-hidden">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#4B3041] bg-[#20131D] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-[#E85D87]" />
              <div>
                <h3 className="text-sm font-semibold text-[#FFF0F4]">
                  Urban Aura — E-Commerce Storefront Brief
                </h3>
                <p className="text-[11px] text-[#E0C9D2]">Sample Document Preview • v1.0</p>
              </div>
            </div>
            <span className="self-start sm:self-auto rounded-md border border-[#E85D87]/30 bg-[#E85D87]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#E85D87]">
              Sample Draft
            </span>
          </div>

          <div className="flex gap-1 overflow-x-auto border-b border-[#4B3041] bg-[#20131D]/60 px-6 py-2">
            {BRIEF_PREVIEW_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveKey(tab.key)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeKey === tab.key
                    ? 'bg-[#E85D87] text-[#FFF0F4]'
                    : 'text-[#E0C9D2] hover:bg-[#20131D] hover:text-[#FFF0F4]'
                }`}
              >
                {tab.key}
              </button>
            ))}
          </div>

          <div className="p-6 sm:p-8 space-y-3 min-h-[180px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-base font-semibold text-[#FFF0F4]">{current.heading}</h4>
              <span className="text-[11px] font-mono text-[#E85D87]">{current.meta}</span>
            </div>
            <p className="text-sm leading-relaxed text-[#E0C9D2]">{current.body}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
