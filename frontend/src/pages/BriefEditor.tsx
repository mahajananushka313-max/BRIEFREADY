import { Download, FileText, Save, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/Toast';
import { ProjectTabs } from '../components/layout/ProjectTabs';
import { projectService } from '../services/projectService';
import { briefService } from '../services/workspaceService';
import type { Brief } from '../types';

export function BriefEditor() {
  const { projectId = '' } = useParams();
  const { showToast } = useToast();
  const [projectName, setProjectName] = useState('Project');
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [activeBrief, setActiveBrief] = useState<Brief | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState('draft');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [proj, list] = await Promise.all([
          projectService.get(projectId),
          briefService.list(projectId),
        ]);
        setProjectName(proj.name);
        setBriefs(list);
        if (list.length > 0) {
          setActiveBrief(list[0]);
          setTitle(list[0].title);
          setContent(list[0].content_markdown);
          setStatus(list[0].status);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load briefs.');
      } finally {
        setLoading(false);
      }
    }
    if (projectId) load();
  }, [projectId]);

  async function handleGenerate() {
    setError(null);
    try {
      const created = await briefService.generate(projectId);
      setBriefs((prev) => [created, ...prev]);
      setActiveBrief(created);
      setTitle(created.title);
      setContent(created.content_markdown);
      setStatus(created.status);
      showToast(`Generated Brief v${created.version}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to generate brief.', 'error');
    }
  }

  async function handleSave() {
    if (!activeBrief) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await briefService.update(activeBrief.id, {
        title,
        content_markdown: content,
        status,
      });
      setActiveBrief(updated);
      setBriefs((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      showToast('Brief saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save brief.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-sm text-[#E0C9D2]">Loading brief editor...</div>;

  return (
    <div className="space-y-5">
      <div className="no-print space-y-3">
        <Breadcrumbs
          items={[
            { label: 'Projects', to: '/projects' },
            { label: projectName, to: `/projects/${projectId}` },
            { label: 'Project Brief' },
          ]}
        />
        <ProjectTabs projectId={projectId} activeSection="brief" />
      </div>

      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#FFF0F4]">Project Brief</h1>
          <p className="mt-0.5 text-xs text-[#E0C9D2]">
            Refine, finalize, and export your structured project brief to PDF.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeBrief && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#4B3041] bg-[#291923] px-3 py-1.5 text-xs font-medium text-[#FFF0F4] hover:bg-[#20131D]"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>
          )}
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3.5 py-1.5 text-xs font-medium text-[#FFF0F4] hover:bg-[#FF7FA8]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            New Brief Version
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {!activeBrief ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No brief generated yet"
          description="Generate an initial brief version to start editing."
          action={
            <button
              type="button"
              onClick={handleGenerate}
              className="rounded-lg bg-[#E85D87] px-4 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#FF7FA8]"
            >
              Generate Brief
            </button>
          }
        />
      ) : (
        <div className="space-y-4 rounded-xl border border-[#4B3041]/80 bg-[#291923] p-5">
          <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm font-medium text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
            />
            <div className="flex items-center gap-2.5">
              <StatusBadge status={status} />
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label="Brief status"
                className="rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-xs text-[#FFF0F4]"
              >
                <option value="draft">Draft</option>
                <option value="final">Final</option>
              </select>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3.5 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#FF7FA8] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>

          <textarea
            rows={16}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-lg border border-[#4B3041] bg-[#170F15] p-4 font-mono text-xs leading-relaxed text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
          />

          {briefs.length > 1 && (
            <div className="no-print text-xs text-[#E0C9D2]">
              Versions available: {briefs.map((b) => `v${b.version}`).join(', ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
