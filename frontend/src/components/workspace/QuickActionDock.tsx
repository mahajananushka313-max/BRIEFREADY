import { FileText, FolderPlus, Play, Search, Upload, Zap } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

export function QuickActionDock() {
  const [expanded, setExpanded] = useState(false);
  const navigate = useNavigate();
  const { projectId } = useParams();

  const actions = [
    {
      label: 'Create Project',
      icon: FolderPlus,
      onClick: () => navigate('/projects/new'),
    },
    {
      label: 'Upload Document',
      icon: Upload,
      onClick: () =>
        navigate(projectId ? `/projects/${projectId}?tab=documents` : '/projects/new'),
    },
    {
      label: 'Run Analysis',
      icon: Play,
      onClick: () =>
        navigate(projectId ? `/projects/${projectId}/analysis` : '/projects'),
    },
    {
      label: 'Generate Brief',
      icon: FileText,
      onClick: () =>
        navigate(projectId ? `/projects/${projectId}/brief` : '/briefs'),
    },
    {
      label: 'Search Workspace',
      icon: Search,
      onClick: () => navigate('/projects'),
    },
  ];

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 hidden sm:flex items-center gap-1.5 rounded-full border border-[#4B3041] bg-[#20131D]/90 backdrop-blur-md px-2.5 py-1.5 shadow-xl">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        aria-label="Toggle Quick Action Dock"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#291923] px-3 py-1.5 text-[11px] font-medium text-[#E85D87] hover:bg-[#20131D] transition-colors"
      >
        <Zap className="h-3.5 w-3.5" />
        <span>Quick Actions</span>
      </button>

      {expanded &&
        actions.map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            title={label}
            aria-label={label}
            onClick={() => {
              onClick();
              setExpanded(false);
            }}
            className="rounded-full p-2 text-[#E0C9D2] hover:bg-[#20131D] hover:text-[#FFF0F4] transition-colors focus:outline-none focus:ring-2 focus:ring-[#E85D87]"
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        ))}
    </div>
  );
}
