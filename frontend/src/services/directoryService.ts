import { apiRequest } from './api';

export interface FreelancerProfile {
  id: string;
  full_name: string;
  professional_title?: string | null;
  skills: string[];
  experience_level?: string | null;
  portfolio_url?: string | null;
  bio?: string | null;
  availability: 'Available' | 'Limited' | 'Unavailable';
  preferred_categories: string[];
  is_discoverable: boolean;
}

export const directoryService = {
  getMyProfile(): Promise<FreelancerProfile> {
    return apiRequest<FreelancerProfile>('/directory/me');
  },

  updateMyProfile(payload: Omit<FreelancerProfile, 'id'>): Promise<FreelancerProfile> {
    return apiRequest<FreelancerProfile>('/directory/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  listFreelancers(params?: {
    q?: string;
    skill?: string;
    category?: string;
    availability?: string;
  }): Promise<FreelancerProfile[]> {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.skill) qs.set('skill', params.skill);
    if (params?.category) qs.set('category', params.category);
    if (params?.availability) qs.set('availability', params.availability);
    const s = qs.toString();
    return apiRequest<FreelancerProfile[]>(`/directory/freelancers${s ? `?${s}` : ''}`);
  },

  inviteToProject(freelancerId: string, projectId: string): Promise<{ id: string; status: string }> {
    return apiRequest<{ id: string; status: string }>(
      `/directory/freelancers/${freelancerId}/invite`,
      { method: 'POST', body: JSON.stringify({ project_id: projectId }) }
    );
  },
};
