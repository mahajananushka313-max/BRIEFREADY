import {
  AlertOctagon,
  BookOpen,
  CheckSquare,
  FileCheck2,
  FileSpreadsheet,
  GitBranch,
  LayoutGrid,
  MessageSquarePlus,
  Network,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export type WorkspaceSectionId =
  | 'overview'
  | 'intelligence'
  | 'traceability'
  | 'risks'
  | 'negotiator'
  | 'meetings'
  | 'voice-notes'
  | 'milestones'
  | 'lifecycle';

interface ProjectWorkspaceSidebarProps {
  projectId: string;
  accountRole?: 'client' | 'freelancer' | null;
  activeSection: WorkspaceSectionId;
  onSelectSection: (section: WorkspaceSectionId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function ProjectWorkspaceSidebar({
  projectId,
  accountRole,
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
}: ProjectWorkspaceSidebarProps) {
  const navigate = useNavigate();
  const isClient = accountRole === 'client';

  const groups: Array<{
    title: string;
    items: Array<{
      id: string;
      label: string;
      icon: typeof LayoutGrid;
      section?: WorkspaceSectionId;
      route?: string;
    }>;
  }> = [
    {
      title: 'OVERVIEW',
      items: [
        { id: 'overview', label: 'Project Overview', icon: LayoutGrid, section: 'overview' },
        { id: 'activity', label: 'Activity', icon: GitBranch, section: 'lifecycle' },
      ],
    },
    {
      title: 'PLANNING',
      items: [
        { id: 'requirements', label: isClient ? 'My Requirements' : 'Requirements', icon: CheckSquare, route: `/requirements?projectId=${projectId}` },
        { id: 'deliverables', label: isClient ? 'Deliverables & Approvals' : 'Deliverables', icon: FileSpreadsheet, route: `/deliverables?projectId=${projectId}` },
        { id: 'brief-editor', label: 'Brief Editor', icon: FileCheck2, route: `/projects/${projectId}/brief` },
        { id: 'brief-library', label: 'Brief Library', icon: BookOpen, route: '/briefs' },
      ],
    },
    {
      title: 'INTELLIGENCE',
      items: [
        { id: 'readycheck', label: isClient ? 'AI Project Analysis' : 'ReadyCheck & ScopeGuard', icon: ShieldCheck, section: 'intelligence' },
        { id: 'risks', label: 'Risk Intelligence', icon: AlertOctagon, section: 'risks' },
        { id: 'negotiator', label: 'Scope Negotiator', icon: Scale, section: 'negotiator' },
        { id: 'meetings', label: 'Meeting Import', icon: MessageSquarePlus, section: 'meetings' },
        { id: 'voice-notes', label: 'Voice Notes', icon: MessageSquarePlus, section: 'voice-notes' },
        { id: 'milestones', label: 'Milestones', icon: Network, section: 'milestones' },
        { id: 'traceability', label: 'Traceability', icon: Network, section: 'traceability' },
      ],
    },
    {
      title: 'COLLABORATION',
      items: [
        { id: 'clarifications', label: 'Client Clarifications', icon: MessageSquarePlus, route: `/clarifications?projectId=${projectId}` },
        { id: 'approvals', label: 'Client Approvals & Portal', icon: ShieldCheck, section: 'intelligence' },
      ],
    },
    {
      title: 'MANAGEMENT',
      items: [
        { id: 'lifecycle', label: 'Lifecycle, Versions & PDF', icon: GitBranch, section: 'lifecycle' },
      ],
    },
  ];

  const navContent = (
    <nav aria-label="Project Sections" className="space-y-5">
      {groups.map((group) => (
        <div key={group.title} className="space-y-1">
          <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#C4AAB7]">
            {group.title}
          </div>
          {group.items.map((item) => {
            const Icon = item.icon;
            const isActive = item.section === activeSection && item.id !== 'activity' && item.id !== 'approvals';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.section) {
                    onSelectSection(item.section);
                  } else if (item.route) {
                    navigate(item.route);
                  }
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7FA8] ${
                  isActive
                    ? 'bg-[#382131] text-[#FF7FA8] border border-[#FF7FA8]/35'
                    : 'text-[#E0C9D2] hover:bg-[#382131]/60 hover:text-[#FFF0F4] border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Desktop persistent secondary sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 rounded-2xl border border-[#4B3041] bg-[#20131D] p-3.5 self-start sticky top-4">
        {navContent}
      </aside>

      {/* Mobile slide-out drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Project Navigation"
          className="fixed inset-0 z-50 flex lg:hidden bg-black/70 backdrop-blur-xs"
          onClick={onCloseMobile}
        >
          <div
            className="w-72 max-w-[85vw] h-full overflow-y-auto border-r border-[#4B3041] bg-[#20131D] p-4 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#4B3041] pb-3">
              <span className="font-display text-sm font-semibold text-[#FFF0F4]">
                Project Navigation
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close project navigation"
                className="rounded-lg p-1 text-[#C4AAB7] hover:bg-[#382131] hover:text-[#FFF0F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
