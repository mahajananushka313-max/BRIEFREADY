import { apiRequest } from './api';

const api = {
  get: <T>(url: string) => apiRequest<T>(url, { method: 'GET' }),
  post: <T>(url: string, body?: unknown) =>
    apiRequest<T>(url, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined }),
  patch: <T>(url: string, body?: unknown) =>
    apiRequest<T>(url, { method: 'PATCH', body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: <T>(url: string) => apiRequest<T>(url, { method: 'DELETE' }),
};

export interface ClientShareSession {
  id: string;
  project_id: string;
  label: string | null;
  expires_at: string;
  revoked_at: string | null;
  last_accessed_at: string | null;
  created_at: string;
  share_token?: string;
}

export interface ApprovalRecord {
  id: string;
  project_id: string;
  brief_id: string | null;
  brief_version: number;
  status: string;
  client_name: string | null;
  client_email: string | null;
  notes: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface PublicClientPortalData {
  project: {
    id: string;
    name: string;
    description: string | null;
    client_name: string | null;
    status: string;
  };
  requirements: Array<{
    id: string;
    title: string;
    description: string | null;
    category: string;
    priority: string;
    status: string;
    is_information_gap: boolean;
  }>;
  clarifications: Array<{
    id: string;
    requirement_id: string | null;
    question: string;
    answer: string | null;
    status: string;
    priority: string;
    answered_at: string | null;
  }>;
  deliverables: Array<{
    id: string;
    title: string;
    description: string | null;
    status: string;
  }>;
  latest_brief: {
    id: string;
    title: string;
    content_markdown: string;
    version: number;
    status: string;
    updated_at: string;
  } | null;
  approval_status: string;
  latest_approval: ApprovalRecord | null;
  open_clarifications_count: number;
  answered_clarifications_count: number;
}

export interface ScopeIssue {
  id: string;
  project_id: string;
  issue_type: string;
  severity: string;
  title: string;
  description: string;
  related_requirement_id: string | null;
  conflicting_requirement_id: string | null;
  related_deliverable_id: string | null;
  supporting_evidence: string | null;
  suggested_resolution: string | null;
  status: 'open' | 'resolved' | 'dismissed';
  resolved_at: string | null;
  created_at: string;
}

export interface ReadinessAssessment {
  project_id: string;
  score: number;
  category: 'Not Ready' | 'Needs Attention' | 'Nearly Ready' | 'Ready for Approval';
  criteria: Array<{
    name: string;
    score: number;
    max_score: number;
    detail: string;
  }>;
  deductions: string[];
  blockers: string[];
  recommended_actions: string[];
  metrics: Record<string, number>;
}

export const round3Service = {
  // Client Sharing & Approvals (Owner)
  createShare: (projectId: string, label?: string, expiresInDays = 7) =>
    api.post<ClientShareSession>(`/client-portal/shares/${projectId}`, {
      label: label || null,
      expires_in_days: expiresInDays,
    }),
  listShares: (projectId: string) =>
    api.get<ClientShareSession[]>(`/client-portal/shares/${projectId}`),
  revokeShare: (shareId: string) =>
    api.delete<ClientShareSession>(`/client-portal/shares/${shareId}/revoke`),
  listApprovals: (projectId: string) =>
    api.get<ApprovalRecord[]>(`/client-portal/approvals/${projectId}`),

  // Public Client Portal
  getPublicPortal: (token: string) =>
    api.get<PublicClientPortalData>(`/client-portal/public/${encodeURIComponent(token)}`),
  answerPublicClarification: (token: string, clarificationId: string, answer: string, clientName?: string) =>
    api.post(`/client-portal/public/${encodeURIComponent(token)}/clarifications/${clarificationId}/answer`, {
      answer,
      client_name: clientName || null,
    }),
  submitPublicApproval: (
    token: string,
    payload: {
      decision: 'approved' | 'changes_requested';
      client_name?: string;
      client_email?: string;
      notes?: string;
    }
  ) => api.post<ApprovalRecord>(`/client-portal/public/${encodeURIComponent(token)}/approve`, payload),

  // ScopeGuard & ReadyCheck
  listScopeIssues: (projectId: string) =>
    api.get<ScopeIssue[]>(`/scope/${projectId}/issues`),
  runScopeAnalysis: (projectId: string) =>
    api.post<ScopeIssue[]>(`/scope/${projectId}/analyze`),
  updateScopeIssue: (issueId: string, status: 'open' | 'resolved' | 'dismissed') =>
    api.patch<ScopeIssue>(`/scope/issues/${issueId}`, { status }),
  getReadiness: (projectId: string) =>
    api.get<ReadinessAssessment>(`/scope/${projectId}/readiness`),

  // EvidenceTrace
  verifyProjectEvidence: (projectId: string) =>
    api.post(`/evidence/verify/${projectId}`),
};
