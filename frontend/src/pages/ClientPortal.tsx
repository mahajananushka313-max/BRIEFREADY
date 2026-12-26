import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Loader2,
  Send,
} from 'lucide-react';
import { StatusChip } from '../components/common/WorkspacePrimitives';
import { apiRequest } from '../services/api';
import { BrandLogo } from '../components/common/BrandLogo';
import { round3Service, type PublicClientPortalData } from '../services/round3Service';

export function ClientPortal() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicClientPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [approving, setApproving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [crList, setCrList] = useState<Array<{ id: string; title: string; request_text: string; ai_classification: string; status: string; owner_decision: string }>>([]);
  const [crError, setCrError] = useState<string | null>(null);
  const [crTitle, setCrTitle] = useState('');
  const [crText, setCrText] = useState('');
  const [crBusy, setCrBusy] = useState(false);

  const loadPortal = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    setCrError(null);
    try {
      const [portalRes, crRes] = await Promise.allSettled([
        round3Service.getPublicPortal(token),
        apiRequest<typeof crList>(`/negotiator/public/${encodeURIComponent(token)}/requests`),
      ]);
      if (portalRes.status === 'rejected') {
        throw portalRes.reason;
      }
      setData(portalRes.value);
      if (crRes.status === 'fulfilled') {
        setCrList(crRes.value);
      } else {
        setCrError(crRes.reason instanceof Error ? crRes.reason.message : 'Unable to load change requests.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'This client link is invalid, expired, or revoked.');
    } finally {
      setLoading(false);
    }
  };

  const retryLoadRequests = async () => {
    if (!token || crBusy) return;
    setCrBusy(true);
    setCrError(null);
    try {
      const crs = await apiRequest<typeof crList>(`/negotiator/public/${encodeURIComponent(token)}/requests`);
      setCrList(crs);
    } catch (err: unknown) {
      setCrError(err instanceof Error ? err.message : 'Unable to load change requests.');
    } finally {
      setCrBusy(false);
    }
  };

  useEffect(() => {
    void loadPortal();
  }, [token]);

  const handleAnswerSubmit = async (clarificationId: string) => {
    if (!token) return;
    const text = (answers[clarificationId] || '').trim();
    if (!text) return;
    setSubmittingId(clarificationId);
    setFeedback(null);
    try {
      await round3Service.answerPublicClarification(token, clarificationId, text, clientName || undefined);
      setAnswers((prev) => ({ ...prev, [clarificationId]: '' }));
      setFeedback('Your response has been saved and linked to the project.');
      await loadPortal();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit answer.');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleApproval = async (decision: 'approved' | 'changes_requested') => {
    if (!token) return;
    setApproving(true);
    setFeedback(null);
    setError(null);
    try {
      await round3Service.submitPublicApproval(token, {
        decision,
        client_name: clientName || undefined,
        client_email: clientEmail || undefined,
        notes: approvalNotes || undefined,
      });
      setFeedback(
        decision === 'approved'
          ? 'Project brief approved! Thank you for confirming.'
          : 'Change request submitted to the project owner.'
      );
      await loadPortal();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit approval decision.');
    } finally {
      setApproving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#E0C9D2]">
          <Loader2 className="w-5 h-5 animate-spin text-[#E85D87]" />
          Loading client review portal...
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#4B3041] bg-[#20131D] p-6 text-center space-y-3">
          <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="text-lg font-semibold text-[#FFF0F4]">Link Unavailable</h1>
          <p className="text-sm text-[#E0C9D2]">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] py-10 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <header className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <BrandLogo variant="compact" size="sm" className="mb-2" />
            <div className="text-xs uppercase tracking-wider text-[#E85D87] font-semibold">
              Client Review Portal
            </div>
            <h1 className="text-2xl font-bold text-[#FFF0F4] mt-1">{data.project.name}</h1>
            {data.project.description && (
              <p className="text-sm text-[#E0C9D2] mt-1">{data.project.description}</p>
            )}
          </div>
          <div className="shrink-0">
            <StatusChip
              label={`Status: ${data.approval_status.replace(/_/g, ' ')}`}
              variant={data.approval_status === 'approved' ? 'success' : 'accent'}
            />
          </div>
        </header>

        {/* Client Review Progress */}
        <nav aria-label="Review Progress" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { label: '1. Clarifications', done: data.open_clarifications_count === 0 },
            { label: '2. Scope & Deliverables', done: data.requirements.length > 0 },
            { label: '3. Project Brief', done: Boolean(data.latest_brief) },
            { label: '4. Final Approval', done: data.approval_status === 'approved' },
          ].map((step) => (
            <div
              key={step.label}
              className={`rounded-xl border px-3 py-2 text-xs font-medium text-center ${
                step.done
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-[#4B3041] bg-[#20131D] text-[#E0C9D2]'
              }`}
            >
              {step.label}
            </div>
          ))}
        </nav>

        {feedback && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            {feedback}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {/* Clarifications */}
        <section className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#FFF0F4] flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#E85D87]" />
              Clarification Questions ({data.open_clarifications_count} pending)
            </h2>
            <span className="text-xs text-[#E0C9D2]">
              {data.answered_clarifications_count} answered
            </span>
          </div>

          {data.clarifications.length === 0 ? (
            <p className="text-sm text-[#E0C9D2]">No clarification questions for this project.</p>
          ) : (
            <div className="space-y-4">
              {data.clarifications.map((c) => (
                <div key={c.id} className="rounded-xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-[#FFF0F4]">{c.question}</p>
                    <span
                      className={`shrink-0 text-[11px] px-2 py-0.5 rounded-full ${
                        c.status === 'open'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>

                  {c.answer ? (
                    <div className="text-sm text-[#E0C9D2] bg-[#170F15] rounded-lg p-3 border border-white/5">
                      <span className="text-xs text-[#E0C9D2] block mb-1">Your answer:</span>
                      {c.answer}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={answers[c.id] || ''}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        placeholder="Type your response..."
                        className="flex-1 rounded-lg bg-[#170F15] border border-[#4B3041] px-3 py-2 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:outline-none focus:border-[#E85D87]"
                      />
                      <button
                        type="button"
                        disabled={submittingId === c.id || !(answers[c.id] || '').trim()}
                        onClick={() => void handleAnswerSubmit(c.id)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#E85D87] hover:bg-[#FF7FA8] disabled:opacity-50 text-xs font-medium text-[#20131D]"
                      >
                        {submittingId === c.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        Submit
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Requirements & Deliverables */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#FFF0F4]">Proposed Requirements ({data.requirements.length})</h2>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {data.requirements.map((r) => (
                <div key={r.id} className="rounded-lg border border-white/5 bg-[#291923] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#FFF0F4]">{r.title}</span>
                    <span className="text-[11px] text-[#E0C9D2]">{r.status}</span>
                  </div>
                  {r.description && <p className="text-xs text-[#E0C9D2] mt-1">{r.description}</p>}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#FFF0F4]">Deliverables ({data.deliverables.length})</h2>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {data.deliverables.map((d) => (
                <div key={d.id} className="rounded-lg border border-white/5 bg-[#291923] p-3">
                  <div className="text-sm font-medium text-[#FFF0F4]">{d.title}</div>
                  {d.description && <p className="text-xs text-[#E0C9D2] mt-1">{d.description}</p>}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Latest Brief & Approval */}
        <section className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#FFF0F4] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#E85D87]" />
              Project Brief {data.latest_brief ? `(v${data.latest_brief.version})` : ''}
            </h2>
          </div>

          {data.latest_brief ? (
            <pre className="whitespace-pre-wrap text-sm text-[#E0C9D2] bg-[#170F15] rounded-xl p-4 border border-[#4B3041] max-h-96 overflow-y-auto font-sans">
              {data.latest_brief.content_markdown}
            </pre>
          ) : (
            <p className="text-sm text-[#E0C9D2]">No project brief has been generated yet.</p>
          )}

          {data.latest_brief && data.approval_status !== 'approved' && (
            <div className="pt-4 border-t border-[#4B3041] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Your name (optional)"
                  className="rounded-lg bg-[#170F15] border border-[#4B3041] px-3 py-2 text-sm text-[#FFF0F4]"
                />
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="Your email (optional)"
                  className="rounded-lg bg-[#170F15] border border-[#4B3041] px-3 py-2 text-sm text-[#FFF0F4]"
                />
              </div>
              <textarea
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                placeholder="Approval notes or requested changes (optional)"
                rows={2}
                className="w-full rounded-lg bg-[#170F15] border border-[#4B3041] px-3 py-2 text-sm text-[#FFF0F4]"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={approving || data.open_clarifications_count > 0}
                  onClick={() => void handleApproval('approved')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-medium text-[#FFF0F4]"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve Brief
                </button>
                <button
                  type="button"
                  disabled={approving}
                  onClick={() => void handleApproval('changes_requested')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-sm font-medium text-amber-300"
                >
                  <Clock className="w-4 h-4" />
                  Request Changes
                </button>
                {data.open_clarifications_count > 0 && (
                  <span className="text-xs text-amber-300">
                    Answer all {data.open_clarifications_count} open clarification(s) to enable approval.
                  </span>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Client Change Requests */}
        <section className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#FFF0F4]">Submit a Scope Change Request</h2>
          <div className="space-y-2">
            <input
              type="text"
              value={crTitle}
              onChange={(e) => setCrTitle(e.target.value)}
              placeholder="Change title (e.g. Add Dark Mode)"
              className="w-full rounded-lg bg-[#170F15] border border-[#4B3041] px-3 py-2 text-sm text-[#FFF0F4]"
            />
            <textarea
              rows={2}
              value={crText}
              onChange={(e) => setCrText(e.target.value)}
              placeholder="Describe the requested change and why it is needed..."
              className="w-full rounded-lg bg-[#170F15] border border-[#4B3041] p-3 text-sm text-[#FFF0F4]"
            />
            <button
              type="button"
              disabled={crBusy || !crTitle.trim() || !crText.trim()}
              onClick={async () => {
                if (!token) return;
                setCrBusy(true);
                try {
                  await apiRequest(`/negotiator/public/${encodeURIComponent(token)}/requests`, {
                    method: 'POST',
                    body: JSON.stringify({ title: crTitle.trim(), request_text: crText.trim() }),
                  });
                  setCrTitle('');
                  setCrText('');
                  setFeedback('Change request submitted for owner review.');
                  await loadPortal();
                } finally {
                  setCrBusy(false);
                }
              }}
              className="px-4 py-2 rounded-lg bg-[#E85D87] hover:bg-[#FF7FA8] disabled:opacity-50 text-xs font-medium text-[#20131D]"
            >
              Submit Change Request
            </button>
          </div>
          {crError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-center justify-between gap-2">
              <span>{crError}</span>
              <button
                type="button"
                disabled={crBusy}
                onClick={() => void retryLoadRequests()}
                className="underline hover:text-rose-200 disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}
          {!crError && crList.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-[#4B3041]">
              {crList.map((cr) => (
                <div key={cr.id} className="rounded-xl border border-white/5 bg-[#291923] p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-[#FFF0F4]">{cr.title}</div>
                    <div className="text-xs text-[#E0C9D2]">{cr.ai_classification} · Status: {cr.status}</div>
                  </div>
                  {cr.status !== 'withdrawn' && cr.owner_decision === 'pending' && token && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/negotiator/public/${encodeURIComponent(token)}/requests/${cr.id}/withdraw`, {
                          method: 'POST',
                        });
                        await loadPortal();
                      }}
                      className="text-xs text-rose-400 hover:text-rose-300"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
