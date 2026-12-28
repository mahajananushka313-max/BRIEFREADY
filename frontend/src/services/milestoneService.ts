import { apiRequest } from './api';

export interface Milestone {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  order_index: number;
  status: 'planned' | 'in_progress' | 'completed' | 'approved';
  progress_percentage: number;
  is_overdue: boolean;
  linked_deliverable_ids: string[];
  created_at: string;
  updated_at: string;
}

export const milestoneService = {
  list(projectId: string): Promise<Milestone[]> {
    return apiRequest<Milestone[]>(`/milestones/project/${projectId}`);
  },

  create(
    projectId: string,
    payload: { title: string; description?: string; target_date?: string | null; order_index?: number }
  ): Promise<Milestone> {
    return apiRequest<Milestone>(`/milestones/project/${projectId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(
    milestoneId: string,
    payload: { title?: string; description?: string; target_date?: string | null; order_index?: number; status?: string }
  ): Promise<Milestone> {
    return apiRequest<Milestone>(`/milestones/${milestoneId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  linkDeliverable(milestoneId: string, deliverableId: string): Promise<Milestone> {
    return apiRequest<Milestone>(`/milestones/${milestoneId}/deliverables`, {
      method: 'POST',
      body: JSON.stringify({ deliverable_id: deliverableId }),
    });
  },

  unlinkDeliverable(milestoneId: string, deliverableId: string): Promise<Milestone> {
    return apiRequest<Milestone>(`/milestones/${milestoneId}/deliverables/${deliverableId}`, {
      method: 'DELETE',
    });
  },

  complete(milestoneId: string): Promise<Milestone> {
    return apiRequest<Milestone>(`/milestones/${milestoneId}/complete`, { method: 'POST' });
  },

  approve(milestoneId: string): Promise<Milestone> {
    return apiRequest<Milestone>(`/milestones/${milestoneId}/approve`, { method: 'POST' });
  },
};
