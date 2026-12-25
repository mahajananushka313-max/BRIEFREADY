import { apiRequest } from './api';

export interface ScopeChangeItem {
  id: string;
  project_id: string;
  requirement_id: string | null;
  change_type: string;
  title: string;
  previous_value: string | null;
  new_value: string | null;
  reason: string | null;
  impact_level: string;
  impact_summary: string | null;
  affected_requirements_json: string | null;
  affected_deliverables_json: string | null;
  requires_clarification: boolean;
  requires_reapproval: boolean;
  status: string;
  created_at: string;
  resolved_at: string | null;
}

export interface BriefVersionComparison {
  project_id: string;
  base_brief_id: string;
  base_version: number;
  base_status: string;
  target_brief_id: string;
  target_version: number;
  target_status: string;
  added_count: number;
  removed_count: number;
  unchanged_count: number;
  diff_lines: Array<{
    change_type: 'added' | 'removed' | 'unchanged';
    text: string;
  }>;
}

export interface AcceptanceCriterionItem {
  id: string;
  project_id: string;
  deliverable_id: string;
  requirement_id: string | null;
  title: string;
  description: string | null;
  expected_outcome: string | null;
  verification_method: string | null;
  status: 'not_started' | 'in_progress' | 'satisfied' | 'needs_review' | 'rejected';
  priority: string;
  origin: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectActivityEvent {
  id: string;
  project_id: string;
  actor_id: string | null;
  actor_type: string;
  event_category: string;
  title: string;
  description: string | null;
  related_entity_type: string | null;
  related_entity_id: string | null;
  created_at: string;
}

export const lifecycleService = {
  // Scope Changes
  listScopeChanges: (projectId: string) =>
    apiRequest<ScopeChangeItem[]>(`/lifecycle/${projectId}/scope-changes`),
  createScopeChange: (
    projectId: string,
    payload: {
      requirement_id?: string | null;
      change_type: string;
      title: string;
      previous_value?: string;
      new_value?: string;
      reason?: string;
    }
  ) =>
    apiRequest<ScopeChangeItem>(`/lifecycle/${projectId}/scope-changes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateScopeChangeStatus: (changeId: string, status: string) =>
    apiRequest<ScopeChangeItem>(`/lifecycle/scope-changes/${changeId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Brief Version Comparison
  compareBriefs: (projectId: string, baseId: string, targetId: string) =>
    apiRequest<BriefVersionComparison>(
      `/lifecycle/${projectId}/briefs/compare?base_id=${encodeURIComponent(baseId)}&target_id=${encodeURIComponent(targetId)}`
    ),

  // Acceptance Criteria
  listCriteria: (projectId: string, deliverableId?: string) =>
    apiRequest<AcceptanceCriterionItem[]>(
      `/lifecycle/${projectId}/acceptance-criteria${deliverableId ? `?deliverable_id=${encodeURIComponent(deliverableId)}` : ''}`
    ),
  createCriterion: (
    projectId: string,
    payload: {
      deliverable_id: string;
      title: string;
      description?: string;
      expected_outcome?: string;
      priority?: string;
    }
  ) =>
    apiRequest<AcceptanceCriterionItem>(`/lifecycle/${projectId}/acceptance-criteria`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCriterionStatus: (criterionId: string, status: AcceptanceCriterionItem['status']) =>
    apiRequest<AcceptanceCriterionItem>(`/lifecycle/acceptance-criteria/${criterionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteCriterion: (criterionId: string) =>
    apiRequest<void>(`/lifecycle/acceptance-criteria/${criterionId}`, { method: 'DELETE' }),

  // Activity Timeline
  listActivity: (projectId: string, category?: string) =>
    apiRequest<ProjectActivityEvent[]>(
      `/lifecycle/${projectId}/activity${category ? `?category=${encodeURIComponent(category)}` : ''}`
    ),
};
