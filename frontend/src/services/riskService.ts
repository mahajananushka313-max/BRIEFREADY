import { apiRequest } from './api';

export interface ProjectRiskItem {
  id: string;
  project_id: string;
  fingerprint: string;
  category: string;
  title: string;
  description: string;
  explanation: string | null;
  probability: number;
  impact: number;
  risk_score: number;
  severity: 'Low' | 'Moderate' | 'High' | 'Critical';
  mitigation: string | null;
  status: 'open' | 'reviewed' | 'resolved';
  created_at: string;
  updated_at: string;
}

export interface ProjectRiskDashboard {
  project_id: string;
  total_open: number;
  critical_and_high: number;
  resolved_count: number;
  risks: ProjectRiskItem[];
}

export interface ProjectRiskEventItem {
  id: string;
  risk_id: string;
  project_id: string;
  event_type: string;
  previous_status: string | null;
  new_status: string | null;
  explanation: string | null;
  created_at: string;
}

export interface PortfolioRiskOverview {
  total_open: number;
  critical: number;
  high: number;
  moderate: number;
  low: number;
  resolved: number;
  projects_with_critical: number;
  projects_with_high: number;
  top_categories: Record<string, number>;
  risks: ProjectRiskItem[];
}

export const riskService = {
  get: (projectId: string) => apiRequest<ProjectRiskDashboard>(`/risks/${projectId}`),
  assess: (projectId: string) =>
    apiRequest<ProjectRiskDashboard>(`/risks/${projectId}/assess`, { method: 'POST' }),
  update: (riskId: string, payload: { status?: 'open' | 'reviewed' | 'resolved'; mitigation?: string }) =>
    apiRequest<ProjectRiskItem>(`/risks/item/${riskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getHistory: (riskId: string) => apiRequest<ProjectRiskEventItem[]>(`/risks/item/${riskId}/history`),
  getPortfolioOverview: (severity?: string, category?: string) => {
    const params = new URLSearchParams();
    if (severity) params.set('severity', severity);
    if (category) params.set('category', category);
    const qs = params.toString();
    return apiRequest<PortfolioRiskOverview>(`/risks/portfolio/overview${qs ? `?${qs}` : ''}`);
  },
};
