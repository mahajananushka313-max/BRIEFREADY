import { ArrowLeft, ListChecks } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { SkeletonRows } from '../components/common/Skeleton';
import { StatusBadge } from '../components/common/StatusBadge';
import { projectService } from '../services/projectService';
import { requirementService } from '../services/workspaceService';
import type { Project, Requirement } from '../types';

export function GlobalRequirements() {
  const [searchParams] = useSearchParams();
  const projectIdFilter = searchParams.get('projectId');
  const [items, setItems] = useState<Array<Requirement & { projectName: string }>>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const projects: Project[] = await projectService.list();
        const nested = await Promise.all(
          projects.map(async (p) => {
            const reqs = await requirementService.list(p.id).catch(() => []);
            return reqs.map((r) => ({ ...r, projectName: p.name }));
          })
        );
        setItems(nested.flat());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load requirements.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filtered = items.filter(
    (r) =>
      (!projectIdFilter || r.project_id === projectIdFilter) &&
      (statusFilter === 'all' || r.status === statusFilter)
  );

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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#FFF0F4]">Requirements</h1>
          <p className="text-xs text-[#E0C9D2]">All extracted requirements across projects.</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter requirements by status"
          className="rounded-lg border border-[#4B3041] bg-[#291923] px-3 py-1.5 text-xs text-[#FFF0F4]"
        >
          <option value="all">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="needs_clarification">Needs clarification</option>
          <option value="missing">Missing / Gap</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <SkeletonRows />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-5 w-5" />}
          title="No requirements found"
          description="Run analysis inside a project workspace to extract requirements."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#4B3041]/80 bg-[#291923]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#4B3041]/80 bg-[#181c24] uppercase text-[#E0C9D2]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Requirement</th>
                <th className="px-4 py-2.5 font-medium">Project</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.map((req) => (
                <tr key={req.id} className="hover:bg-[#20131D]/20">
                  <td className="px-4 py-3 font-medium text-[#FFF0F4]">{req.title}</td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/projects/${req.project_id}/analysis?tab=requirements`}
                      className="text-[#FF7FA8] hover:underline"
                    >
                      {req.projectName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 capitalize text-[#E0C9D2]">{req.category.replace(/_/g, '-')}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={req.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
