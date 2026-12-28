import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  Link2,
  Loader2,
  Plus,
  Unlink,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import { type Milestone, milestoneService } from '../../services/milestoneService';
import type { Deliverable } from '../../types';

interface MilestonesPanelProps {
  projectId: string;
}

export function MilestonesPanel({ projectId }: MilestonesPanelProps) {
  const { user } = useAuth();
  const isClient = user?.account_role === 'client';

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [orderIndex, setOrderIndex] = useState(0);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, delivList] = await Promise.all([
        milestoneService.list(projectId),
        apiRequest<Deliverable[]>(`/deliverables/project/${projectId}`).catch(() => []),
      ]);
      setMilestones(list);
      setDeliverables(delivList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load milestones.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [projectId]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy('create');
    setError(null);
    try {
      const created = await milestoneService.create(projectId, {
        title: title.trim(),
        description: description.trim() || undefined,
        target_date: targetDate ? new Date(targetDate).toISOString() : null,
        order_index: orderIndex,
      });
      setMilestones((prev) => [...prev, created].sort((a, b) => a.order_index - b.order_index));
      setTitle('');
      setDescription('');
      setTargetDate('');
      setOrderIndex((prev) => prev + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create milestone.');
    } finally {
      setBusy(null);
    }
  };

  const handleAction = async (id: string, fn: () => Promise<Milestone>) => {
    setBusy(id);
    setError(null);
    try {
      const updated = await fn();
      setMilestones((prev) => prev.map((m) => (m.id === id ? updated : m)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(null);
    }
  };

  const approvedCount = milestones.filter((m) => m.status === 'approved').length;
  const inProgressCount = milestones.filter((m) => m.status === 'in_progress').length;
  const overdueCount = milestones.filter((m) => m.is_overdue).length;
  const avgProgress =
    milestones.length > 0
      ? Math.round(milestones.reduce((acc, m) => acc + m.progress_percentage, 0) / milestones.length)
      : 0;

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-xs text-[#E0C9D2]">
        <Loader2 className="h-4 w-4 animate-spin text-[#E85D87]" />
        Loading project milestones...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Overview Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total', value: milestones.length },
          { label: 'In Progress', value: inProgressCount },
          { label: 'Approved', value: approvedCount },
          { label: 'Overdue', value: overdueCount, warn: overdueCount > 0 },
          { label: 'Avg Progress', value: `${avgProgress}%` },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-[#4B3041] bg-[#291923] p-3">
            <div className="text-[11px] text-[#C4AAB7]">{stat.label}</div>
            <div className={`text-lg font-bold ${stat.warn ? 'text-rose-400' : 'text-[#FFF0F4]'}`}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Create Milestone */}
      <form onSubmit={handleCreate} className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#FFF0F4]">
          <Flag className="h-3.5 w-3.5 text-[#FF7FA8]" />
          Add Project Milestone
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Milestone title..."
            required
            className="sm:col-span-2 rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-xs text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
          />
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            aria-label="Target date"
            className="rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-xs text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
          />
          <input
            type="number"
            min={0}
            value={orderIndex}
            onChange={(e) => setOrderIndex(Number(e.target.value))}
            aria-label="Order index"
            className="rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-xs text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description..."
            className="flex-1 min-w-[200px] rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-xs text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy === 'create' || !title.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3.5 py-2 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Milestone
          </button>
        </div>
      </form>

      {/* Milestones List */}
      {milestones.length === 0 ? (
        <div className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-8 text-center text-xs text-[#C4AAB7]">
          No milestones defined yet. Create a milestone above and link project deliverables to track progress.
        </div>
      ) : (
        <div className="space-y-3">
          {milestones.map((m) => {
            const expanded = expandedId === m.id;
            const linkedDelivs = deliverables.filter((d) => m.linked_deliverable_ids.includes(d.id));
            const unlinkedDelivs = deliverables.filter((d) => !m.linked_deliverable_ids.includes(d.id));

            return (
              <div key={m.id} className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#FFF0F4]">{m.title}</span>
                      <span className="rounded-full border border-[#4B3041] bg-[#20131D] px-2 py-0.5 text-[10px] uppercase text-[#E0C9D2]">
                        {m.status.replace('_', ' ')}
                      </span>
                      {m.is_overdue && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-300">
                          <AlertTriangle className="h-3 w-3" /> Overdue
                        </span>
                      )}
                    </div>
                    {m.description && <p className="text-xs text-[#E0C9D2]">{m.description}</p>}
                    {m.target_date && (
                      <div className="inline-flex items-center gap-1 text-[11px] text-[#C4AAB7]">
                        <Calendar className="h-3 w-3" />
                        Target: {new Date(m.target_date).toLocaleDateString()}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {m.status === 'planned' && (
                      <button
                        type="button"
                        disabled={busy === m.id}
                        onClick={() => void handleAction(m.id, () => milestoneService.update(m.id, { status: 'in_progress' }))}
                        className="rounded-lg border border-[#4B3041] bg-[#382131] px-2.5 py-1.5 text-xs text-[#FFF0F4] hover:bg-[#45283A]"
                      >
                        Start Work
                      </button>
                    )}
                    {(m.status === 'planned' || m.status === 'in_progress') && (
                      <button
                        type="button"
                        disabled={busy === m.id}
                        onClick={() => void handleAction(m.id, () => milestoneService.complete(m.id))}
                        className="rounded-lg border border-[#4B3041] bg-[#20131D] px-2.5 py-1.5 text-xs text-[#E0C9D2] hover:text-[#FFF0F4]"
                      >
                        Mark Completed
                      </button>
                    )}
                    {m.status === 'completed' && isClient && (
                      <button
                        type="button"
                        disabled={busy === m.id}
                        onClick={() => void handleAction(m.id, () => milestoneService.approve(m.id))}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E85D87] px-2.5 py-1.5 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Milestone
                      </button>
                    )}
                    {m.status === 'completed' && !isClient && (
                      <span className="text-[11px] text-amber-300">Pending client approval</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : m.id)}
                      aria-label={expanded ? 'Collapse deliverables' : 'Expand deliverables'}
                      className="rounded-lg border border-[#4B3041] bg-[#20131D] p-1.5 text-[#E0C9D2]"
                    >
                      {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-[#C4AAB7]">
                    <span>Deliverable Progress ({linkedDelivs.length} linked)</span>
                    <span>{m.progress_percentage}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#170F15] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E85D87] transition-all"
                      style={{ width: `${m.progress_percentage}%` }}
                    />
                  </div>
                </div>

                {/* Expandable Deliverables */}
                {expanded && (
                  <div className="pt-2 border-t border-[#4B3041] space-y-2">
                    {linkedDelivs.length === 0 ? (
                      <p className="text-xs text-[#C4AAB7]">No deliverables linked to this milestone.</p>
                    ) : (
                      linkedDelivs.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between rounded-xl border border-[#4B3041] bg-[#20131D] px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-medium text-[#FFF0F4]">{d.title}</span>
                            <span className="ml-2 text-[10px] uppercase text-[#C4AAB7]">({d.status})</span>
                          </div>
                          {m.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => void handleAction(m.id, () => milestoneService.unlinkDeliverable(m.id, d.id))}
                              className="inline-flex items-center gap-1 text-[11px] text-rose-300 hover:underline"
                            >
                              <Unlink className="h-3 w-3" /> Unlink
                            </button>
                          )}
                        </div>
                      ))
                    )}

                    {m.status !== 'approved' && unlinkedDelivs.length > 0 && (
                      <div className="flex items-center gap-2 pt-1">
                        <Link2 className="h-3.5 w-3.5 text-[#FF7FA8]" />
                        <select
                          defaultValue=""
                          aria-label="Link deliverable"
                          onChange={(e) => {
                            if (e.target.value) {
                              void handleAction(m.id, () => milestoneService.linkDeliverable(m.id, e.target.value));
                              e.target.value = '';
                            }
                          }}
                          className="rounded-lg border border-[#4B3041] bg-[#170F15] px-2.5 py-1.5 text-xs text-[#FFF0F4] focus:outline-none"
                        >
                          <option value="">+ Link a project deliverable...</option>
                          {unlinkedDelivs.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.title} ({d.status})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
