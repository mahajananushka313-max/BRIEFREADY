import { ArrowRight, Sparkles } from 'lucide-react';
import { type MouseEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { HeroBackgroundChaosToClarity } from './HeroBackgroundChaosToClarity';

export function HeroSection() {
  const { startDemoSession } = useAuth();
  const navigate = useNavigate();
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [glow, setGlow] = useState({ x: 50, y: 40 });

  const handleDemo = async () => {
    setDemoLoading(true);
    setDemoError(null);
    try {
      const projectId = await startDemoSession();
      navigate(`/projects/${projectId}`);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setDemoLoading(false);
    }
  };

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
      className="relative overflow-hidden border-b border-[#4B3041] bg-[#170F15] min-h-[540px] flex items-center"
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
        <div className="rounded-2xl bg-[#170F15]/65 px-6 py-8 backdrop-blur-[2px] space-y-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E85D87]">
            AI REQUIREMENT INTELLIGENCE
          </p>

          <h1 className="font-display text-4xl font-bold tracking-[-0.035em] text-[#FFF0F4] sm:text-5xl lg:text-6xl leading-[1.04]">
            Your ideas are a little messy.
            <br />
            <span className="text-[#E85D87]">That’s okay.</span>
          </h1>

          <p className="mx-auto max-w-xl text-sm sm:text-base text-[#E0C9D2] leading-relaxed">
            We’ll turn the chaos into a clear direction.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/dashboard"
              className="font-display inline-flex items-center gap-2 rounded-lg bg-[#E85D87] px-5 py-2.5 text-sm font-semibold tracking-tight text-[#FFF0F4] hover:bg-[#E85D87] hover:text-[#170F15] transition-colors"
            >
              Explore BriefReady
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              disabled={demoLoading}
              onClick={() => void handleDemo()}
              className="font-display inline-flex items-center gap-2 rounded-lg border border-[#E85D87]/50 bg-[#291923] px-5 py-2.5 text-sm font-semibold tracking-tight text-[#FF7FA8] hover:bg-[#382131] disabled:opacity-50 transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              {demoLoading ? 'Starting Demo...' : 'Explore Live Demo'}
            </button>
            {demoError && <p className="w-full text-xs text-rose-300">{demoError}</p>}
            <a
              href="#workflow"
              className="font-display inline-flex items-center gap-2 rounded-lg border border-[#4B3041] bg-[#291923] px-5 py-2.5 text-sm font-semibold tracking-tight text-[#FFF0F4] hover:bg-[#20131D] transition-colors"
            >
              See how it works
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
