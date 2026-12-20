import { CheckSquare, FileSearch, HelpCircle, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/Toast';
import { ProjectTabs } from '../components/layout/ProjectTabs';
import { analysisService } from '../services/analysisService';
import { projectService } from '../services/projectService';
import {
  clarificationService,
  deliverableService,
  documentService,
  evidenceService,
  requirementService,
} from '../services/workspaceService';
import type {
  AnalysisRun,
  Clarification,
  Deliverable,
  Evidence,
  Requirement,
  SourceDocument,
} from '../types';

type AnalysisTab = 'requirements' | 'evidence' | 'clarifications' | 'scope' | 'deliverables';

export function Analysis() {
  const { projectId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const initialTab = (searchParams.get('tab') as AnalysisTab) || 'requirements';
  const [activeTab, setActiveTab] = useState<AnalysisTab>(initialTab);
  const [projectName, setProjectName] = useState('Project');
  const [runs, setRuns] = useState<AnalysisRun[]>([]);
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [clarifications, setClarifications] = useState<Clarification[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [selectedReq, setSelectedReq] = useState<Requirement | null>(null);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [newDeliverable, setNewDeliverable] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = searchParams.get('tab') as AnalysisTab | null;
    if (t && ['requirements', 'evidence', 'clarifications', 'scope', 'deliverables'].includes(t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [proj, runList, reqList, docList, clarList, delivList] = await Promise.all([
          projectService.get(projectId),
          analysisService.listRuns(projectId),
          requirementService.list(projectId),
          documentService.list(projectId),
          clarificationService.list(projectId),
          deliverableService.list(projectId),
        ]);
        setProjectName(proj.name);
        setRuns(runList);
        setRequirements(reqList);
        setDocuments(docList);
        setClarifications(clarList);
        setDeliverables(delivList);
        if (reqList.length > 0) setSelectedReq(reqList[0]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load analysis results.');
      } finally {
        setLoading(false);
      }
    }
    if (projectId) load();
  }, [projectId]);

  useEffect(() => {
    if (!selectedReq) {
      setEvidence([]);
      return;
    }
    evidenceService
      .listForRequirement(selectedReq.id)
      .then(setEvidence)
      .catch(() => setEvidence([]));
  }, [selectedReq]);

  function switchTab(tab: AnalysisTab) {
    setActiveTab(tab);
    setSearchParams({ tab });
  }

  async function handleAnswerClarification(clarId: string) {
    const text = (answers[clarId] || '').trim();
    if (!text) return;
    try {
      const updated = await clarificationService.answer(clarId, text, 'resolved');
      setClarifications((prev) => prev.map((c) => (c.id === clarId ? updated : c)));
      showToast('Clarification answer saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save answer.', 'error');
    }
  }

  async function handleAddDeliverable() {
    if (!newDeliverable.trim()) return;
    try {
      const created = await deliverableService.create(projectId, newDeliverable.trim(), 'Phase 1');
      setDeliverables((prev) => [...prev, created]);
      setNewDeliverable('');
      showToast('Deliverable added.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add deliverable.', 'error');
    }
  }

  async function handleToggleDeliverable(d: Deliverable) {
    const nextStatus = d.status === 'completed' ? 'planned' : 'completed';
    try {
      const updated = await deliverableService.update(d.id, { status: nextStatus });
      setDeliverables((prev) => prev.map((item) => (item.id === d.id ? updated : item)));
      showToast(`Deliverable marked ${nextStatus}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update deliverable.', 'error');
    }
  }

  async function handleDeleteDeliverable(id: string) {
    try {
      await deliverableService.remove(id);
      setDeliverables((prev) => prev.filter((d) => d.id !== id));
      showToast('Deliverable removed.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete deliverable.', 'error');
    }
  }

  const latestRun = runs[0];
  const confirmed = requirements.filter((r) => r.status === 'confirmed');
  const needsClarification = requirements.filter((r) => r.status === 'needs_clarification');
  const gaps = requirements.filter((r) => r.is_information_gap || r.status === 'missing');
  const scopeAndRiskItems = requirements.filter((r) =>
    ['scope_in', 'scope_out', 'conflict', 'risk', 'assumption', 'dependency', 'milestone'].includes(
      r.category
    )
  );

  if (loading) return <div className="text-sm text-slate-400">Loading analysis...</div>;

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <Breadcrumbs
          items={[
            { label: 'Projects', to: '/projects' },
            { label: projectName, to: `/projects/${projectId}` },
            { label: 'Analysis' },
          ]}
        />
        <ProjectTabs projectId={projectId} activeSection={activeTab} />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">Analysis Results</h1>
        {latestRun && <StatusBadge status={latestRun.mode} />}
        {latestRun && <StatusBadge status={latestRun.status} />}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Confirmed</p>
          <p className="mt-1 text-xl font-semibold text-emerald-300">{confirmed.length}</p>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Needs Clarification</p>
          <p className="mt-1 text-xl font-semibold text-amber-300">{needsClarification.length}</p>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Information Gaps</p>
          <p className="mt-1 text-xl font-semibold text-rose-300">{gaps.length}</p>
        </div>
      </div>

      {(activeTab === 'requirements' || activeTab === 'evidence') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-2.5">
            {requirements.length === 0 ? (
              <EmptyState
                icon={<FileSearch className="h-5 w-5" />}
                title="No requirements extracted"
                description="Run analysis from the Project Workspace to extract requirements."
              />
            ) : (
              requirements.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => {
                    setSelectedReq(req);
                    if (activeTab !== 'evidence') switchTab('requirements');
                  }}
                  className={`w-full text-left rounded-xl border p-4 transition-colors ${
                    selectedReq?.id === req.id
                      ? 'border-violet-500/50 bg-violet-500/5'
                      : 'border-slate-800/80 bg-[#14171d] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium text-slate-100">{req.title}</h3>
                    <StatusBadge status={req.status} />
                  </div>
                  {req.description && (
                    <p className="mt-1 text-xs text-slate-400">{req.description}</p>
                  )}
                  <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="capitalize">{req.category.replace(/_/g, ' ')}</span>
                    <span>•</span>
                    <span className="capitalize">{req.priority}</span>
                    {req.confidence_score !== null && (
                      <>
                        <span>•</span>
                        <span>{Math.round(req.confidence_score * 100)}% confidence</span>
                      </>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">Evidence Viewer</h2>
            {!selectedReq ? (
              <p className="text-xs text-slate-400">
                Select a requirement to inspect verified source evidence.
              </p>
            ) : evidence.length === 0 ? (
              <p className="text-xs text-slate-400">
                No verified source quotation linked to this item.
              </p>
            ) : (
              <div className="space-y-3">
                {evidence.map((ev) => {
                  const doc = documents.find((d) => d.id === ev.source_document_id);
                  return (
                    <div
                      key={ev.id}
                      className="space-y-2 rounded-lg border border-slate-800 bg-[#0f1115] p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{doc ? doc.filename : 'Source Document'}</span>
                        <span>
                          Offsets {ev.start_offset}–{ev.end_offset}
                        </span>
                      </div>
                      <blockquote className="border-l-2 border-violet-500 pl-3 text-xs text-violet-200">
                        “{ev.excerpt}”
                      </blockquote>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'scope' && (
        <div className="space-y-3">
          {scopeAndRiskItems.length === 0 ? (
            <EmptyState
              icon={<ShieldAlert className="h-5 w-5" />}
              title="No scope, risk, or milestone items"
              description="Items categorized as scope, conflict, risk, assumption, dependency, or milestone will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {scopeAndRiskItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-violet-300">
                      {item.category.replace(/_/g, ' ')}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <h3 className="text-sm font-medium text-slate-100">{item.title}</h3>
                  {item.description && <p className="text-xs text-slate-400">{item.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'clarifications' && (
        <div className="space-y-3">
          {clarifications.length === 0 ? (
            <EmptyState
              icon={<HelpCircle className="h-5 w-5" />}
              title="No clarifications needed"
              description="All extracted requirements are clear or no analysis has been run yet."
            />
          ) : (
            clarifications.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-slate-800/80 bg-[#14171d] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-slate-100">{c.question}</p>
                  <StatusBadge status={c.status} />
                </div>
                {c.answer ? (
                  <p className="rounded-lg bg-[#0f1115] px-3 py-2 text-xs text-emerald-300">
                    Answer: {c.answer}
                  </p>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={answers[c.id] || ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [c.id]: e.target.value }))}
                      placeholder="Enter stakeholder answer..."
                      className="flex-1 rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-1.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleAnswerClarification(c.id)}
                      className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
                    >
                      Save Answer
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'deliverables' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={newDeliverable}
              onChange={(e) => setNewDeliverable(e.target.value)}
              placeholder="Add a deliverable..."
              className="flex-1 rounded-lg border border-slate-800 bg-[#14171d] px-3 py-2 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddDeliverable}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>

          {deliverables.length === 0 ? (
            <EmptyState
              icon={<CheckSquare className="h-5 w-5" />}
              title="No deliverables yet"
              description="Add deliverables above or run analysis to generate suggested deliverables."
            />
          ) : (
            <div className="space-y-2">
              {deliverables.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#14171d] px-4 py-3"
                >
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={d.status === 'completed'}
                      onChange={() => handleToggleDeliverable(d)}
                      className="h-4 w-4 accent-violet-500"
                    />
                    <span
                      className={`text-sm ${
                        d.status === 'completed' ? 'line-through text-slate-500' : 'text-slate-100'
                      }`}
                    >
                      {d.title}
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={d.status} />
                    <button
                      type="button"
                      onClick={() => handleDeleteDeliverable(d.id)}
                      aria-label={`Delete ${d.title}`}
                      className="rounded p-1 text-slate-400 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
