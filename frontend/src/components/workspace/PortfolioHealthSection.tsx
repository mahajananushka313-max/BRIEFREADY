import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react';
import { healthService, type PortfolioDashboardData } from '../../services/healthService';
import { MetricTile, Panel, SectionHeader } from '../common/WorkspacePrimitives';
import { SkeletonCard } from '../common/Skeleton';

const HEALTH_COLORS: Record<string, string> = {
  Healthy: 'bg-emerald-500',
  'Needs Attention': 'bg-amber-400',
  'At Risk': 'bg-orange-500',
  Blocked: 'bg-rose-500',
};

const HEALTH_MICROCOPY: Record<string, string> = {
  Healthy: 'Looking good! This project is on track.',
  'Needs Attention': 'A few details could use some love.',
  'At Risk': 'A few things need your attention.',
  Blocked: "Let's unblock this project.",
};

export function PortfolioHealthSection() {
  const navigate = useNavigate();
  const [data, setData] = useState<PortfolioDashboardData | null>(null);
  const [healthFilter, setHealthFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPortfolio = () => {
    setLoading(true);
    setError(null);
    healthService
      .getPortfolio(healthFilter || undefined)
      .then(setData)
      .catch((err: unknown) => {
        setData(null);
        setError(err instanceof Error ? err.message : 'Unable to load portfolio health.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPortfolio();
  }, [healthFilter]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error) {
    return (
      <Panel className="flex items-center justify-between gap-3 border-rose-500/30 bg-rose-500/10">
        <span className="text-xs text-rose-300">{error}</span>
        <button
          type="button"
          onClick={loadPortfolio}
          className="px-3 py-1 rounded-lg bg-rose-600/20 text-rose-200 text-xs hover:bg-rose-600/30"
        >
          Retry
        </button>
      </Panel>
    );
  }

  if (!data) return null;

  const totalHealth = Object.values(data.health_distribution).reduce((a, b) => a + b, 0);

  return (
    <section aria-label="Portfolio Health Overview" className="space-y-5">
      {/* Portfolio Health KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <MetricTile label="Total Projects" value={data.kpis.total_projects} tone="default" />
        <MetricTile label="Healthy Projects" value={data.health_distribution.Healthy ?? 0} tone="success" />
        <MetricTile label="Blocked Projects" value={data.health_distribution.Blocked ?? 0} tone="danger" />
        <MetricTile label="Avg Scope Readiness" value={`${data.kpis.average_scope_readiness}/100`} tone="accent" />
        <MetricTile label="Awaiting Client" value={data.kpis.awaiting_client_decisions} tone="warning" />
      </div>

      {/* Interactive Health Distribution */}
      <Panel className="space-y-3">
        <SectionHeader
          title="Project Health Distribution"
          subtitle={healthFilter ? HEALTH_MICROCOPY[healthFilter] : 'Click any segment to filter projects by health.'}
          icon={<ShieldCheck className="w-4 h-4 text-[#E85D87]" />}
          actions={
            healthFilter ? (
              <button
                type="button"
                onClick={() => setHealthFilter('')}
                className="text-xs text-[#E85D87] hover:text-[#FFF0F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D87] rounded px-1.5 py-0.5"
              >
                Clear filter ({healthFilter})
              </button>
            ) : null
          }
        />

        <div className="h-3 rounded-full bg-[#20131D]/60 overflow-hidden flex">
          {Object.entries(data.health_distribution).map(([status, count]) => {
            if (!count || !totalHealth) return null;
            const pct = (count / totalHealth) * 100;
            return (
              <button
                key={status}
                type="button"
                title={`${status}: ${count} project(s)`}
                onClick={() => setHealthFilter(healthFilter === status ? '' : status)}
                className={`${HEALTH_COLORS[status] || 'bg-slate-500'} h-full transition-opacity hover:opacity-80 focus-visible:outline-none`}
                style={{ width: `${pct}%` }}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-[#E0C9D2]">
          {Object.entries(data.health_distribution).map(([status, count]) => (
            <button
              key={status}
              type="button"
              onClick={() => setHealthFilter(healthFilter === status ? '' : status)}
              className="inline-flex items-center gap-1.5 hover:text-[#FFF0F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D87] rounded px-1"
            >
              <span className={`w-2.5 h-2.5 rounded-full ${HEALTH_COLORS[status] || 'bg-slate-500'}`} />
              {status}: {count}
            </button>
          ))}
        </div>

        {healthFilter && (
          <div className="pt-2 border-t border-[#4B3041] space-y-1.5">
            <div className="text-[11px] text-[#E0C9D2]">
              Showing {data.projects.length} project(s) with status "{healthFilter}":
            </div>
            <div className="flex flex-wrap gap-2">
              {data.projects.map((p) => (
                <button
                  key={p.project_id}
                  type="button"
                  onClick={() => navigate(`/projects/${p.project_id}`)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-[#291923] border border-[#4B3041] text-[#FFF0F4] hover:border-[#E85D87]/35 transition"
                >
                  {p.project_name} ({p.readiness_score}/100)
                </button>
              ))}
            </div>
          </div>
        )}
      </Panel>

      {/* Attention Required & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel className="space-y-3">
          <SectionHeader
            title={`Attention Required (${data.attention_required.length})`}
            icon={<AlertTriangle className="w-4 h-4 text-amber-400" />}
          />
          {data.attention_required.length === 0 ? (
            <p className="text-xs text-[#E0C9D2]">Everything's looking clear. Nice work.</p>
          ) : (
            <div className="space-y-2">
              {data.attention_required.slice(0, 5).map((item, idx) => (
                <div
                  key={`${item.project_id}-${idx}`}
                  className="rounded-xl border border-[#4B3041] bg-[#291923] p-3 flex items-center justify-between gap-3 hover:border-[#4B3041] transition"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#FFF0F4]">{item.project_name}</div>
                    <div className="text-[11px] text-[#E0C9D2]">{item.title}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(item.target_path)}
                    className="inline-flex items-center gap-1 text-xs text-[#E85D87] hover:text-[#FFF0F4] shrink-0"
                  >
                    {item.action_label} <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="space-y-3">
          <SectionHeader
            title="Recent Portfolio Activity"
            icon={<Activity className="w-4 h-4 text-[#E85D87]" />}
          />
          {data.recent_activity.length === 0 ? (
            <p className="text-xs text-[#E0C9D2]">No recent lifecycle activity recorded.</p>
          ) : (
            <div className="space-y-2">
              {data.recent_activity.slice(0, 5).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => navigate(`/projects/${ev.project_id}`)}
                  className="w-full text-left rounded-xl border border-[#4B3041] bg-[#291923] p-3 hover:border-[#4B3041] transition"
                >
                  <div className="text-xs font-medium text-[#FFF0F4]">{ev.title}</div>
                  <div className="text-[11px] text-[#E0C9D2] mt-0.5">
                    {ev.project_name} · {ev.actor_type}
                  </div>
                </button>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </section>
  );
}
