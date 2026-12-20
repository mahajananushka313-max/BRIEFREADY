import { CheckCircle2, Loader2, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  SIMULATOR_RESULTS,
  SIMULATOR_SAMPLE_INPUT,
  SIMULATOR_STAGES,
} from '../../data/landingDemoData';

type BriefTab = keyof typeof SIMULATOR_RESULTS.briefTabs;

export function InteractiveDemo() {
  const [phase, setPhase] = useState<'idle' | 'running' | 'completed'>('idle');
  const [currentStage, setCurrentStage] = useState(0);
  const [briefTab, setBriefTab] = useState<BriefTab>('Overview');

  useEffect(() => {
    if (phase !== 'running') return;
    if (currentStage >= SIMULATOR_STAGES.length) {
      setPhase('completed');
      return;
    }
    const timer = setTimeout(() => {
      setCurrentStage((s) => s + 1);
    }, 450);
    return () => clearTimeout(timer);
  }, [phase, currentStage]);

  function handleAnalyse() {
    setCurrentStage(0);
    setPhase('running');
  }

  function handleReset() {
    setPhase('idle');
    setCurrentStage(0);
  }

  return (
    <section id="simulator" className="border-b border-white/[0.09] bg-[#13151C] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A78BFA]">
              Interactive Simulator • Sample Demonstration
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold tracking-[-0.025em] text-[#F4F1FA] sm:text-3xl">
              Conversation-to-Brief Simulator
            </h2>
          </div>
          {phase !== 'idle' && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-white/[0.09] bg-[#191B24] px-3 py-1.5 text-xs font-medium text-[#A4A2AF] hover:text-[#F4F1FA]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Panel — Client Conversation */}
          <div className="lg:col-span-4 rounded-xl border border-white/[0.09] bg-[#191B24] p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F4F1FA]">Client Conversation</span>
                <span className="rounded bg-[#20222D] px-2 py-0.5 text-[10px] text-[#A4A2AF]">
                  Urban Aura Sample
                </span>
              </div>
              <div className="rounded-lg border border-white/[0.07] bg-[#0D0E12] p-3.5 text-xs leading-relaxed text-[#A4A2AF]">
                “{SIMULATOR_SAMPLE_INPUT}”
              </div>
            </div>

            <button
              type="button"
              onClick={handleAnalyse}
              disabled={phase === 'running'}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] disabled:opacity-50 transition-colors"
            >
              {phase === 'running' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Analysing...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Analyse Conversation
                </>
              )}
            </button>
          </div>

          {/* Middle Panel — Analysis Process */}
          <div className="lg:col-span-3 rounded-xl border border-white/[0.09] bg-[#191B24] p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A4A2AF]">
              Analysis Process
            </h3>
            <div className="space-y-2.5">
              {SIMULATOR_STAGES.map((stage, idx) => {
                const done = phase === 'completed' || (phase === 'running' && currentStage > idx);
                const active = phase === 'running' && currentStage === idx;
                return (
                  <div
                    key={stage.id}
                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                      done
                        ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
                        : active
                          ? 'border-[#A78BFA]/40 bg-[#A78BFA]/10 text-[#F4F1FA]'
                          : 'border-white/[0.05] bg-[#13151C] text-[#A4A2AF]'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : active ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#A78BFA]" />
                    ) : (
                      <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-700" />
                    )}
                    <span>{stage.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Panel — Analysis Results */}
          <div className="lg:col-span-5 rounded-xl border border-white/[0.09] bg-[#191B24] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A4A2AF]">
                Analysis Results
              </h3>
              {phase === 'completed' && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#A78BFA]">
                  <Sparkles className="h-3 w-3" />
                  Structured Brief Ready
                </span>
              )}
            </div>

            {phase === 'idle' ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.09] bg-[#13151C] p-6 text-center">
                <p className="text-xs font-medium text-[#F4F1FA]">Ready to analyse</p>
                <p className="mt-1 text-[11px] text-[#A4A2AF]">
                  Click “Analyse Conversation” to watch requirements, clarifications, and a
                  structured brief emerge.
                </p>
              </div>
            ) : phase === 'running' ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-white/[0.07] bg-[#13151C] p-6 text-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#A78BFA]" />
                <p className="mt-2 text-xs text-[#A4A2AF]">
                  Processing stage {Math.min(currentStage + 1, SIMULATOR_STAGES.length)} of{' '}
                  {SIMULATOR_STAGES.length}...
                </p>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                    <p className="font-semibold text-emerald-300 mb-1.5">Confirmed (6)</p>
                    <ul className="space-y-1 text-[11px] text-[#F4F1FA]">
                      {SIMULATOR_RESULTS.confirmed.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                    <p className="font-semibold text-amber-300 mb-1.5">Needs Clarification (5)</p>
                    <ul className="space-y-1 text-[11px] text-[#F4F1FA]">
                      {SIMULATOR_RESULTS.needsClarification.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-lg border border-white/[0.07] bg-[#13151C] p-3">
                  <p className="font-semibold text-[#A78BFA] mb-1.5">Suggested Next Questions</p>
                  <ul className="space-y-1 text-[11px] text-[#A4A2AF]">
                    {SIMULATOR_RESULTS.suggestedQuestions.map((q) => (
                      <li key={q}>? {q}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-white/[0.09] bg-[#0D0E12] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#F4F1FA]">Structured Project Brief</span>
                    <div className="flex gap-1">
                      {(Object.keys(SIMULATOR_RESULTS.briefTabs) as BriefTab[]).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setBriefTab(tab)}
                          className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                            briefTab === tab
                              ? 'bg-[#8B5CF6] text-white'
                              : 'bg-[#191B24] text-[#A4A2AF] hover:text-[#F4F1FA]'
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#A4A2AF]">
                    {SIMULATOR_RESULTS.briefTabs[briefTab]}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
