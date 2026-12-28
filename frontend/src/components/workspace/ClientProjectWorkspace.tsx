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
  const pendingDeliverables = deliverables.filter((d) => d.status !== 'completed');

  return (
    <div className="space-y-8">
      {/* Project Readiness Strip */}
      <section
        aria-label="Project readiness overview"
        className="grid grid-cols-1 divide-y divide-[#4B3041] rounded-xl border border-[#4B3041] bg-[#20131D] sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="px-5 py-4">
          <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
            Confirmed Requirements
          </p>
          <p className="font-display mt-1 text-[24px] font-bold text-[#65DDA5]">
            {confirmedCount} / {requirements.length}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
            Open Clarifications
          </p>
          <p className="font-display mt-1 text-[24px] font-bold text-[#E85D87]">
            {openClarifications.length}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="font-landing-body text-[11px] font-medium uppercase tracking-wider text-[#C4AAB7]">
            Deliverables Awaiting Review
          </p>
          <p className="font-display mt-1 text-[24px] font-bold text-[#FFF0F4]">
            {pendingDeliverables.length}
          </p>
        </div>
      </section>

      {/* Attention Required */}
      <section className="space-y-3">
        <h3 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
          Attention Required
        </h3>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 1. Clarifications Awaiting Your Response */}
          <div className="rounded-xl border border-[#4B3041] bg-[#20131D] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#4B3041] pb-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[#E85D87]" />
                <h4 className="font-display text-[15px] font-semibold text-[#FFF0F4]">
                  Clarifications Awaiting Your Response
                </h4>
              </div>
              <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                {openClarifications.length} open
              </span>
            </div>

            {clarifications.length === 0 ? (
              <p className="font-landing-body text-[13px] text-[#C4AAB7]">
                No clarification questions yet.
              </p>
            ) : (
              <div className="divide-y divide-[#4B3041]">
                {clarifications.slice(0, 5).map((c) => (
                  <div key={c.id} className="py-3 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-landing-body text-[13px] font-medium text-[#FFF0F4]">
                        {c.question}
                      </span>
                      <StatusBadge status={c.status} />
                    </div>
                    {c.answer ? (
                      <p className="font-landing-body text-[12px] text-[#65DDA5]">
                        Response: {c.answer}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={answers[c.id] || ''}
                          onChange={(e) =>
                            setAnswers((p) => ({ ...p, [c.id]: e.target.value }))
                          }
                          placeholder="Write your response..."
                          aria-label={`Response for ${c.question}`}
                          className="flex-1 rounded-md border border-[#4B3041] bg-[#170F15] px-3 py-1.5 font-landing-body text-[13px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={!(answers[c.id] || '').trim()}
                          onClick={() => handleAnswerClarification(c.id)}
                          className="rounded-md bg-[#E85D87] px-3.5 py-1.5 font-landing-body text-[12px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] disabled:opacity-50 transition-colors shrink-0"
                        >
                          Submit Response
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Deliverables Awaiting Review */}
          <div className="rounded-xl border border-[#4B3041] bg-[#20131D] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#4B3041] pb-3">
              <div className="flex items-center gap-2">
                <PackageCheck className="h-4 w-4 text-[#E85D87]" />
                <h4 className="font-display text-[15px] font-semibold text-[#FFF0F4]">
                  Deliverables Awaiting Review
                </h4>
              </div>
              <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                {pendingDeliverables.length} pending
              </span>
            </div>

            {pendingDeliverables.length === 0 ? (
              <p className="font-landing-body text-[13px] text-[#C4AAB7]">
                All deliverables have been reviewed.
              </p>
            ) : (
              <div className="divide-y divide-[#4B3041]">
                {pendingDeliverables.slice(0, 4).map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-landing-body text-[13px] font-medium text-[#FFF0F4]">
                          {d.title}
                        </span>
                        <StatusBadge status={d.status} />
                      </div>
                      {d.description && (
                        <p className="font-landing-body text-[12px] text-[#C4AAB7] line-clamp-1">
                          {d.description}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApproveDeliverable(d.id)}
                      className="rounded-md bg-[#E85D87] px-3 py-1.5 font-landing-body text-[12px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors shrink-0"
                    >
                      Approve Deliverable
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Requirements & Project Brief */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-[#E85D87]" />
            <h3 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
              Requirements & Project Brief
            </h3>
          </div>
          <span className="font-landing-body text-[12px] text-[#C4AAB7]">
            {confirmedCount} confirmed · {requirements.length - confirmedCount} pending
          </span>
        </div>

        {requirements.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-5 w-5" />}
            title="No requirements extracted yet"
            description="Upload a document or paste notes above, then click Run Analysis."
          />
        ) : (
          <div className="divide-y divide-[#4B3041] overflow-hidden rounded-xl border border-[#4B3041] bg-[#20131D]">
            {requirements.slice(0, 8).map((req) => (
              <div
                key={req.id}
                className="flex flex-col gap-3 px-5 py-4 hover:bg-[#291923] transition-colors sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-landing-body text-[14px] font-semibold text-[#FFF0F4]">
                      {req.title}
                    </span>
                    <StatusBadge status={req.status} />
                  </div>
                  <p className="font-landing-body text-[13px] text-[#E0C9D2] line-clamp-2">
                    {req.description}
                  </p>
                </div>
                {req.status !== 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => handleConfirmRequirement(req.id)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#E85D87] px-3 py-1.5 font-landing-body text-[12px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] transition-colors shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm Requirement
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Deliverables & Approvals */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-[#E85D87]" />
            <h3 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
              Deliverables & Approvals
            </h3>
          </div>
          <span className="font-landing-body text-[12px] text-[#C4AAB7]">
            {deliverables.length} total
          </span>
        </div>

        {deliverables.length === 0 ? (
          <p className="font-landing-body text-[13px] text-[#C4AAB7]">
            No deliverables defined yet.
          </p>
        ) : (
          <div className="divide-y divide-[#4B3041] overflow-hidden rounded-xl border border-[#4B3041] bg-[#20131D]">
            {deliverables.slice(0, 8).map((d) => (
              <div
                key={d.id}
                className="flex flex-col gap-3 px-5 py-4 hover:bg-[#291923] transition-colors sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-landing-body text-[14px] font-medium text-[#FFF0F4]">
                      {d.title}
                    </span>
                    <StatusBadge status={d.status} />
                  </div>
                  {d.description && (
                    <p className="font-landing-body text-[13px] text-[#C4AAB7] line-clamp-1">
                      {d.description}
                    </p>
                  )}
                </div>
                {d.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleApproveDeliverable(d.id)}
                    className="rounded-md border border-[#4B3041] bg-[#291923] px-3 py-1.5 font-landing-body text-[12px] font-medium text-[#FFF0F4] hover:bg-[#382131] transition-colors shrink-0"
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
