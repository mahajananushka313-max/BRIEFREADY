import { apiRequest } from './api';

export interface ChangeRequestItem {
  id: string;
  project_id: string;
  client_share_session_id: string | null;
  title: string;
  request_text: string;
  reason: string | null;
  ai_classification: string;
  ai_confidence_note: string | null;
  ai_analysis_json: string | null;
  affected_requirements_json: string | null;
  affected_deliverables_json: string | null;
  requires_reapproval: boolean;
  owner_decision: string;
  owner_notes: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export const negotiatorService = {
  list: (projectId: string) => apiRequest<ChangeRequestItem[]>(`/negotiator/${projectId}/requests`),
  analyze: (projectId: string, payload: { title: string; request_text: string; reason?: string }) =>
    apiRequest<ChangeRequestItem>(`/negotiator/${projectId}/analyze`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  decide: (
    requestId: string,
    payload: {
      decision: 'accepted' | 'rejected' | 'clarification_requested' | 'alternative_proposed' | 'pending';
      owner_notes?: string;
    }
  ) =>
    apiRequest<ChangeRequestItem>(`/negotiator/requests/${requestId}/decision`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
