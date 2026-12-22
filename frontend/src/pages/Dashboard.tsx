import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  FolderKanban,
  HelpCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { SkeletonCard } from '../components/common/Skeleton';
import { StatusBadge } from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { analysisService } from '../services/analysisService';
import { projectService } from '../services/projectService';
import { clarificationService, deliverableService } from '../services/workspaceService';
import type { AnalysisStatus, Clarification, Deliverable, Project } from '../types';

export function Dashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [statuses, setStatuses] = useState<Record<string, AnalysisStatus>>({});
  const [clarifications, setClarifications] = useState<Clarification[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const list = await projectService.list();
        if (!active) return;
        setProjects(list);

        const perProject = await Promise.all(
          list.map(async (p) => {
            const [st, clars, delivs] = await Promise.all([
              analysisService
                .getStatus(p.id)
                .catch(() => ({ project_id: p.id, status: 'idle', version: 0, run_id: null })),
              clarificationService.list(p.id).catch(() => []),
              deliverableService.list(p.id).catch(() => []),
            ]);
            return { id: p.id, st, clars, delivs };
          })
        );

        if (!active) return;
        setStatuses(Object.fromEntries(perProject.map((x) => [x.id, x.st])));
        setClarifications(perProject.flatMap((x) => x.clars));
        setDeliverables(perProject.flatMap((x) => x.delivs));
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const displayName = user?.full_name?.trim() || user?.email?.split('@')[0] || 'there';
  const activeCount = projects.filter((p) => p.status === 'active').length;
  const completedCount = projects.filter((p) => p.status === 'completed').length;
  const pendingClarifications = clarifications.filter((c) => c.status === 'open').length;
  const completedDeliverables = deliverables.filter((d) => d.status === 'completed').length;
  const deliverablePct =
    deliverables.length > 0 ? Math.round((completedDeliverables / deliverables.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F4F1FA]">
            Welcome back, {displayName}
          </h1>
          <p className="mt-0.5 text-xs text-[#A4A2AF]">
            Your requirement workspaces, pending clarifications, and recent activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/projects"
            className="rounded-lg border border-white/[0.09] bg-[#191B24] px-3.5 py-2 text-xs font-medium text-[#F4F1FA] hover:bg-[#20222D] transition-colors"
          >
            All Projects
          </Link>
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            New Project
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-xl border border-white/[0.09] bg-[#191B24] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A4A2AF]">
              Total Projects
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-[#F4F1FA]">
              {projects.length}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.09] bg-[#191B24] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A4A2AF]">
              Active
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-[#A78BFA]">{activeCount}</p>
          </div>
          <div className="rounded-xl border border-white/[0.09] bg-[#191B24] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A4A2AF]">
              Completed
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-emerald-300">
              {completedCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.09] bg-[#191B24] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A4A2AF]">
              Pending Clarifications
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-amber-300">
              {pendingClarifications}
            </p>
          </div>
          <div className="col-span-2 lg:col-span-1 rounded-xl border border-white/[0.09] bg-[#191B24] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A4A2AF]">
              Deliverables Done
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-[#F4F1FA]">
              {deliverablePct}%
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#F4F1FA]">Recent Projects</h2>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A78BFA] hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!loading && projects.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="No projects yet"
              description="Create your first project, paste client notes or upload a document, and run requirement extraction."
              action={
                <Link
                  to="/projects/new"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#A78BFA] hover:text-[#0D0E12]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Create First Project
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {projects.slice(0, 4).map((project) => {
                const st = statuses[project.id];
                const projDelivs = deliverables.filter((d) => d.project_id === project.id);
                const doneDelivs = projDelivs.filter((d) => d.status === 'completed').length;
                const progress =
                  projDelivs.length > 0 ? Math.round((doneDelivs / projDelivs.length) * 100) : 0;

                return (
                  <Link
                    key={project.id}
                    to={`/projects/${project.id}`}
                    className="group rounded-xl border border-white/[0.09] bg-[#191B24] p-4 hover:border-[#A78BFA]/40 hover:bg-[#20222D] transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#F4F1FA] group-hover:text-[#A78BFA]">
                          {project.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-[#A4A2AF]">
                          {project.client_name || 'No client specified'}
                        </p>
                      </div>
                      <StatusBadge status={project.status} />
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-[#A4A2AF]">
                        <span>Analysis: {st ? st.status : 'idle'}</span>
                        <span>{progress}% deliverables</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0D0E12]">
                        <div
                          className="h-full rounded-full bg-[#8B5CF6] transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-[#F4F1FA]">Recent Activity</h2>
          <div className="rounded-xl border border-white/[0.09] bg-[#191B24] p-4 space-y-3">
            {projects.length === 0 ? (
              <p className="text-xs text-[#A4A2AF]">No recent activity yet.</p>
            ) : (
              projects.slice(0, 5).map((p) => {
                const st = statuses[p.id];
                return (
                  <div key={p.id} className="flex items-start gap-2.5 text-xs">
                    {st?.status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 mt-0.5 text-[#A78BFA] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <Link
                        to={`/projects/${p.id}`}
                        className="font-medium text-[#F4F1FA] hover:text-[#A78BFA] truncate block"
                      >
                        {p.name}
                      </Link>
                      <span className="text-[11px] text-[#A4A2AF]">
                        {st?.version ? `Analysis v${st.version} (${st.status})` : 'Workspace created'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}

            <div className="pt-2 border-t border-white/[0.09] grid grid-cols-2 gap-2">
              <Link
                to="/clarifications"
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#13151C] px-2.5 py-2 text-[11px] text-[#F4F1FA] hover:border-[#A78BFA]/40"
              >
                <HelpCircle className="h-3.5 w-3.5 text-amber-300" />
                Clarifications
              </Link>
              <Link
                to="/briefs"
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#13151C] px-2.5 py-2 text-[11px] text-[#F4F1FA] hover:border-[#A78BFA]/40"
              >
                <FileText className="h-3.5 w-3.5 text-[#A78BFA]" />
                Brief Library
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
