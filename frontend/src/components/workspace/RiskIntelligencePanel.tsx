import { useEffect, useState } from 'react';
import { AlertOctagon, Loader2, RefreshCw } from 'lucide-react';
import {
  riskService,
  type ProjectRiskDashboard,
  type ProjectRiskItem,
} from '../../services/riskService';

export function RiskIntelligencePanel({ projectId }: { projectId: string }) {
  const [data, setData] = useState<ProjectRiskDashboard | null>(null);
  const [selected, setSelected] = useState<ProjectRiskItem | null>(null);
  const [severityFilter, setSeverityFilter] = useState('all');
  const [mitigationDraft, setMitigationDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await riskService.get(projectId);
      setData(res);
      if (res.risks.length > 0 && !selected) {
        setSelected(res.risks[0]);
        setMitigationDraft(res.risks[0].mitigation || '');
      }
    } catch {
      setData(null);
    }
  };

  useEffect(() => {
    void load();
  }, [projectId]);

  const handleAssess = async () => {
    setBusy(true);
    try {
      const res = await riskService.assess(projectId);
      setData(res);
      if (res.risks.length > 0) {
        setSelected(res.risks[0]);
        setMitigationDraft(res.risks[0].mitigation || '');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (status?: 'open' | 'reviewed' | 'resolved') => {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await riskService.update(selected.id, {
        status,
        mitigation: mitigationDraft,
      });
      setSelected(updated);
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!data) return null;

  const filteredRisks = data.risks.filter(
    (r) => severityFilter === 'all' || r.severity === severityFilter
  );

  return (
    <section aria-label="Risk Prediction Engine" className="space-y-4">
      <div className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#FFF0F4] flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-[#E85D87]" />
            Project Risk Intelligence (5×5 Matrix)
          </h3>
          <p className="text-xs text-[#E0C9D2]">
            Open: {data.total_open} · Critical/High: {data.critical_and_high} · Resolved: {data.resolved_count}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleAssess()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#E85D87] hover:bg-[#FF7FA8] disabled:opacity-50 text-xs font-medium text-[#20131D]"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Assess Risks
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 rounded-2xl border border-[#4B3041] bg-[#20131D] p-5">
        {/* 5x5 Matrix + List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-1.5">
            <div className="text-[11px] text-[#E0C9D2]">Probability (rows 5→1) × Impact (cols 1→5)</div>
            <div className="grid grid-cols-5 gap-1.5">
              {[5, 4, 3, 2, 1].map((p) =>
                [1, 2, 3, 4, 5].map((i) => {
                  const cellRisks = filteredRisks.filter((r) => r.probability === p && r.impact === i);
                  const score = p * i * 4;
                  const bg =
                    score >= 75
                      ? 'bg-rose-500/20 border-rose-500/30'
                      : score >= 50
                      ? 'bg-orange-500/20 border-orange-500/30'
                      : score >= 25
                      ? 'bg-amber-500/15 border-amber-500/25'
                      : 'bg-emerald-500/10 border-emerald-500/20';
                  return (
                    <div
                      key={`${p}-${i}`}
                      className={`h-11 rounded-lg border ${bg} flex items-center justify-center text-xs font-semibold text-[#FFF0F4]`}
                      title={`P=${p}, I=${i} (Score ${score})`}
                    >
                      {cellRisks.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(cellRisks[0]);
                            setMitigationDraft(cellRisks[0].mitigation || '');
                          }}
                          className="w-6 h-6 rounded-full bg-[#E85D87] text-[#FFF0F4] text-[11px] flex items-center justify-center"
                        >
                          {cellRisks.length}
                        </button>
                      ) : (
                        <span className="text-[10px] text-[#C4AAB7]">{score}</span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {['all', 'Critical', 'High', 'Moderate', 'Low'].map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 rounded-lg text-xs ${
                  severityFilter === sev
                    ? 'bg-[#E85D87] text-[#FFF0F4]'
                    : 'bg-[#291923] text-[#E0C9D2] hover:text-[#FFF0F4]'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {filteredRisks.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelected(r);
                  setMitigationDraft(r.mitigation || '');
                }}
                className={`w-full text-left rounded-xl border p-3 transition ${
                  selected?.id === r.id
                    ? 'border-[#E85D87]/30 bg-[#382131]/80'
                    : 'border-white/5 bg-[#291923] hover:border-[#4B3041]'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#FFF0F4]">{r.title}</span>
                  <span className="text-[#FF7FA8]">
                    {r.severity} ({r.risk_score})
                  </span>
                </div>
                <div className="text-[11px] text-[#E0C9D2] mt-0.5">
                  {r.category} · {r.status}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Detail & Mitigation Panel */}
        <div className="lg:col-span-5 rounded-xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
          {selected ? (
            <>
              <div className="text-[11px] uppercase text-[#FF7FA8]">{selected.category}</div>
              <div className="text-sm font-semibold text-[#FFF0F4]">{selected.title}</div>
              <p className="text-xs text-[#E0C9D2]">{selected.description}</p>
              {selected.explanation && (
                <div className="text-[11px] text-[#E0C9D2] bg-[#170F15] rounded-lg p-2.5 border border-white/5">
                  {selected.explanation}
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#E0C9D2] block">Mitigation Plan</label>
                <textarea
                  rows={3}
                  value={mitigationDraft}
                  onChange={(e) => setMitigationDraft(e.target.value)}
                  className="w-full rounded-lg bg-[#170F15] border border-[#4B3041] p-2 text-xs text-[#FFF0F4]"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleUpdate('reviewed')}
                  className="px-3 py-1.5 rounded-lg bg-amber-600/20 text-amber-300 text-xs hover:bg-amber-600/30"
                >
                  Mark Reviewed
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleUpdate('resolved')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 text-xs hover:bg-emerald-600/30"
                >
                  Resolve
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-[#E0C9D2]">
              Nothing hiding in the fine print. Click &quot;Assess Risks&quot; to evaluate project risks.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
