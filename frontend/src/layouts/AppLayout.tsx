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
  Sparkles as _Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { NotificationBell } from '../components/layout/NotificationBell';
import { BrandLogo } from '../components/common/BrandLogo';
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
  const { user, logout, isDemoSession } = useAuth();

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
        } shrink-0 flex-col justify-between border-r border-[#4B3041] bg-[#20131D] px-3 py-4 transition-all duration-200`}
      >
        <div>
          <div className="flex items-center justify-between px-1.5 mb-5">
            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 min-w-0"
            >
              <BrandLogo variant={collapsed ? 'icon' : 'compact'} size="sm" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="md:hidden rounded-lg p-1 text-[#E0C9D2] hover:text-[#FFF0F4]"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden md:inline-flex rounded-lg p-1.5 text-[#E0C9D2] hover:bg-[#20131D] hover:text-[#FFF0F4] focus:outline-none focus:ring-2 focus:ring-[#E85D87]"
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
            <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#E0C9D2]/70">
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
                  } rounded-lg py-2 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#E85D87] ${
                    isActive
                      ? 'bg-[#E85D87]/15 text-[#FFF0F4] border border-[#E85D87]/30'
                      : 'text-[#E0C9D2] hover:bg-[#20131D] hover:text-[#FFF0F4]'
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
        <div className="mt-6 pt-4 border-t border-[#4B3041] space-y-1">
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
                  ? 'bg-[#E85D87]/15 text-[#FFF0F4] border border-[#E85D87]/30'
                  : 'text-[#E0C9D2] hover:bg-[#20131D] hover:text-[#FFF0F4]'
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
                    ? 'bg-[#E85D87]/15 text-[#FFF0F4] border border-[#E85D87]/30'
                    : 'text-[#E0C9D2] hover:bg-[#20131D] hover:text-[#FFF0F4]'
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
              } rounded-lg py-2 text-xs font-medium text-[#E0C9D2] hover:bg-rose-500/10 hover:text-rose-300 transition-colors`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Logout</span>}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#4B3041] bg-[#20131D]/95 backdrop-blur px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden rounded-lg border border-[#4B3041] p-1.5 text-[#E0C9D2] hover:text-[#FFF0F4]"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-display text-sm font-semibold text-[#FFF0F4] truncate">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-3 flex-1 max-w-md justify-end">
            <NotificationBell />
            <form onSubmit={handleGlobalSearch} className="relative flex-1 hidden sm:block">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#E0C9D2]" />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search projects..."
                aria-label="Global project search"
                className="w-full rounded-lg border border-[#4B3041] bg-[#170F15] py-1.5 pl-8 pr-3 text-xs text-[#FFF0F4] placeholder-[#E0C9D2]/60 focus:border-[#E85D87] focus:outline-none"
              />
            </form>

            <Link
              to="/projects/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3 py-1.5 text-xs font-medium text-[#FFF0F4] hover:bg-[#E85D87] hover:text-[#170F15] transition-colors shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Project</span>
            </Link>

            {user && (
              <Link
                to="/profile"
                title={user.email}
                aria-label="User profile"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E85D87]/30 bg-[#291923] text-xs font-semibold text-[#E85D87] hover:border-[#E85D87]"
              >
                {(user.full_name || user.email).charAt(0).toUpperCase()}
              </Link>
            )}
          </div>
        </header>

        <main className="relative z-10 flex-1 px-4 py-6 pb-20 sm:px-8 sm:pt-6 sm:pb-20">
          {isDemoSession && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E85D87]/40 bg-[#291923] px-4 py-2 text-xs text-[#FFF0F4]">
              <span>
                <strong className="text-[#FF7FA8]">FREELANCER DEMO MODE</strong> — Exploring an isolated sample workspace.
              </span>
              <button
                type="button"
                onClick={() => {
                  navigate('/', { replace: true });
                  void logout();
                }}
                className="rounded-lg border border-[#4B3041] bg-[#20131D] px-2.5 py-1 text-[11px] font-medium text-[#E0C9D2] hover:text-[#FFF0F4]"
              >
                Return to Landing
              </button>
            </div>
          )}
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      <QuickActionDock />
      <FloatingAssistant />
    </div>
  );
}
