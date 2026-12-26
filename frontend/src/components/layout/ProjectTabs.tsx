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
    <div className="flex items-center gap-1 overflow-x-auto border-b border-[#4B3041]/80 pb-2">
      {tabs.map((tab) => {
        const isCurrent = activeSection ? activeSection === tab.key : false;
        return (
          <NavLink
            key={tab.key}
            to={tab.to}
            className={({ isActive }) =>
              `shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                isCurrent || (!activeSection && isActive)
                  ? 'bg-[#382131] text-[#FF7FA8] border border-[#E85D87]/30'
                  : 'text-[#E0C9D2] hover:bg-[#20131D]/50 hover:text-[#FFF0F4]'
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
