import {
  Command,
  FileText,
  Menu,
  Play,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/Toast';
import { ClientProjectWorkspace } from '../components/workspace/ClientProjectWorkspace';
import { LifecycleIntelligencePanel } from '../components/workspace/LifecycleIntelligencePanel';
import { MeetingImportPanel } from '../components/workspace/MeetingImportPanel';
import { VoiceNotesPanel } from '../components/workspace/VoiceNotesPanel';
import { MilestonesPanel } from '../components/workspace/MilestonesPanel';
import {
  ProjectCommandPalette,
  type CommandItem,
} from '../components/workspace/ProjectCommandPalette';
import { ProjectHealthCard } from '../components/workspace/ProjectHealthCard';
import {
  ProjectWorkspaceSidebar,
  type WorkspaceSectionId,
} from '../components/workspace/ProjectWorkspaceSidebar';
import { RiskIntelligencePanel } from '../components/workspace/RiskIntelligencePanel';
import { Round3IntelligencePanel } from '../components/workspace/Round3IntelligencePanel';
import { ScopeNegotiatorPanel } from '../components/workspace/ScopeNegotiatorPanel';
import { TraceabilityPanel } from '../components/workspace/TraceabilityPanel';
import { analysisService } from '../services/analysisService';
import {
  collaborationService,
  type CollaboratorInvitation,
} from '../services/collaborationService';
import { useAuth } from '../context/AuthContext';
import { projectService } from '../services/projectService';
import { documentService } from '../services/workspaceService';
import type { AnalysisRun, Project, SourceDocument } from '../types';

const SECTION_META: Record<
  WorkspaceSectionId,
  { title: string; description: string }
> = {
  overview: {
    title: 'Project Overview & Source Documents',
    description:
      'Manage uploaded client documents, paste raw notes, and review AI analysis runs.',
  },
  intelligence: {
    title: 'ReadyCheck, EvidenceTrace & Client Approval',
    description:
      'Review readiness scores, ScopeGuard findings, evidence verification, and client portal sharing.',
  },
  traceability: {
    title: 'Requirement Traceability & Dependencies',
    description:
      'Explore requirement dependencies, coverage metrics, and deliverable traceability.',
  },
  risks: {
    title: 'Project Risk Intelligence',
    description:
      'Inspect deterministic risk scores, severity breakdowns, and mitigation priorities.',
  },
  negotiator: {
    title: 'AI Scope Negotiator',
    description:
      'Evaluate incoming client requests against the approved brief and manage change requests.',
  },
  meetings: {
    title: 'Smart Meeting Import',
    description:
      'Import meeting transcripts or notes to extract requirements, decisions, and action items.',
  },
  'voice-notes': {
    title: 'Project Voice Notes & Documentation',
    description:
      'Record or upload client calls, transcribe, generate editable notes, and export PDFs.',
  },
  milestones: {
    title: 'Project Milestones & Progress',
    description:
      'Track milestone target dates, linked deliverables, and client milestone approvals.',
  },
  lifecycle: {
    title: 'Lifecycle, Version Comparison & PDF Export',
    description:
      'Track project activity, compare brief versions, and export client-ready PDFs.',
  },
};

export function ProjectDetails() {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [project, setProject] = useState<Project | null>(null);
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [runs, setRuns] = useState<AnalysisRun[]>([]);
  const [pastedText, setPastedText] = useState('');
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteDocTarget, setDeleteDocTarget] = useState<SourceDocument | null>(null);

  const [activeSection, setActiveSection] = useState<WorkspaceSectionId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [invitations, setInvitations] = useState<CollaboratorInvitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);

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
      collaborationService
        .listProjectInvitations(projectId)
        .then(setInvitations)
        .catch(() => setInvitations([]));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load project workspace.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (projectId) loadWorkspace();
  }, [projectId]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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

  async function handleInviteCollaborator() {
    const email = inviteEmail.trim();
    if (!email || inviting) return;
    setInviting(true);
    try {
      const inv = await collaborationService.invite(projectId, email);
      setInvitations((prev) => [inv, ...prev]);
      setInviteEmail('');
      showToast('Invitation sent.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send invitation.', 'error');
    } finally {
      setInviting(false);
    }
  }

  async function handleRevokeInvitation(invitationId: string) {
    try {
      const updated = await collaborationService.revoke(projectId, invitationId);
      setInvitations((prev) => prev.map((i) => (i.id === invitationId ? updated : i)));
      showToast('Invitation revoked.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to revoke invitation.', 'error');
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

  const commandItems: CommandItem[] = useMemo(
    () => [
      { id: 'sec-overview', label: 'Project Overview & Docs', group: 'Overview', onSelect: () => setActiveSection('overview') },
      { id: 'sec-intel', label: 'ReadyCheck, EvidenceTrace & Approval', group: 'Intelligence', onSelect: () => setActiveSection('intelligence') },
      { id: 'sec-trace', label: 'Traceability & Dependencies', group: 'Intelligence', onSelect: () => setActiveSection('traceability') },
      { id: 'sec-risks', label: 'Risk Intelligence', group: 'Intelligence', onSelect: () => setActiveSection('risks') },
      { id: 'sec-neg', label: 'AI Scope Negotiator', group: 'Intelligence', onSelect: () => setActiveSection('negotiator') },
      { id: 'sec-meet', label: 'Smart Meeting Import', group: 'Intelligence', onSelect: () => setActiveSection('meetings') },
    { id: 'sec-voice', label: 'Voice Notes & Docs', group: 'Intelligence', onSelect: () => setActiveSection('voice-notes') },
    { id: 'sec-ms', label: 'Milestones & Progress', group: 'Management', onSelect: () => setActiveSection('milestones') },
      { id: 'sec-life', label: 'Lifecycle, Versions & PDF Export', group: 'Management', onSelect: () => setActiveSection('lifecycle') },
      { id: 'act-req', label: 'Open Requirements', group: 'Planning', onSelect: () => navigate(`/requirements?projectId=${projectId}`) },
      { id: 'act-deliv', label: 'Open Deliverables', group: 'Planning', onSelect: () => navigate(`/deliverables?projectId=${projectId}`) },
      { id: 'act-brief', label: 'Open Brief Editor', group: 'Planning', onSelect: () => navigate(`/projects/${projectId}/brief`) },
      { id: 'act-clar', label: 'Open Client Clarifications', group: 'Collaboration', onSelect: () => navigate(`/clarifications?projectId=${projectId}`) },
      { id: 'act-upload', label: 'Upload Source Document', group: 'Quick Action', onSelect: () => fileInputRef.current?.click() },
      { id: 'act-run', label: 'Run AI Analysis', group: 'Quick Action', onSelect: () => { if (!running && documents.length > 0) handleRunAnalysis(); } },
    ],
    [projectId, navigate, running, documents.length]
  );

  if (loading) return <div className="text-sm text-[#E0C9D2]">Loading workspace...</div>;
  if (!project) return <ErrorBanner message={error || 'Project not found.'} />;

  const meta = SECTION_META[activeSection];

  return (
    <div className="space-y-5">
      {/* Compact Project Header */}
      <header className="rounded-xl border border-[#4B3041] bg-[#20131D] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Breadcrumbs
            items={[
              { label: 'Projects', to: '/projects' },
              { label: project.name },
            ]}
          />
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-lg border border-[#4B3041] bg-[#382131] px-2.5 py-1.5 text-xs font-medium text-[#FFF0F4]"
          >
            <Menu className="h-3.5 w-3.5 text-[#FF7FA8]" />
            Sections
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-[26px] font-bold leading-[32px] tracking-[-0.02em] text-[#FFF0F4] max-sm:text-[22px] max-sm:leading-[28px] truncate">
                {project.name}
              </h1>
              <StatusBadge status={project.status} />
              {user?.account_role && (
                <span className="rounded-md border border-[#FF7FA8]/35 bg-[#382131] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#FF7FA8]">
                  {user.account_role} view
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#E0C9D2] truncate">
              {project.client_name ? `Client: ${project.client_name}` : 'No client specified'}
              {project.description ? ` — ${project.description}` : ''}
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#4B3041] bg-[#20131D] px-3 py-2 text-xs font-medium text-[#E0C9D2] hover:bg-[#382131] hover:text-[#FFF0F4] transition"
            >
              <Command className="h-3.5 w-3.5 text-[#FF7FA8]" />
              <span className="hidden sm:inline">Quick Jump</span>
              <kbd className="rounded bg-[#382131] px-1.5 py-0.5 text-[10px] text-[#C4AAB7]">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#4B3041] bg-[#382131] px-3 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#45283A] transition"
            >
              <Upload className="h-3.5 w-3.5 text-[#FF7FA8]" />
              Upload
            </button>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".txt,.md,.csv,.json,.pdf,.docx"
              onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
            />

            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={running || documents.length === 0}
              className="inline-flex items-center gap-2 rounded-md bg-[#E85D87] px-4 py-2 font-landing-body text-[13px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] disabled:opacity-50 transition-colors"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? 'Analyzing...' : 'Run AI Analysis'}
            </button>
          </div>
        </div>
      </header>

      {running && (
        <div className="rounded-xl border border-[#E85D87]/35 bg-[#382131]/80 px-4 py-2.5 text-xs text-[#FF7FA8]">
          Running AI analysis on your project documents. This may take a few moments...
        </div>
      )}

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Modular 2-Column Workspace */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <ProjectWorkspaceSidebar
          projectId={projectId}
          accountRole={user?.account_role}
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        <main className="flex-1 min-w-0 w-full space-y-5">
          <div className="border-b border-[#4B3041] pb-3">
            <h2 className="font-display text-lg font-semibold text-[#FFF0F4]">
              {user?.account_role === 'client' && activeSection === 'overview'
                ? 'Project Clarity & Overview'
                : meta.title}
            </h2>
            <p className="text-xs text-[#E0C9D2] mt-0.5">
              {user?.account_role === 'client' && activeSection === 'overview'
                ? 'Track your project scope, readiness, reference documents, and freelancer collaboration.'
                : meta.description}
            </p>
          </div>

          {activeSection === 'overview' && (
            <div className="space-y-6">
              {user?.account_role === 'client' ? (
                <ClientProjectWorkspace projectId={projectId} />
              ) : (
                <ProjectHealthCard projectId={projectId} />
              )}

              {/* Collaboration & Invitations */}
              <div className="rounded-xl border border-[#4B3041] bg-[#20131D] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#FFF0F4]">
                      Project Collaboration
                    </h3>
                    <p className="text-xs text-[#C4AAB7]">
                      {user?.account_role === 'client'
                        ? 'Invite a registered freelancer to collaborate on this project.'
                        : 'Invite the registered client to review and confirm requirements.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder={
                      user?.account_role === 'client'
                        ? 'Freelancer email address...'
                        : 'Client email address...'
                    }
                    className="flex-1 rounded-lg border border-[#4B3041] bg-[#24151F] px-3 py-2 text-xs text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!inviteEmail.trim() || inviting}
                    onClick={handleInviteCollaborator}
                    className="rounded-lg bg-[#E85D87] px-4 py-2 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8] disabled:opacity-50 transition"
                  >
                    {inviting ? 'Inviting...' : 'Send Invite'}
                  </button>
                </div>
                {invitations.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {invitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#4B3041] bg-[#20131D] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-[#FFF0F4]">
                            {inv.freelancer_name || inv.role}
                          </span>
                          <span className="ml-2 text-[#C4AAB7] capitalize">({inv.status})</span>
                        </div>
                        {inv.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleRevokeInvitation(inv.id)}
                            className="text-[#FF7185] hover:underline shrink-0"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                <div className="xl:col-span-2 space-y-4">
                  <div className="rounded-xl border border-[#4B3041]/80 bg-[#291923] p-4 space-y-2.5">
                    <label
                      htmlFor="paste-notes"
                      className="block text-xs font-medium text-[#FFF0F4]"
                    >
                      Paste Client Notes or Transcript
                    </label>
                    <textarea
                      id="paste-notes"
                      rows={3}
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder="Paste client emails, meeting notes, or requirements..."
                      className="w-full rounded-lg border border-[#4B3041] bg-[#24151F] px-3 py-2 text-xs text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleAddText}
                        disabled={!pastedText.trim()}
                        className="rounded-lg bg-[#382131] px-3 py-1.5 text-xs font-medium text-[#FFF0F4] hover:bg-[#45283A] disabled:opacity-50"
                      >
                        Add Text Source
                      </button>
                    </div>
                  </div>

                  {documents.length === 0 ? (
                    <EmptyState
                      icon={<FileText className="h-5 w-5" />}
                      title="No source documents"
                      description="Upload a requirements file or paste client notes to begin."
                    />
                  ) : (
                    <div className="space-y-2.5">
                      {documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#4B3041]/80 bg-[#291923] px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#FFF0F4]">
                              {doc.filename}
                            </p>
                            <p className="text-xs text-[#C4AAB7]">
                              Added {new Date(doc.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDeleteDocTarget(doc)}
                            aria-label={`Delete ${doc.filename}`}
                            className="rounded-lg p-1.5 text-[#C4AAB7] hover:bg-[#382131] hover:text-[#FF7185]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#FFF0F4]">Analysis Runs</h3>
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
                          className="rounded-xl border border-[#4B3041]/80 bg-[#291923] p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-[#FFF0F4]">
                              Run v{run.version}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <StatusBadge status={run.mode} />
                              <StatusBadge status={run.status} />
                            </div>
                          </div>
                          {run.error_message && (
                            <p className="text-xs text-[#FF7185]">{run.error_message}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'intelligence' && <Round3IntelligencePanel projectId={projectId} />}
          {activeSection === 'traceability' && <TraceabilityPanel projectId={projectId} />}
          {activeSection === 'risks' && <RiskIntelligencePanel projectId={projectId} />}
          {activeSection === 'negotiator' && <ScopeNegotiatorPanel projectId={projectId} />}
          {activeSection === 'meetings' && <MeetingImportPanel projectId={projectId} />}
          {activeSection === 'voice-notes' && <VoiceNotesPanel projectId={projectId} />}
          {activeSection === 'milestones' && <MilestonesPanel projectId={projectId} />}
          {activeSection === 'lifecycle' && <LifecycleIntelligencePanel projectId={projectId} />}
        </main>
      </div>

      <ProjectCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={commandItems}
      />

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
