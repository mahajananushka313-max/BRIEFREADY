import { ArrowLeft, CheckSquare } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { SkeletonRows } from '../components/common/Skeleton';
import { StatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/Toast';
import { projectService } from '../services/projectService';
import { deliverableService } from '../services/workspaceService';
import type { Deliverable, Project } from '../types';

export function GlobalDeliverables() {
  const [searchParams] = useSearchParams();
  const projectIdFilter = searchParams.get('projectId');
  const { showToast } = useToast();
  const [items, setItems] = useState<Array<Deliverable & { projectName: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const projects: Project[] = await projectService.list();
        const targetProjects = projectIdFilter
          ? projects.filter((p) => p.id === projectIdFilter)
          : projects;
        const nested = await Promise.all(
          targetProjects.map(async (p) => {
            const list = await deliverableService.list(p.id).catch(() => []);
            return list.map((d) => ({ ...d, projectName: p.name }));
          })
        );
        setItems(nested.flat());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load deliverables.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleToggle(d: Deliverable & { projectName: string }) {
    const next = d.status === 'completed' ? 'planned' : 'completed';
    try {
      const updated = await deliverableService.update(d.id, { status: next });
      setItems((prev) => prev.map((x) => (x.id === d.id ? { ...x, ...updated } : x)));
      showToast(`Deliverable marked ${next}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update deliverable.', 'error');
    }
  }

  return (
    <div className="space-y-5">
      {projectIdFilter && (
        <Link
          to={`/projects/${projectIdFilter}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF7FA8] hover:text-[#FFF0F4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Project Workspace
        </Link>
      )}
      <div>
        <h1 className="text-xl font-semibold text-[#FFF0F4]">Deliverables</h1>
        <p className="text-xs text-[#E0C9D2]">Track deliverable completion across all workspaces.</p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <SkeletonRows />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No deliverables yet"
          description="Deliverables are created during analysis or inside a project workspace."
        />
      ) : (
        <div className="space-y-2">
          {items.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between rounded-xl border border-[#4B3041]/80 bg-[#291923] px-4 py-3"
            >
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={d.status === 'completed'}
                  onChange={() => handleToggle(d)}
                  className="h-4 w-4 accent-violet-500"
                />
                <div>
                  <span
                    className={`text-sm ${
                      d.status === 'completed' ? 'line-through text-[#C4AAB7]' : 'text-[#FFF0F4]'
                    }`}
                  >
                    {d.title}
                  </span>
                  <Link
                    to={`/projects/${d.project_id}/analysis?tab=deliverables`}
                    className="block text-[11px] text-[#FF7FA8] hover:underline"
                  >
                    {d.projectName}
                  </Link>
                </div>
              </label>
              <StatusBadge status={d.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
