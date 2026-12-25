import { FileText, Play, Sparkles, Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/Toast';
import { ProjectTabs } from '../components/layout/ProjectTabs';
import { LifecycleIntelligencePanel } from '../components/workspace/LifecycleIntelligencePanel';
import { Round3IntelligencePanel } from '../components/workspace/Round3IntelligencePanel';
import { analysisService } from '../services/analysisService';
import { projectService } from '../services/projectService';
import { documentService } from '../services/workspaceService';
import type { AnalysisRun, Project, SourceDocument } from '../types';

export function ProjectDetails() {
  const { projectId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [project, setProject] = useState<Project | null>(null);
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [runs, setRuns] = useState<AnalysisRun[]>([]);
  const [pastedText, setPastedText] = useState('');
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteDocTarget, setDeleteDocTarget] = useState<SourceDocument | null>(null);

  const activeSection = searchParams.get('tab') === 'documents' ? 'documents' : 'overview';

  async function loadWorkspace() {
    setLoading(true);
    try {
      const [proj, docs, runList] = await Promise.all([
        projectService.get(projectId),
        documentService.list(projectId),
        analysisService.listRuns(projectId),
      ]);
      setProject(proj);
      setDocuments(docs);
      setRuns(runList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load project workspace.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (projectId) loadWorkspace();
  }, [projectId]);

  async function handleFileUpload(file: File | null) {
    if (!file) return;
    setError(null);
    try {
      const doc = await documentService.upload(projectId, file);
      setDocuments((prev) => [doc, ...prev]);
      showToast(`Uploaded "${doc.filename}".`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'File upload failed.', 'error');
    }
  }

  async function handleAddText() {
    if (!pastedText.trim()) return;
    setError(null);
    try {
      const doc = await documentService.createText(projectId, 'notes.txt', pastedText.trim());
      setDocuments((prev) => [doc, ...prev]);
      setPastedText('');
      showToast('Added text source.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save text.', 'error');
    }
  }

  async function confirmDeleteDoc() {
    if (!deleteDocTarget) return;
    try {
      await documentService.remove(deleteDocTarget.id);
      setDocuments((prev) => prev.filter((d) => d.id !== deleteDocTarget.id));
      showToast(`Deleted "${deleteDocTarget.filename}".`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete document.', 'error');
    } finally {
      setDeleteDocTarget(null);
    }
  }

  async function handleRunAnalysis() {
    setRunning(true);
    setError(null);
    try {
      await analysisService.run(projectId);
      showToast('Analysis completed.', 'success');
      navigate(`/projects/${projectId}/analysis`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Analysis failed.', 'error');
      await loadWorkspace();
    } finally {
      setRunning(false);
    }
  }

  if (loading) return <div className="text-sm text-slate-400">Loading workspace...</div>;
  if (!project) return <ErrorBanner message={error || 'Project not found.'} />;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs
          items={[
            { label: 'Projects', to: '/projects' },
            { label: project.name },
          ]}
        />
        <ProjectTabs projectId={projectId} activeSection={activeSection} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {project.client_name ? `Client: ${project.client_name}` : 'No client specified'}
            {project.description ? ` — ${project.description}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunAnalysis}
          disabled={running || documents.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          {running ? 'Analyzing...' : 'Run Analysis'}
        </button>
      </div>

      {running && (
        <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-xs text-violet-200">
          AI services are temporarily busy. We&apos;re retrying your request. Please wait.
        </div>
      )}

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">Source Documents</h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#14171d] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5 text-violet-300" />
              Upload File
              <input
                type="file"
                className="hidden"
                accept=".txt,.md,.csv,.json,.pdf,.docx"
                onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4 space-y-2.5">
            <textarea
              rows={3}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste additional client notes or requirements..."
              className="w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddText}
                disabled={!pastedText.trim()}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                Add Text Source
              </button>
            </div>
          </div>

          {documents.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No source documents"
              description="Upload a document or paste client notes above to enable requirement analysis."
            />
          ) : (
            <div className="space-y-3">
              {documents.map((doc) => (
                <div key={doc.id} className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-medium text-slate-100">{doc.filename}</h3>
                      <p className="text-xs text-slate-400">
                        {(doc.file_size / 1024).toFixed(1)} KB • {doc.source_reference}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteDocTarget(doc)}
                      aria-label={`Delete ${doc.filename}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs text-slate-400 whitespace-pre-wrap">
                    {doc.extracted_text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">Analysis History</h2>
          {runs.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="No analysis runs yet"
              description="Click Run Analysis once you have added at least one source document."
            />
          ) : (
            <div className="space-y-2.5">
              {runs.map((run) => (
                <div
                  key={run.id}
                  className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-100">Run v{run.version}</span>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={run.mode} />
                      <StatusBadge status={run.status} />
                    </div>
                  </div>
                  {run.error_message && <p className="text-xs text-rose-300">{run.error_message}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Round3IntelligencePanel projectId={projectId} />

      <LifecycleIntelligencePanel projectId={projectId} />

      <ConfirmDialog
        open={Boolean(deleteDocTarget)}
        title="Delete Source Document"
        description={`Delete "${deleteDocTarget?.filename}"? Any evidence linked to this document will also be removed.`}
        onConfirm={confirmDeleteDoc}
        onCancel={() => setDeleteDocTarget(null)}
      />
    </div>
  );
}
