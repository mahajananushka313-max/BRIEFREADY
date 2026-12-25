import { useEffect, useState } from 'react';
import {
  Activity,
  CheckSquare,
  GitBranch,
  GitCompare,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import {
  lifecycleService,
  type AcceptanceCriterionItem,
  type BriefVersionComparison,
  type ProjectActivityEvent,
  type ScopeChangeItem,
} from '../../services/lifecycleService';

interface Props {
  projectId: string;
}

interface BriefSummary {
  id: string;
  title: string;
  version: number;
  status: string;
}

interface DeliverableSummary {
  id: string;
  title: string;
  status: string;
}

type LifecycleTab = 'changes' | 'compare' | 'criteria' | 'activity';

export function LifecycleIntelligencePanel({ projectId }: Props) {
  const [tab, setTab] = useState<LifecycleTab>('changes');
  const [changes, setChanges] = useState<ScopeChangeItem[]>([]);
  const [briefs, setBriefs] = useState<BriefSummary[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableSummary[]>([]);
  const [criteria, setCriteria] = useState<AcceptanceCriterionItem[]>([]);
  const [activity, setActivity] = useState<ProjectActivityEvent[]>([]);
  const [comparison, setComparison] = useState<BriefVersionComparison | null>(null);

  const [changeTitle, setChangeTitle] = useState('');
  const [prevVal, setPrevVal] = useState('');
  const [newVal, setNewVal] = useState('');
  const [baseBriefId, setBaseBriefId] = useState('');
  const [targetBriefId, setTargetBriefId] = useState('');
  const [selectedDeliverableId, setSelectedDeliverableId] = useState('');
  const [criterionTitle, setCriterionTitle] = useState('');
  const [activityFilter, setActivityFilter] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    try {
      const [sc, br, deliv, cr, act] = await Promise.all([
        lifecycleService.listScopeChanges(projectId),
        apiRequest<BriefSummary[]>(`/briefs/project/${projectId}`),
        apiRequest<DeliverableSummary[]>(`/deliverables/project/${projectId}`),
        lifecycleService.listCriteria(projectId),
        lifecycleService.listActivity(projectId, activityFilter || undefined),
      ]);
      setChanges(sc);
      setBriefs(br);
      setDeliverables(deliv);
      setCriteria(cr);
      setActivity(act);
      if (br.length >= 2 && !baseBriefId) {
        setBaseBriefId(br[br.length - 1].id);
        setTargetBriefId(br[0].id);
      }
      if (deliv.length > 0 && !selectedDeliverableId) {
        setSelectedDeliverableId(deliv[0].id);
      }
    } catch {
      // Handled gracefully
    }
  };

  useEffect(() => {
    void loadAll();
  }, [projectId, activityFilter]);

  const handleCreateChange = async () => {
    if (!changeTitle.trim()) return;
    setBusy(true);
    try {
      await lifecycleService.createScopeChange(projectId, {
        change_type: 'modified',
        title: changeTitle.trim(),
        previous_value: prevVal.trim() || undefined,
        new_value: newVal.trim() || undefined,
      });
      setChangeTitle('');
      setPrevVal('');
      setNewVal('');
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleCompare = async () => {
    if (!baseBriefId || !targetBriefId) return;
    setBusy(true);
    try {
      const res = await lifecycleService.compareBriefs(projectId, baseBriefId, targetBriefId);
      setComparison(res);
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleAddCriterion = async () => {
    if (!selectedDeliverableId || !criterionTitle.trim()) return;
    setBusy(true);
    try {
      await lifecycleService.createCriterion(projectId, {
        deliverable_id: selectedDeliverableId,
        title: criterionTitle.trim(),
      });
      setCriterionTitle('');
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const visibleCriteria = selectedDeliverableId
    ? criteria.filter((c) => c.deliverable_id === selectedDeliverableId)
    : criteria;
  const satisfiedCount = visibleCriteria.filter((c) => c.status === 'satisfied').length;

  return (
    <section aria-label="Lifecycle Management" className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#13151C] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">
            Scope Lifecycle, Versions & Acceptance Criteria
          </h3>
          <p className="text-xs text-slate-400">
            Track scope change impact, compare brief versions, define deliverable acceptance criteria, and audit activity.
          </p>
        </div>
      </div>

      <div role="tablist" className="flex flex-wrap gap-2 border-b border-white/10 pb-2">
        {[
          { id: 'changes' as LifecycleTab, label: `Scope Changes (${changes.length})`, icon: GitBranch },
          { id: 'compare' as LifecycleTab, label: `Brief Versions (${briefs.length})`, icon: GitCompare },
          { id: 'criteria' as LifecycleTab, label: `Acceptance Criteria (${criteria.length})`, icon: CheckSquare },
          { id: 'activity' as LifecycleTab, label: `Activity Timeline (${activity.length})`, icon: Activity },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition ${
                active
                  ? 'bg-violet-600/20 text-violet-300 border border-violet-500/40'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* SCOPE CHANGES */}
      {tab === 'changes' && (
        <div className="rounded-2xl border border-white/10 bg-[#13151C] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={changeTitle}
              onChange={(e) => setChangeTitle(e.target.value)}
              placeholder="Change title (e.g. Add SSO login)"
              className="rounded-lg bg-[#0D0E12] border border-white/10 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={prevVal}
              onChange={(e) => setPrevVal(e.target.value)}
              placeholder="Previous value"
              className="rounded-lg bg-[#0D0E12] border border-white/10 px-3 py-2 text-xs text-white"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newVal}
                onChange={(e) => setNewVal(e.target.value)}
                placeholder="New value"
                className="flex-1 rounded-lg bg-[#0D0E12] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                disabled={busy || !changeTitle.trim()}
                onClick={() => void handleCreateChange()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-medium text-white shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Log
              </button>
            </div>
          </div>

          {changes.length === 0 ? (
            <p className="text-xs text-slate-400">No scope changes recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {changes.map((c) => (
                <div key={c.id} className="rounded-xl border border-white/10 bg-[#191B24] p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300">
                        {c.impact_level} impact
                      </span>
                      <span className="text-xs font-semibold text-white">{c.title}</span>
                      {c.requires_reapproval && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">
                          Reapproval Required
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">{c.status}</span>
                  </div>
                  {c.impact_summary && <p className="text-xs text-slate-300">{c.impact_summary}</p>}
                  {(c.previous_value || c.new_value) && (
                    <div className="text-[11px] text-slate-400">
                      {c.previous_value ? `From: "${c.previous_value}" ` : ''}
                      {c.new_value ? `→ To: "${c.new_value}"` : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BRIEF VERSION COMPARISON */}
      {tab === 'compare' && (
        <div className="rounded-2xl border border-white/10 bg-[#13151C] p-5 space-y-4">
          {briefs.length < 2 ? (
            <p className="text-xs text-slate-400">Generate at least 2 brief versions to compare changes.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={baseBriefId}
                  onChange={(e) => setBaseBriefId(e.target.value)}
                  className="rounded-lg bg-[#0D0E12] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {briefs.map((b) => (
                    <option key={b.id} value={b.id}>v{b.version} — {b.title} ({b.status})</option>
                  ))}
                </select>
                <span className="text-xs text-slate-400">vs.</span>
                <select
                  value={targetBriefId}
                  onChange={(e) => setTargetBriefId(e.target.value)}
                  className="rounded-lg bg-[#0D0E12] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {briefs.map((b) => (
                    <option key={b.id} value={b.id}>v{b.version} — {b.title} ({b.status})</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCompare()}
                  className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Compare Versions'}
                </button>
              </div>

              {comparison && (
                <div className="space-y-2">
                  <div className="text-xs text-slate-300">
                    v{comparison.base_version} ({comparison.base_status}) → v{comparison.target_version} ({comparison.target_status}):{' '}
                    <span className="text-emerald-400">+{comparison.added_count} added</span>,{' '}
                    <span className="text-rose-400">-{comparison.removed_count} removed</span>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0D0E12] p-3 max-h-80 overflow-y-auto font-mono text-[11px] space-y-0.5">
                    {comparison.diff_lines.map((line, i) => (
                      <div
                        key={i}
                        className={
                          line.change_type === 'added'
                            ? 'text-emerald-300 bg-emerald-500/10 px-1.5 rounded'
                            : line.change_type === 'removed'
                            ? 'text-rose-300 bg-rose-500/10 px-1.5 rounded'
                            : 'text-slate-400 px-1.5'
                        }
                      >
                        {line.change_type === 'added' ? '+ ' : line.change_type === 'removed' ? '- ' : '  '}
                        {line.text}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ACCEPTANCE CRITERIA */}
      {tab === 'criteria' && (
        <div className="rounded-2xl border border-white/10 bg-[#13151C] p-5 space-y-4">
          {deliverables.length === 0 ? (
            <p className="text-xs text-slate-400">Create a deliverable first to define acceptance criteria.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  value={selectedDeliverableId}
                  onChange={(e) => setSelectedDeliverableId(e.target.value)}
                  className="rounded-lg bg-[#0D0E12] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {deliverables.map((d) => (
                    <option key={d.id} value={d.id}>{d.title}</option>
                  ))}
                </select>
                <span className="text-xs text-slate-400">
                  {satisfiedCount}/{visibleCriteria.length} satisfied
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={criterionTitle}
                  onChange={(e) => setCriterionTitle(e.target.value)}
                  placeholder="Add acceptance criterion (e.g. Users can reset password via email)"
                  className="flex-1 rounded-lg bg-[#0D0E12] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={busy || !criterionTitle.trim()}
                  onClick={() => void handleAddCriterion()}
                  className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-medium text-white"
                >
                  Add Criterion
                </button>
              </div>

              <div className="space-y-2">
                {visibleCriteria.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#191B24] px-3.5 py-2.5"
                  >
                    <div className="text-xs text-white">{c.title}</div>
                    <div className="flex items-center gap-2">
                      <select
                        value={c.status}
                        onChange={(e) =>
                          void lifecycleService
                            .updateCriterionStatus(c.id, e.target.value as AcceptanceCriterionItem['status'])
                            .then(loadAll)
                        }
                        className="rounded bg-[#0D0E12] border border-white/10 px-2 py-1 text-[11px] text-slate-200"
                      >
                        <option value="not_started">Not Started</option>
                        <option value="in_progress">In Progress</option>
                        <option value="satisfied">Satisfied</option>
                        <option value="needs_review">Needs Review</option>
                        <option value="rejected">Rejected</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void lifecycleService.deleteCriterion(c.id).then(loadAll)}
                        className="text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ACTIVITY TIMELINE */}
      {tab === 'activity' && (
        <div className="rounded-2xl border border-white/10 bg-[#13151C] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-300">Chronological Event Log</span>
            <select
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value)}
              className="rounded-lg bg-[#0D0E12] border border-white/10 px-2.5 py-1.5 text-xs text-white"
            >
              <option value="">All Categories</option>
              <option value="scope_change">Scope Changes</option>
              <option value="brief_compared">Brief Comparisons</option>
              <option value="acceptance_criterion">Acceptance Criteria</option>
            </select>
          </div>
          {activity.length === 0 ? (
            <p className="text-xs text-slate-400">No lifecycle activity recorded yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {activity.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-white/5 bg-[#191B24] p-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-white">{ev.title}</div>
                    {ev.description && <div className="text-[11px] text-slate-400 mt-0.5">{ev.description}</div>}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] uppercase text-violet-300">{ev.actor_type}</div>
                    <div className="text-[10px] text-slate-500">
                      {new Date(ev.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
