import type { Project, ProjectCreate, ProjectUpdate } from '../types';
import { apiRequest } from './api';

export const projectService = {
  list: () => apiRequest<Project[]>('/projects'),
  get: (projectId: string) => apiRequest<Project>(`/projects/${projectId}`),
  create: (payload: ProjectCreate) =>
    apiRequest<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (projectId: string, payload: ProjectUpdate) =>
    apiRequest<Project>(`/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (projectId: string) =>
    apiRequest<void>(`/projects/${projectId}`, { method: 'DELETE' }),
};
