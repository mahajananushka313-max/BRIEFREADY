import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  HelpCircle,
  Plus,
  Search,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { SkeletonCard } from '../components/common/Skeleton';
import { StatusBadge } from '../components/common/StatusBadge';
import { PortfolioHealthSection } from '../components/workspace/PortfolioHealthSection';
import { PortfolioRiskSection } from '../components/workspace/PortfolioRiskSection';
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

export function Dashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [statuses, setStatuses] = useState<Record<string, AnalysisStatus>>({});
  const [clarifications, setClarifications] = useState<Clarification[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [invitations, setInvitations] = useState<CollaboratorInvitation[]>([]);
  const [discoverProjects, setDiscoverProjects] = useState<Project[]>([]);
  const [myApplications, setMyApplications] = useState<ProjectApplication[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [applyingProjectId, setApplyingProjectId] = useState<string | null>(null);
  const [coverNote, setCoverNote] = useState('');
  const [relevantSkills, setRelevantSkills] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);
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
        collaborationService
          .listMyInvitations()
          .then(setInvitations)
          .catch(() => setInvitations([]));
        discoveryService
          .discoverProjects()
          .then(setDiscoverProjects)
          .catch(() => setDiscoverProjects([]));
        discoveryService
          .listMyApplications()
          .then(setMyApplications)
          .catch(() => setMyApplications([]));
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
  const pendingClarifications = clarifications.filter((c) => c.status === 'open').length;
  const completedDeliverables = deliverables.filter((d) => d.status === 'completed').length;
  const deliverablePct =
    deliverables.length > 0 ? Math.round((completedDeliverables / deliverables.length) * 100) : 0;
  const pendingInvitations = invitations.filter((i) => i.status === 'pending');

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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update invitation.');
    }
  }

  async function handleApply(projectId: string) {
    if (!coverNote.trim() || submittingApp) return;
    setSubmittingApp(true);
    try {
      const app = await discoveryService.apply(projectId, coverNote.trim(), relevantSkills.trim());
      setMyApplications((prev) => [app, ...prev]);
      setApplyingProjectId(null);
      setCoverNote('');
      setRelevantSkills('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit application.');
    } finally {
      setSubmittingApp(false);
    }
  }

  async function handleWithdraw(applicationId: string) {
    try {
      const updated = await discoveryService.withdraw(applicationId);
      setMyApplications((prev) => prev.map((a) => (a.id === applicationId ? updated : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to withdraw application.');
    }
  }

  const filteredDiscovery = discoverProjects.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8">
      {/* Section A: Editorial Welcome Header */}
      <header className="flex flex-col gap-4 border-b border-[#4B3041] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-landing-body text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E85D87]">
            Freelancer Workspace
          </p>
          <h1 className="font-display text-[32px] font-bold leading-[38px] tracking-[-0.02em] text-[#FFF0F4] max-sm:text-[26px] max-sm:leading-[32px]">
            Welcome back, {displayName}.
          </h1>
          <p className="font-landing-body text-[14px] text-[#E0C9D2]">
            Here&apos;s where your projects, invitations, and requirements stand today.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/projects"
            className="rounded-md border border-[#4B3041] bg-[#20131D] px-3.5 py-2 font-landing-body text-[13px] font-medium text-[#FFF0F4] hover:bg-[#382131] transition-colors"
          >
            All Projects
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

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Section B: At-a-Glance Summary */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        <section
          aria-label="Workspace summary"
          className="grid grid-cols-2 divide-y divide-[#4B3041] rounded-xl border border-[#4B3041] bg-[#20131D] sm:grid-cols-5 sm:divide-x sm:divide-y-0"
        >
          <div className="px-5 py-4">
            <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
              Active Projects
            </p>
            <p className="font-display mt-1 text-[26px] font-bold text-[#E85D87]">
              {activeCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
              Pending Invites
            </p>
            <p className="font-display mt-1 text-[26px] font-bold text-[#FFF0F4]">
              {pendingInvitations.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
              Applications
            </p>
            <p className="font-display mt-1 text-[26px] font-bold text-[#FFF0F4]">
              {myApplications.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
              Open Clarifications
            </p>
            <p className="font-display mt-1 text-[26px] font-bold text-amber-300">
              {pendingClarifications}
            </p>
          </div>
          <div className="col-span-2 px-5 py-4 sm:col-span-1">
            <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
              Deliverables Done
            </p>
            <p className="font-display mt-1 text-[26px] font-bold text-emerald-300">
              {deliverablePct}%
            </p>
          </div>
        </section>
      )}

      {/* Section C: Active Projects (Primary Focus) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
            Active Projects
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
            description="Create your first project, paste client notes or upload a document, and run requirement extraction."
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
            {projects.slice(0, 6).map((project) => {
              const st = statuses[project.id];
              const projDelivs = deliverables.filter((d) => d.project_id === project.id);
              const doneDelivs = projDelivs.filter((d) => d.status === 'completed').length;
              const progress =
                projDelivs.length > 0 ? Math.round((doneDelivs / projDelivs.length) * 100) : 0;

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
                    </div>
                    <p className="font-landing-body text-[13px] text-[#C4AAB7] truncate">
                      {project.client_name || 'No client specified'} · Analysis:{' '}
                      <span className="text-[#E0C9D2]">{st ? st.status : 'idle'}</span> ·{' '}
                      {progress}% deliverables
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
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

      {/* Section D: Attention Required & Portfolio Intelligence */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 space-y-4">
          <h2 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
            Attention Required
          </h2>

          {/* Pending Collaboration Invitations */}
          <div className="rounded-xl border border-[#4B3041] bg-[#20131D] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[14px] font-semibold text-[#FFF0F4]">
                Pending Collaboration Invitations
              </h3>
              <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                {pendingInvitations.length} pending
              </span>
            </div>

            {pendingInvitations.length === 0 ? (
              <p className="font-landing-body text-[13px] text-[#C4AAB7]">
                No pending collaboration invitations right now.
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
                        Invited as {inv.role}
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
          </div>

          <PortfolioHealthSection />
          <PortfolioRiskSection />
        </section>

        {/* Recent Activity & Quick Links */}
        <section className="space-y-4">
          <h2 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
            Recent Activity
          </h2>
          <div className="rounded-xl border border-[#4B3041] bg-[#20131D] p-5 space-y-3">
            {projects.length === 0 ? (
              <p className="font-landing-body text-[13px] text-[#C4AAB7]">
                No recent activity yet.
              </p>
            ) : (
              projects.slice(0, 5).map((p) => {
                const st = statuses[p.id];
                return (
                  <div key={p.id} className="flex items-start gap-2.5 text-xs">
                    {st?.status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 mt-0.5 text-[#E85D87] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <Link
                        to={`/projects/${p.id}`}
                        className="font-landing-body text-[13px] font-medium text-[#FFF0F4] hover:text-[#E85D87] truncate block"
                      >
                        {p.name}
                      </Link>
                      <span className="font-landing-body text-[11px] text-[#C4AAB7]">
                        {st?.version ? `Analysis v${st.version} (${st.status})` : 'Workspace created'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}

            <div className="pt-3 border-t border-[#4B3041] grid grid-cols-2 gap-2">
              <Link
                to="/clarifications"
                className="flex items-center gap-1.5 rounded-md border border-[#4B3041] bg-[#291923] px-2.5 py-2 font-landing-body text-[12px] text-[#FFF0F4] hover:bg-[#382131] transition-colors"
              >
                <HelpCircle className="h-3.5 w-3.5 text-amber-300" />
                Clarifications
              </Link>
              <Link
                to="/deliverables"
                className="flex items-center gap-1.5 rounded-md border border-[#4B3041] bg-[#291923] px-2.5 py-2 font-landing-body text-[12px] text-[#FFF0F4] hover:bg-[#382131] transition-colors"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Deliverables
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Section E: Project Discovery (Secondary) */}
      <section className="space-y-4 border-t border-[#4B3041] pt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
              Project Discovery
            </h2>
            <p className="font-landing-body text-[13px] text-[#C4AAB7]">
              Explore published client briefs and submit collaboration applications.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#C4AAB7]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter published projects..."
              aria-label="Filter published projects"
              className="w-full rounded-md border border-[#4B3041] bg-[#20131D] py-2 pl-8 pr-3 font-landing-body text-[13px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
            />
          </div>
        </div>

        {filteredDiscovery.length === 0 ? (
          <p className="font-landing-body text-[13px] text-[#C4AAB7]">
            No published projects match your filter.
          </p>
        ) : (
          <div className="divide-y divide-[#4B3041] rounded-xl border border-[#4B3041] bg-[#20131D]">
            {filteredDiscovery.map((proj) => {
              const existingApp = myApplications.find((a) => a.project_id === proj.id);
              const isApplying = applyingProjectId === proj.id;

              return (
                <div key={proj.id} className="p-5 space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <h3 className="font-display text-[15px] font-semibold text-[#FFF0F4]">
                        {proj.name}
                      </h3>
                      <p className="font-landing-body text-[13px] text-[#E0C9D2] line-clamp-2">
                        {proj.description || 'No project description provided.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {existingApp ? (
                        <div className="flex items-center gap-2">
                          <StatusBadge status={existingApp.status} />
                          {existingApp.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleWithdraw(existingApp.id)}
                              className="rounded-md border border-[#4B3041] bg-[#291923] px-3 py-1.5 font-landing-body text-[12px] text-[#E0C9D2] hover:bg-[#382131]"
                            >
                              Withdraw
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setApplyingProjectId(isApplying ? null : proj.id)
                          }
                          className="rounded-md bg-[#E85D87] px-3.5 py-1.5 font-landing-body text-[12px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors"
                        >
                          {isApplying ? 'Cancel' : 'Apply'}
                        </button>
                      )}
                    </div>
                  </div>

                  {isApplying && (
                    <div className="mt-3 space-y-3 rounded-lg border border-[#4B3041] bg-[#170F15] p-4">
                      <textarea
                        value={coverNote}
                        onChange={(e) => setCoverNote(e.target.value)}
                        rows={3}
                        placeholder="Short cover note explaining your relevant experience..."
                        className="w-full rounded-md border border-[#4B3041] bg-[#20131D] px-3 py-2 font-landing-body text-[13px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={relevantSkills}
                        onChange={(e) => setRelevantSkills(e.target.value)}
                        placeholder="Relevant skills (comma-separated)"
                        className="w-full rounded-md border border-[#4B3041] bg-[#20131D] px-3 py-2 font-landing-body text-[13px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={submittingApp || !coverNote.trim()}
                          onClick={() => handleApply(proj.id)}
                          className="rounded-md bg-[#E85D87] px-4 py-1.5 font-landing-body text-[12px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] disabled:opacity-50 transition-colors"
                        >
                          {submittingApp ? 'Submitting...' : 'Submit Application'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
