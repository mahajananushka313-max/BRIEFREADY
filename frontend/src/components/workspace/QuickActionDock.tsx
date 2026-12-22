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
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 hidden sm:flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-[#13151C]/90 backdrop-blur-md px-2.5 py-1.5 shadow-xl">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        aria-label="Toggle Quick Action Dock"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#191B24] px-3 py-1.5 text-[11px] font-medium text-[#A78BFA] hover:bg-[#20222D] transition-colors"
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
            className="rounded-full p-2 text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA] transition-colors focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]"
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        ))}
    </div>
  );
}
