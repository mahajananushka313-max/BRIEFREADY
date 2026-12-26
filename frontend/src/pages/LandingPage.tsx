import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BriefPreview } from '../components/landing/BriefPreview';
import { ClarityScore } from '../components/landing/ClarityScore';
import { HeroSection } from '../components/landing/HeroSection';
import { InteractiveDemo } from '../components/landing/InteractiveDemo';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { MissingInformationChallenge } from '../components/landing/MissingInformationChallenge';
import { RequirementSorter } from '../components/landing/RequirementSorter';
import { WorkflowTimeline } from '../components/landing/WorkflowTimeline';

export function LandingPage() {
  return (
    <div className="font-landing-body min-h-screen bg-[#170F15] text-[#FFF0F4] selection:bg-[#E85D87]/30">
      <LandingNavbar />
      <main>
        <HeroSection />
        <InteractiveDemo />
        <RequirementSorter />
        <ClarityScore />
        <BriefPreview />
        <WorkflowTimeline />
        <MissingInformationChallenge />

        {/* Final CTA */}
        <section className="bg-[#20131D] py-20">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-8 space-y-5">
            <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#FFF0F4] sm:text-4xl">
              From scattered conversations to structured clarity.
            </h2>
            <p className="text-sm text-[#E0C9D2]">
              Open the BriefReady workspace to create a project, upload source documents, and
              generate your first evidence-backed project brief.
            </p>
            <div className="pt-2">
              <Link
                to="/dashboard"
                className="font-display inline-flex items-center gap-2 rounded-lg bg-[#E85D87] px-6 py-3 text-sm font-semibold tracking-tight text-[#FFF0F4] hover:bg-[#E85D87] hover:text-[#170F15] transition-colors"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#4B3041] bg-[#170F15] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-xs text-[#E0C9D2] sm:flex-row sm:px-8">
          <span>BriefReady — AI-Powered Requirement Intelligence</span>
          <div className="flex items-center gap-5">
            <Link to="/dashboard" className="hover:text-[#FFF0F4]">
              Dashboard
            </Link>
            <Link to="/projects" className="hover:text-[#FFF0F4]">
              Projects
            </Link>
            <Link to="/projects/new" className="hover:text-[#FFF0F4]">
              New Project
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
