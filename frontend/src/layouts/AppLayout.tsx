import {
  CheckSquare,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  Menu,
  Plus,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface AppLayoutProps {
  children: ReactNode;
}

const navItems = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/projects', label: 'All Projects', icon: FolderKanban },
  { to: '/requirements', label: 'Requirements', icon: ListChecks },
  { to: '/clarifications', label: 'Clarifications', icon: HelpCircle },
  { to: '/deliverables', label: 'Deliverables', icon: CheckSquare },
  { to: '/briefs', label: 'Brief Library', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout({ children }: AppLayoutProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [globalQuery, setGlobalQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNavItems = navItems.filter(
    (item) => item.to !== '/settings' || user?.role === 'ADMIN'
  );

  function handleGlobalSearch(e: FormEvent) {
    e.preventDefault();
    const q = globalQuery.trim();
    navigate(q ? `/projects?q=${encodeURIComponent(q)}` : '/projects');
    setMobileOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#0f1115] text-slate-200 flex flex-col md:flex-row">
      <aside
        className={`${
          mobileOpen ? 'fixed inset-0 z-40 flex' : 'hidden'
        } md:flex md:w-60 shrink-0 flex-col justify-between border-r border-slate-800/80 bg-[#13161c] px-3.5 py-4`}
      >
        <div>
          <div className="flex items-center justify-between px-2 mb-5">
            <Link to="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/20 border border-violet-500/30 text-violet-300">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <span className="text-sm font-semibold tracking-tight text-slate-100 block leading-none">
                  BriefReady
                </span>
                <span className="text-[10px] text-slate-500">AI Requirements</span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="md:hidden rounded p-1 text-slate-400 hover:text-slate-200"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Workspace
          </p>
          <nav className="space-y-0.5">
            {visibleNavItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-violet-500/15 text-violet-200 border border-violet-500/25'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800/80 space-y-2.5">
          {user && (
            <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
              <span className="truncate">{user.email}</span>
              <button
                type="button"
                onClick={logout}
                className="text-violet-300 hover:text-violet-200 shrink-0 ml-2"
              >
                Sign out
              </button>
            </div>
          )}
          <Link
            to="/projects/new"
            onClick={() => setMobileOpen(false)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            New Project
          </Link>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-800/80 bg-[#0f1115]/95 backdrop-blur px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:text-slate-200"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <form onSubmit={handleGlobalSearch} className="relative flex-1">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search projects..."
                aria-label="Global project search"
                className="w-full rounded-lg border border-slate-800 bg-[#14171d] py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </form>
          </div>
          <Link
            to="/projects/new"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#14171d] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5 text-violet-300" />
            Quick Create
          </Link>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-6">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
