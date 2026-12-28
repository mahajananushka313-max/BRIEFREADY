import { apiRequest } from './api';

export type HealthStatus = 'Healthy' | 'Needs Attention' | 'At Risk' | 'Blocked';

export interface ProjectHealthSummary {
  project_id: string;
  project_name: string;
  project_status: string;
  health_status: HealthStatus;
  health_reasons: string[];
  readiness_score: number;
  requirement_count: number;
  confirmed_requirements: number;
  requirement_completeness_pct: number;
  evidence_count: number;
  verified_evidence_count: number;
  evidence_verification_rate_pct: number;
  open_conflicts: number;
  open_clarifications: number;
  deliverable_count: number;
  completed_deliverables: number;
  deliverable_completion_pct: number;
  approval_status: string;
  open_scope_issues: number;
  scope_changes_count: number;
  requires_reapproval: boolean;
  milestone_count?: number;
  approved_milestones?: number;
  completed_milestones_awaiting_approval?: number;
  overdue_milestones?: number;
  upcoming_milestones?: number;
  updated_at: string;
}

export interface PortfolioDashboardData {
  kpis: {
    total_projects: number;
    active_projects: number;
    awaiting_client_decisions: number;
    average_scope_readiness: number;
    unresolved_scope_issues: number;
    pending_client_approvals: number;
    high_risk_projects: number;
    completed_deliverables: number;
    total_deliverables: number;
  };
  health_distribution: Record<string, number>;
  readiness_distribution: Record<string, number>;
  projects: ProjectHealthSummary[];
  attention_required: Array<{
    project_id: string;
    project_name: string;
    category: string;
    severity: 'critical' | 'high' | 'medium';
    title: string;
    action_label: string;
    target_path: string;
  }>;
  recent_activity: Array<{
    id: string;
    project_id: string;
    project_name: string;
    actor_type: string;
    event_category: string;
    title: string;
    created_at: string;
  }>;
}

export const healthService = {
  getPortfolio: (healthStatus?: string) =>
    apiRequest<PortfolioDashboardData>(
      `/health/portfolio${healthStatus ? `?health_status=${encodeURIComponent(healthStatus)}` : ''}`
    ),
  getProjectHealth: (projectId: string) =>
    apiRequest<ProjectHealthSummary>(`/health/projects/${projectId}`),
};
