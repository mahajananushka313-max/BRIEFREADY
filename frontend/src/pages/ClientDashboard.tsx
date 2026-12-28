import {
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  HelpCircle,
  Plus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { SkeletonCard } from '../components/common/Skeleton';
import { StatusBadge } from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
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
  const { user } = useAuth();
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

  const displayName = user?.full_name?.trim() || user?.email?.split('@')[0] || 'there';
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
    <div className="space-y-8">
      {/* Section A: Editorial Welcome Header */}
      <header className="flex flex-col gap-4 border-b border-[#4B3041] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-landing-body text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E85D87]">
            Client Workspace
          </p>
          <h1 className="font-display text-[32px] font-bold leading-[38px] tracking-[-0.02em] text-[#FFF0F4] max-sm:text-[26px] max-sm:leading-[32px]">
            Welcome back, {displayName}.
          </h1>
          <p className="font-landing-body text-[14px] text-[#E0C9D2]">
            Keep your projects moving with clearer requirements, open clarifications, and timely decisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/directory"
            className="rounded-md border border-[#4B3041] bg-[#20131D] px-3.5 py-2 font-landing-body text-[13px] font-medium text-[#FFF0F4] hover:bg-[#382131] transition-colors"
          >
            Discover Freelancers
          </Link>
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#E85D87] px-4 py-2 font-landing-body text-[13px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            New Project
          </Link>
        </div>
      </header>

      {marketplaceNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#4B3041] bg-[#20131D] px-4 py-3 font-landing-body text-[13px] text-[#FFF0F4]">
          <span>
            Freelancer discovery is coming soon. For now, start a project to scope requirements and share your brief directly.
          </span>
          <button
            type="button"
            onClick={() => setMarketplaceNotice(false)}
            className="text-[#E85D87] hover:text-[#FF7FA8] shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Section B: At-a-Glance Summary */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        <section
          aria-label="Client project overview"
          className="grid grid-cols-2 divide-y divide-[#4B3041] rounded-xl border border-[#4B3041] bg-[#20131D] sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
          <div className="px-5 py-4">
            <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
              Active Projects
            </p>
            <p className="font-display mt-1 text-[26px] font-bold text-[#E85D87]">
              {activeProjects.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
              Open Clarifications
            </p>
            <p className="font-display mt-1 text-[26px] font-bold text-amber-300">
              {openClarifications.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
              Pending Deliverables
            </p>
            <p className="font-display mt-1 text-[26px] font-bold text-[#FFF0F4]">
              {pendingDeliverables.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
              Pending Invitations
            </p>
            <p className="font-display mt-1 text-[26px] font-bold text-[#FFF0F4]">
              {pendingInvitations.length}
            </p>
          </div>
        </section>
      )}

      {/* Section C: Your Projects (Primary Focus) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
            Your Projects
          </h2>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 font-landing-body text-[13px] font-medium text-[#E85D87] hover:text-[#FF7FA8] transition-colors"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {!loading && projects.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title="No projects yet"
            description="Create your first project to organize requirements, clarify scope, and collaborate with freelancers."
            action={
              <Link
                to="/projects/new"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#E85D87] px-3.5 py-2 text-xs font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Create First Project
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-[#4B3041] overflow-hidden rounded-xl border border-[#4B3041] bg-[#20131D]">
            {projects.map((project) => {
              const st = statuses[project.id];
              const projClars = openClarifications.filter((c) => c.project_id === project.id);
              const projDelivs = deliverables.filter((d) => d.project_id === project.id);
              const doneDelivs = projDelivs.filter((d) => d.status === 'completed').length;
              const isPublished = Boolean(
                (project as Project & { is_published?: boolean }).is_published
              );

              return (
                <div
                  key={project.id}
                  className="flex flex-col gap-3 px-5 py-4 hover:bg-[#291923] transition-colors sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        to={`/projects/${project.id}`}
                        className="font-display text-[15px] font-semibold text-[#FFF0F4] hover:text-[#E85D87] transition-colors truncate"
                      >
                        {project.name}
                      </Link>
                      <StatusBadge status={project.status} />
                      <span className="rounded-md border border-[#4B3041] bg-[#170F15] px-2 py-0.5 font-landing-body text-[11px] text-[#C4AAB7]">
                        {isPublished ? 'Published' : 'Private'}
                      </span>
                    </div>
                    <p className="font-landing-body text-[13px] text-[#C4AAB7]">
                      Analysis: <span className="text-[#E0C9D2]">{st ? st.status : 'idle'}</span> ·{' '}
                      {projClars.length} open clarifications · {doneDelivs}/{projDelivs.length}{' '}
                      deliverables done
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(project)}
                      className="rounded-md border border-[#4B3041] bg-[#170F15] px-3 py-1.5 font-landing-body text-[12px] font-medium text-[#E0C9D2] hover:bg-[#382131] transition-colors"
                    >
                      {isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                    <Link
                      to={`/projects/${project.id}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#4B3041] bg-[#291923] px-3 py-1.5 font-landing-body text-[12px] font-medium text-[#FFF0F4] hover:bg-[#382131] transition-colors"
                    >
                      Open Workspace
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section D & F: Pending Decisions & Collaboration Invitations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending Decisions */}
        <section className="rounded-xl border border-[#4B3041] bg-[#20131D] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[16px] font-semibold text-[#FFF0F4]">
              Pending Decisions
            </h2>
            <span className="font-landing-body text-[12px] text-[#C4AAB7]">
              {openClarifications.length + pendingDeliverables.length} items
            </span>
          </div>

          <div className="space-y-2.5">
            <Link
              to="/clarifications"
              className="flex items-center justify-between rounded-lg border border-[#4B3041] bg-[#170F15] px-4 py-3 hover:bg-[#291923] transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <HelpCircle className="h-4 w-4 text-amber-300" />
                <span className="font-landing-body text-[13px] font-medium text-[#FFF0F4]">
                  Open Clarifications
                </span>
              </div>
              <span className="font-display text-[14px] font-bold text-amber-300">
                {openClarifications.length}
              </span>
            </Link>

            <Link
              to="/deliverables"
              className="flex items-center justify-between rounded-lg border border-[#4B3041] bg-[#170F15] px-4 py-3 hover:bg-[#291923] transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="font-landing-body text-[13px] font-medium text-[#FFF0F4]">
                  Pending Deliverables
                </span>
              </div>
              <span className="font-display text-[14px] font-bold text-[#FFF0F4]">
                {pendingDeliverables.length}
              </span>
            </Link>
          </div>
        </section>

        {/* Collaboration Invitations */}
        <section className="rounded-xl border border-[#4B3041] bg-[#20131D] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[16px] font-semibold text-[#FFF0F4]">
              Collaboration Invitations
            </h2>
            <span className="font-landing-body text-[12px] text-[#C4AAB7]">
              {pendingInvitations.length} pending
            </span>
          </div>

          {pendingInvitations.length === 0 ? (
            <p className="font-landing-body text-[13px] text-[#C4AAB7]">
              No pending collaboration invitations.
            </p>
          ) : (
            <div className="divide-y divide-[#4B3041]">
              {pendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-landing-body text-[14px] font-medium text-[#FFF0F4] truncate">
                      Project Invitation
                    </p>
                    <p className="font-landing-body text-[12px] text-[#C4AAB7]">
                      Role: {inv.role}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleInvitationAction(inv.id, 'accept')}
                      className="rounded-md bg-[#E85D87] px-3 py-1.5 font-landing-body text-[12px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInvitationAction(inv.id, 'decline')}
                      className="rounded-md border border-[#4B3041] bg-[#291923] px-3 py-1.5 font-landing-body text-[12px] font-medium text-[#E0C9D2] hover:bg-[#382131] transition-colors"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Section E: Freelancer Applications (Secondary) */}
      <section className="space-y-4 border-t border-[#4B3041] pt-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
              Freelancer Applications
            </h2>
            <p className="font-landing-body text-[13px] text-[#C4AAB7]">
              Review incoming collaboration requests for your published projects.
            </p>
          </div>
          <span className="font-landing-body text-[12px] text-[#C4AAB7]">
            {applications.length} total
          </span>
        </div>

        {applications.length === 0 ? (
          <p className="font-landing-body text-[13px] text-[#C4AAB7]">
            No freelancer applications received yet.
          </p>
        ) : (
          <div className="divide-y divide-[#4B3041] rounded-xl border border-[#4B3041] bg-[#20131D]">
            {applications.map((app) => (
              <div
                key={app.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[15px] font-semibold text-[#FFF0F4]">
                      {app.freelancer_name || 'Freelancer Applicant'}
                    </span>
                    <StatusBadge status={app.status} />
                  </div>
                  {app.relevant_skills && (
                    <p className="font-landing-body text-[12px] text-[#E85D87]">
                      Skills: {app.relevant_skills}
                    </p>
                  )}
                  <p className="font-landing-body text-[13px] text-[#E0C9D2]">
                    {app.cover_note}
                  </p>
                </div>

                {app.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSelectApplicant(app)}
                      className="rounded-md bg-[#E85D87] px-3 py-1.5 font-landing-body text-[12px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectApplicant(app)}
                      className="rounded-md border border-[#4B3041] bg-[#291923] px-3 py-1.5 font-landing-body text-[12px] font-medium text-[#E0C9D2] hover:bg-[#382131] transition-colors"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
