import { useEffect, useRef, useState } from 'react';
import { WORKFLOW_TIMELINE_STEPS } from '../../data/landingDemoData';

export function WorkflowTimeline() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="workflow"
      ref={sectionRef}
      className="border-b border-[#4B3041] bg-[#20131D] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8 space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E85D87]">
            Workflow
          </p>
          <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-[#FFF0F4] sm:text-3xl">
            Five steps. One clear direction.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          {WORKFLOW_TIMELINE_STEPS.map((step, idx) => (
            <div
              key={step.num}
              style={{ transitionDelay: `${idx * 90}ms` }}
              className={`rounded-xl border p-5 space-y-2 transition-all duration-500 ${
                visible
                  ? 'opacity-100 translate-y-0 border-[#4B3041] bg-[#291923] hover:border-[#E85D87]/40'
                  : 'opacity-80 translate-y-2 border-white/[0.05] bg-[#291923]'
              }`}
            >
              <span className="font-mono text-xs font-semibold text-[#E85D87]">{step.num}</span>
              <h3 className="text-xs font-semibold tracking-wider text-[#FFF0F4]">{step.title}</h3>
              <p className="text-xs text-[#E0C9D2] leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
