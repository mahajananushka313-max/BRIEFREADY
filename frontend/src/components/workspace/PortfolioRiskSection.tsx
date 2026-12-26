import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertOctagon } from 'lucide-react';
import { riskService, type PortfolioRiskOverview } from '../../services/riskService';
import { MetricTile, Panel, SectionHeader } from '../common/WorkspacePrimitives';

export function PortfolioRiskSection() {
  const navigate = useNavigate();
  const [data, setData] = useState<PortfolioRiskOverview | null>(null);
  const [severity, setSeverity] = useState('');

  useEffect(() => {
    riskService
      .getPortfolioOverview(severity || undefined)
      .then(setData)
      .catch(() => setData(null));
  }, [severity]);

  if (!data || (data.total_open === 0 && data.resolved === 0)) return null;

  return (
    <Panel className="space-y-4">
      <SectionHeader
        title={`Portfolio Risk Overview (${data.total_open} open · ${data.resolved} resolved)`}
        icon={<AlertOctagon className="w-4 h-4 text-rose-400" />}
        actions={
          <div className="flex flex-wrap gap-1.5 text-xs">
            {['', 'Critical', 'High', 'Moderate', 'Low'].map((sev) => (
              <button
                key={sev || 'all'}
                type="button"
                onClick={() => setSeverity(sev)}
                className={`px-2.5 py-1 rounded-lg transition ${
                  severity === sev
                    ? 'bg-[#E85D87] text-[#FFF0F4]'
                    : 'bg-[#291923] text-[#E0C9D2] hover:text-[#FFF0F4]'
                }`}
              >
                {sev || 'All'}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <MetricTile label="Critical" value={data.critical} tone="danger" />
        <MetricTile label="High" value={data.high} tone="warning" />
        <MetricTile label="Moderate" value={data.moderate} tone="default" />
        <MetricTile label="Low" value={data.low} tone="success" />
      </div>

      {data.risks.length > 0 && (
        <div className="space-y-2">
          {data.risks.slice(0, 5).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => navigate(`/projects/${r.project_id}`)}
              className="w-full text-left rounded-xl border border-[#4B3041] bg-[#291923] p-3 flex items-center justify-between gap-3 hover:border-[#4B3041] transition"
            >
              <div>
                <div className="text-xs font-medium text-[#FFF0F4]">{r.title}</div>
                <div className="text-[11px] text-[#E0C9D2]">
                  {r.category} · {r.status}
                </div>
              </div>
              <span className="text-xs font-semibold text-[#E85D87]">
                {r.severity} ({r.risk_score})
              </span>
            </button>
          ))}
        </div>
      )}
    </Panel>
  );
}
