import { TvMinimalPlay } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function HeroSection() {
  const { startDemoSession } = useAuth();
  const navigate = useNavigate();
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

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

  return (
    <section
      id="hero"
      className="mx-auto flex w-full max-w-[1200px] flex-col items-start gap-12 px-12 pt-28 pb-16 max-sm:gap-8 max-sm:px-4 max-sm:pt-12 max-sm:pb-10"
    >
      <span className="w-full font-landing-body text-[15px] font-medium text-[#E85D87]">
        For founders, strategists and product teams
      </span>

      <div className="flex w-full flex-col items-start gap-6">
        <h1 className="w-full max-w-[960px] font-display text-[68px] font-bold leading-[74px] tracking-[-0.03em] text-[#FFF0F4] max-sm:text-[38px] max-sm:leading-[42px]">
          Your ideas are a little messy. That&apos;s okay.
        </h1>
        <h2 className="w-full max-w-[960px] font-display text-[68px] font-bold leading-[74px] tracking-[-0.03em] text-[#C4AAB7] max-sm:text-[38px] max-sm:leading-[42px]">
          We&apos;ll turn the chaos into a clear direction.
        </h2>
      </div>

      <div className="flex w-full items-end justify-between gap-12 border-t border-[#4B3041] pt-8 max-sm:flex-col max-sm:items-start max-sm:justify-start max-sm:gap-6">
        <p className="max-w-[520px] font-landing-body text-[18px] leading-[28px] text-[#E0C9D2] max-sm:text-[16px] max-sm:leading-[24px]">
          Drop in your notes, voice memos and half-finished docs. BriefReady
          pulls out what matters, shows you where every claim came from, and
          hands back a brief your team can act on.
        </p>

        <div className="flex flex-col items-end gap-2 max-sm:w-full max-sm:items-start">
          <div className="flex items-center gap-3 max-sm:w-full max-sm:flex-col">
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center rounded-md bg-[#E85D87] px-5 py-3 font-landing-body text-[15px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors max-sm:w-full"
            >
              Explore BriefReady
            </Link>
            <button
              type="button"
              onClick={handleDemo}
              disabled={demoLoading}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#4B3041] bg-[#20131D] px-5 py-3 font-landing-body text-[15px] font-semibold text-[#FFF0F4] hover:bg-[#291923] disabled:opacity-60 transition-colors max-sm:w-full"
            >
              <TvMinimalPlay className="h-4 w-4 text-[#E0C9D2]" />
              {demoLoading ? 'Starting Demo...' : 'Explore Live Demo'}
            </button>
          </div>
          {demoError && (
            <p role="alert" className="font-landing-body text-[13px] text-[#FF7FA8]">
              {demoError}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
