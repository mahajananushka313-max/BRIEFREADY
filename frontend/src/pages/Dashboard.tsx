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
import { analysisService } from '../services/analysisService';
import { projectService } from '../services/projectService';
import { clarificationService, deliverableService } from '../services/workspaceService';
import type { AnalysisStatus, Clarification, Deliverable, Project } from '../types';

export function Dashboard() {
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
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">Overview</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Workspace metrics, pending clarifications, and recent project activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/projects"
            className="rounded-lg border border-slate-700 bg-[#14171d] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            All Projects
          </Link>
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
          >
            <Plus className="h-3.5 w-3.5" />
            New Project
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Total Projects
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-100">{projects.length}</p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Active
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-violet-300">{activeCount}</p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Completed
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-emerald-300">{completedCount}</p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Pending Clarifications
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-amber-300">{pendingClarifications}</p>
          </div>
          <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-800/80 bg-[#14171d] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Deliverables Done
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-100">{deliverablePct}%</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">Recent Projects</h2>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!loading && projects.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="Welcome to BriefReady"
              description="Create your first project, paste client notes or upload a document, and run requirement extraction."
              action={
                <Link
                  to="/projects/new"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500"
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
                    className="group rounded-xl border border-slate-800/80 bg-[#14171d] p-4 hover:border-violet-500/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-slate-100 group-hover:text-violet-200">
                          {project.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {project.client_name || 'No client specified'}
                        </p>
                      </div>
                      <StatusBadge status={project.status} />
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Analysis: {st ? st.status : 'idle'}</span>
                        <span>{progress}% deliverables</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-violet-500"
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
          <h2 className="text-sm font-semibold text-slate-100">Recent Activity</h2>
          <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4 space-y-3">
            {projects.length === 0 ? (
              <p className="text-xs text-slate-400">No recent activity yet.</p>
            ) : (
              projects.slice(0, 5).map((p) => {
                const st = statuses[p.id];
                return (
                  <div key={p.id} className="flex items-start gap-2.5 text-xs">
                    {st?.status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 mt-0.5 text-violet-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <Link
                        to={`/projects/${p.id}`}
                        className="font-medium text-slate-200 hover:text-violet-300 truncate block"
                      >
                        {p.name}
                      </Link>
                      <span className="text-[11px] text-slate-500">
                        {st?.version ? `Analysis v${st.version} (${st.status})` : 'Workspace created'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}

            <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-2">
              <Link
                to="/clarifications"
                className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0f1115] px-2.5 py-2 text-[11px] text-slate-300 hover:border-violet-500/40"
              >
                <HelpCircle className="h-3.5 w-3.5 text-amber-300" />
                Clarifications
              </Link>
              <Link
                to="/briefs"
                className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0f1115] px-2.5 py-2 text-[11px] text-slate-300 hover:border-violet-500/40"
              >
                <FileText className="h-3.5 w-3.5 text-violet-300" />
                Brief Library
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
