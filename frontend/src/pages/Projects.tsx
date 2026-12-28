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
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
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
    <div className="space-y-6">
      {/* Page Header */}
      <header className="flex flex-col gap-4 border-b border-[#4B3041] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-[32px] font-bold leading-[38px] tracking-[-0.02em] text-[#FFF0F4] max-sm:text-[26px] max-sm:leading-[32px]">
            Projects
          </h1>
          <p className="font-landing-body text-[14px] text-[#E0C9D2]">
            Manage client workspaces, source documents, and generated briefs.
          </p>
        </div>
        <Link
          to="/projects/new"
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#E85D87] px-4 py-2 font-landing-body text-[13px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          New Project
        </Link>
      </header>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Project Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#C4AAB7]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project or client name..."
            aria-label="Search projects"
            className="w-full rounded-md border border-[#4B3041] bg-[#20131D] py-2 pl-9 pr-3 font-landing-body text-[13px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-md border border-[#4B3041] bg-[#20131D] px-3 py-2 font-landing-body text-[13px] text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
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
            className="rounded-md border border-[#4B3041] bg-[#20131D] px-3 py-2 font-landing-body text-[13px] text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
          >
            <option value="updated_desc">Recently updated</option>
            <option value="created_desc">Newest created</option>
            <option value="name_asc">Name (A–Z)</option>
          </select>

          <div className="inline-flex rounded-md border border-[#4B3041] bg-[#20131D] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`rounded p-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#291923] text-[#E85D87]'
                  : 'text-[#C4AAB7] hover:text-[#FFF0F4]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`rounded p-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#291923] text-[#E85D87]'
                  : 'text-[#C4AAB7] hover:text-[#FFF0F4]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Projects Content */}
      {loading ? (
        <SkeletonRows />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Create your first project to organize source documents, clarify scope, and build an evidence-backed brief.'
              : 'Try adjusting your search or status filter.'
          }
          action={
            projects.length === 0 ? (
              <Link
                to="/projects/new"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#E85D87] px-4 py-2 font-landing-body text-[13px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Create First Project
              </Link>
            ) : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => (
            <div
              key={project.id}
              className="flex flex-col justify-between space-y-4 rounded-xl border border-[#4B3041] bg-[#20131D] p-5 hover:bg-[#291923] transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  {editingId === project.id ? (
                    <div className="flex flex-1 items-center gap-1.5">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full rounded border border-[#4B3041] bg-[#170F15] px-2 py-1 font-landing-body text-[13px] text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRename(project.id)}
                        className="font-landing-body text-[12px] font-medium text-[#E85D87] hover:text-[#FF7FA8]"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="font-landing-body text-[12px] text-[#C4AAB7] hover:text-[#FFF0F4]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <Link
                      to={`/projects/${project.id}`}
                      className="font-display text-[16px] font-semibold text-[#FFF0F4] hover:text-[#E85D87] transition-colors truncate"
                    >
                      {project.name}
                    </Link>
                  )}
                  <StatusBadge status={project.status} />
                </div>
                <p className="font-landing-body text-[13px] text-[#C4AAB7] truncate">
                  {project.client_name || 'No client specified'}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-[#4B3041] pt-3">
                <Link
                  to={`/projects/${project.id}`}
                  className="inline-flex items-center gap-1 font-landing-body text-[12px] font-medium text-[#E85D87] hover:text-[#FF7FA8] transition-colors"
                >
                  Open Workspace <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(project.id);
                      setEditName(project.name);
                    }}
                    aria-label={`Rename ${project.name}`}
                    className="rounded p-1.5 text-[#C4AAB7] hover:bg-[#382131] hover:text-[#FFF0F4] transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(project)}
                    aria-label={`Delete ${project.name}`}
                    className="rounded p-1.5 text-[#C4AAB7] hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-[#4B3041] overflow-hidden rounded-xl border border-[#4B3041] bg-[#20131D]">
          {filtered.map((project) => (
            <div
              key={project.id}
              className="flex flex-col gap-3 px-5 py-4 hover:bg-[#291923] transition-colors sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  {editingId === project.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="rounded border border-[#4B3041] bg-[#170F15] px-2 py-1 font-landing-body text-[13px] text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRename(project.id)}
                        className="font-landing-body text-[12px] font-medium text-[#E85D87] hover:text-[#FF7FA8]"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="font-landing-body text-[12px] text-[#C4AAB7] hover:text-[#FFF0F4]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <Link
                      to={`/projects/${project.id}`}
                      className="font-display text-[15px] font-semibold text-[#FFF0F4] hover:text-[#E85D87] transition-colors truncate"
                    >
                      {project.name}
                    </Link>
                  )}
                  <StatusBadge status={project.status} />
                </div>
                <p className="font-landing-body text-[13px] text-[#C4AAB7] truncate">
                  {project.client_name || 'No client specified'} · Updated{' '}
                  {new Date(project.updated_at).toLocaleDateString()}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/projects/${project.id}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#4B3041] bg-[#291923] px-3 py-1.5 font-landing-body text-[12px] font-medium text-[#FFF0F4] hover:bg-[#382131] transition-colors"
                >
                  Open Workspace
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(project.id);
                    setEditName(project.name);
                  }}
                  aria-label={`Rename ${project.name}`}
                  className="rounded p-1.5 text-[#C4AAB7] hover:bg-[#382131] hover:text-[#FFF0F4] transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(project)}
                  aria-label={`Delete ${project.name}`}
                  className="rounded p-1.5 text-[#C4AAB7] hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete project"
        description={`Are you sure you want to delete "${deleteTarget?.name || ''}"? This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
