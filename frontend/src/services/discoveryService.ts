import type { Project } from '../types';
import { apiRequest } from './api';

export interface ProjectApplication {
  id: string;
  project_id: string;
  project_name?: string | null;
  freelancer_id: string;
  freelancer_name?: string | null;
  cover_note: string;
  relevant_skills?: string | null;
  status: 'pending' | 'shortlisted' | 'accepted' | 'rejected' | 'withdrawn';
  created_at: string;
}

export const discoveryService = {
  publishProject(projectId: string): Promise<Project> {
    return apiRequest<Project>(`/projects/${projectId}/publish`, { method: 'POST' });
  },

  unpublishProject(projectId: string): Promise<Project> {
    return apiRequest<Project>(`/projects/${projectId}/unpublish`, { method: 'POST' });
  },

  discoverProjects(q?: string, category?: string): Promise<Project[]> {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    const qs = params.toString();
    return apiRequest<Project[]>(`/discovery/projects${qs ? `?${qs}` : ''}`);
  },

  apply(projectId: string, coverNote: string, relevantSkills?: string): Promise<ProjectApplication> {
    return apiRequest<ProjectApplication>(`/discovery/projects/${projectId}/apply`, {
      method: 'POST',
      body: JSON.stringify({ cover_note: coverNote, relevant_skills: relevantSkills || null }),
    });
  },

  listMyApplications(): Promise<ProjectApplication[]> {
    return apiRequest<ProjectApplication[]>('/discovery/applications');
  },

  withdraw(applicationId: string): Promise<ProjectApplication> {
    return apiRequest<ProjectApplication>(`/discovery/applications/${applicationId}/withdraw`, {
      method: 'POST',
    });
  },

  listProjectApplications(projectId: string): Promise<ProjectApplication[]> {
    return apiRequest<ProjectApplication[]>(`/projects/${projectId}/applications`);
  },

  selectApplicant(projectId: string, applicationId: string): Promise<ProjectApplication> {
    return apiRequest<ProjectApplication>(
      `/projects/${projectId}/applications/${applicationId}/select`,
      { method: 'POST' }
    );
  },

  rejectApplicant(projectId: string, applicationId: string): Promise<ProjectApplication> {
    return apiRequest<ProjectApplication>(
      `/projects/${projectId}/applications/${applicationId}/reject`,
      { method: 'POST' }
    );
  },
};
