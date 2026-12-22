import {
  ArrowUpRight,
  FolderKanban,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { SkeletonRows } from '../components/common/Skeleton';
import { StatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/Toast';
import { InteractiveCard } from '../components/workspace/InteractiveCard';
import { projectService } from '../services/projectService';
import type { Project } from '../types';

type SortBy = 'updated_desc' | 'created_desc' | 'name_asc';

export function Projects() {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortBy>('updated_desc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  async function loadProjects() {
    setLoading(true);
    try {
      setProjects(await projectService.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProjects();
  }, []);

  async function handleRename(projectId: string) {
    if (!editName.trim()) return;
    try {
      const updated = await projectService.update(projectId, { name: editName.trim() });
      setProjects((prev) => prev.map((p) => (p.id === projectId ? updated : p)));
      setEditingId(null);
      showToast('Project renamed.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to rename project.', 'error');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await projectService.remove(deleteTarget.id);
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      showToast(`Deleted "${deleteTarget.name}".`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete project.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  }

  const filtered = projects
    .filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.client_name || '').toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'created_desc')
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F4F1FA]">
            Projects
          </h1>
          <p className="mt-0.5 text-xs text-[#A4A2AF]">
            Manage client workspaces, source documents, and generated briefs.
          </p>
        </div>
        <Link
          to="/projects/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          New Project
        </Link>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#A4A2AF]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project or client name..."
            className="w-full rounded-lg border border-white/[0.09] bg-[#191B24] py-2 pl-9 pr-3 text-xs text-[#F4F1FA] placeholder-[#A4A2AF]/60 focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-white/[0.09] bg-[#191B24] px-3 py-2 text-xs text-[#F4F1FA] focus:border-[#8B5CF6] focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            aria-label="Sort projects"
            className="rounded-lg border border-white/[0.09] bg-[#191B24] px-3 py-2 text-xs text-[#F4F1FA] focus:border-[#8B5CF6] focus:outline-none"
          >
            <option value="updated_desc">Recently updated</option>
            <option value="created_desc">Newest created</option>
            <option value="name_asc">Name (A–Z)</option>
          </select>

          <div className="inline-flex rounded-lg border border-white/[0.09] bg-[#191B24] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`rounded-md p-1.5 ${
                viewMode === 'grid' ? 'bg-[#20222D] text-[#A78BFA]' : 'text-[#A4A2AF]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`rounded-md p-1.5 ${
                viewMode === 'list' ? 'bg-[#20222D] text-[#A78BFA]' : 'text-[#A4A2AF]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <SkeletonRows />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No matching projects"
          description="Try adjusting your search or create a new project."
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => (
            <InteractiveCard
              key={project.id}
              className="p-4 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  {editingId === project.id ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full rounded border border-white/20 bg-[#0D0E12] px-2 py-1 text-xs text-[#F4F1FA]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRename(project.id)}
                        className="text-[11px] text-[#A78BFA]"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-[11px] text-[#A4A2AF]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <Link
                      to={`/projects/${project.id}`}
                      className="font-display text-sm font-semibold text-[#F4F1FA] hover:text-[#A78BFA] truncate"
                    >
                      {project.name}
                    </Link>
                  )}
                  <StatusBadge status={project.status} />
                </div>
                <p className="text-xs text-[#A4A2AF] truncate">
                  {project.client_name || 'No client specified'}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.07]">
                <Link
                  to={`/projects/${project.id}`}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A78BFA] hover:underline"
                >
                  Open Workspace <ArrowUpRight className="h-3 w-3" />
                </Link>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(project.id);
                      setEditName(project.name);
                    }}
                    aria-label={`Rename ${project.name}`}
                    className="rounded p-1.5 text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(project)}
                    aria-label={`Delete ${project.name}`}
                    className="rounded p-1.5 text-[#A4A2AF] hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </InteractiveCard>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-white/[0.09] bg-[#191B24]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.09] bg-[#13151C] uppercase text-[#A4A2AF]">
              <tr>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((project) => (
                <tr key={project.id} className="hover:bg-[#20222D]/60">
                  <td className="px-4 py-3">
                    {editingId === project.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="rounded border border-white/20 bg-[#0D0E12] px-2 py-1 text-xs text-[#F4F1FA]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRename(project.id)}
                          className="text-xs text-[#A78BFA]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="text-xs text-[#A4A2AF]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <Link
                        to={`/projects/${project.id}`}
                        className="font-medium text-[#F4F1FA] hover:text-[#A78BFA]"
                      >
                        {project.name}
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#A4A2AF]">{project.client_name || '—'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={project.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(project.id);
                          setEditName(project.name);
                        }}
                        aria-label={`Rename ${project.name}`}
                        className="rounded p-1.5 text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(project)}
                        aria-label={`Delete ${project.name}`}
                        className="rounded p-1.5 text-[#A4A2AF] hover:bg-rose-500/10 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? All source documents, analysis runs, requirements, and briefs will be permanently removed.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
