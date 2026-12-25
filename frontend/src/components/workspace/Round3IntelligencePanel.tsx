import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  FileSearch,
  Gauge,
  Link2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import {
  round3Service,
  type ApprovalRecord,
  type ClientShareSession,
  type ReadinessAssessment,
  type ScopeIssue,
} from '../../services/round3Service';

interface Props {
  projectId: string;
}

interface RequirementItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  priority: string;
  status: string;
  is_information_gap: boolean;
}

interface EvidenceItem {
  id: string;
  requirement_id: string;
  source_document_id: string;
  excerpt: string;
  start_offset: number;
  end_offset: number;
  verification_status: string;
  location_label: string | null;
  verified_at: string | null;
}

type HubTab = 'readycheck' | 'scopeguard' | 'evidencetrace' | 'client';

const WORKFLOW_STAGES = [
  'Draft',
  'Shared with Client',
  'Awaiting Response',
  'Changes Required',
  'Ready for Approval',
  'Approved',
] as const;

export function Round3IntelligencePanel({ projectId }: Props) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<HubTab>('readycheck');
  const [readiness, setReadiness] = useState<ReadinessAssessment | null>(null);
  const [issues, setIssues] = useState<ScopeIssue[]>([]);
  const [issueFilter, setIssueFilter] = useState<string>('all');
  const [shares, setShares] = useState<ClientShareSession[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [evidenceList, setEvidenceList] = useState<EvidenceItem[]>([]);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [r, iss, sh, app, reqs] = await Promise.all([
        round3Service.getReadiness(projectId),
        round3Service.listScopeIssues(projectId),
        round3Service.listShares(projectId),
        round3Service.listApprovals(projectId),
        apiRequest<RequirementItem[]>(`/requirements/project/${projectId}`),
      ]);
      setReadiness(r);
      setIssues(iss);
      setShares(sh);
      setApprovals(app);
      setRequirements(reqs);
      if (reqs.length > 0 && !selectedReqId) {
        setSelectedReqId(reqs[0].id);
      }
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [projectId]);

  useEffect(() => {
    if (!selectedReqId) {
      setEvidenceList([]);
      return;
    }
    apiRequest<EvidenceItem[]>(`/evidence/requirement/${selectedReqId}`)
      .then(setEvidenceList)
      .catch(() => setEvidenceList([]));
  }, [selectedReqId]);

  const handleRunScopeGuard = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await round3Service.runScopeAnalysis(projectId);
      await round3Service.verifyProjectEvidence(projectId);
      await loadAll();
      if (selectedReqId) {
        const ev = await apiRequest<EvidenceItem[]>(`/evidence/requirement/${selectedReqId}`);
        setEvidenceList(ev);
      }
      setMessage('ScopeGuard, EvidenceTrace, and ReadyCheck recalculated from latest project data.');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveIssue = async (issueId: string, status: 'resolved' | 'dismissed') => {
    setBusy(true);
    try {
      await round3Service.updateScopeIssue(issueId, status);
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEvidence = async (evidenceId: string, status: 'verified' | 'needs_review') => {
    setBusy(true);
    try {
      await apiRequest(`/evidence/${evidenceId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verification_status: status }),
      });
      if (selectedReqId) {
        const ev = await apiRequest<EvidenceItem[]>(`/evidence/requirement/${selectedReqId}`);
        setEvidenceList(ev);
      }
      await loadAll();
      setMessage(`Evidence marked as ${status.replace('_', ' ')}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateShare = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const created = await round3Service.createShare(projectId, 'Client Review Link', 7);
      if (created.share_token) setNewToken(created.share_token);
      await loadAll();
      setMessage('Client review link generated. Copy and share it with your client.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeShare = async (shareId: string) => {
    setBusy(true);
    try {
      await round3Service.revokeShare(shareId);
      setConfirmRevokeId(null);
      await loadAll();
      setMessage('Client share link revoked.');
    } finally {
      setBusy(false);
    }
  };

  const shareUrl = newToken ? `${window.location.origin}/client/${newToken}` : null;
  const activeShare = shares.find((s) => !s.revoked_at);
  const latestApproval = approvals[0];
  const openClarifs = readiness?.metrics.open_clarifications ?? 0;

  // Determine current workflow stage
  let currentStageIndex = 0;
  if (latestApproval?.status === 'approved') currentStageIndex = 5;
  else if (latestApproval?.status === 'changes_requested') currentStageIndex = 3;
  else if (activeShare && openClarifs === 0) currentStageIndex = 4;
  else if (activeShare && openClarifs > 0) currentStageIndex = 2;
  else if (activeShare) currentStageIndex = 1;

  const filteredIssues =
    issueFilter === 'all' ? issues : issues.filter((i) => i.issue_type === issueFilter);

  const selectedReq = requirements.find((r) => r.id === selectedReqId) || null;
  const score = readiness?.score ?? 0;
  const circumference = 2 * Math.PI * 40;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <section aria-label="Project Intelligence Hub" className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#13151C] p-4">
        <div>
          <h3 className="text-base font-semibold text-white">
            Project Intelligence & Client Approval
          </h3>
          <p className="text-xs text-slate-400">
            ReadyCheck readiness, ScopeGuard risk detection, EvidenceTrace verification, and Client Portal.
          </p>
        </div>
        <button
          type="button"
          disabled={busy || loading}
          onClick={() => void handleRunScopeGuard()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-medium text-white"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Recalculate Intelligence
        </button>
      </div>

      {message && (
        <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {message}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div role="tablist" className="flex flex-wrap gap-2 border-b border-white/10 pb-2">
        {[
          { id: 'readycheck' as HubTab, label: `ReadyCheck (${score}/100)`, icon: Gauge },
          { id: 'scopeguard' as HubTab, label: `ScopeGuard (${issues.filter((i) => i.status === 'open').length})`, icon: ShieldAlert },
          { id: 'evidencetrace' as HubTab, label: `EvidenceTrace (${requirements.length})`, icon: FileSearch },
          { id: 'client' as HubTab, label: 'Client Approval', icon: Users },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition ${
                active
                  ? 'bg-violet-600/20 text-violet-300 border border-violet-500/40'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: READYCHECK */}
      {activeTab === 'readycheck' && readiness && (
        <div className="rounded-2xl border border-white/10 bg-[#13151C] p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 shrink-0">
                <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,0.08)" strokeWidth="8" fill="none" />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    stroke="#8B5CF6"
                    strokeWidth="8"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold text-white">{readiness.score}</span>
                  <span className="text-[10px] text-slate-400">/ 100</span>
                </div>
              </div>
              <div>
                <div className="text-base font-semibold text-white">{readiness.category}</div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Recalculated deterministically from {readiness.metrics.total_requirements} requirements,{' '}
                  {readiness.metrics.open_clarifications} open clarifications, and {readiness.metrics.open_conflicts} conflicts.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/projects/${projectId}/brief`)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 border border-white/10"
            >
              Open Brief Editor <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {readiness.criteria.map((c) => {
              const pct = c.max_score > 0 ? Math.round((c.score / c.max_score) * 100) : 0;
              return (
                <div key={c.name} className="rounded-xl border border-white/5 bg-[#191B24] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-white">
                    <span>{c.name}</span>
                    <span className="text-violet-300">{c.score}/{c.max_score}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-violet-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-[11px] text-slate-400">{c.detail}</div>
                </div>
              );
            })}
          </div>

          {readiness.blockers.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
              <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                Critical Blockers ({readiness.blockers.length})
              </div>
              <div className="space-y-1">
                {readiness.blockers.map((b) => (
                  <div key={b} className="text-xs text-amber-200 flex items-center justify-between gap-2">
                    <span>• {b}</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab(b.toLowerCase().includes('clarification') ? 'client' : 'scopeguard')}
                      className="text-[11px] underline text-amber-300 hover:text-white shrink-0"
                    >
                      Resolve
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SCOPEGUARD */}
      {activeTab === 'scopeguard' && (
        <div className="rounded-2xl border border-white/10 bg-[#13151C] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'all', label: `All (${issues.length})` },
                { key: 'conflict', label: 'Conflicts' },
                { key: 'missing_requirement', label: 'Missing' },
                { key: 'ambiguous_requirement', label: 'Ambiguous' },
                { key: 'unresolved_decision', label: 'Clarifications' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setIssueFilter(f.key)}
                  className={`px-2.5 py-1 rounded-lg text-xs ${
                    issueFilter === f.key
                      ? 'bg-violet-600 text-white'
                      : 'bg-[#191B24] text-slate-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredIssues.length === 0 ? (
            <p className="text-xs text-slate-400">No scope issues in this category.</p>
          ) : (
            <div className="space-y-2.5">
              {filteredIssues.map((issue) => (
                <div
                  key={issue.id}
                  className="rounded-xl border border-white/10 bg-[#191B24] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300">
                        <AlertCircle className="w-3 h-3" />
                        {issue.severity}
                      </span>
                      <span className="text-xs font-semibold text-white">{issue.title}</span>
                      <span className="text-[11px] text-slate-400">[{issue.status}]</span>
                    </div>
                    <p className="text-xs text-slate-300">{issue.description}</p>
                    {issue.suggested_resolution && (
                      <p className="text-[11px] text-slate-400">Suggested: {issue.suggested_resolution}</p>
                    )}
                  </div>
                  {issue.status === 'open' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleResolveIssue(issue.id, 'resolved')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 text-xs hover:bg-emerald-600/30"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolveIssue(issue.id, 'dismissed')}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 text-slate-300 text-xs hover:bg-white/10"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: EVIDENCETRACE MASTER-DETAIL */}
      {activeTab === 'evidencetrace' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 rounded-2xl border border-white/10 bg-[#13151C] p-5">
          <div className="lg:col-span-5 space-y-2 max-h-96 overflow-y-auto pr-1">
            <div className="text-xs font-semibold text-slate-300 mb-2">Extracted Requirements</div>
            {requirements.length === 0 ? (
              <p className="text-xs text-slate-400">No requirements extracted yet.</p>
            ) : (
              requirements.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedReqId(r.id)}
                  className={`w-full text-left rounded-xl border p-3 transition ${
                    selectedReqId === r.id
                      ? 'border-violet-500/50 bg-violet-500/10'
                      : 'border-white/5 bg-[#191B24] hover:border-white/15'
                  }`}
                >
                  <div className="text-xs font-semibold text-white">{r.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{r.category} · {r.status}</div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#191B24] p-4 space-y-3">
            {selectedReq ? (
              <>
                <div>
                  <div className="text-sm font-semibold text-white">{selectedReq.title}</div>
                  {selectedReq.description && (
                    <p className="text-xs text-slate-400 mt-1">{selectedReq.description}</p>
                  )}
                </div>
                <div className="text-xs font-semibold text-slate-300 pt-2 border-t border-white/10">
                  Supporting Evidence ({evidenceList.length})
                </div>
                {evidenceList.length === 0 ? (
                  <p className="text-xs text-amber-300">No source evidence linked to this requirement.</p>
                ) : (
                  <div className="space-y-2.5">
                    {evidenceList.map((ev) => (
                      <div key={ev.id} className="rounded-lg border border-white/10 bg-[#0D0E12] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300">
                            {ev.verification_status === 'verified' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                            )}
                            Status: {ev.verification_status}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {ev.location_label || `chars ${ev.start_offset}-${ev.end_offset}`}
                          </span>
                        </div>
                        <blockquote className="text-xs text-slate-200 border-l-2 border-violet-500 pl-2.5 italic">
                          "{ev.excerpt}"
                        </blockquote>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleVerifyEvidence(ev.id, 'verified')}
                            className="px-2.5 py-1 rounded bg-emerald-600/20 text-emerald-300 text-[11px] hover:bg-emerald-600/30"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleVerifyEvidence(ev.id, 'needs_review')}
                            className="px-2.5 py-1 rounded bg-amber-600/20 text-amber-300 text-[11px] hover:bg-amber-600/30"
                          >
                            Needs Review
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-400">Select a requirement on the left to inspect its evidence.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CLIENT COLLABORATION & APPROVAL */}
      {activeTab === 'client' && (
        <div className="rounded-2xl border border-white/10 bg-[#13151C] p-5 space-y-5">
          {/* Visual Workflow Tracker */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-300">Client Collaboration Workflow</div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              {WORKFLOW_STAGES.map((stage, idx) => {
                const done = idx <= currentStageIndex;
                return (
                  <div
                    key={stage}
                    className={`rounded-lg px-2.5 py-2 text-[11px] font-medium border text-center ${
                      done
                        ? 'bg-violet-600/20 border-violet-500/40 text-violet-200'
                        : 'bg-[#191B24] border-white/5 text-slate-500'
                    }`}
                  >
                    {stage}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Link2 className="w-4 h-4 text-violet-400" />
              Client Portal Share Links
            </h4>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreateShare()}
              className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white"
            >
              Generate Client Link
            </button>
          </div>

          {shareUrl && (
            <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 flex items-center justify-between gap-2">
              <span className="text-xs text-violet-200 truncate">{shareUrl}</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(shareUrl);
                  setMessage('Client portal link copied to clipboard.');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600 text-white text-xs shrink-0"
              >
                <Copy className="w-3 h-3" />
                Copy
              </button>
            </div>
          )}

          {shares.length > 0 && (
            <div className="space-y-2">
              {shares.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border border-white/5 bg-[#191B24] px-3 py-2 text-xs"
                >
                  <div className="text-slate-300">
                    {s.label || 'Client Link'} · Expires {new Date(s.expires_at).toLocaleDateString()}
                    {s.revoked_at && <span className="ml-2 text-rose-400">(Revoked)</span>}
                  </div>
                  {!s.revoked_at && (
                    confirmRevokeId === s.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleRevokeShare(s.id)}
                          className="text-rose-400 font-semibold hover:text-rose-300"
                        >
                          Confirm Revoke
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRevokeId(null)}
                          className="text-slate-400 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRevokeId(s.id)}
                        className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Revoke
                      </button>
                    )
                  )}
                </div>
              ))}
            </div>
          )}

          {approvals.length > 0 && (
            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Approval History
              </div>
              {approvals.map((a) => (
                <div key={a.id} className="text-xs text-slate-400 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-violet-400" />
                  <span>
                    Brief v{a.brief_version} — <strong className="text-white">{a.status}</strong>
                    {a.client_name ? ` by ${a.client_name}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
