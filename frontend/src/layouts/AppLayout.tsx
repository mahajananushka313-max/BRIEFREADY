import {
  CheckSquare,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AmbientBackground } from '../components/workspace/AmbientBackground';
import { FloatingAssistant } from '../components/workspace/FloatingAssistant';
import { QuickActionDock } from '../components/workspace/QuickActionDock';
import { useAuth } from '../context/AuthContext';
import '../styles/appShell.css';

interface AppLayoutProps {
  children: ReactNode;
}

const primaryNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/requirements', label: 'Requirements', icon: ListChecks },
  { to: '/clarifications', label: 'Clarifications', icon: HelpCircle },
  { to: '/deliverables', label: 'Deliverables', icon: CheckSquare },
  { to: '/briefs', label: 'Brief Library', icon: FileText },
];

const ROUTE_TITLES: Array<[string, string]> = [
  ['/dashboard', 'Dashboard'],
  ['/projects/new', 'New Project'],
  ['/projects', 'Projects'],
  ['/requirements', 'Requirements'],
  ['/clarifications', 'Clarifications'],
  ['/deliverables', 'Deliverables'],
  ['/briefs', 'Brief Library'],
  ['/profile', 'Profile'],
  ['/settings', 'Settings'],
];

function getPageTitle(pathname: string): string {
  for (const [prefix, title] of ROUTE_TITLES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return title;
    }
  }
  return 'Workspace';
}

export function AppLayout({ children }: AppLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  function handleGlobalSearch(e: FormEvent) {
    e.preventDefault();
    const q = globalQuery.trim();
    navigate(q ? `/projects?q=${encodeURIComponent(q)}` : '/projects');
    setMobileOpen(false);
  }

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const pageTitle = getPageTitle(location.pathname);

  return (
    <div className="app-shell relative min-h-screen flex flex-col md:flex-row">
      <AmbientBackground />
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className={`${
          mobileOpen ? 'fixed inset-y-0 left-0 z-50 flex w-64' : 'hidden'
        } md:flex ${
          collapsed ? 'md:w-16' : 'md:w-60'
        } shrink-0 flex-col justify-between border-r border-white/[0.09] bg-[#13151C] px-3 py-4 transition-all duration-200`}
      >
        <div>
          <div className="flex items-center justify-between px-1.5 mb-5">
            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 min-w-0"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#A78BFA]/30 bg-[#A78BFA]/15 text-[#A78BFA]">
                <Sparkles className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <span className="font-display text-sm font-bold tracking-tight text-[#F4F1FA] block truncate">
                    BriefReady
                  </span>
                  <span className="text-[10px] text-[#A4A2AF] block">Workspace</span>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="md:hidden rounded-lg p-1 text-[#A4A2AF] hover:text-[#F4F1FA]"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden md:inline-flex rounded-lg p-1.5 text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {!collapsed && (
            <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#A4A2AF]/70">
              Workspace
            </p>
          )}

          <nav className="space-y-0.5">
            {primaryNav.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                title={collapsed ? label : undefined}
                aria-label={label}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center ${
                    collapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'
                  } rounded-lg py-2 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#8B5CF6] ${
                    isActive
                      ? 'bg-[#8B5CF6]/15 text-[#F4F1FA] border border-[#A78BFA]/30'
                      : 'text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{label}</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Lower account navigation */}
        <div className="mt-6 pt-4 border-t border-white/[0.09] space-y-1">
          <NavLink
            to="/profile"
            title={collapsed ? 'Profile' : undefined}
            aria-label="Profile"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center ${
                collapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'
              } rounded-lg py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-[#8B5CF6]/15 text-[#F4F1FA] border border-[#A78BFA]/30'
                  : 'text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA]'
              }`
            }
          >
            <UserIcon className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Profile</span>}
          </NavLink>

          {user?.role === 'ADMIN' && (
            <NavLink
              to="/settings"
              title={collapsed ? 'Settings' : undefined}
              aria-label="Settings"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center ${
                  collapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'
                } rounded-lg py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#8B5CF6]/15 text-[#F4F1FA] border border-[#A78BFA]/30'
                    : 'text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA]'
                }`
              }
            >
              <Settings className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Settings</span>}
            </NavLink>
          )}

          {user && (
            <button
              type="button"
              onClick={handleLogout}
              title={collapsed ? 'Logout' : undefined}
              aria-label="Logout"
              className={`flex w-full items-center ${
                collapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'
              } rounded-lg py-2 text-xs font-medium text-[#A4A2AF] hover:bg-rose-500/10 hover:text-rose-300 transition-colors`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Logout</span>}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/[0.09] bg-[#13151C]/95 backdrop-blur px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden rounded-lg border border-white/[0.09] p-1.5 text-[#A4A2AF] hover:text-[#F4F1FA]"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-display text-sm font-semibold text-[#F4F1FA] truncate">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-3 flex-1 max-w-md justify-end">
            <form onSubmit={handleGlobalSearch} className="relative flex-1 hidden sm:block">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#A4A2AF]" />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search projects..."
                aria-label="Global project search"
                className="w-full rounded-lg border border-white/[0.09] bg-[#0D0E12] py-1.5 pl-8 pr-3 text-xs text-[#F4F1FA] placeholder-[#A4A2AF]/60 focus:border-[#8B5CF6] focus:outline-none"
              />
            </form>

            <Link
              to="/projects/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] transition-colors shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Project</span>
            </Link>

            {user && (
              <Link
                to="/profile"
                title={user.email}
                aria-label="User profile"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#A78BFA]/30 bg-[#191B24] text-xs font-semibold text-[#A78BFA] hover:border-[#A78BFA]"
              >
                {(user.full_name || user.email).charAt(0).toUpperCase()}
              </Link>
            )}
          </div>
        </header>

        <main className="relative z-10 flex-1 px-4 py-6 pb-20 sm:px-8 sm:py-6">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      <QuickActionDock />
      <FloatingAssistant />
    </div>
  );
}
