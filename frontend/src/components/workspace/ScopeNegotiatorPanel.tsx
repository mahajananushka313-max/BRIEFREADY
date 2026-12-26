import { useEffect, useState } from 'react';
import { Loader2, Scale, Send } from 'lucide-react';
import { negotiatorService, type ChangeRequestItem } from '../../services/negotiatorService';

export function ScopeNegotiatorPanel({ projectId }: { projectId: string }) {
  const [requests, setRequests] = useState<ChangeRequestItem[]>([]);
  const [selected, setSelected] = useState<ChangeRequestItem | null>(null);
  const [title, setTitle] = useState('');
  const [requestText, setRequestText] = useState('');
  const [tone, setTone] = useState<'professional' | 'friendly' | 'firm_polite'>('professional');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await negotiatorService.list(projectId);
      setRequests(res);
      if (res.length > 0 && !selected) setSelected(res[0]);
    } catch {
      setRequests([]);
    }
  };

  useEffect(() => {
    void load();
  }, [projectId]);

  const handleAnalyze = async () => {
    if (!title.trim() || !requestText.trim()) return;
    setBusy(true);
    try {
      const created = await negotiatorService.analyze(projectId, {
        title: title.trim(),
        request_text: requestText.trim(),
      });
      setTitle('');
      setRequestText('');
      setSelected(created);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = async (decision: 'accepted' | 'rejected' | 'clarification_requested') => {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await negotiatorService.decide(selected.id, { decision });
      setSelected(updated);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const parsedAnalysis = selected?.ai_analysis_json
    ? (JSON.parse(selected.ai_analysis_json) as {
        explanation?: string;
        approved_brief_version?: number | null;
        responses?: Record<string, string>;
      })
    : null;

  return (
    <section aria-label="AI Scope Negotiator" className="space-y-4">
      <div className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[#FFF0F4] flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#E85D87]" />
            AI Scope Negotiator
          </h3>
          <p className="text-xs text-[#E0C9D2]">
            Compare new client requests against your approved brief. AI recommends; you decide.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Request title (e.g. Add iOS App)"
            className="rounded-lg bg-[#170F15] border border-[#4B3041] px-3 py-2 text-xs text-[#FFF0F4]"
          />
          <input
            type="text"
            value={requestText}
            onChange={(e) => setRequestText(e.target.value)}
            placeholder="Describe the new client request..."
            className="sm:col-span-2 rounded-lg bg-[#170F15] border border-[#4B3041] px-3 py-2 text-xs text-[#FFF0F4]"
          />
        </div>
        <button
          type="button"
          disabled={busy || !title.trim() || !requestText.trim()}
          onClick={() => void handleAnalyze()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#E85D87] hover:bg-[#FF7FA8] disabled:opacity-50 text-xs font-medium text-[#20131D]"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          Analyze Against Approved Scope
        </button>

        {requests.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {['all', 'impact_ready', 'clarification_required', 'awaiting_client_decision', 'accepted', 'rejected', 'withdrawn'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2 py-0.5 rounded ${
                    statusFilter === st ? 'bg-[#E85D87] text-[#FFF0F4]' : 'bg-[#170F15] text-[#E0C9D2]'
                  }`}
                >
                  {st.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {requests
                .filter((r) => statusFilter === 'all' || r.status === statusFilter)
                .map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelected(r)}
                    className={`px-2.5 py-1 rounded-lg text-xs border ${
                      selected?.id === r.id
                        ? 'border-[#E85D87]/30 bg-[#382131] text-[#FFF0F4]'
                        : 'border-white/5 bg-[#291923] text-[#E0C9D2] hover:text-[#FFF0F4]'
                    }`}
                  >
                    {r.title} ({r.ai_classification})
                  </button>
                ))}
            </div>
          </div>
        )}

        {selected && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 pt-3 border-t border-[#4B3041]">
            <div className="rounded-xl border border-white/5 bg-[#291923] p-3.5 space-y-1">
              <div className="text-[11px] uppercase text-[#E0C9D2]">Original Approved Scope</div>
              <div className="text-xs text-[#FFF0F4] font-medium">
                {parsedAnalysis?.approved_brief_version
                  ? `Brief v${parsedAnalysis.approved_brief_version} (Approved)`
                  : 'No approved brief yet'}
              </div>
              <p className="text-[11px] text-[#E0C9D2]">
                Approved briefs remain immutable until you accept a change and reapprove.
              </p>
            </div>

            <div className="rounded-xl border border-white/5 bg-[#291923] p-3.5 space-y-1">
              <div className="text-[11px] uppercase text-[#E0C9D2]">New Client Request</div>
              <div className="text-xs text-[#FFF0F4] font-semibold">{selected.title}</div>
              <p className="text-xs text-[#E0C9D2]">{selected.request_text}</p>
            </div>

            <div className="rounded-xl border border-white/5 bg-[#291923] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase text-[#FF7FA8]">{selected.ai_classification}</span>
                <span className="text-[11px] text-[#E0C9D2]">{selected.status}</span>
              </div>
              <p className="text-xs text-[#E0C9D2]">{parsedAnalysis?.explanation}</p>
              {parsedAnalysis?.responses && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex gap-1.5 text-[10px]">
                    {(['professional', 'friendly', 'firm_polite'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTone(t)}
                        className={`px-2 py-0.5 rounded ${
                          tone === t ? 'bg-[#E85D87] text-[#FFF0F4]' : 'bg-[#170F15] text-[#E0C9D2]'
                        }`}
                      >
                        {t.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] text-[#E0C9D2] bg-[#170F15] p-2 rounded border border-white/5">
                    {parsedAnalysis.responses[tone]}
                  </div>
                </div>
              )}
              {selected.owner_decision === 'pending' && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleDecision('accepted')}
                    className="px-2.5 py-1 rounded bg-emerald-600/20 text-emerald-300 text-[11px]"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecision('clarification_requested')}
                    className="px-2.5 py-1 rounded bg-amber-600/20 text-amber-300 text-[11px]"
                  >
                    Clarify
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecision('rejected')}
                    className="px-2.5 py-1 rounded bg-rose-600/20 text-rose-300 text-[11px]"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
