import { FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { SkeletonRows } from '../components/common/Skeleton';
import { StatusBadge } from '../components/common/StatusBadge';
import { projectService } from '../services/projectService';
import { briefService } from '../services/workspaceService';
import type { Brief, Project } from '../types';

export function BriefLibrary() {
  const [items, setItems] = useState<Array<Brief & { projectName: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const projects: Project[] = await projectService.list();
        const nested = await Promise.all(
          projects.map(async (p) => {
            const list = await briefService.list(p.id).catch(() => []);
            return list.map((b) => ({ ...b, projectName: p.name }));
          })
        );
        setItems(nested.flat());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load briefs.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Brief Library</h1>
        <p className="text-xs text-slate-400">All generated and finalized project briefs.</p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <SkeletonRows />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No briefs in library"
          description="Open any project workspace and generate a project brief."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {items.map((b) => (
            <Link
              key={b.id}
              to={`/projects/${b.project_id}/brief`}
              className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4 hover:border-violet-500/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">{b.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {b.projectName} • v{b.version}
                  </p>
                </div>
                <StatusBadge status={b.status} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
