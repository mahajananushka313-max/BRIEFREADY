import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

export function LandingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#4B3041]/70 bg-[#0b0d11]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E85D87]/30 bg-[#382131] text-[#FF7FA8]">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-[#FFF0F4]">BriefReady</span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-[#E0C9D2]">
          <a href="#problem" className="hover:text-[#FFF0F4] transition-colors">
            Why BriefReady
          </a>
          <a href="#how-it-works" className="hover:text-[#FFF0F4] transition-colors">
            How it works
          </a>
          <a href="#demo" className="hover:text-[#FFF0F4] transition-colors">
            Interactive Demo
          </a>
          <a href="#capabilities" className="hover:text-[#FFF0F4] transition-colors">
            Intelligence
          </a>
          <a href="#audience" className="hover:text-[#FFF0F4] transition-colors">
            Who it’s for
          </a>
        </nav>

        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3.5 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#FF7FA8] transition-colors"
        >
          Explore BriefReady
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </header>
  );
}
