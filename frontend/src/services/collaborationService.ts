import { apiRequest } from './api';

export interface CollaboratorInvitation {
  id: string;
  project_id: string;
  user_id: string;
  role: string;
  status: 'pending' | 'accepted' | 'declined' | 'revoked';
  invited_at: string;
  accepted_at?: string | null;
  freelancer_name?: string | null;
}

export const collaborationService = {
  invite(projectId: string, email: string): Promise<CollaboratorInvitation> {
    return apiRequest<CollaboratorInvitation>(`/projects/${projectId}/invitations`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  listProjectInvitations(projectId: string): Promise<CollaboratorInvitation[]> {
    return apiRequest<CollaboratorInvitation[]>(`/projects/${projectId}/invitations`);
  },

  revoke(projectId: string, invitationId: string): Promise<CollaboratorInvitation> {
    return apiRequest<CollaboratorInvitation>(
      `/projects/${projectId}/invitations/${invitationId}/revoke`,
      { method: 'POST' }
    );
  },

  listMyInvitations(): Promise<CollaboratorInvitation[]> {
    return apiRequest<CollaboratorInvitation[]>('/collaboration/invitations');
  },

  accept(invitationId: string): Promise<CollaboratorInvitation> {
    return apiRequest<CollaboratorInvitation>(`/collaboration/invitations/${invitationId}/accept`, {
      method: 'POST',
    });
  },

  decline(invitationId: string): Promise<CollaboratorInvitation> {
    return apiRequest<CollaboratorInvitation>(`/collaboration/invitations/${invitationId}/decline`, {
      method: 'POST',
    });
  },
};
