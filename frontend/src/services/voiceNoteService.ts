import { API_BASE_URL, apiRequest } from './api';

export interface VoiceNote {
  id: string;
  project_id: string;
  uploaded_by: string;
  filename: string;
  content_type: string;
  file_size_bytes: number;
  duration_seconds: number | null;
  status: string;
  detected_language: string | null;
  transcript_text: string | null;
  original_transcript_text?: string | null;
  transcript_segments: Array<{ start?: string; end?: string; text: string; original_text?: string }> | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface VoiceNoteTask {
  id: string;
  document_id: string;
  project_id: string;
  title: string;
  description: string | null;
  is_completed: boolean;
  assignee: string | null;
  due_date: string | null;
  transcript_reference: string | null;
  created_at: string;
  updated_at: string;
}

export interface VoiceNoteDocument {
  id: string;
  voice_note_id: string;
  project_id: string;
  title: string;
  language: string;
  content_json: Record<string, unknown>;
  content_markdown: string;
  translations: Record<string, { title: string; content_markdown: string }>;
  is_published: boolean;
  published_at: string | null;
  revoked_at: string | null;
  created_at: string;
  updated_at: string;
  tasks: VoiceNoteTask[];
}

export interface PublicVoiceNoteDocument {
  id: string;
  title: string;
  content_json: Record<string, unknown>;
  content_markdown: string;
  published_at: string | null;
  tasks: VoiceNoteTask[];
}

export const voiceNoteService = {
  listNotes(projectId: string): Promise<VoiceNote[]> {
    return apiRequest<VoiceNote[]>(`/voice-notes/project/${projectId}`);
  },

  async uploadNote(projectId: string, file: File, durationSeconds?: number): Promise<VoiceNote> {
    const token = localStorage.getItem('briefready_token');
    const form = new FormData();
    form.append('file', file);
    if (durationSeconds !== undefined) {
      form.append('duration_seconds', String(durationSeconds));
    }
    const res = await fetch(`${API_BASE_URL}/voice-notes/project/${projectId}/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Upload failed' }));
      throw new Error(err.detail || 'Upload failed');
    }
    return res.json();
  },

  transcribe(noteId: string): Promise<VoiceNote> {
    return apiRequest<VoiceNote>(`/voice-notes/${noteId}/transcribe`, { method: 'POST' });
  },

  updateTranscript(noteId: string, transcript_text: string, detected_language?: string): Promise<VoiceNote> {
    return apiRequest<VoiceNote>(`/voice-notes/${noteId}/transcript`, {
      method: 'PATCH',
      body: JSON.stringify({ transcript_text, detected_language }),
    });
  },

  deleteNote(noteId: string): Promise<void> {
    return apiRequest<void>(`/voice-notes/${noteId}`, { method: 'DELETE' });
  },

  generateNotes(noteId: string): Promise<VoiceNoteDocument> {
    return apiRequest<VoiceNoteDocument>(`/voice-notes/${noteId}/generate-notes`, { method: 'POST' });
  },

  sendToAnalysis(noteId: string): Promise<{ source_document_id: string; filename: string; project_id: string }> {
    return apiRequest(`/voice-notes/${noteId}/send-to-analysis`, { method: 'POST' });
  },

  listDocuments(projectId: string): Promise<VoiceNoteDocument[]> {
    return apiRequest<VoiceNoteDocument[]>(`/voice-notes/project/${projectId}/documents`);
  },

  updateDocument(
    documentId: string,
    payload: { title?: string; content_markdown?: string; content_json?: Record<string, unknown> }
  ): Promise<VoiceNoteDocument> {
    return apiRequest<VoiceNoteDocument>(`/voice-notes/documents/${documentId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  translateDocument(documentId: string, target_language: string): Promise<VoiceNoteDocument> {
    return apiRequest<VoiceNoteDocument>(`/voice-notes/documents/${documentId}/translate`, {
      method: 'POST',
      body: JSON.stringify({ target_language }),
    });
  },

  updateTask(
    taskId: string,
    payload: { title?: string; is_completed?: boolean; assignee?: string | null; due_date?: string | null }
  ): Promise<VoiceNoteTask> {
    return apiRequest<VoiceNoteTask>(`/voice-notes/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  publishDocument(documentId: string): Promise<{ document_id: string; is_published: boolean; publish_token: string | null }> {
    return apiRequest(`/voice-notes/documents/${documentId}/publish`, { method: 'POST' });
  },

  revokeDocument(documentId: string): Promise<{ document_id: string; is_published: boolean }> {
    return apiRequest(`/voice-notes/documents/${documentId}/revoke`, { method: 'POST' });
  },

  getPublicDocument(token: string): Promise<PublicVoiceNoteDocument> {
    return apiRequest<PublicVoiceNoteDocument>(`/voice-notes/public/${encodeURIComponent(token)}`);
  },

  getPdfUrl(documentId: string): string {
    return `${API_BASE_URL}/voice-notes/documents/${documentId}/pdf`;
  },
};
