import { NavLink } from 'react-router-dom';

interface ProjectTabsProps {
  projectId: string;
  activeSection?: string;
}

export function ProjectTabs({ projectId, activeSection }: ProjectTabsProps) {
  const tabs = [
    { key: 'overview', label: 'Overview', to: `/projects/${projectId}` },
    { key: 'documents', label: 'Source Documents', to: `/projects/${projectId}?tab=documents` },
    { key: 'analysis', label: 'Analysis', to: `/projects/${projectId}/analysis` },
    { key: 'requirements', label: 'Requirements', to: `/projects/${projectId}/analysis?tab=requirements` },
    { key: 'evidence', label: 'Evidence', to: `/projects/${projectId}/analysis?tab=evidence` },
    { key: 'clarifications', label: 'Clarifications', to: `/projects/${projectId}/analysis?tab=clarifications` },
    { key: 'scope', label: 'Scope & Risks', to: `/projects/${projectId}/analysis?tab=scope` },
    { key: 'deliverables', label: 'Deliverables', to: `/projects/${projectId}/analysis?tab=deliverables` },
    { key: 'brief', label: 'Project Brief', to: `/projects/${projectId}/brief` },
  ];

  return (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-800/80 pb-2">
      {tabs.map((tab) => {
        const isCurrent = activeSection ? activeSection === tab.key : false;
        return (
          <NavLink
            key={tab.key}
            to={tab.to}
            className={({ isActive }) =>
              `shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                isCurrent || (!activeSection && isActive)
                  ? 'bg-violet-500/15 text-violet-200 border border-violet-500/30'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`
            }
          >
            {tab.label}
          </NavLink>
        );
      })}
    </div>
  );
}
