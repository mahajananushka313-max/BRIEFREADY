import { ChevronRight } from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    num: 1,
    title: 'Collect',
    desc: 'Gather conversations, documents, voice notes, and project context.',
  },
  {
    num: 2,
    title: 'Untangle',
    desc: 'Separate confirmed requirements from unclear assumptions and missing information.',
  },
  {
    num: 3,
    title: 'Trace',
    desc: 'Connect requirements to their original source evidence using EvidenceTrace.',
  },
  {
    num: 4,
    title: 'Focus',
    desc: 'Identify scope gaps and readiness issues using ScopeGuard and ReadyCheck.',
  },
  {
    num: 5,
    title: 'Share',
    desc: 'Turn the structured brief into something clients and freelancers can review and agree on.',
  },
];

export function WorkflowTimeline() {
  return (
    <section
      id="workflow"
      className="flex w-full flex-col items-center border-t border-[#4B3041] bg-[#170F15] px-12 py-24 max-sm:px-4 max-sm:py-14"
    >
      <div className="flex w-full max-w-[1200px] items-start gap-16 max-md:flex-col max-md:gap-10">
        {/* Left column */}
        <div className="flex w-80 flex-none flex-col items-start gap-4 max-md:w-full">
          <span className="font-landing-body text-[12px] font-semibold uppercase tracking-[0.14em] text-[#E85D87]">
            WORKFLOW
          </span>
          <h2 className="w-full font-display text-[44px] font-semibold leading-[50px] tracking-[-0.02em] text-[#FFF0F4] max-sm:text-[30px] max-sm:leading-[34px]">
            From scattered notes to a brief in five steps
          </h2>
          <p className="w-full font-landing-body text-[16px] leading-[24px] text-[#E0C9D2]">
            Bring your conversations and project documents together, clarify
            what&apos;s missing, and build a brief everyone can work from.
          </p>
          <a
            href="#features"
            className="inline-flex items-center gap-1 pt-2 font-landing-body text-[15px] font-medium text-[#E85D87] hover:text-[#FF7FA8] transition-colors"
          >
            See how it works
            <ChevronRight className="h-4 w-4" />
          </a>
        </div>

        {/* Right column: vertical numbered timeline */}
        <div className="flex w-full grow basis-0 flex-col items-start">
          {WORKFLOW_STEPS.map((step, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === WORKFLOW_STEPS.length - 1;
            return (
              <div key={step.num} className="flex w-full items-stretch gap-6">
                <div className="flex flex-col items-center self-stretch">
                  <div
                    className={`flex h-10 w-10 flex-none items-center justify-center rounded-full ${
                      isFirst
                        ? 'bg-[#E85D87] text-[#170F15]'
                        : 'border border-[#E85D87] bg-[#170F15] text-[#E85D87]'
                    }`}
                  >
                    <span className="font-display text-[16px] font-bold leading-[20px]">
                      {step.num}
                    </span>
                  </div>
                  {!isLast && <div className="min-h-[24px] w-px grow bg-[#4B3041]" />}
                </div>

                <div
                  className={`flex grow basis-0 flex-col items-start gap-2 pt-2 ${
                    isLast ? '' : 'pb-10'
                  }`}
                >
                  <h3 className="w-full font-display text-[22px] font-semibold leading-[28px] text-[#FFF0F4]">
                    {step.title}
                  </h3>
                  <p className="w-full font-landing-body text-[16px] leading-[24px] text-[#E0C9D2]">
                    {step.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
