import { ExternalLink, Search, UserPlus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../components/common/Toast';
import { directoryService, type FreelancerProfile } from '../services/directoryService';
import { projectService } from '../services/projectService';
import type { Project } from '../types';

export function FreelancerDirectory() {
  const { showToast } = useToast();
  const [freelancers, setFreelancers] = useState<FreelancerProfile[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [q, setQ] = useState('');
  const [availability, setAvailability] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteTarget, setInviteTarget] = useState<FreelancerProfile | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [inviting, setInviting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [list, projs] = await Promise.all([
        directoryService.listFreelancers({ q: q || undefined, availability: availability || undefined }),
        projectService.list().catch(() => []),
      ]);
      setFreelancers(list);
      setProjects(projs);
      if (projs.length > 0 && !selectedProjectId) {
        setSelectedProjectId(projs[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load freelancer directory.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [availability]);

  async function handleInvite() {
    if (!inviteTarget || !selectedProjectId || inviting) return;
    setInviting(true);
    try {
      await directoryService.inviteToProject(inviteTarget.id, selectedProjectId);
      showToast(`Invitation sent to ${inviteTarget.full_name}.`, 'success');
      setInviteTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send invitation.', 'error');
    } finally {
      setInviting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#FFF0F4]">Discover Freelancers</h1>
          <p className="text-xs text-[#E0C9D2]">
            Find experienced collaborators and invite them to your BriefReady projects.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#C4AAB7] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search name or skills..."
              className="rounded-lg border border-[#4B3041] bg-[#24151F] pl-8 pr-3 py-1.5 text-xs text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
            />
          </div>
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="rounded-lg border border-[#4B3041] bg-[#24151F] px-3 py-1.5 text-xs text-[#FFF0F4] focus:border-[#FF7FA8] focus:outline-none"
          >
            <option value="">All Availability</option>
            <option value="Available">Available</option>
            <option value="Limited">Limited</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : freelancers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No discoverable freelancers found"
          description="Try clearing your search filters, or invite a freelancer directly by email inside your project workspace."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {freelancers.map((f) => (
            <div
              key={f.id}
              className="rounded-2xl border border-[#4B3041] bg-[#291923] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#FFF0F4]">
                      {f.full_name}
                    </h2>
                    <p className="text-xs text-[#FF7FA8]">
                      {f.professional_title || 'Freelancer'}
                    </p>
                  </div>
                  <span className="rounded-md border border-[#4B3041] bg-[#20131D] px-2 py-0.5 text-[10px] text-[#E0C9D2]">
                    {f.availability}
                  </span>
                </div>
                {f.bio && <p className="text-xs text-[#E0C9D2] line-clamp-3">{f.bio}</p>}
                {f.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {f.skills.slice(0, 6).map((s) => (
                      <span
                        key={s}
                        className="rounded-md bg-[#382131] px-2 py-0.5 text-[10px] text-[#FFF0F4]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#4B3041]">
                {f.portfolio_url ? (
                  <a
                    href={f.portfolio_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#E0C9D2] hover:text-[#FFF0F4]"
                  >
                    Portfolio <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="text-[11px] text-[#C4AAB7]">{f.experience_level || ''}</span>
                )}
                <button
                  type="button"
                  onClick={() => setInviteTarget(f)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3 py-1.5 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Invite to Project
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {inviteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#4B3041] bg-[#291923] p-5 space-y-4 shadow-2xl">
            <h3 className="font-display text-base font-semibold text-[#FFF0F4]">
              Invite {inviteTarget.full_name}
            </h3>
            {projects.length === 0 ? (
              <p className="text-xs text-[#E0C9D2]">
                Create a project first before sending a collaboration invitation.
              </p>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#E0C9D2] mb-1.5">
                  Select Project
                </label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full rounded-lg border border-[#4B3041] bg-[#24151F] px-3 py-2 text-xs text-[#FFF0F4] focus:border-[#FF7FA8] focus:outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInviteTarget(null)}
                className="rounded-lg border border-[#4B3041] bg-[#20131D] px-3.5 py-1.5 text-xs text-[#E0C9D2] hover:bg-[#382131]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={projects.length === 0 || inviting}
                onClick={handleInvite}
                className="rounded-lg bg-[#E85D87] px-4 py-1.5 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8] disabled:opacity-50"
              >
                {inviting ? 'Sending...' : 'Send Invitation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
