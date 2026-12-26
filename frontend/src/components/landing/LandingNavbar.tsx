import { ArrowRight, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';

const NAV_LINKS = [
  { href: '#hero', label: 'Home' },
  { href: '#workflow', label: 'How It Works' },
  { href: '#features', label: 'Features' },
  { href: '#simulator', label: 'Interactive Demo' },
];

export function LandingNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#4B3041] bg-[#170F15]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
        <BrandLogo variant="full" size="md" to="/" />

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-xs font-medium text-[#E0C9D2]">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="hover:text-[#FFF0F4] transition-colors">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            to="/dashboard"
            className="font-display inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3.5 py-2 text-xs font-semibold tracking-tight text-[#FFF0F4] hover:bg-[#E85D87] hover:text-[#170F15] transition-colors"
          >
            Open Workspace
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="md:hidden rounded-lg border border-[#4B3041] p-1.5 text-[#E0C9D2] hover:text-[#FFF0F4]"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden border-t border-[#4B3041] bg-[#20131D] px-5 py-3 space-y-2">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block py-1.5 text-xs font-medium text-[#E0C9D2] hover:text-[#FFF0F4]"
            >
              {link.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
