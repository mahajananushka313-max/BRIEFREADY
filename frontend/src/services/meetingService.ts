import { apiRequest, apiUpload } from './api';

export interface MeetingExtractionItem {
  id: string;
  meeting_id: string;
  project_id: string;
  speaker: string | null;
  statement: string;
  excerpt: string;
  category: string;
  reconciliation_status: string;
  related_requirement_id: string | null;
  review_status: 'pending' | 'accepted' | 'rejected' | 'clarification';
  created_at: string;
}

export interface MeetingTranscriptItem {
  id: string;
  project_id: string;
  title: string;
  speaker_count: number;
  status: string;
  created_at: string;
  extractions: MeetingExtractionItem[];
}

export const meetingService = {
  list: (projectId: string) => apiRequest<MeetingTranscriptItem[]>(`/meetings/${projectId}`),
  importTranscript: (projectId: string, payload: { title: string; raw_text: string }) =>
    apiRequest<MeetingTranscriptItem>(`/meetings/${projectId}/import`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  importFile: (projectId: string, title: string, file: File) => {
    const form = new FormData();
    form.append('title', title);
    form.append('file', file);
    return apiUpload<MeetingTranscriptItem>(`/meetings/${projectId}/import-file`, file);
  },
  reviewExtraction: (
    extractionId: string,
    payload: { review_status: 'pending' | 'accepted' | 'rejected' | 'clarification'; statement?: string }
  ) =>
    apiRequest<MeetingExtractionItem>(`/meetings/extractions/${extractionId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
