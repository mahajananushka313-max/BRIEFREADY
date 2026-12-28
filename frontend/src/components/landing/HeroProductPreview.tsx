import {
  Check,
  CheckCircle2,
  CircleSlash,
  FolderOpen,
  HelpCircle,
  Mic,
  X,
} from 'lucide-react';

const CONFIRMED_ITEMS = [
  { text: 'Reach 60% activation by end of Q2', offset: 'chars 27-107', highlighted: true },
  { text: 'Ship before June pricing change', offset: 'chars 161-203', highlighted: false },
  { text: 'Include support team in rollout', offset: 'chars 204-241', highlighted: false },
];

const MISSING_ITEMS = ['Support SLA', 'Budget', 'Owner', 'Target audience'];

const READYCHECK_ITEMS = [
  { label: 'Goal and metric', met: true },
  { label: 'Deadline', met: true },
  { label: 'Owner', met: false },
  { label: 'Support SLA', met: false },
];

export function HeroProductPreview() {
  return (
    <section
      aria-label="BriefReady workspace preview"
      className="mx-auto flex w-full max-w-[1200px] flex-col items-start px-12 pb-24 max-sm:px-4 max-sm:pb-14"
    >
      <div className="flex w-full flex-col items-start overflow-hidden rounded-xl border border-[#4B3041] bg-[#20131D]">
        {/* Top bar */}
        <div className="flex w-full items-center justify-between gap-4 border-b border-[#4B3041] px-5 py-3 max-sm:px-4">
          <div className="flex items-center gap-3">
            <FolderOpen className="h-4 w-4 text-[#C4AAB7]" />
            <span className="font-landing-body text-[14px] font-semibold text-[#FFF0F4]">
              Northwind onboarding revamp
            </span>
            <span className="font-landing-body text-[12px] text-[#C4AAB7] max-sm:hidden">
              Sample brief · 3 sources
            </span>
          </div>
          <span className="rounded-md border border-[#4B3041] px-2.5 py-1 font-landing-body text-[12px] font-medium text-[#E0C9D2]">
            Example preview
          </span>
        </div>

        {/* Three-column transformation: Client Notes -> Requirements -> ReadyCheck */}
        <div className="flex w-full items-stretch max-md:flex-col">
          {/* Column A: Client Notes */}
          <div className="flex w-[34%] flex-none flex-col items-start gap-4 self-stretch border-r border-[#4B3041] px-6 py-6 max-md:w-full max-md:border-r-0 max-md:border-b max-sm:px-4 max-sm:py-5">
            <div className="flex w-full items-center justify-between">
              <span className="font-landing-body text-[12px] font-semibold text-[#E0C9D2]">
                Client notes
              </span>
              <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                kickoff-call.txt
              </span>
            </div>

            <div className="flex w-full flex-col items-start gap-3 rounded-lg border border-[#4B3041] bg-[#170F15] px-4 py-4">
              <p className="w-full font-mono text-[12px] leading-[20px] text-[#C4AAB7]">
                Call w/ Dana (Northwind), Tue.
              </p>
              <p className="w-full rounded border-l-2 border-[#E85D87] bg-[#291923] px-2 py-1 font-mono text-[12px] leading-[20px] text-[#FFF0F4]">
                New users drop off before connecting their bank. Goal is 60%
                activation by end of Q2.
              </p>
              <p className="w-full font-mono text-[12px] leading-[20px] text-[#C4AAB7]">
                Mobile first? Dana said maybe, Raj said web.
              </p>
              <p className="w-full font-mono text-[12px] leading-[20px] text-[#C4AAB7]">
                Launch before the June pricing change. Support team needs to be
                looped in.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Mic className="h-3.5 w-3.5 text-[#C4AAB7]" />
              <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                + voice memo, 2:14
              </span>
            </div>
          </div>

          {/* Column B: Structured Requirements */}
          <div className="flex grow basis-0 flex-col items-start gap-5 self-stretch px-6 py-6 max-sm:px-4 max-sm:py-5">
            <div className="flex w-full items-center justify-between">
              <span className="font-landing-body text-[12px] font-semibold text-[#E0C9D2]">
                Requirements
              </span>
              <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                8 found
              </span>
            </div>

            {/* Confirmed */}
            <div className="flex w-full flex-col items-start gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span className="font-landing-body text-[12px] font-semibold text-emerald-400">
                  Confirmed
                </span>
                <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                  3
                </span>
              </div>
              {CONFIRMED_ITEMS.map((item, idx) => (
                <div
                  key={item.text}
                  className={`flex w-full items-center justify-between gap-3 py-2 ${
                    idx < CONFIRMED_ITEMS.length - 1 ? 'border-b border-[#4B3041]' : ''
                  }`}
                >
                  <span className="font-landing-body text-[14px] text-[#FFF0F4]">
                    {item.text}
                  </span>
                  <span
                    className={`font-mono text-[12px] leading-[16px] shrink-0 ${
                      item.highlighted ? 'text-[#E85D87]' : 'text-[#C4AAB7]'
                    }`}
                  >
                    {item.offset}
                  </span>
                </div>
              ))}
            </div>

            {/* Unclear */}
            <div className="flex w-full flex-col items-start gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
                <span className="font-landing-body text-[12px] font-semibold text-amber-400">
                  Unclear
                </span>
                <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                  1
                </span>
              </div>
              <div className="flex w-full items-center justify-between gap-3 py-2">
                <span className="font-landing-body text-[14px] text-[#FFF0F4]">
                  Platform: mobile or web first
                </span>
                <span className="font-landing-body text-[12px] text-[#C4AAB7] shrink-0">
                  2 sources disagree
                </span>
              </div>
            </div>

            {/* Missing */}
            <div className="flex w-full flex-col items-start gap-2">
              <div className="flex items-center gap-2">
                <CircleSlash className="h-3.5 w-3.5 text-rose-400" />
                <span className="font-landing-body text-[12px] font-semibold text-rose-400">
                  Missing
                </span>
                <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                  4
                </span>
              </div>
              <div className="flex w-full flex-wrap items-center gap-2">
                {MISSING_ITEMS.map((label) => (
                  <span
                    key={label}
                    className="rounded-md border border-[#4B3041] px-2.5 py-1 font-landing-body text-[12px] text-[#E0C9D2]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Column C: ReadyCheck Score */}
          <div className="flex w-64 flex-none flex-col items-start gap-5 self-stretch border-l border-[#4B3041] bg-[#291923] px-6 py-6 max-md:w-full max-md:border-l-0 max-md:border-t max-sm:px-4 max-sm:py-5">
            <span className="font-landing-body text-[12px] font-semibold text-[#E0C9D2]">
              ReadyCheck
            </span>

            <div className="flex items-end gap-1">
              <span className="font-display text-[56px] font-semibold leading-[56px] tracking-[-0.03em] text-[#FFF0F4]">
                70
              </span>
              <span className="pb-1 font-landing-body text-[18px] font-medium leading-[22px] text-[#C4AAB7]">
                /100
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-sm bg-[#4B3041]">
              <div className="h-full w-[70%] bg-[#E85D87]" />
            </div>

            <span className="font-landing-body text-[12px] text-[#C4AAB7]">
              Not ready to share yet · 2 gaps remain
            </span>

            <div className="flex w-full flex-col items-start gap-2 border-t border-[#4B3041] pt-4">
              {READYCHECK_ITEMS.map((item) => (
                <div
                  key={item.label}
                  className="flex w-full items-center justify-between"
                >
                  <span className="font-landing-body text-[12px] text-[#E0C9D2]">
                    {item.label}
                  </span>
                  {item.met ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <X className="h-3.5 w-3.5 text-rose-400" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
