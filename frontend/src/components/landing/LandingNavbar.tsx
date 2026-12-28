import { FileText, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

const NAV_LINKS = [
  { href: '#workflow', label: 'How It Works' },
  { href: '#features', label: 'Features' },
];

export function LandingNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#4B3041] bg-[#170F15]">
      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-12 py-5 max-sm:px-4 max-sm:py-3">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 flex-none items-center justify-center rounded-md bg-[#E85D87]">
            <FileText className="h-4 w-4 text-[#170F15]" />
          </span>
          <span className="font-display text-[20px] font-bold leading-[24px] text-[#FFF0F4] max-sm:text-[18px] max-sm:leading-[22px]">
            BriefReady
          </span>
        </Link>

        <div className="flex items-center gap-8 max-sm:gap-2">
          <nav aria-label="Primary" className="hidden sm:flex items-center gap-8">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="font-landing-body text-[15px] font-medium leading-[20px] text-[#E0C9D2] hover:text-[#FFF0F4] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <Link
            to="/dashboard"
            className="hidden sm:inline-flex items-center justify-center rounded-md border border-[#4B3041] bg-[#20131D] px-4 py-2 font-landing-body text-[14px] font-semibold text-[#FFF0F4] hover:bg-[#291923] transition-colors"
          >
            Open Workspace
          </Link>

          <Link
            to="/dashboard"
            className="inline-flex sm:hidden items-center justify-center rounded-md bg-[#E85D87] px-3 py-1.5 font-landing-body text-[13px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors"
          >
            Try it
          </Link>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex sm:hidden items-center justify-center rounded-md border border-[#4B3041] p-1.5 text-[#E0C9D2] hover:text-[#FFF0F4] transition-colors"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-[#4B3041] bg-[#170F15] px-4 py-4 sm:hidden">
          <nav aria-label="Mobile Primary" className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="font-landing-body text-[15px] font-medium text-[#E0C9D2] hover:text-[#FFF0F4]"
              >
                {link.label}
              </a>
            ))}
            <Link
              to="/dashboard"
              onClick={() => setOpen(false)}
              className="mt-1 inline-flex items-center justify-center rounded-md border border-[#4B3041] bg-[#20131D] px-4 py-2 font-landing-body text-[14px] font-semibold text-[#FFF0F4]"
            >
              Open Workspace
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
