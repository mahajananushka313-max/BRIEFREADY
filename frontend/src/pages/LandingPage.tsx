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
    <div className="font-landing-body min-h-screen bg-[#0D0E12] text-[#F4F1FA] selection:bg-[#8B5CF6]/30">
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
        <section className="bg-[#13151C] py-20">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-8 space-y-5">
            <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#F4F1FA] sm:text-4xl">
              From scattered conversations to structured clarity.
            </h2>
            <p className="text-sm text-[#A4A2AF]">
              Open the BriefReady workspace to create a project, upload source documents, and
              generate your first evidence-backed project brief.
            </p>
            <div className="pt-2">
              <Link
                to="/dashboard"
                className="font-display inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-6 py-3 text-sm font-semibold tracking-tight text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] transition-colors"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.09] bg-[#0D0E12] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-xs text-[#A4A2AF] sm:flex-row sm:px-8">
          <span>BriefReady — AI-Powered Requirement Intelligence</span>
          <div className="flex items-center gap-5">
            <Link to="/dashboard" className="hover:text-[#F4F1FA]">
              Dashboard
            </Link>
            <Link to="/projects" className="hover:text-[#F4F1FA]">
              Projects
            </Link>
            <Link to="/projects/new" className="hover:text-[#F4F1FA]">
              New Project
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
