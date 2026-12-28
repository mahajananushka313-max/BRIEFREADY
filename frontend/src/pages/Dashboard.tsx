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
  const completedCount = projects.filter((p) => p.status === 'completed').length;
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
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-2xl border border-[#4B3041] bg-[#20131D] p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#E85D87]/15 blur-3xl" />
        <div className="relative space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#E85D87]">
            <Sparkles className="h-3.5 w-3.5" />
            Welcome back, {displayName}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FFF0F4]">
            Let&apos;s turn conversations into clarity.
          </h1>
          <p className="text-xs text-[#E0C9D2]">
            Your projects, decisions and possibilities — all in one place.
          </p>
        </div>
        <div className="relative flex items-center gap-2 shrink-0">
          <Link
            to="/projects"
            className="rounded-lg border border-[#4B3041] bg-[#291923] px-3.5 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#20131D] transition-colors"
          >
            All Projects
          </Link>
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-4 py-2 text-xs font-semibold text-[#20131D] shadow-lg shadow-[#E85D87]/20 hover:bg-[#FF7FA8] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Project
          </Link>
        </div>
      </header>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-xl border border-[#4B3041] bg-[#291923] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#E0C9D2]">
              Total Projects
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-[#FFF0F4]">
              {projects.length}
            </p>
          </div>
          <div className="rounded-xl border border-[#4B3041] bg-[#291923] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#E0C9D2]">
              Active
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-[#E85D87]">{activeCount}</p>
          </div>
          <div className="rounded-xl border border-[#4B3041] bg-[#291923] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#E0C9D2]">
              Completed
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-emerald-300">
              {completedCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#4B3041] bg-[#291923] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#E0C9D2]">
              Pending Clarifications
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-amber-300">
              {pendingClarifications}
            </p>
          </div>
          <div className="col-span-2 lg:col-span-1 rounded-xl border border-[#4B3041] bg-[#291923] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#E0C9D2]">
              Deliverables Done
            </p>
            <p className="font-display mt-1.5 text-2xl font-bold text-[#FFF0F4]">
              {deliverablePct}%
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#FFF0F4]">Recent Projects</h2>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#E85D87] hover:underline"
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3.5 py-2 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8] transition-colors"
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
                    className="group rounded-xl border border-[#4B3041] bg-[#291923] p-4 hover:border-[#E85D87]/40 hover:bg-[#20131D] transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#FFF0F4] group-hover:text-[#E85D87]">
                          {project.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-[#E0C9D2]">
                          {project.client_name || 'No client specified'}
                        </p>
                      </div>
                      <StatusBadge status={project.status} />
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-[#E0C9D2]">
                        <span>Analysis: {st ? st.status : 'idle'}</span>
                        <span>{progress}% deliverables</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#170F15]">
                        <div
                          className="h-full rounded-full bg-[#E85D87] transition-all"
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
          <h2 className="font-display text-sm font-semibold text-[#FFF0F4]">Recent Activity</h2>
          <div className="rounded-xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
            {projects.length === 0 ? (
              <p className="text-xs text-[#E0C9D2]">No recent activity yet.</p>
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
                        className="font-medium text-[#FFF0F4] hover:text-[#E85D87] truncate block"
                      >
                        {p.name}
                      </Link>
                      <span className="text-[11px] text-[#E0C9D2]">
                        {st?.version ? `Analysis v${st.version} (${st.status})` : 'Workspace created'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}

            <div className="pt-2 border-t border-[#4B3041] grid grid-cols-2 gap-2">
              <Link
                to="/clarifications"
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#20131D] px-2.5 py-2 text-[11px] text-[#FFF0F4] hover:border-[#E85D87]/40"
              >
                <HelpCircle className="h-3.5 w-3.5 text-amber-300" />
                Clarifications
              </Link>
              <Link
                to="/briefs"
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#20131D] px-2.5 py-2 text-[11px] text-[#FFF0F4] hover:border-[#E85D87]/40"
              >
                <FileText className="h-3.5 w-3.5 text-[#E85D87]" />
                Brief Library
              </Link>
            </div>
          </div>
        </section>
      </div>

      <PortfolioHealthSection />

      <PortfolioRiskSection />

      {/* Discover Projects */}
      <section className="rounded-2xl border border-[#4B3041] bg-[#291923] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#FFF0F4]">
              Discover Projects
            </h2>
            <p className="text-xs text-[#C4AAB7]">
              Browse published client projects and apply to collaborate.
            </p>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search published projects..."
            className="w-full sm:w-64 rounded-lg border border-[#4B3041] bg-[#24151F] px-3 py-1.5 text-xs text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
          />
        </div>

        {filteredDiscovery.length === 0 ? (
          <p className="text-xs text-[#C4AAB7]">No published client projects match your search.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredDiscovery.map((p) => {
              const existingApp = myApplications.find(
                (a) => a.project_id === p.id && a.status !== 'withdrawn'
              );
              const isApplying = applyingProjectId === p.id;
              return (
                <div
                  key={p.id}
                  className="rounded-xl border border-[#4B3041] bg-[#20131D] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-display text-sm font-semibold text-[#FFF0F4] truncate">
                        {p.name}
                      </div>
                      {p.category && (
                        <span className="text-[10px] uppercase tracking-wider text-[#FF7FA8]">
                          {p.category}
                        </span>
                      )}
                    </div>
                    {existingApp ? (
                      <StatusBadge status={existingApp.status} />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setApplyingProjectId(isApplying ? null : p.id)}
                        className="rounded-lg bg-[#E85D87] px-3 py-1 text-[11px] font-semibold text-[#20131D] hover:bg-[#FF7FA8] shrink-0"
                      >
                        {isApplying ? 'Cancel' : 'Apply'}
                      </button>
                    )}
                  </div>
                  {p.description && (
                    <p className="text-xs text-[#E0C9D2] line-clamp-2">{p.description}</p>
                  )}
                  {isApplying && (
                    <div className="space-y-2 pt-2 border-t border-[#4B3041]">
                      <textarea
                        rows={2}
                        value={coverNote}
                        onChange={(e) => setCoverNote(e.target.value)}
                        placeholder="Short introduction and how you can help..."
                        className="w-full rounded-lg border border-[#4B3041] bg-[#24151F] px-3 py-1.5 text-xs text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={relevantSkills}
                        onChange={(e) => setRelevantSkills(e.target.value)}
                        placeholder="Relevant skills (optional)"
                        className="w-full rounded-lg border border-[#4B3041] bg-[#24151F] px-3 py-1.5 text-xs text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!coverNote.trim() || submittingApp}
                        onClick={() => handleApply(p.id)}
                        className="rounded-lg bg-[#E85D87] px-3.5 py-1.5 text-[11px] font-semibold text-[#20131D] hover:bg-[#FF7FA8] disabled:opacity-50"
                      >
                        {submittingApp ? 'Submitting...' : 'Submit Application'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* My Applications */}
      {myApplications.length > 0 && (
        <section className="rounded-2xl border border-[#4B3041] bg-[#291923] p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-[#FFF0F4]">My Applications</h2>
          <div className="space-y-2">
            {myApplications.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-[#4B3041] bg-[#20131D] px-4 py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#FFF0F4] truncate">
                    {a.project_name || a.project_id}
                  </div>
                  <div className="text-[11px] text-[#C4AAB7] truncate">{a.cover_note}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={a.status} />
                  {(a.status === 'pending' || a.status === 'shortlisted') && (
                    <button
                      type="button"
                      onClick={() => handleWithdraw(a.id)}
                      className="text-[#FF7185] hover:underline text-[11px]"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {pendingInvitations.length > 0 && (
        <section className="rounded-2xl border border-[#4B3041] bg-[#291923] p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-[#FFF0F4]">
            Pending Project Invitations
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pendingInvitations.map((inv) => (
              <div
                key={inv.id}
                className="rounded-xl border border-[#4B3041] bg-[#20131D] p-3.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#FFF0F4] truncate">
                    Project Invitation ({inv.role})
                  </div>
                  <div className="text-[11px] text-[#C4AAB7]">
                    Invited {new Date(inv.invited_at).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleInvitationAction(inv.id, 'accept')}
                    className="rounded-lg bg-[#E85D87] px-3 py-1.5 text-[11px] font-semibold text-[#20131D] hover:bg-[#FF7FA8]"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInvitationAction(inv.id, 'decline')}
                    className="rounded-lg border border-[#4B3041] bg-[#291923] px-3 py-1.5 text-[11px] text-[#E0C9D2] hover:bg-[#382131]"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
