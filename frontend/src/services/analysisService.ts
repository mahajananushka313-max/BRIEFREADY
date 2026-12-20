import type { AnalysisRun, AnalysisStatus } from '../types';
import { apiRequest } from './api';

export const analysisService = {
  run: (projectId: string, mode?: 'demo' | 'gemini') =>
    apiRequest<AnalysisRun>('/analysis/run', {
      method: 'POST',
      body: JSON.stringify({ project_id: projectId, mode }),
    }),
  listRuns: (projectId: string) =>
    apiRequest<AnalysisRun[]>(`/analysis/project/${projectId}/runs`),
  getStatus: (projectId: string) =>
    apiRequest<AnalysisStatus>(`/analysis/project/${projectId}/status`),
};
