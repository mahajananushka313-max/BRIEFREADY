import { AlertTriangle, Check, FileText } from 'lucide-react';

const READYCHECK_BREAKDOWN = [
  { label: 'Audience', score: '20 / 20', tone: 'text-emerald-400' },
  { label: 'Success metric', score: '20 / 20', tone: 'text-emerald-400' },
  { label: 'Deadline', score: '20 / 20', tone: 'text-emerald-400' },
  { label: 'Constraints', score: '10 / 20', tone: 'text-amber-400' },
  { label: 'Owner', score: '0 / 20', tone: 'text-rose-400' },
];

export function PromisesSection() {
  return (
    <section
      id="features"
      className="flex w-full flex-col items-center border-t border-[#4B3041] bg-[#20131D] px-12 py-24 max-sm:px-4 max-sm:py-14"
    >
      <div className="flex w-full max-w-[1200px] flex-col items-start gap-16 max-sm:gap-10">
        {/* Section header */}
        <div className="flex w-full items-end justify-between gap-8 max-md:flex-col max-md:items-start max-md:gap-3">
          <h2 className="max-w-[560px] font-display text-[44px] font-semibold leading-[50px] tracking-[-0.02em] text-[#FFF0F4] max-sm:text-[30px] max-sm:leading-[34px]">
            Three promises we keep on every brief
          </h2>
          <p className="max-w-[380px] font-landing-body text-[16px] leading-[24px] text-[#E0C9D2]">
            These are built into the product, so you never have to remember to
            check them yourself.
          </p>
        </div>

        {/* 01 — EvidenceTrace */}
        <div className="flex w-full items-start gap-16 border-t border-[#4B3041] pt-12 max-md:flex-col max-md:gap-6 max-sm:pt-8">
          <div className="flex w-[38%] flex-none flex-col items-start gap-4 max-md:w-full">
            <span className="font-display text-[56px] font-bold leading-[56px] tracking-[-0.03em] text-[#E85D87] max-sm:text-[40px] max-sm:leading-[40px]">
              01
            </span>
            <h3 className="w-full font-display text-[30px] font-semibold leading-[36px] tracking-[-0.01em] text-[#FFF0F4] max-sm:text-[24px] max-sm:leading-[28px]">
              EvidenceTrace
            </h3>
            <p className="w-full font-landing-body text-[16px] leading-[24px] text-[#E0C9D2]">
              Every insight links back to the exact line in your source
              material. Click any statement and see the note, transcript or doc
              it came from.
            </p>
            <div className="flex items-center gap-2 pt-2">
              <Check className="h-4 w-4 text-[#E85D87]" />
              <span className="font-landing-body text-[13px] font-medium text-[#C4AAB7]">
                Sourced claims only
              </span>
            </div>
          </div>

          <div className="flex w-full grow basis-0 flex-col items-start rounded-xl border border-[#4B3041] bg-[#170F15]">
            <div className="flex w-full items-center justify-between gap-3 border-b border-[#4B3041] px-5 py-3">
              <span className="font-landing-body text-[14px] font-semibold text-[#FFF0F4]">
                Reach 60% activation by end of Q2
              </span>
              <span className="font-landing-body text-[12px] font-medium text-emerald-400 shrink-0">
                Confirmed
              </span>
            </div>
            <div className="flex w-full flex-col items-start gap-3 px-5 py-5">
              <div className="flex w-full items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-[#C4AAB7]" />
                <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                  kickoff-call.txt
                </span>
                <span className="font-mono text-[12px] leading-[16px] text-[#E85D87]">
                  chars 27-107
                </span>
              </div>
              <p className="w-full rounded-lg border-l-2 border-[#E85D87] bg-[#20131D] px-4 py-3 font-mono text-[13px] leading-[22px] text-[#FFF0F4]">
                “New users drop off before connecting their bank. Goal is 60%
                activation by end of Q2.”
              </p>
              <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                Quoted by Dana Ruiz, Northwind, on Tue 14 Jan
              </span>
            </div>
          </div>
        </div>

        {/* 02 — ScopeGuard */}
        <div className="flex w-full items-start gap-16 border-t border-[#4B3041] pt-12 max-md:flex-col-reverse max-md:gap-6 max-sm:pt-8">
          <div className="flex w-full grow basis-0 flex-col items-start rounded-xl border border-[#4B3041] bg-[#170F15]">
            <div className="flex w-full items-start gap-3 border-b border-[#4B3041] px-5 py-4">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="flex grow basis-0 flex-col items-start gap-1">
                <span className="font-landing-body text-[14px] font-semibold text-[#FFF0F4]">
                  Missing support SLA
                </span>
                <span className="font-landing-body text-[14px] leading-[22px] text-[#E0C9D2]">
                  The brief says support will be looped in, but no response time
                  is defined. Without one, rollout scope can grow without anyone
                  noticing.
                </span>
              </div>
            </div>
            <div className="flex w-full items-center justify-between gap-3 px-5 py-3 max-sm:flex-col max-sm:items-start">
              <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                Referenced in 1 source, defined in 0
              </span>
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-[#4B3041] px-2.5 py-1 font-landing-body text-[12px] font-medium text-[#E0C9D2]">
                  Ask client
                </span>
                <span className="rounded-md bg-[#E85D87] px-2.5 py-1 font-landing-body text-[12px] font-semibold text-[#170F15]">
                  Add SLA
                </span>
              </div>
            </div>
          </div>

          <div className="flex w-[44%] flex-none flex-col items-start gap-4 max-md:w-full">
            <span className="font-display text-[56px] font-bold leading-[56px] tracking-[-0.03em] text-[#E85D87] max-sm:text-[40px] max-sm:leading-[40px]">
              02
            </span>
            <h3 className="w-full font-display text-[30px] font-semibold leading-[36px] tracking-[-0.01em] text-[#FFF0F4] max-sm:text-[24px] max-sm:leading-[28px]">
              ScopeGuard
            </h3>
            <p className="w-full font-landing-body text-[16px] leading-[24px] text-[#E0C9D2]">
              We flag goals that drift, requirements that contradict each
              other, and the nice-to-haves quietly turning into must-haves.
            </p>
            <div className="flex items-center gap-2 pt-2">
              <Check className="h-4 w-4 text-[#E85D87]" />
              <span className="font-landing-body text-[13px] font-medium text-[#C4AAB7]">
                Scope changes surfaced early
              </span>
            </div>
          </div>
        </div>

        {/* 03 — ReadyCheck */}
        <div className="flex w-full items-start gap-16 border-t border-[#4B3041] pt-12 max-md:flex-col max-md:gap-6 max-sm:pt-8">
          <div className="flex w-[32%] flex-none flex-col items-start gap-4 max-md:w-full">
            <span className="font-display text-[56px] font-bold leading-[56px] tracking-[-0.03em] text-[#E85D87] max-sm:text-[40px] max-sm:leading-[40px]">
              03
            </span>
            <h3 className="w-full font-display text-[30px] font-semibold leading-[36px] tracking-[-0.01em] text-[#FFF0F4] max-sm:text-[24px] max-sm:leading-[28px]">
              ReadyCheck
            </h3>
            <p className="w-full font-landing-body text-[16px] leading-[24px] text-[#E0C9D2]">
              Before you share, we run the brief against a checklist: audience,
              success metric, constraints, owner and deadline. Gaps are shown
              plainly.
            </p>
            <div className="flex items-center gap-2 pt-2">
              <Check className="h-4 w-4 text-[#E85D87]" />
              <span className="font-landing-body text-[13px] font-medium text-[#C4AAB7]">
                Shareable with confidence
              </span>
            </div>
          </div>

          <div className="flex w-full grow basis-0 items-stretch rounded-xl border border-[#4B3041] bg-[#170F15] max-sm:flex-col">
            <div className="flex w-56 flex-none flex-col items-start justify-center gap-3 self-stretch border-r border-[#4B3041] px-6 py-6 max-sm:w-full max-sm:border-r-0 max-sm:border-b">
              <div className="flex items-end gap-1">
                <span className="font-display text-[64px] font-semibold leading-[64px] tracking-[-0.03em] text-[#FFF0F4]">
                  70
                </span>
                <span className="pb-2 font-landing-body text-[20px] font-medium leading-[24px] text-[#C4AAB7]">
                  /100
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-sm bg-[#4B3041]">
                <div className="h-full w-[70%] bg-[#E85D87]" />
              </div>
              <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                2 gaps before sharing
              </span>
            </div>

            <div className="flex grow basis-0 flex-col items-start self-stretch px-6 py-4">
              {READYCHECK_BREAKDOWN.map((row, idx) => (
                <div
                  key={row.label}
                  className={`flex w-full items-center justify-between py-3 ${
                    idx < READYCHECK_BREAKDOWN.length - 1
                      ? 'border-b border-[#4B3041]'
                      : ''
                  }`}
                >
                  <span className="font-landing-body text-[14px] text-[#FFF0F4]">
                    {row.label}
                  </span>
                  <span className={`font-landing-body text-[13px] font-medium ${row.tone}`}>
                    {row.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
