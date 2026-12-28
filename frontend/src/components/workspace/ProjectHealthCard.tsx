import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { healthService, type ProjectHealthSummary } from '../../services/healthService';
import { MetricTile, Panel, StatusChip } from '../common/WorkspacePrimitives';

export function ProjectHealthCard({ projectId }: { projectId: string }) {
  const [health, setHealth] = useState<ProjectHealthSummary | null>(null);

  useEffect(() => {
    healthService.getProjectHealth(projectId).then(setHealth).catch(() => setHealth(null));
  }, [projectId]);

  if (!health) return null;

  const chipVariant =
    health.health_status === 'Healthy'
      ? 'success'
      : health.health_status === 'Blocked'
      ? 'danger'
      : 'warning';

  return (
    <Panel className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#E85D87]" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-semibold text-[#FFF0F4]">
                Project Health
              </h3>
              <StatusChip label={health.health_status} variant={chipVariant} />
            </div>
            <p className="text-xs text-[#E0C9D2] mt-0.5">{health.health_reasons.join(' · ')}</p>
          </div>
        </div>
        <StatusChip label={`ReadyCheck: ${health.readiness_score}/100`} variant="accent" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <MetricTile label="Req Completeness" value={`${health.requirement_completeness_pct}%`} />
        <MetricTile label="Evidence Verified" value={`${health.evidence_verification_rate_pct}%`} />
        <MetricTile
          label="Open Conflicts"
          value={health.open_conflicts}
          tone={health.open_conflicts > 0 ? 'danger' : 'success'}
        />
        <MetricTile label="Deliverables" value={`${health.deliverable_completion_pct}%`} />
        <MetricTile label="Approval" value={health.approval_status} tone="accent" />
      </div>
      {(health.milestone_count ?? 0) > 0 && (
        <div className="mt-3 pt-3 border-t border-[#4B3041] flex flex-wrap items-center gap-3 text-xs text-[#E0C9D2]">
          <span>
            Milestones: <strong className="text-[#FFF0F4]">{health.approved_milestones ?? 0}/{health.milestone_count}</strong> approved
          </span>
          {(health.completed_milestones_awaiting_approval ?? 0) > 0 && (
            <span className="text-amber-300">
              {health.completed_milestones_awaiting_approval} awaiting approval
            </span>
          )}
          {(health.overdue_milestones ?? 0) > 0 && (
            <span className="text-rose-300 font-medium">
              {health.overdue_milestones} overdue
            </span>
          )}
          {(health.upcoming_milestones ?? 0) > 0 && (
            <span className="text-[#FF7FA8]">
              {health.upcoming_milestones} due soon
            </span>
          )}
        </div>
      )}
    </Panel>
  );
}
