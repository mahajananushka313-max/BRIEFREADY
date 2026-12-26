import {
  ArrowRight,
  CheckCircle2,
  Clock,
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
import {
  collaborationService,
  type CollaboratorInvitation,
} from '../services/collaborationService';
import {
  discoveryService,
  type ProjectApplication,
} from '../services/discoveryService';
import { projectService } from '../services/projectService';
import { clarificationService, deliverableService } from '../services/workspaceService';
import type { AnalysisStatus, Clarification, Deliverable, Project } from '../types';

export function ClientDashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [statuses, setStatuses] = useState<Record<string, AnalysisStatus>>({});
  const [clarifications, setClarifications] = useState<Clarification[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [invitations, setInvitations] = useState<CollaboratorInvitation[]>([]);
  const [applications, setApplications] = useState<ProjectApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [marketplaceNotice, setMarketplaceNotice] = useState(false);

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
        collaborationService
          .listMyInvitations()
          .then(setInvitations)
          .catch(() => setInvitations([]));
        Promise.all(
          list.map((p) => discoveryService.listProjectApplications(p.id).catch(() => []))
        ).then((nested) => setApplications(nested.flat()));
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load client dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const activeProjects = projects.filter((p) => p.status === 'active');
  const openClarifications = clarifications.filter((c) => c.status === 'open');
  const pendingDeliverables = deliverables.filter((d) => d.status !== 'completed');
  const pendingInvitations = invitations.filter((i) => i.status === 'pending');

  async function handleTogglePublish(p: Project) {
    try {
      const updated = (p as Project & { is_published?: boolean }).is_published
        ? await discoveryService.unpublishProject(p.id)
        : await discoveryService.publishProject(p.id);
      setProjects((prev) => prev.map((x) => (x.id === p.id ? { ...x, ...updated } : x)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update publication status.');
    }
  }

  async function handleSelectApplicant(app: ProjectApplication) {
    try {
      const updated = await discoveryService.selectApplicant(app.project_id, app.id);
      setApplications((prev) =>
        prev.map((a) =>
          a.id === app.id
            ? updated
            : a.project_id === app.project_id && a.status === 'pending'
            ? { ...a, status: 'rejected' }
            : a
        )
      );
      collaborationService
        .listProjectInvitations(app.project_id)
        .then((projInvs) =>
          setInvitations((prev) => {
            const others = prev.filter((i) => i.project_id !== app.project_id);
            return [...others, ...projInvs];
          })
        )
        .catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select freelancer.');
    }
  }

  async function handleRejectApplicant(app: ProjectApplication) {
    try {
      const updated = await discoveryService.rejectApplicant(app.project_id, app.id);
      setApplications((prev) => prev.map((a) => (a.id === app.id ? updated : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject application.');
    }
  }

  async function handleInvitationAction(id: string, action: 'accept' | 'decline') {
    try {
      const updated =
        action === 'accept'
          ? await collaborationService.accept(id)
          : await collaborationService.decline(id);
      setInvitations((prev) => prev.map((i) => (i.id === id ? updated : i)));
      if (action === 'accept') {
        const list = await projectService.list();
        setProjects(list);
      }
    } catch {
      // handled gracefully
    }
  }

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <header className="relative overflow-hidden rounded-2xl border border-[#4B3041] bg-[#20131D] p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#E85D87]/15 blur-3xl" />
        <div className="relative space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#FF7FA8]">
            <Sparkles className="h-3.5 w-3.5" />
            Client Workspace
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FFF0F4]">
            Bring your ideas to life. Start with clarity.
          </h1>
          <p className="text-xs sm:text-sm text-[#E0C9D2]">
            Understand your project, align expectations and work confidently with the right people.
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-2.5">
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E85D87] px-4 py-2 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8] transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Create a Project
          </Link>
          <Link
            to="/directory"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#4B3041] bg-[#291923] px-4 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#382131] transition"
          >
            <FolderKanban className="h-3.5 w-3.5 text-[#FF7FA8]" />
            Discover Freelancers
          </Link>
        </div>
      </header>

      {marketplaceNotice && (
        <div className="rounded-xl border border-[#FF7FA8]/35 bg-[#382131] px-4 py-3 text-xs text-[#FFF0F4] flex items-center justify-between gap-3">
          <span>
            Freelancer discovery is coming soon. For now, start a project to scope requirements and share your brief directly.
          </span>
          <button
            type="button"
            onClick={() => setMarketplaceNotice(false)}
            className="text-[#FF7FA8] hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* 4 Statistics Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {loading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : (
          <>
            <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-1">
              <div className="text-xs text-[#E0C9D2]">Active Projects</div>
              <div className="font-display text-2xl font-bold text-[#FFF0F4]">
                {activeProjects.length}
              </div>
              <div className="text-[11px] text-[#C4AAB7]">{projects.length} total projects</div>
            </div>

            <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-1">
              <div className="text-xs text-[#E0C9D2]">Awaiting Your Decisions</div>
              <div className="font-display text-2xl font-bold text-[#FFC16E]">
                {openClarifications.length + pendingDeliverables.length}
              </div>
              <div className="text-[11px] text-[#C4AAB7]">Clarifications & approvals</div>
            </div>

            <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-1">
              <div className="text-xs text-[#E0C9D2]">Freelancer Collaborations</div>
              <div className="font-display text-2xl font-bold text-[#FF7FA8]">
                {invitations.filter((i) => i.status === 'accepted').length}
              </div>
              <div className="text-[11px] text-[#C4AAB7]">Active accepted collaborators</div>
            </div>

            <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-1">
              <div className="text-xs text-[#E0C9D2]">Completed Projects</div>
              <div className="font-display text-2xl font-bold text-[#65DDA5]">
                {projects.filter((p) => p.status === 'completed').length}
              </div>
              <div className="text-[11px] text-[#C4AAB7]">Delivered & closed</div>
            </div>
          </>
        )}
      </section>

      {/* Main Sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Active Projects */}
        <section className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#FFF0F4]">Active Projects</h2>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#FF7FA8] hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <SkeletonCard />
          ) : projects.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="No projects yet"
              description="Start your first project to upload documents and generate an evidence-backed brief."
              action={
                <Link
                  to="/projects/new"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E85D87] px-4 py-2 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Start a Project
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {projects.slice(0, 5).map((p) => {
                const st = statuses[p.id];
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-semibold text-[#FFF0F4] truncate">
                          {p.name}
                        </span>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="text-xs text-[#C4AAB7] truncate">
                        {st?.version ? `Brief v${st.version}` : 'No brief generated yet'} •{' '}
                        {p.description || 'No description'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(p)}
                        className="rounded-xl border border-[#4B3041] bg-[#20131D] px-3 py-2 text-xs font-medium text-[#E0C9D2] hover:bg-[#382131]"
                      >
                        {(p as Project & { is_published?: boolean }).is_published
                          ? 'Unpublish'
                          : 'Publish'}
                      </button>
                      <Link
                        to={`/projects/${p.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#4B3041] bg-[#382131] px-3.5 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#45283A] shrink-0"
                      >
                        Open Project
                        <ArrowRight className="h-3.5 w-3.5 text-[#FF7FA8]" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Pending Actions & Recent Activity */}
        <aside className="space-y-5">
          <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#FFF0F4]">
              Freelancer Applications
            </h2>
            {applications.length === 0 ? (
              <p className="text-xs text-[#C4AAB7]">No freelancer applications received yet.</p>
            ) : (
              <div className="space-y-2.5">
                {applications.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-[#4B3041] bg-[#20131D] p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#FFF0F4] truncate">
                        {a.freelancer_name || 'Freelancer'} • {a.project_name || ''}
                      </span>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="text-[#E0C9D2] line-clamp-2">{a.cover_note}</p>
                    {a.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectApplicant(a)}
                          className="rounded-lg bg-[#E85D87] px-3 py-1 text-[11px] font-semibold text-[#20131D] hover:bg-[#FF7FA8]"
                        >
                          Select Freelancer
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectApplicant(a)}
                          className="rounded-lg border border-[#4B3041] bg-[#291923] px-3 py-1 text-[11px] text-[#E0C9D2] hover:bg-[#382131]"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#FFF0F4]">
              Pending Invitations
            </h2>
            {pendingInvitations.length === 0 ? (
              <p className="text-xs text-[#C4AAB7]">No pending project invitations.</p>
            ) : (
              <div className="space-y-2">
                {pendingInvitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-xl border border-[#4B3041] bg-[#20131D] p-3 space-y-2 text-xs"
                  >
                    <div className="text-[#FFF0F4] font-medium">
                      Project Invitation ({inv.role})
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleInvitationAction(inv.id, 'accept')}
                        className="rounded-lg bg-[#E85D87] px-3 py-1 text-[11px] font-semibold text-[#20131D] hover:bg-[#FF7FA8]"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInvitationAction(inv.id, 'decline')}
                        className="rounded-lg border border-[#4B3041] bg-[#291923] px-3 py-1 text-[11px] text-[#E0C9D2] hover:bg-[#382131]"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#FFF0F4]">Needs Your Attention</h2>
            {openClarifications.length === 0 && pendingDeliverables.length === 0 ? (
              <p className="text-xs text-[#C4AAB7]">
                You&apos;re all caught up. No pending clarifications or approvals.
              </p>
            ) : (
              <div className="space-y-2">
                {openClarifications.length > 0 && (
                  <Link
                    to="/clarifications"
                    className="flex items-center justify-between rounded-xl border border-[#4B3041] bg-[#20131D] p-3 text-xs hover:bg-[#382131] transition"
                  >
                    <span className="flex items-center gap-2 text-[#FFF0F4]">
                      <HelpCircle className="h-4 w-4 text-[#FFC16E]" />
                      {openClarifications.length} open clarification(s)
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#C4AAB7]" />
                  </Link>
                )}
                {pendingDeliverables.length > 0 && (
                  <Link
                    to="/deliverables"
                    className="flex items-center justify-between rounded-xl border border-[#4B3041] bg-[#20131D] p-3 text-xs hover:bg-[#382131] transition"
                  >
                    <span className="flex items-center gap-2 text-[#FFF0F4]">
                      <CheckCircle2 className="h-4 w-4 text-[#FF7FA8]" />
                      {pendingDeliverables.length} deliverable(s) in review
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#C4AAB7]" />
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#FFF0F4]">Recent Activity</h2>
            {projects.length === 0 ? (
              <p className="text-xs text-[#C4AAB7]">No recent project activity yet.</p>
            ) : (
              <div className="space-y-2.5">
                {projects.slice(0, 4).map((p) => (
                  <div key={p.id} className="flex items-start gap-2.5 text-xs">
                    <Clock className="h-3.5 w-3.5 text-[#FF7FA8] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[#FFF0F4] truncate">{p.name}</p>
                      <p className="text-[11px] text-[#C4AAB7]">
                        Updated {new Date(p.updated_at || p.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
