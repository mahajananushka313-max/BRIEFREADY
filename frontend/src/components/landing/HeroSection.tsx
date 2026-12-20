import { ArrowRight } from 'lucide-react';
import { type MouseEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeroBackgroundChaosToClarity } from './HeroBackgroundChaosToClarity';

export function HeroSection() {
  const [glow, setGlow] = useState({ x: 50, y: 40 });

  function handleMouseMove(e: MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setGlow({ x, y });
  }

  return (
    <section
      id="hero"
      onMouseMove={handleMouseMove}
      className="relative overflow-hidden border-b border-white/[0.09] bg-[#0D0E12] min-h-[540px] flex items-center"
    >
      {/* Layer 1: Ambient cursor-responsive lavender glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40 transition-opacity duration-300"
        style={{
          background: `radial-gradient(650px circle at ${glow.x}% ${glow.y}%, rgba(139, 92, 246, 0.14), transparent 60%)`,
        }}
      />

      {/* Layer 2: Full-hero Chaos-to-Clarity background animation */}
      <HeroBackgroundChaosToClarity />

      {/* Layer 3: Foreground Hero Content */}
      <div className="relative z-10 mx-auto max-w-3xl px-5 py-24 text-center sm:px-8 sm:py-32">
        <div className="rounded-2xl bg-[#0D0E12]/65 px-6 py-8 backdrop-blur-[2px] space-y-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A78BFA]">
            AI REQUIREMENT INTELLIGENCE
          </p>

          <h1 className="font-display text-4xl font-bold tracking-[-0.035em] text-[#F4F1FA] sm:text-5xl lg:text-6xl leading-[1.04]">
            Your ideas are a little messy.
            <br />
            <span className="text-[#A78BFA]">That’s okay.</span>
          </h1>

          <p className="mx-auto max-w-xl text-sm sm:text-base text-[#A4A2AF] leading-relaxed">
            We’ll turn the chaos into a clear direction.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/dashboard"
              className="font-display inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-5 py-2.5 text-sm font-semibold tracking-tight text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] transition-colors"
            >
              Explore BriefReady
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#workflow"
              className="font-display inline-flex items-center gap-2 rounded-lg border border-white/[0.09] bg-[#191B24] px-5 py-2.5 text-sm font-semibold tracking-tight text-[#F4F1FA] hover:bg-[#20222D] transition-colors"
            >
              See how it works
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
