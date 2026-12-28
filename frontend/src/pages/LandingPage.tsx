import { Link } from 'react-router-dom';
import { HeroProductPreview } from '../components/landing/HeroProductPreview';
import { HeroSection } from '../components/landing/HeroSection';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { PromisesSection } from '../components/landing/PromisesSection';
import { WorkflowTimeline } from '../components/landing/WorkflowTimeline';

export function LandingPage() {
  return (
    <div className="font-landing-body min-h-screen bg-[#170F15] text-[#FFF0F4] selection:bg-[#E85D87]/30">
      <LandingNavbar />
      <main>
        <HeroSection />
        <HeroProductPreview />
        <PromisesSection />
        <WorkflowTimeline />

        {/* Final CTA */}
        <section className="flex w-full flex-col items-center border-t border-[#4B3041] bg-[#20131D] px-12 py-20 max-sm:px-4 max-sm:py-12">
          <div className="flex w-full max-w-[1200px] items-center justify-between gap-8 max-md:flex-col max-md:items-start">
            <h2 className="max-w-[640px] font-display text-[40px] font-semibold leading-[46px] tracking-[-0.02em] text-[#FFF0F4] max-sm:text-[28px] max-sm:leading-[32px]">
              Bring the mess. Leave with a plan your team agrees on.
            </h2>
            <div className="flex items-center gap-3 max-sm:w-full max-sm:flex-col">
              <Link
                to="/projects"
                className="inline-flex items-center justify-center rounded-md bg-[#E85D87] px-5 py-3 font-landing-body text-[15px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors max-sm:w-full"
              >
                Explore BriefReady
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center rounded-md border border-[#4B3041] bg-[#20131D] px-5 py-3 font-landing-body text-[15px] font-semibold text-[#FFF0F4] hover:bg-[#291923] transition-colors max-sm:w-full"
              >
                Open Workspace
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="flex w-full flex-col items-center border-t border-[#4B3041] bg-[#170F15] px-12 py-10 max-sm:px-4">
        <div className="flex w-full max-w-[1200px] items-center justify-between gap-6 max-md:flex-col max-md:items-start">
          <div className="flex items-center gap-3 max-sm:flex-col max-sm:items-start max-sm:gap-1">
            <span className="font-display text-[18px] font-bold leading-[22px] text-[#FFF0F4]">
              BriefReady
            </span>
            <span className="font-landing-body text-[13px] text-[#C4AAB7]">
              © 2026 BriefReady, Inc.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6 font-landing-body text-[14px] text-[#E0C9D2]">
            <a href="#workflow" className="hover:text-[#FFF0F4] transition-colors">
              How It Works
            </a>
            <a href="#features" className="hover:text-[#FFF0F4] transition-colors">
              Features
            </a>
            <Link to="/dashboard" className="hover:text-[#FFF0F4] transition-colors">
              Workspace
            </Link>
            <Link to="/projects" className="hover:text-[#FFF0F4] transition-colors">
              Projects
            </Link>
            <Link to="/projects/new" className="hover:text-[#FFF0F4] transition-colors">
              New Project
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
