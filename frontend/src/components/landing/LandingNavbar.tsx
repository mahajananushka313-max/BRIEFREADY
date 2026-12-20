import { ArrowRight, Menu, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

const NAV_LINKS = [
  { href: '#hero', label: 'Home' },
  { href: '#workflow', label: 'How It Works' },
  { href: '#features', label: 'Features' },
  { href: '#simulator', label: 'Interactive Demo' },
];

export function LandingNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.09] bg-[#0D0E12]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#A78BFA]/30 bg-[#A78BFA]/15 text-[#A78BFA]">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-bold tracking-[-0.02em] text-[#F4F1FA]">
            BriefReady
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-xs font-medium text-[#A4A2AF]">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="hover:text-[#F4F1FA] transition-colors">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            to="/dashboard"
            className="font-display inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold tracking-tight text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] transition-colors"
          >
            Open Workspace
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="md:hidden rounded-lg border border-white/[0.09] p-1.5 text-[#A4A2AF] hover:text-[#F4F1FA]"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden border-t border-white/[0.09] bg-[#13151C] px-5 py-3 space-y-2">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block py-1.5 text-xs font-medium text-[#A4A2AF] hover:text-[#F4F1FA]"
            >
              {link.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
