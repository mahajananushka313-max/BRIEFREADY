import { CheckCircle2, FileText, HelpCircle, Link2, MessageSquare, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

const STEPS = [
  {
    id: 1,
    label: '1. Raw Client Input',
    title: 'Unstructured client messages enter BriefReady',
    icon: MessageSquare,
    previewTitle: 'client_thread.txt (Illustrative Sample)',
    content: (
      <div className="space-y-2.5 font-mono text-xs text-slate-300">
        <p className="rounded-lg border border-slate-800 bg-[#0b0d11] p-3">
          “Hey team — we need the new client portal live by Q3. Users must sign in with SSO, and
          account managers need to export PDF project briefs.”
        </p>
        <p className="rounded-lg border border-slate-800 bg-[#0b0d11] p-3 text-slate-400">
          “Also, we haven’t finalized the uptime SLA yet—let’s discuss that next week.”
        </p>
      </div>
    ),
  },
  {
    id: 2,
    label: '2. Requirement Extraction',
    title: 'AI extracts and classifies structured requirements',
    icon: Sparkles,
    previewTitle: 'Extracted Requirements (Illustrative Sample)',
    content: (
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs">
          <span className="font-medium text-slate-100">SSO Authentication</span>
          <span className="text-emerald-300">Confirmed • 95%</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs">
          <span className="font-medium text-slate-100">PDF Brief Export</span>
          <span className="text-emerald-300">Confirmed • 92%</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs">
          <span className="font-medium text-slate-100">Target Uptime SLA</span>
          <span className="text-rose-300">Information Gap</span>
        </div>
      </div>
    ),
  },
  {
    id: 3,
    label: '3. Clarification Intelligence',
    title: 'Missing information & prioritized questions are surfaced',
    icon: HelpCircle,
    previewTitle: 'Clarification Centre (Illustrative Sample)',
    content: (
      <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-amber-200">High Priority Question</span>
          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-300">Open</span>
        </div>
        <p className="text-slate-200">
          What is the target uptime SLA and latency benchmark for the client portal?
        </p>
        <p className="text-[11px] text-slate-400">
          Impact: Infrastructure sizing and hosting architecture.
        </p>
      </div>
    ),
  },
  {
    id: 4,
    label: '4. Verified Evidence',
    title: 'Every confirmed requirement links to exact source offsets',
    icon: Link2,
    previewTitle: 'Evidence Viewer (Illustrative Sample)',
    content: (
      <div className="rounded-lg border border-slate-800 bg-[#0b0d11] p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between text-slate-400">
          <span>client_thread.txt</span>
          <span>Offsets 48–75</span>
        </div>
        <blockquote className="border-l-2 border-violet-500 pl-3 text-violet-200">
          “Users must sign in with SSO”
        </blockquote>
        <p className="text-[11px] text-slate-500">
          Zero fabricated quotes — verified against original extracted text.
        </p>
      </div>
    ),
  },
  {
    id: 5,
    label: '5. Structured Brief',
    title: 'An export-ready professional project brief emerges',
    icon: FileText,
    previewTitle: 'Project Brief v1 (Illustrative Sample)',
    content: (
      <div className="rounded-lg border border-violet-500/25 bg-[#0b0d11] p-3.5 font-mono text-xs text-slate-200 space-y-1.5">
        <p className="text-violet-300 font-semibold"># Client Portal Redesign — Brief v1</p>
        <p className="text-slate-400">## Confirmed Scope: SSO Login, PDF Brief Export</p>
        <p className="text-slate-400">## Open Clarifications: Target Uptime SLA</p>
        <div className="pt-1 flex items-center gap-1.5 text-emerald-300 font-sans text-[11px]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Ready for stakeholder sign-off & PDF export
        </div>
      </div>
    ),
  },
];

export function TransformationDemo() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % STEPS.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [paused]);

  const current = STEPS[activeIndex];
  const Icon = current.icon;

  return (
    <div
      className="rounded-2xl border border-slate-800/90 bg-[#12151c] p-5 sm:p-7 shadow-2xl"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800/80">
        <span className="text-xs font-medium text-violet-300">
          Signature Workflow • Illustrative Sample
        </span>
        <div className="flex gap-1.5">
          {STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveIndex(idx);
                setPaused(true);
              }}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                idx === activeIndex
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              {s.id}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-5 items-center">
        <div className="lg:col-span-2 space-y-2">
          {STEPS.map((s, idx) => {
            const StepIcon = s.icon;
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setPaused(true);
                }}
                className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                  isCurrent
                    ? 'bg-violet-500/15 text-violet-200 border border-violet-500/30'
                    : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                }`}
              >
                <StepIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="font-medium">{s.label}</span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-3 rounded-xl border border-slate-800 bg-[#161a22] p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
            <Icon className="h-4 w-4 text-violet-300" />
            <span>{current.title}</span>
          </div>
          <p className="text-[11px] text-slate-500">{current.previewTitle}</p>
          {current.content}
        </div>
      </div>
    </div>
  );
}
