import { CheckCircle2, HelpCircle, ListChecks, PackageCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '../common/EmptyState';
import { ErrorBanner } from '../common/ErrorBanner';
import { SkeletonRows } from '../common/Skeleton';
import { StatusBadge } from '../common/StatusBadge';
import { useToast } from '../common/Toast';
import {
  clarificationService,
  deliverableService,
  requirementService,
} from '../../services/workspaceService';
import type { Clarification, Deliverable, Requirement } from '../../types';

interface ClientProjectWorkspaceProps {
  projectId: string;
}

export function ClientProjectWorkspace({ projectId }: ClientProjectWorkspaceProps) {
  const { showToast } = useToast();
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [clarifications, setClarifications] = useState<Clarification[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [reqs, clars, delivs] = await Promise.all([
          requirementService.list(projectId).catch(() => []),
          clarificationService.list(projectId).catch(() => []),
          deliverableService.list(projectId).catch(() => []),
        ]);
        if (!active) return;
        setRequirements(reqs);
        setClarifications(clars);
        setDeliverables(delivs);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load client workspace.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [projectId]);

  async function handleConfirmRequirement(reqId: string) {
    try {
      const updated = await requirementService.update(reqId, { status: 'confirmed' });
      setRequirements((prev) => prev.map((r) => (r.id === reqId ? { ...r, ...updated } : r)));
      showToast('Requirement confirmed.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to confirm requirement.', 'error');
    }
  }

  async function handleAnswerClarification(clarId: string) {
    const text = (answers[clarId] || '').trim();
    if (!text) return;
    try {
      const updated = await clarificationService.answer(clarId, text, 'answered');
      setClarifications((prev) => prev.map((c) => (c.id === clarId ? { ...c, ...updated } : c)));
      setAnswers((prev) => ({ ...prev, [clarId]: '' }));
      showToast('Response saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save response.', 'error');
    }
  }

  async function handleApproveDeliverable(delivId: string) {
    try {
      const updated = await deliverableService.update(delivId, { status: 'completed' });
      setDeliverables((prev) => prev.map((d) => (d.id === delivId ? { ...d, ...updated } : d)));
      showToast('Deliverable approved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to approve deliverable.', 'error');
    }
  }

  if (loading) return <SkeletonRows count={3} />;
  if (error) return <ErrorBanner message={error} onDismiss={() => setError(null)} />;

  const confirmedCount = requirements.filter((r) => r.status === 'confirmed').length;
  const openClarifications = clarifications.filter((c) => c.status === 'open');
  const approvedDeliverables = deliverables.filter((d) => d.status === 'completed').length;

  return (
    <div className="space-y-6">
      {/* Real-Data Progress Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#4B3041] bg-[#291923] p-4">
          <div className="text-xs text-[#C4AAB7]">Confirmed Requirements</div>
          <div className="font-display text-xl font-bold text-[#65DDA5] mt-1">
            {confirmedCount} / {requirements.length}
          </div>
        </div>
        <div className="rounded-xl border border-[#4B3041] bg-[#291923] p-4">
          <div className="text-xs text-[#C4AAB7]">Open Questions</div>
          <div className="font-display text-xl font-bold text-[#FFC16E] mt-1">
            {openClarifications.length}
          </div>
        </div>
        <div className="rounded-xl border border-[#4B3041] bg-[#291923] p-4">
          <div className="text-xs text-[#C4AAB7]">Approved Deliverables</div>
          <div className="font-display text-xl font-bold text-[#FF7FA8] mt-1">
            {approvedDeliverables} / {deliverables.length}
          </div>
        </div>
      </div>

      {/* My Requirements */}
      <section className="rounded-2xl border border-[#4B3041] bg-[#291923] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-[#FF7FA8]" />
          <h3 className="font-display text-sm font-semibold text-[#FFF0F4]">
            My Requirements
          </h3>
        </div>
        {requirements.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-5 w-5" />}
            title="No requirements extracted yet"
            description="Upload a document or paste notes above, then click Run Analysis."
          />
        ) : (
          <div className="space-y-2.5">
            {requirements.slice(0, 6).map((req) => (
              <div
                key={req.id}
                className="rounded-xl border border-[#4B3041] bg-[#20131D] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#FFF0F4]">{req.title}</span>
                    <StatusBadge status={req.status} />
                  </div>
                  <p className="text-xs text-[#C4AAB7] line-clamp-2">{req.description}</p>
                </div>
                {req.status !== 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => handleConfirmRequirement(req.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3 py-1.5 text-[11px] font-semibold text-[#20131D] hover:bg-[#FF7FA8] shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Clarifications */}
      <section className="rounded-2xl border border-[#4B3041] bg-[#291923] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-[#FFC16E]" />
          <h3 className="font-display text-sm font-semibold text-[#FFF0F4]">
            Questions & Decisions
          </h3>
        </div>
        {clarifications.length === 0 ? (
          <p className="text-xs text-[#C4AAB7]">No clarification questions yet.</p>
        ) : (
          <div className="space-y-3">
            {clarifications.slice(0, 5).map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-[#4B3041] bg-[#20131D] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#FFF0F4]">{c.question}</span>
                  <StatusBadge status={c.status} />
                </div>
                {c.answer ? (
                  <p className="text-xs text-[#65DDA5]">Response: {c.answer}</p>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={answers[c.id] || ''}
                      onChange={(e) => setAnswers((p) => ({ ...p, [c.id]: e.target.value }))}
                      placeholder="Write your response..."
                      className="flex-1 rounded-lg border border-[#4B3041] bg-[#24151F] px-3 py-1.5 text-xs text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!(answers[c.id] || '').trim()}
                      onClick={() => handleAnswerClarification(c.id)}
                      className="rounded-lg bg-[#E85D87] px-3 py-1.5 text-[11px] font-semibold text-[#20131D] hover:bg-[#FF7FA8] disabled:opacity-50"
                    >
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Deliverables & Approvals */}
      <section className="rounded-2xl border border-[#4B3041] bg-[#291923] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <PackageCheck className="h-4 w-4 text-[#FF7FA8]" />
          <h3 className="font-display text-sm font-semibold text-[#FFF0F4]">
            Deliverables & Approvals
          </h3>
        </div>
        {deliverables.length === 0 ? (
          <p className="text-xs text-[#C4AAB7]">No deliverables defined yet.</p>
        ) : (
          <div className="space-y-2.5">
            {deliverables.slice(0, 6).map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-[#4B3041] bg-[#20131D] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#FFF0F4]">{d.title}</span>
                    <StatusBadge status={d.status} />
                  </div>
                  {d.description && (
                    <p className="text-xs text-[#C4AAB7] truncate mt-0.5">{d.description}</p>
                  )}
                </div>
                {d.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleApproveDeliverable(d.id)}
                    className="rounded-lg bg-[#E85D87] px-3 py-1.5 text-[11px] font-semibold text-[#20131D] hover:bg-[#FF7FA8] shrink-0"
                  >
                    Approve
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
